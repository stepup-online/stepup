import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { atmaIngestService } from "../atma/atma-ingest.service";
import { deskService } from "../desk/desk.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSurveyFollowUpTicketInput,
  CreateSurveyInput,
  ExportSurveyQueryInput,
  SubmitSurveyResponseInput,
  UpdateSurveyInput
} from "./survey.schema";

const db = prisma as any;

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

function deriveScore(answers: Record<string, string | number | string[]>) {
  const numeric = Object.values(answers).filter((value) => typeof value === "number") as number[];
  if (!numeric.length) {
    return null;
  }

  return numeric.reduce((sum, value) => sum + value, 0) / numeric.length;
}

function average(values: number[]) {
  if (!values.length) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function collectTextAnswers(answers: Record<string, string | number | string[]>) {
  return Object.values(answers)
    .flatMap((value) => {
      if (typeof value === "string") {
        return [value.trim()];
      }

      if (Array.isArray(value)) {
        return value.map((item) => item.trim());
      }

      return [];
    })
    .filter(Boolean);
}

function isEmailLike(value: string | null | undefined) {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function differenceInDays(from: Date | string | null | undefined, to = new Date()) {
  if (!from) {
    return null;
  }

  const value = from instanceof Date ? from : new Date(from);
  return Math.max(0, Math.floor((to.getTime() - value.getTime()) / (1000 * 60 * 60 * 24)));
}

type SurveyOpsItem = {
  id: string;
  type: string;
  priority: "critical" | "high" | "medium";
  title: string;
  summary: string;
  reasons: string[];
  actionLabel: string;
  survey: {
    id: string;
    title: string;
    category: string;
    status: string;
  };
};

function getSurveyTemplates() {
  return [
    {
      key: "customer-installation-review",
      title: "Customer installation review",
      description: "Understand quality after installation or onboarding.",
      category: "CUSTOMER",
      status: "LIVE",
      isAnonymous: false,
      launchGuidance: "Send immediately after go-live and embed on the success page.",
      questions: [
        { prompt: "What went well during setup?", type: "TEXT", orderNo: 0, required: true },
        {
          prompt: "How would you rate the installation overall?",
          type: "RATING",
          orderNo: 1,
          required: true
        },
        {
          prompt: "Any follow-up needed from our team?",
          type: "TEXT",
          orderNo: 2,
          required: false
        }
      ]
    },
    {
      key: "employee-onboarding-feedback",
      title: "Employee onboarding feedback",
      description: "Capture the first-week experience of a new teammate.",
      category: "EMPLOYEE",
      status: "LIVE",
      isAnonymous: true,
      launchGuidance: "Send on day 5 and route low scores to HRBP review.",
      questions: [
        { prompt: "What helped you ramp up fastest?", type: "TEXT", orderNo: 0, required: true },
        {
          prompt: "How clear was your onboarding plan?",
          type: "RATING",
          orderNo: 1,
          required: true
        },
        {
          prompt: "What should we improve for the next hire?",
          type: "TEXT",
          orderNo: 2,
          required: false
        }
      ]
    },
    {
      key: "hr-escalation-check",
      title: "HR escalation check",
      description: "Detect whether feedback needs policy, wellbeing, or manager follow-up.",
      category: "EMPLOYEE",
      status: "DRAFT",
      isAnonymous: true,
      launchGuidance: "Use after an incident, change rollout, or ER investigation checkpoint.",
      questions: [
        {
          prompt: "How safe do you feel raising concerns today?",
          type: "RATING",
          orderNo: 0,
          required: true
        },
        {
          prompt: "What response do you need from HR or leadership?",
          type: "TEXT",
          orderNo: 1,
          required: true
        }
      ]
    }
  ];
}

function getCategoryOwner(category: string) {
  return category === "EMPLOYEE" ? "HRBP or people operations" : "Support or customer success lead";
}

function getFollowUpGuidance(input: {
  category: string;
  averageScore: number | null;
  lowScoreCount: number;
  responseCount: number;
  textHighlights: string[];
}) {
  const { category, averageScore, lowScoreCount, responseCount, textHighlights } = input;
  const priority =
    lowScoreCount >= 3 || (averageScore !== null && averageScore <= 5.5)
      ? "HIGH"
      : lowScoreCount > 0 || (averageScore !== null && averageScore <= 7)
        ? "MEDIUM"
        : "LOW";

  const actions =
    category === "EMPLOYEE"
      ? [
          "Review named low-score submissions for manager or policy patterns.",
          "Assign HR follow-up within two business days for unresolved issues.",
          "Use the next survey cycle to confirm whether changes improved sentiment."
        ]
      : [
          "Create support follow-up tasks for low-score or unresolved responses.",
          "Review product or onboarding themes with the delivery team this week.",
          "Close the loop with customers who left a contact reference."
        ];

  return {
    priority,
    owner: getCategoryOwner(category),
    summary:
      priority === "HIGH"
        ? `This survey needs active ${category === "EMPLOYEE" ? "HR" : "support"} follow-up.`
        : `This survey is stable, but it still needs an owner for response review.`,
    actions,
    suggestedMessage:
      textHighlights[0] ??
      (category === "EMPLOYEE"
        ? "Thank you. HR will review this feedback and determine whether direct follow-up is needed."
        : "Thank you. Our team will review this feedback and follow up if you requested help."),
    responseCount
  };
}

function buildQuestionInsights(
  survey: {
    questions: Array<{
      id: string;
      prompt: string;
      type: string;
      options: string[] | null;
    }>;
    responses: Array<{
      answers: Record<string, string | number | string[]>;
    }>;
  }
) {
  return survey.questions.map((question) => {
    const values = survey.responses
      .map((response) => response.answers?.[question.id])
      .filter((value): value is string | number | string[] => value !== undefined && value !== null);

    if (question.type === "RATING" || question.type === "NPS") {
      const numeric = values.filter((value): value is number => typeof value === "number");

      return {
        questionId: question.id,
        prompt: question.prompt,
        type: question.type,
        responseCount: numeric.length,
        averageScore: average(numeric),
        highlights: [] as string[],
        optionBreakdown: [] as Array<{ label: string; count: number }>
      };
    }

    if (question.type === "MCQ") {
      const counts = new Map<string, number>();

      for (const value of values) {
        if (typeof value !== "string") {
          continue;
        }

        counts.set(value, (counts.get(value) ?? 0) + 1);
      }

      return {
        questionId: question.id,
        prompt: question.prompt,
        type: question.type,
        responseCount: values.length,
        averageScore: null,
        highlights: [] as string[],
        optionBreakdown: Array.from(counts.entries()).map(([label, count]) => ({ label, count }))
      };
    }

    const textHighlights = values
      .flatMap((value) => (typeof value === "string" ? [value.trim()] : Array.isArray(value) ? value : []))
      .filter(Boolean)
      .slice(0, 3);

    return {
      questionId: question.id,
      prompt: question.prompt,
      type: question.type,
      responseCount: values.length,
      averageScore: null,
      highlights: textHighlights,
      optionBreakdown: [] as Array<{ label: string; count: number }>
    };
  });
}

export const surveyService = {
  getSurveyTemplates,

  async listSurveys(session: RequestSession) {
    const items = await db.survey.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const allScores = items.flatMap((item: any) =>
      item.responses.map((response: any) => response.score).filter((score: unknown): score is number => typeof score === "number")
    );
    const attentionRequired = items.filter((item: any) =>
      item.responses.some((response: any) => typeof response.score === "number" && response.score <= 6)
    ).length;

    return {
      items,
      templates: getSurveyTemplates(),
      meta: {
        total: items.length,
        live: items.filter((item: any) => item.status === "LIVE").length,
        responses: items.reduce((sum: number, item: any) => sum + item.responses.length, 0),
        averageScore: average(allScores),
        attentionRequired
      }
    };
  },

  async createSurvey(session: RequestSession, input: CreateSurveyInput) {
    const created = await db.survey.create({
      data: {
        tenantId: session.tenant.id,
        publicToken: randomUUID(),
        title: input.title,
        description: input.description,
        category: input.category,
        status: input.status,
        isAnonymous: input.isAnonymous,
        createdBy: session.user.id,
        questions: {
          create: input.questions
        }
      },
      include: { questions: true }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "survey.create",
        entityType: "survey",
        entityId: created.id
      }
    });

    return created;
  },

  async updateSurvey(session: RequestSession, surveyId: string, input: UpdateSurveyInput) {
    const existing = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: { questions: { orderBy: { orderNo: "asc" } } }
    });

    if (!existing) {
      throw new Error("Survey not found.");
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.surveyQuestion.deleteMany({
        where: { surveyId: existing.id }
      });

      const survey = await tx.survey.update({
        where: { id: existing.id },
        data: {
          title: input.title,
          description: input.description,
          category: input.category,
          status: input.status,
          isAnonymous: input.isAnonymous,
          publicToken: input.publicToken ?? existing.publicToken ?? randomUUID(),
          questions: {
            create: input.questions
          }
        },
        include: {
          questions: { orderBy: { orderNo: "asc" } },
          responses: { orderBy: { submittedAt: "desc" } }
        }
      });

      return survey;
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "survey.update",
        entityType: "survey",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          category: updated.category,
          questionCount: updated.questions.length
        })
      }
    });

    return updated;
  },

  async getSurveyAnalytics(session: RequestSession, surveyId: string) {
    const survey = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    const scores = survey.responses
      .map((response: any) => response.score)
      .filter((score: unknown): score is number => typeof score === "number");
    const averageScore = average(scores);
    const lowScoreCount = scores.filter((score: number) => score <= 6).length;
    const textHighlights = survey.responses
      .flatMap((response: any) => collectTextAnswers(response.answers))
      .slice(0, 6);
    const guidance = getFollowUpGuidance({
      category: survey.category,
      averageScore,
      lowScoreCount,
      responseCount: survey.responses.length,
      textHighlights
    });

    return {
      surveyId: survey.id,
      averageScore,
      responseCount: survey.responses.length,
      lowScoreCount,
      latestResponseAt: survey.responses[0]?.submittedAt ?? null,
      responseWindowDays: 30,
      namedResponseCount: survey.responses.filter((response: any) => Boolean(response.responderRef)).length,
      questionInsights: buildQuestionInsights(survey),
      textHighlights,
      followUpGuidance: guidance
    };
  },

  async getOpsQueue(session: RequestSession, surveyId?: string) {
    const surveys = await db.survey.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(surveyId ? { id: surveyId } : {})
      },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = surveys.flatMap((survey: any) => {
      const scores = survey.responses
        .map((response: any) => response.score)
        .filter((score: unknown): score is number => typeof score === "number");
      const lowScores = survey.responses.filter(
        (response: any) => typeof response.score === "number" && response.score <= 6
      );
      const lastResponseDays = differenceInDays(survey.responses[0]?.submittedAt);
      const hasScoringQuestion = survey.questions.some((question: any) =>
        question.type === "RATING" || question.type === "NPS"
      );
      const queue: SurveyOpsItem[] = [];

      if (survey.status === "LIVE" && !survey.publicToken) {
        queue.push({
          id: `readiness-${survey.id}`,
          type: "READINESS",
          priority: "critical",
          title: "Live survey is missing a public token",
          summary: `${survey.title} is marked live but is not shareable yet.`,
          reasons: ["Generate or preserve a public token before running a live distribution."],
          actionLabel: "Fix survey setup",
          survey: {
            id: survey.id,
            title: survey.title,
            category: survey.category,
            status: survey.status
          }
        });
      }

      if (survey.status === "LIVE" && !hasScoringQuestion) {
        queue.push({
          id: `scoring-${survey.id}`,
          type: "READINESS",
          priority: "high",
          title: "Survey has no scoring question",
          summary: `${survey.title} is live without a rating or NPS question.`,
          reasons: ["Add a scoring question so follow-up routing can prioritize risk."],
          actionLabel: "Update survey",
          survey: {
            id: survey.id,
            title: survey.title,
            category: survey.category,
            status: survey.status
          }
        });
      }

      if (survey.status === "LIVE" && survey.responses.length === 0) {
        queue.push({
          id: `launch-${survey.id}`,
          type: "LAUNCH",
          priority: "high",
          title: "Live survey has no responses yet",
          summary: `${survey.title} is live but has not collected any responses yet.`,
          reasons: ["Share the survey link or embed it in the intended workflow."],
          actionLabel: "Distribute survey",
          survey: {
            id: survey.id,
            title: survey.title,
            category: survey.category,
            status: survey.status
          }
        });
      }

      if (lowScores.length > 0) {
        queue.push({
          id: `follow-up-${survey.id}`,
          type: "FOLLOW_UP",
          priority: scores.some((score: number) => score <= 4) ? "critical" : "high",
          title: "Low-score responses need follow-up",
          summary: `${survey.title} has ${lowScores.length} low-score response(s) that should be reviewed.`,
          reasons: lowScores
            .slice(0, 3)
            .map((response: any) =>
              typeof response.score === "number"
                ? `Score ${response.score.toFixed(1)} from ${response.responderRef ?? "anonymous responder"}`
                : "Unnamed low-score response"
            ),
          actionLabel: "Create follow-up",
          survey: {
            id: survey.id,
            title: survey.title,
            category: survey.category,
            status: survey.status
          }
        });
      }

      if (survey.status === "LIVE" && lastResponseDays !== null && lastResponseDays >= 14) {
        queue.push({
          id: `stale-${survey.id}`,
          type: "STALE",
          priority: lastResponseDays >= 30 ? "high" : "medium",
          title: "Survey response flow is stale",
          summary: `${survey.title} has not collected a fresh response recently.`,
          reasons: [`Last response was ${lastResponseDays} day(s) ago.`],
          actionLabel: "Refresh distribution",
          survey: {
            id: survey.id,
            title: survey.title,
            category: survey.category,
            status: survey.status
          }
        });
      }

      return queue;
    });

    const priorityRank: Record<SurveyOpsItem["priority"], number> = {
      critical: 0,
      high: 1,
      medium: 2
    };
    items.sort(
      (left: SurveyOpsItem, right: SurveyOpsItem) =>
        priorityRank[left.priority] - priorityRank[right.priority]
    );

    return {
      counts: {
        total: items.length,
        critical: items.filter((item: SurveyOpsItem) => item.priority === "critical").length,
        high: items.filter((item: SurveyOpsItem) => item.priority === "high").length,
        medium: items.filter((item: SurveyOpsItem) => item.priority === "medium").length
      },
      items: items.slice(0, 20)
    };
  },

  async getSurveyReadiness(session: RequestSession, surveyId: string) {
    const survey = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    const scores = survey.responses
      .map((response: any) => response.score)
      .filter((score: unknown): score is number => typeof score === "number");
    const averageScore = average(scores);
    const lowScoreCount = scores.filter((score: number) => score <= 6).length;
    const lastResponseDays = differenceInDays(survey.responses[0]?.submittedAt);
    const hasScoringQuestion = survey.questions.some((question: any) =>
      question.type === "RATING" || question.type === "NPS"
    );
    const blockers: string[] = [];
    const warnings: string[] = [];

    if (survey.status === "LIVE" && !survey.publicToken) {
      blockers.push("Live surveys need a public token so they can be shared or embedded.");
    }

    if (survey.status === "LIVE" && !hasScoringQuestion) {
      blockers.push("Add at least one rating or NPS question before running this survey live.");
    }

    if (survey.status === "CLOSED" && survey.responses.length === 0) {
      warnings.push("This survey was closed without collecting any responses.");
    }

    if (survey.status === "LIVE" && survey.responses.length === 0) {
      warnings.push("This live survey has not received its first response yet.");
    }

    if (lowScoreCount > 0) {
      warnings.push(`${lowScoreCount} low-score response(s) should be routed into follow-up.`); 
    }

    if (lastResponseDays !== null && lastResponseDays >= 14) {
      warnings.push(`Latest response is ${lastResponseDays} day(s) old.`);
    }

    return {
      survey: {
        id: survey.id,
        title: survey.title,
        category: survey.category,
        status: survey.status,
        isAnonymous: survey.isAnonymous
      },
      blockers,
      warnings,
      metrics: {
        questionCount: survey.questions.length,
        responseCount: survey.responses.length,
        lowScoreCount,
        namedResponseCount: survey.responses.filter((response: any) => Boolean(response.responderRef)).length,
        averageScore,
        lastResponseDays
      }
    };
  },

  async getEmbedConfig(session: RequestSession, surveyId: string) {
    const survey = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    if (!survey.publicToken) {
      throw new Error("Survey does not have a public token yet.");
    }

    const publicUrl = `${env.APP_ORIGIN.replace(/\/$/, "")}/survey/${survey.publicToken}`;
    const embedUrl = `${publicUrl}?embed=1`;

    return {
      surveyId: survey.id,
      publicUrl,
      embedUrl,
      shareCopy:
        survey.category === "EMPLOYEE"
          ? "Share this survey after onboarding milestones, policy rollouts, or manager change events."
          : "Share this survey after onboarding, support resolution, or installation milestones.",
      distributionTips: [
        "Use the public link in email, SMS, or chat follow-up sequences.",
        "Use the embed URL for website or portal placement with a tighter frame.",
        "Review responses within one business day when low scores start to cluster."
      ],
      iframeHtml: `<iframe src="${embedUrl}" title="${survey.title.replace(/"/g, "&quot;")}" width="100%" height="720" style="border:0;border-radius:24px;overflow:hidden;" loading="lazy"></iframe>`,
      inlineLinkHtml: `<a href="${publicUrl}" target="_blank" rel="noreferrer">Open ${survey.title}</a>`
    };
  },

  async exportSurvey(session: RequestSession, surveyId: string, query: ExportSurveyQueryInput) {
    const survey = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    const analytics = await this.getSurveyAnalytics(session, surveyId);

    if (query.format === "json") {
      return {
        format: "json",
        generatedAt: new Date().toISOString(),
        data: {
          survey: {
            id: survey.id,
            title: survey.title,
            description: survey.description,
            category: survey.category,
            status: survey.status,
            isAnonymous: survey.isAnonymous
          },
          analytics,
          questions: survey.questions,
          responses: survey.responses
        }
      };
    }

    const rows = survey.responses.map((response: any) => ({
      responseId: response.id,
      responderRef: response.responderRef ?? "",
      submittedAt: response.submittedAt.toISOString(),
      score: response.score ?? "",
      answers: JSON.stringify(response.answers)
    }));

    return {
      format: "csv",
      generatedAt: new Date().toISOString(),
      data: toCsv(rows)
    };
  },

  async getPublicSurvey(surveyToken: string) {
    const survey = await db.survey.findFirst({
      where: {
        publicToken: surveyToken,
        status: "LIVE"
      },
      include: {
        questions: { orderBy: { orderNo: "asc" } }
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    return {
      id: survey.id,
      publicToken: survey.publicToken,
      title: survey.title,
      description: survey.description,
      category: survey.category,
      isAnonymous: survey.isAnonymous,
      questions: survey.questions,
      thankYouTitle: survey.category === "EMPLOYEE" ? "Feedback recorded" : "Thanks for the feedback",
      thankYouMessage:
        survey.category === "EMPLOYEE"
          ? "Your feedback helps StepUp HR and leadership improve the employee experience."
          : "Your feedback helps StepUp support and delivery teams close the loop faster."
    };
  },

  async submitResponse(
    session: RequestSession,
    surveyId: string,
    input: SubmitSurveyResponseInput
  ) {
    const survey = await db.survey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    if (survey.status !== "LIVE") {
      throw new Error("Only live surveys can accept responses.");
    }

    const created = await db.surveyResponse.create({
      data: {
        tenantId: session.tenant.id,
        surveyId: survey.id,
        responderId: survey.isAnonymous ? null : session.user.id,
        responderRef: input.responderRef,
        answers: input.answers,
        score: deriveScore(input.answers)
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "survey.response.create",
        entityType: "survey_response",
        entityId: created.id
      }
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "survey",
      sourceRef: created.id,
      title: `Survey response: ${survey.title}`,
      content: JSON.stringify(input.answers),
      tags: ["survey", survey.category.toLowerCase()]
    });

    return created;
  },

  async submitPublicResponse(surveyToken: string, input: SubmitSurveyResponseInput) {
    const survey = await db.survey.findFirst({
      where: {
        publicToken: surveyToken,
        status: "LIVE"
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    const score = deriveScore(input.answers);
    const created = await db.surveyResponse.create({
      data: {
        tenantId: survey.tenantId,
        surveyId: survey.id,
        responderId: null,
        responderRef: input.responderRef,
        answers: input.answers,
        score
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: survey.tenantId,
        actorId: null,
        action: "survey.response.public_create",
        entityType: "survey_response",
        entityId: created.id
      }
    });

    const guidance = getFollowUpGuidance({
      category: survey.category,
      averageScore: score,
      lowScoreCount: score !== null && score <= 6 ? 1 : 0,
      responseCount: 1,
      textHighlights: collectTextAnswers(input.answers)
    });

    return {
      id: created.id,
      submittedAt: created.submittedAt,
      score,
      followUpGuidance: guidance
    };
  },

  async createFollowUpTicket(
    session: RequestSession,
    surveyId: string,
    input: CreateSurveyFollowUpTicketInput
  ) {
    const survey = await db.survey.findFirst({
      where: {
        id: surveyId,
        tenantId: session.tenant.id
      },
      include: {
        questions: { orderBy: { orderNo: "asc" } },
        responses: { orderBy: { submittedAt: "desc" } }
      }
    });

    if (!survey) {
      throw new Error("Survey not found.");
    }

    const response =
      (input.responseId
        ? survey.responses.find((item: any) => item.id === input.responseId)
        : undefined) ??
      survey.responses.find((item: any) => typeof item.score === "number" && item.score <= 6) ??
      survey.responses[0] ??
      null;

    const textHighlights = response ? collectTextAnswers(response.answers ?? {}).slice(0, 3) : [];
    const requesterEmail =
      input.requesterEmail?.trim().toLowerCase() ||
      (isEmailLike(response?.responderRef) ? String(response?.responderRef).trim().toLowerCase() : "") ||
      `survey-followup+${survey.id}@${session.tenant.slug}.local`;
    const requesterName =
      response?.responderRef && !isEmailLike(response.responderRef) ? String(response.responderRef).trim() : null;
    const priority =
      input.priority ??
      (response && typeof response.score === "number" && response.score <= 4
        ? "HIGH"
        : response && typeof response.score === "number" && response.score <= 6
          ? "MEDIUM"
          : "LOW");
    const inbox = input.inbox ?? (survey.category === "EMPLOYEE" ? "People Ops" : "Customer Feedback");

    const description = [
      `Survey: ${survey.title}`,
      `Category: ${survey.category}`,
      response?.submittedAt ? `Submitted: ${new Date(response.submittedAt).toLocaleString("en-IN")}` : null,
      typeof response?.score === "number" ? `Score: ${response.score.toFixed(1)}` : null,
      requesterName ? `Responder: ${requesterName}` : null,
      textHighlights.length ? `Highlights: ${textHighlights.join(" | ")}` : null,
      input.note?.trim() ? `Operator note: ${input.note.trim()}` : null
    ]
      .filter(Boolean)
      .join("\n");

    const ticket = await deskService.createSystemTicket({
      tenantId: session.tenant.id,
      tenantName: session.tenant.name,
      title: `${survey.category === "EMPLOYEE" ? "Employee survey follow-up" : "Customer survey follow-up"}: ${survey.title}`,
      description,
      channel: "WEB",
      priority,
      requesterEmail,
      requesterName,
      inbox,
      sourceLabel: survey.category === "EMPLOYEE" ? "Survey HR follow-up" : "Survey customer follow-up",
      tags: ["survey", survey.category.toLowerCase(), response ? "response-follow-up" : "survey-review"],
      automationState: {
        origin: {
          type: "SURVEY",
          surveyId: survey.id,
          surveyTitle: survey.title,
          responseId: response?.id ?? null
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "survey.follow_up_ticket.create",
        entityType: "survey",
        entityId: survey.id,
        payload: JSON.stringify({
          responseId: response?.id ?? null,
          ticketId: ticket.id,
          inbox,
          priority
        })
      }
    });

    return {
      surveyId: survey.id,
      responseId: response?.id ?? null,
      ticketId: ticket.id,
      ticketTitle: ticket.title,
      inbox,
      priority
    };
  }
};
