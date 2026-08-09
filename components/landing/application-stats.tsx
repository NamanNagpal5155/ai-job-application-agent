import { ClipboardList, Search, Sparkles, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Stat = {
  label: string;
  value: string;
  icon: LucideIcon;
};

const stats: Stat[] = [
  { label: "Jobs found", value: "24", icon: Search },
  { label: "Strong matches", value: "12", icon: Sparkles },
  { label: "Applications", value: "7", icon: ClipboardList },
  { label: "Interviews", value: "3", icon: Users },
];

const pipeline = [
  { label: "Saved", value: 18, className: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  { label: "Applied", value: 12, className: "bg-primary/10 text-primary" },
  { label: "Interview", value: 4, className: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  { label: "Offer", value: 1, className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
];

export function StatsOverview() {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <div
            key={stat.label}
            className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-background/80 px-3 py-2.5"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <Icon className="size-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-base font-semibold leading-tight tracking-tight text-foreground tabular-nums">
                {stat.value}
              </p>
              <p className="truncate text-[10px] font-medium text-muted-foreground">
                {stat.label}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ApplicationPipeline() {
  return (
    <div className="rounded-xl border border-border/70 bg-background/80 p-4 shadow-sm">
      <p className="text-xs font-semibold text-foreground">Application pipeline</p>
      <p className="text-[10px] text-muted-foreground">Saved → Applied → Interview → Offer</p>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {pipeline.map((item) => (
          <div
            key={item.label}
            className={cn("rounded-lg border border-border/70 px-2 py-2 text-center", item.className)}
          >
            <p className="text-base font-semibold leading-tight tabular-nums">{item.value}</p>
            <p className="mt-0.5 text-[10px] font-medium opacity-80">{item.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
