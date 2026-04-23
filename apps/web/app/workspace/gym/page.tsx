"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type GymPlan = { id: string; name: string; durationDays: number; price: number; status: string };
type GymMember = { id: string; fullName: string; membershipId: string; status: string; expiryDate: string | null; plan: GymPlan | null; checkIns: Array<{ id: string; checkedInAt: string }> };
type GymSummary = { totalPlans: number; totalMembers: number; activeMembers: number; expiringSoon: number };
type GymMemberReadiness = {
  member: { id: string; fullName: string; membershipId: string; status: string; expiryDate: string | null; planId: string | null };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: { daysToExpiry: number | null; hasContact: boolean; hasCheckIns: boolean };
};
type GymOpsQueue = {
  summary: { total: number; critical: number; high: number; medium: number };
  items: Array<{ id: string; kind: string; title: string; priority: string; reasons: string[]; recommendedAction: string; updatedAt: string }>;
};

export default function WorkspaceGymPage() {
  const [plans, setPlans] = useState<GymPlan[]>([]);
  const [members, setMembers] = useState<GymMember[]>([]);
  const [summary, setSummary] = useState<GymSummary | null>(null);
  const [activeMemberId, setActiveMemberId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<GymOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<GymMemberReadiness | null>(null);

  const activeMember = useMemo(
    () => members.find((member) => member.id === activeMemberId) ?? members[0] ?? null,
    [activeMemberId, members]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;
    const [planResult, memberResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<GymPlan[]>("/api/v1/gym/plans", token),
      authorizedRequest<GymMember[]>("/api/v1/gym/members", token),
      authorizedRequest<GymSummary>("/api/v1/gym/summary", token),
      authorizedRequest<GymOpsQueue>("/api/v1/gym/ops-queue", token)
    ]);
    setPlans(planResult);
    setMembers(memberResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveMemberId((current) => (memberResult.some((member) => member.id === current) ? current : memberResult[0]?.id ?? ""));
  }

  useEffect(() => { void load(); }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeMember) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<GymMemberReadiness>(`/api/v1/gym/members/${activeMember.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeMember?.id]);

  async function handleCreatePlan(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating membership plan...");
    await authorizedRequest("/api/v1/gym/plans", token, { method: "POST", body: JSON.stringify({ name: String(formData.get("name") ?? "").trim(), durationDays: Number(formData.get("durationDays") ?? 30), price: Number(formData.get("price") ?? 0) }) });
    setMessage("Plan created.");
    await load();
  }

  async function handleCreateMember(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating member...");
    await authorizedRequest("/api/v1/gym/members", token, { method: "POST", body: JSON.stringify({ fullName: String(formData.get("fullName") ?? "").trim(), phone: String(formData.get("phone") ?? "").trim() || undefined, email: String(formData.get("email") ?? "").trim() || undefined, membershipId: String(formData.get("membershipId") ?? "").trim(), planId: String(formData.get("planId") ?? "").trim() || undefined, expiryDate: String(formData.get("expiryDate") ?? "").trim() ? new Date(String(formData.get("expiryDate"))).toISOString() : undefined, notes: String(formData.get("notes") ?? "").trim() || undefined }) });
    setMessage("Member created.");
    await load();
  }

  async function handleCheckIn() {
    const token = getAuthToken();
    if (!token || !activeMember) return;
    setMessage(`Checking in ${activeMember.fullName}...`);
    await authorizedRequest("/api/v1/gym/checkins", token, { method: "POST", body: JSON.stringify({ memberId: activeMember.id }) });
    setMessage("Check-in recorded.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Gym Management</div>
          <h1>Run memberships, member records, and front-desk check-ins.</h1>
          <p>This first gym slice adds plans, members, expiry tracking, and a simple attendance check-in flow.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">Workspace</Link>
            <Link className="button button-secondary" href="/#explorer">App explorer</Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Gym snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Plans</strong><p>{summary?.totalPlans ?? 0}</p></div>
            <div><strong>Members</strong><p>{summary?.totalMembers ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeMembers ?? 0}</p></div>
            <div><strong>Expiring soon</strong><p>{summary?.expiringSoon ?? 0}</p></div>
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
          <div className="eyebrow">Membership plan</div>
          <h2>Create plan</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreatePlan(fd)}>
            <label className="field"><span>Name</span><input name="name" placeholder="Quarterly Pro" required /></label>
            <label className="field"><span>Duration days</span><input name="durationDays" type="number" defaultValue={90} /></label>
            <label className="field"><span>Price</span><input name="price" type="number" defaultValue={0} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Create plan</button>
          </form>
        </article>
        <article className="panel auth-card">
          <div className="eyebrow">Member onboarding</div>
          <h2>Add member</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateMember(fd)}>
            <label className="field"><span>Full name</span><input name="fullName" placeholder="Rohit Meena" required /></label>
            <label className="field"><span>Membership ID</span><input name="membershipId" placeholder="GYM-0001" required /></label>
            <label className="field"><span>Phone</span><input name="phone" placeholder="+91 9876543210" /></label>
            <label className="field"><span>Email</span><input name="email" placeholder="rohit@example.com" /></label>
            <label className="field"><span>Plan</span><select name="planId" defaultValue=""><option value="">No plan selected</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
            <label className="field"><span>Expiry date</span><input name="expiryDate" type="date" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Prefers evening workout batch." /></label>
            <button className="button button-secondary" type="submit">Create member</button>
          </form>
        </article>
        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Member desk</div>
          <h2>{activeMember?.fullName ?? "Choose a member"}</h2>
          <div className="workspace-list">
            {members.length ? members.map((member) => (
              <button key={member.id} type="button" className={`workspace-list-item workspace-list-button${activeMember?.id === member.id ? " is-active" : ""}`} onClick={() => setActiveMemberId(member.id)}>
                <div>
                  <strong>{member.fullName}</strong>
                  <p>{member.membershipId} | {member.plan?.name ?? "No plan"}</p>
                </div>
                <span>{member.status}</span>
              </button>
            )) : <p className="muted">No members yet.</p>}
          </div>
          {activeMember ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Member readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Member needs follow-up"
                          : "Member record healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Days to expiry:{" "}
                      {readiness.metrics.daysToExpiry ?? "n/a"}
                    </p>
                    <p>
                      Contact: {readiness.metrics.hasContact ? "Yes" : "No"} | Check-ins:{" "}
                      {readiness.metrics.hasCheckIns ? "Yes" : "No"}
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
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleCheckIn()}>
                  Check in member
                </button>
              </div>
              <div className="workspace-list">
                {activeMember.checkIns.length ? activeMember.checkIns.map((checkIn) => (
                  <div className="workspace-list-item" key={checkIn.id}>
                    <div>
                      <strong>Check-in recorded</strong>
                      <p>{new Date(checkIn.checkedInAt).toLocaleString()}</p>
                    </div>
                  </div>
                )) : <p className="muted">No check-ins yet.</p>}
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Front desk ops</div>
          <h2>Plan and member issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeMember?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "member") {
                      setActiveMemberId(item.id);
                    }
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
              <p className="muted">Gym queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
