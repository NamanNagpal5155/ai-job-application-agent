import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isGroqUnavailableError } from "@/lib/ai";
import { parseResumeWithGroq } from "@/lib/ai/resume";
import type { ParsedResume } from "@/lib/resume";

const MAX_RESUME_BYTES = 10 * 1024 * 1024;

function sanitizeFileName(fileName: string) {
  return fileName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

type AiFailure = {
  code: "AI_SERVICE_UNAVAILABLE" | "AI_AUTH_FAILED" | "AI_RATE_LIMITED" | "AI_MODEL_INVALID";
  message: string;
  status: number;
};

const AI_WARNINGS: Record<AiFailure["code"], string> = {
  AI_SERVICE_UNAVAILABLE:
    "The Groq API is unavailable, so the resume could not be parsed automatically. The file was uploaded and your basic profile was saved. Try again later.",
  AI_AUTH_FAILED:
    "GROQ_API_KEY is missing or invalid, so the resume could not be parsed automatically. The file was uploaded and your basic profile was saved. Add a valid GROQ_API_KEY to your environment and upload the resume again to auto-fill your profile.",
  AI_RATE_LIMITED:
    "The Groq rate limit was reached, so the resume could not be parsed automatically. The file was uploaded and your basic profile was saved. Wait a moment, then upload the resume again to auto-fill your profile.",
  AI_MODEL_INVALID:
    "The configured Groq model is invalid, so the resume could not be parsed automatically. The file was uploaded and your basic profile was saved. Check the GROQ_MODEL value and upload the resume again to auto-fill your profile.",
};

function classifyAiFailure(error: unknown): AiFailure | null {
  if (isGroqUnavailableError(error)) {
    return {
      code: error.code as AiFailure["code"],
      message: error.message,
      status: error.status,
    };
  }

  return null;
}

function createEmptyParsedResume(): ParsedResume {
  return {
    profile: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      headline: "",
      website: "",
    },
    summary: "",
    skills: [],
    experience: [],
    education: [],
    projects: [],
    certifications: [],
    links: [],
    otherDetails: [],
  };
}

function isMissingResumesTableError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }

  return (
    error.code === "42P01" ||
    error.message?.includes("public.resumes") ||
    error.message?.includes("schema cache")
  );
}

function isMissingProfileColumnError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }

  return error.code === "42703" || error.message?.includes("schema cache") || error.message?.includes("column");
}

function getSupabaseProjectUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!url) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not configured.");
  }

  return url;
}

function getSupabaseServiceRoleKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

async function ensureResumeBucket() {
  const serviceRoleKey = getSupabaseServiceRoleKey();

  if (!serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is not configured. Add it to .env.local or create the resumes bucket manually in Supabase Storage."
    );
  }

  const response = await fetch(`${getSupabaseProjectUrl()}/storage/v1/bucket`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      id: "resumes",
      name: "resumes",
      public: false,
    }),
  });

  if (response.ok || response.status === 409) {
    return true;
  }

  const body = (await response.json().catch(() => null)) as { message?: string } | null;
  throw new Error(body?.message ?? "Unable to create the resumes storage bucket.");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("resume");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please choose a resume file." }, { status: 400 });
  }

  if (!file.size) {
    return NextResponse.json({ error: "The uploaded file is empty." }, { status: 400 });
  }

  if (file.size > MAX_RESUME_BYTES) {
    return NextResponse.json(
      { error: "The resume is too large. Upload a file of 10 MB or less." },
      { status: 413 }
    );
  }

  const allowedTypes = new Set([
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
  ]);

  if (!allowedTypes.has(file.type)) {
    return NextResponse.json(
      { error: "Upload a PDF, Word document, or plain text resume." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storagePath = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const serviceRoleKey = getSupabaseServiceRoleKey();
  const storageClient = serviceRoleKey
    ? createSupabaseClient(getSupabaseProjectUrl(), serviceRoleKey)
    : supabase;
  const bucket = storageClient.storage.from("resumes");

  let uploadResult = await bucket.upload(storagePath, buffer, {
    contentType: file.type,
    upsert: false,
  });

  if (
    uploadResult.error &&
    (uploadResult.error.message.includes("Bucket not found") ||
      uploadResult.error.message.includes("The resource was not found") ||
      uploadResult.error.message.includes("schema cache") ||
      uploadResult.error.message.includes("empty bucket"))
  ) {
    try {
      await ensureResumeBucket();
    } catch (error) {
      return NextResponse.json(
        {
          error: "STORAGE_BUCKET_MISSING",
          message:
            error instanceof Error
              ? error.message
              : "Create the resumes bucket in Supabase Storage and ensure SUPABASE_SERVICE_ROLE_KEY is configured.",
        },
        { status: 400 }
      );
    }

    uploadResult = await bucket.upload(storagePath, buffer, {
      contentType: file.type,
      upsert: false,
    });
  }

  if (uploadResult.error) {
    return NextResponse.json(
      { error: uploadResult.error.message },
      { status: 400 }
    );
  }

  let parsedResume = createEmptyParsedResume();
  let parseWarning: string | null = null;

  try {
    parsedResume = await parseResumeWithGroq({
      buffer,
      mimeType: file.type,
      fileName: file.name,
    });
  } catch (error) {
    const aiFailure = classifyAiFailure(error);

    if (aiFailure) {
      parseWarning = AI_WARNINGS[aiFailure.code];
    } else {
      parseWarning =
        error instanceof Error
          ? error.message
          : "We could not parse the resume automatically, but the file was still uploaded.";
    }
  }

  try {
    const resumePayload = {
      user_id: user.id,
      file_name: file.name,
      original_file_name: file.name,
      file_path: storagePath,
      mime_type: file.type,
      file_size: file.size,
      parsed_data: parsedResume,
    };

    const resumeInsert = await storageClient
      .from("resumes")
      .insert(resumePayload)
      .select("*")
      .single();

    if (resumeInsert.error && !isMissingResumesTableError(resumeInsert.error)) {
      throw new Error(resumeInsert.error.message);
    }

    const nextDisplayName =
      parsedResume.profile.fullName ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      null;

    const profilePayload = {
      id: user.id,
      email: user.email,
      full_name: nextDisplayName,
      headline: parsedResume.profile.headline || null,
      phone: parsedResume.profile.phone || null,
      location: parsedResume.profile.location || null,
      website: parsedResume.profile.website || null,
      summary: parsedResume.summary || null,
      skills: parsedResume.skills,
      experience: parsedResume.experience,
      education: parsedResume.education,
      projects: parsedResume.projects,
      certifications: parsedResume.certifications,
      links: parsedResume.links,
      resume_uploaded_at: new Date().toISOString(),
      resume_file_name: file.name,
      resume_file_path: storagePath,
    };

    const profileUpdate = await storageClient.from("profiles").upsert(profilePayload, {
      onConflict: "id",
    });

    if (profileUpdate.error && isMissingProfileColumnError(profileUpdate.error)) {
      const fallbackProfilePayload = {
        id: user.id,
        email: user.email,
        full_name: nextDisplayName,
      };

      const fallbackUpdate = await storageClient.from("profiles").upsert(fallbackProfilePayload, {
        onConflict: "id",
      });

      if (fallbackUpdate.error) {
        throw new Error(fallbackUpdate.error.message);
      }

      await supabase.auth.updateUser({
        data: {
          full_name: nextDisplayName,
        },
      });

      return NextResponse.json({
        ok: true,
        resume: resumeInsert.data ?? null,
        profile: fallbackProfilePayload,
        warning:
          "Your profiles table is missing the resume-onboarding columns, so only the basic profile fields were saved. Apply the resume onboarding migration to save the full profile data.",
        missingResumesTable: Boolean(resumeInsert.error && isMissingResumesTableError(resumeInsert.error)),
        missingProfileColumns: true,
      });
    }

    if (profileUpdate.error) {
      throw new Error(profileUpdate.error.message);
    }

    await supabase.auth.updateUser({
      data: {
        full_name: nextDisplayName,
      },
    });

    return NextResponse.json({
      ok: true,
      resume: resumeInsert.data ?? null,
      profile: profilePayload,
      warning: parseWarning,
      missingResumesTable: Boolean(resumeInsert.error && isMissingResumesTableError(resumeInsert.error)),
    });
  } catch (error) {
    await bucket.remove([storagePath]).catch(() => undefined);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "We could not parse the resume. Please try again.",
      },
      { status: 500 }
    );
  }
}
