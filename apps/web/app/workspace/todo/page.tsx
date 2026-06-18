"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type TodoItem = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  labels: string[];
  recurring: string | null;
  reminderAt: string | null;
};

type TodoList = {
  id: string;
  name: string;
  description: string | null;
  isShared: boolean;
  items: TodoItem[];
  summary?: {
    total: number;
    open: number;
    recurring: number;
    reminders: number;
  };
};

type TodoListReport = {
  list: {
    id: string;
    name: string;
    description: string | null;
    isShared: boolean;
  };
  totals: {
    total: number;
    todo: number;
    inProgress: number;
    done: number;
    recurring: number;
    reminders: number;
  };
  dueSoon: TodoItem[];
  recentItems: TodoItem[];
};

type TodoSuiteReport = {
  totals: {
    lists: number;
    items: number;
    sharedLists: number;
    todo: number;
    inProgress: number;
    done: number;
    recurring: number;
    reminders: number;
  };
  listMix: Array<{
    id: string;
    name: string;
    total: number;
    open: number;
    recurring: number;
    reminders: number;
  }>;
  dueSoon: TodoItem[];
  recentItems: TodoItem[];
};

type TodoSuiteExportResponse = {
  format: "json" | "csv";
  filename: string;
  content: string;
  summary: {
    generatedAt: string;
    tenantId: string;
    totals: TodoSuiteReport["totals"];
  };
};

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

const statusFilters = ["ALL", "TODO", "IN_PROGRESS", "DONE"] as const;
const priorityFilters = ["ALL", "LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export default function WorkspaceTodoPage() {
  const [lists, setLists] = useState<TodoList[]>([]);
  const [activeListId, setActiveListId] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<(typeof statusFilters)[number]>("ALL");
  const [priorityFilter, setPriorityFilter] =
    useState<(typeof priorityFilters)[number]>("ALL");
  const [message, setMessage] = useState<string | null>(null);
  const [report, setReport] = useState<TodoListReport | null>(null);
  const [suiteReport, setSuiteReport] = useState<TodoSuiteReport | null>(null);

  const activeList = useMemo(
    () => lists.find((list) => list.id === activeListId) ?? lists[0] ?? null,
    [activeListId, lists]
  );

  const filteredItems = useMemo(() => {
    const items = activeList?.items ?? [];
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== "ALL" && item.priority !== priorityFilter) {
        return false;
      }
      return true;
    });
  }, [activeList?.items, priorityFilter, statusFilter]);

  async function load(nextListId?: string) {
    const token = getAuthToken();
    if (!token) return;
    const [result, nextSuiteReport] = await Promise.all([
      authorizedRequest<TodoList[]>("/api/v1/todo/lists", token),
      authorizedRequest<TodoSuiteReport>("/api/v1/todo/report", token)
    ]);
    setLists(result);
    setSuiteReport(nextSuiteReport);
    const selected = result.some((list) => list.id === (nextListId || activeListId))
      ? (nextListId || activeListId)
      : result[0]?.id ?? "";
    setActiveListId(selected);
    if (selected) {
      const nextReport = await authorizedRequest<TodoListReport>(
        `/api/v1/todo/lists/${selected}/report`,
        token
      );
      setReport(nextReport);
    } else {
      setReport(null);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreateList(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating list...");
    await authorizedRequest("/api/v1/todo/lists", token, {
      method: "POST",
      body: JSON.stringify({
        name: String(formData.get("name") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim() || undefined,
        isShared: String(formData.get("isShared") ?? "") === "on"
      })
    });
    setMessage("List created.");
    await load();
  }

  async function handleCreateItem(formData: FormData) {
    const token = getAuthToken();
    if (!token || !activeList) return;
    setMessage("Creating task...");
    await authorizedRequest("/api/v1/todo/items", token, {
      method: "POST",
      body: JSON.stringify({
        listId: activeList.id,
        title: String(formData.get("title") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim() || undefined,
        priority: String(formData.get("priority") ?? "MEDIUM"),
        dueDate: String(formData.get("dueDate") ?? "").trim()
          ? new Date(String(formData.get("dueDate"))).toISOString()
          : undefined,
        recurring: String(formData.get("recurring") ?? "").trim() || undefined,
        reminderAt: String(formData.get("reminderAt") ?? "").trim()
          ? new Date(String(formData.get("reminderAt"))).toISOString()
          : undefined,
        labels: String(formData.get("labels") ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      })
    });
    setMessage("Task created.");
    await load(activeList.id);
  }

  async function handleAdvance(item: TodoItem) {
    const token = getAuthToken();
    if (!token) return;
    const nextStatus =
      item.status === "TODO" ? "IN_PROGRESS" : item.status === "IN_PROGRESS" ? "DONE" : "TODO";
    await authorizedRequest(`/api/v1/todo/items/${item.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        status: nextStatus,
        priority: item.priority,
        dueDate: item.dueDate,
        recurring: item.recurring,
        reminderAt: item.reminderAt
      })
    });
    await load(activeList?.id);
  }

  async function handleQuickFieldUpdate(
    item: TodoItem,
    patch: Partial<Pick<TodoItem, "priority" | "dueDate" | "status" | "recurring" | "reminderAt">>
  ) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Updating task...");
    await authorizedRequest(`/api/v1/todo/items/${item.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        status: patch.status ?? item.status,
        priority: patch.priority ?? item.priority,
        dueDate:
          patch.dueDate === null
            ? null
            : patch.dueDate !== undefined
              ? patch.dueDate
              : item.dueDate,
        recurring:
          patch.recurring === undefined
            ? item.recurring
            : patch.recurring,
        reminderAt:
          patch.reminderAt === null
            ? null
            : patch.reminderAt !== undefined
              ? patch.reminderAt
              : item.reminderAt
      })
    });
    setMessage("Task updated.");
    await load(activeList?.id);
  }

  async function handleDeleteItem(item: TodoItem) {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    const token = getAuthToken();
    if (!token) return;
    setMessage("Deleting task...");
    await authorizedRequest(`/api/v1/todo/items/${item.id}`, token, {
      method: "DELETE"
    });
    setMessage("Task deleted.");
    await load(activeList?.id);
  }

  async function handleExport(format: "json" | "txt") {
    const token = getAuthToken();
    if (!token || !activeList) return;
    setMessage("Preparing todo export...");
    const response = await fetch(`/api/v1/todo/lists/${activeList.id}/export?format=${format}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      setMessage("Unable to export todo list right now.");
      return;
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stepup-todo-${activeList.id}.${format}`;
    link.click();
    window.URL.revokeObjectURL(url);
    setMessage("Todo export downloaded.");
  }

  async function handleSuiteExport(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Preparing suite todo export...");
    try {
      const payload = await authorizedRequest<TodoSuiteExportResponse>(`/api/v1/todo/export?format=${format}`, token);
      downloadFile(payload.filename, payload.content, format === "json" ? "application/json" : "text/csv;charset=utf-8");
      setMessage("Todo suite export downloaded.");
    } catch {
      setMessage("Unable to export todo suite right now.");
    }
  }

  const dueSoonCount = (activeList?.items ?? []).filter((item) => {
    if (!item.dueDate) return false;
    const dueTime = new Date(item.dueDate).getTime();
    const now = Date.now();
    const threeDays = 3 * 24 * 60 * 60 * 1000;
    return dueTime >= now && dueTime <= now + threeDays;
  }).length;
  const recurringCount = (activeList?.items ?? []).filter((item) => item.recurring).length;
  const reminderCount = (activeList?.items ?? []).filter((item) => item.reminderAt).length;

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Todo</div>
          <h1>Manage personal and shared task lists with useful filters and quick edits.</h1>
          <p>
            Todo now lets you narrow task views by status or priority and change due dates or
            priorities after creation without leaving the list, with recurring schedules, reminders, and suite reporting.
          </p>
          <div className="hero-actions">
            <button className="button button-primary" type="button" onClick={() => void handleSuiteExport("json")}>
              Export Suite JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleSuiteExport("csv")}>
              Export Suite CSV
            </button>
            <Link className="button button-primary" href="/workspace/notebook">
              Open Notebook
            </Link>
            <Link className="button button-secondary" href="/workspace">
              Workspace
            </Link>
          </div>
        </div>
      </section>
      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">New list</div>
          <h2>Create list</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateList(fd)}>
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="My Day" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Daily focus list" />
            </label>
            <label className="field checkbox-field">
              <span>Shared</span>
              <input name="isShared" type="checkbox" />
            </label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">
              Create list
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">New task</div>
          <h2>{activeList?.name ?? "Choose a list"}</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateItem(fd)}>
            <label className="field">
              <span>Title</span>
              <input name="title" placeholder="Call vendor at 3 PM" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Add supporting notes." />
            </label>
            <label className="field">
              <span>Priority</span>
              <select name="priority" defaultValue="MEDIUM">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </label>
            <label className="field">
              <span>Due date</span>
              <input name="dueDate" type="date" />
            </label>
            <label className="field">
              <span>Recurring</span>
              <select name="recurring" defaultValue="">
                <option value="">None</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </select>
            </label>
            <label className="field">
              <span>Reminder time</span>
              <input name="reminderAt" type="datetime-local" />
            </label>
            <label className="field">
              <span>Labels</span>
              <input name="labels" placeholder="calls, vendor" />
            </label>
            <button className="button button-secondary" type="submit">
              Create task
            </button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Todo workspace</div>
          <h2>Lists and tasks</h2>

          {suiteReport ? (
            <div className="workspace-metrics">
              <div><strong>Lists</strong><p>{suiteReport.totals.lists}</p></div>
              <div><strong>Items</strong><p>{suiteReport.totals.items}</p></div>
              <div><strong>Shared</strong><p>{suiteReport.totals.sharedLists}</p></div>
              <div><strong>Done</strong><p>{suiteReport.totals.done}</p></div>
            </div>
          ) : null}

          <div className="workspace-list">
            {lists.length ? (
              lists.map((list) => (
                <button
                  key={list.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${
                    activeList?.id === list.id ? " is-active" : ""
                  }`}
                  onClick={() => setActiveListId(list.id)}
                >
                  <div>
                    <strong>{list.name}</strong>
                    <p>{list.description ?? "No description"} | {list.items.length} items</p>
                  </div>
                  <span>{list.isShared ? "Shared" : "Personal"}</span>
                </button>
              ))
            ) : (
              <p className="muted">No lists yet.</p>
            )}
          </div>

          {activeList ? (
            <>
              <div className="workspace-inline-actions">
                <label className="field">
                  <span>Status</span>
                  <select
                    value={statusFilter}
                    onChange={(event) =>
                      setStatusFilter(event.target.value as (typeof statusFilters)[number])
                    }
                  >
                    {statusFilters.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Priority</span>
                  <select
                    value={priorityFilter}
                    onChange={(event) =>
                      setPriorityFilter(event.target.value as (typeof priorityFilters)[number])
                    }
                  >
                    {priorityFilters.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="workspace-list-item">
                  <div>
                    <strong>{filteredItems.length}</strong>
                    <p>Visible tasks</p>
                  </div>
                  <span>{dueSoonCount} due soon</span>
                </div>
                <div className="workspace-list-item">
                  <div>
                    <strong>{recurringCount}</strong>
                    <p>Recurring tasks</p>
                  </div>
                  <span>{reminderCount} reminders</span>
                </div>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("json")}>
                  Export JSON
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleExport("txt")}>
                  Export TXT
                </button>
              </div>

              {report ? (
                <div className="workspace-metrics">
                  <div>
                    <strong>Todo</strong>
                    <p>{report.totals.todo}</p>
                  </div>
                  <div>
                    <strong>In progress</strong>
                    <p>{report.totals.inProgress}</p>
                  </div>
                  <div>
                    <strong>Done</strong>
                    <p>{report.totals.done}</p>
                  </div>
                  <div>
                    <strong>Due soon</strong>
                    <p>{report.dueSoon.length}</p>
                  </div>
                </div>
              ) : null}

              {suiteReport?.listMix.length ? (
                <div className="workspace-list">
                  {suiteReport.listMix.map((list) => (
                    <div className="workspace-list-item" key={list.id}>
                      <div>
                        <strong>{list.name}</strong>
                        <p>{list.total} tasks | {list.open} open</p>
                      </div>
                      <span>{list.recurring} recurring / {list.reminders} reminders</span>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="workspace-list">
                {filteredItems.length ? (
                  filteredItems.map((item) => (
                    <div key={item.id} className="workspace-list-item">
                      <div>
                        <strong>{item.title}</strong>
                        <p>
                          {item.status} |{" "}
                          {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : "No due date"}
                        </p>
                        <p>
                          {item.recurring ? `Repeats ${item.recurring.toLowerCase()}` : "One-time task"} |{" "}
                          {item.reminderAt ? `Reminder ${new Date(item.reminderAt).toLocaleString()}` : "No reminder"}
                        </p>
                        {item.labels.length ? <p>Labels: {item.labels.join(", ")}</p> : null}
                        {item.description ? <p>{item.description}</p> : null}
                      </div>
                      <div className="workspace-inline-actions">
                        <select
                          value={item.priority}
                          onChange={(event) =>
                            void handleQuickFieldUpdate(item, { priority: event.target.value })
                          }
                        >
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                          <option value="URGENT">Urgent</option>
                        </select>
                        <input
                          type="date"
                          defaultValue={item.dueDate ? item.dueDate.slice(0, 10) : ""}
                          onChange={(event) =>
                            void handleQuickFieldUpdate(item, {
                              dueDate: event.target.value
                                ? new Date(event.target.value).toISOString()
                                : null
                            })
                          }
                        />
                        <select
                          value={item.recurring ?? ""}
                          onChange={(event) =>
                            void handleQuickFieldUpdate(item, {
                              recurring: event.target.value || null
                            })
                          }
                        >
                          <option value="">No repeat</option>
                          <option value="DAILY">Daily</option>
                          <option value="WEEKLY">Weekly</option>
                          <option value="MONTHLY">Monthly</option>
                        </select>
                        <input
                          type="datetime-local"
                          defaultValue={item.reminderAt ? item.reminderAt.slice(0, 16) : ""}
                          onChange={(event) =>
                            void handleQuickFieldUpdate(item, {
                              reminderAt: event.target.value
                                ? new Date(event.target.value).toISOString()
                                : null
                            })
                          }
                        />
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleAdvance(item)}
                        >
                          {item.status}
                        </button>
                        <button
                          className="button button-secondary"
                          type="button"
                          onClick={() => void handleDeleteItem(item)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">No tasks match the current filters.</p>
                )}
              </div>
            </>
          ) : null}
        </article>
      </section>
    </SiteFrame>
  );
}
