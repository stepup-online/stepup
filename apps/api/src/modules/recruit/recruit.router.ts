import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createCandidateSchema,
  createJobSchema,
  exportRecruitPipelineQuerySchema,
  parseCandidateResumeSchema,
  scheduleInterviewSchema,
  syncJobSourcesSchema,
  updateCandidateOfferSchema,
  updateCandidateScorecardSchema,
  updateCandidateStageSchema,
  updateJobStatusSchema
} from "./recruit.schema";
import { recruitService } from "./recruit.service";

export async function recruitRouter(server: FastifyInstance) {
  server.get("/api/v1/recruit/pipeline", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const query = request.query as { q?: string; stage?: string; status?: string };
    return reply.send(await recruitService.listPipeline(request.session!, query));
  });

  server.get("/api/v1/recruit/hiring-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    return reply.send(await recruitService.getHiringQueue(request.session!));
  });

  server.get("/api/v1/recruit/pipeline/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = exportRecruitPipelineQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid recruit export query.", errors: parsed.error.flatten().fieldErrors });
    }
    const content = await recruitService.exportPipeline(request.session!, parsed.data.format);
    return reply
      .header("content-type", parsed.data.format === "json" ? "application/json; charset=utf-8" : "text/csv; charset=utf-8")
      .header("content-disposition", `attachment; filename="stepup-recruit.${parsed.data.format}"`)
      .send(content);
  });

  server.get("/api/v1/recruit/jobs/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    try {
      return reply.send(await recruitService.getJobReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load recruit job report.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/recruit/jobs/:id/duplicate", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      return reply.code(201).send(await recruitService.duplicateJob(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate job.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/recruit/jobs", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = createJobSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid job payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await recruitService.createJob(request.session!, parsed.data));
  });

  server.post("/api/v1/recruit/candidates", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }
    const parsed = createCandidateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid candidate payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await recruitService.createCandidate(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create candidate.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/candidates/:id/stage", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateCandidateStageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid candidate stage payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.updateCandidateStage(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update candidate stage.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/candidates/:id/interview", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = scheduleInterviewSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid interview payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.scheduleInterview(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to schedule interview.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/candidates/:id/resume", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = parseCandidateResumeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid resume payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.parseCandidateResume(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to parse candidate resume.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/candidates/:id/scorecard", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateCandidateScorecardSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid scorecard payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.updateCandidateScorecard(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update scorecard.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/candidates/:id/offer", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateCandidateOfferSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid offer payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.updateCandidateOffer(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update offer.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/recruit/candidates/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      await recruitService.deleteCandidate(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete candidate.";
      return reply.code(message === "Candidate not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/recruit/jobs/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    try {
      await recruitService.deleteJob(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete job.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/jobs/:id/status", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = updateJobStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid job status payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.updateJobStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update job status.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/recruit/jobs/:id/source-sync", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }
    const parsed = syncJobSourcesSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid source sync payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await recruitService.syncJobSources(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to sync job sources.";
      return reply.code(message === "Job not found." ? 404 : 409).send({ message });
    }
  });
}
