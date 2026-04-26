import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateTodoItemInput,
  CreateTodoListInput,
  ExportTodoListQueryInput,
  ExportTodoSuiteQueryInput,
  TodoTeamViewInput,
  UpdateTodoItemInput
} from "./todo.schema";

const db = prisma;
const recurringPrefix = "__meta:recurring=";
const reminderPrefix = "__meta:reminder=";

function asStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === "string");
}

function encodeLabels(labels: string[], recurring?: string | null, reminderAt?: string | null) {
  const publicLabels = Array.from(new Set(labels.map((label) => label.trim()).filter(Boolean)));
  const metaLabels = [
    recurring ? `${recurringPrefix}${recurring}` : null,
    reminderAt ? `${reminderPrefix}${reminderAt}` : null
  ].filter(Boolean);

  return [...publicLabels, ...metaLabels];
}

function decodeLabels(value: unknown) {
  const labels = asStringArray(value);
  const recurring = labels.find((label) => label.startsWith(recurringPrefix))?.slice(recurringPrefix.length) ?? null;
  const reminderAt = labels.find((label) => label.startsWith(reminderPrefix))?.slice(reminderPrefix.length) ?? null;

  return {
    labels: labels.filter((label) => !label.startsWith(recurringPrefix) && !label.startsWith(reminderPrefix)),
    recurring,
    reminderAt
  };
}

function addRecurringDate(baseDate: Date | null, recurring: string) {
  const next = new Date(baseDate ?? new Date());

  if (recurring === "DAILY") {
    next.setDate(next.getDate() + 1);
  } else if (recurring === "WEEKLY") {
    next.setDate(next.getDate() + 7);
  } else if (recurring === "MONTHLY") {
    next.setMonth(next.getMonth() + 1);
  }

  return next;
}

function mapTodoItem(item: {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  labels: unknown;
  assignedTo?: string | null;
}) {
  const meta = decodeLabels(item.labels);

  return {
    id: item.id,
    title: item.title,
    description: item.description,
    status: item.status,
    priority: item.priority,
    dueDate: item.dueDate ? item.dueDate.toISOString() : null,
    labels: meta.labels,
    recurring: meta.recurring,
    reminderAt: meta.reminderAt,
    assignedTo: item.assignedTo ?? null
  };
}

function toCsvValue(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export const todoService = {
  async listLists(session: RequestSession) {
    const lists = await db.todoList.findMany({
      where: { tenantId: session.tenant.id },
      include: { items: { orderBy: { updatedAt: "desc" } } },
      orderBy: { updatedAt: "desc" }
    });

    return lists.map((list) => {
      const items = list.items.map(mapTodoItem);
      return {
        ...list,
        items,
        summary: {
          total: items.length,
          open: items.filter((item) => item.status !== "DONE").length,
          recurring: items.filter((item) => item.recurring).length,
          reminders: items.filter((item) => item.reminderAt).length
        }
      };
    });
  },

  async createList(session: RequestSession, input: CreateTodoListInput) {
    const created = await db.todoList.create({
      data: { tenantId: session.tenant.id, createdBy: session.user.id, ...input }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "todo.list.create",
        entityType: "todo_list",
        entityId: created.id
      }
    });
    return created;
  },

  async createItem(session: RequestSession, input: CreateTodoItemInput) {
    const list = await db.todoList.findFirst({ where: { id: input.listId, tenantId: session.tenant.id } });
    if (!list) throw new Error("Todo list not found.");

    const created = await db.todoItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        listId: list.id,
        title: input.title,
        description: input.description,
        priority: input.priority,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        labels: encodeLabels(input.labels, input.recurring, input.reminderAt),
        assignedTo: input.assignedTo
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "todo.item.create",
        entityType: "todo_item",
        entityId: created.id
      }
    });
    return mapTodoItem(created);
  },

  async updateItem(session: RequestSession, id: string, input: UpdateTodoItemInput) {
    const existing = await db.todoItem.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Todo item not found.");

    const currentMeta = decodeLabels(existing.labels);
    const nextRecurring =
      input.recurring === undefined ? currentMeta.recurring : input.recurring;
    const nextReminderAt =
      input.reminderAt === undefined ? currentMeta.reminderAt : input.reminderAt;
    const nextLabels =
      input.labels === undefined ? currentMeta.labels : input.labels;

    const updated = await db.todoItem.update({
      where: { id },
      data: {
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        dueDate: input.dueDate === null ? null : input.dueDate ? new Date(input.dueDate) : undefined,
        labels: encodeLabels(nextLabels, nextRecurring, nextReminderAt),
        assignedTo: input.assignedTo === null ? null : input.assignedTo ? input.assignedTo : undefined
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "todo.item.update",
        entityType: "todo_item",
        entityId: updated.id
      }
    });

    if (existing.status !== "DONE" && input.status === "DONE" && nextRecurring) {
      const nextDueDate = addRecurringDate(updated.dueDate, nextRecurring);
      const reminderDate = nextReminderAt ? addRecurringDate(new Date(nextReminderAt), nextRecurring).toISOString() : null;

      const followUp = await db.todoItem.create({
        data: {
          tenantId: session.tenant.id,
          listId: existing.listId,
          createdBy: session.user.id,
          title: updated.title,
          description: updated.description,
          priority: updated.priority,
          dueDate: nextDueDate,
          labels: encodeLabels(nextLabels, nextRecurring, reminderDate),
          assignedTo: updated.assignedTo
        }
      });

      await prisma.auditLog.create({
        data: {
          tenantId: session.tenant.id,
          actorId: session.user.id,
          action: "todo.item.recur",
          entityType: "todo_item",
          entityId: followUp.id,
          payload: JSON.stringify({ sourceItemId: updated.id, recurring: nextRecurring })
        }
      });
    }

    return mapTodoItem(updated);
  },

  async getListReport(session: RequestSession, listId: string) {
    const list = await db.todoList.findFirst({
      where: { id: listId, tenantId: session.tenant.id },
      include: { items: { orderBy: { updatedAt: "desc" } } }
    });
    if (!list) throw new Error("Todo list not found.");

    const items = list.items.map(mapTodoItem);
    return {
      list: {
        id: list.id,
        name: list.name,
        description: list.description,
        isShared: list.isShared
      },
      totals: {
        total: items.length,
        todo: items.filter((item) => item.status === "TODO").length,
        inProgress: items.filter((item) => item.status === "IN_PROGRESS").length,
        done: items.filter((item) => item.status === "DONE").length,
        recurring: items.filter((item) => item.recurring).length,
        reminders: items.filter((item) => item.reminderAt).length
      },
      dueSoon: items
        .filter((item) => item.dueDate)
        .filter((item) => {
          const due = new Date(item.dueDate!).getTime();
          const now = Date.now();
          return due >= now && due <= now + 3 * 24 * 60 * 60 * 1000;
        })
        .slice(0, 8),
      recentItems: items.slice(0, 8)
    };
  },

  async getSuiteReport(session: RequestSession) {
    const lists = await this.listLists(session);
    const allItems = lists.flatMap((list) => list.items);

    return {
      totals: {
        lists: lists.length,
        items: allItems.length,
        sharedLists: lists.filter((list) => list.isShared).length,
        todo: allItems.filter((item) => item.status === "TODO").length,
        inProgress: allItems.filter((item) => item.status === "IN_PROGRESS").length,
        done: allItems.filter((item) => item.status === "DONE").length,
        recurring: allItems.filter((item) => item.recurring).length,
        reminders: allItems.filter((item) => item.reminderAt).length
      },
      listMix: lists.map((list) => ({
        id: list.id,
        name: list.name,
        total: list.summary?.total ?? list.items.length,
        open: list.summary?.open ?? list.items.filter((item) => item.status !== "DONE").length,
        recurring: list.summary?.recurring ?? list.items.filter((item) => item.recurring).length,
        reminders: list.summary?.reminders ?? list.items.filter((item) => item.reminderAt).length
      })),
      dueSoon: allItems
        .filter((item) => item.dueDate)
        .filter((item) => {
          const due = new Date(item.dueDate!).getTime();
          const now = Date.now();
          return due >= now && due <= now + 3 * 24 * 60 * 60 * 1000;
        })
        .slice(0, 10),
      recentItems: allItems.slice(0, 10)
    };
  },

  async exportData(session: RequestSession, query: ExportTodoSuiteQueryInput) {
    const [lists, report] = await Promise.all([this.listLists(session), this.getSuiteReport(session)]);
    const generatedAt = new Date().toISOString();
    const rows = lists.flatMap((list) =>
      list.items.map((item) => ({
        listName: list.name,
        shared: list.isShared ? "Yes" : "No",
        title: item.title,
        status: item.status,
        priority: item.priority,
        dueDate: item.dueDate,
        recurring: item.recurring,
        reminderAt: item.reminderAt,
        labels: item.labels.join(" | "),
        description: item.description ?? ""
      }))
    );

    const summary = {
      generatedAt,
      tenantId: session.tenant.id,
      totals: report.totals
    };

    if (query.format === "json") {
      return {
        format: "json" as const,
        filename: `todo-suite-${generatedAt.slice(0, 10)}.json`,
        content: JSON.stringify(
          {
            summary,
            report,
            lists
          },
          null,
          2
        ),
        summary
      };
    }

    return {
      format: "csv" as const,
      filename: `todo-suite-${generatedAt.slice(0, 10)}.csv`,
      content: [
        ["List", "Shared", "Title", "Status", "Priority", "Due date", "Recurring", "Reminder", "Labels", "Description"].join(","),
        ...rows.map((row) =>
          [
            toCsvValue(row.listName),
            toCsvValue(row.shared),
            toCsvValue(row.title),
            toCsvValue(row.status),
            toCsvValue(row.priority),
            toCsvValue(row.dueDate),
            toCsvValue(row.recurring),
            toCsvValue(row.reminderAt),
            toCsvValue(row.labels),
            toCsvValue(row.description)
          ].join(",")
        )
      ].join("\n"),
      summary
    };
  },

  async exportList(session: RequestSession, listId: string, format: ExportTodoListQueryInput["format"]) {
    const list = await db.todoList.findFirst({
      where: { id: listId, tenantId: session.tenant.id },
      include: { items: { orderBy: { updatedAt: "desc" } } }
    });
    if (!list) throw new Error("Todo list not found.");

    const items = list.items.map(mapTodoItem);
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "todo.list.export",
        entityType: "todo_list",
        entityId: list.id,
        payload: JSON.stringify({ format, itemCount: items.length })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          list: {
            id: list.id,
            name: list.name,
            description: list.description,
            isShared: list.isShared
          },
          items
        },
        null,
        2
      );
    }

    return [
      `List: ${list.name}`,
      list.description ? `Description: ${list.description}` : null,
      `Shared: ${list.isShared ? "Yes" : "No"}`,
      "",
      ...items.map((item) =>
        [
          `${item.title} [${item.status}] (${item.priority})`,
          item.description ?? null,
          item.dueDate ? `Due: ${item.dueDate}` : null,
          item.recurring ? `Recurring: ${item.recurring}` : null,
          item.reminderAt ? `Reminder: ${item.reminderAt}` : null,
          item.labels.length ? `Labels: ${item.labels.join(", ")}` : null,
          ""
        ]
          .filter(Boolean)
          .join("\n")
      )
    ]
      .filter(Boolean)
      .join("\n");
  },

  async deleteItem(session: RequestSession, id: string) {
    const existing = await db.todoItem.findFirst({ where: { id, tenantId: session.tenant.id } });
    if (!existing) throw new Error("Todo item not found.");
    await db.todoItem.delete({ where: { id: existing.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "todo.item.delete",
        entityType: "todo_item",
        entityId: existing.id,
        payload: JSON.stringify({ listId: existing.listId })
      }
    });
  },

  async getTeamView(session: RequestSession, input: TodoTeamViewInput) {
    const where: any = {
      tenantId: session.tenant.id,
      assignedTo: input.assigneeId ? input.assigneeId : { not: null }
    };

    if (input.status !== "ALL") {
      where.status = input.status;
    }

    const items = await db.todoItem.findMany({
      where,
      include: {
        list: {
          select: { name: true }
        }
      },
      orderBy: [
        { status: "asc" },
        { dueDate: "asc" },
        { updatedAt: "desc" }
      ]
    });

    return items.map((item) => ({
      ...mapTodoItem(item),
      listName: item.list.name
    }));
  }
};
