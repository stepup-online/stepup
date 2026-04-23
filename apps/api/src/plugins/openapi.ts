import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance, FastifySchema, RouteOptions } from "fastify";
import { env } from "../config/env";

function toTitleCase(value: string) {
  return value
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function inferTag(url: string) {
  const segments = url.split("/").filter(Boolean);

  if (segments[0] === "api" && segments[1] === "v1" && segments[2]) {
    return toTitleCase(segments[2]);
  }

  return "Platform";
}

function isPublicAuthRoute(url: string) {
  return url === "/api/v1/auth/login" || url === "/api/v1/auth/register";
}

function ensureRouteSchema(routeOptions: RouteOptions) {
  const currentSchema = (routeOptions.schema ?? {}) as FastifySchema & {
    tags?: string[];
    summary?: string;
    security?: Array<Record<string, string[]>>;
  };

  if (routeOptions.url.startsWith("/api/")) {
    if (!currentSchema.tags?.length) {
      currentSchema.tags = [inferTag(routeOptions.url)];
    }

    if (!currentSchema.summary) {
      currentSchema.summary = `${routeOptions.method} ${routeOptions.url}`;
    }

    if (!isPublicAuthRoute(routeOptions.url) && !currentSchema.security) {
      currentSchema.security = [{ bearerAuth: [] }];
    }
  }

  routeOptions.schema = currentSchema;
}

export async function registerOpenApi(server: FastifyInstance) {
  server.addHook("onRoute", (routeOptions) => {
    ensureRouteSchema(routeOptions);
  });

  await server.register(swagger, {
    openapi: {
      info: {
        title: "StepUp API",
        description:
          "Tenant-scoped business OS API for workspace, finance, operations, collaboration, and platform modules.",
        version: "0.1.0"
      },
      servers: [
        {
          url: `${env.APP_ORIGIN.replace(/:\d+$/, ":4000")}`,
          description: "Configured app origin"
        },
        {
          url: "http://localhost:4000",
          description: "Local API"
        }
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT"
          }
        }
      }
    }
  });

  await server.register(swaggerUi, {
    routePrefix: "/api/docs",
    uiConfig: {
      docExpansion: "list",
      deepLinking: true
    },
    staticCSP: true
  });

  server.get("/api/openapi.json", async (_request, reply) => {
    return reply.send(server.swagger());
  });
}
