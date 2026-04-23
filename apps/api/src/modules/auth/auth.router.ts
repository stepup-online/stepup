import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { env } from "../../config/env";
import { authService } from "./auth.service";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema
} from "./auth.schema";

const unauthorized = (reply: FastifyReply, message: string) =>
  reply.code(401).send({ message });

async function getBearerSession(request: FastifyRequest, reply: FastifyReply) {
  const authHeader = request.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return unauthorized(reply, "Missing bearer token.");
  }

  const token = authHeader.slice("Bearer ".length).trim();

  try {
    return await authService.getSessionFromToken(token);
  } catch (error) {
    return unauthorized(
      reply,
      error instanceof Error ? error.message : "Invalid session."
    );
  }
}

export async function authRouter(server: FastifyInstance) {
  const authRateLimit = {
    max: env.SENSITIVE_RATE_LIMIT_MAX,
    timeWindow: env.SENSITIVE_RATE_LIMIT_WINDOW
  };

  server.post(
    "/api/v1/auth/register",
    {
      config: {
        rateLimit: authRateLimit,
        zodSchema: registerSchema
      }
    },
    async (request, reply) => {
      try {
        const result = await authService.register(request.body as any, {
          userAgent: request.headers["user-agent"],
          ipAddress: request.ip
        });

        return reply.code(201).send(result);
      } catch (error) {
        return reply.code(409).send({
          message: error instanceof Error ? error.message : "Registration failed."
        });
      }
    }
  );

  server.post(
    "/api/v1/auth/login",
    {
      config: {
        rateLimit: authRateLimit,
        zodSchema: loginSchema
      }
    },
    async (request, reply) => {
      try {
        const result = await authService.login(request.body as any, {
          userAgent: request.headers["user-agent"],
          ipAddress: request.ip
        });

        return reply.send(result);
      } catch (error) {
        return reply.code(401).send({
          message: error instanceof Error ? error.message : "Login failed."
        });
      }
    }
  );

  server.post(
    "/api/v1/auth/forgot-password",
    {
      config: {
        rateLimit: authRateLimit,
        zodSchema: forgotPasswordSchema
      }
    },
    async (request, reply) => {
      await authService.requestPasswordReset(request.body as any);
      return reply.send({
        accepted: true,
        message: "If the account exists, a reset link will be sent."
      });
    }
  );

  server.post(
    "/api/v1/auth/reset-password",
    {
      config: {
        rateLimit: authRateLimit,
        zodSchema: resetPasswordSchema
      }
    },
    async (request, reply) => {
      try {
        return reply.send(await authService.resetPassword(request.body as any));
      } catch (error) {
        return reply.code(400).send({
          message: error instanceof Error ? error.message : "Unable to reset password."
        });
      }
    }
  );

  server.get(
    "/api/v1/auth/me",
    {
      config: { skipBodyValidation: true }
    },
    async (request, reply) => {
      const session = await getBearerSession(request, reply);

      if (!session || reply.sent) {
        return;
      }

      return reply.send(session);
    }
  );

  server.post(
    "/api/v1/auth/logout",
    {
      config: { skipBodyValidation: true }
    },
    async (request, reply) => {
      const authHeader = request.headers.authorization;

      if (!authHeader?.startsWith("Bearer ")) {
        return unauthorized(reply, "Missing bearer token.");
      }

      try {
        await authService.revokeSession(authHeader.slice("Bearer ".length).trim());
        return reply.code(204).send();
      } catch (error) {
        return unauthorized(
          reply,
          error instanceof Error ? error.message : "Invalid session."
        );
      }
    }
  );
}
