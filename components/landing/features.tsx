import { ClipboardList, FileSearch, Globe, Layers, Target, Wand2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const features: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "Resume Intelligence",
    description:
      "Upload your resume once. AI parses your experience and keeps your profile ready for every application.",
    icon: FileSearch,
  },
  {
    title: "Smart Job Matching",
    description:
      "Every job description is analyzed and scored against your profile, so you focus on roles where you actually fit.",
    icon: Target,
  },
  {
    title: "Tailored Applications",
    description:
      "Generate resumes and cover letters tuned to each posting in seconds, not hours.",
    icon: Wand2,
  },
  {
    title: "Application Tracking",
    description:
      "Follow every application through saved, applied, interview, and offer — all in one place.",
    icon: ClipboardList,
  },
  {
    title: "Browser Assistance",
    description:
      "Repetitive application forms are handled for you across the web, so you never re-enter the same details twice.",
    icon: Globe,
  },
  {
    title: "One Workspace",
    description:
      "Jobs, applications, resumes, and documents live in a single, organized dashboard.",
    icon: Layers,
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-24">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Everything you need to land the role
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            One AI assistant that handles the busywork of a job search, from
            discovery to application.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-2xl border border-border/70 bg-card p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-border hover:shadow-md"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
