"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "../../components/locale-provider";
import { SiteFrame } from "../../components/site-frame";
import { apiBase, authorizedRequest } from "../../lib/auth/api";
import { clearAuthToken, getAuthToken } from "../../lib/auth/storage";


type SessionPayload = {
  tenant: {
    id: string;
    name: string;
    slug: string;
  };
  permissions: string[];
  user: {
    id: string;
    fullName: string;
    email: string;
    role: string;
    tenantRoles: Array<{
      id: string;
      key: string;
      name: string;
      isSystem: boolean;
    }>;
  };
};

type CompanyPayload = {
  id: string;
  slug: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

type UsersPayload = {
  items: Array<{
    id: string;
    fullName: string;
    email: string;
    department?: string | null;
    title?: string | null;
    phone?: string | null;
    manager?: {
      id: string;
      fullName: string;
      email: string;
    } | null;
    role: string;
    isActive: boolean;
    lastLoginAt: string | null;
    tenantRoles?: Array<{
      id: string;
      key: string;
      name: string;
      isSystem: boolean;
    }>;
  }>;
  meta: {
    total: number;
    owners: number;
    admins: number;
    users: number;
  };
};

type AuditPayload = {
  items: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: {
      fullName: string;
      email: string;
    } | null;
  }>;
};

type PermissionCatalogItem = {
  id: string;
  key: string;
  name: string;
  description: string;
};

type TenantRolePayload = Array<{
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: Array<{
    permission: PermissionCatalogItem;
  }>;
  assignments: Array<{
    user: {
      id: string;
      fullName: string;
      email: string;
      role: string;
    };
  }>;
}>;

type NotificationCenterPayload = {
  items: Array<{
    recipientId: string;
    status: string;
    readAt: string | null;
    createdAt: string;
    title: string;
    body: string;
    type: string;
    category: string;
    actionLabel: string | null;
    actionUrl: string | null;
    sourceType: string | null;
    sourceId: string | null;
  }>;
  summary: {
    total: number;
    unread: number;
    read: number;
    archived: number;
  };
};

export default function WorkspacePage() {
  const { t } = useLocale();
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [company, setCompany] = useState<CompanyPayload | null>(null);
  const [users, setUsers] = useState<UsersPayload | null>(null);
  const [audit, setAudit] = useState<AuditPayload | null>(null);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionCatalogItem[]>([]);
  const [tenantRoles, setTenantRoles] = useState<TenantRolePayload>([]);
  const [notifications, setNotifications] = useState<NotificationCenterPayload | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [companyMessage, setCompanyMessage] = useState<string | null>(null);
  const [userMessage, setUserMessage] = useState<string | null>(null);
  const [permissionsMessage, setPermissionsMessage] = useState<string | null>(null);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  async function loadWorkspace() {
    const token = getAuthToken();

    if (!token) {
      setError(t("workspace.no_token"));
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const results = await Promise.allSettled([
        authorizedRequest<SessionPayload>("/api/v1/auth/me", token),
        authorizedRequest<CompanyPayload>("/api/v1/settings/company", token),
        authorizedRequest<UsersPayload>("/api/v1/users", token),
        authorizedRequest<AuditPayload>("/api/v1/settings/audit-logs", token),
        authorizedRequest<PermissionCatalogItem[]>("/api/v1/permissions/catalog", token),
        authorizedRequest<TenantRolePayload>("/api/v1/permissions/roles", token),
        authorizedRequest<NotificationCenterPayload>("/api/v1/notifications?limit=12", token)
      ]);

      const sessionResult = results[0];
      if (sessionResult.status !== "fulfilled") {
        throw sessionResult.reason;
      }

      setSession(sessionResult.value);

      const companyResult = results[1];
      if (companyResult.status === "fulfilled") {
        setCompany(companyResult.value);
        setCompanyName(companyResult.value.name);
      }

      const usersResult = results[2];
      setUsers(usersResult.status === "fulfilled" ? usersResult.value : null);

      const auditResult = results[3];
      setAudit(auditResult.status === "fulfilled" ? auditResult.value : null);

      const permissionCatalogResult = results[4];
      setPermissionCatalog(
        permissionCatalogResult.status === "fulfilled" ? permissionCatalogResult.value : []
      );

      const tenantRolesResult = results[5];
      setTenantRoles(tenantRolesResult.status === "fulfilled" ? tenantRolesResult.value : []);

      const notificationsResult = results[6];
      setNotifications(notificationsResult.status === "fulfilled" ? notificationsResult.value : null);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Unable to load workspace."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkspace();
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    const stream = new EventSource(
      `${apiBase}/api/v1/realtime/events?token=${encodeURIComponent(token)}&topics=notifications`
    );

    const refresh = () => {
      void loadWorkspace();
    };

    stream.addEventListener("notifications", refresh as EventListener);
    stream.addEventListener("ready", () => undefined);
    stream.onerror = () => {
      stream.close();
    };

    return () => {
      stream.removeEventListener("notifications", refresh as EventListener);
      stream.close();
    };
  }, []);

  async function handleCompanySave(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setCompanyMessage("Sign in again to update company details.");
      return;
    }

    setCompanyMessage("Saving company profile...");

    try {
      const updated = await authorizedRequest<CompanyPayload>(
        "/api/v1/settings/company",
        token,
        {
          method: "PUT",
          body: JSON.stringify({
            name: String(formData.get("name") ?? "").trim()
          })
        }
      );

      setCompany(updated);
      setCompanyName(updated.name);
      setCompanyMessage("Company profile updated.");
      await loadWorkspace();
    } catch (saveError) {
      setCompanyMessage(
        saveError instanceof Error ? saveError.message : "Unable to save company profile."
      );
    }
  }

  async function handleCreateUser(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setUserMessage("Sign in again to manage users.");
      return;
    }

    setUserMessage("Creating workspace user...");

    try {
      await authorizedRequest("/api/v1/users", token, {
        method: "POST",
        body: JSON.stringify({
          fullName: String(formData.get("fullName") ?? "").trim(),
          email: String(formData.get("email") ?? "").trim(),
          password: String(formData.get("password") ?? ""),
          department: String(formData.get("department") ?? "").trim() || undefined,
          title: String(formData.get("title") ?? "").trim() || undefined,
          phone: String(formData.get("phone") ?? "").trim() || undefined,
          managerId: String(formData.get("managerId") ?? "").trim() || undefined,
          role: String(formData.get("role") ?? "USER")
        })
      });

      setUserMessage("Workspace user created.");
      await loadWorkspace();
    } catch (createError) {
      setUserMessage(
        createError instanceof Error ? createError.message : "Unable to create user."
      );
    }
  }

  async function handleCreateTenantRole(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setPermissionsMessage("Sign in again to manage permissions.");
      return;
    }

    setPermissionsMessage("Creating tenant role...");

    try {
      await authorizedRequest("/api/v1/permissions/roles", token, {
        method: "POST",
        body: JSON.stringify({
          key: String(formData.get("key") ?? "").trim(),
          name: String(formData.get("name") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined
        })
      });

      setPermissionsMessage("Tenant role created.");
      await loadWorkspace();
    } catch (createError) {
      setPermissionsMessage(
        createError instanceof Error ? createError.message : "Unable to create tenant role."
      );
    }
  }

  async function handleAssignPermissions(roleId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setPermissionsMessage("Sign in again to manage permissions.");
      return;
    }

    setPermissionsMessage("Updating role permissions...");

    try {
      const permissionKeys = String(formData.get("permissionKeys") ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

      await authorizedRequest(`/api/v1/permissions/roles/${roleId}/permissions`, token, {
        method: "PUT",
        body: JSON.stringify({ permissionKeys })
      });

      setPermissionsMessage("Role permissions updated.");
      await loadWorkspace();
    } catch (assignError) {
      setPermissionsMessage(
        assignError instanceof Error ? assignError.message : "Unable to update role permissions."
      );
    }
  }

  async function handleAssignUserRole(roleId: string, formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setPermissionsMessage("Sign in again to manage permissions.");
      return;
    }

    setPermissionsMessage("Assigning user to tenant role...");

    try {
      await authorizedRequest(`/api/v1/permissions/roles/${roleId}/users`, token, {
        method: "POST",
        body: JSON.stringify({
          userId: String(formData.get("userId") ?? "").trim()
        })
      });

      setPermissionsMessage("User assigned to tenant role.");
      await loadWorkspace();
    } catch (assignError) {
      setPermissionsMessage(
        assignError instanceof Error ? assignError.message : "Unable to assign user to tenant role."
      );
    }
  }

  async function handleCreateNotification(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setNotificationMessage("Sign in again to manage notifications.");
      return;
    }

    const targetScope = String(formData.get("targetScope") ?? "SELF");
    const targetUserId = String(formData.get("targetUserId") ?? "").trim();

    setNotificationMessage("Sending notification...");

    try {
      const result = await authorizedRequest<{ recipientsCreated: number }>(
        "/api/v1/notifications",
        token,
        {
          method: "POST",
          body: JSON.stringify({
            title: String(formData.get("title") ?? "").trim(),
            body: String(formData.get("body") ?? "").trim(),
            type: String(formData.get("type") ?? "INFO").trim(),
            category: String(formData.get("category") ?? "GENERAL").trim(),
            actionLabel: String(formData.get("actionLabel") ?? "").trim() || undefined,
            actionUrl: String(formData.get("actionUrl") ?? "").trim() || undefined,
            broadcastToAll: targetScope === "ALL",
            userIds: targetScope === "USER" && targetUserId ? [targetUserId] : undefined
          })
        }
      );

      setNotificationMessage(`Notification sent to ${result.recipientsCreated} recipient(s).`);
      await loadWorkspace();
    } catch (createError) {
      setNotificationMessage(
        createError instanceof Error ? createError.message : "Unable to send notification."
      );
    }
  }

  async function handleMarkNotificationRead(recipientId: string) {
    const token = getAuthToken();

    if (!token) {
      setNotificationMessage("Sign in again to update notifications.");
      return;
    }

    setNotificationMessage("Marking notification as read...");

    try {
      const updated = await authorizedRequest<NotificationCenterPayload>(
        `/api/v1/notifications/${recipientId}/read`,
        token,
        { method: "POST" }
      );

      setNotifications(updated);
      setNotificationMessage("Notification marked as read.");
    } catch (updateError) {
      setNotificationMessage(
        updateError instanceof Error ? updateError.message : "Unable to update notification."
      );
    }
  }

  async function handleMarkAllNotificationsRead() {
    const token = getAuthToken();

    if (!token) {
      setNotificationMessage("Sign in again to update notifications.");
      return;
    }

    setNotificationMessage("Marking all notifications as read...");

    try {
      const updated = await authorizedRequest<NotificationCenterPayload>(
        "/api/v1/notifications/read-all",
        token,
        { method: "POST" }
      );

      setNotifications(updated);
      setNotificationMessage("All notifications marked as read.");
    } catch (updateError) {
      setNotificationMessage(
        updateError instanceof Error ? updateError.message : "Unable to update notifications."
      );
    }
  }

  async function handleLogout() {
    const token = getAuthToken();

    if (token) {
      try {
        await authorizedRequest<void>("/api/v1/auth/logout", token, {
          method: "POST"
        });
      } catch {
        // Best effort logout before clearing local token.
      }
    }

    clearAuthToken();
    location.href = "/login";
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">{t("workspace.eyebrow")}</div>
          <h1>{t("workspace.hero_title")}</h1>
          <p>{t("workspace.hero_body")}</p>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Session</div>
          <h2>{session ? `Welcome, ${session.user.fullName}` : "Workspace shell"}</h2>
          {session ? (
            <div className="stack-list">
              <div className="stack-item">
                <strong>Tenant</strong>
                <p>{session.tenant.name} ({session.tenant.slug})</p>
              </div>
              <div className="stack-item">
                <strong>User</strong>
                <p>{session.user.email} | {session.user.role}</p>
              </div>
                <div className="stack-item">
                  <strong>Permissions</strong>
                  <p>{session.permissions.length} granted</p>
                  <p>{session.permissions.slice(0, 6).join(", ") || "No effective permissions"}</p>
                </div>
                <div className="stack-item">
                  <strong>{t("workspace.notification_center")}</strong>
                  <p>
                    {notifications?.summary.unread ?? 0} unread of {notifications?.summary.total ?? 0} total
                  </p>
                </div>
                <div className="stack-item">
                  <strong>Tenant roles</strong>
                  <p>
                    {session.user.tenantRoles.length
                      ? session.user.tenantRoles.map((role) => role.name).join(", ")
                    : "No tenant role assignments"}
                </p>
              </div>
              <div className="hero-actions">
                <Link className="button button-primary" href="/workspace/mail">
                  Open StepUp Mail
                </Link>
                <Link className="button button-secondary" href="/workspace/meet">
                  Open StepUp Meet
                </Link>
                <Link className="button button-secondary" href="/workspace/webinar">
                  Open StepUp Webinar
                </Link>
                <Link className="button button-secondary" href="/workspace/calendar">
                  Open StepUp Calendar
                </Link>
                <Link className="button button-primary" href="/workspace/atma">
                  Open ATMA
                </Link>
                <Link className="button button-secondary" href="/workspace/chat">
                  Open StepUp Chat
                </Link>
                <Link className="button button-secondary" href="/workspace/books">
                  Open StepUp Books
                </Link>
                <Link className="button button-secondary" href="/workspace/bank-recon">
                  Open Bank Recon
                </Link>
                <Link className="button button-secondary" href="/workspace/spend">
                  Open StepUp Spend
                </Link>
                <Link className="button button-secondary" href="/workspace/budget">
                  Open StepUp Budget
                </Link>
                <Link className="button button-secondary" href="/workspace/invoicing">
                  Open StepUp Invoicing
                </Link>
                <Link className="button button-secondary" href="/workspace/checkout">
                  Open StepUp Checkout
                </Link>
                <Link className="button button-secondary" href="/workspace/billing">
                  Open StepUp Billing
                </Link>
                <Link className="button button-secondary" href="/workspace/payroll">
                  Open StepUp Payroll
                </Link>
                <Link className="button button-secondary" href="/workspace/inventory">
                  Open StepUp Inventory
                </Link>
                <Link className="button button-secondary" href="/workspace/purchase">
                  Open StepUp Purchase
                </Link>
                <Link className="button button-secondary" href="/workspace/manufacturing">
                  Open StepUp Manufacturing
                </Link>
                <Link className="button button-secondary" href="/workspace/quality">
                  Open StepUp Quality
                </Link>
                <Link className="button button-secondary" href="/workspace/gym">
                  Open Gym Management
                </Link>
                <Link className="button button-secondary" href="/workspace/clinic">
                  Open Clinic Management
                </Link>
                <Link className="button button-secondary" href="/workspace/hotel">
                  Open Hotel / PMS
                </Link>
                <Link className="button button-secondary" href="/workspace/school">
                  Open School Management
                </Link>
                <Link className="button button-secondary" href="/workspace/analytics">
                  Open StepUp Analytics
                </Link>
                <Link className="button button-secondary" href="/workspace/search">
                  Open StepUp Search
                </Link>
                <Link className="button button-secondary" href="/workspace/reports">
                  Open StepUp Reports
                </Link>
                <Link className="button button-secondary" href="/workspace/gst">
                  Open StepUp GST
                </Link>
                <Link className="button button-secondary" href="/workspace/hr">
                  Open StepUp HR Core
                </Link>
                <Link className="button button-secondary" href="/workspace/recruit">
                  Open StepUp Recruit
                </Link>
                <Link className="button button-secondary" href="/workspace/attendance">
                  Open StepUp Attendance
                </Link>
                <Link className="button button-secondary" href="/workspace/leave">
                  Open StepUp Leave
                </Link>
                <Link className="button button-secondary" href="/workspace/appraisals">
                  Open StepUp Appraisals
                </Link>
                <Link className="button button-secondary" href="/workspace/learning">
                  Open StepUp Learning
                </Link>
                <Link className="button button-secondary" href="/workspace/automate">
                  Open StepUp Automate
                </Link>
                <Link className="button button-secondary" href="/workspace/flow">
                  Open StepUp Flow
                </Link>
                <Link className="button button-primary" href="/workspace/projects">
                  Open StepUp Projects
                </Link>
                <Link className="button button-secondary" href="/workspace/documents">
                  Open StepUp Documents
                </Link>
                <Link className="button button-secondary" href="/workspace/tables">
                  Open StepUp Tables
                </Link>
                <Link className="button button-secondary" href="/workspace/writer">
                  Open StepUp Writer
                </Link>
                <Link className="button button-secondary" href="/workspace/sheet">
                  Open StepUp Sheet
                </Link>
                <Link className="button button-secondary" href="/workspace/show">
                  Open StepUp Show
                </Link>
                <Link className="button button-secondary" href="/workspace/sign">
                  Open StepUp Sign
                </Link>
                <Link className="button button-secondary" href="/workspace/notebook">
                  Open StepUp Notebook
                </Link>
                <Link className="button button-secondary" href="/workspace/todo">
                  Open StepUp Todo
                </Link>
                <Link className="button button-secondary" href="/workspace/timesheets">
                  Open StepUp Timesheets
                </Link>
                <Link className="button button-secondary" href="/workspace/settings">
                  Open StepUp Settings
                </Link>
                <Link className="button button-secondary" href="/workspace/mobile">
                  Open StepUp Mobile
                </Link>
                <Link className="button button-secondary" href="/workspace/directory">
                  Open StepUp Directory
                </Link>
                <Link className="button button-secondary" href="/workspace/assist">
                  Open StepUp Assist
                </Link>
                <Link className="button button-secondary" href="/workspace/sms-whatsapp">
                  Open StepUp SMS & WhatsApp
                </Link>
                <Link className="button button-secondary" href="/workspace/social-media">
                  Open StepUp Social Media
                </Link>
                <Link className="button button-secondary" href="/workspace/voice">
                  Open StepUp Voice
                </Link>
                <Link className="button button-secondary" href="/workspace/music">
                  Open StepUp Music
                </Link>
                <Link className="button button-primary" href="/workspace/space">
                  Open StepUp Space
                </Link>
                <Link className="button button-secondary" href="/workspace/desk">
                  Open StepUp Desk
                </Link>
                <Link className="button button-secondary" href="/workspace/knowledge-base">
                  Open StepUp Knowledge Base
                </Link>
                <Link className="button button-secondary" href="/workspace/live-chat">
                  Open StepUp Live Chat
                </Link>
                <Link className="button button-secondary" href="/workspace/survey">
                  Open StepUp Survey
                </Link>
                <Link className="button button-secondary" href="/workspace/field-service">
                  Open StepUp Field Service
                </Link>
                <Link className="button button-secondary" href="/workspace/build">
                  Open StepUp Build
                </Link>
                <Link className="button button-secondary" href="/workspace/campaigns">
                  Open StepUp Campaigns
                </Link>
                <Link className="button button-secondary" href="/workspace/events">
                  Open StepUp Events
                </Link>
                <Link className="button button-secondary" href="/workspace/landing-page">
                  Open StepUp Landing Page
                </Link>
                <Link className="button button-secondary" href="/workspace/page-sense">
                  Open StepUp Page Sense
                </Link>
                <Link className="button button-secondary" href="/workspace/sites">
                  Open StepUp Sites Runtime
                </Link>
                <Link className="button button-secondary" href="/workspace/pulse">
                  Open StepUp Pulse
                </Link>
                <Link className="button button-secondary" href="/#explorer">
                  Open app explorer
                </Link>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    void handleLogout();
                  }}
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <p className="muted">{loading ? "Loading workspace..." : error}</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Notifications</div>
          <h2>Tenant notification center</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Unread</strong>
              <p>{notifications?.summary.unread ?? 0}</p>
            </div>
            <div>
              <strong>Total</strong>
              <p>{notifications?.summary.total ?? 0}</p>
            </div>
            <div>
              <strong>Read</strong>
              <p>{notifications?.summary.read ?? 0}</p>
            </div>
            <div>
              <strong>Archived</strong>
              <p>{notifications?.summary.archived ?? 0}</p>
            </div>
          </div>
          <div className="hero-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                void handleMarkAllNotificationsRead();
              }}
            >
              {t("workspace.mark_all_read")}
            </button>
          </div>
          <div className="workspace-list">
            {notifications?.items.length ? (
              notifications.items.map((item) => (
                <div
                  className={`workspace-list-item notification-list-item${item.status === "UNREAD" ? " is-unread" : ""}`}
                  key={item.recipientId}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.body}</p>
                    <p>
                      {item.category} | {item.type} | {new Date(item.createdAt).toLocaleString()}
                    </p>
                    {item.actionUrl ? (
                      <p>
                        {item.actionLabel ?? "Open"}: {item.actionUrl}
                      </p>
                    ) : null}
                  </div>
                  <div className="workspace-stack">
                    <span>{item.status}</span>
                    {item.status === "UNREAD" ? (
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => {
                          void handleMarkNotificationRead(item.recipientId);
                        }}
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                {loading ? "Loading notifications..." : "No notifications for this account yet."}
              </p>
            )}
          </div>
          {session?.permissions.includes("notifications.manage") ? (
            <form
              className="auth-form workspace-form"
              action={(formData) => {
                void handleCreateNotification(formData);
              }}
            >
              <label className="field">
                <span>Title</span>
                <input name="title" placeholder="Finance cutoff moved to Friday" required />
              </label>
              <label className="field">
                <span>Message</span>
                <textarea name="body" rows={3} placeholder="Share a tenant-wide update or alert." required />
              </label>
              <label className="field">
                <span>Type</span>
                <select name="type" defaultValue="INFO">
                  <option value="INFO">Info</option>
                  <option value="SUCCESS">Success</option>
                  <option value="WARNING">Warning</option>
                  <option value="ACTION">Action</option>
                </select>
              </label>
              <label className="field">
                <span>Category</span>
                <input name="category" defaultValue="OPERATIONS" />
              </label>
              <label className="field">
                <span>Target scope</span>
                <select name="targetScope" defaultValue="SELF">
                  <option value="SELF">Only me</option>
                  <option value="ALL">Everyone in this tenant</option>
                  <option value="USER">Specific user</option>
                </select>
              </label>
              <label className="field">
                <span>Specific user</span>
                <select name="targetUserId" defaultValue="">
                  <option value="">Select a user</option>
                  {users?.items.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} - {member.email}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Action label</span>
                <input name="actionLabel" placeholder="Open workspace" />
              </label>
              <label className="field">
                <span>Action URL</span>
                <input name="actionUrl" placeholder="/workspace/bank-recon" />
              </label>
              {notificationMessage ? <p className="muted">{notificationMessage}</p> : null}
              <button className="button button-primary" type="submit">
                Send notification
              </button>
            </form>
          ) : notificationMessage ? (
            <p className="muted">{notificationMessage}</p>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Company</div>
          <h2>{company?.name ?? "Workspace company"}</h2>
          <div className="workspace-metrics">
            <div>
              <strong>Slug</strong>
              <p>{company?.slug ?? "--"}</p>
            </div>
            <div>
              <strong>Users</strong>
              <p>{users?.meta.total ?? 0}</p>
            </div>
            <div>
              <strong>Admins</strong>
              <p>{users?.meta.admins ?? 0}</p>
            </div>
            <div>
              <strong>Audit events</strong>
              <p>{audit?.items.length ?? 0}</p>
            </div>
          </div>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              void handleCompanySave(formData);
            }}
          >
            <label className="field">
              <span>Company name</span>
                <input
                  name="name"
                  value={companyName}
                  onChange={(event) => setCompanyName(event.target.value)}
                  placeholder="StepUp Online"
                  required
                />
            </label>
            {companyMessage ? <p className="muted">{companyMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Save company settings
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Team</div>
          <h2>User administration</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              void handleCreateUser(formData);
            }}
          >
            <label className="field">
              <span>Full name</span>
              <input name="fullName" placeholder="Operations Manager" required />
            </label>
              <label className="field">
                <span>Email</span>
                <input name="email" type="email" placeholder="ops@stepup-online.net" required />
              </label>
            <label className="field">
              <span>Password</span>
              <input name="password" type="password" placeholder="Minimum 10 characters" required />
            </label>
            <label className="field">
              <span>Department</span>
              <input name="department" placeholder="Operations" />
            </label>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Operations Manager" />
            </label>
            <label className="field">
              <span>Phone</span>
              <input name="phone" placeholder="+91 98765 43210" />
            </label>
            <label className="field">
              <span>Manager</span>
              <select name="managerId" defaultValue="">
                <option value="">No manager</option>
                {(users?.items ?? []).map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.fullName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Role</span>
              <select name="role" defaultValue="USER">
                <option value="USER">User</option>
                <option value="ADMIN">Admin</option>
              </select>
            </label>
            {userMessage ? <p className="muted">{userMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create workspace user
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Team roster</div>
          <h2>Current users</h2>
          <div className="workspace-list">
            {users?.items.length ? (
              users.items.map((member) => (
                <div className="workspace-list-item" key={member.id}>
                  <div>
                    <strong>{member.fullName}</strong>
                    <p>{member.email}</p>
                    <p>{member.department ?? "No department"} | {member.title ?? "No title"}</p>
                    <p>{member.manager?.fullName ?? "No manager assigned"}</p>
                    <p>
                      {member.tenantRoles?.length
                        ? member.tenantRoles.map((role) => role.name).join(", ")
                        : "No tenant roles"}
                    </p>
                  </div>
                  <span>{member.role}</span>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading users..." : "No workspace users yet."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Permissions</div>
          <h2>Create tenant role</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              void handleCreateTenantRole(formData);
            }}
          >
            <label className="field">
              <span>Role key</span>
              <input name="key" placeholder="ops-manager" required />
            </label>
            <label className="field">
              <span>Role name</span>
              <input name="name" placeholder="Operations Manager" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={2} placeholder="Shared admin role for operations workflows." />
            </label>
            {permissionsMessage ? <p className="muted">{permissionsMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create tenant role
            </button>
          </form>
          <div className="stack-list">
            <div className="stack-item">
              <strong>Permission catalog</strong>
              <p>{permissionCatalog.map((permission) => permission.key).join(", ") || "No permissions loaded."}</p>
            </div>
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Role assignments</div>
          <h2>Tenant roles and grants</h2>
          <div className="workspace-list">
            {tenantRoles.length ? (
              tenantRoles.map((role) => (
                <div className="workspace-list-item" key={role.id}>
                  <div className="workspace-stack">
                    <div>
                      <strong>{role.name}</strong>
                      <p>{role.key}{role.isSystem ? " | System role" : " | Custom role"}</p>
                      <p>{role.permissions.map((item) => item.permission.key).join(", ") || "No permissions assigned"}</p>
                      <p>
                        {role.assignments.length
                          ? role.assignments.map((assignment) => assignment.user.fullName).join(", ")
                          : "No assigned users"}
                      </p>
                    </div>
                    <form
                      className="auth-form workspace-form"
                      action={(formData) => {
                        void handleAssignPermissions(role.id, formData);
                      }}
                    >
                      <label className="field">
                        <span>Permission keys</span>
                        <input
                          name="permissionKeys"
                          defaultValue={role.permissions.map((item) => item.permission.key).join(", ")}
                          placeholder="users.read, users.manage"
                          required
                        />
                      </label>
                      <button className="button button-secondary" type="submit">
                        Save permissions
                      </button>
                    </form>
                    <form
                      className="auth-form workspace-form"
                      action={(formData) => {
                        void handleAssignUserRole(role.id, formData);
                      }}
                    >
                      <label className="field">
                        <span>Assign user</span>
                        <select name="userId" defaultValue="">
                          {users?.items.length ? (
                            users.items.map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.fullName} - {member.email}
                              </option>
                            ))
                          ) : (
                            <option value="">No users available</option>
                          )}
                        </select>
                      </label>
                      <button className="button button-primary" type="submit">
                        Assign user
                      </button>
                    </form>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading tenant roles..." : "No tenant roles visible for this user."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Audit trail</div>
          <h2>Recent workspace activity</h2>
          <div className="workspace-list">
            {audit?.items.length ? (
              audit.items.slice(0, 10).map((entry) => (
                <div className="workspace-list-item" key={entry.id}>
                  <div>
                    <strong>{entry.action}</strong>
                    <p>
                      {entry.actor?.fullName ?? "System"} on {entry.entityType}:{entry.entityId}
                    </p>
                  </div>
                  <span>{new Date(entry.createdAt).toLocaleString()}</span>
                </div>
              ))
            ) : (
              <p className="muted">{loading ? "Loading audit activity..." : "No audit events yet."}</p>
            )}
          </div>
          {error && !loading ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
