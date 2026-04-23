import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("merges basic tailwind classes", () => {
    expect(cn("p-4", "m-4")).toBe("p-4 m-4");
  });

  it("resolves tailwind conflicts", () => {
    expect(cn("p-4", "p-8")).toBe("p-8");
    expect(cn("bg-red-500", "bg-blue-500")).toBe("bg-blue-500");
  });

  it("handles conditional classes", () => {
    expect(cn("p-4", true && "m-4", false && "m-8")).toBe("p-4 m-4");
  });

  it("handles arrays and objects", () => {
    expect(cn(["p-4", "m-4"], { "bg-red-500": true, "bg-blue-500": false })).toBe("p-4 m-4 bg-red-500");
  });

  it("ignores null, undefined, false, boolean", () => {
    expect(cn("p-4", null, undefined, false, true, "")).toBe("p-4");
  });

  it("handles empty inputs", () => {
    expect(cn()).toBe("");
  });
});
