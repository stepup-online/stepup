"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type BillingPlan = {
  id: string;
  name: string;
  interval: string;
  price: number;
  subscribers: number;
  mrr: number;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  dunningReminderDays?: number[];
  dunningGraceDays?: number;
  dunningCancelAfterDays?: number | null;
  createdAt: string;
};

type BillingSummary = {
  totalPlans: number;
  activePlans: number;
  draftPlans: number;
  archivedPlans: number;
  subscribers: number;
  mrr: number;
  arr: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  pastDueSubscriptions: number;
  renewalsDueSoon: number;
  recentCollections: number;
  last30DayCollections: number;
  revenueAtRisk: number;
};

type BillingListMeta = {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

type BillingSubscription = {
  id: string;
  customerName: string;
  customerEmail: string;
  seats: number;
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED";
  latestCheckoutPageId?: string | null;
  latestCheckoutPageUrl?: string | null;
  lastCollectedAt?: string | null;
  lastCollectedAmount?: number | null;
  lastCollectionReference?: string | null;
  renewsAt: string | null;
};

type BillingRenewalQueueItem = {
  id: string;
  billingPlanId: string;
  planName: string;
  customerName: string;
  customerEmail: string;
  seats: number;
  status: "TRIAL" | "ACTIVE" | "PAST_DUE" | "CANCELLED";
  renewsAt: string | null;
  daysUntilRenewal: number | null;
  amountAtRisk: number;
  recommendedAction: string;
};

type BillingReadiness = {
  subscriptionId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canRenew: boolean;
  canCreateCollectionLink: boolean;
};

type BillingPlanReadiness = {
  planId: string;
  blockers: string[];
  warnings: string[];
  recommendedActions: string[];
  canActivate: boolean;
  canArchive: boolean;
  metrics: {
    configuredSubscribers: number;
    activeSubscriptions: number;
    liveSeats: number;
    calculatedMrr: number;
    hasRevenue: boolean;
  };
};

type BillingOpsItem = {
  id: string;
  customerName: string;
  customerEmail: string;
  planName: string;
  status: string;
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  reasons: string[];
  amountAtRisk: number;
};

type BillingOpsQueue = {
  items: BillingOpsItem[];
  total: number;
  critical: number;
  high: number;
  medium: number;
};

type BillingCollectionLinkResult = {
  subscriptionId: string;
  checkoutPageId: string;
  paymentLinkUrl: string | null;
  paymentLinkStatus: string | null;
  paymentProvider: string | null;
};

type BillingSubscriptionAccountingSummary = {
  subscriptionId: string;
  customerName: string;
  planName: string;
  status: string;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  references: string[];
  accountLines: Array<{
    accountId: string;
    code: string;
    name: string;
    category: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  journals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }>;
  revenueRecognition?: {
    recognizedRevenue: number;
    deferredRevenue: number;
    recognizedThrough: string | null;
    nextRecognitionAt: string | null;
  };
};

type BillingPlanAccountingSummary = {
  planId: string;
  planName: string;
  status: string;
  subscriptionCount: number;
  journalCount: number;
  totalDebit: number;
  totalCredit: number;
  totalCollected: number;
  references: string[];
  accountLines: Array<{
    accountId: string;
    code: string;
    name: string;
    category: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  journals: Array<{
    reference: string;
    description: string;
    entryDate: string;
    debit: number;
    credit: number;
    lines: Array<{
      accountId: string;
      code: string;
      name: string;
      category: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
  }>;
};

type BillingExportResponse = {
  format: "csv" | "json";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type BillingDunningDrilldown = {
  items: Array<{
    id: string;
    customerName: string;
    customerEmail: string;
    planName: string;
    status: string;
    renewsAt: string | null;
    latestDunningAt: string | null;
    nextDunningAt: string | null;
    dunningStage: string | null;
    shouldCancel: boolean;
    recognizedRevenue: number;
    deferredRevenue: number;
    nextRecognitionAt: string | null;
  }>;
  summary: {
    total: number;
    pendingDunning: number;
    cancellationCandidates: number;
    deferredRevenue: number;
    recognizedRevenue: number;
  };
};

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceBillingPage() {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [meta, setMeta] = useState<BillingListMeta | null>(null);
  const [subscriptions, setSubscriptions] = useState<BillingSubscription[]>([]);
  const [renewalQueue, setRenewalQueue] = useState<BillingRenewalQueueItem[]>([]);
  const [opsQueue, setOpsQueue] = useState<BillingOpsQueue | null>(null);
  const [selectedSubscriptionId, setSelectedSubscriptionId] = useState("");
  const [subscriptionReadiness, setSubscriptionReadiness] = useState<BillingReadiness | null>(null);
  const [subscriptionAccountingSummary, setSubscriptionAccountingSummary] =
    useState<BillingSubscriptionAccountingSummary | null>(null);
  const [planReadiness, setPlanReadiness] = useState<BillingPlanReadiness | null>(null);
  const [planAccountingSummary, setPlanAccountingSummary] = useState<BillingPlanAccountingSummary | null>(null);
  const [dunningDrilldown, setDunningDrilldown] = useState<BillingDunningDrilldown | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePlanId, setActivePlanId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | BillingPlan["status"]>("ALL");
  const [intervalFilter, setIntervalFilter] = useState<"ALL" | BillingPlan["interval"]>("ALL");
  const [pageNumber, setPageNumber] = useState(1);

  const activePlan = plans.find((plan) => plan.id === activePlanId) ?? plans[0] ?? null;

  async function loadBilling() {
    const token = getAuthToken();
    if (!token) return;

    setLoading(true);
    const [planResult, summaryResult, opsResult, dunningDrilldownResult] = await Promise.all([
      authorizedRequest<{ items: BillingPlan[]; meta: BillingListMeta }>(
        `/api/v1/billing/plans?q=${encodeURIComponent(query)}&status=${
          statusFilter === "ALL" ? "" : statusFilter
        }&interval=${intervalFilter === "ALL" ? "" : encodeURIComponent(intervalFilter)}&page=${pageNumber}&pageSize=8`,
        token
      ),
      authorizedRequest<BillingSummary>("/api/v1/billing/summary", token),
      authorizedRequest<BillingOpsQueue>("/api/v1/billing/ops-queue", token),
      authorizedRequest<BillingDunningDrilldown>("/api/v1/billing/dunning-drilldown", token)
    ]);

    setPlans(planResult.items);
    setMeta(planResult.meta);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setDunningDrilldown(dunningDrilldownResult);
    if (!planResult.items.find((plan) => plan.id === activePlanId) && planResult.items[0]?.id) {
      setActivePlanId(planResult.items[0].id);
    }
    const renewalQueueResult = await authorizedRequest<BillingRenewalQueueItem[]>(
      "/api/v1/billing/dunning-queue",
      token
    );
    setRenewalQueue(renewalQueueResult);
    setLoading(false);
  }

  useEffect(() => {
    void loadBilling();
  }, [query, statusFilter, intervalFilter, pageNumber]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePlan) {
      setSubscriptions([]);
      setPlanReadiness(null);
      return;
    }

    void authorizedRequest<BillingSubscription[]>(`/api/v1/billing/plans/${activePlan.id}/subscriptions`, token)
      .then((items) => {
        setSubscriptions(items);
        setSelectedSubscriptionId((current) =>
          items.find((item) => item.id === current)?.id ?? items[0]?.id ?? ""
        );
      })
      .catch(() => setSubscriptions([]));
  }, [activePlan?.id]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activePlan) {
      setPlanReadiness(null);
      setPlanAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<BillingPlanReadiness>(`/api/v1/billing/plans/${activePlan.id}/readiness`, token).catch(
        () => null
      ),
      authorizedRequest<BillingPlanAccountingSummary>(
        `/api/v1/billing/plans/${activePlan.id}/accounting-summary`,
        token
      ).catch(() => null)
    ]).then(([readinessResult, accountingResult]) => {
      setPlanReadiness(readinessResult);
      setPlanAccountingSummary(accountingResult);
    });
  }, [activePlan?.id, subscriptions]);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !selectedSubscriptionId) {
      setSubscriptionReadiness(null);
      setSubscriptionAccountingSummary(null);
      return;
    }

    void Promise.all([
      authorizedRequest<BillingReadiness>(
        `/api/v1/billing/subscriptions/${selectedSubscriptionId}/readiness`,
        token
      ).catch(() => null),
      authorizedRequest<BillingSubscriptionAccountingSummary>(
        `/api/v1/billing/subscriptions/${selectedSubscriptionId}/accounting-summary`,
        token
      ).catch(() => null)
    ]).then(([readinessResult, accountingResult]) => {
      setSubscriptionReadiness(readinessResult);
      setSubscriptionAccountingSummary(accountingResult);
    });
  }, [selectedSubscriptionId, subscriptions]);

  async function exportBilling(format: "csv" | "json") {
    const token = getAuthToken();
    if (!token) return;

    setMessage(`Exporting billing ${format.toUpperCase()}...`);

    try {
      const params = new URLSearchParams({
        format,
        page: String(pageNumber),
        pageSize: "50"
      });
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (intervalFilter !== "ALL") params.set("interval", intervalFilter);
      const response = await authorizedRequest<BillingExportResponse>(`/api/v1/billing/export?${params.toString()}`, token);
      const content =
        format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `billing-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setMessage(`Exported billing ${format.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to export billing data.");
    }
  }

  async function runDunningSweep() {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Running billing dunning sweep...");
    try {
      const result = await authorizedRequest<{ checked: number; updated: number; cancelled: number }>(
        "/api/v1/billing/dunning-sweep",
        token,
        { method: "POST" }
      );
      setMessage(`Checked ${result.checked} subscriptions, updated ${result.updated}, cancelled ${result.cancelled}.`);
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run billing dunning sweep.");
    }
  }

  async function handleCreatePlan(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating billing plan...");

    try {
      await authorizedRequest("/api/v1/billing/plans", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          interval: String(formData.get("interval") ?? "Monthly").trim(),
          price: Number(formData.get("price") ?? 0),
          subscribers: Number(formData.get("subscribers") ?? 0),
          status: String(formData.get("status") ?? "DRAFT").trim(),
          dunningReminderDays: String(formData.get("dunningReminderDays") ?? "0,3,7").split(",").map((item) => Number(item.trim())).filter((item) => Number.isFinite(item)),
          dunningGraceDays: Number(formData.get("dunningGraceDays") ?? 3),
          dunningCancelAfterDays: String(formData.get("dunningCancelAfterDays") ?? "").trim() ? Number(formData.get("dunningCancelAfterDays")) : undefined
        })
      });

      setMessage("Billing plan created.");
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create billing plan.");
    }
  }

  async function handleStatusUpdate(status: BillingPlan["status"]) {
    const token = getAuthToken();
    if (!token || !activePlan) return;

    setMessage("Updating billing plan...");

    try {
      await authorizedRequest(`/api/v1/billing/plans/${activePlan.id}/status`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });

      setMessage(`Billing plan marked ${status}.`);
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update billing plan.");
    }
  }

  async function handleUpdatePlan(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePlan) return;

    setMessage("Saving billing plan...");

    try {
      await authorizedRequest(`/api/v1/billing/plans/${activePlan.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          interval: String(formData.get("interval") ?? "Monthly").trim(),
          price: Number(formData.get("price") ?? 0),
          subscribers: Number(formData.get("subscribers") ?? 0),
          status: String(formData.get("status") ?? "DRAFT").trim(),
          dunningReminderDays: String(formData.get("dunningReminderDays") ?? "0,3,7").split(",").map((item) => Number(item.trim())).filter((item) => Number.isFinite(item)),
          dunningGraceDays: Number(formData.get("dunningGraceDays") ?? 3),
          dunningCancelAfterDays: String(formData.get("dunningCancelAfterDays") ?? "").trim() ? Number(formData.get("dunningCancelAfterDays")) : null
        })
      });

      setMessage("Billing plan updated.");
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update billing plan.");
    }
  }

  async function handleCreateSubscription(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activePlan) return;

    setMessage("Adding subscriber...");

    try {
      await authorizedRequest(`/api/v1/billing/plans/${activePlan.id}/subscriptions`, token, {
        method: "POST",
        body: JSON.stringify({
          customerName: String(formData.get("customerName") ?? "").trim(),
          customerEmail: String(formData.get("customerEmail") ?? "").trim(),
          seats: Number(formData.get("seats") ?? 1),
          status: String(formData.get("status") ?? "TRIAL").trim(),
          renewsAt: String(formData.get("renewsAt") ?? "").trim() || undefined
        })
      });

      setMessage("Subscriber added.");
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to add subscriber.");
    }
  }

  async function handleUpdateSubscription(subscriptionId: string, status: BillingSubscription["status"]) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Updating subscription...");

    try {
      await authorizedRequest(`/api/v1/billing/subscriptions/${subscriptionId}`, token, {
        method: "PUT",
        body: JSON.stringify({ status })
      });

      setMessage(`Subscription marked ${status}.`);
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update subscription.");
    }
  }

  async function handleRenewSubscription(subscriptionId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Renewing subscription...");

    try {
      await authorizedRequest(`/api/v1/billing/subscriptions/${subscriptionId}/renew`, token, {
        method: "POST",
        body: JSON.stringify({})
      });
      setMessage("Subscription renewed.");
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to renew subscription.");
    }
  }

  async function handleRenewalSweep() {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Running renewal sweep...");

    try {
      const result = await authorizedRequest<{ updated: number }>("/api/v1/billing/renewal-sweep", token, {
        method: "POST"
      });
      setMessage(`Renewal sweep updated ${result.updated} subscriptions.`);
      await loadBilling();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to run renewal sweep.");
    }
  }

  async function handleCreateCollectionLink(subscriptionId: string) {
    const token = getAuthToken();
    if (!token) return;

    setMessage("Creating renewal collection link...");

    try {
      const result = await authorizedRequest<BillingCollectionLinkResult>(
        `/api/v1/billing/subscriptions/${subscriptionId}/collection-link`,
        token,
        {
          method: "POST",
          body: JSON.stringify({ expiresInDays: 7 })
        }
      );

      setMessage(
        `Collection link ${result.paymentProvider === "RAZORPAY" ? "generated with Razorpay" : "prepared in mock mode"}.`
      );
      await loadBilling();
      if (result.paymentLinkUrl) {
        window.open(result.paymentLinkUrl, "_blank", "noopener,noreferrer");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create collection link.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Billing</div>
          <h1>Manage plans, subscriptions, and recurring revenue visibility.</h1>
          <p>
            This foundation slice now persists billing plans per tenant and gives revenue teams a
            real control surface for draft, active, and archived offerings.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace/checkout">Open Checkout</Link>
            <Link className="button button-secondary" href="/workspace/invoicing">Open Invoicing</Link>
          </div>
        </div>
        <div className="page-visual page-image-card">
          <Image src="/assets/generated/Premium_accounting_and_finance_software_visual_for_85cc2f23ee.jpeg" alt="StepUp Billing" width={960} height={720} />
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Revenue</div>
          <h2>Billing snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Plans</strong><p>{summary?.totalPlans ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activePlans ?? 0}</p></div>
            <div><strong>Draft</strong><p>{summary?.draftPlans ?? 0}</p></div>
            <div><strong>Archived</strong><p>{summary?.archivedPlans ?? 0}</p></div>
            <div><strong>Subscribers</strong><p>{summary?.subscribers ?? 0}</p></div>
            <div><strong>MRR</strong><p>{summary?.mrr ?? 0}</p></div>
            <div><strong>ARR</strong><p>{summary?.arr ?? 0}</p></div>
            <div><strong>Active subs</strong><p>{summary?.activeSubscriptions ?? 0}</p></div>
            <div><strong>Trials</strong><p>{summary?.trialSubscriptions ?? 0}</p></div>
            <div><strong>Past due</strong><p>{summary?.pastDueSubscriptions ?? 0}</p></div>
            <div><strong>Renewals due</strong><p>{summary?.renewalsDueSoon ?? 0}</p></div>
            <div><strong>Revenue at risk</strong><p>{summary?.revenueAtRisk ?? 0}</p></div>
            <div><strong>Recent collections</strong><p>{summary?.recentCollections ?? 0}</p></div>
            <div><strong>30d collected</strong><p>{summary?.last30DayCollections ?? 0}</p></div>
          </div>
          <div className="workspace-list">
            <div className="workspace-list-item">
              <div>
                <strong>Ops queue</strong>
                <p>Revenue-control issues across subscriptions and dunning.</p>
              </div>
              <span>{opsQueue?.critical ?? 0} / {opsQueue?.high ?? 0}</span>
            </div>
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Plan setup</div>
          <h2>Create billing plan</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePlan(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Pro Annual" required /></label>
            <label className="field"><span>Interval</span><select name="interval" defaultValue="Monthly"><option value="Monthly">Monthly</option><option value="Quarterly">Quarterly</option><option value="Annual">Annual</option><option value="One-time">One-time</option></select></label>
            <label className="field"><span>Price</span><input name="price" type="number" defaultValue={0} /></label>
            <label className="field"><span>Subscribers</span><input name="subscribers" type="number" defaultValue={0} /></label>
            <label className="field"><span>Status</span><select name="status" defaultValue="DRAFT"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></select></label>
            <label className="field"><span>Dunning reminder days</span><input name="dunningReminderDays" defaultValue="0,3,7" /></label>
            <label className="field"><span>Grace days</span><input name="dunningGraceDays" type="number" defaultValue={3} min={0} /></label>
            <label className="field"><span>Cancel after days</span><input name="dunningCancelAfterDays" type="number" min={1} placeholder="30" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-secondary" type="submit">Create plan</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Plan catalog</div>
          <h2>{activePlan?.name ?? "Choose a billing plan"}</h2>
          <div className="workspace-inline-form">
            <label className="field">
              <span>Search</span>
              <input value={query} onChange={(event) => { setPageNumber(1); setQuery(event.target.value); }} placeholder="Search plans" />
            </label>
            <label className="field">
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => { setPageNumber(1); setStatusFilter(event.target.value as "ALL" | BillingPlan["status"]); }}>
                <option value="ALL">All</option>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </label>
            <label className="field">
              <span>Interval</span>
              <select value={intervalFilter} onChange={(event) => { setPageNumber(1); setIntervalFilter(event.target.value as "ALL" | BillingPlan["interval"]); }}>
                <option value="ALL">All</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Annual">Annual</option>
                <option value="One-time">One-time</option>
              </select>
            </label>
          </div>
          <div className="workspace-list">
            {plans.length ? plans.map((plan) => (
              <button
                key={plan.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activePlan?.id === plan.id ? " is-active" : ""}`}
                onClick={() => setActivePlanId(plan.id)}
              >
                <div>
                  <strong>{plan.name}</strong>
                  <p>{plan.interval} | Price {plan.price}</p>
                  <p>Subscribers {plan.subscribers} | MRR {plan.mrr}</p>
                  <p>{new Date(plan.createdAt).toLocaleDateString()}</p>
                </div>
                <span>{plan.status}</span>
              </button>
            )) : <p className="muted">{loading ? "Loading billing plans..." : "No billing plans yet."}</p>}
          </div>
          {meta ? (
            <div className="hero-actions">
              <button className="button button-secondary" type="button" disabled={meta.page <= 1} onClick={() => setPageNumber((value) => Math.max(1, value - 1))}>Previous</button>
              <p className="muted">Page {meta.page} of {meta.pageCount} | {meta.total} total</p>
              <button className="button button-secondary" type="button" disabled={meta.page >= meta.pageCount} onClick={() => setPageNumber((value) => value + 1)}>Next</button>
            </div>
          ) : null}
          {activePlan ? (
            <>
              <div className="hero-actions">
                <button
                  className="button button-primary"
                  type="button"
                  disabled={planReadiness ? !planReadiness.canActivate : false}
                  onClick={() => void handleStatusUpdate("ACTIVE")}
                >
                  Activate
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={planReadiness ? !planReadiness.canArchive : false}
                  onClick={() => void handleStatusUpdate("ARCHIVED")}
                >
                  Archive
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatusUpdate("DRAFT")}>Set draft</button>
                <button className="button button-secondary" type="button" onClick={() => void exportBilling("csv")}>Export CSV</button>
                <button className="button button-secondary" type="button" onClick={() => void exportBilling("json")}>Export JSON</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Plan readiness</strong>
                    <p>{planReadiness?.blockers.length ? planReadiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{planReadiness?.warnings.length ? planReadiness.warnings.join(" ") : "No warnings."}</p>
                    <p>{planReadiness?.recommendedActions.length ? planReadiness.recommendedActions.join(" ") : "No extra action suggested."}</p>
                  </div>
                  <span>{planReadiness?.canActivate ? "Activate OK" : "Hold"} / {planReadiness?.canArchive ? "Archive OK" : "Hold"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Plan accounting</strong>
                    <p>
                      {planAccountingSummary?.journalCount
                        ? `${planAccountingSummary.journalCount} journals posted across ${planAccountingSummary.subscriptionCount} subscriptions.`
                        : "No posted collection journals yet for this plan."}
                    </p>
                    <p>
                      {planAccountingSummary
                        ? `Debits ${planAccountingSummary.totalDebit} | Credits ${planAccountingSummary.totalCredit} | Collected ${planAccountingSummary.totalCollected}`
                        : "Waiting for plan accounting summary."}
                    </p>
                  </div>
                  <Link className="button button-secondary" href="/workspace/books">
                    Open Books
                  </Link>
                </div>
              </div>
              <form className="auth-form workspace-form" action={(fd) => void handleUpdatePlan(fd)}>
                <label className="field"><span>Name</span><input name="name" defaultValue={activePlan.name} required /></label>
                <label className="field"><span>Interval</span><select name="interval" defaultValue={activePlan.interval}><option value="Monthly">Monthly</option><option value="Quarterly">Quarterly</option><option value="Annual">Annual</option><option value="One-time">One-time</option></select></label>
                <label className="field"><span>Price</span><input name="price" type="number" defaultValue={activePlan.price} /></label>
                <label className="field"><span>Subscribers</span><input name="subscribers" type="number" defaultValue={activePlan.subscribers} /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue={activePlan.status}><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="ARCHIVED">Archived</option></select></label>
                <label className="field"><span>Dunning reminder days</span><input name="dunningReminderDays" defaultValue={(activePlan.dunningReminderDays ?? [0, 3, 7]).join(",")} /></label>
                <label className="field"><span>Grace days</span><input name="dunningGraceDays" type="number" defaultValue={activePlan.dunningGraceDays ?? 3} min={0} /></label>
                <label className="field"><span>Cancel after days</span><input name="dunningCancelAfterDays" type="number" min={1} defaultValue={activePlan.dunningCancelAfterDays ?? ""} /></label>
                <button className="button button-secondary" type="submit">Save plan details</button>
              </form>
              <form className="auth-form workspace-form" action={(fd) => void handleCreateSubscription(fd)}>
                <label className="field"><span>Customer name</span><input name="customerName" placeholder="Acme Pvt Ltd" required /></label>
                <label className="field"><span>Customer email</span><input name="customerEmail" type="email" placeholder="ops@acme.com" required /></label>
                <label className="field"><span>Seats</span><input name="seats" type="number" defaultValue={1} min={1} /></label>
                <label className="field"><span>Status</span><select name="status" defaultValue="TRIAL"><option value="TRIAL">Trial</option><option value="ACTIVE">Active</option><option value="PAST_DUE">Past due</option><option value="CANCELLED">Cancelled</option></select></label>
                <label className="field"><span>Renews at</span><input name="renewsAt" placeholder="2026-04-30T00:00:00.000Z" /></label>
                <button className="button button-secondary" type="submit">Add subscriber</button>
              </form>
              <div className="workspace-metrics">
                <div><strong>Interval</strong><p>{activePlan.interval}</p></div>
                <div><strong>Price</strong><p>{activePlan.price}</p></div>
                <div><strong>Subscribers</strong><p>{activePlan.subscribers}</p></div>
                <div><strong>MRR</strong><p>{activePlan.mrr}</p></div>
                <div><strong>Live seats</strong><p>{planReadiness?.metrics.liveSeats ?? 0}</p></div>
                <div><strong>Calculated MRR</strong><p>{planReadiness?.metrics.calculatedMrr ?? 0}</p></div>
                <div><strong>Posted journals</strong><p>{planAccountingSummary?.journalCount ?? 0}</p></div>
                <div><strong>Total collected</strong><p>{planAccountingSummary?.totalCollected ?? 0}</p></div>
                <div><strong>Dunning grace</strong><p>{activePlan.dunningGraceDays ?? 0} days</p></div>
                <div><strong>Cancel after</strong><p>{activePlan.dunningCancelAfterDays ?? "Manual"}</p></div>
              </div>
              {planAccountingSummary ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Plan posted accounts</strong>
                      <p>
                        References: {planAccountingSummary.references.length
                          ? planAccountingSummary.references.join(", ")
                          : "No billing references yet"}
                      </p>
                    </div>
                    <span>{planAccountingSummary.accountLines.length}</span>
                  </div>
                  {planAccountingSummary.accountLines.map((line) => (
                    <div className="workspace-list-item" key={`plan-${line.accountId}`}>
                      <div>
                        <strong>{line.code} - {line.name}</strong>
                        <p>{line.category} | Balance {line.balance}</p>
                      </div>
                      <span>Dr {line.debit} / Cr {line.credit}</span>
                    </div>
                  ))}
                  {planAccountingSummary.journals.map((journal, index) => (
                    <div className="workspace-list-item" key={`plan-${journal.reference}-${journal.entryDate}-${index}`}>
                      <div>
                        <strong>{journal.reference}</strong>
                        <p>{journal.description}</p>
                        <p>{new Date(journal.entryDate).toLocaleString()}</p>
                        <p>
                          {journal.lines
                            .map((line) => `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`)
                            .join(" | ")}
                        </p>
                      </div>
                      <span>Dr {journal.debit} / Cr {journal.credit}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="hero-actions">
                <button className="button button-secondary" type="button" onClick={() => void handleRenewalSweep()}>Run renewal sweep</button>
                <button className="button button-secondary" type="button" onClick={() => void runDunningSweep()}>Run dunning sweep</button>
              </div>
              <div className="workspace-list">
                {subscriptions.length ? subscriptions.map((subscription) => (
                  <div key={subscription.id} className="workspace-list-item">
                    <div>
                      <strong>{subscription.customerName}</strong>
                      <p>{subscription.customerEmail}</p>
                      <p>{subscription.seats} seats | {subscription.renewsAt ? new Date(subscription.renewsAt).toLocaleDateString() : "No renewal date"}</p>
                      <p>
                        {subscription.lastCollectedAt
                          ? `Last collected ${new Date(subscription.lastCollectedAt).toLocaleDateString()} for INR ${(subscription.lastCollectedAmount ?? 0).toFixed(2)}`
                          : "No successful collection recorded yet"}
                      </p>
                      {subscriptionAccountingSummary?.subscriptionId === subscription.id && subscriptionAccountingSummary.revenueRecognition ? (
                        <p>
                          Recognized {subscriptionAccountingSummary.revenueRecognition.recognizedRevenue} | Deferred {subscriptionAccountingSummary.revenueRecognition.deferredRevenue}
                        </p>
                      ) : null}
                      {subscription.lastCollectionReference ? (
                        <p>Collection ref: {subscription.lastCollectionReference}</p>
                      ) : null}
                    </div>
                    <div className="hero-actions">
                      <span>{subscription.status}</span>
                      <button className="button button-secondary" type="button" onClick={() => setSelectedSubscriptionId(subscription.id)}>Inspect readiness</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleUpdateSubscription(subscription.id, "ACTIVE")}>Activate</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleUpdateSubscription(subscription.id, "PAST_DUE")}>Past due</button>
                      <button className="button button-secondary" type="button" disabled={subscription.status === "CANCELLED"} onClick={() => void handleRenewSubscription(subscription.id)}>Renew</button>
                      <button className="button button-secondary" type="button" disabled={subscription.status === "CANCELLED"} onClick={() => void handleCreateCollectionLink(subscription.id)}>Collect</button>
                      <button className="button button-secondary" type="button" onClick={() => void handleUpdateSubscription(subscription.id, "CANCELLED")}>Cancel</button>
                    </div>
                  </div>
                )) : <p className="muted">No subscribers on this plan yet.</p>}
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Dunning queue</strong>
                    <p>Subscriptions that are past due or renewing in the next 7 days.</p>
                  </div>
                  <span>{renewalQueue.length} items</span>
                </div>
                {renewalQueue.length ? renewalQueue.map((item) => (
                  <div key={item.id} className="workspace-list-item">
                    <div>
                      <strong>{item.customerName} - {item.planName}</strong>
                      <p>{item.customerEmail} | {item.seats} seats | {item.renewsAt ? new Date(item.renewsAt).toLocaleDateString() : "No renewal date"}</p>
                      <p>{item.recommendedAction}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.status}</span>
                      <span>{item.daysUntilRenewal ?? "--"} days</span>
                      <span>Risk {item.amountAtRisk}</span>
                      <button className="button button-secondary" type="button" onClick={() => void handleCreateCollectionLink(item.id)}>Create collection link</button>
                    </div>
                  </div>
                )) : <p className="muted">No subscriptions need renewal attention.</p>}
              </div>
              {dunningDrilldown ? (
                <>
                  <div className="workspace-metrics">
                    <div><strong>Dunning pending</strong><p>{dunningDrilldown.summary.pendingDunning}</p></div>
                    <div><strong>Cancel candidates</strong><p>{dunningDrilldown.summary.cancellationCandidates}</p></div>
                    <div><strong>Recognized revenue</strong><p>{dunningDrilldown.summary.recognizedRevenue}</p></div>
                    <div><strong>Deferred revenue</strong><p>{dunningDrilldown.summary.deferredRevenue}</p></div>
                  </div>
                  <div className="workspace-list">
                    {dunningDrilldown.items.filter((item) => item.status === "PAST_DUE" || item.deferredRevenue > 0).slice(0, 12).map((item) => (
                      <div key={`drill-${item.id}`} className="workspace-list-item">
                        <div>
                          <strong>{item.customerName} - {item.planName}</strong>
                          <p>{item.customerEmail} | Stage {item.dunningStage ?? "none"}</p>
                          <p>Recognized {item.recognizedRevenue} | Deferred {item.deferredRevenue}</p>
                          <p>{item.nextDunningAt ? `Next dunning ${new Date(item.nextDunningAt).toLocaleDateString()}` : "No dunning scheduled"}</p>
                        </div>
                        <div className="hero-actions">
                          <span>{item.status}</span>
                          <span>{item.shouldCancel ? "Cancel candidate" : "Monitor"}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Subscription readiness</strong>
                    <p>{subscriptionReadiness?.blockers.length ? subscriptionReadiness.blockers.join(" ") : "No hard blockers."}</p>
                    <p>{subscriptionReadiness?.warnings.length ? subscriptionReadiness.warnings.join(" ") : "No warnings."}</p>
                    <p>{subscriptionReadiness?.recommendedActions.length ? subscriptionReadiness.recommendedActions.join(" ") : "No extra action suggested."}</p>
                  </div>
                  <span>{subscriptionReadiness?.canRenew ? "Renew OK" : "Hold"} / {subscriptionReadiness?.canCreateCollectionLink ? "Collect OK" : "Hold"}</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>Subscription accounting</strong>
                    <p>
                      {subscriptionAccountingSummary?.journalCount
                        ? `${subscriptionAccountingSummary.journalCount} journals posted for ${subscriptionAccountingSummary.customerName}.`
                        : "No renewal journals posted yet for this subscription."}
                    </p>
                    <p>
                      {subscriptionAccountingSummary
                        ? `Debits ${subscriptionAccountingSummary.totalDebit} | Credits ${subscriptionAccountingSummary.totalCredit}`
                        : "Waiting for accounting summary."}
                    </p>
                  </div>
                  <Link className="button button-secondary" href="/workspace/books">
                    Open Books
                  </Link>
                </div>
              </div>
              {subscriptionAccountingSummary ? (
                <div className="workspace-list">
                  <div className="workspace-list-item">
                    <div>
                      <strong>Posted accounts</strong>
                      <p>
                        References: {subscriptionAccountingSummary.references.length
                          ? subscriptionAccountingSummary.references.join(", ")
                          : "No billing references yet"}
                      </p>
                    </div>
                    <span>{subscriptionAccountingSummary.accountLines.length}</span>
                  </div>
                  {subscriptionAccountingSummary.accountLines.map((line) => (
                    <div className="workspace-list-item" key={line.accountId}>
                      <div>
                        <strong>{line.code} - {line.name}</strong>
                        <p>{line.category} | Balance {line.balance}</p>
                      </div>
                      <span>Dr {line.debit} / Cr {line.credit}</span>
                    </div>
                  ))}
                  {subscriptionAccountingSummary.journals.map((journal, index) => (
                    <div className="workspace-list-item" key={`${journal.reference}-${journal.entryDate}-${index}`}>
                      <div>
                        <strong>{journal.reference}</strong>
                        <p>{journal.description}</p>
                        <p>{new Date(journal.entryDate).toLocaleString()}</p>
                        <p>
                          {journal.lines
                            .map((line) => `${line.code} ${line.debit > 0 ? `Dr ${line.debit}` : `Cr ${line.credit}`}`)
                            .join(" | ")}
                        </p>
                      </div>
                      <span>Dr {journal.debit} / Cr {journal.credit}</span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Revenue ops queue</strong>
                    <p>Subscriptions with blocked renewals, stale collections, or plan-state issues.</p>
                  </div>
                  <span>{opsQueue?.total ?? 0}</span>
                </div>
                {opsQueue?.items.length ? opsQueue.items.map((item) => (
                  <div key={`ops-${item.id}`} className="workspace-list-item">
                    <div>
                      <strong>{item.customerName} - {item.planName}</strong>
                      <p>{item.customerEmail} | {item.status} | INR {item.amountAtRisk}</p>
                      <p>{item.reasons.join(" ")}</p>
                    </div>
                    <div className="hero-actions">
                      <span>{item.priority}</span>
                      <button className="button button-secondary" type="button" onClick={() => setSelectedSubscriptionId(item.id)}>Focus</button>
                    </div>
                  </div>
                )) : <p className="muted">No billing ops issues right now.</p>}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
