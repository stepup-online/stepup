"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type DirectoryMember = {
  id: string;
  fullName: string;
  email: string;
  role: string;
};

type ProjectTask = {
  id: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE" | "BLOCKED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  assigneeId: string | null;
  dueDate: string | null;
  labels: string[];
  sortOrder: number;
  assignee: DirectoryMember | null;
  dueState: "overdue" | "today" | "thisWeek" | "upcoming" | "done" | "undated";
  isOverdue: boolean;
  isDueSoon: boolean;
  dependencyIds: string[];
  blockedBy: Array<{ id: string; title: string; status: string }>;
  readyToStart: boolean;
};

type ProjectRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  tasks: ProjectTask[];
  taskCounts: {
    total: number;
    todo: number;
    inProgress: number;
    inReview: number;
    done: number;
    blocked: number;
    overdue: number;
    dueSoon: number;
    undated: number;
  };
  visibleTaskCount: number;
  labels: string[];
  nextDueAt: string | null;
};

type ProjectsPayload = {
  items: ProjectRecord[];
  nextCursor: string | null;
};

type ProjectsSummary = {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalTasks: number;
  overdueTasks: number;
  dueSoonTasks: number;
  blockedTasks: number;
  unassignedOpenTasks: number;
  overCapacityAssignees: number;
};

type ProjectsResourcePlan = {
  totals: {
    assignees: number;
    unassignedOpenTasks: number;
    overCapacityAssignees: number;
    urgentOpenTasks: number;
    overdueOpenTasks: number;
  };
  assignees: Array<{
    assigneeId: string | null;
    name: string;
    openTasks: number;
    urgentTasks: number;
    overdueTasks: number;
    activeProjects: number;
    loadState: "balanced" | "watch" | "overloaded";
    recommendedAction: string;
  }>;
  rebalanceQueue: Array<{
    projectId: string;
    projectName: string;
    openTasks: number;
    unassignedOpenTasks: number;
    urgentOpenTasks: number;
    overdueOpenTasks: number;
    recommendedAction: string;
  }>;
};

type ProjectActivity = {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  payload: string | null;
  createdAt: string;
  actor: DirectoryMember | null;
};

type ProjectReport = {
  project: {
    id: string;
    name: string;
    slug: string;
    status: string;
    description: string | null;
  };
  totals: {
    tasks: number;
    openTasks: number;
    doneTasks: number;
    blockedTasks: number;
    dependencyBlockedTasks: number;
    overdueTasks: number;
    dueSoonTasks: number;
    undatedTasks: number;
  };
  byStatus: Array<{ status: string; count: number }>;
  byPriority: Array<{ priority: string; count: number }>;
  byAssignee: Array<{ id: string | null; name: string; total: number; open: number }>;
  labelUsage: Array<{ label: string; count: number }>;
  nextDueTasks: Array<{ id: string; title: string; status: string; dueDate: string | null }>;
  blockedQueue: Array<{ id: string; title: string; blockedBy: Array<{ id: string; title: string; status: string }> }>;
};

type ProjectReadiness = {
  isReady: boolean;
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  project: {
    id: string;
    name: string;
    status: string;
    taskCount: number;
    openTaskCount: number;
    overdueTaskCount: number;
    blockedTaskCount: number;
    dependencyBlockedTaskCount: number;
    unassignedOpenTaskCount: number;
    urgentOpenTaskCount: number;
    daysSinceUpdate: number;
  };
};

type ProjectsOpsQueue = {
  items: Array<{
    id: string;
    name: string;
    priority: "critical" | "high" | "medium";
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
    status: string;
    blockerCount: number;
    warningCount: number;
  }>;
  counts: {
    critical: number;
    high: number;
    medium: number;
  };
};

type ProjectTimeSummary = {
  project: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  totals: {
    entries: number;
    totalHours: number;
    billableHours: number;
    approvedHours: number;
    submittedHours: number;
  };
  byUser: Array<{
    userId: string;
    fullName: string;
    totalHours: number;
    billableHours: number;
    entries: number;
    approved: number;
    submitted: number;
  }>;
  byWeek: Array<{
    weekStart: string;
    totalHours: number;
    entries: number;
  }>;
  recentEntries: Array<{
    id: string;
    workDate: string;
    hours: number;
    description: string;
    billable: boolean;
    status: string;
    user: DirectoryMember | null;
  }>;
};

type ProjectsExportResponse = {
  format: "json" | "csv";
  generatedAt: string;
  data: string | Record<string, unknown>;
};

type ScheduledTaskEventResult = {
  task: {
    id: string;
    title: string;
    projectId: string;
    projectName: string;
  };
  event: {
    id: string;
    title: string;
    calendarName: string;
    startAt: string;
    endAt: string;
    meetRoomId: string | null;
    status: string;
  };
};

type ProjectAttachment = {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  publicUrl: string | null;
  createdAt: string;
  scope: {
    type: "project" | "task";
    projectId?: string;
    projectName?: string;
    taskId?: string;
    taskTitle?: string;
  };
};

type ProjectPlanningAutomation = {
  project: {
    id: string;
    name: string;
    slug: string;
    status: string;
  };
  readiness: ProjectReadiness;
  automation: {
    generatedAt: string;
    totalSuggestions: number;
    critical: number;
    high: number;
    medium: number;
    suggestions: Array<{
      type: string;
      priority: "critical" | "high" | "medium";
      title: string;
      detail: string;
      taskIds: string[];
      recommendedAction: string;
    }>;
  };
};

const statusOptions = [
  { value: "", label: "All project statuses" },
  { value: "PLANNING", label: "Planning" },
  { value: "ACTIVE", label: "Active" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" }
];

const taskStatusOptions = [
  { value: "", label: "Any task status" },
  { value: "TODO", label: "Todo" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "DONE", label: "Done" },
  { value: "BLOCKED", label: "Blocked" }
];

const dueOptions = [
  { value: "", label: "Any due state" },
  { value: "overdue", label: "Overdue" },
  { value: "today", label: "Due today" },
  { value: "thisWeek", label: "Due this week" },
  { value: "undated", label: "No due date" }
];

function dateInputToIso(value: string) {
  if (!value) {
    return "";
  }

  return new Date(`${value}T12:00:00`).toISOString();
}

function duePresetToIso(preset: string) {
  const now = new Date();
  const next = new Date(now);
  next.setHours(12, 0, 0, 0);

  if (preset === "today") {
    return next.toISOString();
  }

  if (preset === "tomorrow") {
    next.setDate(next.getDate() + 1);
    return next.toISOString();
  }

  if (preset === "thisWeek") {
    next.setDate(next.getDate() + 3);
    return next.toISOString();
  }

  return "";
}

function formatTimelineLabel(value: string | null) {
  if (!value) {
    return "No due date";
  }

  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function toDateTimeLocalInput(value: string | Date | null) {
  if (!value) {
    return "";
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const offset = date.getTimezoneOffset();
  const adjusted = new Date(date.getTime() - offset * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function WorkspaceProjectsPage() {
  const [projectsData, setProjectsData] = useState<ProjectsPayload>({ items: [], nextCursor: null });
  const [summary, setSummary] = useState<ProjectsSummary | null>(null);
  const [resourcePlan, setResourcePlan] = useState<ProjectsResourcePlan | null>(null);
  const [directory, setDirectory] = useState<DirectoryMember[]>([]);
  const [activity, setActivity] = useState<ProjectActivity[]>([]);
  const [report, setReport] = useState<ProjectReport | null>(null);
  const [readiness, setReadiness] = useState<ProjectReadiness | null>(null);
  const [timeSummary, setTimeSummary] = useState<ProjectTimeSummary | null>(null);
  const [opsQueue, setOpsQueue] = useState<ProjectsOpsQueue | null>(null);
  const [attachments, setAttachments] = useState<ProjectAttachment[]>([]);
  const [planningAutomation, setPlanningAutomation] = useState<ProjectPlanningAutomation | null>(null);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [activeTaskId, setActiveTaskId] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    assigneeId: "",
    taskStatus: "",
    label: "",
    due: ""
  });
  const [projectMessage, setProjectMessage] = useState<string | null>(null);
  const [taskMessage, setTaskMessage] = useState<string | null>(null);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [scheduleMessage, setScheduleMessage] = useState<string | null>(null);
  const [attachmentMessage, setAttachmentMessage] = useState<string | null>(null);
  const [scheduledEvent, setScheduledEvent] = useState<ScheduledTaskEventResult["event"] | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "board" | "timeline">("list");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const projects = projectsData.items;
  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? null,
    [activeProjectId, projects]
  );
  const activeTask = useMemo(
    () => activeProject?.tasks.find((task) => task.id === activeTaskId) ?? activeProject?.tasks[0] ?? null,
    [activeProject, activeTaskId]
  );
  const boardColumns = useMemo(
    () => [
      { key: "TODO", label: "Todo" },
      { key: "IN_PROGRESS", label: "In progress" },
      { key: "IN_REVIEW", label: "In review" },
      { key: "BLOCKED", label: "Blocked" },
      { key: "DONE", label: "Done" }
    ],
    []
  );
  const timelineTasks = useMemo(() => {
    if (!activeProject) {
      return [];
    }

    return [...activeProject.tasks].sort((left, right) => {
      if (!left.dueDate && !right.dueDate) {
        return left.sortOrder - right.sortOrder;
      }

      if (!left.dueDate) {
        return 1;
      }

      if (!right.dueDate) {
        return -1;
      }

      return new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime();
    });
  }, [activeProject]);
  const workload = useMemo(() => {
    if (!activeProject) {
      return [];
    }

    const map = new Map<string, { name: string; active: number; total: number }>();

    for (const task of activeProject.tasks) {
      const key = task.assignee?.id ?? "unassigned";
      const current = map.get(key) ?? {
        name: task.assignee?.fullName ?? "Unassigned",
        active: 0,
        total: 0
      };
      current.total += 1;
      if (task.status !== "DONE") {
        current.active += 1;
      }
      map.set(key, current);
    }

    return Array.from(map.values()).sort((left, right) => right.active - left.active);
  }, [activeProject]);

  function buildProjectQuery(nextFilters = filters) {
    const params = new URLSearchParams();

    if (nextFilters.search) {
      params.set("search", nextFilters.search);
    }

    if (nextFilters.status) {
      params.set("status", nextFilters.status);
    }

    if (nextFilters.assigneeId) {
      params.set("assigneeId", nextFilters.assigneeId);
    }

    if (nextFilters.taskStatus) {
      params.set("taskStatus", nextFilters.taskStatus);
    }

    if (nextFilters.label) {
      params.set("label", nextFilters.label);
    }

    if (nextFilters.due) {
      params.set("due", nextFilters.due);
    }

    const query = params.toString();
    return query ? `?${query}` : "";
  }

  async function loadProjects(nextFilters = filters) {
    const token = getAuthToken();

    if (!token) {
      setError("Sign in first to open StepUp Projects.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [projectResult, directoryResult, summaryResult, opsQueueResult, resourcePlanResult] = await Promise.all([
        authorizedRequest<ProjectsPayload>(`/api/v1/projects${buildProjectQuery(nextFilters)}`, token),
        authorizedRequest<DirectoryMember[]>("/api/v1/space/directory", token),
        authorizedRequest<ProjectsSummary>("/api/v1/projects/summary", token),
        authorizedRequest<ProjectsOpsQueue>("/api/v1/projects/ops-queue", token),
        authorizedRequest<ProjectsResourcePlan>("/api/v1/projects/resource-plan", token)
      ]);

      setProjectsData(projectResult);
      setDirectory(directoryResult);
      setSummary(summaryResult);
      setOpsQueue(opsQueueResult);
      setResourcePlan(resourcePlanResult);

      const nextActiveProject = projectResult.items.find((project) => project.id === activeProjectId);
      if (!nextActiveProject && projectResult.items[0]?.id) {
        setActiveProjectId(projectResult.items[0].id);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to load StepUp Projects.");
    } finally {
      setLoading(false);
    }
  }

  async function loadProjectActivity(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setActivity([]);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectActivity[]>(`/api/v1/projects/${projectId}/activity`, token);
      setActivity(result);
    } catch {
      setActivity([]);
    }
  }

  async function loadProjectReport(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setReport(null);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectReport>(`/api/v1/projects/${projectId}/report`, token);
      setReport(result);
    } catch {
      setReport(null);
    }
  }

  async function loadProjectReadiness(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setReadiness(null);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectReadiness>(`/api/v1/projects/${projectId}/readiness`, token);
      setReadiness(result);
    } catch {
      setReadiness(null);
    }
  }

  async function loadProjectTimeSummary(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setTimeSummary(null);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectTimeSummary>(`/api/v1/projects/${projectId}/time-summary`, token);
      setTimeSummary(result);
    } catch {
      setTimeSummary(null);
    }
  }

  async function loadProjectAttachments(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setAttachments([]);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectAttachment[]>(`/api/v1/projects/${projectId}/attachments`, token);
      setAttachments(result);
    } catch {
      setAttachments([]);
    }
  }

  async function loadPlanningAutomation(projectId: string) {
    const token = getAuthToken();

    if (!token || !projectId) {
      setPlanningAutomation(null);
      return;
    }

    try {
      const result = await authorizedRequest<ProjectPlanningAutomation>(`/api/v1/projects/${projectId}/planning-automation`, token);
      setPlanningAutomation(result);
    } catch {
      setPlanningAutomation(null);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  useEffect(() => {
    if (projects.length && !projects.some((project) => project.id === activeProjectId)) {
      setActiveProjectId(projects[0].id);
    }
  }, [projects, activeProjectId]);

  useEffect(() => {
    if (activeProject?.tasks.length && !activeProject.tasks.some((task) => task.id === activeTaskId)) {
      setActiveTaskId(activeProject.tasks[0].id);
    }

    if (!activeProject?.tasks.length) {
      setActiveTaskId("");
    }
  }, [activeProject, activeTaskId]);

  useEffect(() => {
    setScheduledEvent(null);
    setScheduleMessage(null);
  }, [activeTaskId]);

  useEffect(() => {
    if (activeProjectId) {
      void loadProjectActivity(activeProjectId);
      void loadProjectReport(activeProjectId);
      void loadProjectReadiness(activeProjectId);
      void loadProjectTimeSummary(activeProjectId);
      void loadProjectAttachments(activeProjectId);
      void loadPlanningAutomation(activeProjectId);
    }
  }, [activeProjectId]);

  async function handleCreateAttachment(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setAttachmentMessage("Choose a project first.");
      return;
    }

    const file = formData.get("attachment") as File | null;
    if (!file) {
      setAttachmentMessage("Choose a file first.");
      return;
    }

    setAttachmentMessage("Uploading attachment...");

    try {
      const contentBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result ?? "");
          const parts = result.split(",");
          resolve(parts[1] ?? "");
        };
        reader.onerror = () => reject(new Error("Unable to read attachment."));
        reader.readAsDataURL(file);
      });

      await authorizedRequest(`/api/v1/projects/${activeProject.id}/attachments`, token, {
        method: "POST",
        body: JSON.stringify({
          taskId: String(formData.get("taskId") ?? "").trim() || undefined,
          name: file.name,
          contentType: file.type || "application/octet-stream",
          contentBase64,
          sizeBytes: file.size
        })
      });

      setAttachmentMessage("Attachment uploaded.");
      await loadProjectAttachments(activeProject.id);
    } catch (requestError) {
      setAttachmentMessage(requestError instanceof Error ? requestError.message : "Unable to upload attachment.");
    }
  }

  async function handleCreateProject(formData: FormData) {
    const token = getAuthToken();

    if (!token) {
      setProjectMessage("Sign in again to create projects.");
      return;
    }

    setProjectMessage("Creating project...");

    try {
      await authorizedRequest("/api/v1/projects", token, {
        method: "POST",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? "PLANNING")
        })
      });

      setProjectMessage("Project created.");
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to create project.");
    }
  }

  async function handleCreateTask(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setTaskMessage("Choose a project first.");
      return;
    }

    setTaskMessage("Creating task...");

    const dueDateValue = String(formData.get("dueDate") ?? "").trim();
    const duePreset = String(formData.get("duePreset") ?? "").trim();

    try {
      await authorizedRequest("/api/v1/projects/tasks", token, {
        method: "POST",
        body: JSON.stringify({
          projectId: activeProject.id,
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? "TODO"),
          priority: String(formData.get("priority") ?? "MEDIUM"),
          assigneeId: String(formData.get("assigneeId") ?? "").trim() || undefined,
          dueDate: dueDateValue
            ? dateInputToIso(dueDateValue)
            : duePreset
              ? duePresetToIso(duePreset)
              : undefined,
          labels: String(formData.get("labels") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          dependencyIds: formData
            .getAll("dependencyIds")
            .map((value) => String(value).trim())
            .filter(Boolean)
        })
      });

      setTaskMessage("Task created.");
      await loadProjects();
    } catch (requestError) {
      setTaskMessage(requestError instanceof Error ? requestError.message : "Unable to create task.");
    }
  }

  async function handleUpdateProject(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setProjectMessage("Choose a project first.");
      return;
    }

    setProjectMessage("Saving project...");

    try {
      await authorizedRequest(`/api/v1/projects/${activeProject.id}`, token, {
        method: "PATCH",
        body: JSON.stringify({
          name: String(formData.get("name") ?? "").trim(),
          slug: String(formData.get("slug") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || null,
          status: String(formData.get("status") ?? activeProject.status)
        })
      });

      setProjectMessage("Project updated.");
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to update project.");
    }
  }

  async function handleQuickUpdate(task: ProjectTask, nextStatus: ProjectTask["status"]) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setUpdateMessage(`Updating ${task.title}...`);

    try {
      await authorizedRequest(`/api/v1/projects/tasks/${task.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          status: nextStatus,
          priority: task.priority,
          assigneeId: task.assigneeId,
          dueDate: task.dueDate,
          labels: task.labels,
          dependencyIds: task.dependencyIds
        })
      });

      setUpdateMessage(`Moved ${task.title} to ${nextStatus}.`);
      await loadProjects();
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update task.");
    }
  }

  async function handleUpdateTask(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeTask) {
      setUpdateMessage("Choose a task first.");
      return;
    }

    setUpdateMessage(`Saving ${activeTask.title}...`);

    const dueDateValue = String(formData.get("dueDate") ?? "").trim();

    try {
      await authorizedRequest(`/api/v1/projects/tasks/${activeTask.id}`, token, {
        method: "PUT",
        body: JSON.stringify({
          title: String(formData.get("title") ?? "").trim(),
          description: String(formData.get("description") ?? "").trim() || undefined,
          status: String(formData.get("status") ?? activeTask.status),
          priority: String(formData.get("priority") ?? activeTask.priority),
          assigneeId: String(formData.get("assigneeId") ?? "").trim() || null,
          dueDate: dueDateValue ? dateInputToIso(dueDateValue) : null,
          labels: String(formData.get("labels") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
          dependencyIds: formData
            .getAll("dependencyIds")
            .map((value) => String(value).trim())
            .filter(Boolean),
          overrideDependencies: String(formData.get("overrideDependencies") ?? "") === "on"
        })
      });

      setUpdateMessage(`Saved ${String(formData.get("title") ?? activeTask.title).trim()}.`);
      await loadProjects();
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to update task.");
    }
  }

  async function handleDeleteTask(taskId: string, taskTitle: string) {
    const token = getAuthToken();

    if (!token) {
      return;
    }

    setUpdateMessage(`Deleting ${taskTitle}...`);

    try {
      await authorizedRequest(`/api/v1/projects/tasks/${taskId}`, token, {
        method: "DELETE"
      });

      setUpdateMessage(`${taskTitle} deleted.`);
      if (activeTaskId === taskId) {
        setActiveTaskId("");
      }
      await loadProjects();
    } catch (requestError) {
      setUpdateMessage(requestError instanceof Error ? requestError.message : "Unable to delete task.");
    }
  }

  async function handleScheduleTask(formData: FormData) {
    const token = getAuthToken();

    if (!token || !activeTask) {
      setScheduleMessage("Choose a task first.");
      return;
    }

    setScheduleMessage(`Scheduling ${activeTask.title}...`);

    try {
      const result = await authorizedRequest<ScheduledTaskEventResult>(
        `/api/v1/projects/tasks/${activeTask.id}/schedule`,
        token,
        {
          method: "POST",
          body: JSON.stringify({
            calendarName: String(formData.get("calendarName") ?? "Work").trim(),
            startAt: new Date(String(formData.get("startAt") ?? "")).toISOString(),
            endAt: new Date(String(formData.get("endAt") ?? "")).toISOString(),
            location: String(formData.get("location") ?? "").trim() || undefined,
            attendees: String(formData.get("attendees") ?? "")
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean),
            reminderMinutes: String(formData.get("reminderMinutes") ?? "")
              .split(",")
              .map((value) => Number.parseInt(value.trim(), 10))
              .filter((value) => Number.isFinite(value)),
            resourceRefs: String(formData.get("resourceRefs") ?? "")
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean),
            createMeetRoom: String(formData.get("createMeetRoom") ?? "") === "on",
            allowConflicts: String(formData.get("allowConflicts") ?? "") === "on"
          })
        }
      );

      setScheduledEvent(result.event);
      setScheduleMessage(`Scheduled ${activeTask.title} on ${result.event.calendarName}.`);
    } catch (requestError) {
      setScheduleMessage(
        requestError instanceof Error ? requestError.message : "Unable to schedule task on calendar."
      );
    }
  }

  async function handleDeleteProject() {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setProjectMessage("Choose a project first.");
      return;
    }

    if (!window.confirm("Are you sure you want to delete this project? This action cannot be undone.")) {
      return;
    }

    setProjectMessage(`Deleting ${activeProject.name}...`);

    try {
      await authorizedRequest(`/api/v1/projects/${activeProject.id}`, token, {
        method: "DELETE"
      });

      setProjectMessage(`${activeProject.name} deleted.`);
      setActiveTaskId("");
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to delete project.");
    }
  }

  async function handleDuplicateProject() {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setProjectMessage("Choose a project first.");
      return;
    }

    setProjectMessage(`Duplicating ${activeProject.name}...`);

    try {
      const created = await authorizedRequest<ProjectRecord>(`/api/v1/projects/${activeProject.id}/duplicate`, token, {
        method: "POST"
      });

      setProjectMessage(`${created.name} created.`);
      setActiveProjectId(created.id);
      setActiveTaskId("");
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to duplicate project.");
    }
  }

  async function handleArchiveProject() {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setProjectMessage("Choose a project first.");
      return;
    }

    setProjectMessage(`Archiving ${activeProject.name}...`);

    try {
      await authorizedRequest(`/api/v1/projects/${activeProject.id}/archive`, token, {
        method: "POST"
      });

      setProjectMessage(`${activeProject.name} archived.`);
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to archive project.");
    }
  }

  async function handleRestoreProject() {
    const token = getAuthToken();

    if (!token || !activeProject) {
      setProjectMessage("Choose a project first.");
      return;
    }

    setProjectMessage(`Restoring ${activeProject.name}...`);

    try {
      await authorizedRequest(`/api/v1/projects/${activeProject.id}/restore`, token, {
        method: "POST"
      });

      setProjectMessage(`${activeProject.name} restored.`);
      await loadProjects();
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to restore project.");
    }
  }

  async function handleExportProjects(format: "json" | "csv") {
    const token = getAuthToken();
    if (!token) {
      setProjectMessage("Sign in again to export projects.");
      return;
    }

    setProjectMessage(`Exporting projects ${format.toUpperCase()}...`);

    try {
      const response = await authorizedRequest<ProjectsExportResponse>(
        `/api/v1/projects/export?format=${format}`,
        token
      );
      const content = format === "json" ? JSON.stringify(response.data, null, 2) : String(response.data ?? "");
      downloadFile(
        `projects-export-${new Date(response.generatedAt).toISOString().slice(0, 10)}.${format}`,
        content,
        format === "json" ? "application/json;charset=utf-8" : "text/csv;charset=utf-8"
      );
      setProjectMessage(`Projects ${format.toUpperCase()} exported.`);
    } catch (requestError) {
      setProjectMessage(requestError instanceof Error ? requestError.message : "Unable to export projects.");
    }
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">StepUp Projects</div>
          <h1>Tenant-scoped project tracking with task flow, labels, and due-date awareness.</h1>
          <p>
            This slice now does more than hold rows. You can filter by project and task state, surface overdue work,
            and move tasks through status lanes without losing assignee, label, or due-date context.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/documents">
              Open StepUp Documents
            </Link>
            <button className="button button-secondary" type="button" onClick={() => void handleExportProjects("json")}>
              Export JSON
            </button>
            <button className="button button-secondary" type="button" onClick={() => void handleExportProjects("csv")}>
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Launch</div>
          <h2>Create project</h2>
          <form className="auth-form workspace-form" action={(formData) => void handleCreateProject(formData)}>
            <label className="field">
              <span>Name</span>
              <input name="name" placeholder="Q2 Client Rollout" required />
            </label>
            <label className="field">
              <span>Slug</span>
              <input name="slug" placeholder="q2-client-rollout" required />
            </label>
            <label className="field">
              <span>Description</span>
              <textarea name="description" rows={3} placeholder="Cross-functional launch plan and delivery tracker." />
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue="PLANNING">
                <option value="PLANNING">Planning</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>
            {projectMessage ? <p className="muted">{projectMessage}</p> : null}
            <button className="button button-secondary" type="submit">
              Create project
            </button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Workspace pipeline</h2>
          <div className="workspace-metrics">
            <div><strong>Projects</strong><p>{summary?.totalProjects ?? 0}</p></div>
            <div><strong>Active</strong><p>{summary?.activeProjects ?? 0}</p></div>
            <div><strong>Tasks</strong><p>{summary?.totalTasks ?? 0}</p></div>
            <div><strong>Overdue</strong><p>{summary?.overdueTasks ?? 0}</p></div>
            <div><strong>Unassigned</strong><p>{summary?.unassignedOpenTasks ?? 0}</p></div>
            <div><strong>Over capacity</strong><p>{summary?.overCapacityAssignees ?? 0}</p></div>
            <div><strong>Critical ops</strong><p>{opsQueue?.counts.critical ?? 0}</p></div>
            <div><strong>High ops</strong><p>{opsQueue?.counts.high ?? 0}</p></div>
          </div>
          <p className="muted">
            {summary?.dueSoonTasks ?? 0} tasks due soon and {summary?.blockedTasks ?? 0} blocked across the workspace.
          </p>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Resource plan</div>
          <h2>Capacity and rebalance</h2>
          {resourcePlan ? (
            <>
              <div className="workspace-metrics">
                <div><strong>Assignees</strong><p>{resourcePlan.totals.assignees}</p></div>
                <div><strong>Unassigned</strong><p>{resourcePlan.totals.unassignedOpenTasks}</p></div>
                <div><strong>Overloaded</strong><p>{resourcePlan.totals.overCapacityAssignees}</p></div>
                <div><strong>Urgent</strong><p>{resourcePlan.totals.urgentOpenTasks}</p></div>
                <div><strong>Overdue</strong><p>{resourcePlan.totals.overdueOpenTasks}</p></div>
              </div>
              <div className="workspace-list">
                {resourcePlan.assignees.slice(0, 5).map((item) => (
                  <div className="workspace-list-item" key={item.assigneeId ?? "unassigned"}>
                    <div>
                      <strong>{item.name}</strong>
                      <p>{item.openTasks} open | {item.activeProjects} projects</p>
                      <p>{item.recommendedAction}</p>
                    </div>
                    <span>{item.loadState}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">No resource plan available yet.</p>
          )}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Portfolio</div>
          <h2>Projects</h2>
          <form
            className="auth-form workspace-form"
            action={(formData) => {
              const nextFilters = {
                search: String(formData.get("search") ?? "").trim(),
                status: String(formData.get("status") ?? ""),
                assigneeId: String(formData.get("assigneeId") ?? ""),
                taskStatus: String(formData.get("taskStatus") ?? ""),
                label: String(formData.get("label") ?? "").trim(),
                due: String(formData.get("due") ?? "")
              };

              setFilters(nextFilters);
              void loadProjects(nextFilters);
            }}
          >
            <label className="field">
              <span>Search</span>
              <input name="search" defaultValue={filters.search} placeholder="Search projects or tasks" />
            </label>
            <label className="field">
              <span>Project status</span>
              <select name="status" defaultValue={filters.status}>
                {statusOptions.map((option) => (
                  <option key={option.value || "all"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Task status</span>
              <select name="taskStatus" defaultValue={filters.taskStatus}>
                {taskStatusOptions.map((option) => (
                  <option key={option.value || "any"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Assignee</span>
              <select name="assigneeId" defaultValue={filters.assigneeId}>
                <option value="">Any assignee</option>
                {directory.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.fullName} ({member.role})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Label</span>
              <input name="label" defaultValue={filters.label} placeholder="launch, blocker, client" />
            </label>
            <label className="field">
              <span>Due</span>
              <select name="due" defaultValue={filters.due}>
                {dueOptions.map((option) => (
                  <option key={option.value || "any"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="button button-secondary" type="submit">
              Apply filters
            </button>
          </form>
          <div className="workspace-list">
            {projects.length ? (
              projects.map((project) => (
                <button
                  key={project.id}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeProject?.id === project.id ? " is-active" : ""}`}
                  onClick={() => setActiveProjectId(project.id)}
                >
                  <div>
                    <strong>{project.name}</strong>
                    <p>
                      {project.visibleTaskCount} visible of {project.taskCounts.total} tasks |{" "}
                      {project.taskCounts.overdue} overdue | {project.taskCounts.dueSoon} due soon
                    </p>
                    <p>{project.labels.slice(0, 4).join(", ") || "No labels yet"}</p>
                  </div>
                  <span>{project.status}</span>
                </button>
              ))
            ) : (
              <p className="muted">{loading ? "Loading projects..." : "No projects match the current filters."}</p>
            )}
          </div>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Execution</div>
          <h2>{activeProject?.name ?? "Choose a project"}</h2>
          <p className="muted">
            {activeProject?.description ?? "Select a project to create and update tasks."}
          </p>
          {activeProject ? (
            <>
              <div className="workspace-metrics">
                <div>
                  <strong>Total</strong>
                  <p>{activeProject.taskCounts.total}</p>
                </div>
                <div>
                  <strong>Todo</strong>
                  <p>{activeProject.taskCounts.todo}</p>
                </div>
                <div>
                  <strong>In progress</strong>
                  <p>{activeProject.taskCounts.inProgress}</p>
                </div>
                <div>
                  <strong>Due soon</strong>
                  <p>{activeProject.taskCounts.dueSoon}</p>
                </div>
              </div>
              <div className="hero-actions" style={{ marginBottom: "1rem" }}>
                <button className="button button-secondary" type="button" onClick={() => setViewMode("list")}>
                  List view
                </button>
                <button className="button button-secondary" type="button" onClick={() => setViewMode("board")}>
                  Board view
                </button>
                <button className="button button-secondary" type="button" onClick={() => setViewMode("timeline")}>
                  Timeline view
                </button>
              </div>

              <form className="auth-form workspace-form" action={(formData) => void handleUpdateProject(formData)}>
                <label className="field">
                  <span>Project name</span>
                  <input name="name" defaultValue={activeProject.name} required />
                </label>
                <label className="field">
                  <span>Slug</span>
                  <input name="slug" defaultValue={activeProject.slug} required />
                </label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue={activeProject.status}>
                    {statusOptions.filter((option) => option.value).map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Description</span>
                  <textarea name="description" rows={3} defaultValue={activeProject.description ?? ""} />
                </label>
                {projectMessage ? <p className="muted">{projectMessage}</p> : null}
                <button className="button button-secondary" type="submit">
                  Save project
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDeleteProject()}>
                  Delete project
                </button>
                <button className="button button-secondary" type="button" onClick={() => void handleDuplicateProject()}>
                  Duplicate project
                </button>
                {activeProject.status === "ARCHIVED" ? (
                  <button className="button button-secondary" type="button" onClick={() => void handleRestoreProject()}>
                    Restore project
                  </button>
                ) : (
                  <button className="button button-secondary" type="button" onClick={() => void handleArchiveProject()}>
                    Archive project
                  </button>
                )}
              </form>

              <form className="auth-form workspace-form" action={(formData) => void handleCreateTask(formData)}>
                <label className="field">
                  <span>Task title</span>
                  <input name="title" placeholder="Finalize onboarding checklist" required />
                </label>
                <label className="field">
                  <span>Description</span>
                  <textarea name="description" rows={3} placeholder="Describe the next shippable task." />
                </label>
                <label className="field">
                  <span>Status</span>
                  <select name="status" defaultValue="TODO">
                    <option value="TODO">Todo</option>
                    <option value="IN_PROGRESS">In progress</option>
                    <option value="IN_REVIEW">In review</option>
                    <option value="DONE">Done</option>
                    <option value="BLOCKED">Blocked</option>
                  </select>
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
                  <span>Assignee</span>
                  <select name="assigneeId" defaultValue="">
                    <option value="">Unassigned</option>
                    {directory.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName} ({member.role})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Due preset</span>
                  <select name="duePreset" defaultValue="">
                    <option value="">None</option>
                    <option value="today">Today</option>
                    <option value="tomorrow">Tomorrow</option>
                    <option value="thisWeek">This week</option>
                  </select>
                </label>
                <label className="field">
                  <span>Due date</span>
                  <input name="dueDate" type="date" />
                </label>
                <label className="field">
                  <span>Labels</span>
                  <input name="labels" placeholder="launch, client, blocker" />
                </label>
                {activeProject.tasks.length ? (
                  <label className="field">
                    <span>Depends on</span>
                    <div className="workspace-list">
                      {activeProject.tasks.map((task) => (
                        <label className="workspace-list-item" key={`create-dependency-${task.id}`}>
                          <div>
                            <strong>{task.title}</strong>
                            <p>{task.status} | {task.assignee?.fullName ?? "Unassigned"}</p>
                          </div>
                          <input name="dependencyIds" type="checkbox" value={task.id} />
                        </label>
                      ))}
                    </div>
                  </label>
                ) : null}
                {taskMessage ? <p className="muted">{taskMessage}</p> : null}
                <button className="button button-primary" type="submit">
                  Create task
                </button>
              </form>

              {viewMode === "list" ? (
                <div className="workspace-list">
                  {activeProject.tasks.length ? (
                    activeProject.tasks.map((task) => (
                      <div
                        className={`workspace-list-item workspace-list-button${activeTask?.id === task.id ? " is-active" : ""}`}
                        key={task.id}
                        onClick={() => setActiveTaskId(task.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setActiveTaskId(task.id);
                          }
                        }}
                        role="button"
                        tabIndex={0}
                      >
                        <div>
                          <strong>{task.title}</strong>
                          <p>{task.description ?? "No description yet."}</p>
                          <p>
                            {task.priority} | {task.assignee?.fullName ?? "Unassigned"} |{" "}
                            {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "No due date"}
                          </p>
                          <p>
                            {task.dueState === "overdue"
                              ? "Overdue"
                              : task.dueState === "today"
                                ? "Due today"
                                : task.dueState === "thisWeek"
                                  ? "Due this week"
                                  : task.dueState === "done"
                                    ? "Done"
                                    : "No urgent due state"}
                          </p>
                          {task.blockedBy.length ? (
                            <p>Blocked by: {task.blockedBy.map((dependency) => dependency.title).join(", ")}</p>
                          ) : (
                            <p>{task.readyToStart ? "Ready to start" : "No dependency state yet"}</p>
                          )}
                          {task.labels.length ? <p>Labels: {task.labels.join(", ")}</p> : null}
                        </div>
                        <div className="hero-actions">
                          <span>{task.status}</span>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleQuickUpdate(task, "IN_PROGRESS")}
                          >
                            Start
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleQuickUpdate(task, "IN_REVIEW")}
                          >
                            Review
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleQuickUpdate(task, "DONE")}
                          >
                            Done
                          </button>
                          <button
                            className="button button-secondary"
                            type="button"
                            onClick={() => void handleQuickUpdate(task, "BLOCKED")}
                          >
                            Block
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No tasks yet for this project.</p>
                  )}
                </div>
              ) : null}

              {viewMode === "board" ? (
                <div className="project-board">
                  {boardColumns.map((column) => {
                    const tasks = activeProject.tasks.filter((task) => task.status === column.key);
                    return (
                      <div className="project-board-column" key={column.key}>
                        <div className="project-board-header">
                          <strong>{column.label}</strong>
                          <span>{tasks.length}</span>
                        </div>
                        <div className="project-board-cards">
                          {tasks.length ? tasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              className={`project-board-card${activeTask?.id === task.id ? " is-active" : ""}`}
                              onClick={() => setActiveTaskId(task.id)}
                            >
                              <strong>{task.title}</strong>
                              <p>{task.assignee?.fullName ?? "Unassigned"}</p>
                              <p>{task.dueDate ? formatTimelineLabel(task.dueDate) : "No due date"}</p>
                              <p>{task.priority}</p>
                            </button>
                          )) : <p className="muted">No tasks</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {viewMode === "timeline" ? (
                <div className="project-timeline">
                  <div className="workspace-list">
                    {timelineTasks.length ? timelineTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeTask?.id === task.id ? " is-active" : ""}`}
                        onClick={() => setActiveTaskId(task.id)}
                      >
                        <div>
                          <strong>{task.title}</strong>
                          <p>{task.assignee?.fullName ?? "Unassigned"} | {task.status}</p>
                          <p>{task.description ?? "No description yet."}</p>
                        </div>
                        <span>{formatTimelineLabel(task.dueDate)}</span>
                      </button>
                    )) : <p className="muted">No tasks to show on the timeline.</p>}
                  </div>
                  <div className="workspace-list" style={{ marginTop: "1rem" }}>
                    {workload.map((item) => (
                      <div className="workspace-list-item" key={item.name}>
                        <div>
                          <strong>{item.name}</strong>
                          <p>Active workload</p>
                        </div>
                        <span>{item.active} active / {item.total} total</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {activeTask ? (
                <div className="panel" style={{ marginTop: "1rem" }}>
                  <div className="eyebrow">Task detail</div>
                  <h3>Edit {activeTask.title}</h3>
                  <form key={activeTask.id} className="auth-form workspace-form" action={(formData) => void handleUpdateTask(formData)}>
                    <label className="field">
                      <span>Title</span>
                      <input name="title" defaultValue={activeTask.title} required />
                    </label>
                    <label className="field">
                      <span>Description</span>
                      <textarea name="description" rows={3} defaultValue={activeTask.description ?? ""} />
                    </label>
                    <label className="field">
                      <span>Status</span>
                      <select name="status" defaultValue={activeTask.status}>
                        {taskStatusOptions.filter((option) => option.value).map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Priority</span>
                      <select name="priority" defaultValue={activeTask.priority}>
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Assignee</span>
                      <select name="assigneeId" defaultValue={activeTask.assigneeId ?? ""}>
                        <option value="">Unassigned</option>
                        {directory.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.fullName} ({member.role})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span>Due date</span>
                      <input
                        name="dueDate"
                        type="date"
                        defaultValue={activeTask.dueDate ? activeTask.dueDate.slice(0, 10) : ""}
                      />
                    </label>
                    <label className="field">
                      <span>Labels</span>
                      <input name="labels" defaultValue={activeTask.labels.join(", ")} />
                    </label>
                    {activeProject.tasks.filter((task) => task.id !== activeTask.id).length ? (
                      <label className="field">
                        <span>Depends on</span>
                        <div className="workspace-list">
                          {activeProject.tasks
                            .filter((task) => task.id !== activeTask.id)
                            .map((task) => (
                              <label className="workspace-list-item" key={`edit-dependency-${task.id}`}>
                                <div>
                                  <strong>{task.title}</strong>
                                  <p>{task.status} | {task.assignee?.fullName ?? "Unassigned"}</p>
                                </div>
                                <input
                                  name="dependencyIds"
                                  type="checkbox"
                                  value={task.id}
                                  defaultChecked={activeTask.dependencyIds.includes(task.id)}
                                />
                              </label>
                            ))}
                        </div>
                      </label>
                    ) : null}
                    {activeTask.blockedBy.length ? (
                      <div className="workspace-list">
                        {activeTask.blockedBy.map((dependency) => (
                          <div className="workspace-list-item" key={dependency.id}>
                            <div>
                              <strong>{dependency.title}</strong>
                              <p>Required before this task can advance</p>
                            </div>
                            <span>{dependency.status}</span>
                          </div>
                        ))}
                      </div>
                    ) : null}
                    <label className="checkbox-row">
                      <input name="overrideDependencies" type="checkbox" />
                      <span>Override unfinished dependencies</span>
                    </label>
                    <div className="hero-actions">
                      <button className="button button-primary" type="submit">
                        Save task
                      </button>
                      <button
                        className="button button-secondary"
                        type="button"
                        onClick={() => void handleDeleteTask(activeTask.id, activeTask.title)}
                      >
                        Delete task
                      </button>
                    </div>
                  </form>
                  <form
                    key={`${activeTask.id}-schedule`}
                    className="auth-form workspace-form"
                    style={{ marginTop: "1rem" }}
                    action={(formData) => void handleScheduleTask(formData)}
                  >
                    <label className="field">
                      <span>Schedule on calendar</span>
                      <input name="calendarName" defaultValue="Work" />
                    </label>
                    <label className="field">
                      <span>Start</span>
                      <input
                        name="startAt"
                        type="datetime-local"
                        defaultValue={toDateTimeLocalInput(activeTask.dueDate ? new Date(new Date(activeTask.dueDate).getTime() - 60 * 60 * 1000) : new Date())}
                        required
                      />
                    </label>
                    <label className="field">
                      <span>End</span>
                      <input
                        name="endAt"
                        type="datetime-local"
                        defaultValue={toDateTimeLocalInput(activeTask.dueDate ?? new Date(Date.now() + 60 * 60 * 1000))}
                        required
                      />
                    </label>
                    <label className="field">
                      <span>Location</span>
                      <input name="location" placeholder="Room, office, or call context" />
                    </label>
                    <label className="field">
                      <span>Attendees</span>
                      <input
                        name="attendees"
                        placeholder="a@company.com, b@company.com"
                        defaultValue={activeTask.assignee?.email ?? ""}
                      />
                    </label>
                    <label className="field">
                      <span>Reminder minutes</span>
                      <input name="reminderMinutes" defaultValue="60, 15" />
                    </label>
                    <label className="field">
                      <span>Resources</span>
                      <input name="resourceRefs" placeholder="board-room-a, projector-1" />
                    </label>
                    <label className="checkbox-row">
                      <input name="createMeetRoom" type="checkbox" />
                      <span>Create Meet room</span>
                    </label>
                    <label className="checkbox-row">
                      <input name="allowConflicts" type="checkbox" />
                      <span>Allow conflicts if needed</span>
                    </label>
                    {scheduleMessage ? <p className="muted">{scheduleMessage}</p> : null}
                    {scheduledEvent ? (
                      <div className="workspace-list-item">
                        <div>
                          <strong>{scheduledEvent.title}</strong>
                          <p>{scheduledEvent.calendarName} | {scheduledEvent.status}</p>
                          <p>{new Date(scheduledEvent.startAt).toLocaleString()} to {new Date(scheduledEvent.endAt).toLocaleString()}</p>
                        </div>
                        <div className="hero-actions">
                          <Link className="button button-secondary" href="/workspace/calendar">
                            Open Calendar
                          </Link>
                        </div>
                      </div>
                    ) : null}
                    <div className="hero-actions">
                      <button className="button button-secondary" type="submit">
                        Schedule task
                      </button>
                    </div>
                  </form>
                </div>
              ) : null}

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Attachments</div>
                <h3>Project files</h3>
                <form className="auth-form workspace-form" action={(formData) => void handleCreateAttachment(formData)}>
                  <label className="field">
                    <span>Attach to</span>
                    <select name="taskId" defaultValue="">
                      <option value="">Project</option>
                      {activeProject.tasks.map((task) => (
                        <option key={`attachment-task-${task.id}`} value={task.id}>
                          Task: {task.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span>File</span>
                    <input name="attachment" type="file" required />
                  </label>
                  {attachmentMessage ? <p className="muted">{attachmentMessage}</p> : null}
                  <div className="hero-actions">
                    <button className="button button-secondary" type="submit">
                      Upload attachment
                    </button>
                  </div>
                </form>
                <div className="workspace-list" style={{ marginTop: "1rem" }}>
                  {attachments.length ? attachments.map((item) => (
                    <div className="workspace-list-item" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <p>{item.scope.type === "task" ? `Task: ${item.scope.taskTitle}` : "Project-level attachment"}</p>
                        <p>{item.contentType} | {(item.sizeBytes / 1024).toFixed(1)} KB</p>
                      </div>
                      <div className="hero-actions">
                        <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                        {item.publicUrl ? (
                          <a className="button button-secondary" href={item.publicUrl} target="_blank" rel="noreferrer">
                            Open
                          </a>
                        ) : null}
                      </div>
                    </div>
                  )) : <p className="muted">No project attachments yet.</p>}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Planning automation</div>
                <h3>Suggested planning actions</h3>
                {planningAutomation ? (
                  <>
                    <div className="workspace-metrics">
                      <div><strong>Total</strong><p>{planningAutomation.automation.totalSuggestions}</p></div>
                      <div><strong>Critical</strong><p>{planningAutomation.automation.critical}</p></div>
                      <div><strong>High</strong><p>{planningAutomation.automation.high}</p></div>
                      <div><strong>Medium</strong><p>{planningAutomation.automation.medium}</p></div>
                    </div>
                    <div className="workspace-list">
                      {planningAutomation.automation.suggestions.length ? planningAutomation.automation.suggestions.map((item) => (
                        <div className="workspace-list-item" key={`${item.type}-${item.title}`}>
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.detail}</p>
                            <p>{item.recommendedAction}</p>
                          </div>
                          <span>{item.priority}</span>
                        </div>
                      )) : <p className="muted">No planning automation suggestions right now.</p>}
                    </div>
                  </>
                ) : (
                  <p className="muted">No planning automation loaded yet.</p>
                )}
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Readiness</div>
                <h3>{readiness?.isReady ? "Project ready" : "Project needs attention"}</h3>
                <p>
                  Recommended action: <strong>{readiness?.recommendedAction ?? "monitor"}</strong>
                </p>
                <div className="workspace-metrics">
                  <div><strong>Open</strong><p>{readiness?.project.openTaskCount ?? 0}</p></div>
                  <div><strong>Overdue</strong><p>{readiness?.project.overdueTaskCount ?? 0}</p></div>
                  <div><strong>Blocked</strong><p>{readiness?.project.blockedTaskCount ?? 0}</p></div>
                  <div><strong>Dep blocked</strong><p>{readiness?.project.dependencyBlockedTaskCount ?? 0}</p></div>
                  <div><strong>Unassigned</strong><p>{readiness?.project.unassignedOpenTaskCount ?? 0}</p></div>
                  <div><strong>Urgent</strong><p>{readiness?.project.urgentOpenTaskCount ?? 0}</p></div>
                </div>
                {readiness?.blockers.length ? (
                  <div className="workspace-list">
                    {readiness.blockers.map((item) => (
                      <div className="workspace-list-item" key={`block-${item}`}>
                        <div>
                          <strong>Blocker</strong>
                          <p>{item}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
                {readiness?.warnings.length ? (
                  <div className="workspace-list" style={{ marginTop: "1rem" }}>
                    {readiness.warnings.map((item) => (
                      <div className="workspace-list-item" key={`warn-${item}`}>
                        <div>
                          <strong>Warning</strong>
                          <p>{item}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Project report</div>
                <h3>Lifecycle and workload</h3>
                {report ? (
                  <>
                    <div className="workspace-metrics">
                      <div>
                        <strong>Open</strong>
                        <p>{report.totals.openTasks}</p>
                      </div>
                      <div>
                        <strong>Done</strong>
                        <p>{report.totals.doneTasks}</p>
                      </div>
                      <div>
                        <strong>Blocked</strong>
                        <p>{report.totals.blockedTasks}</p>
                      </div>
                      <div>
                        <strong>Dependency blocked</strong>
                        <p>{report.totals.dependencyBlockedTasks}</p>
                      </div>
                      <div>
                        <strong>Overdue</strong>
                        <p>{report.totals.overdueTasks}</p>
                      </div>
                    </div>
                    <div className="workspace-list">
                      {report.byAssignee.length ? (
                        report.byAssignee.map((item) => (
                          <div className="workspace-list-item" key={item.id ?? "unassigned"}>
                            <div>
                              <strong>{item.name}</strong>
                              <p>{item.total} tasks total</p>
                            </div>
                            <span>{item.open} open</span>
                          </div>
                        ))
                      ) : (
                        <p className="muted">No assignee activity yet.</p>
                      )}
                    </div>
                    <div className="workspace-list" style={{ marginTop: "1rem" }}>
                      {report.labelUsage.length ? (
                        report.labelUsage.map((item) => (
                          <div className="workspace-list-item" key={item.label}>
                            <div>
                              <strong>{item.label}</strong>
                              <p>Label usage</p>
                            </div>
                            <span>{item.count}</span>
                          </div>
                        ))
                      ) : (
                        <p className="muted">No labels tracked yet.</p>
                      )}
                    </div>
                    <div className="workspace-list" style={{ marginTop: "1rem" }}>
                      {report.blockedQueue.length ? (
                        report.blockedQueue.map((item) => (
                          <div className="workspace-list-item" key={item.id}>
                            <div>
                              <strong>{item.title}</strong>
                              <p>Waiting on {item.blockedBy.map((dependency) => dependency.title).join(", ")}</p>
                            </div>
                            <span>{item.blockedBy.length} deps</span>
                          </div>
                        ))
                      ) : (
                        <p className="muted">No dependency-blocked tasks right now.</p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="muted">No project report loaded yet.</p>
                )}
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Time tracking</div>
                <h3>Project effort</h3>
                {timeSummary ? (
                  <>
                    <div className="workspace-metrics">
                      <div><strong>Total hours</strong><p>{timeSummary.totals.totalHours}</p></div>
                      <div><strong>Billable</strong><p>{timeSummary.totals.billableHours}</p></div>
                      <div><strong>Approved</strong><p>{timeSummary.totals.approvedHours}</p></div>
                      <div><strong>Submitted</strong><p>{timeSummary.totals.submittedHours}</p></div>
                      <div><strong>Entries</strong><p>{timeSummary.totals.entries}</p></div>
                    </div>
                    <div className="workspace-list">
                      {timeSummary.byUser.length ? timeSummary.byUser.slice(0, 5).map((item) => (
                        <div className="workspace-list-item" key={item.userId}>
                          <div>
                            <strong>{item.fullName}</strong>
                            <p>{item.entries} entries | {item.billableHours}h billable</p>
                          </div>
                          <span>{item.totalHours}h</span>
                        </div>
                      )) : <p className="muted">No time logged on this project yet.</p>}
                    </div>
                    <div className="workspace-list" style={{ marginTop: "1rem" }}>
                      {timeSummary.byWeek.slice(0, 4).map((item) => (
                        <div className="workspace-list-item" key={item.weekStart}>
                          <div>
                            <strong>Week of {new Date(item.weekStart).toLocaleDateString()}</strong>
                            <p>{item.entries} entries logged</p>
                          </div>
                          <span>{item.totalHours}h</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="muted">No time summary loaded yet.</p>
                )}
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Ops queue</div>
                <h3>Projects needing attention</h3>
                <div className="workspace-list">
                  {opsQueue?.items.length ? (
                    opsQueue.items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeProject?.id === item.id ? " is-active" : ""}`}
                        onClick={() => {
                          setActiveProjectId(item.id);
                          setActiveTaskId("");
                        }}
                      >
                        <div>
                          <strong>{item.name}</strong>
                          <p>{item.reasons.join(" | ")}</p>
                          <p>{item.blockerCount} blockers | {item.warningCount} warnings | {item.recommendedAction}</p>
                        </div>
                        <span>{item.priority}</span>
                      </button>
                    ))
                  ) : (
                    <p className="muted">No project ops items right now.</p>
                  )}
                </div>
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Rebalance queue</div>
                <h3>Cross-project staffing pressure</h3>
                {resourcePlan?.rebalanceQueue.length ? (
                  <div className="workspace-list">
                    {resourcePlan.rebalanceQueue.map((item) => (
                      <button
                        key={item.projectId}
                        type="button"
                        className={`workspace-list-item workspace-list-button${activeProject?.id === item.projectId ? " is-active" : ""}`}
                        onClick={() => {
                          setActiveProjectId(item.projectId);
                          setActiveTaskId("");
                        }}
                      >
                        <div>
                          <strong>{item.projectName}</strong>
                          <p>{item.openTasks} open | {item.unassignedOpenTasks} unassigned | {item.overdueOpenTasks} overdue</p>
                          <p>{item.recommendedAction}</p>
                        </div>
                        <span>{item.urgentOpenTasks} urgent</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="muted">No rebalance pressure across the current portfolio.</p>
                )}
              </div>

              <div className="panel" style={{ marginTop: "1rem" }}>
                <div className="eyebrow">Activity</div>
                <h3>Recent changes</h3>
                <div className="workspace-list">
                  {activity.length ? (
                    activity.map((item) => (
                      <div className="workspace-list-item" key={item.id}>
                        <div>
                          <strong>{item.action}</strong>
                          <p>{item.actor?.fullName ?? "System"} | {item.entityType}</p>
                          <p>{item.payload ?? "No payload recorded."}</p>
                        </div>
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                      </div>
                    ))
                  ) : (
                    <p className="muted">No activity yet.</p>
                  )}
                </div>
              </div>
            </>
          ) : null}
          {updateMessage ? <p className="muted">{updateMessage}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </article>
      </section>
    </SiteFrame>
  );
}
