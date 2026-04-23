import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateCandidateInput,
  CreateJobInput,
  ExportRecruitPipelineQueryInput,
  ParseCandidateResumeInput,
  ScheduleInterviewInput,
  SyncJobSourcesInput,
  UpdateCandidateOfferInput,
  UpdateCandidateScorecardInput,
  UpdateCandidateStageInput,
  UpdateJobStatusInput
} from "./recruit.schema";

const db = prisma;

const stageOrder = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER", "HIRED", "REJECTED"] as const;

const knownResumeSkills = [
  "react",
  "next.js",
  "node.js",
  "typescript",
  "javascript",
  "python",
  "sql",
  "postgres",
  "mysql",
  "mongodb",
  "aws",
  "docker",
  "kubernetes",
  "sales",
  "crm",
  "excel",
  "finance",
  "marketing",
  "seo",
  "figma"
] as const;

function normalizeStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }
  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter(Boolean);
}

export function parseCandidateResumeText(resumeText: string) {
  const normalized = resumeText.trim();
  const lower = normalized.toLowerCase();
  const skills = knownResumeSkills.filter((skill) => lower.includes(skill)).map((skill) => skill.toUpperCase());
  const yearsMatch = normalized.match(/(\d+)\+?\s+years?/i);
  const highestEducationMatch = normalized.match(
    /\b(bachelor|master|mba|b\.tech|m\.tech|bca|mca|phd)\b/i
  );
  const summaryParts = [
    yearsMatch ? `${yearsMatch[1]}+ years experience` : null,
    skills.length ? `${skills.slice(0, 4).join(", ")} skills` : null,
    highestEducationMatch ? `Education: ${highestEducationMatch[1].toUpperCase()}` : null
  ].filter(Boolean);
  return {
    summary: summaryParts.length ? summaryParts.join(" | ") : "Resume parsed with no highlighted signals.",
    skills
  };
}

export function buildRecruitScorecard(input: UpdateCandidateScorecardInput) {
  const average = Number(
    (
      (input.communication + input.technical + input.ownership + input.culture) /
      4
    ).toFixed(2)
  );
  return {
    average,
    scorecard: {
      communication: input.communication,
      technical: input.technical,
      ownership: input.ownership,
      culture: input.culture,
      recommendation: input.recommendation,
      notes: input.notes ?? null
    }
  };
}

export function buildCandidateWorkflow(candidate: any) {
  const hasInterview = Boolean(candidate.interviewAt);
  const parsedResumeSkills = normalizeStringArray(candidate.parsedResumeSkills);
  const scorecardAverage =
    typeof candidate.scorecardAverage === "number" ? candidate.scorecardAverage : null;
  const offerStatus = candidate.offerStatus ?? null;
  return {
    hasInterview,
    hasResumeSignals: Boolean(candidate.resumeSummary) || parsedResumeSkills.length > 0,
    hasScorecard: Boolean(candidate.scorecard),
    offerStatus,
    canOffer: candidate.stage === "INTERVIEW" && hasInterview,
    canHire: candidate.stage === "OFFER" && offerStatus === "ACCEPTED",
    blocker:
      candidate.stage === "INTERVIEW" && !hasInterview
        ? "Schedule an interview before moving this candidate to offer."
        : candidate.stage === "OFFER" && offerStatus !== "ACCEPTED"
          ? "Record an accepted offer before marking this candidate hired."
          : candidate.stage === "OFFER" && offerStatus === "ACCEPTED"
            ? null
          : candidate.stage === "SCREENING" && !parsedResumeSkills.length
            ? "Parse the resume before moving deeper into evaluation."
            : candidate.stage === "INTERVIEW" && scorecardAverage === null
              ? "Capture a scorecard after the interview before finalizing an offer."
        : candidate.stage === "OFFER"
          ? "Candidate is offer-ready."
          : null
  };
}

function ensureStageTransition(existing: any, nextStage: string) {
  if (existing.stage === "HIRED" || existing.stage === "REJECTED") {
    throw new Error("This candidate is already in a terminal hiring stage.");
  }

  if (nextStage === "REJECTED") {
    return;
  }

  const currentIndex = stageOrder.indexOf(existing.stage as (typeof stageOrder)[number]);
  const nextIndex = stageOrder.indexOf(nextStage as (typeof stageOrder)[number]);

  if (currentIndex >= 0 && nextIndex > currentIndex + 1) {
    throw new Error("Advance the candidate through each hiring stage in sequence.");
  }

  if (nextStage === "OFFER" && !existing.interviewAt) {
    throw new Error("Schedule an interview before moving this candidate to offer.");
  }

  if (nextStage === "HIRED" && existing.stage !== "OFFER") {
    throw new Error("Only candidates in offer stage can be marked hired.");
  }

  if (nextStage === "HIRED" && existing.offerStatus !== "ACCEPTED") {
    throw new Error("Only candidates with accepted offers can be marked hired.");
  }
}

export const recruitService = {
  async listPipeline(
    session: RequestSession,
    filters: { q?: string; stage?: string; status?: string }
  ) {
    const query = filters.q?.trim();
    const jobs = await db.recruitJob.findMany({
      where: {
        tenantId: session.tenant.id,
        status: filters.status || undefined,
        ...(query
          ? {
              OR: [
                { title: { contains: query } },
                { department: { contains: query } },
                {
                  candidates: {
                    some: {
                      OR: [
                        { fullName: { contains: query } },
                        { email: { contains: query } }
                      ]
                    }
                  }
                }
              ]
            }
          : {})
      },
      include: {
        candidates: {
          where: { stage: filters.stage || undefined },
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    return {
      items: jobs.map((job: any) => ({
        ...job,
        sourceChannels: normalizeStringArray(job.sourceChannels),
        candidates: job.candidates.map((candidate: any) => ({
          ...candidate,
          parsedResumeSkills: normalizeStringArray(candidate.parsedResumeSkills),
          workflow: buildCandidateWorkflow(candidate)
        }))
      })),
      meta: {
        jobs: jobs.length,
        candidates: jobs.reduce((sum: number, job: any) => sum + job.candidates.length, 0),
        openJobs: jobs.filter((job: any) => job.status === "OPEN").length,
        interviewing: jobs.reduce(
          (sum: number, job: any) =>
            sum + job.candidates.filter((candidate: any) => candidate.stage === "INTERVIEW").length,
          0
        )
      }
    };
  },

  async createJob(session: RequestSession, input: CreateJobInput) {
    const created = await db.recruitJob.create({
      data: {
        tenantId: session.tenant.id,
        ...input,
        createdBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.job.create",
        entityType: "recruit_job",
        entityId: created.id
      }
    });
    return created;
  },

  async createCandidate(session: RequestSession, input: CreateCandidateInput) {
    const job = await db.recruitJob.findFirst({
      where: { id: input.jobId, tenantId: session.tenant.id }
    });
    if (!job) {
      throw new Error("Job not found.");
    }
    const created = await db.recruitCandidate.create({
      data: {
        tenantId: session.tenant.id,
        jobId: job.id,
        fullName: input.fullName,
        email: input.email.toLowerCase(),
        phone: input.phone,
        source: input.source,
        notes: input.notes,
        resumeText: input.resumeText,
        sourceSyncState: "SYNCED",
        lastSourceSyncAt: new Date()
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.create",
        entityType: "recruit_candidate",
        entityId: created.id
      }
    });
    await atmaIngestService.addPersonalMemory(session, {
      source: "RECRUIT",
      title: `Candidate added: ${created.fullName}`,
      content: `${created.fullName} applied for ${job.title}.`,
      tags: ["recruit", job.department.toLowerCase()]
    });
    return created;
  },

  async updateCandidateStage(
    session: RequestSession,
    candidateId: string,
    input: UpdateCandidateStageInput
  ) {
    const existing = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id },
      include: { job: true }
    });
    if (!existing) {
      throw new Error("Candidate not found.");
    }

    ensureStageTransition(existing, input.stage);

    const updated = await db.recruitCandidate.update({
      where: { id: existing.id },
      data: {
        stage: input.stage,
        notes: input.notes ?? existing.notes
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.update_stage",
        entityType: "recruit_candidate",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async getHiringQueue(session: RequestSession) {
    const candidates = await db.recruitCandidate.findMany({
      where: {
        tenantId: session.tenant.id,
        stage: { in: ["INTERVIEW", "OFFER"] }
      },
      include: { job: true },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = candidates.map((candidate: any) => ({
      ...candidate,
      workflow: buildCandidateWorkflow(candidate)
    }));

    return {
      items,
      meta: {
        total: items.length,
        offerReady: items.filter((item: any) => item.workflow.canOffer).length,
        offers: items.filter((item: any) => item.stage === "OFFER").length,
        acceptedOffers: items.filter((item: any) => item.offerStatus === "ACCEPTED").length
      }
    };
  },

  async scheduleInterview(
    session: RequestSession,
    candidateId: string,
    input: ScheduleInterviewInput
  ) {
    const existing = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id },
      include: { job: true }
    });
    if (!existing) {
      throw new Error("Candidate not found.");
    }

    const updated = await db.recruitCandidate.update({
      where: { id: existing.id },
      data: {
        stage: "INTERVIEW",
        interviewAt: new Date(input.interviewAt),
        interviewMode: input.interviewMode,
        interviewerName: input.interviewerName,
        interviewerEmail: input.interviewerEmail,
        interviewNotes: input.interviewNotes
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.schedule_interview",
        entityType: "recruit_candidate",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "recruit",
      sourceRef: updated.id,
      title: `Interview scheduled: ${updated.fullName}`,
      content: `${updated.fullName} is scheduled for a ${input.interviewMode.toLowerCase()} interview for ${existing.job.title} on ${new Date(input.interviewAt).toISOString()}.`,
      tags: ["recruit", "interview", existing.job.department.toLowerCase()]
    });

    return updated;
  },

  async parseCandidateResume(
    session: RequestSession,
    candidateId: string,
    input: ParseCandidateResumeInput
  ) {
    const candidate = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id }
    });
    if (!candidate) {
      throw new Error("Candidate not found.");
    }

    const resumeText = input.resumeText?.trim() || candidate.resumeText?.trim();
    if (!resumeText) {
      throw new Error("Resume text is required to parse this candidate.");
    }
    const parsed = parseCandidateResumeText(resumeText);
    const updated = await db.recruitCandidate.update({
      where: { id: candidate.id },
      data: {
        resumeText,
        resumeSummary: parsed.summary,
        parsedResumeSkills: parsed.skills,
        resumeParsedAt: new Date()
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.parse_resume",
        entityType: "recruit_candidate",
        entityId: updated.id,
        payload: JSON.stringify({ skills: parsed.skills })
      }
    });

    return {
      ...updated,
      parsedResumeSkills: parsed.skills,
      workflow: buildCandidateWorkflow({ ...updated, parsedResumeSkills: parsed.skills })
    };
  },

  async updateCandidateScorecard(
    session: RequestSession,
    candidateId: string,
    input: UpdateCandidateScorecardInput
  ) {
    const candidate = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id }
    });
    if (!candidate) {
      throw new Error("Candidate not found.");
    }
    const next = buildRecruitScorecard(input);
    const updated = await db.recruitCandidate.update({
      where: { id: candidate.id },
      data: {
        scorecard: next.scorecard,
        scorecardAverage: next.average,
        rating: Math.round(next.average)
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.update_scorecard",
        entityType: "recruit_candidate",
        entityId: updated.id,
        payload: JSON.stringify(next.scorecard)
      }
    });

    return {
      ...updated,
      workflow: buildCandidateWorkflow(updated)
    };
  },

  async updateCandidateOffer(
    session: RequestSession,
    candidateId: string,
    input: UpdateCandidateOfferInput
  ) {
    const candidate = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id }
    });
    if (!candidate) {
      throw new Error("Candidate not found.");
    }
    if (candidate.stage !== "OFFER" && input.status !== "DRAFT") {
      throw new Error("Move the candidate to offer stage before sending or deciding the offer.");
    }
    const now = new Date();
    const updated = await db.recruitCandidate.update({
      where: { id: candidate.id },
      data: {
        offerStatus: input.status,
        offerCompensation: input.compensation ?? candidate.offerCompensation,
        notes: input.notes ?? candidate.notes,
        offerSentAt:
          input.status === "SENT" || input.status === "ACCEPTED" || input.status === "DECLINED"
            ? candidate.offerSentAt ?? now
            : candidate.offerSentAt,
        offerRespondedAt:
          input.status === "ACCEPTED" || input.status === "DECLINED" ? now : candidate.offerRespondedAt
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.update_offer",
        entityType: "recruit_candidate",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return {
      ...updated,
      workflow: buildCandidateWorkflow(updated)
    };
  },

  async updateJobStatus(session: RequestSession, jobId: string, input: UpdateJobStatusInput) {
    const existing = await db.recruitJob.findFirst({
      where: { id: jobId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Job not found.");
    }

    const updated = await db.recruitJob.update({
      where: { id: existing.id },
      data: { status: input.status }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.job.update_status",
        entityType: "recruit_job",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async syncJobSources(session: RequestSession, jobId: string, input: SyncJobSourcesInput) {
    const existing = await db.recruitJob.findFirst({
      where: { id: jobId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Job not found.");
    }

    const channels = input.channels.map((channel) => channel.trim().toUpperCase());
    const updated = await db.recruitJob.update({
      where: { id: existing.id },
      data: {
        sourceChannels: channels,
        sourceSyncState: "SYNCED",
        lastSourceSyncAt: new Date(),
        sourceSyncNote: input.note
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.job.sync_sources",
        entityType: "recruit_job",
        entityId: updated.id,
        payload: JSON.stringify({ channels, note: input.note ?? null })
      }
    });

    return {
      ...updated,
      sourceChannels: channels
    };
  },

  async getJobReport(session: RequestSession, jobId: string) {
    const job = await db.recruitJob.findFirst({
      where: { id: jobId, tenantId: session.tenant.id },
      include: {
        candidates: {
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!job) {
      throw new Error("Job not found.");
    }

    const stageMix = job.candidates.reduce((accumulator: Record<string, number>, candidate: any) => {
      accumulator[candidate.stage] = (accumulator[candidate.stage] ?? 0) + 1;
      return accumulator;
    }, {});

    return {
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        status: job.status,
        location: job.location,
        sourceChannels: normalizeStringArray(job.sourceChannels),
        sourceSyncState: job.sourceSyncState,
        lastSourceSyncAt: job.lastSourceSyncAt,
        sourceSyncNote: job.sourceSyncNote
      },
      totals: {
        candidates: job.candidates.length,
        interviewing: job.candidates.filter((candidate: any) => candidate.stage === "INTERVIEW").length,
        offers: job.candidates.filter((candidate: any) => candidate.stage === "OFFER").length,
        hired: job.candidates.filter((candidate: any) => candidate.stage === "HIRED").length,
        rejected: job.candidates.filter((candidate: any) => candidate.stage === "REJECTED").length,
        acceptedOffers: job.candidates.filter((candidate: any) => candidate.offerStatus === "ACCEPTED").length
      },
      stageMix,
      latestCandidates: job.candidates.slice(0, 8).map((candidate: any) => ({
        ...candidate,
        parsedResumeSkills: normalizeStringArray(candidate.parsedResumeSkills),
        workflow: buildCandidateWorkflow(candidate)
      })),
      upcomingInterviews: job.candidates
        .filter((candidate: any) => candidate.interviewAt)
        .sort((left: any, right: any) => new Date(left.interviewAt).getTime() - new Date(right.interviewAt).getTime())
        .slice(0, 6)
    };
  },

  async duplicateJob(session: RequestSession, jobId: string) {
    const existing = await db.recruitJob.findFirst({
      where: { id: jobId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Job not found.");
    }

    const duplicated = await db.recruitJob.create({
      data: {
        tenantId: session.tenant.id,
        title: `${existing.title} copy`,
        department: existing.department,
        location: existing.location,
        status: "OPEN",
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.job.duplicate",
        entityType: "recruit_job",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceJobId: existing.id })
      }
    });

    return duplicated;
  },

  async deleteJob(session: RequestSession, jobId: string) {
    const existing = await db.recruitJob.findFirst({
      where: { id: jobId, tenantId: session.tenant.id }
    });

    if (!existing) {
      throw new Error("Job not found.");
    }

    await db.recruitCandidate.deleteMany({
      where: { tenantId: session.tenant.id, jobId: existing.id }
    });
    await db.recruitJob.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.job.delete",
        entityType: "recruit_job",
        entityId: existing.id,
        payload: JSON.stringify({ title: existing.title, department: existing.department })
      }
    });
  },

  async exportPipeline(session: RequestSession, format: ExportRecruitPipelineQueryInput["format"]) {
    const jobs = await db.recruitJob.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        candidates: {
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.pipeline.export",
        entityType: "recruit_job",
        entityId: session.tenant.id,
        payload: JSON.stringify({ format, jobs: jobs.length })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          jobs
        },
        null,
        2
      );
    }

    const rows = [
      "jobTitle,department,status,candidateName,candidateEmail,stage,interviewAt,interviewerName"
      + ",resumeSummary,scorecardAverage,offerStatus,sourceSyncState"
    ];

    for (const job of jobs as any[]) {
      if (!job.candidates.length) {
        rows.push(
          [
            job.title,
            job.department,
            job.status,
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            job.sourceSyncState ?? ""
          ].map(csvEscape).join(",")
        );
        continue;
      }

      for (const candidate of job.candidates) {
        rows.push(
          [
            job.title,
            job.department,
            job.status,
            candidate.fullName,
            candidate.email,
            candidate.stage,
            candidate.interviewAt ? new Date(candidate.interviewAt).toISOString() : "",
            candidate.interviewerName ?? "",
            candidate.resumeSummary ?? "",
            candidate.scorecardAverage ?? "",
            candidate.offerStatus ?? "",
            candidate.sourceSyncState ?? ""
          ]
            .map(csvEscape)
            .join(",")
        );
      }
    }

    return rows.join("\n");
  },

  async deleteCandidate(session: RequestSession, candidateId: string) {
    const candidate = await db.recruitCandidate.findFirst({
      where: { id: candidateId, tenantId: session.tenant.id }
    });

    if (!candidate) {
      throw new Error("Candidate not found.");
    }

    await db.recruitCandidate.delete({
      where: { id: candidate.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "recruit.candidate.delete",
        entityType: "recruit_candidate",
        entityId: candidate.id,
        payload: JSON.stringify({ fullName: candidate.fullName, email: candidate.email })
      }
    });
  }
};

function csvEscape(value: unknown) {
  const stringValue = String(value ?? "");
  return `"${stringValue.replace(/"/g, '""')}"`;
}
