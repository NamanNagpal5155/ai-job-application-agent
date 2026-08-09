"use client";

import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { CreditCard, Loader2, Check, Crown, Sparkles, ExternalLink, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PLANS, Plan } from "@/lib/subscriptions";

type BillingData = {
  subscription: {
    plan: string;
    plan_limit: number;
    status: string;
    payment_status: string;
    current_period_start: string | null;
    current_period_end: string | null;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
  } | null;
  plan: Plan;
  usage: {
    usedToday: number;
    planLimit: number | null;
    remaining: number | null;
    unlimited: boolean;
  };
  billingHistory: {
    id: string;
    plan: string | null;
    amount: number | null;
    currency: string | null;
    status: string | null;
    period_start: string | null;
    period_end: string | null;
    created_at: string;
  }[];
};

export function BillingSection() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/billing");
      const payload = (await response.json()) as BillingData & { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "We could not load your billing details.");
        return;
      }

      setData(payload);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadBilling();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadBilling]);

  async function handleCheckout(planId: string) {
    setCheckingOut(planId);
    setError(null);

    try {
      const response = await fetch("/api/subscription/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });

      const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };

      if (!response.ok || !payload.url) {
        setError(payload.error ?? "The plan could not be activated.");
        return;
      }

      window.location.assign(payload.url);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setCheckingOut(null);
    }
  }

  async function handlePortal() {
    setOpeningPortal(true);
    setError(null);

    try {
      const response = await fetch("/api/subscription/portal", {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as { url?: string; error?: string };

      if (!response.ok || !payload.url) {
        setError(payload.error ?? "The billing portal could not be opened.");
        return;
      }

      window.location.assign(payload.url);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setOpeningPortal(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
        <Loader2 className="size-7 animate-spin text-primary" />
        <p className="text-sm font-medium">Loading billing details…</p>
      </div>
    );
  }

  const currentPlanId = data?.subscription?.plan ?? data?.plan.id ?? "free";
  const subscriptionActive =
    data?.subscription?.status === "active" || data?.subscription?.status === "trialing";

  return (
    <div className="space-y-6">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <CreditCard className="size-5 text-primary" />
            Billing & subscription
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage your plan and AI apply credits. Demo billing is active — no payments are collected.
          </p>
        </div>

      {error && (
        <p className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/70 bg-background/90 shadow-sm">
          <CardHeader>
            <CardTitle>Current plan</CardTitle>
            <CardDescription>Your active subscription and status.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-muted/30 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold">{data?.plan.name ?? "Free"}</p>
                  <p className="text-xs text-muted-foreground">{data?.plan.tagline}</p>
                </div>
                <Badge variant={subscriptionActive ? "secondary" : "outline"}>
                  {subscriptionActive ? "Active" : data?.subscription?.status === "checkout_pending" ? "Checkout pending" : "Inactive"}
                </Badge>
              </div>

              {data?.subscription?.payment_status === "demo" && (
                <p className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2.5 text-xs text-primary">
                  Demo plan — activated without payment. Payments are disabled in this deployment.
                </p>
              )}

            {data?.subscription?.current_period_end && subscriptionActive && (
              <p className="text-xs text-muted-foreground">
                Renews {format(new Date(data.subscription.current_period_end), "MMM d, yyyy")}.
              </p>
            )}

            {data?.subscription?.stripe_subscription_id && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handlePortal}
                disabled={openingPortal}
              >
                {openingPortal ? <Loader2 className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}
                Manage subscription
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-background/90 shadow-sm">
          <CardHeader>
            <CardTitle>Usage this month</CardTitle>
            <CardDescription>AI job applications performed today.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex items-end justify-between">
                <span className="text-2xl font-semibold tracking-tight">
                  {data?.usage.usedToday ?? 0}
                  {data?.usage.unlimited ? (
                    <span className="text-sm font-medium text-muted-foreground"> unlimited</span>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">
                      {" "}
                      / {data?.usage.planLimit ?? 0} applies today
                    </span>
                  )}
                </span>
                {!data?.usage.unlimited && (
                  <span className="text-xs text-muted-foreground">
                    {data?.usage.remaining ?? 0} remaining
                  </span>
                )}
              </div>

              {!data?.usage.unlimited && (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        ((data?.usage.usedToday ?? 0) / (data?.usage.planLimit ?? 1)) * 100
                      )}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {data && data.usage.remaining === 0 && !data.usage.unlimited && (
              <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                You have used all of today&apos;s AI applies. Upgrade to keep applying.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div>
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" />
          Available plans
        </h3>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = plan.id === currentPlanId;
            const isFree = plan.id === "free";

            return (
              <Card
                key={plan.id}
                className={cn(
                  "border-border/70 bg-background/90 shadow-sm",
                  isCurrent && "border-primary/40 ring-1 ring-primary/20"
                )}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-sm font-semibold">
                      {plan.id === "unlimited" ? (
                        <Crown className="size-4 text-amber-500" />
                      ) : plan.id === "pro" ? (
                        <Zap className="size-4 text-primary" />
                      ) : (
                        <Sparkles className="size-4 text-muted-foreground" />
                      )}
                      {plan.name}
                    </p>
                    {isCurrent && <Badge>Current</Badge>}
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-semibold tracking-tight">
                      {plan.monthlyPriceCents === 0 ? "$0" : `$${plan.monthlyPriceCents / 100}`}
                    </span>
                    {plan.monthlyPriceCents > 0 && (
                      <span className="text-xs text-muted-foreground">/month</span>
                    )}
                  </div>
                  <CardDescription>{plan.tagline}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-1.5">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Check className="size-3.5 shrink-0 text-emerald-500" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <Button type="button" variant="outline" className="w-full" disabled>
                      Current plan
                    </Button>
                  ) : isFree ? (
                    <Button type="button" variant="outline" className="w-full" disabled>
                      Always free
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => handleCheckout(plan.id)}
                      disabled={checkingOut === plan.id}
                    >
                      {checkingOut === plan.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Crown className="size-4" />
                      )}
                      {checkingOut === plan.id ? "Redirecting…" : `Upgrade to ${plan.name}`}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {data && data.billingHistory.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold">Billing history</h3>
          <Card className="border-border/70 bg-background/90 shadow-sm">
            <CardContent className="px-5 py-4">
              <ul className="divide-y divide-border/70">
                {data.billingHistory.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-medium">
                        {entry.plan ? `${entry.plan} plan` : "Subscription payment"}
                      </p>
                      <p className="text-muted-foreground">
                        {format(new Date(entry.created_at), "MMM d, yyyy")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">
                        ${((entry.amount ?? 0) / 100).toFixed(2)}
                      </p>
                      <Badge variant={entry.status === "paid" ? "secondary" : "outline"}>
                        {entry.status ?? "unknown"}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
