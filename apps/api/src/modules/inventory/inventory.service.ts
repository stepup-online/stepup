import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  ExportInventoryQueryInput,
  CreateInventoryTransferInput,
  CreateInventoryItemInput,
  InventoryAvailabilityQueryInput,
  ListInventoryItemsQueryInput,
  ListInventoryReplenishmentQueryInput,
  CreateStockMovementInput,
  InventoryExecutionSweepInput,
  PurchaseReceiptInventoryItemInput
} from "./inventory.schema";

type PrismaTransaction = Parameters<typeof prisma.$transaction>[0] extends (
  tx: infer T
) => Promise<unknown>
  ? T
  : never;

function getDb(tx?: PrismaTransaction) {
  return tx ?? prisma;
}

function stringifyExportValue(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function toCsv(rows: Array<Record<string, unknown>>) {
  if (!rows.length) return "";
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((key) => set.add(key));
      return set;
    }, new Set<string>())
  );
  const escape = (value: unknown) => `"${stringifyExportValue(value).replace(/"/g, "\"\"")}"`;
  return [headers.join(","), ...rows.map((row) => headers.map((header) => escape(row[header])).join(","))].join("\n");
}

function roundMetric(value: number) {
  return Math.round(value * 100) / 100;
}

function resolveMovementDelta(movementType: string, quantity: number) {
  return movementType === "OUT" ? -quantity : quantity;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function buildInventoryExecutionControl(input: {
  currentStock: number;
  reorderLevel: number;
  safetyStock?: number;
  avgDailyOutbound?: number;
  forecastDailyDemand?: number;
  leadTimeDays?: number;
  lastCycleCountAt?: string | Date | null;
  cycleCountCadenceDays?: number;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const leadTimeDays = input.leadTimeDays ?? 7;
  const cycleCountCadenceDays = input.cycleCountCadenceDays ?? 30;
  const effectiveDailyDemand = Math.max(Number(input.avgDailyOutbound ?? 0), Number(input.forecastDailyDemand ?? 0));
  const safetyStock = Number(input.safetyStock ?? 0);
  const projectedLeadTimeDemand = effectiveDailyDemand * leadTimeDays;
  const reorderTarget = Math.max(input.reorderLevel + safetyStock, projectedLeadTimeDemand + safetyStock);
  const lastCycleCountAt = input.lastCycleCountAt ? new Date(input.lastCycleCountAt) : null;
  const nextCycleCountAt = lastCycleCountAt ? addDays(lastCycleCountAt, cycleCountCadenceDays) : now;
  const reasons: string[] = [];

  let executionStage = "HEALTHY";
  if (input.currentStock <= safetyStock && safetyStock > 0) {
    executionStage = "CYCLE_COUNT";
    reasons.push("Stock is at or below safety stock and needs count validation.");
  } else if (input.currentStock <= reorderTarget) {
    executionStage = "REPLENISH";
    reasons.push("Forecasted lead-time demand exceeds available stock cover.");
  }

  if (!lastCycleCountAt || nextCycleCountAt <= now) {
    if (executionStage === "HEALTHY") {
      executionStage = "CYCLE_COUNT";
    }
    reasons.push("Cycle count is due for this SKU.");
  }

  return {
    executionStage,
    reorderTarget: roundMetric(reorderTarget),
    nextCycleCountAt,
    reasons
  };
}

async function buildAvailabilitySnapshot(session: RequestSession, item: any, requestedQuantity?: number) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const outboundMovements = await prisma.stockMovement.findMany({
    where: {
      tenantId: session.tenant.id,
      inventoryItemId: item.id,
      movementType: { in: ["OUT", "TRANSFER"] },
      happenedAt: { gte: since }
    },
    orderBy: { happenedAt: "desc" }
  });

  const outbound30d = outboundMovements.reduce((sum, movement) => sum + movement.quantity, 0);
  const avgDailyOutbound = outbound30d / 30;
  const effectiveDailyDemand = Math.max(avgDailyOutbound, Number(item.forecastDailyDemand ?? 0));
  const daysOfCover = effectiveDailyDemand > 0 ? item.currentStock / effectiveDailyDemand : null;
  const recommendedReorderQuantity = Math.max(
    0,
    Math.ceil(Math.max((item.reorderLevel + Number(item.safetyStock ?? 0)) * 2, effectiveDailyDemand * Number(item.leadTimeDays ?? 7) + Number(item.safetyStock ?? 0)) - item.currentStock)
  );
  const projectedStock =
    requestedQuantity && Number.isFinite(requestedQuantity)
      ? item.currentStock - requestedQuantity
      : item.currentStock;

  const status =
    projectedStock < 0
      ? "SHORTAGE"
      : projectedStock <= item.reorderLevel
        ? "REPLENISH"
        : "HEALTHY";

  const recommendedAction =
    status === "SHORTAGE"
      ? "Block outbound handling and replenish before release."
      : status === "REPLENISH"
        ? "Fulfill carefully and raise a replenishment request."
        : "Stock is healthy for current outbound handling.";

  const execution = buildInventoryExecutionControl({
    currentStock: item.currentStock,
    reorderLevel: item.reorderLevel,
    safetyStock: item.safetyStock,
    avgDailyOutbound,
    forecastDailyDemand: item.forecastDailyDemand,
    leadTimeDays: item.leadTimeDays,
    lastCycleCountAt: item.lastCycleCountAt
  });

  return {
    id: item.id,
    itemId: item.id,
    name: item.name,
    sku: item.sku,
    warehouse: item.warehouse,
    currentStock: item.currentStock,
    reorderLevel: item.reorderLevel,
    requestedQuantity: requestedQuantity ?? null,
    availableToPromise: item.currentStock,
    projectedStock: roundMetric(projectedStock),
    canFulfill: requestedQuantity ? projectedStock >= 0 : true,
    shortageQuantity: projectedStock < 0 ? roundMetric(Math.abs(projectedStock)) : 0,
    outbound30d: roundMetric(outbound30d),
    avgDailyOutbound: roundMetric(avgDailyOutbound),
    forecastDailyDemand: roundMetric(Number(item.forecastDailyDemand ?? 0)),
    daysOfCover: daysOfCover === null ? null : roundMetric(daysOfCover),
    recommendedReorderQuantity,
    status,
    recommendedAction,
    safetyStock: Number(item.safetyStock ?? 0),
    leadTimeDays: Number(item.leadTimeDays ?? 7),
    reorderTarget: execution.reorderTarget,
    executionStage: item.executionStage ?? execution.executionStage,
    nextCycleCountAt: execution.nextCycleCountAt.toISOString()
  };
}

export const inventoryService = {
  async listItems(session: RequestSession, query?: ListInventoryItemsQueryInput) {
    const db = prisma;
    const page = query?.page ?? 1;
    const pageSize = query?.pageSize ?? 12;
    const items = await db.inventoryItem.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.warehouse ? { warehouse: query.warehouse } : {}),
        ...(query?.q
          ? {
              OR: [
                { sku: { contains: query.q } },
                { name: { contains: query.q } },
                { category: { contains: query.q } }
              ]
            }
          : {})
      },
      include: { movements: { orderBy: { happenedAt: "desc" }, take: 5 } },
      orderBy: { updatedAt: "desc" }
    });
    const filtered = query?.lowStockOnly
      ? items.filter((item: any) => item.currentStock <= item.reorderLevel)
      : items;
    const paged = filtered.slice((page - 1) * pageSize, page * pageSize);
    return {
      items: paged,
      meta: {
        page,
        pageSize,
        total: filtered.length,
        hasNextPage: page * pageSize < filtered.length
      }
    };
  },
  async getSummary(session: RequestSession) {
    const db = prisma;
    const items = await db.inventoryItem.findMany({ where: { tenantId: session.tenant.id } });
    const warehouses = new Set(items.map((item: any) => item.warehouse));
    return {
      totalItems: items.length,
      totalStock: items.reduce((sum: number, item: any) => sum + item.currentStock, 0),
      lowStock: items.filter((item: any) => item.currentStock <= item.reorderLevel).length,
      stockValue: items.reduce((sum: number, item: any) => sum + item.currentStock * item.unitCost, 0),
      barcodeCoverage: items.filter((item: any) => Boolean(item.barcode)).length,
      warehouseCount: warehouses.size,
      reorderCandidates: items.filter((item: any) => item.currentStock <= item.reorderLevel).length
    };
  },
  async getExecutionDrilldown(session: RequestSession) {
    const items = await prisma.inventoryItem.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });

    const drilldown = await Promise.all(
      items.map(async (item: any) => {
        const snapshot = await buildAvailabilitySnapshot(session, item);
        const execution = buildInventoryExecutionControl({
          currentStock: item.currentStock,
          reorderLevel: item.reorderLevel,
          safetyStock: item.safetyStock,
          avgDailyOutbound: snapshot.avgDailyOutbound,
          forecastDailyDemand: item.forecastDailyDemand,
          leadTimeDays: item.leadTimeDays,
          lastCycleCountAt: item.lastCycleCountAt
        });

        return {
          id: item.id,
          sku: item.sku,
          name: item.name,
          warehouse: item.warehouse,
          currentStock: item.currentStock,
          reorderLevel: item.reorderLevel,
          safetyStock: Number(item.safetyStock ?? 0),
          reorderTarget: execution.reorderTarget,
          executionStage: item.executionStage ?? execution.executionStage,
          nextCycleCountAt: execution.nextCycleCountAt.toISOString(),
          reasons: execution.reasons,
          recommendedReorderQuantity: snapshot.recommendedReorderQuantity
        };
      })
    );

    return {
      total: drilldown.length,
      replenish: drilldown.filter((item) => item.executionStage === "REPLENISH").length,
      cycleCount: drilldown.filter((item) => item.executionStage === "CYCLE_COUNT").length,
      healthy: drilldown.filter((item) => item.executionStage === "HEALTHY").length,
      items: drilldown.filter((item) => item.executionStage !== "HEALTHY" || item.reasons.length)
    };
  },
  async listWarehouses(session: RequestSession) {
    const db = prisma;
    const items = await db.inventoryItem.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ warehouse: "asc" }, { updatedAt: "desc" }]
    });

    const grouped = new Map<string, { warehouse: string; itemCount: number; totalStock: number; lowStockItems: number; stockValue: number }>();

    for (const item of items) {
      const existing = grouped.get(item.warehouse) ?? {
        warehouse: item.warehouse,
        itemCount: 0,
        totalStock: 0,
        lowStockItems: 0,
        stockValue: 0
      };
      existing.itemCount += 1;
      existing.totalStock += item.currentStock;
      existing.stockValue += item.currentStock * item.unitCost;
      if (item.currentStock <= item.reorderLevel) {
        existing.lowStockItems += 1;
      }
      grouped.set(item.warehouse, existing);
    }

    return Array.from(grouped.values());
  },
  async listReorderItems(session: RequestSession) {
    const db = prisma;
    const items = await db.inventoryItem.findMany({
      where: {
        tenantId: session.tenant.id
      },
      orderBy: [{ currentStock: "asc" }, { updatedAt: "desc" }]
    });
    return items.filter((item: any) => item.currentStock <= item.reorderLevel).slice(0, 25);
  },
  async getAvailability(
    session: RequestSession,
    inventoryItemId: string,
    query?: InventoryAvailabilityQueryInput
  ) {
    const item = await prisma.inventoryItem.findFirst({
      where: {
        id: inventoryItemId,
        tenantId: session.tenant.id
      }
    });

    if (!item) {
      throw new Error("Inventory item not found.");
    }

    return buildAvailabilitySnapshot(session, item, query?.quantity);
  },
  async listReplenishmentPlan(
    session: RequestSession,
    query?: ListInventoryReplenishmentQueryInput
  ) {
    const items = await prisma.inventoryItem.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(query?.warehouse ? { warehouse: query.warehouse } : {})
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const plan = await Promise.all(
      items.map(async (item) => {
        const snapshot = await buildAvailabilitySnapshot(session, item);
        const gap = Math.max(0, item.reorderLevel - item.currentStock);
        const urgency =
          snapshot.status === "SHORTAGE"
            ? "CRITICAL"
            : snapshot.daysOfCover !== null && snapshot.daysOfCover <= 7
              ? "HIGH"
              : snapshot.status === "REPLENISH"
                ? "MEDIUM"
                : "LOW";

        return {
          ...snapshot,
          location: item.location ?? null,
          category: item.category,
          unit: item.unit,
          reorderGap: roundMetric(gap),
          urgency
        };
      })
    );

    return plan
      .filter((item) => item.status !== "HEALTHY" || item.recommendedReorderQuantity > 0)
      .sort((left, right) => {
        const urgencyRank = { CRITICAL: 3, HIGH: 2, MEDIUM: 1, LOW: 0 };
        const rankDelta = urgencyRank[right.urgency as keyof typeof urgencyRank] - urgencyRank[left.urgency as keyof typeof urgencyRank];
        if (rankDelta !== 0) return rankDelta;
        return right.recommendedReorderQuantity - left.recommendedReorderQuantity;
      })
      .slice(0, query?.limit ?? 20);
  },
  async findByBarcode(session: RequestSession, barcode: string) {
    const db = prisma;
    const item = await db.inventoryItem.findFirst({
      where: { tenantId: session.tenant.id, barcode },
      include: { movements: { orderBy: { happenedAt: "desc" }, take: 10 } }
    });

    if (!item) {
      throw new Error("Barcode not found.");
    }

    return item;
  },
  async exportData(session: RequestSession, query: ExportInventoryQueryInput) {
    const { format, ...filters } = query;
    const [items, summary, warehouses, reorderItems] = await Promise.all([
      this.listItems(session, filters),
      this.getSummary(session),
      this.listWarehouses(session),
      this.listReorderItems(session)
    ]);

    if (format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: { summary, warehouses, reorderItems, items }
      };
    }

    const rows = items.items.map((item: any) => ({
      sku: item.sku,
      name: item.name,
      warehouse: item.warehouse,
      location: item.location ?? "",
      currentStock: item.currentStock,
      reorderLevel: item.reorderLevel,
      unitCost: item.unitCost,
      salePrice: item.salePrice,
      lowStock: item.currentStock <= item.reorderLevel,
      barcode: item.barcode ?? ""
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },
  async createItem(session: RequestSession, input: CreateInventoryItemInput) {
    const db = prisma;
    const created = await db.inventoryItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "inventory.item.create",
        entityType: "inventory_item",
        entityId: created.id
      }
    });
    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "inventory",
      sourceRef: created.id,
      title: `Inventory item added: ${created.sku}`,
      content: `${created.name} was added in ${created.warehouse} at ${created.location ?? "unknown location"} with reorder level ${created.reorderLevel}.`,
      tags: ["inventory", created.category.toLowerCase(), created.warehouse.toLowerCase()]
    });
    return created;
  },
  async ensureReceiptItem(
    session: RequestSession,
    input: {
      inventoryItemId?: string;
      inventoryItem?: PurchaseReceiptInventoryItemInput;
    },
    tx?: PrismaTransaction
  ) {
    const db = getDb(tx);

    if (input.inventoryItemId) {
      const existing = await db.inventoryItem.findFirst({
        where: {
          id: input.inventoryItemId,
          tenantId: session.tenant.id
        }
      });

      if (!existing) {
        throw new Error("Inventory item not found.");
      }

      return existing;
    }

    if (!input.inventoryItem) {
      throw new Error("Receipt line must reference or create an inventory item.");
    }

    const existingBySku = await db.inventoryItem.findFirst({
      where: {
        tenantId: session.tenant.id,
        sku: input.inventoryItem.sku
      }
    });

    if (existingBySku) {
      return existingBySku;
    }

    return db.inventoryItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input.inventoryItem
      }
    });
  },
  async createMovementRecord(
    session: RequestSession,
    input: CreateStockMovementInput,
    tx?: PrismaTransaction
  ) {
    const db = getDb(tx);
    const item = await db.inventoryItem.findFirst({
      where: { id: input.inventoryItemId, tenantId: session.tenant.id }
    });

    if (!item) {
      throw new Error("Inventory item not found.");
    }

    const delta = resolveMovementDelta(input.movementType, input.quantity);

    if (delta < 0 && item.currentStock + delta < 0) {
      throw new Error("Not enough stock to complete this outbound movement.");
    }

    const created = await db.stockMovement.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });

    const updatedItem = await db.inventoryItem.update({
      where: { id: item.id },
      data: {
        currentStock: {
          increment: delta
        }
      }
    });

    return { movement: created, item: updatedItem };
  },
  async createMovement(session: RequestSession, input: CreateStockMovementInput) {
    const { movement: created, item: updatedItem } = await this.createMovementRecord(
      session,
      input
    );

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "inventory.movement.create",
        entityType: "stock_movement",
        entityId: created.id
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "DOC",
      title: "Inventory movement recorded",
      content: `${input.movementType} movement of ${input.quantity} units for ${updatedItem.name}. New stock level: ${updatedItem.currentStock}.`,
      tags: ["inventory", "stock", input.movementType.toLowerCase()]
    });

    return created;
  },
  async transferStock(session: RequestSession, input: CreateInventoryTransferInput) {
    const source = await prisma.inventoryItem.findFirst({
      where: {
        id: input.inventoryItemId,
        tenantId: session.tenant.id
      }
    });

    if (!source) {
      throw new Error("Inventory item not found.");
    }

    if (source.warehouse === input.targetWarehouse) {
      throw new Error("Source and target warehouse cannot be the same.");
    }

    if (source.currentStock < input.quantity) {
      throw new Error("Not enough stock to transfer.");
    }

    const result = await prisma.$transaction(async (tx) => {
      const target =
        (await (tx as any).inventoryItem.findFirst({
          where: {
            tenantId: session.tenant.id,
            sku: source.sku,
            warehouse: input.targetWarehouse
          }
        })) ??
        (await (tx as any).inventoryItem.create({
          data: {
            tenantId: session.tenant.id,
            createdBy: session.user.id,
            sku: source.sku,
            // Barcode is tenant-unique in the current schema, so a warehouse clone
            // should not blindly reuse the same code.
            barcode: undefined,
            name: source.name,
            description: source.description,
            category: source.category,
            unit: source.unit,
            warehouse: input.targetWarehouse,
            location: input.targetLocation ?? source.location,
            reorderLevel: source.reorderLevel,
            unitCost: source.unitCost,
            salePrice: source.salePrice
          }
        }));

      await this.createMovementRecord(
        session,
        {
          inventoryItemId: source.id,
          movementType: "OUT",
          quantity: input.quantity,
          reference: input.reference ?? `TRANSFER-${source.sku}`,
          notes: input.notes ?? `Transferred to ${input.targetWarehouse}`
        },
        tx as never
      );

      await this.createMovementRecord(
        session,
        {
          inventoryItemId: target.id,
          movementType: "IN",
          quantity: input.quantity,
          reference: input.reference ?? `TRANSFER-${source.sku}`,
          notes: input.notes ?? `Transferred from ${source.warehouse}`
        },
        tx as never
      );

      return { sourceWarehouse: source.warehouse, targetWarehouse: target.warehouse, quantity: input.quantity, sku: source.sku };
    });

    return result;
  },
  async runExecutionSweep(session: RequestSession, input: InventoryExecutionSweepInput) {
    const items = await prisma.inventoryItem.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: { updatedAt: "desc" }
    });

    const result = {
      processed: 0,
      replenish: 0,
      cycleCount: 0,
      healthy: 0,
      items: [] as Array<{ itemId: string; executionStage: string }>
    };

    // ⚡ Bolt: Execute availability snapshots and execution sweeps in parallel chunks to avoid N+1 DB query bottleneck
    const chunkSize = 50;
    const sweepResults: Array<{ itemId: string; executionStage: string }> = [];

    for (let i = 0; i < (items as any[]).length; i += chunkSize) {
      const chunk = (items as any[]).slice(i, i + chunkSize);
      const chunkResults = await Promise.all(
        chunk.map(async (item) => {
          const snapshot = await buildAvailabilitySnapshot(session, item);
          const execution = buildInventoryExecutionControl({
            currentStock: item.currentStock,
            reorderLevel: item.reorderLevel,
            safetyStock: item.safetyStock,
            avgDailyOutbound: snapshot.avgDailyOutbound,
            forecastDailyDemand: item.forecastDailyDemand,
            leadTimeDays: item.leadTimeDays,
            lastCycleCountAt: item.lastCycleCountAt,
            cycleCountCadenceDays: input.cycleCountCadenceDays
          });

          await (prisma as any).inventoryItem.update({
            where: { id: item.id },
            data: {
              executionStage: execution.executionStage,
              nextCycleCountAt: execution.nextCycleCountAt
            }
          });

          return {
            itemId: item.id,
            executionStage: execution.executionStage
          };
        })
      );
      sweepResults.push(...chunkResults);
    }

    result.processed = sweepResults.length;
    result.items = sweepResults;

    for (const sweep of sweepResults) {
      if (sweep.executionStage === "REPLENISH") result.replenish += 1;
      if (sweep.executionStage === "CYCLE_COUNT") result.cycleCount += 1;
      if (sweep.executionStage === "HEALTHY") result.healthy += 1;
    }

    return result;
  }
};
