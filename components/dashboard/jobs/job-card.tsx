"use client";

import { useState } from "react";
import { MapPin, Clock, DollarSign, Bookmark, BookmarkCheck, Building2, Rocket, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PLATFORM_BY_ID } from "@/lib/jobs";
import type { DashboardJob } from "@/lib/jobs";
import { ApplyDialog } from "@/components/dashboard/jobs/apply-dialog";
import { isSupportedAtsUrl } from "@/lib/automation/ats";

type JobCardProps = {
  job: DashboardJob;
  onSavedChange?: (job: DashboardJob) => void;
};

export function appliedStatusMeta(status: string) {
  switch (status) {
    case "queued":
      return { label: "Queued", className: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20" };
    case "detecting_fields":
      return { label: "Detecting fields", className: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20" };
    case "missing_profile_info":
      return { label: "Needs info", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" };
    case "in_progress":
      return { label: "Applying…", className: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20" };
    case "pending_confirmation":
      return { label: "Needs confirmation", className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" };
    case "submitted":
      return { label: "Submitted", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" };
    case "failed":
      return { label: "Failed", className: "bg-destructive/10 text-destructive border-destructive/20" };
    default:
      return null;
  }
}

export function matchTone(score: number) {
  if (score < 40) return { stroke: "#ef4444", text: "text-red-600 dark:text-red-400" };
  if (score < 75) return { stroke: "#f59e0b", text: "text-amber-600 dark:text-amber-400" };
  return { stroke: "#10b981", text: "text-emerald-600 dark:text-emerald-400" };
}

export function JobCard({ job, onSavedChange }: JobCardProps) {
  const [saving, setSaving] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);

  const platform = PLATFORM_BY_ID.get(job.platform);
  const statusMeta = appliedStatusMeta(job.applied_status);
  const tone = matchTone(job.match_score);
  const tags = Array.isArray(job.tags) ? (job.tags as string[]) : [];
  const companyInitial = (job.company ?? job.title).trim().charAt(0).toUpperCase();
  const isAutoApplySupported = job.ats_supported ?? (job.job_url ? isSupportedAtsUrl(job.job_url) : false);

  async function handleSaveToggle() {
    setSaving(true);
    try {
      const response = await fetch(`/api/jobs/${job.id}/save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saved: !job.saved_status }),
      });

      if (response.ok) {
        const payload = (await response.json()) as { job?: DashboardJob };
        onSavedChange?.(payload.job ?? { ...job, saved_status: !job.saved_status });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Card className="border-border/70 bg-background/90 shadow-sm transition-shadow hover:shadow-md">
        <CardContent className="space-y-4 px-5 py-5">
          <div className="flex items-start gap-4">
            <Avatar size="lg" className="rounded-xl">
              {job.company_logo ? (
                <AvatarImage src={job.company_logo} alt={job.company ?? job.title} />
              ) : (
                <AvatarFallback className="rounded-xl bg-primary/10 font-semibold text-primary">
                  {companyInitial}
                </AvatarFallback>
              )}
            </Avatar>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-sm font-semibold tracking-tight">{job.title}</h3>
                {statusMeta && (
                  <Badge variant="outline" className={cn(statusMeta.className)}>
                    {statusMeta.label}
                  </Badge>
                )}
                {job.experience_level && (
                  <Badge variant="secondary">{job.experience_level}</Badge>
                )}
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Building2 className="size-3.5" />
                <span className="truncate">{job.company ?? "Unknown company"}</span>
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {job.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {job.location}
                  </span>
                )}
                {job.job_type && (
                  <span className="flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {job.job_type}
                  </span>
                )}
                {job.salary && (
                  <span className="flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                    <DollarSign className="size-3.5" />
                    {job.salary}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-end gap-1.5 shrink-0">
              {platform && (
                <Badge
                  variant="outline"
                  className="shrink-0"
                  style={{ borderColor: `${platform.accent}40`, color: platform.accent }}
                >
                  {platform.label}
                </Badge>
              )}
              {isAutoApplySupported ? (
                <Badge
                  variant="outline"
                  className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold"
                >
                  <Rocket className="size-3" />
                  <span>Auto Apply Supported</span>
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20 flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold"
                >
                  <ExternalLink className="size-3" />
                  <span>Manual Apply</span>
                </Badge>
              )}
            </div>
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {job.description && (
            <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
              {job.description}
            </p>
          )}

          <div className="flex items-center gap-3">
            <span className={cn("text-xs font-semibold tabular-nums", tone.text)}>
              {job.match_score}% match
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${job.match_score}%`, backgroundColor: tone.stroke }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
            <Button type="button" className="px-4" onClick={() => setApplyOpen(true)}>
              {job.applied_status === "not_applied" ? "Apply now" : "View application"}
            </Button>
            <Button
              type="button"
              variant={job.saved_status ? "secondary" : "outline"}
              onClick={handleSaveToggle}
              disabled={saving}
            >
              {job.saved_status ? (
                <BookmarkCheck className="size-4" />
              ) : (
                <Bookmark className="size-4" />
              )}
              {job.saved_status ? "Saved" : "Save"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <ApplyDialog
        open={applyOpen}
        onOpenChange={setApplyOpen}
        job={job}
        onJobChange={onSavedChange}
      />
    </>
  );
}
