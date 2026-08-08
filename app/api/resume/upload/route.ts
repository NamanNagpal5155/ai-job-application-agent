import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { type ParsedResume, normalizeGeminiResume } from "@/lib/resume";

function sanitizeFileName(fileName: string) {
  return fileName
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

async function parseResumeWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  const preferredModel = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
  const fallbackModel = "gemini-1.5-flash";

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const client = new GoogleGenerativeAI(apiKey);
  const prompt = [
    "Extract the resume into structured JSON only.",
    "Return the following top-level keys: profile, summary, skills, experience, education, projects, certifications, links, otherDetails.",
    "profile must include fullName, email, phone, location, headline, website.",
    "experience items must include companyName, jobTitle, duration, responsibilities.",
    "education items must include institution, degree, duration, details.",
    "projects items must include name, description, technologies, links.",
    "Use arrays for list fields and strings for single-value fields.",
    "Do not wrap the result in markdown fences.",
  ].join(" ");

  async function runModel(modelName: string) {
    const model = client.getGenerativeModel({ model: modelName });

    return model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: params.buffer.toString("base64"),
                mimeType: params.mimeType,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });
  }

  let result;

  try {
    result = await runModel(preferredModel);
  } catch {
    result = await runModel(fallbackModel);
  }

  return normalizeGeminiResume(result.response.text());
}

type GeminiFailure = {
  code: "GEMINI_API_KEY_MISSING" | "GEMINI_AUTH_FAILED" | "GEMINI_QUOTA_EXCEEDED" | "GEMINI_MODEL_INVALID";
  message: string;
  status: number;
};

function classifyGeminiFailure(error: unknown): GeminiFailure | null {
  const errorObject = error as {
    status?: number;
    statusCode?: number;
    code?: string;
    message?: string;
  } | null;

  const status = errorObject?.status ?? errorObject?.statusCode;
  const message = (errorObject?.message ?? "").toLowerCase();
  const code = (errorObject?.code ?? "").toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    message.includes("api key") ||
    message.includes("unauthorized") ||
    message.includes("permission denied") ||
    code.includes("unauthorized") ||
    code.includes("permission")
  ) {
    return {
      code: "GEMINI_AUTH_FAILED",
      message: "Gemini API key is invalid or not authorized.",
      status: 401,
    };
  }

  if (
    status === 429 ||
    message.includes("quota") ||
    message.includes("too many requests") ||
    message.includes("rate limit") ||
    message.includes("resource has been exhausted") ||
    code.includes("quota") ||
    code.includes("rate")
  ) {
    return {
      code: "GEMINI_QUOTA_EXCEEDED",
      message: "Gemini quota appears to be exhausted or rate-limited.",
      status: 429,
    };
  }

  if (message.includes("model") && message.includes("not found")) {
    return {
      code: "GEMINI_MODEL_INVALID",
      message: "Gemini model is not available. Check GEMINI_MODEL or use the default model.",
      status: 400,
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
    return false;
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
    } catch {
      return NextResponse.json(
        {
          error: "STORAGE_BUCKET_MISSING",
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
    parsedResume = await parseResumeWithGemini({
      buffer,
      mimeType: file.type,
      fileName: file.name,
    });
  } catch (error) {
    const geminiFailure = classifyGeminiFailure(error);

    if (geminiFailure) {
      return NextResponse.json(
        { error: geminiFailure.code, message: geminiFailure.message },
        { status: geminiFailure.status }
      );
    }

    parseWarning =
      error instanceof Error
        ? error.message
        : "We could not parse the resume automatically, but the file was still uploaded.";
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

    if (resumeInsert.error) {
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
      resume: resumeInsert.data,
      profile: profilePayload,
      warning: parseWarning,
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
