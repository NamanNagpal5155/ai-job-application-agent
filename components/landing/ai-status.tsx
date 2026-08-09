import { Sparkles } from "lucide-react";

const filters = ["Remote", "India", "0-3 years"];

export function AiStatusCard() {
  return (
    <div className="rounded-xl border border-border/70 bg-background/80 p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          AI Agent
        </p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
          <span className="size-1 animate-landing-dot rounded-full bg-emerald-500" aria-hidden="true" />
          Running
        </span>
      </div>

      <div className="mt-3">
        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Searching for
        </p>
        <p className="mt-0.5 text-sm font-medium text-foreground">Frontend Engineer</p>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {filters.map((filter) => (
          <span
            key={filter}
            className="rounded-md border border-border/70 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground"
          >
            {filter}
          </span>
        ))}
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">Scanning jobs…</span>
          <span className="tabular-nums text-muted-foreground">found</span>
        </div>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={72}
          aria-label="AI agent scanning progress"
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-primary to-indigo-500"
            style={{ width: "72%" }}
          />
        </div>
        <p className="mt-2 flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
          <Sparkles className="size-3" aria-hidden="true" />
          Found 24 matches
        </p>
      </div>
    </div>
  );
}
