const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8765";

export type ProcessResponse = {
  status: "success";
  data: {
    original_input: string;
    processed_text: string;
    word_count: number;
    character_count: number;
    line_count: number;
  };
};

/** Build a full URL to a backend endpoint, e.g. apiUrl("/api/process"). */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

export async function processText(
  text: string,
): Promise<ProcessResponse> {
  let response: Response;
  try {
    response = await fetch(apiUrl("/api/process"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  } catch {
    throw new Error("Could not reach the SmartJSON API. Check that the backend is running.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status >= 500) {
      throw new Error("The SmartJSON API encountered an unexpected error.");
    }
    const detail = extractError(payload);
    throw new Error(detail ?? `Request failed with status ${response.status}.`);
  }
  if (!isProcessResponse(payload)) {
    throw new Error("The API returned an unexpected response.");
  }
  return payload;
}

function extractError(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null || !("detail" in payload)) {
    return null;
  }
  const detail = payload.detail;
  if (typeof detail !== "string") return null;

  if ("errors" in payload && Array.isArray(payload.errors)) {
    const messages = payload.errors
      .map((item) => {
        if (typeof item !== "object" || item === null || !("message" in item)) return null;
        if (typeof item.message !== "string") return null;
        const field = "field" in item && typeof item.field === "string" ? item.field : null;
        return field ? `${field}: ${item.message}` : item.message;
      })
      .filter((message): message is string => message !== null);
    if (messages.length > 0) return `${detail} ${messages.join(" ")}`;
  }
  return detail;
}

function isProcessResponse(value: unknown): value is ProcessResponse {
  if (typeof value !== "object" || value === null || !("data" in value)) return false;
  const data = value.data;
  return (
    "status" in value && value.status === "success" &&
    typeof data === "object" && data !== null &&
    "original_input" in data && typeof data.original_input === "string" &&
    "processed_text" in data && typeof data.processed_text === "string" &&
    "word_count" in data && typeof data.word_count === "number" &&
    "character_count" in data && typeof data.character_count === "number" &&
    "line_count" in data && typeof data.line_count === "number"
  );
}
