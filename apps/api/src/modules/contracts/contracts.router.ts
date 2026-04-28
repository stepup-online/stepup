import type { FastifyInstance } from "fastify";
import { requireSession } from "../../plugins/auth";
import {
  createContractSchema,
  queryContractsSchema,
  updateContractSchema
} from "./contracts.schema";
import { contractsService } from "./contracts.service";

export async function contractsRouter(server: FastifyInstance) {
  server.get("/api/v1/contracts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = queryContractsSchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid query parameters.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.send(await contractsService.listContracts(request.session!, parsed.data));
  });

  server.get("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await contractsService.getContract(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load contract.";
      return reply.code(message === "Contract not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/contracts", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = createContractSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid contract payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    return reply.code(201).send(
      await contractsService.createContract(request.session!, parsed.data)
    );
  });

  server.put("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    const parsed = updateContractSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid update payload.",
        errors: parsed.error.flatten().fieldErrors
      });
    }

    try {
      return reply.send(
        await contractsService.updateContract(
          request.session!,
          String((request.params as { id: string }).id),
          parsed.data
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update contract.";
      return reply.code(message === "Contract not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/contracts/:id", async (request, reply) => {
    if (!requireSession(request, reply)) {
      return;
    }

    try {
      return reply.send(
        await contractsService.deleteContract(
          request.session!,
          String((request.params as { id: string }).id)
        )
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete contract.";
      return reply.code(message === "Contract not found." ? 404 : 409).send({ message });
    }
  });
}
