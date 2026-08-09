const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434";
const DEFAULT_OLLAMA_MODEL = "qwen2.5:7b";

function readEnv(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

export function getOllamaBaseUrl() {
  return readEnv("OLLAMA_BASE_URL") ?? DEFAULT_OLLAMA_BASE_URL;
}

export function getOllamaModel() {
  return readEnv("OLLAMA_MODEL") ?? DEFAULT_OLLAMA_MODEL;
}

export function getBrowserHeadless() {
  return readEnv("BROWSER_HEADLESS") !== "false";
}

export function getAppMode() {
  return readEnv("APP_MODE") ?? "demo";
}

export function isDemoMode() {
  return getAppMode() === "demo";
}

export function getSupabaseUrl(): string {
  const url = readEnv("NEXT_PUBLIC_SUPABASE_URL");
  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL. Add it to your environment to enable Supabase."
    );
  }
  return url;
}

export function getSupabaseClientKey(): string | null {
  return (
    readEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ??
    readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ??
    null
  );
}

export function getSupabaseServiceRoleKey(): string | null {
  return readEnv("SUPABASE_SERVICE_ROLE_KEY") ?? null;
}

export function getPublicAppUrl() {
  return readEnv("NEXT_PUBLIC_APP_URL") ?? "http://localhost:3000";
}

export const OLLAMA_MODEL_FALLBACKS = ["qwen2.5:7b", "llama3.2:3b", "llama3.1:8b"] as const;
