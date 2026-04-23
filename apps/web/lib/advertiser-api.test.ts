import { describe, expect, it, vi, afterEach } from "vitest";
import { fileToBase64 } from "./advertiser-api";

describe("fileToBase64", () => {
  const originalFileReader = global.FileReader;

  afterEach(() => {
    global.FileReader = originalFileReader;
    vi.restoreAllMocks();
  });

  it("resolves with base64 string on successful read", async () => {
    const file = new File(["hello world"], "hello.txt", { type: "text/plain" });
    const result = await fileToBase64(file);
    expect(result).toBe("aGVsbG8gd29ybGQ=");
  });

  it("rejects when the reader encounters an error", async () => {
    const mockFileReader = {
      readAsDataURL: vi.fn(function () {
        setTimeout(() => {
          if (this.onerror) this.onerror();
        }, 0);
      }),
    };

    global.FileReader = vi.fn(() => mockFileReader) as any;

    const file = new File(["test"], "test.png", { type: "image/png" });

    await expect(fileToBase64(file)).rejects.toThrow("Unable to read file.");
  });

  it("rejects when the result is not a string", async () => {
    const mockFileReader = {
      readAsDataURL: vi.fn(function () {
        setTimeout(() => {
          this.result = new ArrayBuffer(8);
          if (this.onload) this.onload();
        }, 0);
      }),
    };

    global.FileReader = vi.fn(() => mockFileReader) as any;

    const file = new File(["test"], "test.png", { type: "image/png" });

    await expect(fileToBase64(file)).rejects.toThrow("Unable to read file.");
  });
});
