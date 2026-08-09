import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  parseEducationEntries,
  parseExperienceEntries,
  parsePlainListEntries,
  parseProjectEntries,
} from "@/lib/resume";

function isMissingProfileColumnError(error: { code?: string; message?: string } | null) {
  if (!error) {
    return false;
  }

  return error.code === "42703" || error.message?.includes("schema cache") || error.message?.includes("column");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = user.email ?? "";
  const headline = typeof body.headline === "string" ? body.headline.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const website = typeof body.website === "string" ? body.website.trim() : "";
  const summary = typeof body.summary === "string" ? body.summary.trim() : "";
  const preferredLocation =
    typeof body.preferredLocation === "string" ? body.preferredLocation.trim() : "";
  const preferredRole = typeof body.preferredRole === "string" ? body.preferredRole.trim() : "";
  const preferredJobType =
    typeof body.preferredJobType === "string" ? body.preferredJobType.trim() : "";
  const techStack = typeof body.techStack === "string" ? parsePlainListEntries(body.techStack) : [];

  const profilePayload = {
    id: user.id,
    email,
    full_name: fullName || user.user_metadata?.full_name || user.user_metadata?.name || email.split("@")[0],
    headline: headline || null,
    phone: phone || null,
    location: location || null,
    website: website || null,
    summary: summary || null,
    skills: typeof body.skills === "string" ? parsePlainListEntries(body.skills) : [],
    experience:
      typeof body.experience === "string"
        ? parseExperienceEntries(body.experience)
        : [],
    education:
      typeof body.education === "string"
        ? parseEducationEntries(body.education)
        : [],
    projects:
      typeof body.projects === "string"
        ? parseProjectEntries(body.projects)
        : [],
    certifications:
      typeof body.certifications === "string"
        ? parsePlainListEntries(body.certifications)
        : [],
    links: typeof body.links === "string" ? parsePlainListEntries(body.links) : [],
    preferred_location: preferredLocation || null,
    preferred_role: preferredRole || null,
    preferred_job_type: preferredJobType || null,
    tech_stack: techStack,
  };

  const profileUpdate = await supabase.from("profiles").upsert(profilePayload, {
    onConflict: "id",
  });

  if (profileUpdate.error && isMissingProfileColumnError(profileUpdate.error)) {
    const fallbackProfilePayload = {
      id: user.id,
      email,
      full_name:
        fullName || user.user_metadata?.full_name || user.user_metadata?.name || email.split("@")[0],
    };

    const fallbackUpdate = await supabase.from("profiles").upsert(fallbackProfilePayload, {
      onConflict: "id",
    });

    if (fallbackUpdate.error) {
      return NextResponse.json({ error: fallbackUpdate.error.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      profile: fallbackProfilePayload,
      warning:
        "Your profiles table is missing the resume-onboarding columns, so only the basic profile fields were saved. Apply the resume onboarding migration to save the full profile data.",
    });
  }

  if (profileUpdate.error) {
    return NextResponse.json({ error: profileUpdate.error.message }, { status: 400 });
  }

  await supabase.auth.updateUser({
    data: {
      full_name: profilePayload.full_name,
    },
  });

  return NextResponse.json({ ok: true, profile: profilePayload });
}
