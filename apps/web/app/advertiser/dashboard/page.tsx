"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import {
  advertiserApiRequest,
  authorizedAdvertiserRequest,
  clearAdvertiserToken,
  getAdvertiserToken,
  saveAdvertiserToken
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

type AdvertiserProfile = {
  id: string;
  businessName: string;
  email: string;
  phone: string;
  gstin: string | null;
  createdAt?: string;
};

type AdItem = {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  linkUrl: string;
  plan: keyof PlanMap;
  monthlyBudget: number;
  status: "PENDING_PAYMENT" | "ACTIVE" | "PAUSED" | "EXPIRED";
  startDate: string | null;
  endDate: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  daysRemaining: number;
};

type MePayload = {
  advertiser: AdvertiserProfile;
  plans: PlanMap;
};

type AdsPayload = {
  items: AdItem[];
  plans: PlanMap;
};

type AdReadiness = {
  ad: AdItem;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hasImage: boolean;
    hasLink: boolean;
    hasBudget: boolean;
    hasSchedule: boolean;
  };
};

type AdvertiserOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

type AuthPayload = {
  token: string;
  expiresAt: string;
  advertiser: AdvertiserProfile;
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

const loginInitial = { email: "", password: "" };
const registerInitial = { businessName: "", email: "", phone: "", gstin: "", password: "" };

function formatStatus(value: string) {
  return value.replaceAll("_", " ").toLowerCase();
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

function computeSummary(items: AdItem[]) {
  const activeAds = items.filter((item) => item.status === "ACTIVE").length;
  const impressions = items.reduce((sum, item) => sum + item.impressions, 0);
  const clicks = items.reduce((sum, item) => sum + item.clicks, 0);
  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
  return {
    totalAds: items.length,
    activeAds,
    impressions,
    clicks,
    ctr
  };
}

async function ensureRazorpayLoaded() {
  if (window.Razorpay) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Unable to load Razorpay checkout.")), {
        once: true
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
    document.body.appendChild(script);
  });
}

export default function AdvertiserDashboardPage() {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<AdvertiserProfile | null>(null);
  const [plans, setPlans] = useState<PlanMap | null>(null);
  const [ads, setAds] = useState<AdItem[]>([]);
  const [opsQueue, setOpsQueue] = useState<AdvertiserOpsQueue | null>(null);
  const [activeAdId, setActiveAdId] = useState("");
  const [readiness, setReadiness] = useState<AdReadiness | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [loginForm, setLoginForm] = useState(loginInitial);
  const [registerForm, setRegisterForm] = useState(registerInitial);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard(activeToken: string) {
    setLoading(true);
    try {
      const [me, adList, ops] = await Promise.all([
        authorizedAdvertiserRequest<MePayload>("/api/v1/advertiser/me", activeToken),
        authorizedAdvertiserRequest<AdsPayload>("/api/v1/advertiser/ads", activeToken),
        authorizedAdvertiserRequest<AdvertiserOpsQueue>("/api/v1/advertiser/ops-queue", activeToken)
      ]);
      setProfile(me.advertiser);
      setPlans(adList.plans ?? me.plans);
      setAds(adList.items);
      setOpsQueue(ops);
      setActiveAdId((current) => (adList.items.some((item) => item.id === current) ? current : adList.items[0]?.id ?? ""));
      setToken(activeToken);
      setError(null);
    } catch (loadError) {
      clearAdvertiserToken();
      setToken(null);
      setProfile(null);
      setAds([]);
      setError(loadError instanceof Error ? loadError.message : "Unable to load advertiser dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const savedToken = getAdvertiserToken();

    if (!savedToken) {
      setLoading(false);
      return;
    }

    void loadDashboard(savedToken);
  }, []);

  const activeAd = useMemo(
    () => ads.find((item) => item.id === activeAdId) ?? ads[0] ?? null,
    [activeAdId, ads]
  );

  useEffect(() => {
    if (!token || !activeAd) {
      setReadiness(null);
      return;
    }

    void authorizedAdvertiserRequest<AdReadiness>(`/api/v1/advertiser/ads/${activeAd.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [token, activeAd?.id]);

  const summary = useMemo(() => computeSummary(ads), [ads]);

  async function handleLoginSubmit(formData: FormData) {
    setError(null);
    setMessage(null);
    try {
      const result = await advertiserApiRequest<AuthPayload>("/api/v1/advertiser/login", {
        method: "POST",
        body: JSON.stringify({
          email: String(formData.get("email") ?? ""),
          password: String(formData.get("password") ?? "")
        })
      });
      saveAdvertiserToken(result.token);
      setLoginForm(loginInitial);
      setMessage("Advertiser session started.");
      await loadDashboard(result.token);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to log in advertiser.");
    }
  }

  async function handleRegisterSubmit(formData: FormData) {
    setError(null);
    setMessage(null);
    try {
      const result = await advertiserApiRequest<AuthPayload>("/api/v1/advertiser/register", {
        method: "POST",
        body: JSON.stringify({
          businessName: String(formData.get("businessName") ?? ""),
          email: String(formData.get("email") ?? ""),
          phone: String(formData.get("phone") ?? ""),
          gstin: String(formData.get("gstin") ?? "") || undefined,
          password: String(formData.get("password") ?? "")
        })
      });
      saveAdvertiserToken(result.token);
      setRegisterForm(registerInitial);
      setMessage("Advertiser account created.");
      await loadDashboard(result.token);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to register advertiser.");
    }
  }

  async function handlePayment(adId: string) {
    if (!token || !profile) {
      return;
    }

    setMessage("Preparing payment order...");
    setError(null);

    try {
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
        setMessage("Mock payment verified and ad activated.");
        await loadDashboard(token);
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
          name: profile.businessName,
          email: profile.email,
          contact: profile.phone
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
          setMessage("Payment verified and ad activated.");
          await loadDashboard(token);
        },
        theme: {
          color: "#1A3D54"
        }
      });

      checkout.open();
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : "Unable to activate ad.");
    }
  }

  async function handleStatusChange(adId: string, status: "ACTIVE" | "PAUSED") {
    if (!token) {
      return;
    }

    setMessage(status === "PAUSED" ? "Pausing ad..." : "Resuming ad...");
    setError(null);

    try {
      await authorizedAdvertiserRequest(`/api/v1/advertiser/ads/${adId}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await loadDashboard(token);
      setMessage(status === "PAUSED" ? "Ad paused." : "Ad resumed.");
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Unable to update ad status.");
    }
  }

  function handleLogout() {
    clearAdvertiserToken();
    setToken(null);
    setProfile(null);
    setAds([]);
    setMessage("Advertiser session cleared.");
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Advertiser</div>
          <h1>Launch sponsored placements and watch the full payout-to-performance loop.</h1>
          <p>
            Create ads, activate them with Razorpay, and track impressions, clicks, and days
            remaining from one simple advertiser dashboard.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/advertiser/create-ad">
              Create ad
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        {!token || !profile ? (
          <>
            <article className="panel auth-card">
              <div className="eyebrow">Access</div>
              <h2>Advertiser auth</h2>
              <div className="pill-group">
                <button
                  type="button"
                  className={`status-pill${authMode === "login" ? " is-active" : ""}`}
                  onClick={() => setAuthMode("login")}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`status-pill${authMode === "register" ? " is-active" : ""}`}
                  onClick={() => setAuthMode("register")}
                >
                  Register
                </button>
              </div>
              {authMode === "login" ? (
                <form className="auth-form workspace-form" action={(formData) => void handleLoginSubmit(formData)}>
                  <label className="field">
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                      value={loginForm.email}
                      onChange={(event) => setLoginForm((current) => ({ ...current, email: event.target.value }))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Password</span>
                    <input
                      name="password"
                      type="password"
                      value={loginForm.password}
                      onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
                      required
                    />
                  </label>
                  <button className="button button-primary" type="submit">
                    Sign in
                  </button>
                </form>
              ) : (
                <form className="auth-form workspace-form" action={(formData) => void handleRegisterSubmit(formData)}>
                  <label className="field">
                    <span>Business name</span>
                    <input
                      name="businessName"
                      value={registerForm.businessName}
                      onChange={(event) =>
                        setRegisterForm((current) => ({ ...current, businessName: event.target.value }))
                      }
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Email</span>
                    <input
                      name="email"
                      type="email"
                      value={registerForm.email}
                      onChange={(event) => setRegisterForm((current) => ({ ...current, email: event.target.value }))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Phone</span>
                    <input
                      name="phone"
                      value={registerForm.phone}
                      onChange={(event) => setRegisterForm((current) => ({ ...current, phone: event.target.value }))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>GSTIN</span>
                    <input
                      name="gstin"
                      value={registerForm.gstin}
                      onChange={(event) => setRegisterForm((current) => ({ ...current, gstin: event.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span>Password</span>
                    <input
                      name="password"
                      type="password"
                      value={registerForm.password}
                      onChange={(event) =>
                        setRegisterForm((current) => ({ ...current, password: event.target.value }))
                      }
                      required
                    />
                  </label>
                  <button className="button button-primary" type="submit">
                    Create advertiser account
                  </button>
                </form>
              )}
              {error ? <p className="form-error">{error}</p> : null}
              {message ? <p className="muted">{message}</p> : null}
            </article>
            <article className="panel auth-card">
              <div className="eyebrow">Plans</div>
              <h2>Monthly placements</h2>
              <div className="stack-list">
                {Object.entries(plans ?? {}).map(([key, plan]) => (
                  <div className="stack-item" key={key}>
                    <strong>{key}</strong>
                    <p>{plan.label}</p>
                    <p>{plan.position}</p>
                  </div>
                ))}
                {!plans ? <p className="muted">Sign in to load advertiser plan metadata.</p> : null}
              </div>
            </article>
          </>
        ) : (
          <>
            <article className="panel auth-card workspace-wide">
              <div className="eyebrow">Account</div>
              <h2>{profile.businessName}</h2>
              <div className="workspace-metrics">
                <div>
                  <strong>Total ads</strong>
                  <p>{summary.totalAds}</p>
                </div>
                <div>
                  <strong>Active ads</strong>
                  <p>{summary.activeAds}</p>
                </div>
                <div>
                  <strong>Impressions</strong>
                  <p>{summary.impressions.toLocaleString("en-IN")}</p>
                </div>
                <div>
                  <strong>CTR</strong>
                  <p>{summary.ctr}%</p>
                </div>
              </div>
              {opsQueue ? (
                <div className="workspace-metrics">
                  <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
                  <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
                  <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
                  <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
                </div>
              ) : null}
              <div className="workspace-inline-actions">
                <Link className="button button-secondary" href="/advertiser/create-ad">
                  New ad
                </Link>
                <button className="button button-secondary" type="button" onClick={handleLogout}>
                  Log out
                </button>
              </div>
            </article>

            <article className="panel auth-card workspace-wide">
              <div className="eyebrow">Ads</div>
              <h2>Campaign table</h2>
              {loading ? <p className="muted">Loading advertiser ads...</p> : null}
              {error ? <p className="form-error">{error}</p> : null}
              {message ? <p className="muted">{message}</p> : null}
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Ad readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Ad needs review"
                          : "Ad is healthy"}
                    </strong>
                    <p>Recommended action: {readiness.recommendedAction.replace(/_/g, " ")}</p>
                    <p>
                      Image: {readiness.metrics.hasImage ? "Yes" : "No"} | Link: {readiness.metrics.hasLink ? "Yes" : "No"} | Schedule: {readiness.metrics.hasSchedule ? "Yes" : "No"}
                    </p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="table-shell">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>Status</th>
                      <th>Plan</th>
                      <th>Impressions</th>
                      <th>Clicks</th>
                      <th>CTR</th>
                      <th>Days left</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ads.length ? (
                      ads.map((ad) => (
                        <tr key={ad.id} onClick={() => setActiveAdId(ad.id)}>
                          <td>
                            <strong>{ad.title}</strong>
                            <p>{ad.description}</p>
                            <p>{formatCurrency(ad.monthlyBudget)}</p>
                          </td>
                          <td>
                            <span className={`status-pill is-active status-${ad.status.toLowerCase()}`}>
                              {formatStatus(ad.status)}
                            </span>
                          </td>
                          <td>{ad.plan}</td>
                          <td>{ad.impressions.toLocaleString("en-IN")}</td>
                          <td>{ad.clicks.toLocaleString("en-IN")}</td>
                          <td>{ad.ctr}%</td>
                          <td>{ad.daysRemaining}</td>
                          <td>
                            <div className="table-actions">
                              <button className="button button-primary" type="button" onClick={() => void handlePayment(ad.id)}>
                                Renew
                              </button>
                              {ad.status === "ACTIVE" ? (
                                <button
                                  className="button button-secondary"
                                  type="button"
                                  onClick={() => void handleStatusChange(ad.id, "PAUSED")}
                                >
                                  Pause
                                </button>
                              ) : null}
                              {ad.status === "PAUSED" ? (
                                <button
                                  className="button button-secondary"
                                  type="button"
                                  onClick={() => void handleStatusChange(ad.id, "ACTIVE")}
                                >
                                  Resume
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={8}>No ads yet. Create your first ad to start the payment and serving flow.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="panel auth-card workspace-wide">
              <div className="eyebrow">Advertiser ops</div>
              <h2>Creative, payment, and activation issues that need follow-up</h2>
              <div className="workspace-list">
                {opsQueue?.items.length ? (
                  opsQueue.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`workspace-list-item workspace-list-button${activeAd?.id === item.id ? " is-active" : ""}`}
                      onClick={() => setActiveAdId(item.id)}
                    >
                      <div>
                        <strong>{item.title}</strong>
                        <p>{item.priority.toUpperCase()} | {formatStatus(item.status)}</p>
                        <p>{item.reasons[0]}</p>
                      </div>
                      <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                    </button>
                  ))
                ) : (
                  <p className="muted">Advertiser queue is healthy right now.</p>
                )}
              </div>
            </article>
          </>
        )}
      </section>
    </SiteFrame>
  );
}
