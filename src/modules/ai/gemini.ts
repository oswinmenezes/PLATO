import "server-only";

/** Shared Gemini call for every AI module. Only modules under ai/ may use it. */
export type LlmMessage = { role: "system" | "user" | "assistant"; content: string };
export type AiResult<T> = { ok: true; data: T } | { ok: false; message: string };
export type LlmResult = { ok: true; content: string } | { ok: false; message: string };

export type GeminiConfig = { key: string; baseUrl: string; model: string };

export function geminiConfig(label: string): GeminiConfig | { error: string } {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    return { error: `${label} needs a Gemini key. Set GEMINI_API_KEY on the server (see .env.example).` };
  }
  return {
    key,
    // Gemini exposes an OpenAI-compatible chat-completions endpoint.
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
  };
}

export async function callLlm(
  messages: LlmMessage[],
  config: GeminiConfig,
  label: string,
  minimal = false,
): Promise<LlmResult> {
  try {
    // Some OpenAI-compatible providers (e.g. Gemini) reject these options;
    // a 4xx retries once with only the universally supported fields.
    const payload: Record<string, unknown> = { model: config.model, messages };
    if (!minimal) {
      payload.temperature = 0.2;
      payload.response_format = { type: "json_object" };
    }
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.key}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(90_000),
    });
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500 && !minimal) {
        return callLlm(messages, config, label, true);
      }
      console.warn(`[ai] ${label} provider status`, response.status);
      return { ok: false, message: "The AI service returned an error. Please try again in a moment." };
    }
    const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = body.choices?.[0]?.message?.content;
    const text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.map((part) => (part as { text?: unknown })?.text ?? "").join("")
          : "";
    if (!text.trim()) return { ok: false, message: "The AI service returned an empty response." };
    return { ok: true, content: text };
  } catch (error) {
    console.warn(`[ai] ${label} request failed`, error instanceof Error ? `${error.name}: ${error.message}` : "unknown");
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      message: timedOut
        ? "The AI service took too long to respond. Please try again."
        : "The AI service could not be reached. Please try again in a moment.",
    };
  }
}

/** Models sometimes wrap JSON in code fences or add prose around it. */
export function parseJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g, "")) as unknown;
  } catch {
    return null;
  }
}
