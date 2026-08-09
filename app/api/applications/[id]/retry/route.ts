import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAtsForUrl } from "@/lib/automation/ats";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Application processing is not configured yet." },
      { status: 400 }
    );
  }

  const { data: application, error: applicationError } = await admin
    .from("job_applications")
    .select("id, status, confirmed_at, job_url")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (applicationError || !application) {
    return NextResponse.json(
      { error: applicationError?.message ?? "Application not found." },
      { status: 404 }
    );
  }

  if (application.status !== "failed") {
    return NextResponse.json(
      { error: "Only failed applications can be retried." },
      { status: 409 }
    );
  }

  if (application.job_url && !getAtsForUrl(application.job_url)) {
    return NextResponse.json(
      {
        error: "UNSUPPORTED_ATS",
        message:
          "This job's application page isn't hosted on a supported system, so it can't be auto-applied. Please apply manually from the job page.",
      },
      { status: 422 }
    );
  }

  const { error: updateError } = await admin
    .from("job_applications")
    .update({
      status: "queued",
      confirmed_at: application.confirmed_at,
      error_message: null,
      error_details: null,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
