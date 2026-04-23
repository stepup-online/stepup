import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { advertiserApiRequest } from "./advertiser-api";

describe("advertiserApiRequest", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should throw an error with the message from the response body if available", async () => {
    const mockResponse = {
      ok: false,
      json: vi.fn().mockResolvedValue({ message: "Custom error message" }),
    };
    vi.mocked(fetch).mockResolvedValue(mockResponse as unknown as Response);

    await expect(advertiserApiRequest("/test")).rejects.toThrowError("Custom error message");
  });

  it("should throw a default error message if the response body is not JSON", async () => {
    const mockResponse = {
      ok: false,
      json: vi.fn().mockRejectedValue(new Error("Not JSON")),
    };
    vi.mocked(fetch).mockResolvedValue(mockResponse as unknown as Response);

    await expect(advertiserApiRequest("/test")).rejects.toThrowError("Request failed.");
  });

  it("should return the parsed JSON body if the request is successful", async () => {
    const mockResponse = {
      ok: true,
      json: vi.fn().mockResolvedValue({ data: "success" }),
    };
    vi.mocked(fetch).mockResolvedValue(mockResponse as unknown as Response);

    const result = await advertiserApiRequest("/test");
    expect(result).toEqual({ data: "success" });
  });
});
