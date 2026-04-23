import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createRealEstateLeadSchema,
  createRealEstateListingSchema,
  createRealEstateVisitSchema,
  updateRealEstateVisitStatusSchema
} from "./real-estate.schema";
import { realEstateService } from "./real-estate.service";

export async function realEstateRouter(server: FastifyInstance) {
  server.get("/api/v1/real-estate/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await realEstateService.getOpsQueue(request.session!));
  });

  server.get("/api/v1/real-estate/listings", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await realEstateService.listListings(request.session!));
  });

  server.get("/api/v1/real-estate/leads", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await realEstateService.listLeads(request.session!));
  });

  server.get("/api/v1/real-estate/visits", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await realEstateService.listVisits(request.session!));
  });

  server.get("/api/v1/real-estate/summary", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await realEstateService.getSummary(request.session!));
  });

  server.get("/api/v1/real-estate/visits/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(
        await realEstateService.getVisitReadiness(
          request.session!,
          String((request.params as { id?: string }).id ?? "")
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load real estate visit readiness.";
      return reply.code(message === "Real estate visit not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/real-estate/listings", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRealEstateListingSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid real estate listing payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    return reply.code(201).send(await realEstateService.createListing(request.session!, parsed.data));
  });

  server.post("/api/v1/real-estate/leads", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRealEstateLeadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid real estate lead payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await realEstateService.createLead(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create real estate lead.";
      return reply.code(message === "Real estate listing not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/real-estate/visits", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createRealEstateVisitSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid real estate visit payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.code(201).send(await realEstateService.createVisit(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create real estate visit.";
      return reply
        .code(
          message === "Real estate listing not found." || message === "Real estate lead not found."
            ? 404
            : 409
        )
        .send({ message });
    }
  });

  server.patch("/api/v1/real-estate/visits/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = updateRealEstateVisitStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid real estate visit status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }
    try {
      return reply.send(
        await realEstateService.updateVisitStatus(
          request.session!,
          String((request.params as { id?: string }).id ?? ""),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update real estate visit.";
      return reply.code(message === "Real estate visit not found." ? 404 : 409).send({ message });
    }
  });
}
