import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { chatWithLocalAi } from "../../lib/local-ai";
import { ollamaChat, ollamaIsAvailable, ollamaEmbed } from "../../lib/ollama";
import type { RequestSession } from "../../types/fastify";
import type {
  AtmaAskInput,
  AtmaEmbedInput,
  AtmaGenerateInput,
  AtmaKnowledgeItemInput,
  AtmaMemoryInput,
  AtmaProfileInput
} from "./atma.schema";

function lowerIncludes(value: string, terms: string[]) {
  const text = value.toLowerCase();
  return terms.some((term) => text.includes(term.toLowerCase()));
}

function countWords(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function daysBetween(value: Date | string) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((Date.now() - time) / (1000 * 60 * 60 * 24));
}

function jsonList(values: unknown) {
  if (!Array.isArray(values) || values.length === 0) {
    return "[]";
  }

  return JSON.stringify(values, null, 2);
}

function buildSystemPrompt(options: {
  tenantName: string;
  profile: any | null;
  memories: any[];
  knowledgeItems: any[];
}) {
  const { tenantName, profile, memories, knowledgeItems } = options;

  return [
    `You are ATMA, the internal AI copilot for the tenant "${tenantName}".`,
    "You must answer using the provided tenant profile, saved memories, and knowledge items.",
    "Do not claim to remember anything that is not in the provided context.",
    "When the user asks what you remember, explicitly summarize the memory and profile context from the database.",
    "Be concise, helpful, and factual.",
    "",
    "Tenant profile:",
    JSON.stringify(
      {
        preferredName: profile?.preferredName ?? null,
        roleFocus: profile?.roleFocus ?? null,
        workStyle: profile?.workStyle ?? null,
        responseStyle: profile?.responseStyle ?? null,
        companyMission: profile?.companyMission ?? null,
        companyContext: profile?.companyContext ?? null,
        personalContext: profile?.personalContext ?? null,
        rememberedSummary: profile?.rememberedSummary ?? null,
        priorityThemes: profile?.priorityThemes ?? []
      },
      null,
      2
    ),
    "",
    "Saved memories:",
    jsonList(
      memories.map((memory) => ({
        title: memory.title,
        content: memory.content,
        scope: memory.scope,
        source: memory.source,
        tags: memory.tags ?? []
      }))
    ),
    "",
    "Knowledge items:",
    jsonList(
      knowledgeItems.map((item) => ({
        title: item.title,
        content: item.content,
        sourceModule: item.sourceModule,
        sourceRef: item.sourceRef,
        isPinned: item.isPinned,
        tags: item.tags ?? []
      }))
    )
  ].join("\n");
}

function getRelevantMemories(prompt: string, memories: any[]) {
  const promptTerms = prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((term) => term.trim())
    .filter((term) => term.length > 2);

  const scored = memories
    .map((memory) => {
      const haystack = `${memory.title} ${memory.content} ${JSON.stringify(memory.tags ?? [])}`.toLowerCase();
      const score = promptTerms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
      return { memory, score };
    })
    .sort((left, right) => right.score - left.score || +new Date(right.memory.updatedAt) - +new Date(left.memory.updatedAt));

  const relevant = scored.filter((entry) => entry.score > 0).map((entry) => entry.memory);
  return relevant.length > 0 ? relevant.slice(0, 6) : memories.slice(0, 6);
}

function getRelevantKnowledge(prompt: string, knowledgeItems: any[]) {
  const promptTerms = prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .map((term) => term.trim())
    .filter((term) => term.length > 2);

  const scored = knowledgeItems
    .map((item) => {
      const haystack = `${item.title} ${item.content} ${item.sourceModule} ${JSON.stringify(item.tags ?? [])}`.toLowerCase();
      const score = (item.isPinned ? 2 : 0) + promptTerms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
      return { item, score };
    })
    .sort((left, right) => right.score - left.score || +new Date(right.item.updatedAt) - +new Date(left.item.updatedAt));

  return scored.slice(0, 6).map((entry) => entry.item);
}

function getConversationReadiness(options: {
  conversation: any;
  messages: any[];
  profile: any | null;
  memories: any[];
  knowledgeItems: any[];
}) {
  const { conversation, messages, profile, memories, knowledgeItems } = options;
  const blockers: string[] = [];
  const warnings: string[] = [];
  const userMessages = messages.filter((message) => message.role === "user");
  const assistantMessages = messages.filter((message) => message.role === "assistant");
  const latestAssistant = assistantMessages[assistantMessages.length - 1] ?? null;
  const latestUser = userMessages[userMessages.length - 1] ?? null;
  const pinnedKnowledgeCount = knowledgeItems.filter((item) => item.isPinned).length;
  const recentSharedMemories = memories.filter((memory) => {
    const scope = String(memory.scope ?? "");
    return (scope === "COMPANY" || scope === "SHARED") && daysBetween(memory.updatedAt) <= 30;
  }).length;
  const profileCompleteness = [
    profile?.preferredName,
    profile?.roleFocus,
    profile?.responseStyle,
    profile?.companyMission,
    profile?.companyContext,
    profile?.personalContext
  ].filter(Boolean).length;

  if (!profile || profileCompleteness < 3) {
    warnings.push("ATMA profile is still thin, so responses may miss your preferred working style.");
  }

  if (pinnedKnowledgeCount === 0) {
    warnings.push("No pinned company knowledge is guiding ATMA yet.");
  }

  if (recentSharedMemories === 0) {
    warnings.push("There are no recent shared/company memories in circulation for ATMA to lean on.");
  }

  if (!latestAssistant) {
    blockers.push("This conversation has no ATMA answer yet.");
  }

  if (latestAssistant && lowerIncludes(latestAssistant.content, ["i don't know", "not enough context", "not in the provided context"])) {
    warnings.push("ATMA recently reported low context confidence in this thread.");
  }

  if (latestUser && latestAssistant && latestUser.createdAt > latestAssistant.createdAt) {
    blockers.push("The latest user question still needs an ATMA reply.");
  }

  if (messages.length >= 10) {
    warnings.push("This thread is getting long. Save durable context into memory or knowledge so it stays grounded.");
  }

  if (latestAssistant && countWords(latestAssistant.content) < 25) {
    warnings.push("The latest ATMA answer is very short and may need follow-up or grounding.");
  }

  const recommendedAction =
    blockers.length > 0
      ? "reply_or_reground"
      : pinnedKnowledgeCount === 0
        ? "pin_knowledge"
        : recentSharedMemories === 0
          ? "save_shared_memory"
          : "review_thread";

  return {
    conversation: {
      id: conversation.id,
      title: conversation.title,
      lastMessageAt: conversation.lastMessageAt
    },
    blockers,
    warnings,
    recommendedAction,
    metrics: {
      messageCount: messages.length,
      userMessages: userMessages.length,
      assistantMessages: assistantMessages.length,
      pinnedKnowledgeCount,
      recentSharedMemories,
      profileCompleteness
    }
  };
}

async function askOllama(options: {
  prompt: string;
  tenantName: string;
  profile: any | null;
  memories: any[];
  knowledgeItems: any[];
  conversationMessages: any[];
}) {
  const systemPrompt = buildSystemPrompt(options);
  const conversationHistory = options.conversationMessages.slice(-10).map((message) => ({
    role: (message.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
    content: message.content
  }));
  const answer = await chatWithLocalAi(
    [
      {
        role: "system",
        content: systemPrompt
      },
      ...conversationHistory
    ],
    {
      model: env.OLLAMA_MODEL,
      temperature: 0.2
    }
  );

  const suggestions = lowerIncludes(options.prompt, ["remember", "memory", "know about me"])
    ? ["Add a personal memory", "Pin company knowledge", "Update your ATMA profile"]
    : ["Save a recurring preference", "Add company knowledge", "Ask ATMA for a summary of what it knows"];

  return {
    answer,
    suggestions
  };
}

export const atmaService = {
  async getHome(session: RequestSession) {
    const [profile, memories, knowledgeItems, conversations] = await Promise.all([
      prisma.atmaProfile.findUnique({
        where: {
          tenantId_userId: {
            tenantId: session.tenant.id,
            userId: session.user.id
          }
        }
      }),
      prisma.atmaMemory.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [{ userId: session.user.id }, { scope: { in: ["COMPANY", "SHARED"] } }]
        },
        orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
        take: 8
      }),
      prisma.atmaKnowledgeItem.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        take: 8
      }),
      prisma.atmaConversation.findMany({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id
        },
        orderBy: { lastMessageAt: "desc" },
        take: 6,
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 2
          }
        }
      })
    ]);

    return {
      profile,
      memories,
      knowledgeItems,
      conversations,
      metrics: {
        profileCompleteness: [
          profile?.preferredName,
          profile?.roleFocus,
          profile?.responseStyle,
          profile?.companyMission,
          profile?.companyContext,
          profile?.personalContext
        ].filter(Boolean).length,
        pinnedKnowledge: knowledgeItems.filter((item) => item.isPinned).length,
        sharedMemories: memories.filter((item) => item.scope === "COMPANY" || item.scope === "SHARED").length
      }
    };
  },

  async updateProfile(session: RequestSession, input: AtmaProfileInput) {
    const profile = await prisma.atmaProfile.upsert({
      where: {
        tenantId_userId: {
          tenantId: session.tenant.id,
          userId: session.user.id
        }
      },
      update: input,
      create: {
        tenantId: session.tenant.id,
        userId: session.user.id,
        ...input
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "atma.profile.upsert",
        entityType: "atma_profile",
        entityId: profile.id,
        payload: JSON.stringify(input)
      }
    });

    return profile;
  },

  async createMemory(session: RequestSession, input: AtmaMemoryInput) {
    const memory = await prisma.atmaMemory.create({
      data: {
        tenantId: session.tenant.id,
        userId: input.scope === "PERSONAL" ? session.user.id : null,
        ...input
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "atma.memory.create",
        entityType: "atma_memory",
        entityId: memory.id,
        payload: JSON.stringify({ title: memory.title, scope: memory.scope })
      }
    });

    return memory;
  },

  async getMemories(session: RequestSession) {
    return prisma.atmaMemory.findMany({
      where: {
        tenantId: session.tenant.id,
        OR: [{ userId: session.user.id }, { scope: { in: ["COMPANY", "SHARED"] } }]
      },
      orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
      take: 50
    });
  },

  async createKnowledgeItem(session: RequestSession, input: AtmaKnowledgeItemInput) {
    const knowledgeItem = await prisma.atmaKnowledgeItem.create({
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
        action: "atma.knowledge.create",
        entityType: "atma_knowledge_item",
        entityId: knowledgeItem.id,
        payload: JSON.stringify({ title: knowledgeItem.title, sourceModule: knowledgeItem.sourceModule })
      }
    });

    return knowledgeItem;
  },

  async getKnowledgeItems(session: RequestSession) {
    return prisma.atmaKnowledgeItem.findMany({
      where: { tenantId: session.tenant.id },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
      take: 50
    });
  },

  async ask(session: RequestSession, input: AtmaAskInput) {
    const conversation =
      input.conversationId
        ? await prisma.atmaConversation.findFirst({
            where: {
              id: input.conversationId,
              tenantId: session.tenant.id,
              userId: session.user.id
            }
          })
        : await prisma.atmaConversation.create({
            data: {
              tenantId: session.tenant.id,
              userId: session.user.id,
              title: input.prompt.slice(0, 80)
            }
          });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    await prisma.atmaConversationMessage.create({
      data: {
        conversationId: conversation.id,
        tenantId: session.tenant.id,
        userId: session.user.id,
        role: "user",
        content: input.prompt
      }
    });

    const [tenant, profile, memories, knowledgeItems, conversationMessages] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: session.tenant.id }, select: { name: true } }),
      prisma.atmaProfile.findUnique({
        where: {
          tenantId_userId: {
            tenantId: session.tenant.id,
            userId: session.user.id
          }
        }
      }),
      prisma.atmaMemory.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [{ userId: session.user.id }, { scope: { in: ["COMPANY", "SHARED"] } }]
        },
        orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
        take: 6
      }),
      prisma.atmaKnowledgeItem.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        take: 6
      }),
      prisma.atmaConversationMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: { createdAt: "asc" },
        take: 12
      })
    ]);

    const selectedMemories = getRelevantMemories(input.prompt, memories);
    const selectedKnowledgeItems = getRelevantKnowledge(input.prompt, knowledgeItems);

    const response = await askOllama({
      prompt: input.prompt,
      tenantName: tenant?.name ?? "your company",
      profile,
      memories: selectedMemories,
      knowledgeItems: selectedKnowledgeItems,
      conversationMessages
    });

    const assistantMessage = await prisma.atmaConversationMessage.create({
      data: {
        conversationId: conversation.id,
        tenantId: session.tenant.id,
        userId: session.user.id,
        role: "assistant",
        content: response.answer,
        citations: response.suggestions
      }
    });

    await prisma.atmaConversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: assistantMessage.createdAt }
    });

    if (selectedMemories.length > 0) {
      await prisma.atmaMemory.updateMany({
        where: {
          id: { in: selectedMemories.map((memory) => memory.id) },
          tenantId: session.tenant.id
        },
        data: { lastUsedAt: assistantMessage.createdAt }
      });
    }

    if (lowerIncludes(input.prompt, ["remember", "always", "preference", "note this"])) {
      await prisma.atmaMemory.create({
        data: {
          tenantId: session.tenant.id,
          userId: session.user.id,
          scope: "PERSONAL",
          source: "CHAT",
          title: `Preference from ${assistantMessage.createdAt.toISOString().slice(0, 10)}`,
          content: input.prompt
        }
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "atma.chat.ask",
        entityType: "atma_conversation",
        entityId: conversation.id,
        payload: JSON.stringify({ prompt: input.prompt.slice(0, 240) })
      }
    });

    return {
      conversationId: conversation.id,
      answer: response.answer,
      suggestions: response.suggestions,
      grounding: {
        memoriesUsed: selectedMemories.map((memory) => ({
          id: memory.id,
          title: memory.title,
          scope: memory.scope
        })),
        knowledgeUsed: selectedKnowledgeItems.map((item) => ({
          id: item.id,
          title: item.title,
          sourceModule: item.sourceModule
        }))
      }
    };
  },

  async getConversationReadiness(session: RequestSession, conversationId: string) {
    const conversation = await prisma.atmaConversation.findFirst({
      where: {
        id: conversationId,
        tenantId: session.tenant.id,
        userId: session.user.id
      }
    });

    if (!conversation) {
      throw new Error("Conversation not found.");
    }

    const [profile, memories, knowledgeItems, messages] = await Promise.all([
      prisma.atmaProfile.findUnique({
        where: {
          tenantId_userId: {
            tenantId: session.tenant.id,
            userId: session.user.id
          }
        }
      }),
      prisma.atmaMemory.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [{ userId: session.user.id }, { scope: { in: ["COMPANY", "SHARED"] } }]
        },
        orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
        take: 20
      }),
      prisma.atmaKnowledgeItem.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        take: 20
      }),
      prisma.atmaConversationMessage.findMany({
        where: { conversationId },
        orderBy: { createdAt: "asc" }
      })
    ]);

    return getConversationReadiness({
      conversation,
      messages,
      profile,
      memories,
      knowledgeItems
    });
  },

  async getOpsQueue(session: RequestSession) {
    const [profile, memories, knowledgeItems, conversations] = await Promise.all([
      prisma.atmaProfile.findUnique({
        where: {
          tenantId_userId: {
            tenantId: session.tenant.id,
            userId: session.user.id
          }
        }
      }),
      prisma.atmaMemory.findMany({
        where: {
          tenantId: session.tenant.id,
          OR: [{ userId: session.user.id }, { scope: { in: ["COMPANY", "SHARED"] } }]
        },
        orderBy: [{ lastUsedAt: "desc" }, { updatedAt: "desc" }],
        take: 30
      }),
      prisma.atmaKnowledgeItem.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
        take: 30
      }),
      prisma.atmaConversation.findMany({
        where: {
          tenantId: session.tenant.id,
          userId: session.user.id
        },
        orderBy: { lastMessageAt: "desc" },
        take: 12,
        include: {
          messages: {
            orderBy: { createdAt: "asc" },
            take: 12
          }
        }
      })
    ]);

    const items = conversations
      .map((conversation) => {
        const readiness = getConversationReadiness({
          conversation,
          messages: conversation.messages,
          profile,
          memories,
          knowledgeItems
        });
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (reasons.length === 0) {
          return null;
        }

        return {
          id: conversation.id,
          title: conversation.title,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.warnings.some((warning) => lowerIncludes(warning, ["low context confidence", "thin"]))
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          lastMessageAt: conversation.lastMessageAt
        };
      })
      .filter(Boolean);

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },

  async generateWithFallback(_session: RequestSession, input: AtmaGenerateInput) {
    const available = await ollamaIsAvailable();
    if (available) {
      const text = await ollamaChat(input.prompt, { system: input.system });
      return { source: "ollama" as const, text };
    }
    return { source: "fallback" as const, text: `[FALLBACK] Echo: ${input.prompt}` };
  },

  async embed(_session: RequestSession, input: AtmaEmbedInput) {
    const embedding = await ollamaEmbed(input.text);
    return { embedding };
  }
};
