import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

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
    .select("id, status")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (applicationError || !application) {
    return NextResponse.json(
      { error: applicationError?.message ?? "Application not found." },
      { status: 404 }
    );
  }

  if (application.status !== "pending_confirmation") {
    return NextResponse.json(
      { error: "This application is not waiting for confirmation." },
      { status: 409 }
    );
  }

  const { error: updateError } = await admin
    .from("job_applications")
    .update({
      status: "queued",
      confirmed_at: new Date().toISOString(),
      error_message: null,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
