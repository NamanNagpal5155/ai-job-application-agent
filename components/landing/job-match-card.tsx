import { Check, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type DemoJob = {
  company: string;
  title: string;
  location: string;
  match: number;
  skills: string[];
  missing: string[];
  meta: string;
};

export function JobMatchCard({ job }: { job: DemoJob }) {
  const initials = job.company
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="rounded-xl border border-border/70 bg-background/80 p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-semibold text-primary"
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">{job.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              {job.company} · {job.location}
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-semibold tracking-tight text-primary tabular-nums">
            {job.match}%
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            match
          </p>
        </div>
      </div>

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={job.match}
        aria-label={`${job.match} percent match for ${job.title}`}
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-primary to-indigo-500"
          style={{ width: `${job.match}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {job.skills.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
          >
            <Check className="size-2.5 text-emerald-500" aria-hidden="true" />
            {skill}
          </span>
        ))}
        {job.missing.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-[10px] text-muted-foreground/70"
          >
            <X className="size-2.5 text-muted-foreground/40" aria-hidden="true" />
            {skill}
          </span>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
        <span className="text-[11px] text-muted-foreground">{job.meta}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-7">
            Review Job
          </Button>
          <Button size="sm" className="h-7">
            <Sparkles className="size-3" aria-hidden="true" />
            Apply with AI
          </Button>
        </div>
      </div>
    </div>
  );
}
