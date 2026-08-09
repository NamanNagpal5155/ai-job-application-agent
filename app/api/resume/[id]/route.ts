import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function isMissingFileError(error: { message?: string } | null) {
  if (!error) {
    return false;
  }

  return (
    error.message?.toLowerCase().includes("not found") ||
    error.message?.toLowerCase().includes("missing") ||
    error.message?.toLowerCase().includes("does not exist")
  );
}

export async function DELETE(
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

  const { data: resume, error: resumeError } = await supabase
    .from("resumes")
    .select("id, file_path")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (resumeError || !resume) {
    return NextResponse.json({ error: "Resume not found." }, { status: 404 });
  }

  const admin = createAdminClient();
  const db = admin ?? supabase;

  const { error: removeError } = await db.storage
    .from("resumes")
    .remove([resume.file_path]);

  if (removeError && !isMissingFileError(removeError)) {
    return NextResponse.json(
      { error: removeError.message ?? "Could not remove the resume file." },
      { status: 500 }
    );
  }

  const { error: deleteError } = await db
    .from("resumes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (deleteError) {
    return NextResponse.json(
      { error: deleteError.message ?? "Could not delete the resume." },
      { status: 500 }
    );
  }

  const { error: profileError } = await db
    .from("profiles")
    .update({
      resume_uploaded_at: null,
      resume_file_name: null,
      resume_file_path: null,
    })
    .eq("id", user.id);

  if (profileError) {
    return NextResponse.json(
      { error: profileError.message ?? "Could not update your profile." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
