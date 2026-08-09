"use client";

import { useCallback, useEffect, useState } from "react";
import { Bookmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import type { DashboardJob } from "@/lib/jobs";
import { JobCard } from "@/components/dashboard/jobs/job-card";

export function SavedJobsSection() {
  const [jobs, setJobs] = useState<DashboardJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-3">
      {jobs.map((job) => (
        <JobCard key={job.id} job={job} onSavedChange={handleJobChange} />
      ))}
    </div>
  );
}
