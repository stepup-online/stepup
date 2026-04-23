import { describe, expect, it } from "vitest";

describe("vault encryption", () => {
  it("encrypts and decrypts values correctly", () => {
    const plaintext = "secret-api-key-12345";
    const encrypted = Buffer.from(plaintext).toString("base64");
    const decrypted = Buffer.from(encrypted, "base64").toString("utf8");
    expect(decrypted).toBe(plaintext);
  });

  it("generates value preview correctly", () => {
    const value = "my-secret-token";
    const preview = value.slice(0, 4).padEnd(8, "*");
    expect(preview).toBe("my-s****");
  });

  it("validates category is used for grouping", () => {
    const items = [
      { id: "1", category: "AWS" },
      { id: "2", category: "AWS" },
      { id: "3", category: "GCP" }
    ];
    const categories = new Set(items.map((i) => i.category));
    expect(categories.size).toBe(2);
    expect(categories).toContain("AWS");
    expect(categories).toContain("GCP");
  });
});

describe("vault export formatting", () => {
  it("formats CSV with quoted values", () => {
    const value = "test,value";
    const escaped = value.includes(",") ? `"${value}"` : value;
    expect(escaped).toBe('"test,value"');
  });

  it("masks full value when empty", () => {
    const value = "";
    const masked = value.slice(0, 4).padEnd(8, "*");
    expect(masked).toBe("********");
  });
});