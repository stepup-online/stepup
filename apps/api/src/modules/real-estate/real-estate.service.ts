import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateRealEstateLeadInput,
  CreateRealEstateListingInput,
  CreateRealEstateVisitInput,
  UpdateRealEstateVisitStatusInput,
} from "./real-estate.schema";

function hoursUntil(value: Date | string) {
  const time =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60));
}

function getVisitReadiness(visit: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const hoursToVisit = hoursUntil(visit.scheduledAt);

  if (!visit.lead?.phone?.trim() && !visit.lead?.email?.trim()) {
    blockers.push("Lead contact details are missing.");
  }

  if (!visit.listing?.askingPrice || visit.listing.askingPrice <= 0) {
    warnings.push("Listing asking price is not configured.");
  }

  if (!visit.notes?.trim()) {
    warnings.push("Visit notes or agenda are missing.");
  }

  if (visit.status === "COMPLETED" && !visit.notes?.trim()) {
    blockers.push("Completed visits need closing notes.");
  }

  if (visit.status === "SCHEDULED" && hoursToVisit < 0) {
    warnings.push("This scheduled visit is already overdue.");
  }

  return {
    visit: {
      id: visit.id,
      visitRef: visit.visitRef,
      status: visit.status,
      scheduledAt: visit.scheduledAt,
      listingTitle: visit.listing?.title ?? null,
      leadName: visit.lead?.fullName ?? null,
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_visit_blockers"
        : visit.status === "SCHEDULED" && hoursToVisit < 0
          ? "recover_overdue_visit"
          : visit.status === "CONFIRMED"
            ? "prepare_site_visit"
            : "review_pipeline",
    metrics: {
      hoursToVisit,
      hasLeadContact: Boolean(
        visit.lead?.phone?.trim() || visit.lead?.email?.trim(),
      ),
      hasNotes: Boolean(visit.notes?.trim()),
      hasPrice: Boolean(
        visit.listing?.askingPrice && visit.listing.askingPrice > 0,
      ),
    },
  };
}

export const realEstateService = {
  async listListings(session: RequestSession) {
    return prisma.realEstateListing.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        leads: { orderBy: { updatedAt: "desc" }, take: 5 },
        visits: { orderBy: { scheduledAt: "desc" }, take: 5 },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listLeads(session: RequestSession) {
    return prisma.realEstateLead.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        listing: true,
        visits: {
          include: { listing: true },
          orderBy: { scheduledAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listVisits(session: RequestSession) {
    return prisma.realEstateVisit.findMany({
      where: { tenantId: session.tenant.id },
      include: { listing: true, lead: true },
      orderBy: [{ scheduledAt: "asc" }],
    });
  },

  // ⚡ Bolt: Replaced in-memory `.length` on `findMany` results with native database `.count()`
  // to avoid loading entire entity lists into memory and improve API performance.
  async getSummary(session: RequestSession) {
    const [
      totalListings,
      activeListings,
      totalLeads,
      qualifiedLeads,
      scheduledVisits,
    ] = await Promise.all([
      prisma.realEstateListing.count({
        where: { tenantId: session.tenant.id },
      }),
      prisma.realEstateListing.count({
        where: { tenantId: session.tenant.id, status: "ACTIVE" },
      }),
      prisma.realEstateLead.count({ where: { tenantId: session.tenant.id } }),
      prisma.realEstateLead.count({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["QUALIFIED", "VISIT_SCHEDULED", "NEGOTIATION"] },
        },
      }),
      prisma.realEstateVisit.count({
        where: {
          tenantId: session.tenant.id,
          status: { in: ["SCHEDULED", "CONFIRMED"] },
        },
      }),
    ]);

    return {
      totalListings,
      activeListings,
      totalLeads,
      qualifiedLeads,
      scheduledVisits,
    };
  },

  async getOpsQueue(session: RequestSession) {
    const [listings, leads, visits] = await Promise.all([
      prisma.realEstateListing.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.realEstateLead.findMany({
        where: { tenantId: session.tenant.id },
        include: { listing: true },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.realEstateVisit.findMany({
        where: { tenantId: session.tenant.id },
        include: { listing: true, lead: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    const listingItems = listings
      .map((listing) => {
        const reasons: string[] = [];
        if (listing.askingPrice <= 0)
          reasons.push("Listing asking price is not configured.");
        if (!listing.ownerPhone?.trim())
          reasons.push("Owner phone is missing.");
        if (!reasons.length) return null;
        return {
          id: listing.id,
          kind: "listing",
          title: listing.title,
          priority: listing.askingPrice <= 0 ? "high" : "medium",
          reasons,
          recommendedAction: "complete_listing_profile",
          updatedAt: listing.updatedAt,
        };
      })
      .filter(Boolean);

    const leadItems = leads
      .map((lead) => {
        const reasons: string[] = [];
        if (!lead.phone?.trim() && !lead.email?.trim())
          reasons.push("Lead contact details are missing.");
        if (lead.budget <= 0) reasons.push("Lead budget is not captured.");
        if (!lead.listingId) reasons.push("Lead is not mapped to a listing.");
        if (!reasons.length) return null;
        return {
          id: lead.id,
          kind: "lead",
          title: lead.fullName,
          priority:
            !lead.phone?.trim() && !lead.email?.trim() ? "high" : "medium",
          reasons,
          recommendedAction: "qualify_lead",
          updatedAt: lead.updatedAt,
        };
      })
      .filter(Boolean);

    const visitItems = visits
      .map((visit) => {
        const readiness = getVisitReadiness(visit);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) return null;
        return {
          id: visit.id,
          kind: "visit",
          title: visit.visitRef,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.hoursToVisit < 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: visit.updatedAt,
        };
      })
      .filter(Boolean);

    const items = [...listingItems, ...leadItems, ...visitItems].sort(
      (left: any, right: any) =>
        +new Date(right.updatedAt) - +new Date(left.updatedAt),
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },

  async getVisitReadiness(session: RequestSession, visitId: string) {
    const visit = await prisma.realEstateVisit.findFirst({
      where: { id: visitId, tenantId: session.tenant.id },
      include: { listing: true, lead: true },
    });

    if (!visit) {
      throw new Error("Real estate visit not found.");
    }

    return getVisitReadiness(visit);
  },

  async createListing(
    session: RequestSession,
    input: CreateRealEstateListingInput,
  ) {
    const created = await prisma.realEstateListing.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
        status: "ACTIVE",
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "real-estate.listing.create",
        entityType: "real_estate_listing",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "real-estate",
      sourceRef: created.id,
      title: `Property listed: ${created.title}`,
      content: `${created.title} in ${created.locality} was listed at ${created.askingPrice}.`,
      tags: ["real-estate", "listing", created.propertyType.toLowerCase()],
    });

    return created;
  },

  async createLead(session: RequestSession, input: CreateRealEstateLeadInput) {
    if (input.listingId) {
      const listing = await prisma.realEstateListing.findFirst({
        where: { id: input.listingId, tenantId: session.tenant.id },
      });
      if (!listing) throw new Error("Real estate listing not found.");
    }

    const created = await prisma.realEstateLead.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
        status: "NEW",
      },
      include: { listing: true },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "real-estate.lead.create",
        entityType: "real_estate_lead",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "real-estate",
      sourceRef: created.id,
      title: `Lead captured: ${created.fullName}`,
      content: `${created.fullName} entered the property pipeline${created.listing ? ` for ${created.listing.title}` : ""}.`,
      tags: ["real-estate", "lead", created.source.toLowerCase()],
    });

    return created;
  },

  async createVisit(
    session: RequestSession,
    input: CreateRealEstateVisitInput,
  ) {
    const [listing, lead] = await Promise.all([
      prisma.realEstateListing.findFirst({
        where: { id: input.listingId, tenantId: session.tenant.id },
      }),
      prisma.realEstateLead.findFirst({
        where: { id: input.leadId, tenantId: session.tenant.id },
      }),
    ]);

    if (!listing) throw new Error("Real estate listing not found.");
    if (!lead) throw new Error("Real estate lead not found.");

    const created = await prisma.realEstateVisit.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        visitRef: input.visitRef,
        listingId: listing.id,
        leadId: lead.id,
        scheduledAt: new Date(input.scheduledAt),
        notes: input.notes,
        status: "SCHEDULED",
      },
      include: { listing: true, lead: true },
    });

    await prisma.realEstateLead.update({
      where: { id: lead.id },
      data: { status: "VISIT_SCHEDULED" },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "real-estate.visit.create",
        entityType: "real_estate_visit",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "real-estate",
      sourceRef: created.id,
      title: `Site visit scheduled: ${created.visitRef}`,
      content: `Visit ${created.visitRef} was scheduled for ${created.lead.fullName} at ${created.listing.title} on ${created.scheduledAt.toISOString()}.`,
      tags: ["real-estate", "visit", "schedule"],
    });

    return created;
  },

  async updateVisitStatus(
    session: RequestSession,
    visitId: string,
    input: UpdateRealEstateVisitStatusInput,
  ) {
    const visit = await prisma.realEstateVisit.findFirst({
      where: { id: visitId, tenantId: session.tenant.id },
      include: { listing: true, lead: true },
    });

    if (!visit) {
      throw new Error("Real estate visit not found.");
    }

    const readiness = getVisitReadiness({
      ...visit,
      status: input.status,
      notes: input.notes ?? visit.notes,
    });

    if (input.status === "COMPLETED" && readiness.blockers.length > 0) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.realEstateVisit.update({
      where: { id: visit.id },
      data: {
        status: input.status,
        notes: input.notes ?? visit.notes,
      },
      include: { listing: true, lead: true },
    });

    const mappedLeadStatus =
      input.status === "CONFIRMED"
        ? "VISIT_SCHEDULED"
        : input.status === "COMPLETED"
          ? "NEGOTIATION"
          : input.status === "NO_SHOW"
            ? "FOLLOW_UP"
            : input.status === "CANCELLED"
              ? "QUALIFIED"
              : "VISIT_SCHEDULED";

    await prisma.realEstateLead.update({
      where: { id: updated.leadId },
      data: { status: mappedLeadStatus },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "real-estate.visit.update",
        entityType: "real_estate_visit",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "real-estate",
      sourceRef: updated.id,
      title: `Site visit ${updated.visitRef} moved to ${updated.status}`,
      content: `Visit ${updated.visitRef} for ${updated.lead.fullName} at ${updated.listing.title} is now ${updated.status}.`,
      tags: ["real-estate", "visit-status", updated.status.toLowerCase()],
    });

    return updated;
  },
};
