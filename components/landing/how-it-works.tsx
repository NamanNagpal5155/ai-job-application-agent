import { Rocket, Search, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const steps: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "Upload your resume",
    description: "AI parses your experience and builds your profile in minutes.",
    icon: Upload,
  },
  {
    title: "AI finds your matches",
    description: "Jobs are discovered and scored against your profile automatically.",
    icon: Search,
  },
  {
    title: "Apply and track",
    description: "AI drafts tailored applications while you watch the pipeline fill up.",
    icon: Rocket,
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-t border-border/50 bg-muted/20">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            From resume to interview, on autopilot
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            Set up your profile once, then let the agent run your search.
          </p>
        </div>

        <div className="relative mx-auto mt-12 grid max-w-5xl gap-8 md:grid-cols-3 md:gap-6">
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 top-6 hidden h-px bg-border md:block"
          />
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="relative text-center md:px-4">
                <div className="relative z-10 mx-auto flex size-12 items-center justify-center rounded-2xl border border-border/70 bg-background text-primary shadow-sm">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-primary">
                  Step {index + 1}
                </p>
                <h3 className="mt-1 text-base font-semibold tracking-tight text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
