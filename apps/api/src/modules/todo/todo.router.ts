import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createTodoItemSchema,
  createTodoListSchema,
  exportTodoListQuerySchema,
  exportTodoSuiteQuerySchema,
  updateTodoItemSchema,
  todoTeamViewSchema
} from "./todo.schema";
import { todoService } from "./todo.service";

export async function todoRouter(server: FastifyInstance) {
  server.get("/api/v1/todo/lists", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await todoService.listLists(request.session!));
  });
  server.get("/api/v1/todo/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await todoService.getSuiteReport(request.session!));
  });
  server.get("/api/v1/todo/team", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = todoTeamViewSchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid team view query.", errors: parsed.error.flatten().fieldErrors });
    return reply.send(await todoService.getTeamView(request.session!, parsed.data));
  });
  server.get("/api/v1/todo/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportTodoSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid todo suite export query.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.send(await todoService.exportData(request.session!, parsed.data));
  });
  server.get("/api/v1/todo/lists/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await todoService.getListReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load todo report.";
      return reply.code(message === "Todo list not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/todo/lists/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportTodoListQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid todo export query.", errors: parsed.error.flatten().fieldErrors });
    try {
      const body = await todoService.exportList(request.session!, String((request.params as { id: string }).id), parsed.data.format);
      return reply
        .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8")
        .header("content-disposition", `attachment; filename="stepup-todo-list.${parsed.data.format}"`)
        .send(body);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export todo list.";
      return reply.code(message === "Todo list not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/todo/lists", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createTodoListSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid todo list payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await todoService.createList(request.session!, parsed.data));
  });
  server.post("/api/v1/todo/items", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createTodoItemSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid todo item payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await todoService.createItem(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create todo item.";
      return reply.code(message === "Todo list not found." ? 404 : 409).send({ message });
    }
  });
  server.put("/api/v1/todo/items/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateTodoItemSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid todo item update payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await todoService.updateItem(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update todo item.";
      return reply.code(message === "Todo item not found." ? 404 : 409).send({ message });
    }
  });
  server.delete("/api/v1/todo/items/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await todoService.deleteItem(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete todo item.";
      return reply.code(message === "Todo item not found." ? 404 : 409).send({ message });
    }
  });
}
