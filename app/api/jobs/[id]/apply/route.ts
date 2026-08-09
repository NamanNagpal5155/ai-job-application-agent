import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMaxApplicationsPerHour } from "@/lib/config";
import { getAtsForUrl, SUPPORTED_ATS_LABELS } from "@/lib/automation/ats";
import {
  canUseAiApply,
  getPlan,
  getPlanLimit,
  remainingApplies,
} from "@/lib/subscriptions";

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
    coverLetter?: string;
  };
  const coverLetter =
    typeof body.coverLetter === "string" && body.coverLetter.trim()
      ? body.coverLetter.trim()
      : null;

  const { data: job, error: jobError } = await supabase
    .from("jobs")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (jobError || !job) {
    return NextResponse.json(
      { error: jobError?.message ?? "Job not found." },
      { status: 404 }
    );
  }

  if (!getAtsForUrl(job.job_url)) {
    return NextResponse.json(
      {
        error: "UNSUPPORTED_ATS",
        message: `This job's application page isn't hosted on a supported system. AI auto-apply currently works with ${SUPPORTED_ATS_LABELS}. Please apply manually instead.`,
      },
      { status: 422 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Billing and usage tracking are not configured yet." },
      { status: 400 }
    );
  }

  const hourlyLimit = getMaxApplicationsPerHour();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();

  const [
    { data: existingApplication, error: existingError },
    { count: applicationsThisHour, error: hourlyCountError },
    { data: subscription },
    { data: usage },
  ] = await Promise.all([
    admin
      .from("job_applications")
      .select("*")
      .eq("user_id", user.id)
      .eq("job_url", job.job_url)
      .order("created_at", { ascending: false })
      .maybeSingle(),
    admin
      .from("job_applications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", hourAgo),
    admin
      .from("user_subscriptions")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    admin
      .from("subscription_usage")
      .select("ai_applies_count")
      .eq("user_id", user.id)
      .eq("usage_date", new Date().toISOString().slice(0, 10))
      .maybeSingle(),
  ]);

  if (existingError) {
    return NextResponse.json({ error: existingError.message }, { status: 400 });
  }

  if (existingApplication) {
    return NextResponse.json({
      ok: true,
      duplicate: true,
      application: existingApplication,
      status: existingApplication.status,
      hourlyUsage: {
        used: applicationsThisHour ?? 0,
        limit: hourlyLimit,
      },
      queueWarning: null,
    });
  }

  if (hourlyCountError) {
    return NextResponse.json({ error: hourlyCountError.message }, { status: 400 });
  }

  const usedThisHour = applicationsThisHour ?? 0;

  if (usedThisHour >= hourlyLimit) {
    return NextResponse.json(
      {
        error: "HOURLY_AI_APPLY_LIMIT_REACHED",
        message: "Hourly application limit reached, try again later.",
        usedThisHour,
        hourlyLimit,
      },
      { status: 429 }
    );
  }

  const plan = getPlan(subscription?.plan);
  const usedToday = (usage?.ai_applies_count as number | undefined) ?? 0;

  if (!canUseAiApply(subscription?.plan, usedToday)) {
    const planLimit = getPlanLimit(subscription?.plan);
    return NextResponse.json(
      {
        error: "DAILY_AI_APPLY_LIMIT_REACHED",
        message:
          planLimit === null
            ? "You have reached your daily AI apply limit."
            : `You have used your ${planLimit} AI applies for today. Upgrade to Pro or Unlimited to keep applying.`,
        plan: plan.id,
        usedToday,
        planLimit,
        remaining: remainingApplies(subscription?.plan, usedToday),
      },
      { status: 403 }
    );
  }

  const { data: application, error: applicationError } = await admin
    .from("job_applications")
    .insert({
      job_id: id,
      user_id: user.id,
      job_url: job.job_url,
      status: "queued",
      platform: job.platform,
      cover_letter: coverLetter,
    })
    .select("*")
    .single();

  if (applicationError) {
    return NextResponse.json({ error: applicationError.message }, { status: 400 });
  }

  await admin
    .from("subscription_usage")
    .upsert(
      {
        user_id: user.id,
        usage_date: new Date().toISOString().slice(0, 10),
        ai_applies_count: usedToday + 1,
      },
      { onConflict: "user_id,usage_date" }
    );

  await admin
    .from("jobs")
    .update({ applied_status: "queued" })
    .eq("id", id)
    .eq("user_id", user.id);

  return NextResponse.json({
    ok: true,
    application,
    usedToday: usedToday + 1,
    plan: plan.id,
    remaining: remainingApplies(subscription?.plan, usedToday + 1),
    hourlyUsage: {
      used: usedThisHour + 1,
      limit: hourlyLimit,
    },
    queueWarning: null,
  });
}
