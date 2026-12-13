import { afterEach, describe, expect, it, vi } from "vitest";
import { processText } from "@/lib/api";

const successResponse = {
  status: "success",
  data: {
    original_input: "Hello world",
    processed_text: "Hello world",
    word_count: 2,
    character_count: 11,
    line_count: 1,
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("processText", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the submitted text and returns the successful API response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(successResponse));
    vi.stubGlobal("fetch", fetchMock);

    await expect(processText("Hello world")).resolves.toEqual(successResponse);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8765/api/process",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ text: "Hello world" }),
      }),
    );
  });

  it("includes field-specific validation messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            status: "error",
            detail: "Request validation failed.",
            errors: [{ field: "text", message: "Field required", type: "missing" }],
          },
          422,
        ),
      ),
    );

    await expect(processText("")).rejects.toThrow(
      "Request validation failed. text: Field required",
    );
  });

  it("reports when the backend cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));

    await expect(processText("Hello")).rejects.toThrow(
      "Could not reach the SmartJSON API. Check that the backend is running.",
    );
  });

  it("rejects malformed successful responses without exposing response contents", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ debug: "private" })));

    await expect(processText("Hello")).rejects.toThrow(
      "The API returned an unexpected response.",
    );
  });

  it("uses a safe fallback for malformed server errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => {
          throw new SyntaxError("Invalid JSON");
        },
      }),
    );

    await expect(processText("Hello")).rejects.toThrow(
      "The SmartJSON API encountered an unexpected error.",
    );
  });

  it("does not display server stack traces or paths", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          { detail: "Traceback at C:\\internal\\app.py:42" },
          500,
        ),
      ),
    );

    await expect(processText("Hello")).rejects.toThrow(
      "The SmartJSON API encountered an unexpected error.",
    );
  });
});
