import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

  if (job.applied_status !== "not_applied") {
    return NextResponse.json(
      { error: "This job has already been applied to." },
      { status: 409 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Billing and usage tracking are not configured yet." },
      { status: 400 }
    );
  }

  const [{ data: subscription }, { data: usage }] = await Promise.all([
    admin.from("user_subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    admin
      .from("subscription_usage")
      .select("ai_applies_count")
      .eq("user_id", user.id)
      .eq("usage_date", new Date().toISOString().slice(0, 10))
      .maybeSingle(),
  ]);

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
      status: "queued",
      platform: job.platform,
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
    queueWarning: null,
  });
}
