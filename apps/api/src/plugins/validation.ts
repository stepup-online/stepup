import type { FastifyInstance } from "fastify";
import type { ZodSchema } from "zod";
import { env } from "../config/env";

export async function registerValidation(server: FastifyInstance) {
  server.addHook("preHandler", async (request, reply) => {
    const config = (request.routeOptions?.config ?? {}) as unknown as Record<
      string,
      unknown
    >;
    const schema = config.zodSchema as ZodSchema | undefined;

    if (!schema) {
      return;
    }

    if (request.body === undefined || request.body === null) {
      return reply.code(400).send({
        message: "Request body is required.",
      });
    }

    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Validation failed.",
        errors: parsed.error.flatten().fieldErrors,
      });
    }

    (request as any).body = parsed.data;
  });

  server.addHook("onRoute", (routeOptions) => {
    const methods = Array.isArray(routeOptions.method)
      ? routeOptions.method
      : [routeOptions.method];

    const isMutating = methods.some((m) =>
      ["POST", "PUT", "PATCH"].includes(m),
    );
    if (!isMutating) {
      return;
    }

    const config = (routeOptions.config ?? {}) as unknown as Record<
      string,
      unknown
    >;
    if (!config.zodSchema && !config.skipBodyValidation) {
      if (env.NODE_ENV === "production") {
        server.log.warn(
          `Production hardening: mutating route ${String(routeOptions.url)} lacks a Zod body validation schema.`,
        );
      }
    }
  });
}
