import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { activateDemoPlan } from "@/lib/billing/demo";
import { getPlan, PLAN_BY_ID, type PlanId } from "@/lib/subscriptions";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    planId?: string;
  };

  if (!body.planId || !PLAN_BY_ID.has(body.planId as PlanId)) {
    return NextResponse.json({ error: "Invalid plan selected." }, { status: 400 });
  }

  const plan = getPlan(body.planId);

  if (plan.id === "free") {
    return NextResponse.json(
      { error: "The Free plan is already active by default." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Billing is not configured yet." },
      { status: 400 }
    );
  }

  const result = await activateDemoPlan(admin, user.id, plan.id);

  return NextResponse.json({
    ok: true,
    demo: true,
    plan: result.plan,
    url: "/dashboard?section=billing&checkout=success",
    message: `Demo billing activated for the ${plan.name} plan. No payment was collected.`,
  });
}
