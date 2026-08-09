import type { SupabaseClient } from "@supabase/supabase-js";
import type { DashboardProfile } from "@/lib/resume";
import type { DetectedField } from "@/lib/automation/fields";

export type ApplicationStatus =
  | "queued"
  | "detecting_fields"
  | "missing_profile_info"
  | "in_progress"
  | "pending_confirmation"
  | "submitted"
  | "failed";

type ApplicationRow = {
  id: string;
  job_id: string;
  user_id: string;
  job_url: string | null;
  status: ApplicationStatus;
  platform: string | null;
  browserbase_session_id: string | null;
  browserbase_session_url: string | null;
  detected_fields: unknown;
  missing_fields: unknown;
  answered_fields: unknown;
  error_message: string | null;
  error_details: unknown;
  failure_screenshot_path: string | null;
  cover_letter: string | null;
  attempts: number;
  submitted_at: string | null;
  confirmed_at: string | null;
};

type JobRow = {
  id: string;
  title: string;
  company: string | null;
  company_logo: string | null;
  job_url: string;
  platform: string;
  location: string | null;
  salary: string | null;
  match_score: number;
};

export async function updateApplicationStatus(
  client: SupabaseClient,
  applicationId: string,
  userId: string,
  patch: Partial<{
    status: ApplicationStatus;
    browserbase_session_id: string;
    browserbase_session_url: string;
    detected_fields: unknown;
    missing_fields: unknown;
    error_message: string;
    error_details: unknown;
    failure_screenshot_path: string;
    attempts: number;
    submitted_at: string;
    confirmed_at: string;
  }>
) {
  const { error } = await client
    .from("job_applications")
    .update(patch)
    .eq("id", applicationId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function loadApplicationContext(
  client: SupabaseClient,
  applicationId: string,
  userId: string
): Promise<{
  application: ApplicationRow;
  job: JobRow;
  profile: DashboardProfile | null;
}> {
  const { data: application, error: applicationError } = await client
    .from("job_applications")
    .select("*")
    .eq("id", applicationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (applicationError || !application) {
    throw new Error(applicationError?.message ?? "Application not found.");
  }

  const { data: job, error: jobError } = await client
    .from("jobs")
    .select("*")
    .eq("id", application.job_id)
    .maybeSingle();

  if (jobError || !job) {
    throw new Error(jobError?.message ?? "Job not found.");
  }

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    throw new Error(profileError.message);
  }

  return {
    application: application as unknown as ApplicationRow,
    job: job as unknown as JobRow,
    profile: (profile ?? null) as DashboardProfile | null,
  };
}

export async function downloadResumeFile(
  client: SupabaseClient,
  filePath: string,
  fileName: string
): Promise<{ buffer: Buffer; name: string; mimeType: string }> {
  const { data, error } = await client.storage.from("resumes").download(filePath);

  if (error || !data) {
    throw new Error(error?.message ?? "Could not download resume.");
  }

  const arrayBuffer = await data.arrayBuffer();

  return {
    buffer: Buffer.from(arrayBuffer),
    name: fileName,
    mimeType: data.type || "application/pdf",
  };
}

export function parseDetectedFields(value: unknown): DetectedField[] {
  if (!Array.isArray(value)) return [];
  return value as DetectedField[];
}

export type AnsweredField = DetectedField & { value?: string };

export function parseAnsweredFields(value: unknown): AnsweredField[] {
  if (!Array.isArray(value)) return [];
  return value as AnsweredField[];
}

export function mergeAnsweredFields(
  detected: DetectedField[],
  answered: AnsweredField[]
): AnsweredField[] {
  if (!Array.isArray(answered)) return detected;
  const byKey = new Map(answered.map((field) => [field.key, field]));

  return detected.map((field) => {
    const entry = byKey.get(field.key);
    if (entry && typeof entry.value === "string") {
      return { ...field, value: entry.value };
    }
    return field;
  });
}
