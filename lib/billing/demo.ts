import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlan, type PlanId } from "@/lib/subscriptions";

const DEMO_BILLING_PERIOD_DAYS = 30;

export function nextDemoPeriod() {
  const start = new Date();
  const end = new Date(start.getTime() + DEMO_BILLING_PERIOD_DAYS * 24 * 60 * 60 * 1000);

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

export async function activateDemoPlan(
  client: SupabaseClient,
  userId: string,
  planId: PlanId
) {
  const plan = getPlan(planId);
  const period = nextDemoPeriod();

  const { error: subscriptionError } = await client.from("user_subscriptions").upsert(
    {
      user_id: userId,
      plan: plan.id,
      plan_limit: plan.aiAppliesPerDay ?? 0,
      status: "active",
      payment_status: "demo",
      current_period_start: period.start,
      current_period_end: period.end,
    },
    { onConflict: "user_id" }
  );

  if (subscriptionError) {
    throw new Error(subscriptionError.message);
  }

  const { error: billingError } = await client.from("subscription_billing").insert({
    user_id: userId,
    plan: plan.id,
    amount: 0,
    currency: "usd",
    status: "demo",
    period_start: period.start,
    period_end: period.end,
  });

  if (billingError) {
    throw new Error(billingError.message);
  }

  return { plan: plan.id, period };
}
