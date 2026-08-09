import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: applications, error } = await supabase
    .from("job_applications")
    .select(
      `
      *,
      job:jobs (
        id,
        title,
        company,
        company_logo,
        job_url,
        platform,
        location,
        salary,
        match_score,
        applied_status,
        saved_status
      )
    `
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ applications: applications ?? [] });
}
