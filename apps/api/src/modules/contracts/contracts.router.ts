import { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireSession } from "../../plugins/auth.js";
import { contractsService } from "./contracts.service.js";
import { createContractSchema, updateContractSchema } from "./contracts.schema.js";

export async function contractsRouter(server: FastifyInstance) {
  server.post(
    "/api/v1/contracts",
    {
      schema: {
        tags: ["contracts"],
        summary: "Create a contract",
        body: createContractSchema,
      },
    },
    async (request: any, reply: any) => {
      if (!requireSession(request, reply)) return;
      const contract = await contractsService.createContract(request.session!.tenant.id, request.body);
      return reply.status(201).send(contract);
    }
  );

  server.get(
    "/api/v1/contracts",
    {
      schema: {
        tags: ["contracts"],
        summary: "List contracts",
        querystring: z.object({
          page: z.coerce.number().min(1).default(1),
          limit: z.coerce.number().min(1).max(100).default(50),
        }),
      },
    },
    async (request: any, reply: any) => {
      if (!requireSession(request, reply)) return;
      const { page, limit } = request.query;
      const skip = (page - 1) * limit;
      const result = await contractsService.getContracts(request.session!.tenant.id, skip, limit);
      return reply.send(result);
    }
  );

  server.get(
    "/api/v1/contracts/:contractId",
    {
      schema: {
        tags: ["contracts"],
        summary: "Get a contract",
        params: z.object({
          contractId: z.string(),
        }),
      },
    },
    async (request: any, reply: any) => {
      if (!requireSession(request, reply)) return;
      const contract = await contractsService.getContractById(request.session!.tenant.id, request.params.contractId);
      if (!contract) {
        return reply.status(404).send({ error: "Contract not found" });
      }
      return reply.send(contract);
    }
  );

  server.patch(
    "/api/v1/contracts/:contractId",
    {
      schema: {
        tags: ["contracts"],
        summary: "Update a contract",
        params: z.object({
          contractId: z.string(),
        }),
        body: updateContractSchema,
      },
    },
    async (request: any, reply: any) => {
      if (!requireSession(request, reply)) return;
      const contract = await contractsService.updateContract(request.session!.tenant.id, request.params.contractId, request.body);
      return reply.send(contract);
    }
  );

  server.delete(
    "/api/v1/contracts/:contractId",
    {
      schema: {
        tags: ["contracts"],
        summary: "Delete a contract",
        params: z.object({
          contractId: z.string(),
        }),
      },
    },
    async (request: any, reply: any) => {
      if (!requireSession(request, reply)) return;
      await contractsService.deleteContract(request.session!.tenant.id, request.params.contractId);
      return reply.status(204).send();
    }
  );
}
