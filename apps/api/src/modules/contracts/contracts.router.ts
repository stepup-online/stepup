import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import { createContractSchema, updateContractSchema } from "./contracts.schema";
import { contractsService } from "./contracts.service";

export async function contractsRouter(server: FastifyInstance) {
  server.get("/api/v1/contracts", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    try {
      const contracts = await contractsService.listContracts(request.session!);
      return reply.send({ items: contracts });
    } catch (error) {
      return reply.code(500).send({
        message: error instanceof Error ? error.message : "Failed to fetch contracts."
      });
    }
  });

  server.get("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    try {
      const contract = await contractsService.getContract(
        request.session!,
        (request.params as { id: string }).id
      );
      return reply.send(contract);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch contract.";
      return reply.code(message === "Contract not found." ? 404 : 500).send({ message });
    }
  });

  server.post("/api/v1/contracts", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    const parsed = createContractSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid contract payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const created = await contractsService.createContract(request.session!, parsed.data);
      return reply.code(201).send(created);
    } catch (error) {
      return reply.code(500).send({
        message: error instanceof Error ? error.message : "Failed to create contract."
      });
    }
  });

  server.patch("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    const parsed = updateContractSchema.safeParse(request.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid contract payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      const updated = await contractsService.updateContract(
        request.session!,
        (request.params as { id: string }).id,
        parsed.data
      );
      return reply.send(updated);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update contract.";
      return reply.code(message === "Contract not found." ? 404 : 500).send({ message });
    }
  });

  server.delete("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) return;

    try {
      await contractsService.deleteContract(
        request.session!,
        (request.params as { id: string }).id
      );
      return reply.send({ success: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete contract.";
      return reply.code(message === "Contract not found." ? 404 : 500).send({ message });
    }
  });
}
