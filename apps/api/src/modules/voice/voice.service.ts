import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { chatWithLocalAi } from "../../lib/local-ai";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateVoiceGenerationInput,
  CreateVoicePresetInput,
  ExportVoiceGenerationQueryInput,
  UpdateVoiceGenerationStatusInput
} from "./voice.schema";

const db = prisma as any;

function parseShortcutConfig(value: unknown) {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function countWords(text: string | null | undefined) {
  const trimmed = text?.trim() ?? "";
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function getVoiceGenerationReadiness(
  generation: any,
  preset?: any | null
) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const transcript = generation.polishedTranscript || generation.rawTranscript || "";
  const wordCount = countWords(transcript);
  const shortcutCount = parseShortcutConfig(generation.shortcutConfig).length;
  const hasDraftInput = Boolean(
    generation.rawTranscript?.trim() ||
      generation.polishedTranscript?.trim() ||
      generation.prompt?.trim()
  );
  const hasOutput = Boolean(generation.polishedTranscript?.trim());

  if (!hasDraftInput) {
    blockers.push("Add a transcript, polished draft, or generation prompt before starting this job.");
  }

  if ((generation.status === "QUEUED" || generation.status === "RENDERING" || generation.status === "READY") && !hasOutput) {
    blockers.push("This generation has no polished output yet.");
  }

  if (generation.status === "READY" && wordCount < 5) {
    blockers.push("Ready generations need a meaningful spoken script, not just a placeholder line.");
  }

  if (generation.status === "RENDERING" && !generation.durationSeconds) {
    warnings.push("Rendering started without an estimated duration.");
  }

  if (generation.status === "FAILED") {
    warnings.push("This generation failed and should be retried or moved back to draft.");
  }

  if (preset?.status === "PAUSED") {
    warnings.push("The selected preset is paused. Review it before rendering new audio.");
  }

  if (preset?.status === "ARCHIVED") {
    blockers.push("The selected preset is archived. Switch to an active preset before continuing.");
  }

  if (!generation.prompt?.trim()) {
    warnings.push("No generation prompt is saved, so reruns may lose style direction.");
  }

  if (!generation.rawTranscript?.trim() && generation.mode === "clean") {
    warnings.push("Clean-transcript mode works best when a source transcript is present.");
  }

  if (hasOutput && !generation.durationSeconds) {
    warnings.push("Duration is still zero. Review timing before handing this script to TTS.");
  }

  if (hasOutput && wordCount > 220) {
    warnings.push("This script is fairly long for a single voice take. Consider splitting it.");
  }

  const recommendedAction =
    blockers.length > 0
      ? "fix_blockers"
      : generation.status === "FAILED"
        ? "retry_render"
        : generation.status === "DRAFT"
          ? "queue_generation"
          : generation.status === "QUEUED"
            ? "start_render"
            : generation.status === "RENDERING"
              ? "complete_render"
              : "review_output";

  return {
    generation: {
      id: generation.id,
      title: generation.title,
      status: generation.status,
      language: generation.language,
      cleanupMode: generation.mode,
      presetId: generation.voicePreset || null,
      presetName: preset?.name ?? generation.voicePreset ?? null,
      durationSeconds: generation.durationSeconds ?? 0
    },
    blockers,
    warnings,
    recommendedAction,
    metrics: {
      hasDraftInput,
      hasOutput,
      wordCount,
      shortcutCount
    }
  };
}

async function maybeGenerateVoiceDraft(input: {
  title: string;
  sourceTranscript?: string;
  polishedTranscript?: string;
  generationPrompt?: string;
  language: string;
  cleanupMode: string;
  presetName?: string | null;
}) {
  const rawTranscript = input.sourceTranscript?.trim() ?? "";
  const existingPolished = input.polishedTranscript?.trim() ?? "";
  const generationPrompt = input.generationPrompt?.trim() ?? "";

  if (!env.OLLAMA_HOST.trim() || !env.OLLAMA_MODEL.trim()) {
    return {
      polishedTranscript: existingPolished || rawTranscript || null,
      outputText: existingPolished || rawTranscript || null,
      aiUsed: false
    };
  }

  if (!rawTranscript && !generationPrompt) {
    return {
      polishedTranscript: existingPolished || null,
      outputText: existingPolished || null,
      aiUsed: false
    };
  }

  const prompt = [
    `Title: ${input.title}`,
    `Language: ${input.language}`,
    `Mode: ${input.cleanupMode}`,
    input.presetName ? `Preset: ${input.presetName}` : null,
    generationPrompt ? `Goal: ${generationPrompt}` : null,
    rawTranscript ? `Transcript:\n${rawTranscript}` : null,
    existingPolished ? `Existing polished draft:\n${existingPolished}` : null,
    "",
    "Rewrite the voice script for spoken delivery.",
    "Keep the meaning accurate, improve clarity, pacing, and sentence flow.",
    "Do not add stage directions or markdown.",
    "Return plain text only."
  ]
    .filter(Boolean)
    .join("\n");

  const outputText = await chatWithLocalAi(
    [
      {
        role: "system",
        content:
          "You are a voice script editor for StepUp. Produce concise, natural spoken scripts in the requested language."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    {
      model: env.OLLAMA_MODEL,
      temperature: 0.3
    }
  );

  const finalText = outputText.trim();

  return {
    polishedTranscript: finalText || existingPolished || rawTranscript || null,
    outputText: finalText || existingPolished || rawTranscript || null,
    aiUsed: Boolean(finalText)
  };
}

async function ensureSeedPresets(session: RequestSession) {
  const count = await db.voicePreset.count({
    where: { tenantId: session.tenant.id }
  });

  if (count > 0) {
    return;
  }

  await db.voicePreset.createMany({
    data: [
      {
        tenantId: session.tenant.id,
        name: "Founder Brief",
        accent: "Indian English",
        useCase: "Daily updates",
        tone: "clear and urgent",
        createdBy: session.user.id
      },
      {
        tenantId: session.tenant.id,
        name: "Support Agent",
        accent: "Global English",
        useCase: "Customer replies",
        tone: "calm and precise",
        createdBy: session.user.id
      },
      {
        tenantId: session.tenant.id,
        name: "Sales Demo",
        accent: "Indian English",
        useCase: "Product narration",
        tone: "confident and warm",
        createdBy: session.user.id
      }
    ]
  });
}

export const voiceService = {
  async getOverview(session: RequestSession) {
    await ensureSeedPresets(session);

    const [presets, generations] = await Promise.all([
      db.voicePreset.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      }),
      db.voiceProject.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    return {
      metrics: {
        totalPresets: presets.length,
        activePresets: presets.filter((item: any) => item.status === "ACTIVE").length,
        totalGenerations: generations.length,
        readyGenerations: generations.filter((item: any) => item.status === "READY").length,
        renderingGenerations: generations.filter((item: any) => item.status === "RENDERING" || item.status === "QUEUED").length
      },
      presets,
      generations: generations.map((generation: any) => ({
        id: generation.id,
        title: generation.title,
        sourceTranscript: generation.rawTranscript || null,
        polishedTranscript: generation.polishedTranscript || null,
        generationPrompt: generation.prompt || null,
        language: generation.language,
        cleanupMode: generation.mode,
        presetId: generation.voicePreset || null,
        presetName: presets.find((preset: any) => preset.id === generation.voicePreset)?.name ?? generation.voicePreset ?? null,
        status: generation.status,
        durationSeconds: generation.durationSeconds ?? 0,
        outputText: generation.polishedTranscript || null
      }))
    };
  },

  async createPreset(session: RequestSession, input: CreateVoicePresetInput) {
    const created = await db.voicePreset.create({
      data: {
        tenantId: session.tenant.id,
        name: input.name,
        accent: input.accent,
        useCase: input.useCase,
        tone: input.tone,
        status: input.status,
        createdBy: session.user.id
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.preset.create",
        entityType: "voice_preset",
        entityId: created.id,
        payload: JSON.stringify({ name: created.name, accent: created.accent, useCase: created.useCase })
      }
    });

    return created;
  },

  async createGeneration(session: RequestSession, input: CreateVoiceGenerationInput) {
    const generatedDraft = await maybeGenerateVoiceDraft({
      title: input.title,
      sourceTranscript: input.sourceTranscript,
      polishedTranscript: input.polishedTranscript,
      generationPrompt: input.generationPrompt,
      language: input.language,
      cleanupMode: input.cleanupMode,
      presetName: input.presetName ?? null
    }).catch(() => ({
      polishedTranscript: input.polishedTranscript ?? input.sourceTranscript ?? null,
      outputText: input.outputText ?? input.polishedTranscript ?? input.sourceTranscript ?? null,
      aiUsed: false
    }));

    const created = await db.voiceProject.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: input.title,
        rawTranscript: input.sourceTranscript ?? "",
        polishedTranscript: generatedDraft.polishedTranscript ?? input.polishedTranscript,
        prompt: input.generationPrompt,
        language: input.language,
        mode: input.cleanupMode,
        voicePreset: input.presetId ?? input.presetName,
        status:
          generatedDraft.outputText && input.status !== "FAILED"
            ? "READY"
            : input.status,
        durationSeconds: input.durationSeconds,
        outputUrl: null,
        shortcutConfig: input.shortcutsJson ? JSON.stringify(input.shortcutsJson) : undefined
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.generation.create",
        entityType: "voice_generation",
        entityId: created.id,
        payload: JSON.stringify({
          title: created.title,
          status: created.status,
          presetName: input.presetName,
          language: created.language
        })
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "VOICE",
      title: `Voice generation drafted: ${created.title}`,
      content:
        created.polishedTranscript ??
        created.rawTranscript ??
        `Voice generation ${created.title} was created with preset ${input.presetName ?? "custom"}.`,
      tags: ["voice", created.status.toLowerCase()]
    });

    return {
      id: created.id,
      title: created.title,
      sourceTranscript: created.rawTranscript || null,
      polishedTranscript: created.polishedTranscript || null,
      generationPrompt: created.prompt || null,
      language: created.language,
      cleanupMode: created.mode,
      presetId: created.voicePreset || null,
      presetName: input.presetName ?? null,
      status: created.status,
      durationSeconds: created.durationSeconds ?? 0,
      outputText: generatedDraft.outputText ?? created.polishedTranscript ?? null
    };
  },

  async updateGenerationStatus(
    session: RequestSession,
    generationId: string,
    input: UpdateVoiceGenerationStatusInput
  ) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    const preset = generation.voicePreset
      ? await db.voicePreset.findFirst({
          where: { id: generation.voicePreset, tenantId: session.tenant.id }
        })
      : null;

    const candidateOutput = input.outputText?.trim() || generation.polishedTranscript || "";
    const readiness = getVoiceGenerationReadiness(
      {
        ...generation,
        polishedTranscript: candidateOutput || generation.polishedTranscript
      },
      preset
    );

    if (input.status === "QUEUED" || input.status === "RENDERING" || input.status === "READY") {
      if (readiness.blockers.length > 0) {
        throw new Error(readiness.blockers[0]!);
      }
    }

    if (input.status === "READY" && countWords(candidateOutput) < 5) {
      throw new Error("Ready voice generations need a meaningful output script before completion.");
    }

    const updated = await db.voiceProject.update({
      where: { id: generation.id },
      data: {
        status: input.status,
        durationSeconds: input.durationSeconds ?? generation.durationSeconds,
        polishedTranscript: input.outputText ?? generation.polishedTranscript
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.generation.status",
        entityType: "voice_generation",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          durationSeconds: updated.durationSeconds
        })
      }
    });

    return {
      id: updated.id,
      title: updated.title,
      sourceTranscript: updated.rawTranscript || null,
      polishedTranscript: updated.polishedTranscript || null,
      generationPrompt: updated.prompt || null,
      language: updated.language,
      cleanupMode: updated.mode,
      presetId: updated.voicePreset || null,
      presetName: null,
      status: updated.status,
      durationSeconds: updated.durationSeconds ?? 0,
      outputText: updated.polishedTranscript || null
    };
  },

  async getGenerationReadiness(session: RequestSession, generationId: string) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    const preset = generation.voicePreset
      ? await db.voicePreset.findFirst({
          where: { id: generation.voicePreset, tenantId: session.tenant.id }
        })
      : null;

    return getVoiceGenerationReadiness(generation, preset);
  },

  async getOpsQueue(session: RequestSession) {
    const [generations, presets] = await Promise.all([
      db.voiceProject.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      }),
      db.voicePreset.findMany({
        where: { tenantId: session.tenant.id }
      })
    ]);

    const presetById = new Map<string, any>(presets.map((preset: any) => [preset.id, preset]));

    const items = generations
      .map((generation: any) => {
        const readiness = getVoiceGenerationReadiness(
          generation,
          generation.voicePreset ? presetById.get(generation.voicePreset) ?? null : null
        );
        const reasons = [...readiness.blockers, ...readiness.warnings];

        if (reasons.length === 0) {
          return null;
        }

        const priority =
          readiness.blockers.length > 0
            ? "critical"
            : generation.status === "FAILED"
              ? "high"
              : generation.status === "RENDERING"
                ? "medium"
                : "low";

        return {
          id: generation.id,
          title: generation.title,
          status: generation.status,
          priority,
          reasons,
          recommendedAction: readiness.recommendedAction,
          language: generation.language,
          presetName:
            (generation.voicePreset ? presetById.get(generation.voicePreset)?.name : null) ??
            generation.voicePreset ??
            null,
          updatedAt: generation.updatedAt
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

  async getGenerationReport(session: RequestSession, generationId: string) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    const transcript = generation.polishedTranscript || generation.rawTranscript || "";
    const wordCount = countWords(transcript);
    const shortcutCount = parseShortcutConfig(generation.shortcutConfig).length;

    return {
      generation: {
        id: generation.id,
        title: generation.title,
        status: generation.status,
        language: generation.language,
        cleanupMode: generation.mode,
        presetId: generation.voicePreset || null,
        durationSeconds: generation.durationSeconds ?? 0
      },
      totals: {
        words: wordCount,
        shortcutsApplied: shortcutCount,
        hasPrompt: Boolean(generation.prompt),
        hasOutput: Boolean(generation.polishedTranscript)
      },
      preview: transcript.slice(0, 600)
    };
  },

  async exportGeneration(
    session: RequestSession,
    generationId: string,
    format: ExportVoiceGenerationQueryInput["format"]
  ) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.generation.export",
        entityType: "voice_generation",
        entityId: generation.id,
        payload: JSON.stringify({ format })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          generation
        },
        null,
        2
      );
    }

    return [
      `Title: ${generation.title}`,
      `Status: ${generation.status}`,
      `Language: ${generation.language}`,
      `Mode: ${generation.mode}`,
      generation.prompt ? `Prompt: ${generation.prompt}` : null,
      "",
      generation.polishedTranscript || generation.rawTranscript || ""
    ]
      .filter(Boolean)
      .join("\n");
  },

  async duplicateGeneration(session: RequestSession, generationId: string) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    const duplicated = await db.voiceProject.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: `${generation.title} copy`,
        rawTranscript: generation.rawTranscript,
        polishedTranscript: generation.polishedTranscript,
        prompt: generation.prompt,
        language: generation.language,
        mode: generation.mode,
        voicePreset: generation.voicePreset,
        status: "DRAFT",
        durationSeconds: generation.durationSeconds,
        outputUrl: generation.outputUrl,
        shortcutConfig: generation.shortcutConfig
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.generation.duplicate",
        entityType: "voice_generation",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceId: generation.id })
      }
    });

    return duplicated;
  },

  async deleteGeneration(session: RequestSession, generationId: string) {
    const generation = await db.voiceProject.findFirst({
      where: { id: generationId, tenantId: session.tenant.id }
    });

    if (!generation) {
      throw new Error("Voice generation not found.");
    }

    await db.voiceProject.delete({ where: { id: generation.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "voice.generation.delete",
        entityType: "voice_generation",
        entityId: generation.id,
        payload: JSON.stringify({ title: generation.title })
      }
    });
  }
};
