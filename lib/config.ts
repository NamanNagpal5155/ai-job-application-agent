const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";
const DEFAULT_MAX_APPLICATIONS_PER_HOUR = 10;

function readEnv(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

export function getMaxApplicationsPerHour() {
  const parsed = Number(readEnv("MAX_APPLICATIONS_PER_HOUR"));
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_MAX_APPLICATIONS_PER_HOUR;
}

export function getGroqApiKey(): string | null {
  return readEnv("GROQ_API_KEY") ?? null;
}

export function getGroqModel() {
  return readEnv("GROQ_MODEL") ?? DEFAULT_GROQ_MODEL;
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
