import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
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
  const body = (await request.json().catch(() => ({}))) as {
    saved?: boolean;
  };

  const { data: job, error: fetchError } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (fetchError || !job) {
    return NextResponse.json(
      { error: fetchError?.message ?? "Job not found." },
      { status: 404 }
    );
  }

  const saved = typeof body.saved === "boolean" ? body.saved : !job.saved_status;

  const { data: updated, error: updateError } = await supabase
    .from("jobs")
    .update({ saved_status: saved })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, job: updated });
}
