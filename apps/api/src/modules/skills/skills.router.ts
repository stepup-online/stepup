import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { executeSkillSchema, listSkillsQuerySchema } from "./skills.schema";
import { skillsService } from "./skills.service";

export async function skillsRouter(server: FastifyInstance) {
  server.get("/api/v1/skills", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = listSkillsQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid skills query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(skillsService.listSkills(parsed.data));
  });

  server.post("/api/v1/skills/execute", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = executeSkillSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid execute skill payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const result = await skillsService.executeSkill(parsed.data);
      return reply.send(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to execute skill.";
      return reply.code(400).send({ message });
    }
  });

  server.get("/api/v1/skills/:id/history", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const { id } = request.params as { id: string };
    const history = skillsService.getHistory(id);
    return reply.send({ skillName: id, history });
  });
}
