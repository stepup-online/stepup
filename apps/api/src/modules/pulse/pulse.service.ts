import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSurveyInput,
  ExportPulseQueryInput,
  PulseOpsQueryInput,
  SubmitResponseInput,
} from "./pulse.schema";

const db = prisma;

function normalizeStringList(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as string[];
  }
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function computeAverageScore(answers: unknown[]) {
  let total = 0;
  let count = 0;
  for (const answer of answers) {
    if (answer && typeof answer === "object") {
      const record = answer as Record<string, unknown>;
      const value = record.value;
      if (typeof value === "number") {
        total += value;
        count += 1;
      }
    }
  }
  return count > 0 ? Number((total / count).toFixed(2)) : null;
}

function isLowScore(score: number | null) {
  return score !== null && score < 4;
}

function extractTextPreviews(answers: unknown[], limit = 3) {
  const previews: string[] = [];
  for (const answer of answers) {
    if (previews.length >= limit) break;
    if (answer && typeof answer === "object") {
      const record = answer as Record<string, unknown>;
      const value = record.value;
      if (typeof value === "string" && value.trim().length > 0) {
        previews.push(value.trim().slice(0, 200));
      }
    }
  }
  return previews;
}

function buildSurveyTemplates() {
  return [
    {
      key: "weekly-pulse",
      title: "Weekly Team Pulse",
      description: "Quick weekly check-in on morale, workload, and blockers.",
      cadenceLabel: "Weekly",
      recommendedType: "PULSE",
      isAnonymous: true,
      questions: [
        { prompt: "How are you feeling this week?", type: "MOOD" as const },
        {
          prompt: "How manageable was your workload?",
          type: "RATING" as const,
        },
        { prompt: "What should we improve next week?", type: "TEXT" as const },
      ],
    },
    {
      key: "monthly-enps",
      title: "Monthly eNPS",
      description:
        "Net Promoter-style engagement signal across the organization.",
      cadenceLabel: "Monthly",
      recommendedType: "ENPS",
      isAnonymous: true,
      questions: [
        {
          prompt: "How likely are you to recommend this organization?",
          type: "NPS" as const,
        },
        {
          prompt: "What is the primary reason for your score?",
          type: "TEXT" as const,
        },
      ],
    },
    {
      key: "quarterly-engagement",
      title: "Quarterly Engagement",
      description: "Deeper engagement survey with manager and growth themes.",
      cadenceLabel: "Quarterly",
      recommendedType: "ENGAGEMENT",
      isAnonymous: true,
      questions: [
        {
          prompt: "I feel aligned with company goals.",
          type: "RATING" as const,
        },
        { prompt: "My manager supports my growth.", type: "RATING" as const },
        {
          prompt: "What would improve your day-to-day experience?",
          type: "TEXT" as const,
        },
      ],
    },
    {
      key: "onboarding-30",
      title: "30-Day Onboarding Feedback",
      description: "New-hire pulse at 30 days to catch early friction.",
      cadenceLabel: "Once per new hire",
      recommendedType: "ONBOARDING",
      isAnonymous: false,
      questions: [
        {
          prompt: "How supported do you feel so far?",
          type: "RATING" as const,
        },
        {
          prompt: "What could improve your onboarding experience?",
          type: "TEXT" as const,
        },
      ],
    },
    {
      key: "exit-interview",
      title: "Exit Interview",
      description: "Structured exit feedback to reduce regrettable attrition.",
      cadenceLabel: "Once per departing employee",
      recommendedType: "EXIT",
      isAnonymous: false,
      questions: [
        {
          prompt: "What contributed most to your decision to leave?",
          type: "TEXT" as const,
        },
        {
          prompt: "How likely are you to recommend us as an employer?",
          type: "NPS" as const,
        },
      ],
    },
  ];
}

export const pulseService = {
  async listSurveys(session: RequestSession) {
    const surveys = await db.pulseSurvey.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { responses: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    });
    return surveys;
  },

  async listTemplates() {
    return buildSurveyTemplates();
  },

  async createSurvey(session: RequestSession, input: CreateSurveyInput) {
    const created = await db.pulseSurvey.create({
      data: {
        tenantId: session.tenant.id,
        title: input.title,
        description: input.description,
        type: input.type,
        isAnonymous: input.isAnonymous,
        isActive: input.isActive,
        scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : null,
        createdBy: session.user.id,
        questions: {
          create: input.questions.map((question, index) => ({
            prompt: question.prompt,
            type: question.type,
            options: (question.options ?? null) as any,
            orderIndex: question.orderIndex ?? index,
          })),
        },
      },
      include: { questions: true },
    });
    return created;
  },

  async getSurvey(session: RequestSession, surveyId: string) {
    const survey = await db.pulseSurvey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        _count: { select: { responses: true } },
      },
    });
    if (!survey) {
      throw new Error("Survey not found.");
    }
    return survey;
  },

  async submitResponse(
    session: RequestSession,
    surveyId: string,
    input: SubmitResponseInput,
  ) {
    const survey = await db.pulseSurvey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: { questions: true },
    });
    if (!survey) {
      throw new Error("Survey not found.");
    }

    const score = computeAverageScore(input.answers as unknown[]);
    const created = await db.pulseResponse.create({
      data: {
        tenantId: session.tenant.id,
        surveyId: survey.id,
        userId: survey.isAnonymous ? null : session.user.id,
        answers: input.answers as any,
        score,
      },
    });
    return created;
  },

  async getSurveyReport(session: RequestSession, surveyId: string) {
    const survey = await db.pulseSurvey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        responses: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
    if (!survey) {
      throw new Error("Survey not found.");
    }

    const responses = survey.responses;
    const scoredResponses = responses.filter(
      (response: any) => typeof response.score === "number",
    );
    const averageScore = scoredResponses.length
      ? Number(
          (
            scoredResponses.reduce(
              (sum: number, response: any) => sum + Number(response.score ?? 0),
              0,
            ) / scoredResponses.length
          ).toFixed(2),
        )
      : null;

    const textResponses = responses.filter((response: any) => {
      const answers = Array.isArray(response.answers) ? response.answers : [];
      return answers.some((answer: any) => typeof answer?.value === "string");
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentResponses = responses.filter(
      (response: any) => new Date(response.createdAt) >= sevenDaysAgo,
    );

    const questionInsights = survey.questions.map((question: any) => {
      const questionResponses = responses
        .map((response: any) => {
          const answers = Array.isArray(response.answers)
            ? response.answers
            : [];
          return answers.find(
            (answer: any) => answer?.questionId === question.id,
          );
        })
        .filter(Boolean);

      const numericAnswers = questionResponses.filter(
        (answer: any) => typeof answer?.value === "number",
      );
      const textAnswers = questionResponses
        .filter((answer: any) => typeof answer?.value === "string")
        .map((answer: any) => String(answer.value).trim())
        .filter((value: string) => value.length > 0);

      const questionAverageScore = numericAnswers.length
        ? Number(
            (
              numericAnswers.reduce(
                (sum: number, answer: any) => sum + Number(answer.value ?? 0),
                0,
              ) / numericAnswers.length
            ).toFixed(2),
          )
        : null;

      const topAnswers = Array.from(new Set(textAnswers)).slice(0, 5);

      return {
        questionId: question.id,
        prompt: question.prompt,
        type: question.type,
        responseCount: questionResponses.length,
        averageScore: questionAverageScore,
        topAnswers,
      };
    });

    const responseHighlights = responses.slice(0, 8).map((response: any) => ({
      id: response.id,
      createdAt: response.createdAt,
      score: typeof response.score === "number" ? response.score : null,
      preview:
        extractTextPreviews(
          Array.isArray(response.answers) ? response.answers : [],
          1,
        )[0] ?? "",
    }));

    return {
      survey: {
        id: survey.id,
        title: survey.title,
        type: survey.type,
        isAnonymous: survey.isAnonymous,
        isActive: survey.isActive,
        scheduledFor: survey.scheduledFor,
        questionCount: survey.questions.length,
      },
      totals: {
        responses: responses.length,
        scoredResponses: scoredResponses.length,
        averageScore,
        textResponses: textResponses.length,
        recentResponses: recentResponses.length,
      },
      questionInsights,
      responseHighlights,
    };
  },

  async getSurveyReadiness(session: RequestSession, surveyId: string) {
    const survey = await db.pulseSurvey.findFirst({
      where: { id: surveyId, tenantId: session.tenant.id },
      include: {
        questions: true,
        responses: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!survey) {
      throw new Error("Survey not found.");
    }

    const responses = survey.responses;
    const scoredResponses = responses.filter(
      (response: any) => typeof response.score === "number",
    );
    const lowScoreCount = scoredResponses.filter((response: any) =>
      isLowScore(response.score),
    ).length;

    const lastResponse = responses[0] ?? null;
    const lastResponseDays = lastResponse
      ? Math.floor(
          (Date.now() - new Date(lastResponse.createdAt).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : null;

    const blockers: string[] = [];
    const warnings: string[] = [];

    if (!survey.isActive) {
      blockers.push("Survey is not active.");
    }
    if (survey.questions.length === 0) {
      blockers.push("Survey has no questions.");
    }
    if (responses.length === 0) {
      warnings.push("No responses yet.");
    }
    if (lowScoreCount > 0) {
      warnings.push(`${lowScoreCount} low-score responses need follow-up.`);
    }
    if (lastResponseDays !== null && lastResponseDays > 30) {
      warnings.push("Last response was more than 30 days ago.");
    }

    return {
      survey: {
        id: survey.id,
        title: survey.title,
        type: survey.type,
        isActive: survey.isActive,
        scheduledFor: survey.scheduledFor,
      },
      blockers,
      warnings,
      metrics: {
        questionCount: survey.questions.length,
        responseCount: responses.length,
        lowScoreCount,
        averageScore: scoredResponses.length
          ? Number(
              (
                scoredResponses.reduce(
                  (sum: number, response: any) =>
                    sum + Number(response.score ?? 0),
                  0,
                ) / scoredResponses.length
              ).toFixed(2),
            )
          : null,
        lastResponseDays,
      },
    };
  },

  async getAnalytics(session: RequestSession) {
    const [surveys, responses, users] = await Promise.all([
      db.pulseSurvey.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          questions: true,
          responses: { orderBy: { createdAt: "desc" } },
        },
        orderBy: [{ updatedAt: "desc" }],
      }),
      db.pulseResponse.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { createdAt: "desc" },
      }),
      db.user.findMany({
        where: { tenantId: session.tenant.id },
        select: {
          id: true,
          fullName: true,
          managerId: true,
        },
      }),
    ]);

    const totalSurveys = surveys.length;
    const totalResponses = responses.length;

    const scoredResponses = responses.filter(
      (response: any) => typeof response.score === "number",
    );
    const averageEngagement = scoredResponses.length
      ? Number(
          (
            scoredResponses.reduce(
              (sum: number, response: any) => sum + Number(response.score ?? 0),
              0,
            ) / scoredResponses.length
          ).toFixed(2),
        )
      : null;

    const npsResponses = responses.filter((response: any) => {
      const answers = Array.isArray(response.answers) ? response.answers : [];
      return answers.some(
        (answer: any) =>
          typeof answer?.value === "number" &&
          answer.value >= 0 &&
          answer.value <= 10,
      );
    });
    const enpsEstimate = npsResponses.length
      ? (() => {
          const promoters = npsResponses.filter((response: any) => {
            const answers = Array.isArray(response.answers)
              ? response.answers
              : [];
            return answers.some(
              (answer: any) =>
                typeof answer?.value === "number" && answer.value >= 9,
            );
          }).length;
          const detractors = npsResponses.filter((response: any) => {
            const answers = Array.isArray(response.answers)
              ? response.answers
              : [];
            return answers.some(
              (answer: any) =>
                typeof answer?.value === "number" && answer.value <= 6,
            );
          }).length;
          return Number(
            (((promoters - detractors) / npsResponses.length) * 100).toFixed(1),
          );
        })()
      : null;

    const now = new Date();
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    const scheduled = surveys.filter((survey: any) => {
      const scheduledFor = survey.scheduledFor
        ? new Date(survey.scheduledFor)
        : null;
      return (
        survey.isActive &&
        scheduledFor &&
        scheduledFor <= thirtyDaysFromNow &&
        scheduledFor >= now
      );
    }).length;

    const overdue = surveys.filter((survey: any) => {
      const scheduledFor = survey.scheduledFor
        ? new Date(survey.scheduledFor)
        : null;
      return !survey.isActive && scheduledFor && scheduledFor < now;
    }).length;

    const launchingSoon = surveys.filter((survey: any) => {
      const scheduledFor = survey.scheduledFor
        ? new Date(survey.scheduledFor)
        : null;
      return (
        survey.isActive &&
        scheduledFor &&
        scheduledFor <= sevenDaysFromNow &&
        scheduledFor >= now
      );
    }).length;

    const surveySummaries = surveys.map((survey: any) => {
      const surveyResponses = survey.responses ?? [];
      const scored = surveyResponses.filter(
        (response: any) => typeof response.score === "number",
      );
      const avgScore = scored.length
        ? Number(
            (
              scored.reduce(
                (sum: number, response: any) =>
                  sum + Number(response.score ?? 0),
                0,
              ) / scored.length
            ).toFixed(2),
          )
        : null;

      const textPreviews: string[] = [];
      for (const response of surveyResponses) {
        const previews = extractTextPreviews(
          Array.isArray(response.answers) ? response.answers : [],
          2,
        );
        textPreviews.push(...previews);
      }

      const scheduledFor = survey.scheduledFor
        ? new Date(survey.scheduledFor)
        : null;
      let scheduleState = "Not scheduled";
      if (scheduledFor) {
        scheduleState = scheduledFor < now ? "Overdue" : "Scheduled";
      } else if (survey.isActive) {
        scheduleState = "Live";
      }

      return {
        id: survey.id,
        title: survey.title,
        type: survey.type,
        responseCount: surveyResponses.length,
        averageScore: avgScore,
        questionCount: survey.questions.length,
        keyThemes: Array.from(new Set(textPreviews)).slice(0, 4),
        scheduleState,
      };
    });

    const upcomingSurveys = surveys
      .filter((survey: any) => {
        const scheduledFor = survey.scheduledFor
          ? new Date(survey.scheduledFor)
          : null;
        return survey.isActive && scheduledFor && scheduledFor >= now;
      })
      .slice(0, 6)
      .map((survey: any) => ({
        id: survey.id,
        title: survey.title,
        scheduledFor: survey.scheduledFor,
        type: survey.type,
      }));

    const allTextHighlights: string[] = [];
    for (const response of responses) {
      const previews = extractTextPreviews(
        Array.isArray(response.answers) ? response.answers : [],
        1,
      );
      allTextHighlights.push(...previews);
    }

    const textAiSummary =
      allTextHighlights.length > 0
        ? `Top themes from open-text responses: ${Array.from(new Set(allTextHighlights)).slice(0, 6).join("; ")}.`
        : null;

    // ⚡ Bolt Optimization: Pre-calculate O(1) user lookups.
    // Replaces O(N^2) users.find() inside loops with O(N) map construction and O(1) retrieval,
    // significantly reducing main thread blocking and improving analytics processing time.
    const usersMap = new Map(users.map((u) => [u.id, u]));

    const managerMap = new Map<
      string,
      {
        managerId: string;
        managerName: string;
        directReports: number;
        scores: number[];
      }
    >();
    for (const user of users) {
      if (user.managerId) {
        const manager = usersMap.get(user.managerId);
        if (manager) {
          const key = manager.id;
          if (!managerMap.has(key)) {
            managerMap.set(key, {
              managerId: manager.id,
              managerName: manager.fullName,
              directReports: 0,
              scores: [],
            });
          }
          const entry = managerMap.get(key)!;
          entry.directReports += 1;
        }
      }
    }

    for (const response of responses) {
      if (response.userId) {
        const user = usersMap.get(response.userId);
        if (user?.managerId && typeof response.score === "number") {
          const entry = managerMap.get(user.managerId);
          if (entry) {
            entry.scores.push(response.score);
          }
        }
      }
    }

    const managerBenchmarks = Array.from(managerMap.values()).map((entry) => {
      const averageScore = entry.scores.length
        ? Number(
            (
              entry.scores.reduce((sum, score) => sum + score, 0) /
              entry.scores.length
            ).toFixed(2),
          )
        : null;
      return {
        managerId: entry.managerId,
        managerName: entry.managerName,
        averageScore,
        directReports: entry.directReports,
        varianceFromOrg:
          averageScore !== null && averageEngagement !== null
            ? Number((averageScore - averageEngagement).toFixed(2))
            : null,
      };
    });

    const questionInsights = surveys.map((survey: any) => {
      const surveyResponses = survey.responses ?? [];
      return {
        surveyId: survey.id,
        surveyTitle: survey.title,
        questions: survey.questions.map((question: any) => {
          const questionResponses = surveyResponses
            .map((response: any) => {
              const answers = Array.isArray(response.answers)
                ? response.answers
                : [];
              return answers.find(
                (answer: any) => answer?.questionId === question.id,
              );
            })
            .filter(Boolean);

          const numericAnswers = questionResponses.filter(
            (answer: any) => typeof answer?.value === "number",
          );
          const textAnswers = questionResponses
            .filter((answer: any) => typeof answer?.value === "string")
            .map((answer: any) => String(answer.value).trim())
            .filter((value: string) => value.length > 0);

          const avgScore = numericAnswers.length
            ? Number(
                (
                  numericAnswers.reduce(
                    (sum: number, answer: any) =>
                      sum + Number(answer.value ?? 0),
                    0,
                  ) / numericAnswers.length
                ).toFixed(2),
              )
            : null;

          return {
            questionId: question.id,
            prompt: question.prompt,
            type: question.type,
            responseCount: questionResponses.length,
            averageScore: avgScore,
            highlights: Array.from(new Set(textAnswers)).slice(0, 3),
          };
        }),
      };
    });

    const actionRecommendations: Array<{
      managerId: string;
      managerName: string;
      severity: string;
      recommendedOwner: string;
      summary: string;
      actions: string[];
    }> = [];

    for (const benchmark of managerBenchmarks) {
      if (
        benchmark.varianceFromOrg !== null &&
        benchmark.varianceFromOrg < -1
      ) {
        actionRecommendations.push({
          managerId: benchmark.managerId,
          managerName: benchmark.managerName,
          severity: "high",
          recommendedOwner: "People Ops",
          summary: `${benchmark.managerName}'s team sentiment is significantly below org average.`,
          actions: ["Schedule 1:1s", "Review blockers", "Check workload"],
        });
      }
    }

    const recommendedTemplates = buildSurveyTemplates().filter((template) => {
      const hasMatchingSurvey = surveys.some(
        (survey: any) => survey.type === template.recommendedType,
      );
      return !hasMatchingSurvey;
    });

    return {
      totalSurveys,
      totalResponses,
      averageEngagement,
      enpsEstimate,
      responseWindowDays: 30,
      scheduleHealth: {
        scheduled,
        overdue,
        launchingSoon,
      },
      surveySummaries,
      upcomingSurveys,
      textHighlights: Array.from(new Set(allTextHighlights)).slice(0, 10),
      textAiSummary,
      managerBenchmarks,
      questionInsights,
      actionRecommendations,
      recommendedTemplates,
    };
  },

  async getOpsQueue(session: RequestSession, surveyId?: string) {
    const surveys = await db.pulseSurvey.findMany({
      where: {
        tenantId: session.tenant.id,
        ...(surveyId ? { id: surveyId } : {}),
      },
      include: {
        questions: true,
        responses: { orderBy: { createdAt: "desc" } },
      },
    });

    const items: Array<{
      id: string;
      type: string;
      priority: "critical" | "high" | "medium";
      title: string;
      summary: string;
      reasons: string[];
      actionLabel: string;
      survey: { id: string; title: string; type: string; isActive: boolean };
    }> = [];

    for (const survey of surveys) {
      const responses = survey.responses ?? [];
      const scored = responses.filter(
        (response: any) => typeof response.score === "number",
      );
      const lowScores = scored.filter((response: any) =>
        isLowScore(response.score),
      );

      if (
        !survey.isActive &&
        survey.scheduledFor &&
        new Date(survey.scheduledFor) < new Date()
      ) {
        items.push({
          id: `ops-schedule-${survey.id}`,
          type: "SCHEDULE",
          priority: "high",
          title: `Overdue schedule: ${survey.title}`,
          summary: "Survey schedule has passed but it remains inactive.",
          reasons: ["Scheduled time passed", "Survey is inactive"],
          actionLabel: "Activate survey",
          survey: {
            id: survey.id,
            title: survey.title,
            type: survey.type,
            isActive: survey.isActive,
          },
        });
      }

      if (lowScores.length > 0) {
        items.push({
          id: `ops-sentiment-${survey.id}`,
          type: "SENTIMENT",
          priority: lowScores.length >= 3 ? "critical" : "high",
          title: `Low sentiment in ${survey.title}`,
          summary: `${lowScores.length} low-score responses detected.`,
          reasons: ["Average score below threshold"],
          actionLabel: "Review responses",
          survey: {
            id: survey.id,
            title: survey.title,
            type: survey.type,
            isActive: survey.isActive,
          },
        });
      }

      if (responses.length === 0 && survey.isActive) {
        const scheduledFor = survey.scheduledFor
          ? new Date(survey.scheduledFor)
          : null;
        const daysSinceLaunch = scheduledFor
          ? Math.floor(
              (Date.now() - scheduledFor.getTime()) / (1000 * 60 * 60 * 24),
            )
          : null;
        if (daysSinceLaunch !== null && daysSinceLaunch > 7) {
          items.push({
            id: `ops-engagement-${survey.id}`,
            type: "ENGAGEMENT",
            priority: "medium",
            title: `Low participation in ${survey.title}`,
            summary: "No responses recorded despite active status.",
            reasons: ["Zero responses after 7 days"],
            actionLabel: "Nudge participants",
            survey: {
              id: survey.id,
              title: survey.title,
              type: survey.type,
              isActive: survey.isActive,
            },
          });
        }
      }
    }

    const critical = items.filter(
      (item) => item.priority === "critical",
    ).length;
    const high = items.filter((item) => item.priority === "high").length;
    const medium = items.filter((item) => item.priority === "medium").length;

    return {
      counts: { total: items.length, critical, high, medium },
      items,
    };
  },

  async exportData(session: RequestSession, input: ExportPulseQueryInput) {
    const surveys = await db.pulseSurvey.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        questions: true,
        responses: { orderBy: { createdAt: "desc" } },
      },
    });

    if (input.format === "csv") {
      const rows = [
        "surveyId,surveyTitle,type,responseId,createdAt,score",
        ...surveys.flatMap((survey: any) =>
          survey.responses.map((response: any) =>
            [
              survey.id,
              survey.title,
              survey.type,
              response.id,
              new Date(response.createdAt).toISOString(),
              response.score ?? "",
            ]
              .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
              .join(","),
          ),
        ),
      ];
      return {
        format: "csv",
        generatedAt: new Date().toISOString(),
        data: rows.join("\n"),
      };
    }

    return {
      format: "json",
      generatedAt: new Date().toISOString(),
      data: surveys.map((survey: any) => ({
        id: survey.id,
        title: survey.title,
        type: survey.type,
        responseCount: survey.responses.length,
        questionCount: survey.questions.length,
      })),
    };
  },
};
