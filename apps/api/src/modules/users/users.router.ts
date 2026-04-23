import type { FastifyInstance } from "fastify";
import { requirePermission } from "../../plugins/auth";
import { createUserSchema, updateUserSchema } from "./users.schema";
import { usersService } from "./users.service";

export async function usersRouter(server: FastifyInstance) {
  server.get("/api/v1/users", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.read"])) {
      return;
    }

    const result = await usersService.listUsers(request.session!);
    return reply.send(result);
  });

  server.post("/api/v1/users", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.manage"])) {
      return;
    }

    const parsed = createUserSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid user payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const created = await usersService.createUser(request.session!, parsed.data);
      return reply.code(201).send(created);
    } catch (error) {
      return reply.code(409).send({
        message: error instanceof Error ? error.message : "Unable to create user."
      });
    }
  });

  server.put("/api/v1/users/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["users.manage"])) {
      return;
    }

    const parsed = updateUserSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid user update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const updated = await usersService.updateUser(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data
      );

      return reply.send(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update user.";
      const statusCode = message === "User not found." ? 404 : 409;
      return reply.code(statusCode).send({ message });
    }
  });
}
