import { z } from "zod";

export const startRecordingSchema = z.object({
  url: z.string().trim().url().optional()
});

export const stopRecordingSchema = z.object({
  url: z.string().trim().url().optional()
});

export const appendTranscriptSchema = z.object({
  segments: z.array(
    z.object({
      speaker: z.string().trim().min(1).max(120),
      text: z.string().trim().min(1).max(4000),
      timestamp: z.string().datetime().optional()
    })
  ).min(1)
});

export const createMeetRoomSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(600).optional(),
  accessMode: z.enum(["PRIVATE", "PUBLIC", "WAITING_ROOM"]).default("PRIVATE"),
  roomPassword: z.string().trim().min(4).max(40).optional(),
  scheduledStartAt: z.string().datetime().optional(),
  scheduledEndAt: z.string().datetime().optional(),
  recordingEnabled: z.boolean().default(false)
});

export const updateMeetRoomSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(1).max(600).nullable().optional(),
  accessMode: z.enum(["PRIVATE", "PUBLIC", "WAITING_ROOM"]).optional(),
  roomPassword: z.string().trim().min(4).max(40).nullable().optional(),
  scheduledStartAt: z.string().datetime().nullable().optional(),
  scheduledEndAt: z.string().datetime().nullable().optional(),
  recordingEnabled: z.boolean().optional(),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]).optional()
});

export const startMeetSessionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  agenda: z.string().trim().min(1).max(1000).optional(),
  recordingEnabled: z.boolean().default(false)
});

export const endMeetSessionSchema = z.object({
  summary: z.string().trim().min(1).max(4000).optional(),
  actionItems: z.array(z.string().trim().min(2).max(200)).max(10).optional(),
  recordingUrl: z.string().trim().url().optional()
});

export const joinMeetRoomSchema = z.object({
  role: z.enum(["HOST", "PANELIST", "ATTENDEE"]).default("ATTENDEE")
});

export const generateMeetTokenSchema = z.object({
  role: z.enum(["HOST", "PANELIST", "ATTENDEE"]).default("ATTENDEE"),
  participantName: z.string().trim().min(2).max(120).optional()
});

export const updateMeetParticipantSchema = z.object({
  isMuted: z.boolean().optional(),
  leftAt: z.string().datetime().optional(),
  role: z.enum(["HOST", "PANELIST", "ATTENDEE"]).optional(),
  screenSharingEnabled: z.boolean().optional()
});

export const listMeetRoomsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(25)
});

export const exportMeetRoomQuerySchema = z.object({
  format: z.enum(["json", "txt"]).default("json")
});

export const exportMeetSuiteQuerySchema = z.object({
  format: z.enum(["json", "csv"]).default("json"),
  status: z.enum(["SCHEDULED", "LIVE", "COMPLETED", "CANCELLED"]).optional()
});

export const meetOpsQuerySchema = z.object({
  roomId: z.string().trim().min(1).optional()
});

export const kickParticipantSchema = z.object({
  reason: z.string().trim().max(200).optional()
});

export const updateWebinarModeSchema = z.object({
  enabled: z.boolean()
});

export type CreateMeetRoomInput = z.infer<typeof createMeetRoomSchema>;
export type UpdateMeetRoomInput = z.infer<typeof updateMeetRoomSchema>;
export type StartMeetSessionInput = z.infer<typeof startMeetSessionSchema>;
export type EndMeetSessionInput = z.infer<typeof endMeetSessionSchema>;
export type JoinMeetRoomInput = z.infer<typeof joinMeetRoomSchema>;
export type GenerateMeetTokenInput = z.infer<typeof generateMeetTokenSchema>;
export type UpdateMeetParticipantInput = z.infer<typeof updateMeetParticipantSchema>;
export type ListMeetRoomsQueryInput = z.infer<typeof listMeetRoomsQuerySchema>;
export type ExportMeetRoomQueryInput = z.infer<typeof exportMeetRoomQuerySchema>;
export type ExportMeetSuiteQueryInput = z.infer<typeof exportMeetSuiteQuerySchema>;
export type MeetOpsQueryInput = z.infer<typeof meetOpsQuerySchema>;
export type StartRecordingInput = z.infer<typeof startRecordingSchema>;
export type StopRecordingInput = z.infer<typeof stopRecordingSchema>;
export type AppendTranscriptInput = z.infer<typeof appendTranscriptSchema>;
export type KickParticipantInput = z.infer<typeof kickParticipantSchema>;
export type UpdateWebinarModeInput = z.infer<typeof updateWebinarModeSchema>;
