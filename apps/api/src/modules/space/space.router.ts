import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  banMemberSchema,
  createCommentSchema,
  createKudosSchema,
  createPostSchema,
  createSpaceSchema,
  exportSpaceQuerySchema,
  leaveMembershipSchema,
  moderatePostSchema,
  reactToPostSchema,
  spaceOpsQuerySchema,
  spaceAnalyticsQuerySchema,
  spaceMonetizationQuerySchema,
  voteOnPollSchema,
  requestMembershipSchema,
  reviewMembershipSchema,
  updateMembershipRoleSchema,
  shareEventToSpaceSchema,
  reportPostSchema,
  reviewReportSchema
} from "./space.schema";
import { spaceService } from "./space.service";

export async function spaceRouter(server: FastifyInstance) {
  server.get("/api/v1/space/ops-queue", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = spaceOpsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid space ops query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await spaceService.getOpsQueue(request.session!, parsed.data.spaceId));
  });

  server.get("/api/v1/space/spaces/:id/readiness", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await spaceService.getSpaceReadiness(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load space readiness.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/space/export", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = exportSpaceQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid space export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await spaceService.exportData(request.session!, parsed.data));
  });

  server.get("/api/v1/space/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = spaceAnalyticsQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid space analytics query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await spaceService.getSpaceAnalytics(request.session!, parsed.data));
  });

  server.get("/api/v1/space/monetization", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = spaceMonetizationQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid space monetization query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await spaceService.getSpaceMonetization(request.session!, parsed.data));
  });

  server.get("/api/v1/space/spaces/:id/analytics", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await spaceService.getSpaceAnalytics(request.session!, {
          spaceId: String((request.params as { id: string }).id)
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load space analytics.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/space/spaces/:id/monetization", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await spaceService.getSpaceMonetization(request.session!, {
          spaceId: String((request.params as { id: string }).id)
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load space monetization.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/space/directory", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await spaceService.listDirectory(request.session!));
  });

  server.get("/api/v1/space/onboarding", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await spaceService.getOnboardingSummary(request.session!));
  });

  server.get("/api/v1/space/org-chart", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await spaceService.getOrgChart(request.session!));
  });

  server.get("/api/v1/space/spaces", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await spaceService.listSpaces(request.session!));
  });

  server.get("/api/v1/space/spaces/:id/members", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await spaceService.listMembers(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load members.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/spaces/:id/join", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = requestMembershipSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid membership request payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await spaceService.joinSpace(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to join space.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/space/spaces/:id/membership", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = leaveMembershipSchema.safeParse(request.body ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid membership leave payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.leaveSpace(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to leave space.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/space/members/:id/role", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = updateMembershipRoleSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid membership role payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.updateMembershipRole(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update membership role.";
      return reply.code(message === "Membership not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/space/bans/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    try {
      return reply.send(
        await spaceService.unbanMember(request.session!, String((request.params as { id: string }).id))
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to remove ban.";
      return reply.code(message === "Ban not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/spaces", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = createSpaceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid space payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await spaceService.createSpace(request.session!, parsed.data));
    } catch (error) {
      return reply.code(409).send({
        message: error instanceof Error ? error.message : "Unable to create space."
      });
    }
  });

  server.get("/api/v1/space/feed", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const query = request.query as {
      spaceId?: string;
      q?: string;
      announcementsOnly?: string;
    };

    try {
      return reply.send(
        await spaceService.getFeed(request.session!, {
          spaceId: query.spaceId,
          query: query.q,
          announcementsOnly: query.announcementsOnly === "true"
        })
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load feed.";
      return reply.code(message.includes("Join this private space") ? 403 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createPostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid post payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await spaceService.createPost(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create post.";
      return reply.code(message === "Space not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts/:id/comments", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createCommentSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid comment payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply
        .code(201)
        .send(
          await spaceService.addComment(
            request.session!,
            String((request.params as { id: string }).id),
            parsed.data
          )
        );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to add comment.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts/:id/reactions", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = reactToPostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid reaction payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.reactToPost(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to react to post.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts/:id/poll-votes", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = voteOnPollSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid poll vote payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await (spaceService as typeof spaceService & {
          voteOnPoll: (typeof spaceService extends { voteOnPoll: infer T } ? T : never);
        }).voteOnPoll(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record poll vote.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts/:id/acknowledge", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await spaceService.acknowledgePost(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to acknowledge post.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/posts/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = reportPostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await spaceService.reportPost(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to report post.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/space/posts/:id/moderation", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = moderatePostSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid moderation payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.moderatePost(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to moderate post.";
      return reply.code(message === "Post not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/space/spaces/:id/bans", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = banMemberSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid ban payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await spaceService.banMember(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to ban member.";
      return reply.code(
        message === "Space not found." || message === "Target user not found." ? 404 : 409
      ).send({ message });
    }
  });

  server.post("/api/v1/space/spaces/:id/share-event", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = shareEventToSpaceSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid event share payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(
        await spaceService.shareEventToSpace(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to share event.";
      return reply.code(message === "Space not found." || message === "Event not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/space/members/:id/review", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = reviewMembershipSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid membership review payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.reviewMembership(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to review membership.";
      return reply.code(message === "Membership not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/space/moderation", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const query = request.query as { spaceId?: string };
    return reply.send(await spaceService.getModerationDashboard(request.session!, query.spaceId));
  });

  server.put("/api/v1/space/reports/:id/review", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) {
      return;
    }

    const parsed = reviewReportSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid report review payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await spaceService.reviewReport(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to review report.";
      return reply.code(message === "Report not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/space/kudos", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    return reply.send(await spaceService.listKudos(request.session!));
  });

  server.post("/api/v1/space/kudos", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createKudosSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid kudos payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.code(201).send(await spaceService.createKudos(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send kudos.";
      return reply.code(message === "Target user not found." ? 404 : 409).send({ message });
    }
  });
}
