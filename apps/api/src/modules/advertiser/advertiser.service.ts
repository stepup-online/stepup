import bcrypt from "bcryptjs";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import nodemailer from "nodemailer";
import Razorpay from "razorpay";
import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { resolveAssetUrl, storeStorageObject } from "../../lib/storage";
import type {
  AdminUpdateAdInput,
  AdvertiserLoginInput,
  AdvertiserRegisterInput,
  CreateAdInput,
  TrackAdEventInput,
  UpdateAdInput,
  VerifyAdPaymentInput,
} from "./advertiser.schema";

const db = prisma as any;
const advertiserSecret = new TextEncoder().encode(env.ADVERTISER_JWT_SECRET);
const ADVERTISER_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export const AD_PLANS = {
  BASIC: { price: 50000, label: "\u20b9500/month", position: "sidebar" },
  STANDARD: {
    price: 200000,
    label: "\u20b92000/month",
    position: "bottom-banner",
  },
  PREMIUM: {
    price: 500000,
    label: "\u20b95000/month",
    position: "top-featured",
  },
} as const;

const planPriority = ["PREMIUM", "STANDARD", "BASIC"] as const;

const houseAd = {
  adId: "house-stepup",
  title: "Advertise on StepUp",
  description:
    "Reach operators, founders, and finance teams across the StepUp workspace.",
  imageUrl:
    "/assets/generated/Premium_media_and_launch_announcement_visual_for_a_756cd1184a.jpeg",
  linkUrl: "/advertiser/create-ad",
  plan: "HOUSE",
};

type AdvertiserTokenClaims = {
  advertiserId: string;
  email: string;
  businessName: string;
};

function getRazorpayClient() {
  if (!env.RAZORPAY_KEY_ID.trim() || !env.RAZORPAY_KEY_SECRET.trim()) {
    return null;
  }

  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

function buildAdvertiserStorageKey(advertiserId: string, name: string) {
  const safeName =
    name
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "banner";
  const extension = safeName.includes(".") ? "" : ".png";
  return `ads/${advertiserId}/${Date.now()}-${safeName}${extension}`;
}

function sanitizeLink(url: string) {
  return url.trim();
}

async function issueAdvertiserToken(claims: AdvertiserTokenClaims) {
  const tokenId = randomUUID();
  const expiresAt = new Date(Date.now() + ADVERTISER_SESSION_TTL_MS);

  const token = await new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setJti(tokenId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(advertiserSecret);

  return {
    token,
    expiresAt: expiresAt.toISOString(),
  };
}

async function getAdvertiserFromToken(token: string) {
  const { payload } = await jwtVerify(token, advertiserSecret);

  if (!payload.advertiserId || typeof payload.advertiserId !== "string") {
    throw new Error("Invalid advertiser token.");
  }

  const advertiser = await db.advertiser.findUnique({
    where: { id: payload.advertiserId },
  });

  if (!advertiser) {
    throw new Error("Advertiser not found.");
  }

  return advertiser;
}

async function uploadBannerAsset(
  advertiserId: string,
  input: CreateAdInput | UpdateAdInput,
) {
  if (!input.imageBase64 || !input.imageName || !input.imageContentType) {
    return null;
  }

  const storageKey = buildAdvertiserStorageKey(advertiserId, input.imageName);
  const body = Buffer.from(input.imageBase64, "base64");
  const stored = await storeStorageObject({
    storageKey,
    body,
    contentType: input.imageContentType,
  });

  return {
    imageUrl: stored.publicUrl ?? (await resolveAssetUrl(storageKey)),
    imageAssetId: storageKey,
  };
}

async function sendAdvertiserConfirmationEmail(advertiser: any, ad: any) {
  if (!env.SMTP_HOST.trim()) {
    return { sent: false, reason: "SMTP not configured." };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth:
      env.SMTP_USER.trim() && env.SMTP_PASS.trim()
        ? {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          }
        : undefined,
  });

  await transporter.sendMail({
    from: env.AD_EMAIL_FROM,
    to: advertiser.email,
    subject: `Your StepUp ad is now active: ${ad.title}`,
    text: [
      `Hi ${advertiser.businessName},`,
      "",
      `Your ad "${ad.title}" is now active on StepUp.`,
      `Plan: ${ad.plan}`,
      `Budget: \u20b9${ad.monthlyBudget}/month`,
      `Runs until: ${ad.endDate ? new Date(ad.endDate).toLocaleDateString("en-IN") : "N/A"}`,
    ].join("\n"),
  });

  return { sent: true };
}

function getPlanConfig(plan: keyof typeof AD_PLANS) {
  return AD_PLANS[plan];
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function computeCtr(clicks: number, impressions: number) {
  if (impressions <= 0) {
    return 0;
  }

  return Number(((clicks / impressions) * 100).toFixed(2));
}

function mapAd(ad: any) {
  const daysRemaining =
    ad.endDate && new Date(ad.endDate) > new Date()
      ? Math.ceil(
          (new Date(ad.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
        )
      : 0;

  return {
    ...ad,
    ctr: computeCtr(ad.clicks, ad.impressions),
    daysRemaining,
  };
}

function getAdReadiness(ad: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!ad.imageUrl?.trim()) {
    blockers.push("Banner image is missing.");
  }

  if (!ad.linkUrl?.trim()) {
    blockers.push("Destination URL is missing.");
  }

  if (!ad.title?.trim() || ad.title.trim().length < 3) {
    blockers.push("Ad title is too short.");
  }

  if (!ad.description?.trim() || ad.description.trim().length < 8) {
    blockers.push("Ad description is too short.");
  }

  if (ad.status === "PENDING_PAYMENT") {
    warnings.push("Payment is still pending.");
  }

  if (
    ad.status === "ACTIVE" &&
    (!ad.endDate || new Date(ad.endDate) <= new Date())
  ) {
    blockers.push("Active ads need a valid future end date.");
  }

  if (ad.status === "ACTIVE" && ad.impressions > 100 && ad.clicks === 0) {
    warnings.push("This active ad has impressions but no clicks yet.");
  }

  if (ad.status === "ACTIVE" && ad.daysRemaining <= 3) {
    warnings.push("This active ad is close to expiry.");
  }

  return {
    ad: mapAd(ad),
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_creative_or_schedule"
        : ad.status === "PENDING_PAYMENT"
          ? "complete_payment"
          : ad.status === "ACTIVE" && ad.daysRemaining <= 3
            ? "renew_campaign"
            : "monitor_performance",
    metrics: {
      hasImage: Boolean(ad.imageUrl?.trim()),
      hasLink: Boolean(ad.linkUrl?.trim()),
      hasBudget: Boolean(ad.monthlyBudget && ad.monthlyBudget > 0),
      hasSchedule: Boolean(ad.startDate && ad.endDate),
    },
  };
}

export const advertiserService = {
  plans: AD_PLANS,

  async getAnalytics(_advertiser: any, period: string) {
    const now = new Date();
    const startDate = new Date();
    if (period === "day") startDate.setDate(now.getDate() - 1);
    else if (period === "week") startDate.setDate(now.getDate() - 7);
    else if (period === "month") startDate.setMonth(now.getMonth() - 1);
    else if (period === "quarter") startDate.setMonth(now.getMonth() - 3);

    const ads = await db.ad.findMany({
      where: { createdAt: { gte: startDate } },
      include: { payments: true },
    });

    const totalImpressions = ads.reduce(
      (sum: number, ad: any) => sum + ad.impressions,
      0,
    );
    const totalClicks = ads.reduce(
      (sum: number, ad: any) => sum + ad.clicks,
      0,
    );
    const totalRevenue = ads.reduce(
      (sum: number, ad: any) =>
        sum +
        ad.payments.reduce(
          (pSum: number, p: any) => pSum + (p.status === "PAID" ? p.amount : 0),
          0,
        ),
      0,
    );
    const avgCtr =
      totalImpressions > 0
        ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
        : 0;

    return {
      period,
      totalAds: ads.length,
      totalImpressions,
      totalClicks,
      avgCtr,
      totalRevenue,
      dailyBreakdown: ads.map((ad: any) => ({
        adId: ad.id,
        title: ad.title,
        impressions: ad.impressions,
        clicks: ad.clicks,
        ctr: computeCtr(ad.clicks, ad.impressions),
        revenue: ad.payments.reduce(
          (sum: number, p: any) => sum + (p.status === "PAID" ? p.amount : 0),
          0,
        ),
      })),
    };
  },

  async getSettlements(
    advertiser: any,
    query: { status?: string; page: number; pageSize: number },
  ) {
    const where: any = { advertiserId: advertiser.id };
    if (query.status) where.status = query.status;

    const [payments, total] = await Promise.all([
      db.adPayment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      db.adPayment.count({ where }),
    ]);

    return {
      items: payments.map((p: any) => ({
        id: p.id,
        amount: p.amount,
        status: p.status,
        razorpayOrderId: p.razorpayOrderId,
        razorpayPaymentId: p.razorpayPaymentId,
        createdAt: p.createdAt,
      })),
      meta: {
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  },

  async approveAd(advertiser: any, adId: string) {
    const ad = await db.ad.findFirst({
      where: { id: adId, advertiserId: advertiser.id },
    });
    if (!ad) throw new Error("Ad not found.");
    if (ad.status !== "PENDING_PAYMENT")
      throw new Error("Only pending ads can be approved.");

    const updated = await db.ad.update({
      where: { id: ad.id },
      data: {
        status: "ACTIVE",
        startDate: new Date(),
        endDate: addDays(new Date(), 30),
      },
    });
    return mapAd(updated);
  },

  async rejectAd(advertiser: any, adId: string, reason?: string) {
    const ad = await db.ad.findFirst({
      where: { id: adId, advertiserId: advertiser.id },
    });
    if (!ad) throw new Error("Ad not found.");

    const updated = await db.ad.update({
      where: { id: ad.id },
      data: {
        status: "PAUSED",
        description: reason
          ? `${ad.description}\n\nRejected: ${reason}`
          : ad.description,
      },
    });
    return mapAd(updated);
  },

  async register(input: AdvertiserRegisterInput) {
    const existing = await db.advertiser.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (existing) {
      throw new Error("Advertiser account already exists for this email.");
    }

    const advertiser = await db.advertiser.create({
      data: {
        businessName: input.businessName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        gstin: input.gstin,
        passwordHash: await bcrypt.hash(input.password, 12),
      },
    });

    const session = await issueAdvertiserToken({
      advertiserId: advertiser.id,
      email: advertiser.email,
      businessName: advertiser.businessName,
    });

    return {
      ...session,
      advertiser: {
        id: advertiser.id,
        businessName: advertiser.businessName,
        email: advertiser.email,
        phone: advertiser.phone,
        gstin: advertiser.gstin,
      },
    };
  },

  async login(input: AdvertiserLoginInput) {
    const advertiser = await db.advertiser.findUnique({
      where: { email: input.email.toLowerCase() },
    });

    if (!advertiser) {
      throw new Error("Invalid advertiser credentials.");
    }

    const validPassword = await bcrypt.compare(
      input.password,
      advertiser.passwordHash,
    );

    if (!validPassword) {
      throw new Error("Invalid advertiser credentials.");
    }

    const session = await issueAdvertiserToken({
      advertiserId: advertiser.id,
      email: advertiser.email,
      businessName: advertiser.businessName,
    });

    return {
      ...session,
      advertiser: {
        id: advertiser.id,
        businessName: advertiser.businessName,
        email: advertiser.email,
        phone: advertiser.phone,
        gstin: advertiser.gstin,
      },
    };
  },

  async getAdvertiserFromAuthorizationHeader(authorization?: string) {
    if (!authorization?.startsWith("Bearer ")) {
      throw new Error("Missing advertiser bearer token.");
    }

    return getAdvertiserFromToken(authorization.slice("Bearer ".length).trim());
  },

  async me(token: string) {
    const advertiser = await getAdvertiserFromToken(token);
    return {
      advertiser: {
        id: advertiser.id,
        businessName: advertiser.businessName,
        email: advertiser.email,
        phone: advertiser.phone,
        gstin: advertiser.gstin,
        createdAt: advertiser.createdAt,
      },
      plans: AD_PLANS,
    };
  },

  async createAd(advertiser: any, input: CreateAdInput) {
    const planConfig = getPlanConfig(input.plan);
    const uploaded = await uploadBannerAsset(advertiser.id, input);
    const imageUrl = uploaded?.imageUrl ?? input.imageUrl;

    if (!imageUrl) {
      throw new Error("Banner image is required.");
    }

    const ad = await db.ad.create({
      data: {
        advertiserId: advertiser.id,
        title: input.title,
        description: input.description,
        imageUrl,
        imageAssetId: uploaded?.imageAssetId ?? null,
        linkUrl: sanitizeLink(input.linkUrl),
        plan: input.plan,
        monthlyBudget: planConfig.price / 100,
        status: "PENDING_PAYMENT",
      },
    });

    return mapAd(ad);
  },

  async listAds(advertiser: any) {
    const ads = await db.ad.findMany({
      where: { advertiserId: advertiser.id },
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          take: 3,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return {
      items: ads.map(mapAd),
      plans: AD_PLANS,
    };
  },

  async getOpsQueue(advertiser: any) {
    const ads = await db.ad.findMany({
      where: { advertiserId: advertiser.id },
      include: {
        payments: {
          orderBy: { createdAt: "desc" },
          take: 3,
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const items = ads
      .map((ad: any) => {
        const readiness = getAdReadiness(mapAd(ad));
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: ad.id,
          title: ad.title,
          status: ad.status,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : ad.status === "PENDING_PAYMENT" ||
                  readiness.ad.daysRemaining <= 3
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: ad.updatedAt,
        };
      })
      .filter(Boolean);

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },

  async getAdReadiness(advertiser: any, adId: string) {
    const ad = await db.ad.findFirst({
      where: {
        id: adId,
        advertiserId: advertiser.id,
      },
    });

    if (!ad) {
      throw new Error("Ad not found.");
    }

    return getAdReadiness(mapAd(ad));
  },

  async updateAd(advertiser: any, adId: string, input: UpdateAdInput) {
    const existing = await db.ad.findFirst({
      where: {
        id: adId,
        advertiserId: advertiser.id,
      },
    });

    if (!existing) {
      throw new Error("Ad not found.");
    }

    const uploaded = await uploadBannerAsset(advertiser.id, input);
    const nextPlan = input.plan ?? existing.plan;
    const planConfig = getPlanConfig(nextPlan);
    const ad = await db.ad.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        linkUrl: input.linkUrl ?? existing.linkUrl,
        plan: nextPlan,
        monthlyBudget: planConfig.price / 100,
        status: input.status ?? existing.status,
        imageUrl: uploaded?.imageUrl ?? input.imageUrl ?? existing.imageUrl,
        imageAssetId: uploaded?.imageAssetId ?? existing.imageAssetId,
      },
    });

    const readiness = getAdReadiness(mapAd(ad));
    if (ad.status === "ACTIVE" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    return mapAd(ad);
  },

  async deleteAd(advertiser: any, adId: string) {
    const existing = await db.ad.findFirst({
      where: {
        id: adId,
        advertiserId: advertiser.id,
      },
    });

    if (!existing) {
      throw new Error("Ad not found.");
    }

    await db.adPayment.deleteMany({
      where: { adId: existing.id },
    });

    await db.ad.delete({
      where: { id: existing.id },
    });

    return { deleted: true };
  },

  async createPaymentOrder(advertiser: any, adId: string) {
    const ad = await db.ad.findFirst({
      where: {
        id: adId,
        advertiserId: advertiser.id,
      },
    });

    if (!ad) {
      throw new Error("Ad not found.");
    }

    const planConfig = getPlanConfig(ad.plan);
    const razorpay = getRazorpayClient();
    const receipt = `ad_${ad.id}_${Date.now()}`;
    let razorpayOrderId = `mock_${receipt}`;
    let provider: "RAZORPAY" | "MOCK" = "MOCK";

    if (razorpay) {
      const order = await razorpay.orders.create({
        amount: planConfig.price,
        currency: "INR",
        receipt,
        notes: {
          adId: ad.id,
          advertiserId: advertiser.id,
          plan: ad.plan,
        },
      });
      razorpayOrderId = order.id;
      provider = "RAZORPAY";
    }

    const payment = await db.adPayment.create({
      data: {
        advertiserId: advertiser.id,
        adId: ad.id,
        amount: planConfig.price / 100,
        razorpayOrderId,
        status: "CREATED",
      },
    });

    return {
      provider,
      keyId: env.RAZORPAY_KEY_ID,
      payment,
      order: {
        id: razorpayOrderId,
        amount: planConfig.price,
        currency: "INR",
        label: planConfig.label,
        position: planConfig.position,
        businessName: advertiser.businessName,
        email: advertiser.email,
        phone: advertiser.phone,
      },
    };
  },

  async verifyPayment(
    advertiser: any,
    adId: string,
    input: VerifyAdPaymentInput,
  ) {
    const ad = await db.ad.findFirst({
      where: {
        id: adId,
        advertiserId: advertiser.id,
      },
    });

    if (!ad) {
      throw new Error("Ad not found.");
    }

    const payment = await db.adPayment.findFirst({
      where: {
        adId: ad.id,
        advertiserId: advertiser.id,
        razorpayOrderId: input.razorpayOrderId,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!payment) {
      throw new Error("Payment order not found.");
    }

    const isMock = payment.razorpayOrderId.startsWith("mock_");

    if (!isMock) {
      const expectedSignature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
        .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
        .digest("hex");

      const signature = input.razorpaySignature || "";
      const signatureBuffer = Buffer.from(signature);
      const expectedSignatureBuffer = Buffer.from(expectedSignature);

      if (
        !input.razorpaySignature ||
        signatureBuffer.byteLength !== expectedSignatureBuffer.byteLength ||
        !timingSafeEqual(signatureBuffer, expectedSignatureBuffer)
      ) {
        await db.adPayment.update({
          where: { id: payment.id },
          data: {
            razorpayPaymentId: input.razorpayPaymentId,
            status: "FAILED",
          },
        });

        throw new Error("Invalid Razorpay signature.");
      }
    }

    const startDate = new Date();
    const endDate = addDays(startDate, 30);

    const [updatedPayment, updatedAd] = await Promise.all([
      db.adPayment.update({
        where: { id: payment.id },
        data: {
          razorpayPaymentId: input.razorpayPaymentId,
          status: "PAID",
        },
      }),
      db.ad.update({
        where: { id: ad.id },
        data: {
          status: "ACTIVE",
          startDate,
          endDate,
        },
      }),
    ]);

    const emailResult = await sendAdvertiserConfirmationEmail(
      advertiser,
      updatedAd,
    ).catch((error) => ({
      sent: false,
      reason:
        error instanceof Error
          ? error.message
          : "Unable to send confirmation email.",
    }));

    return {
      payment: updatedPayment,
      ad: mapAd(updatedAd),
      email: emailResult,
    };
  },

  async getActiveAd() {
    const ads = await db.ad.findMany({
      where: {
        status: "ACTIVE",
        endDate: { gt: new Date() },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    });

    const ad =
      planPriority
        .map((plan) => ads.find((item: any) => item.plan === plan))
        .find(Boolean) ?? null;

    if (!ad) {
      return houseAd;
    }

    await db.ad.update({
      where: { id: ad.id },
      data: {
        impressions: { increment: 1 },
      },
    });

    return {
      adId: ad.id,
      title: ad.title,
      description: ad.description,
      imageUrl: ad.imageUrl,
      linkUrl: ad.linkUrl,
      plan: ad.plan,
    };
  },

  async trackImpression(adId: string, _input: TrackAdEventInput) {
    await db.ad.update({
      where: { id: adId },
      data: {
        impressions: { increment: 1 },
      },
    });

    return { tracked: true };
  },

  async trackClick(adId: string, _input: TrackAdEventInput) {
    const ad = await db.ad.findUnique({
      where: { id: adId },
    });

    if (!ad) {
      throw new Error("Ad not found.");
    }

    await db.ad.update({
      where: { id: ad.id },
      data: {
        clicks: { increment: 1 },
      },
    });

    return {
      tracked: true,
      redirectUrl: ad.linkUrl,
    };
  },

  async getAdminOverview() {
    const [advertisers, activeAds, paidPayments] = await Promise.all([
      db.advertiser.findMany({
        include: {
          ads: {
            orderBy: { createdAt: "desc" },
            take: 3,
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.ad.findMany({
        where: {
          status: "ACTIVE",
          endDate: { gt: new Date() },
        },
        include: {
          advertiser: true,
        },
        orderBy: { updatedAt: "desc" },
      }),
      db.adPayment.findMany({
        where: {
          status: "PAID",
          createdAt: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
    ]);

    return {
      advertisers: advertisers.map((advertiser: any) => ({
        id: advertiser.id,
        businessName: advertiser.businessName,
        email: advertiser.email,
        phone: advertiser.phone,
        gstin: advertiser.gstin,
        createdAt: advertiser.createdAt,
        ads: advertiser.ads.map(mapAd),
      })),
      activeAds: activeAds.map((ad: any) => ({
        ...mapAd(ad),
        advertiser: {
          id: ad.advertiser.id,
          businessName: ad.advertiser.businessName,
          email: ad.advertiser.email,
        },
      })),
      revenueThisMonth: paidPayments.reduce(
        (sum: number, payment: any) => sum + payment.amount,
        0,
      ),
    };
  },

  async adminUpdateAd(adId: string, input: AdminUpdateAdInput) {
    const ad = await db.ad.findUnique({
      where: { id: adId },
    });

    if (!ad) {
      throw new Error("Ad not found.");
    }

    const updated = await db.ad.update({
      where: { id: ad.id },
      data: {
        status: input.status,
        endDate:
          input.extendDays > 0
            ? addDays(
                ad.endDate ? new Date(ad.endDate) : new Date(),
                input.extendDays,
              )
            : ad.endDate,
      },
    });

    return mapAd(updated);
  },
};
