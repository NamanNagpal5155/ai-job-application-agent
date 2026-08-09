import {
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Lock,
  Settings,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { AiStatusCard } from "@/components/landing/ai-status";
import { JobMatchCard, type DemoJob } from "@/components/landing/job-match-card";
import {
  StatsOverview,
  ApplicationPipeline,
} from "@/components/landing/application-stats";

const sidebarItems: { label: string; icon: LucideIcon; active?: boolean }[] = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Jobs", icon: BriefcaseBusiness },
  { label: "Applications", icon: ClipboardList },
  { label: "Resume", icon: FileText },
  { label: "AI Agent", icon: Sparkles },
  { label: "Settings", icon: Settings },
];

const jobs: DemoJob[] = [
  {
    company: "Acme Technologies",
    title: "Senior Frontend Engineer",
    location: "Remote",
    match: 94,
    skills: ["React", "TypeScript", "Next.js", "Node.js"],
    missing: ["AWS"],
    meta: "Remote · Full-time · $140k–$180k",
  },
  {
    company: "Nova Labs",
    title: "Full Stack Engineer",
    location: "Hybrid",
    match: 89,
    skills: ["TypeScript", "Node.js", "PostgreSQL"],
    missing: ["GraphQL", "Docker"],
    meta: "Hybrid · Full-time · $110k–$150k",
  },
];

export function HeroDashboard() {
  return (
    <div className="relative mx-auto mt-14 max-w-6xl sm:mt-16 lg:mt-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-10 -top-16 bottom-0 -z-10"
      >
        <div className="absolute left-1/2 top-6 h-full w-[110%] -translate-x-1/2 rounded-[40px] bg-[radial-gradient(closest-side,rgba(99,102,241,0.22),transparent)] blur-3xl" />
      </div>

      <div
        className="animate-landing-pop relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-[0_50px_120px_-40px_rgba(15,23,42,0.45)] ring-1 ring-black/5 [animation-delay:220ms]"
        aria-label="Product dashboard preview"
      >
        <div className="flex items-center justify-between border-b border-border/70 bg-muted/30 px-4 py-2.5">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-red-400/80" />
            <span className="size-2.5 rounded-full bg-amber-400/80" />
            <span className="size-2.5 rounded-full bg-emerald-400/80" />
          </div>
          <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-border/60 bg-background/80 px-3 py-1 text-[11px] text-muted-foreground">
            <Lock className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">app.careerpilot.ai</span>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 animate-landing-dot rounded-full bg-emerald-500" aria-hidden="true" />
              AI Active
            </span>
            <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
              A
            </span>
          </div>
        </div>

        <div className="flex text-left">
          <aside
            className="hidden w-44 shrink-0 flex-col border-r border-border/70 bg-muted/20 lg:flex"
            aria-hidden="true"
          >
            <nav className="space-y-0.5 p-3">
              {sidebarItems.map((item) => {
                const Icon = item.icon;
                return (
                  <span
                    key={item.label}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                      item.active
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground"
                    )}
                  >
                    <Icon className="size-3.5" />
                    {item.label}
                  </span>
                );
              })}
            </nav>
            <div className="mt-auto m-3 rounded-lg border border-border/70 bg-background/70 p-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Free plan
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                4 of 5 AI applies left today
              </p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-1/5 rounded-full bg-primary" />
              </div>
            </div>
          </aside>

          <div className="min-w-0 flex-1 p-4 sm:p-5 lg:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold tracking-tight text-foreground">
                  Good morning, Alex
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Your AI found 24 relevant jobs today
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                <span className="size-1.5 animate-landing-dot rounded-full bg-emerald-500" aria-hidden="true" />
                AI Active
              </span>
            </div>

            <StatsOverview />

            <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_280px]">
              <div className="min-w-0 space-y-3">
                {jobs.map((job) => (
                  <JobMatchCard key={job.title} job={job} />
                ))}
              </div>
              <div className="min-w-0 space-y-3">
                <AiStatusCard />
                <ApplicationPipeline />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
