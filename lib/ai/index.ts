import { getOllamaBaseUrl, getOllamaModel } from "@/lib/config";

export class OllamaUnavailableError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 503, code = "AI_SERVICE_UNAVAILABLE") {
    super(message);
    this.name = "OllamaUnavailableError";
    this.status = status;
    this.code = code;
  }
}

export function ollamaUnavailableMessage() {
  return (
    "Local AI service is unavailable. Please start Ollama and ensure the configured " +
    `model is installed (${getOllamaModel()}).`
  );
}

async function requestOllama(body: Record<string, unknown>, timeoutMs = 90000) {
  const baseUrl = getOllamaBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Ollama returned HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as { response?: string; error?: string };

    if (payload.error) {
      throw new Error(payload.error);
    }

    return payload.response ?? "";
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new OllamaUnavailableError("The local AI request timed out. Ollama may be busy.", 504);
    }

    const isConnectionError =
      error instanceof TypeError ||
      (error instanceof Error &&
        /fetch failed|ECONNREFUSED|ENOTFOUND|ECONNRESET|network/i.test(error.message));

    if (isConnectionError) {
      throw new OllamaUnavailableError(ollamaUnavailableMessage(), 503);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateText(prompt: string, options: { temperature?: number } = {}) {
  const model = getOllamaModel();
  const text = await requestOllama({
    model,
    prompt,
    stream: false,
    options: { temperature: options.temperature ?? 0.2 },
  });

  if (!text.trim()) {
    throw new OllamaUnavailableError("The local AI returned an empty response.", 502);
  }

  return text;
}

export async function generateJson<T>(prompt: string, options: { temperature?: number } = {}): Promise<T> {
  const model = getOllamaModel();
  const text = await requestOllama({
    model,
    prompt,
    stream: false,
    format: "json",
    options: { temperature: options.temperature ?? 0.2 },
  });

  const parsed = parseJsonResponse(text);

  if (parsed === null) {
    throw new OllamaUnavailableError("The local AI did not return valid JSON.", 502);
  }

  return parsed as T;
}

export function parseJsonResponse(text: string): unknown | null {
  const trimmed = text.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function isOllamaUnavailableError(error: unknown): error is OllamaUnavailableError {
  return error instanceof OllamaUnavailableError;
}
