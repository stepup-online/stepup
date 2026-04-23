import { describe, expect, it } from "vitest";
import {
  normalizeInboxAutomationMode,
  normalizeLiveChatColor
} from "./live-chat.service";

describe("live chat widget theming", () => {
  it("normalizes valid hex colors and falls back for invalid values", () => {
    expect(normalizeLiveChatColor("#0f766e", "#000000")).toBe("#0F766E");
    expect(normalizeLiveChatColor("teal", "#000000")).toBe("#000000");
  });
});

describe("live chat automation mode", () => {
  it("keeps supported automation modes and falls back to manual", () => {
    expect(normalizeInboxAutomationMode("AUTO_REPLY")).toBe("AUTO_REPLY");
    expect(normalizeInboxAutomationMode("auto_assist")).toBe("AUTO_ASSIST");
    expect(normalizeInboxAutomationMode("something-else")).toBe("MANUAL");
  });
});
