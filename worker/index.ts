import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  downloadResumeFile,
  loadApplicationContext,
  mergeAnsweredFields,
  parseAnsweredFields,
  parseDetectedFields,
  updateApplicationStatus,
} from "@/lib/applications";
import {
  detectApplicationFields,
  planFillFields,
  submitApplication,
  AWAITING_FINAL_CONFIRMATION,
} from "@/lib/automation/browser";

const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS ?? 10000);

function loadEnv() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const envFile = path.resolve(__dirname, "../.env.local");

  if (!fs.existsSync(envFile)) return;

  const content = fs.readFileSync(envFile, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;

    const key = trimmed.slice(0, separator).trim();
    let value = trimmed.slice(separator + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnv();

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueueRow = {
  id: string;
  job_id: string;
  user_id: string;
  status: string;
  confirmed_at: string | null;
  detected_fields: unknown;
  attempts: number;
};

async function markFailed(
  client: SupabaseClient,
  applicationId: string,
  userId: string,
  jobId: string,
  error: unknown
) {
  const message = error instanceof Error ? error.message : "Job application automation failed.";

  const patch: Parameters<typeof updateApplicationStatus>[3] = {
    status: "failed",
    error_message: message,
    error_details: {
      message,
      stack: error instanceof Error ? error.stack : undefined,
    },
  };

  const screenshot = (error as { screenshot?: Buffer }).screenshot;
  if (screenshot) {
    const storagePath = `${userId}/${applicationId}-${Date.now()}.png`;
    const { error: uploadError } = await client.storage
      .from("failure-screenshots")
      .upload(storagePath, screenshot, {
        contentType: "image/png",
        upsert: false,
      });

    if (uploadError) {
      console.error(
        `[worker] Could not upload failure screenshot for ${applicationId}:`,
        uploadError.message
      );
    } else {
      patch.failure_screenshot_path = storagePath;
    }
  }

  await updateApplicationStatus(client, applicationId, userId, patch);

  await client
    .from("jobs")
    .update({ applied_status: "failed" })
    .eq("id", jobId)
    .eq("user_id", userId);
}

async function detectPhase(
  client: SupabaseClient,
  applicationId: string,
  userId: string,
  jobId: string,
  jobUrl: string
) {
  await updateApplicationStatus(client, applicationId, userId, { status: "detecting_fields" });

  const context = await loadApplicationContext(client, applicationId, userId);
  const detection = await detectApplicationFields(jobUrl);
  const { missing } = planFillFields(detection.fields, context.profile);

  await updateApplicationStatus(client, applicationId, userId, {
    status: missing.length > 0 ? "missing_profile_info" : "in_progress",
    detected_fields: detection.fields,
    missing_fields: missing,
  });

  if (missing.length > 0) {
    await client
      .from("jobs")
      .update({ applied_status: "missing_profile_info" })
      .eq("id", jobId)
      .eq("user_id", userId);
    return { status: "missing_profile_info" as const, missing };
  }

  return { status: "in_progress" as const, missing: [] };
}

async function fillPhase(
  client: SupabaseClient,
  applicationId: string,
  userId: string,
  jobId: string,
  jobUrl: string,
  confirmed: boolean
) {
  const context = await loadApplicationContext(client, applicationId, userId);

  if (!context.profile) {
    throw new Error("Profile data is missing. Complete your profile before applying.");
  }

  const detectedFields = parseDetectedFields(context.application.detected_fields);
  const answeredFields = mergeAnsweredFields(
    detectedFields,
    parseAnsweredFields(context.application.answered_fields)
  );

  let resumeFile:
    | { buffer: Buffer; name: string; mimeType: string }
    | undefined;

  if (context.profile.resume_file_path) {
    const download = await downloadResumeFile(
      client,
      context.profile.resume_file_path as string,
      context.profile.resume_file_name ?? "resume.pdf"
    );

    const rawBuffer = download.buffer as unknown as
      | Buffer
      | { type: "Buffer"; data: number[] };

    resumeFile = {
      buffer: Buffer.isBuffer(rawBuffer)
        ? rawBuffer
        : Buffer.from(rawBuffer.data),
      name: download.name,
      mimeType: download.mimeType,
    };
  }

  await updateApplicationStatus(client, applicationId, userId, {
    status: "in_progress",
    attempts: (context.application.attempts ?? 0) + 1,
  });

  const extraValues = answeredFields.reduce<Record<string, string>>((acc, field) => {
    if (field.value) acc[field.key] = field.value;
    return acc;
  }, {});

  await submitApplication(jobUrl, {
    fields: answeredFields,
    profile: context.profile,
    extraValues,
    resumeFile,
    confirmSubmission: confirmed,
    coverLetter: context.application.cover_letter,
  });

  if (confirmed) {
    await updateApplicationStatus(client, applicationId, userId, {
      status: "submitted",
      submitted_at: new Date().toISOString(),
      missing_fields: [],
    });

    await client
      .from("jobs")
      .update({ applied_status: "submitted" })
      .eq("id", jobId)
      .eq("user_id", userId);

    return { status: "submitted" as const };
  }

  return { status: "pending_confirmation" as const };
}

async function processOne(client: SupabaseClient, row: QueueRow) {
  try {
    const { application, job } = await loadApplicationContext(client, row.id, row.user_id);
    const confirmed = Boolean(application.confirmed_at);

    const needsDetection =
      !Array.isArray(application.detected_fields) || application.detected_fields.length === 0;

    if (!confirmed && needsDetection) {
      const result = await detectPhase(client, row.id, row.user_id, job.id, job.job_url);
      if (result.status === "missing_profile_info") {
        return;
      }
    }

    const result = await fillPhase(
      client,
      row.id,
      row.user_id,
      job.id,
      job.job_url,
      confirmed
    );

    if (result.status === "pending_confirmation") {
      await updateApplicationStatus(client, row.id, row.user_id, {
        status: "pending_confirmation",
      });
      console.log(
        `[worker] Application ${row.id} is filled and awaiting final confirmation.`
      );
    } else if (result.status === "submitted") {
      console.log(`[worker] Application ${row.id} submitted.`);
    }
  } catch (error) {
    if (error instanceof Error && error.name === "BrowserAutomationError" && (error as { code?: string }).code === AWAITING_FINAL_CONFIRMATION) {
      await updateApplicationStatus(client, row.id, row.user_id, {
        status: "pending_confirmation",
      });
      console.log(`[worker] Application ${row.id} is filled and awaiting final confirmation.`);
      return;
    }

    console.error(`[worker] Application ${row.id} failed:`, error);
    await markFailed(client, row.id, row.user_id, row.job_id, error);
  }
}

async function tick(client: SupabaseClient) {
  const { data: rows, error } = await client
    .from("job_applications")
    .select("id, job_id, user_id, status, confirmed_at, detected_fields, attempts")
    .in("status", ["queued"])
    .order("updated_at", { ascending: true })
    .limit(5);

  if (error) {
    throw new Error(error.message);
  }

  for (const row of rows ?? []) {
    await processOne(client, row as unknown as QueueRow);
  }
}

async function main() {
  console.log("[worker] Local AI job application worker starting.");

  const client = createAdminClient();

  if (!client) {
    console.error(
      "[worker] SUPABASE_SERVICE_ROLE_KEY is not configured. The worker cannot access job applications."
    );
    process.exit(1);
  }

  while (true) {
    try {
      await tick(client);
    } catch (error) {
      console.error("[worker] Poll error:", error);
    }

    await sleep(POLL_INTERVAL_MS);
  }
}

main();
