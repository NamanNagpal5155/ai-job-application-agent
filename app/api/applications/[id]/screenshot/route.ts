import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(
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
      { error: "Storage is not configured yet." },
      { status: 400 }
    );
  }

  const { data: application, error } = await admin
    .from("job_applications")
    .select("failure_screenshot_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !application?.failure_screenshot_path) {
    return NextResponse.json(
      { error: "No failure screenshot is available for this application." },
      { status: 404 }
    );
  }

  const { data, error: signError } = await admin.storage
    .from("failure-screenshots")
    .createSignedUrl(application.failure_screenshot_path, 300);

  if (signError || !data?.signedUrl) {
    return NextResponse.json(
      { error: signError?.message ?? "Could not create a link to the screenshot." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: data.signedUrl });
}
