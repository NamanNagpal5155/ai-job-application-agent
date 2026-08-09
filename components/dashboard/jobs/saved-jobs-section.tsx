"use client";

import { useCallback, useEffect, useState } from "react";
import { Bookmark, Loader2, Filter, Rocket, ExternalLink, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import type { DashboardJob } from "@/lib/jobs";
import { JobCard } from "@/components/dashboard/jobs/job-card";
import { isSupportedAtsUrl } from "@/lib/automation/ats";

export function SavedJobsSection() {
  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applyFilter, setApplyFilter] = useState<"all" | "auto" | "manual">("all");

  const loadSavedJobs = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/jobs?saved=1");
      const payload = (await response.json()) as { jobs?: DashboardJob[]; error?: string };

      if (!response.ok) {
        setError(payload.error ?? "We could not load your saved jobs.");
        return;
      }

      setJobs(payload.jobs ?? []);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadSavedJobs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSavedJobs]);

  function handleJobChange(updated: DashboardJob) {
    if (!updated.saved_status) {
      setJobs((current) => current.filter((job) => job.id !== updated.id));
    } else {
      setJobs((current) => current.map((job) => (job.id === updated.id ? updated : job)));
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Card key={index} className="border-border/70 bg-background/90">
            <CardContent className="space-y-4 px-5 py-5">
              <div className="flex items-start gap-4">
                <Skeleton className="size-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="h-3 w-full" />
              <div className="flex gap-2 border-t border-border/70 pt-4">
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
        <p className="text-sm font-semibold">Could not load saved jobs</p>
        <p className="max-w-sm text-xs leading-5 text-muted-foreground">{error}</p>
        <Button type="button" variant="outline" onClick={loadSavedJobs}>
          <Loader2 className="size-4" /> Try again
        </Button>
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
        <Bookmark className="size-8 text-muted-foreground" />
        <p className="text-sm font-semibold">No saved jobs yet</p>
        <p className="max-w-sm text-xs leading-5 text-muted-foreground">
          Save interesting roles from the Jobs page and they will appear here for quick access.
        </p>
      </div>
    );
  }

  const autoCount = jobs.filter(
    (job) => job.ats_supported ?? (job.job_url ? isSupportedAtsUrl(job.job_url) : false)
  ).length;
  const manualCount = jobs.length - autoCount;

  const filteredJobs = jobs.filter((job) => {
    const isAuto = job.ats_supported ?? (job.job_url ? isSupportedAtsUrl(job.job_url) : false);
    if (applyFilter === "auto") return isAuto;
    if (applyFilter === "manual") return !isAuto;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/80 px-4 py-2.5 shadow-2xs">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Filter className="size-3.5 text-primary" />
          <span>Filter Mode:</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setApplyFilter("all")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
              applyFilter === "all"
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span>All</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums font-semibold",
                applyFilter === "all"
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {jobs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setApplyFilter("auto")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
              applyFilter === "auto"
                ? "bg-emerald-600 text-white dark:bg-emerald-500 shadow-2xs"
                : "text-muted-foreground hover:bg-emerald-500/10 hover:text-emerald-700 dark:hover:text-emerald-400"
            )}
          >
            <Rocket className="size-3" />
            <span>Auto Apply</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums font-semibold",
                applyFilter === "auto"
                  ? "bg-white/20 text-white"
                  : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
              )}
            >
              {autoCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setApplyFilter("manual")}
            className={cn(
              "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
              applyFilter === "manual"
                ? "bg-amber-600 text-white dark:bg-amber-500 shadow-2xs"
                : "text-muted-foreground hover:bg-amber-500/10 hover:text-amber-700 dark:hover:text-amber-400"
            )}
          >
            <ExternalLink className="size-3" />
            <span>Manual Apply</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums font-semibold",
                applyFilter === "manual"
                  ? "bg-white/20 text-white"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
              )}
            >
              {manualCount}
            </span>
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {filteredJobs.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
            <Inbox className="size-8 text-muted-foreground" />
            <p className="text-sm font-semibold">No {applyFilter === "auto" ? "Auto Apply Supported" : "Manual Apply"} saved jobs</p>
            <p className="max-w-sm text-xs leading-5 text-muted-foreground">
              None of your saved jobs match the &quot;{applyFilter === "auto" ? "Auto Apply Supported" : "Manual Apply"}&quot; filter.
            </p>
            <Button type="button" variant="outline" onClick={() => setApplyFilter("all")}>
              Show all saved jobs
            </Button>
          </div>
        ) : (
          filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} onSavedChange={handleJobChange} />
          ))
        )}
      </div>
    </div>
  );
}
