import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlan, getPlanLimit, remainingApplies } from "@/lib/subscriptions";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Billing is not configured yet." }, { status: 400 });
  }

  const today = new Date().toISOString().slice(0, 10);

  const [subscriptionResult, usageResult, billingResult] = await Promise.all([
    admin.from("user_subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    admin
      .from("subscription_usage")
      .select("ai_applies_count")
      .eq("user_id", user.id)
      .eq("usage_date", today)
      .maybeSingle(),
    admin
      .from("subscription_billing")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (subscriptionResult.error || usageResult.error || billingResult.error) {
    return NextResponse.json(
      {
        error:
          subscriptionResult.error?.message ??
          usageResult.error?.message ??
          billingResult.error?.message,
      },
      { status: 400 }
    );
  }

  const subscription = subscriptionResult.data ?? null;
  const usedToday = (usageResult.data?.ai_applies_count as number | undefined) ?? 0;
  const plan = getPlan(subscription?.plan);
  const planLimit = getPlanLimit(subscription?.plan);

  return NextResponse.json({
    subscription,
    plan: {
      id: plan.id,
      name: plan.name,
      monthlyPriceCents: plan.monthlyPriceCents,
      aiAppliesPerDay: plan.aiAppliesPerDay,
      unlimited: plan.unlimited,
      tagline: plan.tagline,
      features: plan.features,
    },
    usage: {
      usedToday,
      planLimit,
      remaining: remainingApplies(subscription?.plan, usedToday),
      unlimited: plan.unlimited,
    },
    billingHistory: billingResult.data ?? [],
  });
}
