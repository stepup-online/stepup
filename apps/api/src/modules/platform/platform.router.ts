import type { FastifyInstance } from "fastify";
import { platformService } from "./platform.service";

export async function platformRouter(server: FastifyInstance) {
  server.get("/health", async () => ({
    status: "ok",
    service: "stepup-api",
    timestamp: new Date().toISOString()
  }));

  server.get("/ready", async () => ({
    status: "ready",
    service: "stepup-api",
    timestamp: new Date().toISOString()
  }));

  server.get("/api/v1/platform/registry", async () =>
    platformService.getRegistry()
  );

  server.get("/api/v1/platform/queues", async () =>
    platformService.getQueueStatus()
  );

  server.get<{ Params: { slug: string } }>(
    "/api/v1/platform/apps/:slug",
    async (request, reply) => {
      const app = platformService.getApp(request.params.slug);

      if (!app) {
        return reply.code(404).send({
          message: `Unknown StepUp app: ${request.params.slug}`
        });
      }

      return app;
    }
  );
}
