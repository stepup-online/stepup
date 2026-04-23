"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type Listing = {
  id: string;
  listingCode: string;
  title: string;
  propertyType: string;
  locality: string;
  askingPrice: number;
  bedrooms: number;
  status: string;
};

type Lead = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  budget: number;
  source: string;
  status: string;
  listing: Listing | null;
};

type Visit = {
  id: string;
  visitRef: string;
  scheduledAt: string;
  status: "SCHEDULED" | "CONFIRMED" | "COMPLETED" | "NO_SHOW" | "CANCELLED";
  notes: string | null;
  listing: Listing;
  lead: Lead;
};

type Summary = {
  totalListings: number;
  activeListings: number;
  totalLeads: number;
  qualifiedLeads: number;
  scheduledVisits: number;
};

type VisitReadiness = {
  visit: {
    id: string;
    visitRef: string;
    status: string;
    scheduledAt: string;
    listingTitle: string | null;
    leadName: string | null;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    hoursToVisit: number;
    hasLeadContact: boolean;
    hasNotes: boolean;
    hasPrice: boolean;
  };
};

type OpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceRealEstatePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [opsQueue, setOpsQueue] = useState<OpsQueue | null>(null);
  const [activeVisitId, setActiveVisitId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<VisitReadiness | null>(null);

  const activeVisit = useMemo(
    () => visits.find((visit) => visit.id === activeVisitId) ?? visits[0] ?? null,
    [activeVisitId, visits]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [listingResult, leadResult, visitResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<Listing[]>("/api/v1/real-estate/listings", token),
      authorizedRequest<Lead[]>("/api/v1/real-estate/leads", token),
      authorizedRequest<Visit[]>("/api/v1/real-estate/visits", token),
      authorizedRequest<Summary>("/api/v1/real-estate/summary", token),
      authorizedRequest<OpsQueue>("/api/v1/real-estate/ops-queue", token)
    ]);
    setListings(listingResult);
    setLeads(leadResult);
    setVisits(visitResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveVisitId((current) => (visitResult.some((visit) => visit.id === current) ? current : visitResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeVisit) {
      setReadiness(null);
      return;
    }
    void authorizedRequest<VisitReadiness>(`/api/v1/real-estate/visits/${activeVisit.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeVisit?.id]);

  async function handleCreateListing(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating listing...");
    await authorizedRequest("/api/v1/real-estate/listings", token, {
      method: "POST",
      body: JSON.stringify({
        listingCode: String(formData.get("listingCode") ?? "").trim(),
        title: String(formData.get("title") ?? "").trim(),
        propertyType: String(formData.get("propertyType") ?? "").trim(),
        locality: String(formData.get("locality") ?? "").trim(),
        askingPrice: Number(formData.get("askingPrice") ?? 0),
        bedrooms: Number(formData.get("bedrooms") ?? 0),
        ownerName: String(formData.get("ownerName") ?? "").trim() || undefined,
        ownerPhone: String(formData.get("ownerPhone") ?? "").trim() || undefined
      })
    });
    setMessage("Listing created.");
    await load();
  }

  async function handleCreateLead(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Capturing lead...");
    await authorizedRequest("/api/v1/real-estate/leads", token, {
      method: "POST",
      body: JSON.stringify({
        listingId: String(formData.get("listingId") ?? "").trim() || undefined,
        fullName: String(formData.get("fullName") ?? "").trim(),
        phone: String(formData.get("phone") ?? "").trim() || undefined,
        email: String(formData.get("email") ?? "").trim() || undefined,
        budget: Number(formData.get("budget") ?? 0),
        source: String(formData.get("source") ?? "DIRECT").trim(),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Lead captured.");
    await load();
  }

  async function handleCreateVisit(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Scheduling site visit...");
    await authorizedRequest("/api/v1/real-estate/visits", token, {
      method: "POST",
      body: JSON.stringify({
        visitRef: String(formData.get("visitRef") ?? "").trim(),
        listingId: String(formData.get("listingId") ?? "").trim(),
        leadId: String(formData.get("leadId") ?? "").trim(),
        scheduledAt: new Date(String(formData.get("scheduledAt") ?? "")).toISOString(),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Visit scheduled.");
    await load();
  }

  async function handleStatus(status: Visit["status"]) {
    const token = getAuthToken();
    if (!token || !activeVisit) return;
    setMessage(`Updating ${activeVisit.visitRef} to ${status}...`);
    await authorizedRequest(`/api/v1/real-estate/visits/${activeVisit.id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    setMessage("Visit updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Real Estate CRM</div>
          <h1>Manage listings, buyer leads, and site visits inside StepUp.</h1>
          <p>This first real-estate slice adds property inventory, lead capture, visit scheduling, readiness checks, and pipeline follow-through.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/workspace/build">Open StepUp Build</Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Pipeline snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Listings</strong><p>{summary?.totalListings ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeListings ?? 0}</p></div>
            <div><strong>Leads</strong><p>{summary?.totalLeads ?? 0}</p></div>
            <div><strong>Qualified</strong><p>{summary?.qualifiedLeads ?? 0}</p></div>
            <div><strong>Visits</strong><p>{summary?.scheduledVisits ?? 0}</p></div>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Inventory</div>
          <h2>Add listing</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateListing(fd)}>
            <label className="field"><span>Listing code</span><input name="listingCode" placeholder="RE-2026-001" required /></label>
            <label className="field"><span>Title</span><input name="title" placeholder="3BHK corner flat" required /></label>
            <label className="field"><span>Property type</span><input name="propertyType" placeholder="Apartment" required /></label>
            <label className="field"><span>Locality</span><input name="locality" placeholder="Indiranagar" required /></label>
            <label className="field"><span>Asking price</span><input name="askingPrice" type="number" defaultValue={0} /></label>
            <label className="field"><span>Bedrooms</span><input name="bedrooms" type="number" defaultValue={3} /></label>
            <label className="field"><span>Owner name</span><input name="ownerName" placeholder="Owner / landlord" /></label>
            <label className="field"><span>Owner phone</span><input name="ownerPhone" placeholder="+91 9999999999" /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create listing</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Lead capture</div>
          <h2>Add lead</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateLead(fd)}>
            <label className="field"><span>Full name</span><input name="fullName" placeholder="Aarav Khanna" required /></label>
            <label className="field"><span>Listing</span><select name="listingId" defaultValue=""><option value="">Unassigned</option>{listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}</select></label>
            <label className="field"><span>Phone</span><input name="phone" placeholder="+91 9999999999" /></label>
            <label className="field"><span>Email</span><input name="email" placeholder="buyer@example.com" /></label>
            <label className="field"><span>Budget</span><input name="budget" type="number" defaultValue={0} /></label>
            <label className="field"><span>Source</span><input name="source" defaultValue="DIRECT" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Interested in east-facing inventory." /></label>
            <button className="button button-secondary" type="submit">Capture lead</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Visit planner</div>
          <h2>Schedule visit</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateVisit(fd)}>
            <label className="field"><span>Visit ref</span><input name="visitRef" placeholder="VIS-2026-001" required /></label>
            <label className="field"><span>Listing</span><select name="listingId" defaultValue="" required><option value="" disabled>Select listing</option>{listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.title}</option>)}</select></label>
            <label className="field"><span>Lead</span><select name="leadId" defaultValue="" required><option value="" disabled>Select lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.fullName}</option>)}</select></label>
            <label className="field"><span>Scheduled at</span><input name="scheduledAt" type="datetime-local" required /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Confirm parking and broker meet point." /></label>
            <button className="button button-secondary" type="submit">Schedule visit</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Visit desk</div>
          <h2>{activeVisit?.visitRef ?? "Choose a site visit"}</h2>
          <div className="workspace-list">
            {visits.length ? visits.map((visit) => (
              <button key={visit.id} type="button" className={`workspace-list-item workspace-list-button${activeVisit?.id === visit.id ? " is-active" : ""}`} onClick={() => setActiveVisitId(visit.id)}>
                <div>
                  <strong>{visit.visitRef} | {visit.listing.title}</strong>
                  <p>{visit.lead.fullName} | {new Date(visit.scheduledAt).toLocaleString()}</p>
                </div>
                <span>{visit.status}</span>
              </button>
            )) : <p className="muted">No site visits yet.</p>}
          </div>
          {activeVisit ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Visit readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Visit needs follow-up"
                          : "Visit is healthy"}
                    </strong>
                    <p>Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Hours to visit: {readiness.metrics.hoursToVisit}</p>
                    <p>Lead contact: {readiness.metrics.hasLeadContact ? "Yes" : "No"} | Notes: {readiness.metrics.hasNotes ? "Yes" : "No"} | Listing price: {readiness.metrics.hasPrice ? "Yes" : "No"}</p>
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
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatus("CONFIRMED")}>Confirm</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("COMPLETED")}>Complete</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("NO_SHOW")}>No show</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CANCELLED")}>Cancel</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Lead and listing</strong>
                    <p>{activeVisit.lead.fullName} | {activeVisit.lead.source} | {activeVisit.listing.locality}</p>
                  </div>
                  <span>{activeVisit.listing.askingPrice}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Real estate ops</div>
          <h2>Listing, lead, and visit issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeVisit?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "visit") setActiveVisitId(item.id);
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.kind.toUpperCase()} | {item.priority.toUpperCase()}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Real estate queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
