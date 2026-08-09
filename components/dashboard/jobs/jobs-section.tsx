"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw, Search, Loader2, Inbox, AlertTriangle, Globe, Activity, Filter, Rocket, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { JOB_SOURCES } from "@/lib/jobs/provider";
import type { DashboardJob } from "@/lib/jobs";
import type { DashboardProfile } from "@/lib/resume";
import { JobCard, appliedStatusMeta } from "@/components/dashboard/jobs/job-card";
import type { JobApplication } from "@/components/dashboard/jobs/types";
import { ProfileCompletenessCard } from "@/components/dashboard/profile-completeness-card";
import { isSupportedAtsUrl } from "@/lib/automation/ats";

type JobsSectionProps = {
  name: string | null;
  profile: DashboardProfile | null;
};

type JobsResponse = {
  jobs: DashboardJob[];
  platforms: { id: string; label: string; count: number; selected: boolean }[];
  fromCache: boolean;
  refreshedPlatforms: string[];
  fetchError: { code: string; message: string } | null;
};

export function JobsSection({ name, profile }: JobsSectionProps) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(JOB_SOURCES.map((source) => source.id))
  );
  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [platformCounts, setPlatformCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<{ code: string; message: string } | null>(null);
  const [fromCache, setFromCache] = useState(true);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [applyFilter, setApplyFilter] = useState<"all" | "auto" | "manual">("all");

  const loadJobs = useCallback(async (platformIds: string[], refresh = false) => {
    if (platformIds.length === 0) {
      setJobs([]);
      setLoading(false);
      return;
    }

    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const query = new URLSearchParams({
        platform: platformIds.join(","),
        ...(refresh ? { refresh: "1" } : {}),
      });

      const response = await fetch(`/api/jobs?${query.toString()}`);
      const payload = (await response.json()) as JobsResponse & { error?: string };

      if (!response.ok) {
        setError(payload.error ?? "We could not load jobs.");
        return;
      }

      setJobs(payload.jobs ?? []);
      setFromCache(payload.fromCache);
      setFetchError(payload.fetchError ?? null);
      setPlatformCounts(
        (payload.platforms ?? []).reduce<Record<string, number>>(
          (acc, platform) => ({ ...acc, [platform.id]: platform.count }),
          {}
        )
      );
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadApplications = useCallback(async () => {
    try {
      const response = await fetch("/api/applications");
      if (!response.ok) return;
      const payload = (await response.json()) as { applications?: JobApplication[] };
      setApplications(payload.applications ?? []);
    } catch {
      // Recent activity is optional.
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadJobs(Array.from(selected));
      loadApplications();
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function togglePlatform(platformId: string) {
    const next = new Set(selected);
    if (next.has(platformId)) {
      next.delete(platformId);
    } else {
      next.add(platformId);
    }
    setSelected(next);
    loadJobs(Array.from(next));
  }

  function handleRefresh() {
    loadJobs(Array.from(selected), true);
  }

  function handleJobChange(updated: DashboardJob) {
    setJobs((current) => current.map((job) => (job.id === updated.id ? updated : job)));
  }

  const recentActivity = applications
    .slice(0, 4)
    .map((application) => {
      const statusMeta = appliedStatusMeta(application.status);
      return { application, statusMeta };
    });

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
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <div className="min-w-0 space-y-6">
        <div className="rounded-[24px] border border-border/70 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-sm font-medium text-foreground/80">
                <Globe className="size-4 text-primary" />
                Job discovery
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">
                Hi {name ?? "there"} — let&apos;s find your next role.
              </h2>
              <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
                Live matches across Remotive, Jobicy, and Findwork, scored against your profile and
                preferences. No paid search APIs required.
              </p>
            </div>

            <Button type="button" onClick={handleRefresh} disabled={refreshing || loading}>
              {refreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              {refreshing ? "Refreshing…" : "Refresh jobs"}
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {JOB_SOURCES.map((source) => {
            const isSelected = selected.has(source.id);
            const count = platformCounts[source.id] ?? 0;

            return (
              <button
                key={source.id}
                type="button"
                onClick={() => togglePlatform(source.id)}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all",
                  isSelected
                    ? "border-primary/30 bg-primary/5 shadow-sm"
                    : "border-border/70 bg-background/90 opacity-60 hover:opacity-100"
                )}
                aria-pressed={isSelected}
              >
                <span
                  className="flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-semibold text-white"
                  style={{ backgroundColor: source.accent }}
                >
                  {source.label.charAt(0)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{source.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {count} job{count === 1 ? "" : "s"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {!fromCache && (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Search className="size-3.5" />
            Fresh results fetched for your selected sources.
          </p>
        )}

        {fetchError && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              The job sources could not fetch fresh results ({fetchError.message}). Showing the last
              cached matches.
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!loading && jobs.length > 0 && (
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
        )}

        <div className="space-y-3">
          {loading ? (
            Array.from({ length: 4 }).map((_, index) => (
              <Card key={index} className="border-border/70 bg-background/90">
                <CardContent className="space-y-4 px-5 py-5">
                  <div className="flex items-start gap-4">
                    <Skeleton className="size-10 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-1.5 flex-1" />
                  </div>
                  <div className="flex gap-2 border-t border-border/70 pt-4">
                    <Skeleton className="h-7 w-24" />
                    <Skeleton className="h-7 w-16" />
                  </div>
                </CardContent>
              </Card>
            ))
          ) : jobs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="text-sm font-semibold">No jobs found</p>
              <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                No matches yet for the selected sources. Try refreshing, or update your job
                preferences in the Profile section to improve results.
              </p>
              <Button type="button" variant="outline" onClick={handleRefresh} disabled={refreshing}>
                Search again
              </Button>
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
              <Inbox className="size-8 text-muted-foreground" />
              <p className="text-sm font-semibold">No {applyFilter === "auto" ? "Auto Apply Supported" : "Manual Apply"} jobs</p>
              <p className="max-w-sm text-xs leading-5 text-muted-foreground">
                None of the fetched jobs match the &quot;{applyFilter === "auto" ? "Auto Apply Supported" : "Manual Apply"}&quot; filter.
              </p>
              <Button type="button" variant="outline" onClick={() => setApplyFilter("all")}>
                Show all jobs
              </Button>
            </div>
          ) : (
            filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} onSavedChange={handleJobChange} />
            ))
          )}
        </div>
      </div>

      <div className="space-y-6">
        <ProfileCompletenessCard profile={profile} className="h-fit lg:sticky lg:top-4" />

        <Card className="border-border/70 bg-background/90 shadow-sm">
          <CardContent className="space-y-3 px-5 py-5">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Activity className="size-4 text-primary" />
              Recent activity
            </p>

            {recentActivity.length === 0 ? (
              <p className="text-xs leading-5 text-muted-foreground">
                No applications yet. Apply to a role with the AI agent and track it here.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {recentActivity.map(({ application, statusMeta }) => (
                  <li key={application.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{application.job?.title ?? "Job application"}</p>
                      <p className="truncate text-muted-foreground">
                        {formatDistanceToNow(new Date(application.updated_at), { addSuffix: true })}
                      </p>
                    </div>
                    {statusMeta && (
                      <span
                        className={cn(
                          "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          statusMeta.className
                        )}
                      >
                        {statusMeta.label}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
