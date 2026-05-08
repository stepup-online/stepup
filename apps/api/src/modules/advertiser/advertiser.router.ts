import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  adAnalyticsQuerySchema,
  adminUpdateAdSchema,
  advertiserLoginSchema,
  advertiserRegisterSchema,
  createAdSchema,
  creativeActionSchema,
  settlementQuerySchema,
  trackAdEventSchema,
  updateAdSchema,
  verifyAdPaymentSchema,
} from "./advertiser.schema";
import { timingSafeEqual } from "node:crypto";
import { advertiserService } from "./advertiser.service";
import { env } from "../../config/env";

function invalidPayload(
  reply: FastifyReply,
  message: string,
  errors: Record<string, string[] | undefined>,
) {
  return reply.code(400).send({ message, errors });
}

async function requireAdvertiser(request: FastifyRequest, reply: FastifyReply) {
  try {
    return await advertiserService.getAdvertiserFromAuthorizationHeader(
      request.headers.authorization,
    );
  } catch (error) {
    reply.code(401).send({
      message:
        error instanceof Error
          ? error.message
          : "Advertiser authentication required.",
    });
    return null;
  }
}

function requireAdminPassword(request: FastifyRequest, reply: FastifyReply) {
  const providedPassword = String(request.headers["x-admin-password"] || "");
  const expectedPassword = env.AD_ADMIN_PASSWORD;

  const bufProvided = Buffer.from(providedPassword);
  const bufExpected = Buffer.from(expectedPassword);

  const isValid =
    bufProvided.byteLength === bufExpected.byteLength &&
    timingSafeEqual(bufProvided, bufExpected);

  if (!isValid) {
    reply.code(401).send({ message: "Invalid admin password." });
    return false;
  }

  return true;
}

export async function advertiserRouter(server: FastifyInstance) {
  server.post("/api/v1/advertiser/register", async (request, reply) => {
    const parsed = advertiserRegisterSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid advertiser registration payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply
        .code(201)
        .send(await advertiserService.register(parsed.data));
    } catch (error) {
      return reply.code(409).send({
        message:
          error instanceof Error
            ? error.message
            : "Unable to register advertiser.",
      });
    }
  });

  server.post("/api/v1/advertiser/login", async (request, reply) => {
    const parsed = advertiserLoginSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid advertiser login payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(await advertiserService.login(parsed.data));
    } catch (error) {
      return reply.code(401).send({
        message:
          error instanceof Error
            ? error.message
            : "Unable to log in advertiser.",
      });
    }
  });

  server.get("/api/v1/advertiser/me", async (request, reply) => {
    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return reply
        .code(401)
        .send({ message: "Missing advertiser bearer token." });
    }

    try {
      return reply.send(
        await advertiserService.me(authHeader.slice("Bearer ".length).trim()),
      );
    } catch (error) {
      return reply.code(401).send({
        message:
          error instanceof Error ? error.message : "Invalid advertiser token.",
      });
    }
  });

  server.post("/api/v1/advertiser/ads", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    const parsed = createAdSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid ad payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply
        .code(201)
        .send(await advertiserService.createAd(advertiser, parsed.data));
    } catch (error) {
      return reply.code(409).send({
        message:
          error instanceof Error ? error.message : "Unable to create ad.",
      });
    }
  });

  server.get("/api/v1/advertiser/ads", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    return reply.send(await advertiserService.listAds(advertiser));
  });

  server.get("/api/v1/advertiser/ops-queue", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    return reply.send(await advertiserService.getOpsQueue(advertiser));
  });

  server.get("/api/v1/advertiser/ads/:id/readiness", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    try {
      return reply.send(
        await advertiserService.getAdReadiness(
          advertiser,
          String((request.params as { id: string }).id),
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to load ad readiness.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.patch("/api/v1/advertiser/ads/:id", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    const parsed = updateAdSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid ad update payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(
        await advertiserService.updateAd(
          advertiser,
          String((request.params as { id: string }).id),
          parsed.data,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to update ad.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.delete("/api/v1/advertiser/ads/:id", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    try {
      return reply.send(
        await advertiserService.deleteAd(
          advertiser,
          String((request.params as { id: string }).id),
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to delete ad.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.post("/api/v1/advertiser/ads/:id/pay", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    try {
      return reply.send(
        await advertiserService.createPaymentOrder(
          advertiser,
          String((request.params as { id: string }).id),
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to create payment order.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.post("/api/v1/advertiser/ads/:id/verify", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);

    if (!advertiser) {
      return;
    }

    const parsed = verifyAdPaymentSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid payment verification payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(
        await advertiserService.verifyPayment(
          advertiser,
          String((request.params as { id: string }).id),
          parsed.data,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to verify advertiser payment.";
      return reply
        .code(message.includes("not found") ? 404 : 409)
        .send({ message });
    }
  });

  server.get("/api/v1/ads/active", async (_request, reply) => {
    return reply.send(await advertiserService.getActiveAd());
  });

  server.post("/api/v1/ads/:id/impression", async (request, reply) => {
    const parsed = trackAdEventSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid impression payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(
        await advertiserService.trackImpression(
          String((request.params as { id: string }).id),
          parsed.data,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to track impression.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.post("/api/v1/ads/:id/click", async (request, reply) => {
    const parsed = trackAdEventSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid click payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(
        await advertiserService.trackClick(
          String((request.params as { id: string }).id),
          parsed.data,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to track click.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.get("/api/v1/advertiser/analytics", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);
    if (!advertiser) return;
    const parsed = adAnalyticsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid analytics query.",
        parsed.error.flatten().fieldErrors,
      );
    }
    return reply.send(
      await advertiserService.getAnalytics(advertiser, parsed.data.period),
    );
  });

  server.get("/api/v1/advertiser/settlements", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);
    if (!advertiser) return;
    const parsed = settlementQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid settlement query.",
        parsed.error.flatten().fieldErrors,
      );
    }
    return reply.send(
      await advertiserService.getSettlements(advertiser, parsed.data),
    );
  });

  server.post("/api/v1/advertiser/ads/:id/approve", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);
    if (!advertiser) return;
    try {
      return reply.send(
        await advertiserService.approveAd(
          advertiser,
          String((request.params as { id: string }).id),
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to approve ad.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.post("/api/v1/advertiser/ads/:id/reject", async (request, reply) => {
    const advertiser = await requireAdvertiser(request, reply);
    if (!advertiser) return;
    const parsed = creativeActionSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid creative action payload.",
        parsed.error.flatten().fieldErrors,
      );
    }
    try {
      return reply.send(
        await advertiserService.rejectAd(
          advertiser,
          String((request.params as { id: string }).id),
          parsed.data.reason,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to reject ad.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });

  server.get("/api/v1/admin/ads", async (request, reply) => {
    if (!requireAdminPassword(request, reply)) {
      return;
    }

    return reply.send(await advertiserService.getAdminOverview());
  });

  server.post("/api/v1/admin/ads/:id", async (request, reply) => {
    if (!requireAdminPassword(request, reply)) {
      return;
    }

    const parsed = adminUpdateAdSchema.safeParse(request.body);

    if (!parsed.success) {
      return invalidPayload(
        reply,
        "Invalid admin ad update payload.",
        parsed.error.flatten().fieldErrors,
      );
    }

    try {
      return reply.send(
        await advertiserService.adminUpdateAd(
          String((request.params as { id: string }).id),
          parsed.data,
        ),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to update ad.";
      return reply
        .code(message === "Ad not found." ? 404 : 409)
        .send({ message });
    }
  });
}
