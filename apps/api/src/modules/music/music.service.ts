import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateMusicProjectInput,
  CreateMusicRenderInput,
  ExportMusicProjectQueryInput,
  MusicPresetInput,
  UpdateMusicRenderStatusInput
} from "./music.schema";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

function asOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length ? value : null;
}

function mapRender(render: {
  id: string;
  projectId: string | null;
  title: string;
  style: string | null;
  summary: string | null;
  status: string;
  durationSeconds: number | null;
  outputUrl: string | null;
  metadataJson: unknown;
}) {
  const metadata = asRecord(render.metadataJson);

  return {
    id: render.id,
    projectId: render.projectId ?? null,
    title: render.title,
    style: render.style ?? asOptionalString(metadata?.style) ?? null,
    target: asOptionalString(metadata?.target) ?? null,
    summary: render.summary ?? null,
    status: render.status,
    durationSeconds: render.durationSeconds ?? 0,
    audioUrl: render.outputUrl ?? null
  };
}

const GENRE_MOOD_PRESETS: MusicPresetInput[] = [
  { genre: "cinematic-pop", mood: "uplifting", tempo: 118, energy: 72, description: "Launch-ready cinematic energy with memorable hooks." },
  { genre: "electronic", mood: "focused", tempo: 128, energy: 65, description: "Steady electronic drive for product demos and workflows." },
  { genre: "indie-acoustic", mood: "emotional", tempo: 92, energy: 45, description: "Warm acoustic storytelling for brand narratives." },
  { genre: "afro-house", mood: "uplifting", tempo: 124, energy: 80, description: "High-energy Afro house for celebrations and milestones." },
  { genre: "ambient", mood: "focused", tempo: 72, energy: 25, description: "Calm ambient background for deep-work and concentration." },
  { genre: "hip-hop", mood: "aggressive", tempo: 95, energy: 88, description: "Bold hip-hop energy for competitive campaigns and hustle." }
];

export const musicService = {
  getPresets(): MusicPresetInput[] {
    return GENRE_MOOD_PRESETS;
  },

  async getOverview(session: RequestSession) {
    const [projects, renders] = await Promise.all([
      prisma.musicProject.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.musicRender.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    return {
      metrics: {
        totalProjects: projects.length,
        activeProjects: projects.filter((item: any) => item.status === "ACTIVE").length,
        totalRenders: renders.length,
        readyRenders: renders.filter((item: any) => item.status === "READY").length,
        renderingRenders: renders.filter((item: any) => item.status === "RENDERING" || item.status === "QUEUED").length
      },
      projects,
      renders: renders.map(mapRender)
    };
  },

  async createProject(session: RequestSession, input: CreateMusicProjectInput) {
    const created = await prisma.musicProject.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: input.title,
        prompt: input.prompt,
        lyricsIdea: input.lyricsIdea,
        genre: input.genre,
        mood: input.mood,
        tempo: input.tempo,
        energy: input.energy,
        status: input.status
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.project.create",
        entityType: "music_project",
        entityId: created.id,
        payload: JSON.stringify({
          title: created.title,
          genre: created.genre,
          mood: created.mood,
          tempo: created.tempo
        })
      }
    });

    await atmaIngestService.addPersonalMemory(session, {
      source: "MUSIC",
      title: `Music project drafted: ${created.title}`,
      content: created.prompt,
      tags: ["music", created.genre.toLowerCase(), created.mood.toLowerCase()]
    });

    return created;
  },

  async createRender(session: RequestSession, input: CreateMusicRenderInput) {
    let projectId = input.projectId;

    if (!projectId) {
      const seededProject = await prisma.musicProject.create({
        data: {
          tenantId: session.tenant.id,
          createdBy: session.user.id,
          title: input.title,
          prompt: input.summary ?? `${input.title} render queued from StepUp Music.`,
          lyricsIdea: input.target,
          genre: input.style,
          mood: "uplifting",
          tempo: 118,
          energy: 72,
          status: "ACTIVE"
        }
      });
      projectId = seededProject.id;
    }

    const created = await prisma.musicRender.create({
      data: {
        tenantId: session.tenant.id,
        projectId,
        title: input.title,
        style: input.style,
        summary: input.summary,
        status: input.status,
        durationSeconds: input.durationSeconds,
        metadataJson: {
          target: input.target,
          style: input.style
        }
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.render.create",
        entityType: "music_render",
        entityId: created.id,
        payload: JSON.stringify({
          title: created.title,
          style: input.style,
          status: created.status
        })
      }
    });

    return mapRender(created);
  },

  async updateRenderStatus(session: RequestSession, renderId: string, input: UpdateMusicRenderStatusInput) {
    const render = await prisma.musicRender.findFirst({
      where: { id: renderId, tenantId: session.tenant.id }
    });

    if (!render) {
      throw new Error("Music render not found.");
    }

    const updated = await prisma.musicRender.update({
      where: { id: render.id },
      data: {
        status: input.status,
        durationSeconds: input.durationSeconds ?? render.durationSeconds,
        summary: input.summary ?? render.summary,
        outputUrl: input.audioUrl ?? render.outputUrl
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.render.status",
        entityType: "music_render",
        entityId: updated.id,
        payload: JSON.stringify({
          status: updated.status,
          durationSeconds: updated.durationSeconds,
          audioUrl: updated.outputUrl
        })
      }
    });

    return mapRender(updated);
  },

  async getProjectReport(session: RequestSession, projectId: string) {
    const [project, renders] = await Promise.all([
      prisma.musicProject.findFirst({
        where: { id: projectId, tenantId: session.tenant.id }
      }),
      prisma.musicRender.findMany({
        where: { tenantId: session.tenant.id, projectId },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    if (!project) {
      throw new Error("Music project not found.");
    }

    return {
      project: {
        id: project.id,
        title: project.title,
        genre: project.genre,
        mood: project.mood,
        tempo: project.tempo,
        energy: project.energy,
        status: project.status
      },
      totals: {
        renders: renders.length,
        readyRenders: renders.filter((item: any) => item.status === "READY").length,
        queuedRenders: renders.filter((item: any) => item.status === "QUEUED" || item.status === "RENDERING").length,
        totalDurationSeconds: renders.reduce((sum: number, item: any) => sum + (item.durationSeconds ?? 0), 0)
      },
      latestRenders: renders.slice(0, 6).map(mapRender),
      promptPreview: project.prompt.slice(0, 500),
      lyricsPreview: project.lyricsIdea?.slice(0, 300) ?? null
    };
  },

  async exportProject(
    session: RequestSession,
    projectId: string,
    format: ExportMusicProjectQueryInput["format"]
  ) {
    const [project, renders] = await Promise.all([
      prisma.musicProject.findFirst({
        where: { id: projectId, tenantId: session.tenant.id }
      }),
      prisma.musicRender.findMany({
        where: { tenantId: session.tenant.id, projectId },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    if (!project) {
      throw new Error("Music project not found.");
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.project.export",
        entityType: "music_project",
        entityId: project.id,
        payload: JSON.stringify({ format, renderCount: renders.length })
      }
    });

    if (format === "json") {
      return JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          project,
          renders: renders.map(mapRender)
        },
        null,
        2
      );
    }

    return [
      `Title: ${project.title}`,
      `Genre: ${project.genre}`,
      `Mood: ${project.mood}`,
      `Tempo: ${project.tempo}`,
      `Energy: ${project.energy}`,
      "",
      project.prompt,
      project.lyricsIdea ? `\nLyrics idea:\n${project.lyricsIdea}` : "",
      "",
      ...renders.map((render) => `${render.title} | ${render.status} | ${render.durationSeconds ?? 0}s`)
    ].join("\n");
  },

  async duplicateProject(session: RequestSession, projectId: string) {
    const project = await prisma.musicProject.findFirst({
      where: { id: projectId, tenantId: session.tenant.id }
    });

    if (!project) {
      throw new Error("Music project not found.");
    }

    const duplicated = await prisma.musicProject.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        title: `${project.title} copy`,
        prompt: project.prompt,
        lyricsIdea: project.lyricsIdea,
        genre: project.genre,
        mood: project.mood,
        tempo: project.tempo,
        energy: project.energy,
        status: "DRAFT"
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.project.duplicate",
        entityType: "music_project",
        entityId: duplicated.id,
        payload: JSON.stringify({ sourceId: project.id })
      }
    });

    return duplicated;
  },

  async deleteProject(session: RequestSession, projectId: string) {
    const project = await prisma.musicProject.findFirst({
      where: { id: projectId, tenantId: session.tenant.id }
    });

    if (!project) {
      throw new Error("Music project not found.");
    }

    await prisma.musicRender.deleteMany({
      where: { tenantId: session.tenant.id, projectId: project.id }
    });
    await prisma.musicProject.delete({ where: { id: project.id } });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "music.project.delete",
        entityType: "music_project",
        entityId: project.id,
        payload: JSON.stringify({ title: project.title })
      }
    });
  }
};
