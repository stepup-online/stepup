import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createProjectAttachmentSchema,
  createProjectSchema,
  scheduleProjectTaskSchema,
  createTaskSchema,
  exportProjectsQuerySchema,
  listProjectsQuerySchema,
  updateProjectSchema,
  updateTaskSchema
} from "./projects.schema";
import { projectsService } from "./projects.service";

export async function projectsRouter(server: FastifyInstance) {
  server.get("/api/v1/projects/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await projectsService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/projects/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportProjectsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid projects export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await projectsService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/projects/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await projectsService.getSummary(request.session!));
  });

  server.get("/api/v1/projects/resource-plan", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await projectsService.getResourcePlan(request.session!));
  });

  server.get("/api/v1/projects", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listProjectsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid project list query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    const result = await projectsService.listProjects(request.session!, parsed.data);
    return reply.send(result);
  });

  server.get("/api/v1/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getProjectDetail(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/projects/:id/activity", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getProjectActivity(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project activity.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/projects/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getProjectReport(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project report.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/projects/:id/time-summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getProjectTimeSummary(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project time summary.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/projects/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getProjectReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project readiness.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/projects/:id/attachments", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.listProjectAttachments(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project attachments.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/projects/:id/planning-automation", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.getPlanningAutomation(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load project planning automation.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/projects", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createProjectSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid project payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await projectsService.createProject(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create project.";
      return reply.code(409).send({ message });
    }
  });

  server.patch("/api/v1/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateProjectSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid project update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await projectsService.updateProject(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/projects/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await projectsService.deleteProject(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/projects/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.code(201).send(
        await projectsService.duplicateProject(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/projects/:id/attachments", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createProjectAttachmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid project attachment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await projectsService.createProjectAttachment(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create project attachment.";
      const code = message === "Project not found." || message === "Task not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/projects/:id/archive", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.archiveProject(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to archive project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/projects/:id/restore", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await projectsService.restoreProject(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to restore project.";
      return reply.code(message === "Project not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/projects/tasks", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createTaskSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid task payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await projectsService.createTask(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create task.";
      const code = message === "Project not found." || message === "Assignee not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.put("/api/v1/projects/tasks/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateTaskSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid task update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await projectsService.updateTask(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update task.";
      const code = message === "Task not found." || message === "Assignee not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.post("/api/v1/projects/tasks/:id/schedule", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = scheduleProjectTaskSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid task scheduling payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await projectsService.scheduleTaskOnCalendar(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to schedule project task.";
      const code = message === "Task not found." ? 404 : 409;
      return reply.code(code).send({ message });
    }
  });

  server.delete("/api/v1/projects/tasks/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      await projectsService.deleteTask(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete task.";
      return reply.code(message === "Task not found." ? 404 : 409).send({ message });
    }
  });
}
