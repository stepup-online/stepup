import type { FastifyInstance } from "fastify";
import { requirePermission } from "../../plugins/auth";
import {
  createVaultItemSchema,
  exportVaultQuerySchema,
  shareVaultItemSchema,
  updateVaultAccessPolicySchema,
  updateVaultItemSchema,
  vaultAccessPolicySchema,
  vaultTotpSchema,
  verifyVaultTotpSchema
} from "./vault.schema";
import { vaultService } from "./vault.service";

export async function vaultRouter(server: FastifyInstance) {
  server.get("/api/v1/vault/items", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) {
      return;
    }

    const query = request.query as { category?: string; q?: string };
    return reply.send(await vaultService.listItems(request.session!, query.category, query.q));
  });

  server.get("/api/v1/vault/export", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) {
      return;
    }

    const parsed = exportVaultQuerySchema.safeParse(request.query ?? {});

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid vault export query.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await vaultService.exportData(request.session!, parsed.data));
  });

  server.post("/api/v1/vault/items", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = createVaultItemSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid vault item payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(await vaultService.createItem(request.session!, parsed.data));
  });

  server.put("/api/v1/vault/items/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    const parsed = updateVaultItemSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid vault item update.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await vaultService.updateItem(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update vault item.";
      return reply.code(message === "Vault item not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/vault/items/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) {
      return;
    }

    try {
      return reply.send(
        await vaultService.deleteItem(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete vault item.";
      return reply.code(message === "Vault item not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/vault/folders", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) {
      return;
    }

    return reply.send(await vaultService.listFolders(request.session!));
  });

  server.get("/api/v1/vault/health", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) {
      return;
    }

    return reply.send(await vaultService.getHealthCheck(request.session!));
  });

  // Sharing
  server.post("/api/v1/vault/items/:id/shares", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    const parsed = shareVaultItemSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid share payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await vaultService.shareItem(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to share vault item.";
      return reply.code(message === "Vault item not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/vault/items/:id/shares", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    try {
      return reply.send(await vaultService.listItemShares(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to list shares.";
      return reply.code(message === "Vault item not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/vault/items/:id/shares/:userId", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    try {
      return reply.send(await vaultService.revokeItemShare(request.session!, String((request.params as { id: string }).id), String((request.params as { userId: string }).userId)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revoke share.";
      return reply.code(message === "Vault item not found." ? 404 : 409).send({ message });
    }
  });

  // TOTP
  server.post("/api/v1/vault/totp", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    const parsed = vaultTotpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid TOTP payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await vaultService.createTotp(request.session!, parsed.data));
  });

  server.get("/api/v1/vault/totp", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    return reply.send(await vaultService.listTotps(request.session!));
  });

  server.get("/api/v1/vault/totp/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    try {
      return reply.send(await vaultService.getTotp(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to get TOTP.";
      return reply.code(message === "TOTP not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/vault/totp/:id/verify", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    const parsed = verifyVaultTotpSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid TOTP verify payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await vaultService.verifyTotp(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to verify TOTP.";
      return reply.code(message === "TOTP not found." ? 404 : 409).send({ message });
    }
  });

  // Access Policies
  server.get("/api/v1/vault/policies", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    return reply.send(await vaultService.listPolicies(request.session!));
  });

  server.post("/api/v1/vault/policies", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    const parsed = vaultAccessPolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid policy payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await vaultService.createPolicy(request.session!, parsed.data));
  });

  server.put("/api/v1/vault/policies/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    const parsed = updateVaultAccessPolicySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid policy update.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await vaultService.updatePolicy(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update policy.";
      return reply.code(message === "Policy not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/vault/policies/:id", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.manage"])) return;
    try {
      return reply.send(await vaultService.deletePolicy(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete policy.";
      return reply.code(message === "Policy not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/vault/policies/evaluate", async (request, reply) => {
    if (!requirePermission(request, reply, ["settings.read"])) return;
    const category = (request.query as { category?: string }).category ?? "";
    return reply.send(await vaultService.evaluatePolicy(request.session!, category));
  });
}
