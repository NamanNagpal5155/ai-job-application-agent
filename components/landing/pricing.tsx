import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PLANS } from "@/lib/subscriptions";

export function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-24">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Simple pricing that scales with your search
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Start free and upgrade when you are ready to apply at full speed.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-5xl gap-4 md:grid-cols-3 lg:gap-5">
          {PLANS.map((plan) => {
            const featured = plan.id === "pro";
            return (
              <div
                key={plan.id}
                className={cn(
                  "relative flex flex-col rounded-2xl border bg-card p-6 shadow-sm",
                  featured
                    ? "border-primary/40 shadow-lg shadow-primary/10 ring-1 ring-primary/20"
                    : "border-border/70"
                )}
              >
                {featured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground shadow-sm">
                    Most popular
                  </span>
                )}
                <h3 className="text-base font-semibold tracking-tight text-foreground">
                  {plan.name}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {plan.tagline}
                </p>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight text-foreground tabular-nums">
                    ${plan.monthlyPriceCents / 100}
                  </span>
                  <span className="text-sm text-muted-foreground">/ month</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {plan.unlimited
                    ? "Unlimited AI applies"
                    : `${plan.aiAppliesPerDay} AI applies per day`}
                </p>
                <ul className="mt-5 flex flex-col gap-2.5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2 text-sm text-muted-foreground"
                    >
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-1 items-end">
                  <Button
                    variant={featured ? "default" : "outline"}
                    size="lg"
                    className="w-full"
                    render={<Link href="/sign-up" />}
                  >
                    {plan.monthlyPriceCents === 0 ? "Get Started" : "Start Pro"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          No credit card required. Cancel anytime.
        </p>
      </div>
    </section>
  );
}
