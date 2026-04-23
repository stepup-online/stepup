import { describe, it, expect } from "vitest";
import { skillsService } from "./skills.service";

describe("Skills Service", () => {
  it("should securely generate an execution id", async () => {
    const result = await skillsService.executeSkill({
      name: "seo-analyze",
      payload: { url: "https://example.com" }
    });

    expect(result.id).toBeDefined();
    expect(result.id.startsWith("exec_")).toBe(true);

    // Should contain exec_timestamp_hex (8 chars for hex)
    const parts = result.id.split("_");
    expect(parts.length).toBe(3);
    expect(parts[0]).toBe("exec");

    const timestamp = parseInt(parts[1], 10);
    expect(!isNaN(timestamp)).toBe(true);

    const hexPart = parts[2];
    expect(hexPart.length).toBe(8); // 4 bytes = 8 hex chars
    expect(/^[0-9a-f]+$/.test(hexPart)).toBe(true);
  });
});
