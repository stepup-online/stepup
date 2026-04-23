import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createSocialMediaAccountSchema,
  createSocialMediaCampaignSchema,
  createSocialMediaPostSchema,
  exportSocialMediaQuerySchema,
  listSocialMediaCalendarQuerySchema,
  socialMediaOpsQueueQuerySchema,
  updateSocialMediaPostSchema,
  updateSocialMediaPostStatusSchema
} from "./social-media.schema";
import { socialMediaService } from "./social-media.service";

export async function socialMediaRouter(server: FastifyInstance) {
  server.get("/api/v1/social-media/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportSocialMediaQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await socialMediaService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/social-media/summary", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await socialMediaService.getSummary(request.session!));
  });

  server.get("/api/v1/social-media/ops-queue", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = socialMediaOpsQueueQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media ops queue query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await socialMediaService.getOpsQueue(request.session!, parsed.data));
  });

  server.get("/api/v1/social-media/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await socialMediaService.listAccounts(request.session!));
  });

  server.get("/api/v1/social-media/posts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await socialMediaService.listPosts(request.session!));
  });

  server.post("/api/v1/social-media/accounts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSocialMediaAccountSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media account payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await socialMediaService.createAccount(request.session!, parsed.data));
  });

  server.post("/api/v1/social-media/posts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createSocialMediaPostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media post payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await socialMediaService.createPost(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create social media post.";
      return reply.code(message === "Social media account not found." ? 404 : 409).send({ message });
    }
  });

  server.patch("/api/v1/social-media/posts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSocialMediaPostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media post update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await socialMediaService.updatePost(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update social media post.";
      return reply.code(message === "Social media post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/social-media/posts/:id/status", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateSocialMediaPostStatusSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid social media status payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await socialMediaService.updatePostStatus(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update social media status.";
      return reply.code(message === "Social media post not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/social-media/posts/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await socialMediaService.getReadiness(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load social media readiness.";
      return reply.code(message === "Social media post not found." ? 404 : 409).send({ message });
    }
  });
}
