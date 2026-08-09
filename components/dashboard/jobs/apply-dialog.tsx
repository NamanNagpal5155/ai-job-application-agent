"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Rocket, Loader2, CheckCircle2, XCircle, AlertTriangle, ChevronRight, ShieldCheck, PenLine, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { DashboardJob } from "@/lib/jobs";
import type { JobApplication } from "@/components/dashboard/jobs/types";
import { MissingFieldsDialog } from "@/components/dashboard/jobs/missing-fields-dialog";

type ApplyDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  job: DashboardJob;
  onJobChange?: (job: DashboardJob) => void;
};

const POLL_INTERVAL_MS = 4000;
const MAX_POLLS = 75;

const STEP_ORDER = [
  { status: "queued", label: "Queued" },
  { status: "detecting_fields", label: "Detecting application fields" },
  { status: "missing_profile_info", label: "Awaiting missing details" },
  { status: "in_progress", label: "Filling application" },
  { status: "pending_confirmation", label: "Awaiting your final confirmation" },
  { status: "submitted", label: "Application submitted" },
] as const;

const WORKER_STATUS_THRESHOLDS: Partial<Record<string, number>> = {
  queued: 30_000,
  detecting_fields: 60_000,
  in_progress: 180_000,
};

function isWorkerStuck(application: JobApplication | null): boolean {
  if (!application) return false;
  const threshold = WORKER_STATUS_THRESHOLDS[application.status];
  if (!threshold) return false;
  const updated = application.updated_at ? new Date(application.updated_at).getTime() : NaN;
  if (!Number.isFinite(updated)) return false;
  return Date.now() - updated > threshold;
}

export function ApplyDialog({ open, onOpenChange, job, onJobChange }: ApplyDialogProps) {
  const [step, setStep] = useState<"choose" | "applying" | "status">("choose");
  const [applyError, setApplyError] = useState<string | null>(null);
  const [application, setApplication] = useState<JobApplication | null>(null);
  const [missingOpen, setMissingOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [consented, setConsented] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [coverLetter, setCoverLetter] = useState<string | null>(null);
  const [coverLetterLoading, setCoverLetterLoading] = useState(false);
  const [coverLetterError, setCoverLetterError] = useState<string | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);
  const applicationRef = useRef<JobApplication | null>(null);

  function clearPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    pollCountRef.current = 0;
  }

  useEffect(() => {
    if (!open) {
      clearPolling();
      window.setTimeout(() => {
        setStep("choose");
        setApplyError(null);
        setApplication(null);
        setFailed(null);
        setTimedOut(false);
        setMissingOpen(false);
        setConsented(false);
        setCoverLetter(null);
        setCoverLetterError(null);
        applicationRef.current = null;
      }, 200);
    }
    return clearPolling;
  }, [open]);

  useEffect(() => {
    return () => clearPolling();
  }, []);

  async function handleAutoApply() {
    setStep("applying");
    setApplyError(null);
    setFailed(null);

    try {
      const response = await fetch(`/api/jobs/${job.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coverLetter: coverLetter ?? undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        application?: JobApplication;
        queueWarning?: string;
      };

      if (!response.ok) {
        setStep("choose");
        setApplyError(payload.message ?? payload.error ?? "We could not start the AI application.");
        return;
      }

      setApplication(payload.application ?? null);
      applicationRef.current = payload.application ?? null;
      setStep("status");
      startPolling();
    } catch {
      setStep("choose");
      setApplyError("We could not reach the server. Check your connection and try again.");
    }
  }

  async function handleConfirmSubmission() {
    if (!application) return;
    setConfirming(true);
    setApplyError(null);

    try {
      const response = await fetch(`/api/applications/${application.id}/confirm`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setApplyError(payload.error ?? "We could not confirm the application.");
        return;
      }

      setConsented(false);
    } catch {
      setApplyError("We could not reach the server. Check your connection and try again.");
    } finally {
      setConfirming(false);
    }
  }

  async function handleRetry() {
    if (!application) return;
    setConfirming(true);
    setFailed(null);
    setApplyError(null);

    try {
      const response = await fetch(`/api/applications/${application.id}/retry`, {
        method: "POST",
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setApplyError(payload.error ?? "We could not retry the application.");
        return;
      }

      setConsented(false);
      setTimedOut(false);
      startPolling();
    } catch {
      setApplyError("We could not reach the server. Check your connection and try again.");
    } finally {
      setConfirming(false);
    }
  }

  async function handleGenerateCoverLetter() {
    setCoverLetterLoading(true);
    setCoverLetterError(null);

    try {
      const response = await fetch("/api/cover-letter/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        coverLetter?: string;
        message?: string;
      };

      if (!response.ok) {
        setCoverLetterError(payload.message ?? "We could not generate a cover letter.");
        return;
      }

      setCoverLetter(payload.coverLetter ?? null);
    } catch {
      setCoverLetterError("We could not reach the server. Check your connection and try again.");
    } finally {
      setCoverLetterLoading(false);
    }
  }

  function startPolling() {
    clearPolling();
    pollCountRef.current = 0;

    pollRef.current = setInterval(async () => {
      pollCountRef.current += 1;

      if (pollCountRef.current >= MAX_POLLS) {
        clearPolling();
        setTimedOut(true);
        return;
      }

      try {
        const response = await fetch("/api/applications");
        if (!response.ok) return;

        const payload = (await response.json()) as { applications?: JobApplication[] };
        const latest = (payload.applications ?? []).find(
          (item) => item.id === applicationRef.current?.id
        );

        if (!latest) return;

        setApplication((current) => {
          const next = { ...(current ?? latest), ...latest };
          applicationRef.current = next;
          return next;
        });

        if (latest.job) {
          onJobChange?.(latest.job);
        }

        if (latest.status === "missing_profile_info") {
          setMissingOpen(true);
        } else if (latest.status === "submitted") {
          clearPolling();
        } else if (latest.status === "failed") {
          setFailed(latest.error_message ?? "The automation worker failed to submit this application.");
          clearPolling();
        }
      } catch {
        // Transient network errors should not stop polling.
      }
    }, POLL_INTERVAL_MS);
  }

  const currentStatus = application?.status;
  const currentIndex = STEP_ORDER.findIndex((stepItem) => stepItem.status === currentStatus);
  const workerStuck = step === "status" && isWorkerStuck(application);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="w-[min(96vw,36rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">
              {job.title} — {job.company}
            </DialogTitle>
            <DialogDescription>
              Choose how you would like to apply to this role.
            </DialogDescription>
          </DialogHeader>

          {step === "choose" && (
            <div className="space-y-3">
              <a
                href={job.job_url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between rounded-2xl border border-border/70 bg-background px-4 py-3.5 transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <ExternalLink className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">Apply manually</p>
                    <p className="text-xs text-muted-foreground">Open the job posting and apply yourself.</p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </a>

              {job.ats_supported === false && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-medium">This job can&apos;t be auto-applied</p>
                    <p className="leading-5">
                      The application page isn&apos;t hosted on a supported system (Lever, Greenhouse,
                      Ashby, Workday, BambooHR, Workable, SmartRecruiters, Recruitee, Teamtailor).
                      Open the job posting and apply manually.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleAutoApply}
                disabled={!consented || job.ats_supported === false}
                className="group flex w-full items-center justify-between rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <Rocket className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">Apply automatically with AI</p>
                    <p className="text-xs text-muted-foreground">
                      {job.ats_supported === false
                        ? "Not available for this job. Open the posting and apply manually."
                        : "The agent detects fields, fills them from your profile, and pauses for your final confirmation before submitting."}
                    </p>
                  </div>
                </div>
                <ChevronRight className="size-4 text-primary transition-transform group-hover:translate-x-0.5" />
              </button>

              <label className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={consented}
                  onChange={(event) => setConsented(event.target.checked)}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span>
                  I understand the agent will fill this application on my behalf and will pause for my explicit confirmation before the final submission.
                </span>
              </label>

              <div className="rounded-xl border border-border/70 bg-muted/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <PenLine className="size-3.5 text-primary" />
                    Cover letter (optional)
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateCoverLetter}
                    disabled={coverLetterLoading}
                  >
                    {coverLetterLoading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : coverLetter ? (
                      <FileText className="size-3.5" />
                    ) : (
                      <PenLine className="size-3.5" />
                    )}
                    {coverLetterLoading
                      ? "Generating…"
                      : coverLetter
                        ? "Regenerate"
                        : "Generate with AI"}
                  </Button>
                </div>

                {coverLetterError && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-800 dark:text-amber-400">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    {coverLetterError}
                  </p>
                )}

                {coverLetter ? (
                  <textarea
                    readOnly
                    value={coverLetter}
                    rows={8}
                    className="mt-3 w-full resize-y rounded-lg border border-border/70 bg-background/80 px-3 py-2 text-xs leading-5 text-muted-foreground focus:outline-none"
                  />
                ) : (
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    Draft a short, tailored letter from your profile and this job posting. It will be attached
                    alongside your resume when the agent fills the form.
                  </p>
                )}
              </div>

              {applyError && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1">
                    <p>{applyError}</p>
                    {applyError.includes("DAILY_AI_APPLY_LIMIT_REACHED") && (
                      <p className="text-xs">
                        You can still apply manually or upgrade your plan in Billing.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === "applying" && (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="text-sm font-medium">Starting the AI agent…</p>
              <p className="text-xs text-muted-foreground">
                Queuing the application for the automation worker.
              </p>
            </div>
          )}

          {step === "status" && (
            <div className="space-y-3">
              <ol className="space-y-2">
                {STEP_ORDER.map((stepItem, index) => {
                  const isCurrent = index === currentIndex;
                  const isDone = currentIndex >= 0 && index < currentIndex;
                  const isPending = currentIndex < 0 || index > currentIndex;

                  return (
                    <li
                      key={stepItem.status}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-xs",
                        isDone && "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                        isCurrent && "border-primary/30 bg-primary/5 text-foreground",
                        isPending && "border-border/70 bg-muted/20 text-muted-foreground"
                      )}
                    >
                      {isDone ? (
                        <CheckCircle2 className="size-4 shrink-0 text-emerald-500" />
                      ) : isCurrent ? (
                        <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                      ) : (
                        <span className="size-4 shrink-0 rounded-full border border-current opacity-40" />
                      )}
                      <span className={cn(isCurrent && "font-medium")}>{stepItem.label}</span>
                      {isCurrent && currentStatus === "missing_profile_info" && (
                        <span className="ml-auto rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          Action needed
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>

              {failed && (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <div className="space-y-1">
                    <p className="font-medium">Application failed</p>
                    <p>{failed}</p>
                  </div>
                </div>
              )}

              {failed && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    onClick={handleRetry}
                    disabled={confirming}
                    className="mr-2"
                  >
                    {confirming ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Rocket className="size-4" />
                    )}
                    {confirming ? "Retrying…" : "Try again"}
                  </Button>
                </div>
              )}

              {timedOut && !failed && currentStatus !== "submitted" && (
                <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                  The agent is still working. You can close this window and track progress in the Application Status section.
                </p>
              )}

              {workerStuck && !failed && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                  <p className="font-medium">The automation worker isn&apos;t running.</p>
                  <p className="mt-1 leading-5">
                    This application is stuck in{" "}
                    <span className="font-medium">{application?.status}</span> because nothing is
                    processing the queue. Start the worker in a separate terminal with{" "}
                    <code className="rounded bg-muted px-1 py-0.5">npm run worker</code> — it will
                    be picked up automatically.
                  </p>
                </div>
              )}

              {application?.browserbase_session_url && (
                <p className="rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                  Debug session:{" "}
                  <a
                    href={application.browserbase_session_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-primary underline underline-offset-3"
                  >
                    open live session
                  </a>
                </p>
              )}

              {applyError && currentStatus === "pending_confirmation" && (
                <div className="flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                  <XCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{applyError}</span>
                </div>
              )}

              {currentStatus === "pending_confirmation" && (
                <div className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-3 text-xs text-amber-800 dark:text-amber-400">
                  <p className="flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="size-4 shrink-0" />
                    The form is filled and ready to submit.
                  </p>
                  <p>
                    Review the application on the job page if needed, then confirm to submit it.
                  </p>
                  <label className="mt-2 flex items-start gap-2 text-xs text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={consented}
                      onChange={(event) => setConsented(event.target.checked)}
                      className="mt-0.5 size-4 shrink-0 accent-primary"
                    />
                    <span>I reviewed the application and authorize the final submission.</span>
                  </label>
                </div>
              )}

              <div className="flex justify-end">
                {currentStatus === "pending_confirmation" && (
                  <Button
                    type="button"
                    onClick={handleConfirmSubmission}
                    disabled={!consented || confirming}
                    className="mr-2"
                  >
                    {confirming ? <Loader2 className="size-4 animate-spin" /> : <Rocket className="size-4" />}
                    {confirming ? "Confirming…" : "Confirm and submit"}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <MissingFieldsDialog
        open={missingOpen}
        onOpenChange={setMissingOpen}
        application={application}
        onResolved={() => setMissingOpen(false)}
      />
    </>
  );
}
