import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapAnswerToProfileColumn } from "@/lib/automation/fields";
import { parseDetectedFields } from "@/lib/applications";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    applicationId?: string;
    answers?: Record<string, string>;
  };

  if (!body.applicationId || !body.answers || typeof body.answers !== "object") {
    return NextResponse.json(
      { error: "Application ID and answers are required." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Billing and usage tracking are not configured yet." },
      { status: 400 }
    );
  }

  const { data: application, error: applicationError } = await admin
    .from("job_applications")
    .select("*")
    .eq("id", body.applicationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (applicationError || !application) {
    return NextResponse.json(
      { error: applicationError?.message ?? "Application not found." },
      { status: 404 }
    );
  }

  const detectedFields = parseDetectedFields(application.detected_fields);
  const answeredFields = detectedFields
    .filter((field) => typeof body.answers?.[field.key] === "string")
    .map((field) => ({
      ...field,
      value: body.answers![field.key],
    }));

  if (answeredFields.length === 0) {
    return NextResponse.json(
      { error: "No answers were provided for the missing fields." },
      { status: 400 }
    );
  }

  const profileUpdate: Record<string, string | string[] | null> = {};

  for (const field of answeredFields) {
    const column = mapAnswerToProfileColumn(field, field.value!);
    if (column) {
      profileUpdate[column] = column === "links" ? [field.value!] : field.value!;
    }
  }

  if (Object.keys(profileUpdate).length > 0) {
    await admin.from("profiles").upsert(
      {
        id: user.id,
        ...profileUpdate,
      },
      { onConflict: "id" }
    );
  }

  await admin
    .from("job_applications")
    .update({
      status: "queued",
      missing_fields: [],
      answered_fields: answeredFields,
      error_message: null,
    })
    .eq("id", application.id)
    .eq("user_id", user.id);

  return NextResponse.json({
    ok: true,
    savedToProfile: Object.keys(profileUpdate),
    queueWarning: null,
  });
}
