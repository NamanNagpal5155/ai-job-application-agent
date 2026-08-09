"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import { RefreshCw, ExternalLink, Loader2, Inbox, AlertTriangle, Briefcase, Sparkles, Rocket, Camera } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { PLATFORM_BY_ID } from "@/lib/jobs";
import type { JobApplication } from "@/components/dashboard/jobs/types";
import { appliedStatusMeta } from "@/components/dashboard/jobs/job-card";
import { MissingFieldsDialog } from "@/components/dashboard/jobs/missing-fields-dialog";
import { AnalyticsSection } from "@/components/dashboard/jobs/analytics-section";

const ACTIVE_STATUSES = new Set([
  "queued",
  "detecting_fields",
  "missing_profile_info",
  "in_progress",
  "pending_confirmation",
]);

export function ApplicationsSection() {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [missingFor, setMissingFor] = useState<JobApplication | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [statsSignal, setStatsSignal] = useState(0);
  const [screenshotUrls, setScreenshotUrls] = useState<Record<string, string>>({});
  const [screenshotLoading, setScreenshotLoading] = useState<Record<string, boolean>>({});

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadApplications = useCallback(async (silent = false) => {
    try {
      const response = await fetch("/api/applications");

      if (!response.ok) {
        setError("We could not load applications.");
        return;
      }

      const payload = (await response.json()) as { applications?: JobApplication[] };
      setApplications(payload.applications ?? []);
    } catch {
      if (!silent) setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const syncPolling = useCallback(
    (list: JobApplication[]) => {
      const hasActive = list.some((application) => ACTIVE_STATUSES.has(application.status));

      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }

      if (hasActive) {
        pollRef.current = setInterval(() => {
          loadApplications(true);
        }, 8000);
      }
    },
    [loadApplications]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadApplications(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [loadApplications]);

  useEffect(() => {
    syncPolling(applications);
  }, [applications, syncPolling]);

  async function handleConfirm(applicationId: string) {
    setConfirmingId(applicationId);
    setConfirmError(null);

    try {
      const response = await fetch(`/api/applications/${applicationId}/confirm`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setConfirmError(payload.error ?? "We could not confirm the application.");
        return;
      }

      await loadApplications(true);
    } catch {
      setConfirmError("We could not reach the server. Check your connection and try again.");
    } finally {
      setConfirmingId(null);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    await loadApplications(true);
    setStatsSignal((value) => value + 1);
    setRefreshing(false);
  }

  async function handleShowScreenshot(application: JobApplication) {
    setScreenshotLoading((prev) => ({ ...prev, [application.id]: true }));

    try {
      const response = await fetch(`/api/applications/${application.id}/screenshot`);
      if (!response.ok) return;

      const payload = (await response.json()) as { url?: string };
      if (payload.url) {
        setScreenshotUrls((prev) => ({ ...prev, [application.id]: payload.url as string }));
      }
    } catch {
      // Ignore transient failures; the button remains available to retry.
    } finally {
      setScreenshotLoading((prev) => ({ ...prev, [application.id]: false }));
    }
  }

  const submitted = applications.filter((application) => application.status === "submitted").length;
  const active = applications.filter((application) => ACTIVE_STATUSES.has(application.status)).length;
  const failed = applications.filter((application) => application.status === "failed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Sparkles className="size-5 text-primary" />
            Application status
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Track every AI-assisted application from queue to submitted.
          </p>
        </div>

        <Button type="button" variant="outline" onClick={handleRefresh} disabled={refreshing}>
          {refreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">{applications.length} total</Badge>
        <Badge variant="outline" className="border-sky-500/20 bg-sky-500/10 text-sky-700 dark:text-sky-400">
          {active} active
        </Badge>
        <Badge variant="outline" className="border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
          {submitted} submitted
        </Badge>
        <Badge variant="outline" className="border-destructive/20 bg-destructive/10 text-destructive">
          {failed} failed
        </Badge>
      </div>

      <AnalyticsSection refreshSignal={statsSignal} />

      {error && (
        <p className="rounded-xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Card key={index} className="border-border/70 bg-background/90">
              <CardContent className="space-y-3 px-5 py-5">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-3 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-border/70 bg-muted/25 px-6 py-12 text-center">
          <Inbox className="size-8 text-muted-foreground" />
          <p className="text-sm font-semibold">No applications yet</p>
          <p className="max-w-sm text-xs leading-5 text-muted-foreground">
            Start an AI application from the Jobs page and its progress will show up here in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((application) => {
            const statusMeta = appliedStatusMeta(application.status);
            const platform = PLATFORM_BY_ID.get(application.platform ?? "");
            const job = application.job;

            return (
              <Card key={application.id} className="border-border/70 bg-background/90 shadow-sm">
                <CardContent className="space-y-3 px-5 py-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">{job?.title ?? "Job application"}</p>
                        {statusMeta && (
                          <Badge variant="outline" className={cn(statusMeta.className)}>
                            {statusMeta.label}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Briefcase className="size-3.5" />
                        {job?.company ?? "Unknown company"}
                        {platform && (
                          <span className="ml-1" style={{ color: platform.accent }}>
                            • {platform.label}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {application.status === "missing_profile_info" && (
                        <Button type="button" size="sm" onClick={() => setMissingFor(application)}>
                          Complete missing fields
                        </Button>
                      )}
                      {application.status === "pending_confirmation" && (
                        <Button type="button" size="sm" onClick={() => handleConfirm(application.id)} disabled={confirmingId === application.id}>
                          {confirmingId === application.id ? <Loader2 className="size-3.5 animate-spin" /> : <Rocket className="size-3.5" />}
                          Confirm and submit
                        </Button>
                      )}
                      {job?.job_url && (
                        <Button type="button" variant="outline" size="sm" render={<a href={job.job_url} target="_blank" rel="noreferrer" />}>
                          <ExternalLink className="size-3.5" />
                          Open job
                        </Button>
                      )}
                      {application.browserbase_session_url && (
                        <Button type="button" variant="outline" size="sm" render={<a href={application.browserbase_session_url} target="_blank" rel="noreferrer" />}>
                          <ExternalLink className="size-3.5" />
                          Session
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Started {formatDistanceToNow(new Date(application.created_at), { addSuffix: true })}
                    </span>
                    {application.submitted_at && (
                      <span>
                        Submitted {format(new Date(application.submitted_at), "MMM d, yyyy 'at' h:mm a")}
                      </span>
                    )}
                    {application.attempts > 1 && <span>{application.attempts} attempts</span>}
                  </div>

                  {application.status === "failed" && application.error_message && (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>{application.error_message}</span>
                    </div>
                  )}

                  {application.status === "failed" && application.failure_screenshot_path && (
                    <div className="space-y-2">
                      {screenshotUrls[application.id] ? (
                        <a
                          href={screenshotUrls[application.id]}
                          target="_blank"
                          rel="noreferrer"
                          className="block"
                        >
                          <img
                            src={screenshotUrls[application.id]}
                            alt="Failure screenshot"
                            className="max-h-64 w-full rounded-xl border border-border/70 object-contain"
                          />
                        </a>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleShowScreenshot(application)}
                          disabled={screenshotLoading[application.id]}
                        >
                          {screenshotLoading[application.id] ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Camera className="size-3.5" />
                          )}
                          View failure screenshot
                        </Button>
                      )}
                    </div>
                  )}

                  {confirmError && application.status === "pending_confirmation" && (
                    <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>{confirmError}</span>
                    </div>
                  )}

                  {application.status === "missing_profile_info" && (
                    <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                      The agent needs a few more details before it can submit this application.
                    </p>
                  )}

                  {application.status === "pending_confirmation" && (
                    <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                      The form has been filled. Review it and confirm to submit this application.
                    </p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <MissingFieldsDialog
        open={Boolean(missingFor)}
        onOpenChange={(open) => {
          if (!open) {
            setMissingFor(null);
            loadApplications(true);
          }
        }}
        application={missingFor}
        onResolved={() => {
          setMissingFor(null);
          loadApplications(true);
        }}
      />
    </div>
  );
}
