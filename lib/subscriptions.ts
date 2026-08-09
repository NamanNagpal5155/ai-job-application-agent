export type PlanId = "free" | "pro" | "unlimited";

export type Plan = {
  id: PlanId;
  name: string;
  monthlyPriceCents: number;
  aiAppliesPerDay: number | null;
  unlimited: boolean;
  tagline: string;
  features: string[];
};

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    monthlyPriceCents: 0,
    aiAppliesPerDay: 5,
    unlimited: false,
    tagline: "Try AI job applications hands-free.",
    features: [
      "5 AI job applies per day",
      "Job discovery on all platforms",
      "Save and track applications",
      "Email support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    monthlyPriceCents: 1900,
    aiAppliesPerDay: 25,
    unlimited: false,
    tagline: "For active job seekers.",
    features: [
      "25 AI job applies per day",
      "Priority application queue",
      "Resume auto-fill on all platforms",
      "Priority support",
    ],
  },
  {
    id: "unlimited",
    name: "Unlimited",
    monthlyPriceCents: 4900,
    aiAppliesPerDay: null,
    unlimited: true,
    tagline: "For serious campaigns.",
    features: [
      "Unlimited AI job applies",
      "Unlimited daily usage",
      "Priority application queue",
      "Dedicated support",
    ],
  },
];

export const PLAN_BY_ID = new Map<PlanId, Plan>(PLANS.map((plan) => [plan.id, plan]));

export function getPlan(planId: string | null | undefined): Plan {
  if (planId && PLAN_BY_ID.has(planId as PlanId)) {
    return PLAN_BY_ID.get(planId as PlanId) as Plan;
  }

  return PLAN_BY_ID.get("free") as Plan;
}

export function getPlanLimit(planId: string | null | undefined): number | null {
  return getPlan(planId).aiAppliesPerDay;
}

export function canUseAiApply(planId: string | null | undefined, usedToday: number) {
  const plan = getPlan(planId);
  return plan.unlimited || usedToday < (plan.aiAppliesPerDay ?? 0);
}

export function remainingApplies(planId: string | null | undefined, usedToday: number) {
  const plan = getPlan(planId);
  if (plan.unlimited) return null;
  return Math.max(0, (plan.aiAppliesPerDay ?? 0) - usedToday);
}
