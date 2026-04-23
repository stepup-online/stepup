"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { advertiserApiRequest } from "../../../lib/advertiser-api";

type AdminAdvertiser = {
  id: string;
  businessName: string;
  email: string;
  phone: string;
  gstin: string | null;
  createdAt: string;
  ads: Array<{
    id: string;
    title: string;
    plan: string;
    status: string;
    ctr: number;
    daysRemaining: number;
  }>;
};

type AdminAd = {
  id: string;
  title: string;
  description: string;
  plan: string;
  status: string;
  monthlyBudget: number;
  impressions: number;
  clicks: number;
  ctr: number;
  daysRemaining: number;
  advertiser: {
    id: string;
    businessName: string;
    email: string;
  };
};

type AdminOverview = {
  advertisers: AdminAdvertiser[];
  activeAds: AdminAd[];
  revenueThisMonth: number;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value);
}

export default function AdminAdsPage() {
  const [password, setPassword] = useState("");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [selectedAdId, setSelectedAdId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadOverview(currentPassword: string) {
    setLoading(true);
    setError(null);

    try {
      const result = await advertiserApiRequest<AdminOverview>("/api/v1/admin/ads", {
        headers: {
          "x-admin-password": currentPassword
        }
      });
      setOverview(result);
      setSelectedAdId((current) => current ?? result.activeAds[0]?.id ?? null);
      setMessage("Admin ad overview loaded.");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load admin ads.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const remembered = localStorage.getItem("stepup.admin.ads.password");

    if (!remembered) {
      return;
    }

    setPassword(remembered);
    void loadOverview(remembered);
  }, []);

  const selectedAd =
    overview?.activeAds.find((item) => item.id === selectedAdId) ?? overview?.activeAds[0] ?? null;

  const counts = useMemo(
    () => ({
      advertisers: overview?.advertisers.length ?? 0,
      activeAds: overview?.activeAds.length ?? 0,
      revenue: overview?.revenueThisMonth ?? 0
    }),
    [overview]
  );

  async function handleAdminAction(status: "ACTIVE" | "PAUSED" | "EXPIRED", extendDays = 0) {
    if (!password || !selectedAd) {
      return;
    }

    setError(null);
    setMessage("Updating ad status...");

    try {
      await advertiserApiRequest(`/api/v1/admin/ads/${selectedAd.id}`, {
        method: "POST",
        headers: {
          "x-admin-password": password
        },
        body: JSON.stringify({ status, extendDays })
      });
      localStorage.setItem("stepup.admin.ads.password", password);
      await loadOverview(password);
      setMessage(`Ad updated to ${status.toLowerCase()}.`);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Unable to update ad.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Admin</div>
          <h1>Review all advertisers, live placements, and monthly ad revenue.</h1>
          <p>
            This is the simple internal moderation console for approving, pausing, extending, and
            monitoring sponsor ads across the platform.
          </p>
          <div className="hero-actions">
            <Link className="button button-secondary" href="/advertiser/dashboard">
              Advertiser dashboard
            </Link>
            <Link className="button button-secondary" href="/advertiser/create-ad">
              Create ad
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Access</div>
          <h2>Admin password</h2>
          <form
            className="auth-form workspace-form"
            action={() => {
              localStorage.setItem("stepup.admin.ads.password", password);
              void loadOverview(password);
            }}
          >
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button className="button button-primary" type="submit" disabled={!password || loading}>
              {loading ? "Loading..." : "Open admin view"}
            </button>
          </form>
          {error ? <p className="form-error">{error}</p> : null}
          {message ? <p className="muted">{message}</p> : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Overview</div>
          <h2>Revenue and supply</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Advertisers</strong>
              <p>{counts.advertisers}</p>
            </div>
            <div>
              <strong>Active ads</strong>
              <p>{counts.activeAds}</p>
            </div>
            <div>
              <strong>Revenue this month</strong>
              <p>{formatCurrency(counts.revenue)}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Live ads</div>
          <h2>Current placements</h2>
          <div className="workspace-list">
            {overview?.activeAds.length ? (
              overview.activeAds.map((ad) => (
                <button
                  key={ad.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${selectedAd?.id === ad.id ? " is-active" : ""}`}
                  onClick={() => setSelectedAdId(ad.id)}
                >
                  <div>
                    <strong>{ad.title}</strong>
                    <p>{ad.advertiser.businessName}</p>
                    <p>{ad.plan} | CTR {ad.ctr}% | {ad.daysRemaining} days left</p>
                  </div>
                  <span>{ad.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">No active ads yet.</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Moderation</div>
          <h2>Selected ad</h2>
          {selectedAd ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>{selectedAd.title}</strong>
                <p>{selectedAd.description}</p>
                <p>{selectedAd.advertiser.businessName}</p>
              </div>
              <div className="stack-item">
                <strong>Performance</strong>
                <p>{selectedAd.impressions.toLocaleString("en-IN")} impressions</p>
                <p>{selectedAd.clicks.toLocaleString("en-IN")} clicks</p>
                <p>{selectedAd.ctr}% CTR</p>
              </div>
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleAdminAction("ACTIVE")}>
                  Approve
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleAdminAction("PAUSED")}>
                  Pause
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleAdminAction("ACTIVE", 30)}>
                  Extend 30 days
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleAdminAction("EXPIRED")}>
                  Expire
                </button>
              </div>
            </div>
          ) : (
            <p className="muted">Select an ad from the list to moderate it.</p>
          )}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Advertisers</div>
          <h2>All advertiser accounts</h2>
          <div className="table-shell">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Contact</th>
                  <th>GSTIN</th>
                  <th>Recent ads</th>
                </tr>
              </thead>
              <tbody>
                {overview?.advertisers.length ? (
                  overview.advertisers.map((advertiser) => (
                    <tr key={advertiser.id}>
                      <td>
                        <strong>{advertiser.businessName}</strong>
                        <p>{new Date(advertiser.createdAt).toLocaleDateString("en-IN")}</p>
                      </td>
                      <td>
                        <p>{advertiser.email}</p>
                        <p>{advertiser.phone}</p>
                      </td>
                      <td>{advertiser.gstin || "-"}</td>
                      <td>
                        {advertiser.ads.length ? (
                          advertiser.ads.map((ad) => (
                            <p key={ad.id}>
                              {ad.title} - {ad.plan} - {ad.status}
                            </p>
                          ))
                        ) : (
                          <p>No ads yet.</p>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4}>No advertiser accounts loaded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
