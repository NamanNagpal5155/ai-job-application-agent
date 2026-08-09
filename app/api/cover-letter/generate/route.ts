import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isGroqUnavailableError } from "@/lib/ai";
import { generateCoverLetter } from "@/lib/ai/generateCoverLetter";
import type { DashboardProfile } from "@/lib/resume";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    jobId?: string;
  };

  if (!body.jobId) {
    return NextResponse.json(
      { error: "A job ID is required." },
      { status: 400 }
    );
  }

  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("id, title, company, description, job_url")
    .eq("id", body.jobId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (jobError || !job) {
    return NextResponse.json(
      { error: jobError?.message ?? "Job not found." },
      { status: 404 }
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  try {
    const coverLetter = await generateCoverLetter({
      profile: (profile ?? null) as DashboardProfile | null,
      job,
    });

    return NextResponse.json({ ok: true, coverLetter });
  } catch (error) {
    if (isGroqUnavailableError(error)) {
      return NextResponse.json(
        { error: "AI_SERVICE_UNAVAILABLE", message: error.message },
        { status: error.status }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not generate a cover letter.",
      },
      { status: 500 }
    );
  }
}
