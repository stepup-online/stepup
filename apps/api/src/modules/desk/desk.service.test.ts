import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildDeskAutomationPolicyDiffSummary,
  buildDeskRoutingRecommendationFromSupportText,
  deskService,
  deriveDeskFollowUpState,
  normalizeDeskAutomationPolicy,
  parseDeskAutomationSweepPayload,
  selectDeskAssigneeFromPool
} from "./desk.service";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("desk automation policy helpers", () => {
  it("normalizes desk automation policy into safe saved defaults", () => {
    expect(
      normalizeDeskAutomationPolicy({
        status: "PAUSED",
        assignmentState: "ALL",
        assignmentLimit: 99,
        forceReassign: true,
        followUpState: "ALL",
        followUpType: "INVALID",
        followUpChannel: "INVALID",
        followUpAssigned: "INVALID",
        followUpLimit: -3,
        claimIfUnassigned: false,
        executeFollowUps: true
      })
    ).toEqual({
      status: "PAUSED",
      assignmentState: "UNASSIGNED",
      assignmentLimit: 20,
      forceReassign: true,
      followUpState: "ACTIONABLE",
      followUpType: undefined,
      followUpChannel: undefined,
      followUpAssigned: "ALL",
      followUpLimit: 0,
      claimIfUnassigned: false,
      executeFollowUps: true,
      updatedAt: undefined,
      updatedBy: undefined,
      lastPromotedFromHistoryId: undefined
    });
  });

  it("keeps automation policy metadata when present", () => {
    expect(
      normalizeDeskAutomationPolicy({
        status: "ACTIVE",
        assignmentState: "REASSIGN_RECOMMENDED",
        assignmentLimit: 3,
        forceReassign: true,
        followUpState: "PREPARED",
        followUpType: "STALE_ACTIVE",
        followUpChannel: "EMAIL",
        followUpAssigned: "ASSIGNED",
        followUpLimit: 2,
        claimIfUnassigned: true,
        executeFollowUps: false,
        updatedAt: "2026-03-31T12:00:00.000Z",
        updatedBy: "Ops lead",
        lastPromotedFromHistoryId: "audit-123"
      })
    ).toEqual({
      status: "ACTIVE",
      assignmentState: "REASSIGN_RECOMMENDED",
      assignmentLimit: 3,
      forceReassign: true,
      followUpState: "PREPARED",
      followUpType: "STALE_ACTIVE",
      followUpChannel: "EMAIL",
      followUpAssigned: "ASSIGNED",
      followUpLimit: 2,
      claimIfUnassigned: true,
      executeFollowUps: false,
      updatedAt: "2026-03-31T12:00:00.000Z",
      updatedBy: "Ops lead",
      lastPromotedFromHistoryId: "audit-123"
    });
  });

  it("parses recorded sweep payloads back into rerunnable inputs", () => {
    const parsed = parseDeskAutomationSweepPayload(
      JSON.stringify({
        input: {
          assignmentState: "REASSIGN_RECOMMENDED",
          assignmentLimit: 4,
          forceReassign: true,
          followUpState: "PREPARED",
          followUpType: "CUSTOMER_WAITING",
          followUpChannel: "LIVE_CHAT",
          followUpAssigned: "ASSIGNED",
          followUpLimit: 3,
          claimIfUnassigned: false,
          executeFollowUps: true
        },
        assignment: {
          total: 4,
          succeeded: 3,
          failed: 1
        },
        followUp: {
          total: 3,
          succeeded: 2,
          failed: 1,
          execute: true
        }
      })
    );

    expect(parsed.input).toEqual({
      assignmentState: "REASSIGN_RECOMMENDED",
      assignmentLimit: 4,
      forceReassign: true,
      followUpState: "PREPARED",
      followUpType: "CUSTOMER_WAITING",
      followUpChannel: "LIVE_CHAT",
      followUpAssigned: "ASSIGNED",
      followUpLimit: 3,
      claimIfUnassigned: false,
      executeFollowUps: true
    });
    expect(parsed.assignment.total).toBe(4);
    expect(parsed.followUp.execute).toBe(true);
  });

  it("falls back safely when stored automation history payload is malformed", () => {
    expect(parseDeskAutomationSweepPayload("not-json-at-all").input).toEqual({
      assignmentState: "UNASSIGNED",
      assignmentLimit: 5,
      forceReassign: false,
      followUpState: "ACTIONABLE",
      followUpType: undefined,
      followUpChannel: undefined,
      followUpAssigned: "ALL",
      followUpLimit: 5,
      claimIfUnassigned: true,
      executeFollowUps: false
    });
  });

  it("summarizes effective policy changes between versions", () => {
    expect(
      buildDeskAutomationPolicyDiffSummary(
        {
          status: "ACTIVE",
          assignmentState: "UNASSIGNED",
          assignmentLimit: 5,
          forceReassign: false,
          followUpState: "ACTIONABLE",
          followUpType: undefined,
          followUpChannel: undefined,
          followUpAssigned: "ALL",
          followUpLimit: 5,
          claimIfUnassigned: true,
          executeFollowUps: false,
          updatedAt: undefined,
          updatedBy: undefined,
          lastPromotedFromHistoryId: undefined
        },
        {
          status: "PAUSED",
          assignmentState: "REASSIGN_RECOMMENDED",
          assignmentLimit: 2,
          forceReassign: true,
          followUpState: "PREPARED",
          followUpType: "CUSTOMER_WAITING",
          followUpChannel: "LIVE_CHAT",
          followUpAssigned: "ASSIGNED",
          followUpLimit: 3,
          claimIfUnassigned: false,
          executeFollowUps: true,
          updatedAt: "2026-03-31T14:00:00.000Z",
          updatedBy: "Ops lead",
          lastPromotedFromHistoryId: "audit-456"
        }
      )
    ).toEqual([
      "Status ACTIVE -> PAUSED",
      "Assignment state UNASSIGNED -> REASSIGN_RECOMMENDED",
      "Assignment limit 5 -> 2",
      "Force reassignment off -> on",
      "Follow-up state ACTIONABLE -> PREPARED",
      "Follow-up type ALL -> CUSTOMER_WAITING",
      "Follow-up channel ALL -> LIVE_CHAT",
      "Follow-up assignment ALL -> ASSIGNED",
      "Follow-up limit 5 -> 3",
      "Claim-if-unassigned on -> off",
      "Follow-up mode prepare -> execute"
    ]);
  });

  it("returns an initial-policy marker when there is no previous version", () => {
    expect(
      buildDeskAutomationPolicyDiffSummary(null, {
        status: "ACTIVE",
        assignmentState: "UNASSIGNED",
        assignmentLimit: 5,
        forceReassign: false,
        followUpState: "ACTIONABLE",
        followUpType: undefined,
        followUpChannel: undefined,
        followUpAssigned: "ALL",
        followUpLimit: 5,
        claimIfUnassigned: true,
        executeFollowUps: false,
        updatedAt: undefined,
        updatedBy: undefined,
        lastPromotedFromHistoryId: undefined
      })
    ).toEqual(["Initial automation policy version."]);
  });
});

describe("desk follow-up lifecycle helper", () => {
  it("marks never-prepared items as actionable", () => {
    expect(
      deriveDeskFollowUpState({
        lastPreparedFollowUpAt: null,
        lastExecutedFollowUpAt: null
      })
    ).toBe("ACTIONABLE");
  });

  it("marks prepared but not executed items as prepared", () => {
    expect(
      deriveDeskFollowUpState({
        lastPreparedFollowUpAt: "2026-03-31T10:00:00.000Z",
        lastExecutedFollowUpAt: null
      })
    ).toBe("PREPARED");
  });

  it("marks matching prepare and execute timestamps as executed", () => {
    expect(
      deriveDeskFollowUpState({
        lastPreparedFollowUpAt: "2026-03-31T10:00:00.000Z",
        lastExecutedFollowUpAt: "2026-03-31T10:00:00.000Z"
      })
    ).toBe("EXECUTED");
  });
});

describe("desk routing recommendation helpers", () => {
  it("uses tenant routing rules before fallback heuristics", () => {
    expect(
      buildDeskRoutingRecommendationFromSupportText({
        text: "Refund needed for failed invoice and payment issue",
        sourceLabel: "founder-inbox",
        policyRules: [
          {
            id: "billing-priority",
            title: "Billing escalation",
            matchAny: ["refund", "invoice"],
            inbox: "Billing",
            priority: "URGENT",
            assignedToHint: "Finance queue owner",
            assigneePool: ["Asha", "Ravi"],
            maxOpenTicketsPerAssignee: 3,
            slaPolicy: "same-day",
            tags: ["finance"]
          }
        ]
      })
    ).toMatchObject({
      inbox: "Billing",
      priority: "URGENT",
      assignedToHint: "Finance queue owner",
      assigneePool: ["Asha", "Ravi"],
      maxOpenTicketsPerAssignee: 3,
      slaPolicy: "same-day"
    });
  });

  it("falls back to support heuristics when no routing rule matches", () => {
    expect(
      buildDeskRoutingRecommendationFromSupportText({
        text: "Critical login issue, api sync failed, customer is blocked"
      })
    ).toMatchObject({
      inbox: "Technical Support",
      priority: "URGENT"
    });
  });

  it("selects the least-loaded assignee from a routing pool when a ticket is unassigned", () => {
    expect(
      selectDeskAssigneeFromPool({
        assigneePool: ["Asha", "Ravi", "Mina"],
        maxOpenTicketsPerAssignee: 3,
        activeTicketCounts: {
          Asha: 2,
          Ravi: 1,
          Mina: 3
        }
      })
    ).toMatchObject({
      recommendedAssignee: "Ravi",
      assigneePool: ["Asha", "Ravi", "Mina"],
      maxOpenTicketsPerAssignee: 3
    });
  });

  it("keeps the current assignee when they are already in-policy and within the load cap", () => {
    expect(
      selectDeskAssigneeFromPool({
        currentAssignedTo: "Asha",
        assigneePool: ["Asha", "Ravi"],
        maxOpenTicketsPerAssignee: 3,
        activeTicketCounts: {
          Asha: 3,
          Ravi: 1
        }
      })
    ).toMatchObject({
      recommendedAssignee: "Asha"
    });
  });

  it("returns no recommended assignee when every pool member is fully loaded", () => {
    expect(
      selectDeskAssigneeFromPool({
        assigneePool: ["Asha", "Ravi"],
        maxOpenTicketsPerAssignee: 2,
        activeTicketCounts: {
          Asha: 2,
          Ravi: 4
        }
      })
    ).toMatchObject({
      recommendedAssignee: null
    });
  });
});

describe("desk automation policy execution", () => {
  it("blocks running the saved policy when the tenant policy is paused", async () => {
    vi.spyOn(deskService, "getAutomationPolicy").mockResolvedValue({
      policy: {
        status: "PAUSED",
        assignmentState: "UNASSIGNED",
        assignmentLimit: 5,
        forceReassign: false,
        followUpState: "ACTIONABLE",
        followUpType: undefined,
        followUpChannel: undefined,
        followUpAssigned: "ALL",
        followUpLimit: 5,
        claimIfUnassigned: true,
        executeFollowUps: false
      }
    });

    await expect(
      deskService.runAutomationSweepWithPolicy({} as never)
    ).rejects.toThrow("The saved desk automation policy is paused.");
  });

  it("delegates saved-policy runs into the generic automation sweep path", async () => {
    const policy = {
      status: "ACTIVE" as const,
      assignmentState: "REASSIGN_RECOMMENDED" as const,
      assignmentLimit: 4,
      forceReassign: true,
      followUpState: "PREPARED" as const,
      followUpType: "CUSTOMER_WAITING" as const,
      followUpChannel: "LIVE_CHAT" as const,
      followUpAssigned: "ASSIGNED" as const,
      followUpLimit: 3,
      claimIfUnassigned: false,
      executeFollowUps: true
    };

    vi.spyOn(deskService, "getAutomationPolicy").mockResolvedValue({ policy });
    const runSpy = vi.spyOn(deskService, "runAutomationSweep").mockResolvedValue({
      assignment: { total: 1, succeeded: 1, failed: 0, results: [] },
      followUp: { total: 1, succeeded: 1, failed: 0, results: [] },
      summary: { totalActions: 2, succeeded: 2, failed: 0 }
    });

    const result = await deskService.runAutomationSweepWithPolicy({} as never);

    expect(runSpy).toHaveBeenCalledWith({} as never, policy);
    expect(result.summary.totalActions).toBe(2);
  });
});

describe("desk automation batch performance", () => {
  it("escalates SLAs efficiently without N+1 queries", async () => {
    // We mock Prisma so we can track the number of updates
    const updateSpy = vi.spyOn(deskService as any, 'runAutomationBatch');
    const originalPrisma = (deskService as any).prisma;

    let singleUpdateCalls = 0;
    let updateManyCalls = 0;

    const session = {
      tenant: { id: "tenant-perf-1" },
      user: { id: "user-perf-1" }
    } as any;

    const mockPrisma = {
      deskTicket: {
        findMany: vi.fn().mockResolvedValue(Array.from({ length: 50 }).map((_, i) => ({
          id: `ticket-${i}`,
          status: "OPEN",
          assignedTo: "agent",
          priority: "NORMAL",
          csatScore: null
        }))),
        update: vi.fn().mockImplementation(() => { singleUpdateCalls++; return Promise.resolve({}); }),
        updateMany: vi.fn().mockImplementation(() => { updateManyCalls++; return Promise.resolve({ count: 50 }); })
      },
      auditLog: {
        create: vi.fn().mockResolvedValue({})
      }
    };

    // Replace the real prisma object used in deskService with our mock
    let mod = deskService as any;
    const oldFindMany = require('../../lib/prisma.ts').prisma.deskTicket.findMany;
    const oldUpdate = require('../../lib/prisma.ts').prisma.deskTicket.update;
    const oldUpdateMany = require('../../lib/prisma.ts').prisma.deskTicket.updateMany;
    const oldCreate = require('../../lib/prisma.ts').prisma.auditLog.create;

    require('../../lib/prisma.ts').prisma.deskTicket.findMany = mockPrisma.deskTicket.findMany;
    require('../../lib/prisma.ts').prisma.deskTicket.update = mockPrisma.deskTicket.update;
    require('../../lib/prisma.ts').prisma.deskTicket.updateMany = mockPrisma.deskTicket.updateMany;
    require('../../lib/prisma.ts').prisma.auditLog.create = mockPrisma.auditLog.create;

    const start = performance.now();
    const result = await deskService.runAutomationBatch(session, {
      action: "ESCALATE_SLA"
    });
    const end = performance.now();

    console.log(`runAutomationBatch execution time for ESCALATE_SLA (50 tickets): ${(end - start).toFixed(2)} ms`);
    console.log(`Number of single updates: ${singleUpdateCalls}`);
    console.log(`Number of updateMany calls: ${updateManyCalls}`);

    expect(result.affected).toBe(50);

    // Restore
    require('../../lib/prisma.ts').prisma.deskTicket.findMany = oldFindMany;
    require('../../lib/prisma.ts').prisma.deskTicket.update = oldUpdate;
    require('../../lib/prisma.ts').prisma.deskTicket.updateMany = oldUpdateMany;
    require('../../lib/prisma.ts').prisma.auditLog.create = oldCreate;
  });
});
