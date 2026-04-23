import { prisma } from "../../lib/prisma";
import { calendarService } from "../calendar/calendar.service";
import { filesService } from "../files/files.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateProjectAttachmentInput,
  ListProjectsQueryInput,
  CreateProjectInput,
  CreateTaskInput,
  ExportProjectsQueryInput,
  ScheduleProjectTaskInput,
  UpdateProjectInput,
  UpdateTaskInput
} from "./projects.schema";

const db = prisma as any;
const DEPENDENCY_PREFIX = "dep:";

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function normalizeLabels(value: unknown): string[] {
  return Array.from(new Set(asStringArray(value).map((item) => item.trim()).filter(Boolean)));
}

function extractDependencyIds(value: unknown): string[] {
  return normalizeLabels(value)
    .filter((item) => item.startsWith(DEPENDENCY_PREFIX))
    .map((item) => item.slice(DEPENDENCY_PREFIX.length))
    .filter(Boolean);
}

function stripDependencyLabels(value: unknown): string[] {
  return normalizeLabels(value).filter((item) => !item.startsWith(DEPENDENCY_PREFIX));
}

function mergeTaskLabels(labels: string[], dependencyIds: string[]) {
  const dependencyLabels = dependencyIds.map((id) => `${DEPENDENCY_PREFIX}${id}`);
  return Array.from(new Set([...labels, ...dependencyLabels]));
}

function toDate(value: unknown): Date | null {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function endOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
}

function getTaskDueState(task: any, now = new Date()) {
  const dueDate = toDate(task.dueDate);

  if (!dueDate) {
    return "undated";
  }

  if (task.status === "DONE") {
    return "done";
  }

  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekEnd = new Date(todayStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  if (dueDate < todayStart) {
    return "overdue";
  }

  if (dueDate >= todayStart && dueDate < todayEnd) {
    return "today";
  }

  if (dueDate < weekEnd) {
    return "thisWeek";
  }

  return "upcoming";
}

function getTaskSearchText(task: any) {
  const labelText = stripDependencyLabels(task.labels).join(" ");
  return [task.title, task.description ?? "", labelText].join(" ").toLowerCase();
}

function normalizeSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function buildUniqueSlug(tenantId: string, baseSlug: string) {
  const normalized = normalizeSlug(baseSlug) || "project-copy";
  let candidate = normalized;
  let suffix = 2;

  while (
    await prisma.project.findFirst({
      where: {
        tenantId,
        slug: candidate
      },
      select: {
        id: true
      }
    })
  ) {
    candidate = `${normalized}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function bumpCounter(map: Map<string, number>, key: string, increment = 1) {
  map.set(key, (map.get(key) ?? 0) + increment);
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function taskMatchesQuery(task: any, query: ListProjectsQueryInput, now = new Date()) {
  if (query.assigneeId && task.assigneeId !== query.assigneeId) {
    return false;
  }

  if (query.taskStatus && task.status !== query.taskStatus) {
    return false;
  }

  if (query.label && !stripDependencyLabels(task.labels).some((label) => label.toLowerCase() === query.label?.toLowerCase())) {
    return false;
  }

  if (query.due) {
    const dueState = getTaskDueState(task, now);

    if (query.due === "undated") {
      if (dueState !== "undated") {
        return false;
      }
    } else if (query.due === "overdue") {
      if (dueState !== "overdue") {
        return false;
      }
    } else if (query.due === "today") {
      if (dueState !== "today") {
        return false;
      }
    } else if (query.due === "thisWeek") {
      if (dueState !== "today" && dueState !== "thisWeek") {
        return false;
      }
    }
  }

  if (query.search) {
    const search = query.search.toLowerCase();
    if (!getTaskSearchText(task).includes(search)) {
      return false;
    }
  }

  return true;
}

function getTaskDependencyState(task: any, tasksById: Map<string, any>) {
  const dependencyIds = extractDependencyIds(task.labels);
  const dependencies = dependencyIds
    .map((dependencyId) => tasksById.get(dependencyId))
    .filter(Boolean);
  const blockedBy = dependencies
    .filter((dependency: any) => dependency.status !== "DONE")
    .map((dependency: any) => ({
      id: dependency.id,
      title: dependency.title,
      status: dependency.status
    }));

  return {
    dependencyIds,
    blockedBy,
    readyToStart: blockedBy.length === 0
  };
}

function computeTaskCounts(tasks: any[], now = new Date()) {
  const counts = {
    total: tasks.length,
    todo: 0,
    inProgress: 0,
    inReview: 0,
    done: 0,
    blocked: 0,
    overdue: 0,
    dueSoon: 0,
    undated: 0
  };

  for (const task of tasks) {
    if (task.status === "TODO") {
      counts.todo += 1;
    } else if (task.status === "IN_PROGRESS") {
      counts.inProgress += 1;
    } else if (task.status === "IN_REVIEW") {
      counts.inReview += 1;
    } else if (task.status === "DONE") {
      counts.done += 1;
    } else if (task.status === "BLOCKED") {
      counts.blocked += 1;
    }

    const dueState = getTaskDueState(task, now);

    if (dueState === "overdue") {
      counts.overdue += 1;
    } else if (dueState === "today" || dueState === "thisWeek") {
      counts.dueSoon += 1;
    } else if (dueState === "undated") {
      counts.undated += 1;
    }
  }

  return counts;
}

function getNextDueTask(tasks: any[], now = new Date()) {
  return tasks
    .filter((task) => task.status !== "DONE")
    .map((task) => ({ task, dueDate: toDate(task.dueDate) }))
    .filter((entry) => Boolean(entry.dueDate))
    .sort((left, right) => (left.dueDate!.getTime() - right.dueDate!.getTime()) || (left.task.sortOrder - right.task.sortOrder))[0] ?? null;
}

async function loadAssignableUsers(tenantId: string, tasks: any[]) {
  const assigneeIds: string[] = Array.from(
    new Set(
      tasks
        .map((task) => task.assigneeId)
        .filter((value): value is string => Boolean(value))
    )
  );

  if (!assigneeIds.length) {
    return new Map<string, { id: string; fullName: string; email: string; role: string }>();
  }

  const users = await prisma.user.findMany({
    where: {
      tenantId,
      id: { in: assigneeIds }
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true
    }
  });

  return new Map(users.map((user) => [user.id, user]));
}

function mapTask(
  task: any,
  userMap: Map<string, { id: string; fullName: string; email: string; role: string }>,
  tasksById: Map<string, any>,
  now = new Date()
) {
  const dueDate = toDate(task.dueDate);
  const dependencyState = getTaskDependencyState(task, tasksById);

  return {
    ...task,
    labels: stripDependencyLabels(task.labels),
    assignee: task.assigneeId ? userMap.get(task.assigneeId) ?? null : null,
    dueDate: dueDate ? dueDate.toISOString() : null,
    dueState: getTaskDueState(task, now),
    isOverdue: getTaskDueState(task, now) === "overdue",
    isDueSoon: getTaskDueState(task, now) === "today" || getTaskDueState(task, now) === "thisWeek",
    dependencyIds: dependencyState.dependencyIds,
    blockedBy: dependencyState.blockedBy,
    readyToStart: dependencyState.readyToStart
  };
}

function mapProject(project: any, query: ListProjectsQueryInput, now = new Date()) {
  const projectSearch = query.search
    ? [project.name, project.slug, project.description ?? ""].join(" ").toLowerCase().includes(query.search.toLowerCase())
    : true;

  const matchingTasks = project.tasks.filter((task: any) => taskMatchesQuery(task, query, now));
  const visibleTasks = query.search && projectSearch && !matchingTasks.length ? project.tasks : matchingTasks;

  if (!projectSearch && !visibleTasks.length) {
    return null;
  }

  const labels = Array.from(
    new Set<string>(project.tasks.flatMap((task: any) => stripDependencyLabels(task.labels)))
  );

  const nextDueTask = getNextDueTask(project.tasks, now);

  return {
    ...project,
    taskCounts: computeTaskCounts(project.tasks, now),
    visibleTaskCount: visibleTasks.length,
    labels,
    nextDueAt: nextDueTask?.dueDate ? toDate(nextDueTask.dueDate)?.toISOString() ?? null : null,
    tasks: visibleTasks.map((task: any) => task)
  };
}

function buildProjectReport(project: any, now = new Date()) {
  const statusCounts = new Map<string, number>();
  const priorityCounts = new Map<string, number>();
  const assigneeCounts = new Map<string, { id: string | null; name: string; total: number; open: number }>();
  const labelCounts = new Map<string, number>();

  for (const task of project.tasks) {
    bumpCounter(statusCounts, task.status);
    bumpCounter(priorityCounts, task.priority);

    const assigneeKey = task.assigneeId ?? "unassigned";
    const currentAssignee = assigneeCounts.get(assigneeKey) ?? {
      id: task.assigneeId ?? null,
      name: task.assignee?.fullName ?? "Unassigned",
      total: 0,
      open: 0
    };
    currentAssignee.total += 1;
    if (task.status !== "DONE") {
      currentAssignee.open += 1;
    }
    assigneeCounts.set(assigneeKey, currentAssignee);

    for (const label of normalizeLabels(task.labels)) {
      if (label.startsWith(DEPENDENCY_PREFIX)) {
        continue;
      }
      bumpCounter(labelCounts, label);
    }
  }

  const tasksById = new Map<string, any>(project.tasks.map((task: any) => [task.id, task] as [string, any]));
  const dependencyBlockedTasks = project.tasks
    .map((task: any) => ({ task, dependencyState: getTaskDependencyState(task, tasksById) }))
    .filter((entry: { task: any; dependencyState: { blockedBy: Array<{ id: string; title: string; status: string }> } }) => entry.dependencyState.blockedBy.length > 0 && entry.task.status !== "DONE");

  return {
    project: {
      id: project.id,
      name: project.name,
      slug: project.slug,
      status: project.status,
      description: project.description
    },
    totals: {
      tasks: project.tasks.length,
      openTasks: project.tasks.filter((task: any) => task.status !== "DONE").length,
      doneTasks: project.tasks.filter((task: any) => task.status === "DONE").length,
      blockedTasks: project.tasks.filter((task: any) => task.status === "BLOCKED").length,
      dependencyBlockedTasks: dependencyBlockedTasks.length,
      overdueTasks: project.tasks.filter((task: any) => getTaskDueState(task, now) === "overdue").length,
      dueSoonTasks: project.tasks.filter((task: any) =>
        getTaskDueState(task, now) === "today" || getTaskDueState(task, now) === "thisWeek"
      ).length,
      undatedTasks: project.tasks.filter((task: any) => getTaskDueState(task, now) === "undated").length
    },
    byStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({ status, count })),
    byPriority: Array.from(priorityCounts.entries()).map(([priority, count]) => ({ priority, count })),
    byAssignee: Array.from(assigneeCounts.values()).sort((left, right) => right.open - left.open),
    labelUsage: Array.from(labelCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((left, right) => right.count - left.count),
    nextDueTasks: [...project.tasks]
      .map((task: any) => ({ task, dueDate: toDate(task.dueDate) }))
      .filter((entry) => Boolean(entry.dueDate))
      .sort((left, right) => (left.dueDate!.getTime() - right.dueDate!.getTime()) || (left.task.sortOrder - right.task.sortOrder))
      .slice(0, 5)
      .map((entry) => ({
        id: entry.task.id,
        title: entry.task.title,
        status: entry.task.status,
        dueDate: entry.dueDate ? entry.dueDate.toISOString() : null
      })),
    blockedQueue: dependencyBlockedTasks.slice(0, 8).map((entry: any) => ({
      id: entry.task.id,
      title: entry.task.title,
      blockedBy: entry.dependencyState.blockedBy
    }))
  };
}

async function loadProjectTimeSummary(tenantId: string, projectId: string) {
  const entries = await prisma.timesheetEntry.findMany({
    where: {
      tenantId,
      projectId
    },
    orderBy: [{ workDate: "desc" }, { updatedAt: "desc" }]
  });

  const userIds = Array.from(new Set(entries.map((entry) => entry.userId).filter(Boolean)));
  const users = userIds.length
    ? await prisma.user.findMany({
        where: {
          tenantId,
          id: { in: userIds }
        },
        select: {
          id: true,
          fullName: true,
          email: true
        }
      })
    : [];
  const userById = new Map(users.map((user) => [user.id, user]));

  const byUser = Array.from(
    entries.reduce((map, entry) => {
      const current = map.get(entry.userId) ?? {
        userId: entry.userId,
        fullName: userById.get(entry.userId)?.fullName ?? entry.userId,
        totalHours: 0,
        billableHours: 0,
        entries: 0,
        approved: 0,
        submitted: 0
      };
      current.entries += 1;
      current.totalHours += Number(entry.hours ?? 0);
      current.billableHours += entry.billable ? Number(entry.hours ?? 0) : 0;
      current.approved += entry.status === "APPROVED" ? 1 : 0;
      current.submitted += entry.status === "SUBMITTED" ? 1 : 0;
      map.set(entry.userId, current);
      return map;
    }, new Map<string, {
      userId: string;
      fullName: string;
      totalHours: number;
      billableHours: number;
      entries: number;
      approved: number;
      submitted: number;
    }>())
      .values()
  ).sort((left, right) => right.totalHours - left.totalHours);

  const byWeek = Array.from(
    entries.reduce((map, entry) => {
      const workDate = toDate(entry.workDate) ?? new Date();
      const weekStart = startOfDay(new Date(workDate.getFullYear(), workDate.getMonth(), workDate.getDate() - ((workDate.getDay() + 6) % 7)));
      const key = weekStart.toISOString().slice(0, 10);
      const current = map.get(key) ?? { weekStart: key, totalHours: 0, entries: 0 };
      current.totalHours += Number(entry.hours ?? 0);
      current.entries += 1;
      map.set(key, current);
      return map;
    }, new Map<string, { weekStart: string; totalHours: number; entries: number }>())
      .values()
  ).sort((left, right) => right.weekStart.localeCompare(left.weekStart));

  return {
    totals: {
      entries: entries.length,
      totalHours: entries.reduce((sum, entry) => sum + Number(entry.hours ?? 0), 0),
      billableHours: entries.filter((entry) => entry.billable).reduce((sum, entry) => sum + Number(entry.hours ?? 0), 0),
      approvedHours: entries.filter((entry) => entry.status === "APPROVED").reduce((sum, entry) => sum + Number(entry.hours ?? 0), 0),
      submittedHours: entries.filter((entry) => entry.status === "SUBMITTED").reduce((sum, entry) => sum + Number(entry.hours ?? 0), 0)
    },
    byUser,
    byWeek: byWeek.slice(0, 8),
    recentEntries: entries.slice(0, 10).map((entry) => ({
      id: entry.id,
      workDate: entry.workDate,
      hours: entry.hours,
      description: entry.description,
      billable: entry.billable,
      status: entry.status,
      user: userById.get(entry.userId) ?? null
    }))
  };
}

function ensureTaskDependencies(projectTasks: any[], taskId: string, dependencyIds: string[]) {
  const validTaskIds = new Set(projectTasks.map((task: any) => task.id));

  for (const dependencyId of dependencyIds) {
    if (dependencyId === taskId) {
      throw new Error("A task cannot depend on itself.");
    }
    if (!validTaskIds.has(dependencyId)) {
      throw new Error("One or more task dependencies do not belong to this project.");
    }
  }
}

function ensureTaskCanAdvance(projectTasks: any[], taskId: string, nextStatus?: string, overrideDependencies?: boolean) {
  if (!nextStatus || !["IN_PROGRESS", "IN_REVIEW", "DONE"].includes(nextStatus) || overrideDependencies) {
    return;
  }

  const tasksById = new Map(projectTasks.map((task: any) => [task.id, task]));
  const task = tasksById.get(taskId);
  if (!task) {
    return;
  }

  const dependencyState = getTaskDependencyState(task, tasksById);
  if (dependencyState.blockedBy.length > 0) {
    throw new Error("Task is blocked by unfinished dependencies.");
  }
}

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

type ProjectsOpsItem = {
  id: string;
  name: string;
  priority: "critical" | "high" | "medium";
  reasons: string[];
  recommendedAction: string;
  updatedAt: string;
  status: string;
  blockerCount: number;
  warningCount: number;
};

function getDaysSinceUpdate(value: string | Date) {
  return Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
}

function buildProjectReadiness(project: any, now = new Date()): ProjectReadiness {
  const tasks = Array.isArray(project.tasks) ? project.tasks : [];
  const tasksById = new Map<string, any>(tasks.map((task: any) => [task.id, task] as [string, any]));
  const openTasks = tasks.filter((task: any) => task.status !== "DONE");
  const overdueTasks = openTasks.filter((task: any) => getTaskDueState(task, now) === "overdue");
  const blockedTasks = openTasks.filter((task: any) => task.status === "BLOCKED");
  const dependencyBlockedTasks = openTasks.filter((task: any) => getTaskDependencyState(task, tasksById).blockedBy.length > 0);
  const unassignedOpenTasks = openTasks.filter((task: any) => !task.assigneeId);
  const urgentOpenTasks = openTasks.filter((task: any) => task.priority === "URGENT");
  const doneTasks = tasks.filter((task: any) => task.status === "DONE");
  const daysSinceUpdate = getDaysSinceUpdate(project.updatedAt);
  const blockers: string[] = [];
  const warnings: string[] = [];

  if ((project.status === "ACTIVE" || project.status === "COMPLETED") && tasks.length === 0) {
    blockers.push("Project has no tasks.");
  }

  if (project.status === "ACTIVE" && unassignedOpenTasks.length > 0) {
    blockers.push("Active project has unassigned open tasks.");
  }

  if (project.status === "COMPLETED" && openTasks.length > 0) {
    blockers.push("Completed projects cannot have open tasks.");
  }

  if (project.status === "ARCHIVED" && openTasks.length > 0) {
    blockers.push("Archived projects still have open tasks.");
  }

  if (!project.description || String(project.description).trim().length < 20) {
    warnings.push("Project description is too thin.");
  }

  if (overdueTasks.length > 0) {
    warnings.push("Project has overdue tasks.");
  }

  if (dependencyBlockedTasks.length > 0) {
    warnings.push("Project has dependency-blocked tasks.");
  }

  if (urgentOpenTasks.length > 0) {
    warnings.push("Project has urgent open tasks.");
  }

  if (daysSinceUpdate >= 21 && openTasks.length > 0) {
    warnings.push("Project is stale while work is still open.");
  }

  const recommendedAction = blockers.length
    ? blockers.some((item) => item.toLowerCase().includes("unassigned"))
      ? "assign_work"
      : blockers.some((item) => item.toLowerCase().includes("open tasks"))
        ? "close_or_reopen_project"
        : "repair_project"
    : warnings.some((item) => item.toLowerCase().includes("overdue"))
      ? "recover_schedule"
      : warnings.some((item) => item.toLowerCase().includes("dependency"))
        ? "unblock_dependencies"
        : warnings.some((item) => item.toLowerCase().includes("stale"))
          ? "refresh_project"
          : "monitor";

  return {
    isReady: blockers.length === 0,
    blockers,
    warnings,
    recommendedAction,
    project: {
      id: project.id,
      name: project.name,
      status: project.status,
      taskCount: tasks.length,
      openTaskCount: openTasks.length,
      overdueTaskCount: overdueTasks.length,
      blockedTaskCount: blockedTasks.length,
      dependencyBlockedTaskCount: dependencyBlockedTasks.length,
      unassignedOpenTaskCount: unassignedOpenTasks.length,
      urgentOpenTaskCount: urgentOpenTasks.length,
      daysSinceUpdate
    }
  };
}

export function buildProjectPlanningAutomation(project: any, now = new Date()) {
  const tasks = Array.isArray(project.tasks) ? project.tasks : [];
  const tasksById = new Map<string, any>(tasks.map((task: any) => [task.id, task] as [string, any]));
  const suggestions: Array<{
    type: string;
    priority: "critical" | "high" | "medium";
    title: string;
    detail: string;
    taskIds: string[];
    recommendedAction: string;
  }> = [];

  const unassigned = tasks.filter((task: any) => task.status !== "DONE" && !task.assigneeId);
  if (unassigned.length) {
    suggestions.push({
      type: "ASSIGN_OWNERS",
      priority: unassigned.some((task: any) => task.priority === "URGENT") ? "critical" : "high",
      title: "Assign owners to open work",
      detail: `${unassigned.length} open task${unassigned.length === 1 ? "" : "s"} still have no owner.`,
      taskIds: unassigned.map((task: any) => task.id),
      recommendedAction: "Assign an accountable owner for each open task."
    });
  }

  const undated = tasks.filter((task: any) => task.status !== "DONE" && !task.dueDate);
  if (undated.length) {
    suggestions.push({
      type: "SET_DUE_DATES",
      priority: "medium",
      title: "Add due dates to undated tasks",
      detail: `${undated.length} open task${undated.length === 1 ? "" : "s"} cannot be scheduled because no due date is set.`,
      taskIds: undated.map((task: any) => task.id),
      recommendedAction: "Set due dates so the project can be planned on a timeline."
    });
  }

  const overdue = tasks.filter((task: any) => task.status !== "DONE" && getTaskDueState(task, now) === "overdue");
  if (overdue.length) {
    suggestions.push({
      type: "RECOVER_OVERDUE",
      priority: overdue.some((task: any) => task.priority === "URGENT") ? "critical" : "high",
      title: "Recover overdue tasks",
      detail: `${overdue.length} task${overdue.length === 1 ? "" : "s"} are already overdue.`,
      taskIds: overdue.map((task: any) => task.id),
      recommendedAction: "Re-sequence, reassign, or schedule immediate recovery work."
    });
  }

  const dependencyBlocked = tasks.filter((task: any) => {
    if (task.status === "DONE") return false;
    return getTaskDependencyState(task, tasksById).blockedBy.length > 0;
  });
  if (dependencyBlocked.length) {
    suggestions.push({
      type: "UNBLOCK_DEPENDENCIES",
      priority: "high",
      title: "Unblock dependency-constrained work",
      detail: `${dependencyBlocked.length} task${dependencyBlocked.length === 1 ? "" : "s"} are waiting on unfinished dependencies.`,
      taskIds: dependencyBlocked.map((task: any) => task.id),
      recommendedAction: "Prioritize prerequisite tasks or override dependencies only with intent."
    });
  }

  const schedulable = tasks.filter((task: any) => task.status !== "DONE" && task.dueDate && task.assigneeId);
  if (schedulable.length) {
    suggestions.push({
      type: "SCHEDULE_ON_CALENDAR",
      priority: "medium",
      title: "Schedule task execution windows",
      detail: `${schedulable.length} task${schedulable.length === 1 ? "" : "s"} are ready for calendar scheduling.`,
      taskIds: schedulable.slice(0, 8).map((task: any) => task.id),
      recommendedAction: "Push execution blocks into Calendar for critical tasks."
    });
  }

  return {
    generatedAt: now.toISOString(),
    totalSuggestions: suggestions.length,
    critical: suggestions.filter((item) => item.priority === "critical").length,
    high: suggestions.filter((item) => item.priority === "high").length,
    medium: suggestions.filter((item) => item.priority === "medium").length,
    suggestions
  };
}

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

export function buildProjectsResourcePlan(projects: any[], now = new Date()): ProjectsResourcePlan {
  const assigneeMap = new Map<
    string,
    {
      assigneeId: string | null;
      name: string;
      openTasks: number;
      urgentTasks: number;
      overdueTasks: number;
      activeProjects: Set<string>;
    }
  >();

  const rebalanceQueue = projects
    .map((project: any) => {
      const openTasks = (project.tasks ?? []).filter((task: any) => task.status !== "DONE");
      const urgentOpenTasks = openTasks.filter((task: any) => task.priority === "URGENT").length;
      const overdueOpenTasks = openTasks.filter((task: any) => getTaskDueState(task, now) === "overdue").length;
      const unassignedOpenTasks = openTasks.filter((task: any) => !task.assigneeId).length;

      for (const task of openTasks) {
        const assigneeKey = task.assigneeId ?? "unassigned";
        const current = assigneeMap.get(assigneeKey) ?? {
          assigneeId: task.assigneeId ?? null,
          name: task.assignee?.fullName ?? "Unassigned",
          openTasks: 0,
          urgentTasks: 0,
          overdueTasks: 0,
          activeProjects: new Set<string>()
        };
        current.openTasks += 1;
        if (task.priority === "URGENT") {
          current.urgentTasks += 1;
        }
        if (getTaskDueState(task, now) === "overdue") {
          current.overdueTasks += 1;
        }
        current.activeProjects.add(project.id);
        assigneeMap.set(assigneeKey, current);
      }

      return {
        projectId: project.id,
        projectName: project.name,
        openTasks: openTasks.length,
        unassignedOpenTasks,
        urgentOpenTasks,
        overdueOpenTasks,
        recommendedAction:
          unassignedOpenTasks > 0
            ? "assign_work"
            : overdueOpenTasks > 0
              ? "clear_overdue"
              : urgentOpenTasks > 0
                ? "rebalance_urgent"
                : "monitor"
      };
    })
    .filter((item) => item.unassignedOpenTasks > 0 || item.urgentOpenTasks > 0 || item.overdueOpenTasks > 0)
    .sort((left, right) => {
      if (right.overdueOpenTasks !== left.overdueOpenTasks) {
        return right.overdueOpenTasks - left.overdueOpenTasks;
      }
      if (right.unassignedOpenTasks !== left.unassignedOpenTasks) {
        return right.unassignedOpenTasks - left.unassignedOpenTasks;
      }
      return right.urgentOpenTasks - left.urgentOpenTasks;
    })
    .slice(0, 8);

  const assignees = Array.from(assigneeMap.values())
    .map((item) => {
      const loadState: "balanced" | "watch" | "overloaded" =
        item.openTasks >= 6 || item.urgentTasks >= 2 || item.overdueTasks >= 2
          ? "overloaded"
          : item.openTasks >= 4 || item.overdueTasks >= 1
            ? "watch"
            : "balanced";

      return {
        assigneeId: item.assigneeId,
        name: item.name,
        openTasks: item.openTasks,
        urgentTasks: item.urgentTasks,
        overdueTasks: item.overdueTasks,
        activeProjects: item.activeProjects.size,
        loadState,
        recommendedAction:
          loadState === "overloaded"
            ? "rebalance_work"
            : loadState === "watch"
              ? "review_capacity"
              : "keep_flow"
      };
    })
    .sort((left, right) => {
      if (right.openTasks !== left.openTasks) {
        return right.openTasks - left.openTasks;
      }
      return right.overdueTasks - left.overdueTasks;
    });

  return {
    totals: {
      assignees: assignees.filter((item) => item.assigneeId).length,
      unassignedOpenTasks: assignees.find((item) => item.assigneeId === null)?.openTasks ?? 0,
      overCapacityAssignees: assignees.filter((item) => item.loadState === "overloaded").length,
      urgentOpenTasks: assignees.reduce((sum, item) => sum + item.urgentTasks, 0),
      overdueOpenTasks: assignees.reduce((sum, item) => sum + item.overdueTasks, 0)
    },
    assignees,
    rebalanceQueue
  };
}

async function ensureAssignableUser(tenantId: string, userId?: string | null) {
  if (!userId) {
    return null;
  }

  const user = await prisma.user.findFirst({
    where: {
      id: userId,
      tenantId,
      isActive: true
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true
    }
  });

  if (!user) {
    throw new Error("Assignee not found.");
  }

  return user;
}

export const projectsService = {
  async getOpsQueue(session: RequestSession) {
    const projects = await db.project.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        tasks: {
          orderBy: [{ updatedAt: "desc" }, { sortOrder: "asc" }]
        }
      },
      orderBy: { updatedAt: "desc" }
    });

    const items: ProjectsOpsItem[] = projects
      .map((project: any) => {
        const readiness = buildProjectReadiness(project);
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (!reasons.length) {
          return null;
        }

        const priority: ProjectsOpsItem["priority"] = readiness.blockers.length
          ? "critical"
          : readiness.warnings.some((item: string) => item.toLowerCase().includes("overdue"))
            ? "high"
            : "medium";

        return {
          id: project.id,
          name: project.name,
          priority,
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: project.updatedAt,
          status: project.status,
          blockerCount: readiness.blockers.length,
          warningCount: readiness.warnings.length
        };
      })
      .filter((item: ProjectsOpsItem | null): item is ProjectsOpsItem => Boolean(item));

    return {
      items,
      counts: {
        critical: items.filter((item: ProjectsOpsItem) => item.priority === "critical").length,
        high: items.filter((item: ProjectsOpsItem) => item.priority === "high").length,
        medium: items.filter((item: ProjectsOpsItem) => item.priority === "medium").length
      }
    };
  },

  async exportData(session: RequestSession, query: ExportProjectsQueryInput) {
    const [summary, projectList] = await Promise.all([
      this.getSummary(session),
      this.listProjects(session, { limit: 50 })
    ]);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          summary,
          projects: projectList.items
        }
      };
    }

    const rows = projectList.items.flatMap((project: any) => {
      if (!project.tasks.length) {
        return [
          {
            projectId: project.id,
            projectName: project.name,
            projectSlug: project.slug,
            projectStatus: project.status,
            taskId: "",
            taskTitle: "",
            taskStatus: "",
            taskPriority: "",
            assignee: "",
            dueDate: "",
            labels: "",
            overdue: "",
            dueSoon: ""
          }
        ];
      }

      return project.tasks.map((task: any) => ({
        projectId: project.id,
        projectName: project.name,
        projectSlug: project.slug,
        projectStatus: project.status,
        taskId: task.id,
        taskTitle: task.title,
        taskStatus: task.status,
        taskPriority: task.priority,
        assignee: task.assignee?.fullName ?? "",
        dueDate: task.dueDate ?? "",
        labels: Array.isArray(task.labels) ? task.labels.join(" | ") : "",
        overdue: task.isOverdue,
        dueSoon: task.isDueSoon
      }));
    });

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async getSummary(session: RequestSession) {
    const projects = await db.project.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        tasks: true
      }
    });

    const allTasks = projects.flatMap((project: any) => project.tasks);
    const taskCounts = computeTaskCounts(allTasks);
    const activeProjects = projects.filter((project: any) => project.status === "ACTIVE").length;
    const resourcePlan = buildProjectsResourcePlan(projects);

    return {
      totalProjects: projects.length,
      activeProjects,
      completedProjects: projects.filter((project: any) => project.status === "COMPLETED").length,
      totalTasks: taskCounts.total,
      overdueTasks: taskCounts.overdue,
      dueSoonTasks: taskCounts.dueSoon,
      blockedTasks: taskCounts.blocked,
      unassignedOpenTasks: resourcePlan.totals.unassignedOpenTasks,
      overCapacityAssignees: resourcePlan.totals.overCapacityAssignees
    };
  },

  async getResourcePlan(session: RequestSession) {
    const projects = await db.project.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        tasks: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
        }
      }
    });

    const userMap = await loadAssignableUsers(
      session.tenant.id,
      projects.flatMap((project: any) => project.tasks)
    );
    const hydratedProjects = projects.map((project: any) => {
      const tasksById = new Map<string, any>(project.tasks.map((task: any) => [task.id, task] as [string, any]));
      return {
        ...project,
        tasks: project.tasks.map((task: any) => mapTask(task, userMap, tasksById))
      };
    });

    return buildProjectsResourcePlan(hydratedProjects);
  },

  async listProjects(session: RequestSession, query: ListProjectsQueryInput) {
    const where: Record<string, unknown> = {
      tenantId: session.tenant.id
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { slug: { contains: query.search } },
        { description: { contains: query.search } },
        {
          tasks: {
            some: {
              OR: [
                { title: { contains: query.search } },
                { description: { contains: query.search } }
              ]
            }
          }
        }
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.assigneeId) {
      where.tasks = { some: { assigneeId: query.assigneeId } };
    }

    if (query.taskStatus || query.label || query.due) {
      const taskWhere: Record<string, unknown> = {};

      if (query.taskStatus) {
        taskWhere.status = query.taskStatus;
      }

      if (query.label) {
        taskWhere.labels = {
          contains: query.label
        };
      }

      if (query.due) {
        const now = new Date();
        const todayStart = startOfDay(now);
        const weekEnd = new Date(todayStart);
        weekEnd.setDate(weekEnd.getDate() + 7);

        if (query.due === "undated") {
          taskWhere.dueDate = null;
        } else if (query.due === "overdue") {
          taskWhere.dueDate = { lt: todayStart };
          taskWhere.status = query.taskStatus ?? { not: "DONE" };
        } else if (query.due === "today") {
          taskWhere.dueDate = { gte: todayStart, lt: endOfDay(now) };
        } else if (query.due === "thisWeek") {
          taskWhere.dueDate = { gte: todayStart, lt: weekEnd };
        }
      }

      where.tasks = where.tasks
        ? { ...((where.tasks as Record<string, unknown>) ?? {}), some: { ...(where.tasks as Record<string, any>).some, ...taskWhere } }
        : { some: taskWhere };
    }

    if (query.cursor) {
      where.id = { lt: query.cursor };
    }

    const items = await db.project.findMany({
      where,
      include: {
        tasks: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
        }
      },
      orderBy: [{ id: "desc" }],
      take: query.limit + 1
    });

    const hasMore = items.length > query.limit;
    const pageItems = hasMore ? items.slice(0, query.limit) : items;
    const tasksForUsers = pageItems.flatMap((project: any) => project.tasks);
    const userMap = await loadAssignableUsers(session.tenant.id, tasksForUsers);

    const mappedItems = pageItems
      .map((project: any) => {
        const mapped = mapProject(project, query, new Date());
        if (!mapped) {
          return null;
        }

        const tasksById = new Map<string, any>(project.tasks.map((task: any) => [task.id, task] as [string, any]));
        return {
          ...mapped,
          tasks: mapped.tasks.map((task: any) => mapTask(task, userMap, tasksById))
        };
      })
      .filter(Boolean);

    return {
      items: mappedItems,
      nextCursor: hasMore ? pageItems[pageItems.length - 1]?.id ?? null : null
    };
  },

  async getProjectDetail(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    const userMap = await loadAssignableUsers(session.tenant.id, project.tasks);
    const tasksById = new Map<string, any>(project.tasks.map((task: any) => [task.id, task] as [string, any]));
    const now = new Date();

    return {
      ...project,
      taskCounts: computeTaskCounts(project.tasks, now),
      visibleTaskCount: project.tasks.length,
      labels: Array.from(
        new Set<string>(project.tasks.flatMap((task: any) => stripDependencyLabels(task.labels)))
      ),
      nextDueAt: getNextDueTask(project.tasks, now)?.dueDate
        ? toDate(getNextDueTask(project.tasks, now)?.dueDate)?.toISOString() ?? null
        : null,
      tasks: project.tasks.map((task: any) => mapTask(task, userMap, tasksById, now))
    };
  },

  async getProjectActivity(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      select: {
        id: true,
        tasks: {
          select: { id: true }
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    const taskIds = project.tasks.map((task: any) => task.id);

    return prisma.auditLog.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { entityType: "project", entityId: project.id },
          ...(taskIds.length ? [{ entityType: "task", entityId: { in: taskIds } }] : [])
        ]
      },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        payload: true,
        createdAt: true,
        actor: {
          select: {
            id: true,
            fullName: true,
            email: true
          }
        }
      }
    });
  },

  async getProjectReport(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: [{ updatedAt: "desc" }, { sortOrder: "asc" }]
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    const userMap = await loadAssignableUsers(session.tenant.id, project.tasks);
    const tasksById = new Map<string, any>(project.tasks.map((task: any) => [task.id, task] as [string, any]));
    const enrichedProject = {
      ...project,
      tasks: project.tasks.map((task: any) => mapTask(task, userMap, tasksById))
    };

    return buildProjectReport(enrichedProject);
  },

  async getProjectTimeSummary(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    return {
      project,
      ...(await loadProjectTimeSummary(session.tenant.id, project.id))
    };
  },

  async getProjectReadiness(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: [{ updatedAt: "desc" }, { sortOrder: "asc" }]
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    return buildProjectReadiness(project);
  },

  async listProjectAttachments(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          select: { id: true, title: true }
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    const taskTitleById = new Map(project.tasks.map((task: any) => [task.id, task.title] as [string, string]));
    const assets = await prisma.fileAsset.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [
          { entityType: "project", entityId: project.id },
          ...(project.tasks.length ? [{ entityType: "task", entityId: { in: project.tasks.map((task: any) => task.id) } }] : [])
        ]
      },
      orderBy: [{ createdAt: "desc" }]
    });

    return assets.map((asset: any) => ({
      ...asset,
      scope:
        asset.entityType === "task"
          ? {
              type: "task",
              taskId: asset.entityId,
              taskTitle: taskTitleById.get(asset.entityId ?? "") ?? "Task"
            }
          : {
              type: "project",
              projectId: project.id,
              projectName: project.name
            }
    }));
  },

  async getPlanningAutomation(session: RequestSession, projectId: string) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: [{ updatedAt: "desc" }, { sortOrder: "asc" }]
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    return {
      project: {
        id: project.id,
        name: project.name,
        slug: project.slug,
        status: project.status
      },
      readiness: buildProjectReadiness(project),
      automation: buildProjectPlanningAutomation(project)
    };
  },

  async createProjectAttachment(
    session: RequestSession,
    projectId: string,
    input: CreateProjectAttachmentInput
  ) {
    const project = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    if (input.taskId) {
      const task = await db.task.findFirst({
        where: {
          id: input.taskId,
          projectId,
          tenantId: session.tenant.id
        }
      });

      if (!task) {
        throw new Error("Task not found.");
      }
    }

    const asset = await filesService.uploadAsset(session, {
      folder: "projects",
      name: input.name,
      contentType: input.contentType,
      contentBase64: input.contentBase64,
      sizeBytes: input.sizeBytes ?? 0,
      entityType: input.taskId ? "task" : "project",
      entityId: input.taskId ?? project.id
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.attachment.create",
        entityType: input.taskId ? "task" : "project",
        entityId: input.taskId ?? project.id,
        payload: JSON.stringify({ fileAssetId: asset.id, name: asset.name })
      }
    });

    return asset;
  },

  async createProject(session: RequestSession, input: CreateProjectInput) {
    const created = await db.project.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        slug: input.slug,
        description: input.description,
        status: input.status,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.project.create",
        entityType: "project",
        entityId: created.id,
        payload: JSON.stringify({ slug: created.slug, status: created.status })
      }
    });

    return created;
  },

  async duplicateProject(session: RequestSession, projectId: string) {
    const existing = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }]
        }
      }
    });

    if (!existing) {
      throw new Error("Project not found.");
    }

    const slug = await buildUniqueSlug(session.tenant.id, `${existing.slug}-copy`);

    const created = await prisma.$transaction(async (tx) => {
      const work = tx as any;
      const project = await work.project.create({
        data: {
          tenantId: session.tenant.id,
          name: `${existing.name} copy`,
          slug,
          description: existing.description,
          status: "PLANNING",
          createdBy: session.user.id
        }
      });

      if (existing.tasks.length) {
        await work.task.createMany({
          data: existing.tasks.map((task: any) => ({
            tenantId: session.tenant.id,
            projectId: project.id,
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            assigneeId: task.assigneeId,
            dueDate: task.dueDate,
            labels: task.labels,
            sortOrder: task.sortOrder,
            createdBy: session.user.id
          }))
        });
      }

      await work.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "projects.project.duplicate",
          entityType: "project",
          entityId: project.id,
          payload: JSON.stringify({ sourceProjectId: existing.id, taskCount: existing.tasks.length })
        }
      });

      return project;
    });

    return created;
  },

  async archiveProject(session: RequestSession, projectId: string) {
    const existing = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: true
      }
    });

    if (!existing) {
      throw new Error("Project not found.");
    }

    const readiness = buildProjectReadiness({ ...existing, status: "ARCHIVED" });
    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await db.project.update({
      where: { id: existing.id },
      data: { status: "ARCHIVED" }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.project.archive",
        entityType: "project",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    return updated;
  },

  async restoreProject(session: RequestSession, projectId: string) {
    const existing = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: true
      }
    });

    if (!existing) {
      throw new Error("Project not found.");
    }

    const readiness = buildProjectReadiness({ ...existing, status: "ACTIVE" });
    if (readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await db.project.update({
      where: { id: existing.id },
      data: { status: "ACTIVE" }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.project.restore",
        entityType: "project",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status })
      }
    });

    return updated;
  },

  async updateProject(session: RequestSession, projectId: string, input: UpdateProjectInput) {
    const existing = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: true
      }
    });

    if (!existing) {
      throw new Error("Project not found.");
    }

    const simulated = {
      ...existing,
      name: input.name ?? existing.name,
      slug: input.slug ?? existing.slug,
      description: input.description === undefined ? existing.description : input.description,
      status: input.status ?? existing.status
    };
    const readiness = buildProjectReadiness(simulated);
    if (input.status && ["ACTIVE", "COMPLETED", "ARCHIVED"].includes(input.status) && readiness.blockers.length) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await db.project.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description === null ? null : input.description,
        status: input.status
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.project.update",
        entityType: "project",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async deleteProject(session: RequestSession, projectId: string) {
    const existing = await db.project.findFirst({
      where: {
        id: projectId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Project not found.");
    }

    await db.project.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.project.delete",
        entityType: "project",
        entityId: existing.id,
        payload: JSON.stringify({ name: existing.name, slug: existing.slug })
      }
    });
  },

  async createTask(session: RequestSession, input: CreateTaskInput) {
    const project = await db.project.findFirst({
      where: {
        id: input.projectId,
        tenantId: session.tenant.id
      },
      include: {
        tasks: {
          orderBy: { sortOrder: "desc" },
          take: 1
        }
      }
    });

    if (!project) {
      throw new Error("Project not found.");
    }

    await ensureAssignableUser(session.tenant.id, input.assigneeId);
    ensureTaskDependencies(project.tasks, "", input.dependencyIds ?? []);
    const createdTaskPreview = {
      id: "__new__",
      status: input.status,
      labels: mergeTaskLabels(normalizeLabels(input.labels), input.dependencyIds ?? [])
    };
    ensureTaskCanAdvance([...project.tasks, createdTaskPreview], "__new__", input.status, false);

    const created = await db.task.create({
      data: {
        tenantId: session.tenant.id,
        projectId: project.id,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        assigneeId: input.assigneeId,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        labels: mergeTaskLabels(normalizeLabels(input.labels), input.dependencyIds ?? []),
        sortOrder: (project.tasks[0]?.sortOrder ?? -100) + 100,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.task.create",
        entityType: "task",
        entityId: created.id,
        payload: JSON.stringify({ projectId: project.id, status: created.status })
      }
    });

    return created;
  },

  async updateTask(session: RequestSession, taskId: string, input: UpdateTaskInput) {
    const existing = await db.task.findFirst({
      where: {
        id: taskId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Task not found.");
    }

    await ensureAssignableUser(session.tenant.id, input.assigneeId ?? undefined);
    const projectTasks = await db.task.findMany({
      where: {
        tenantId: session.tenant.id,
        projectId: existing.projectId
      }
    });
    const dependencyIds = input.dependencyIds ?? extractDependencyIds(existing.labels);
    ensureTaskDependencies(projectTasks, existing.id, dependencyIds);
    const simulatedTask = {
      ...existing,
      status: input.status ?? existing.status,
      labels: mergeTaskLabels(
        input.labels ? normalizeLabels(input.labels) : stripDependencyLabels(existing.labels),
        dependencyIds
      )
    };
    const simulatedProjectTasks = projectTasks.map((task: any) => (task.id === existing.id ? simulatedTask : task));
    ensureTaskCanAdvance(simulatedProjectTasks, existing.id, input.status, input.overrideDependencies);

    const updated = await db.task.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        assigneeId: input.assigneeId === null ? null : input.assigneeId,
        dueDate: input.dueDate === null ? null : input.dueDate ? new Date(input.dueDate) : undefined,
        labels:
          input.labels || input.dependencyIds
            ? mergeTaskLabels(
                input.labels ? normalizeLabels(input.labels) : stripDependencyLabels(existing.labels),
                dependencyIds
              )
            : undefined,
        sortOrder: input.sortOrder
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.task.update",
        entityType: "task",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async scheduleTaskOnCalendar(session: RequestSession, taskId: string, input: ScheduleProjectTaskInput) {
    const task = await db.task.findFirst({
      where: {
        id: taskId,
        tenantId: session.tenant.id
      },
      include: {
        project: true
      }
    });

    if (!task) {
      throw new Error("Task not found.");
    }

    const assignee = task.assigneeId
      ? await prisma.user.findFirst({
          where: {
            id: task.assigneeId,
            tenantId: session.tenant.id
          },
          select: {
            email: true
          }
        })
      : null;

    const createdEvent = await calendarService.createEvent(session, {
      calendarName: input.calendarName,
      title: `${task.project.name}: ${task.title}`,
      description: [
        `Project: ${task.project.name}`,
        `Task: ${task.title}`,
        task.description?.trim() || null,
        `Priority: ${task.priority}`,
        `Status: ${task.status}`,
        task.dueDate ? `Task due: ${new Date(task.dueDate).toISOString()}` : null
      ]
        .filter(Boolean)
        .join("\n"),
      startAt: input.startAt,
      endAt: input.endAt,
      location: input.location,
      attendees: Array.from(new Set([...(input.attendees ?? []), assignee?.email ?? ""])).filter(Boolean),
      reminderMinutes: input.reminderMinutes ?? [60, 15],
      resourceRefs: input.resourceRefs ?? [],
      createMeetRoom: input.createMeetRoom,
      allowConflicts: input.allowConflicts,
      color: task.priority === "URGENT" ? "#9f1239" : task.priority === "HIGH" ? "#b45309" : "#1A3D54",
      isAllDay: false
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.task.schedule",
        entityType: "task",
        entityId: task.id,
        payload: JSON.stringify({
          projectId: task.projectId,
          calendarEventId: createdEvent.id,
          startAt: createdEvent.startAt,
          endAt: createdEvent.endAt
        })
      }
    });

    return {
      task: {
        id: task.id,
        title: task.title,
        projectId: task.projectId,
        projectName: task.project.name
      },
      event: {
        id: createdEvent.id,
        title: createdEvent.title,
        calendarName: createdEvent.calendarName,
        startAt: createdEvent.startAt,
        endAt: createdEvent.endAt,
        meetRoomId: createdEvent.meetRoomId ?? null,
        status: createdEvent.status
      }
    };
  },

  async deleteTask(session: RequestSession, taskId: string) {
    const existing = await db.task.findFirst({
      where: {
        id: taskId,
        tenantId: session.tenant.id
      }
    });

    if (!existing) {
      throw new Error("Task not found.");
    }

    await db.task.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "projects.task.delete",
        entityType: "task",
        entityId: existing.id,
        payload: JSON.stringify({ projectId: existing.projectId, title: existing.title })
      }
    });
  }
};
