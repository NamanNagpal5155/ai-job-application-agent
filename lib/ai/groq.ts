import { getGroqApiKey, getGroqModel } from "@/lib/config";

const GROQ_API_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";

export class GroqApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 503, code = "AI_SERVICE_UNAVAILABLE") {
    super(message);
    this.name = "GroqApiError";
    this.status = status;
    this.code = code;
  }
}

export function isGroqUnavailableError(error: unknown): error is GroqApiError {
  return error instanceof GroqApiError;
}

function missingApiKeyMessage() {
  return "Missing GROQ_API_KEY. Add a free key from https://console.groq.com to your environment.";
}

async function requestGroq(
  prompt: string,
  options: { temperature?: number; json?: boolean },
  timeoutMs = 90000
) {
  const apiKey = getGroqApiKey();

  if (!apiKey) {
    throw new GroqApiError(missingApiKeyMessage(), 401, "AI_AUTH_FAILED");
  }

  const model = getGroqModel();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(GROQ_API_BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: options.temperature ?? 0.2,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      const errorMessage = body?.error?.message ?? `Groq returned HTTP ${response.status}.`;

      if (response.status === 401) {
        throw new GroqApiError(
          "Your GROQ_API_KEY is invalid or unauthorized (HTTP 401). Check the key in your environment.",
          401,
          "AI_AUTH_FAILED"
        );
      }

      if (response.status === 429) {
        throw new GroqApiError(
          "The Groq rate limit was reached (HTTP 429). Wait a moment and try again.",
          429,
          "AI_RATE_LIMITED"
        );
      }

      if (response.status === 400 && /model.*(not found|does not exist|invalid)/i.test(errorMessage)) {
        throw new GroqApiError(
          `The configured Groq model is invalid (${model}). Check the GROQ_MODEL value in your environment.`,
          400,
          "AI_MODEL_INVALID"
        );
      }

      if (response.status >= 500) {
        throw new GroqApiError(
          `Groq is temporarily unavailable (HTTP ${response.status}). Try again later.`,
          response.status,
          "AI_SERVICE_UNAVAILABLE"
        );
      }

      throw new GroqApiError(errorMessage, response.status, "AI_SERVICE_UNAVAILABLE");
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };

    const content = payload.choices?.[0]?.message?.content?.trim() ?? "";

    if (!content) {
      throw new GroqApiError("Groq returned an empty response.", 502, "AI_SERVICE_UNAVAILABLE");
    }

    return content;
  } catch (error) {
    if (error instanceof GroqApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === "AbortError") {
      throw new GroqApiError("The Groq API request timed out. Try again later.", 504, "AI_SERVICE_UNAVAILABLE");
    }

    const isConnectionError =
      error instanceof TypeError ||
      (error instanceof Error &&
        /fetch failed|ECONNREFUSED|ENOTFOUND|ECONNRESET|network/i.test(error.message));

    if (isConnectionError) {
      throw new GroqApiError(
        "Could not reach the Groq API. Check your internet connection and try again.",
        503,
        "AI_SERVICE_UNAVAILABLE"
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateText(prompt: string, options: { temperature?: number } = {}) {
  return requestGroq(prompt, { temperature: options.temperature ?? 0.2 });
}

export async function generateJson<T>(prompt: string, options: { temperature?: number } = {}): Promise<T> {
  const text = await requestGroq(prompt, {
    temperature: options.temperature ?? 0.2,
    json: true,
  });

  const parsed = parseJsonResponse(text);

  if (parsed === null) {
    throw new GroqApiError("Groq did not return valid JSON.", 502, "AI_SERVICE_UNAVAILABLE");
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
