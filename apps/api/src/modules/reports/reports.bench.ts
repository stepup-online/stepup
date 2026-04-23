import { prisma as db } from "./apps/api/src/lib/prisma.ts"
import { performance } from "perf_hooks";

async function runBaseline() {
    const tenants = 5;
    const reportsPerTenant = 200;

    // We simulate creating 100 reports.
    console.log("Mocking grouped map...");
    const grouped = new Map<string, Array<any>>();
    for(let i = 0; i < tenants; i++) {
        const tenantId = `tenant_${i}`;
        const reports = [];
        for(let j = 0; j < reportsPerTenant; j++) {
            reports.push({
                id: `report_${i}_${j}`,
                tenantId: tenantId,
                name: `Report ${i}-${j}`
            });
        }
        grouped.set(tenantId, reports);
    }

    // Create some runs to simulate matches
    console.log("Emptying runs...");
    await db.reportRun.deleteMany({});
    await db.reportDefinition.deleteMany({});
    await db.user.deleteMany({});
    await db.tenant.deleteMany({});

    console.log("Inserting runs...");
    for(let i=0; i<tenants; i++) {
        await db.tenant.create({ data: { id: `tenant_${i}`, name: `tenant_${i}`, slug: `tenant_${i}` } });
        await db.user.create({ data: { id: `user_${i}`, tenantId: `tenant_${i}`, fullName: 't', email: `test_${i}@test.com`, role: 'OWNER', passwordHash: 'test' } });
        for(let j=0; j<reportsPerTenant; j++) {
            await db.reportDefinition.create({
                data: {
                    id: `report_${i}_${j}`,
                    tenantId: `tenant_${i}`,
                    name: `Report ${i}-${j}`,
                    createdBy: `user_${i}`,
                    format: 'PDF',
                    schedule: 'DAILY',
                    definition: '{}'
                }
            })
            if (j < 100) {
                await db.reportRun.create({
                    data: {
                        tenantId: `tenant_${i}`,
                        reportId: `report_${i}_${j}`,
                        status: "QUEUED",
                        outputFormat: "PDF",
                    }
                });
            }
        }
    }

    console.log("Running baseline measurement...");
    const start = performance.now();
    let queued = 0;

    for (const [tenantId, tenantReports] of grouped.entries()) {
      for (const report of tenantReports) {
        const existingActiveRun = await db.reportRun.findFirst({
          where: {
            tenantId,
            reportId: report.id,
            status: { in: ["QUEUED", "RUNNING"] }
          },
          select: { id: true }
        });

        if (existingActiveRun) {
          continue;
        }

        queued += 1;
      }
    }
    const end = performance.now();

    console.log(`Baseline executed in ${(end - start).toFixed(2)} ms`);


    console.log("Running optimized measurement...");
    const startOpt = performance.now();
    let queuedOpt = 0;

    for (const [tenantId, tenantReports] of grouped.entries()) {
      const reportIds = tenantReports.map(r => r.id);

      const existingRuns = await db.reportRun.findMany({
        where: {
          tenantId,
          reportId: { in: reportIds },
          status: { in: ["QUEUED", "RUNNING"] }
        },
        select: { reportId: true }
      });

      const activeReportIds = new Set(existingRuns.map(r => r.reportId));

      for (const report of tenantReports) {
        if (activeReportIds.has(report.id)) {
          continue;
        }
        queuedOpt += 1;
      }
    }
    const endOpt = performance.now();
    console.log(`Optimized executed in ${(endOpt - startOpt).toFixed(2)} ms`);

    console.log(`Queued reports: ${queued}`);
    console.log(`Queued opt reports: ${queuedOpt}`);
}

runBaseline()
    .then(() => process.exit(0))
    .catch(console.error);
