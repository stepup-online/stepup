"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { SiteFrame } from "../../../components/site-frame";
import {
  authorizedAdvertiserRequest,
  fileToBase64,
  getAdvertiserToken
} from "../../../lib/advertiser-api";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

type PlanMap = Record<
  "BASIC" | "STANDARD" | "PREMIUM",
  {
    price: number;
    label: string;
    position: string;
  }
>;

type MePayload = {
  advertiser: {
    id: string;
    businessName: string;
    email: string;
    phone: string;
  };
  plans: PlanMap;
};

type CreatedAd = {
  id: string;
  title: string;
  description: string;
  plan: keyof PlanMap;
};

type PaymentPayload = {
  provider: "RAZORPAY" | "MOCK";
  keyId: string;
  order: {
    id: string;
    amount: number;
    currency: string;
    label: string;
    position: string;
    businessName: string;
    email: string;
    phone: string;
  };
};

type DraftState = {
  title: string;
  description: string;
  linkUrl: string;
  plan: keyof PlanMap;
  imageFile: File | null;
  imagePreview: string;
};

const initialDraft: DraftState = {
  title: "Get GST filing done by experts",
  description: "Reach operators already working inside StepUp's finance and compliance stack.",
  linkUrl: "https://stepup-online.net",
  plan: "STANDARD",
  imageFile: null,
  imagePreview: ""
};

async function ensureRazorpayLoaded() {
  if (window.Razorpay) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
    document.body.appendChild(script);
  });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value / 100);
}

export default function AdvertiserCreateAdPage() {
  const [token, setToken] = useState<string | null>(null);
  const [plans, setPlans] = useState<PlanMap | null>(null);
  const [advertiser, setAdvertiser] = useState<MePayload["advertiser"] | null>(null);
  const [draft, setDraft] = useState(initialDraft);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const savedToken = getAdvertiserToken();

    if (!savedToken) {
      return;
    }

    setToken(savedToken);
    void authorizedAdvertiserRequest<MePayload>("/api/v1/advertiser/me", savedToken)
      .then((result) => {
        setPlans(result.plans);
        setAdvertiser(result.advertiser);
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : "Unable to load advertiser session.");
      });
  }, []);

  const currentPlan = useMemo(() => (plans ? plans[draft.plan] : null), [plans, draft.plan]);

  async function activateAd(adId: string) {
    if (!token || !advertiser || !plans) {
      return;
    }

    const payment = await authorizedAdvertiserRequest<PaymentPayload>(
      `/api/v1/advertiser/ads/${adId}/pay`,
      token,
      { method: "POST" }
    );

    if (payment.provider === "MOCK") {
      await authorizedAdvertiserRequest(`/api/v1/advertiser/ads/${adId}/verify`, token, {
        method: "POST",
        body: JSON.stringify({
          razorpayOrderId: payment.order.id,
          razorpayPaymentId: `mockpay_${Date.now()}`
        })
      });
      return;
    }

    await ensureRazorpayLoaded();

    const checkout = new window.Razorpay!({
      key: payment.keyId,
      amount: payment.order.amount,
      currency: payment.order.currency,
      name: "StepUp Ads",
      description: payment.order.label,
      order_id: payment.order.id,
      prefill: {
        name: advertiser.businessName,
        email: advertiser.email,
        contact: advertiser.phone
      },
      handler: async (response: Record<string, string>) => {
        await authorizedAdvertiserRequest(`/api/v1/advertiser/ads/${adId}/verify`, token, {
          method: "POST",
          body: JSON.stringify({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature
          })
        });
        setMessage("Payment verified. Your ad is now active.");
      },
      theme: {
        color: "#1A3D54"
      }
    });

    checkout.open();
  }

  async function handleCreateAd(formData: FormData) {
    if (!token) {
      setError("Sign in as an advertiser first.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      let imageBase64: string | undefined;
      let imageName: string | undefined;
      let imageContentType: string | undefined;

      if (draft.imageFile) {
        imageBase64 = await fileToBase64(draft.imageFile);
        imageName = draft.imageFile.name;
        imageContentType = draft.imageFile.type || "image/png";
      }

      const created = await authorizedAdvertiserRequest<CreatedAd>("/api/v1/advertiser/ads", token, {
        method: "POST",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim(),
          linkUrl: String(formData.get("linkUrl") ?? "").trim(),
          plan: String(formData.get("plan") ?? draft.plan).trim(),
          imageBase64,
          imageName,
          imageContentType
        })
      });

      await activateAd(created.id);
      setMessage("Ad created and sent into the payment flow.");
      setDraft(initialDraft);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to create ad.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Advertiser</div>
          <h1>Create a sponsor banner and move directly into payment activation.</h1>
          <p>
            Pick a plan, upload the banner creative, preview the placement, and send it through the
            Razorpay flow in one motion.
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/advertiser/dashboard">
              Back to dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Setup</div>
          <h2>Create ad</h2>
          {!token ? (
            <p className="muted">
              Sign in from the advertiser dashboard first, then return here to create the ad and pay
              for activation.
            </p>
          ) : (
            <form className="auth-form workspace-form" action={(formData) => void handleCreateAd(formData)}>
              <label className="field">
                <span>Business or product name</span>
                <input
                  name="title"
                  value={draft.title}
                  onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Tagline</span>
                <textarea
                  name="description"
                  rows={3}
                  maxLength={100}
                  value={draft.description}
                  onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Destination URL</span>
                <input
                  name="linkUrl"
                  type="url"
                  value={draft.linkUrl}
                  onChange={(event) => setDraft((current) => ({ ...current, linkUrl: event.target.value }))}
                  required
                />
              </label>
              <label className="field">
                <span>Plan</span>
                <select
                  name="plan"
                  value={draft.plan}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, plan: event.target.value as keyof PlanMap }))
                  }
                >
                  {plans
                    ? Object.entries(plans).map(([key, plan]) => (
                        <option key={key} value={key}>
                          {key} - {plan.label} - {plan.position}
                        </option>
                      ))
                    : (
                      <>
                        <option value="BASIC">BASIC</option>
                        <option value="STANDARD">STANDARD</option>
                        <option value="PREMIUM">PREMIUM</option>
                      </>
                    )}
                </select>
              </label>
              <label className="field">
                <span>Banner image</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(event) => {
                    const file = event.target.files?.[0] ?? null;
                    setDraft((current) => ({
                      ...current,
                      imageFile: file,
                      imagePreview: file ? URL.createObjectURL(file) : ""
                    }));
                  }}
                />
                <small className="muted">Recommended sizes: 728x90 or 320x50</small>
              </label>
              <button className="button button-primary" type="submit" disabled={submitting}>
                {submitting ? "Processing..." : "Proceed to payment"}
              </button>
            </form>
          )}
          {currentPlan ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Selected plan</strong>
                <p>{currentPlan.label}</p>
                <p>{currentPlan.position}</p>
                <p>{formatCurrency(currentPlan.price)}</p>
              </div>
            </div>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
          {message ? <p className="muted">{message}</p> : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Preview</div>
          <h2>Invoice tool banner preview</h2>
          <div className="ad-preview">
            <div className="ad-preview-window" style={{ "--ad-accent": "#84A9C0" } as CSSProperties}>
              <div className="ad-preview-kicker">Sponsored</div>
              <h3>{draft.title}</h3>
              <p>{draft.description}</p>
              <div className="ad-preview-footer">
                <span>{currentPlan?.position ?? "placement"}</span>
                <strong>{currentPlan ? formatCurrency(currentPlan.price) : "Choose a plan"}</strong>
              </div>
            </div>
            {draft.imagePreview ? (
              <Image className="uploaded-preview" src={draft.imagePreview} alt="Ad preview upload" width={728} height={90} unoptimized />
            ) : (
              <p className="muted">Upload a banner image to preview the creative that will be stored in MinIO/local storage.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
