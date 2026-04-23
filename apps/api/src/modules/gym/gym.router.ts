import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { createGymCheckInSchema, createGymInvoiceSchema, createGymInventorySchema, createGymMemberSchema, createGymPlanSchema, createGymSessionSchema, exportGymSuiteQuerySchema, updateGymMemberSchema, updateGymPlanSchema } from "./gym.schema";
import { gymService } from "./gym.service";

export async function gymRouter(server: FastifyInstance) {
  server.get("/api/v1/gym/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.getOpsQueue(request.session!));
  });
  server.get("/api/v1/gym/plans", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.listPlans(request.session!));
  });
  server.get("/api/v1/gym/members", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.listMembers(request.session!));
  });
  server.get("/api/v1/gym/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.getSummary(request.session!));
  });
  server.get("/api/v1/gym/members/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await gymService.getMemberReadiness(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load gym member readiness.";
      return reply.code(message === "Gym member not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/gym/plans", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymPlanSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym plan payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await gymService.createPlan(request.session!, parsed.data));
  });
  server.post("/api/v1/gym/members", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymMemberSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym member payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await gymService.createMember(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create gym member.";
      return reply.code(message === "Gym plan not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/gym/checkins", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymCheckInSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym check-in payload.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.code(201).send(await gymService.checkIn(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create gym check-in.";
      return reply.code(message === "Gym member not found." ? 404 : 409).send({ message });
    }
  });
  server.get("/api/v1/gym/plans/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await gymService.getPlanById(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load gym plan.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/gym/members/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await gymService.getMemberById(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load gym member.";
      return reply.code(404).send({ message });
    }
  });
  server.patch("/api/v1/gym/plans/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateGymPlanSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym plan update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await gymService.updatePlan(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update gym plan.";
      return reply.code(message === "Gym plan not found." ? 404 : 409).send({ message });
    }
  });
  server.patch("/api/v1/gym/members/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateGymMemberSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym member update.", errors: parsed.error.flatten().fieldErrors });
    try {
      return reply.send(await gymService.updateMember(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update gym member.";
      return reply.code(message === "Gym member not found." ? 404 : message === "Gym plan not found." ? 404 : 409).send({ message });
    }
  });
  server.post("/api/v1/gym/plans/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await gymService.duplicatePlan(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate gym plan.";
      return reply.code(404).send({ message });
    }
  });
  server.post("/api/v1/gym/members/:id/duplicate", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.code(201).send(await gymService.duplicateMember(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate gym member.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/gym/plans/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await gymService.deletePlan(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete gym plan.";
      return reply.code(404).send({ message });
    }
  });
  server.delete("/api/v1/gym/members/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      await gymService.deleteMember(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete gym member.";
      return reply.code(404).send({ message });
    }
  });
  server.get("/api/v1/gym/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportGymSuiteQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) return reply.code(400).send({ message: "Invalid export query.", errors: parsed.error.flatten().fieldErrors });
    const exported = await gymService.exportData(request.session!, parsed.data.format);
    reply.header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/plain; charset=utf-8");
    reply.header("content-disposition", `attachment; filename="${exported.filename}"`);
    return reply.send(exported.payload);
  });

  server.get("/api/v1/gym/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.listInvoices(request.session!));
  });

  server.post("/api/v1/gym/invoices", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymInvoiceSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym invoice payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await gymService.createInvoice(request.session!, parsed.data));
  });

  server.get("/api/v1/gym/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.listInventory(request.session!));
  });

  server.post("/api/v1/gym/inventory", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymInventorySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym inventory payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await gymService.createInventory(request.session!, parsed.data));
  });

  server.get("/api/v1/gym/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await gymService.listSessions(request.session!));
  });

  server.post("/api/v1/gym/sessions", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createGymSessionSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ message: "Invalid gym session payload.", errors: parsed.error.flatten().fieldErrors });
    return reply.code(201).send(await gymService.createSession(request.session!, parsed.data));
  });
}
