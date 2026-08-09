"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardResume } from "@/lib/resume";

type ResumeSectionProps = {
  resumes: DashboardResume[];
  onUploadResume: () => void;
};

export function ResumeSection({ resumes, onUploadResume }: ResumeSectionProps) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete(resume: DashboardResume) {
    const confirmed = window.confirm(
      `Delete "${resume.original_file_name}"? Your profile data will be kept, but the resume file will no longer be attached to your applications.`
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(resume.id);
    setDeleteError(null);

    try {
      const response = await fetch(`/api/resume/${resume.id}`, {
        method: "DELETE",
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setDeleteError(payload.error ?? "Could not delete the resume. Please try again.");
        return;
      }

      router.refresh();
    } catch {
      setDeleteError("Could not reach the server. Check your connection and try again.");
    } finally {
      setDeletingId(null);
    }
  }

  if (!resumes.length) {
    return (
      <Card className="border-border/70 bg-background/90 shadow-sm">
        <CardHeader>
          <CardTitle>No resumes uploaded yet</CardTitle>
          <CardDescription>
            Upload your resume to automatically populate your profile and make it available here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" onClick={onUploadResume}>
            <Upload className="size-4" />
            Upload your resume
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Resume</h2>
          <p className="text-xs text-muted-foreground">
            Upload a new resume anytime to re-parse it and refresh your profile.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onUploadResume}>
          <Upload className="size-4" />
          Upload new resume
        </Button>
      </div>

      {deleteError && (
        <p className="rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {deleteError}
        </p>
      )}

      {resumes.map((resume) => {
        const hasParsedData = Boolean(
          resume.parsed_data && typeof resume.parsed_data === "object"
        );
        const isDeleting = deletingId === resume.id;

        return (
          <Card key={resume.id} className="border-border/70 bg-background/90 shadow-sm">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-base">{resume.original_file_name}</CardTitle>
                  <CardDescription>
                    Uploaded {formatDistanceToNow(new Date(resume.uploaded_at), { addSuffix: true })}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {resume.downloadUrl && (
                    <a
                      href={resume.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-border/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      Open resume
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => handleDelete(resume)}
                    disabled={isDeleting}
                  >
                    {isDeleting ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    {isDeleting ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
                  {resume.mime_type || "Unknown type"}
                </span>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
                  {resume.file_size ? `${Math.round(resume.file_size / 1024)} KB` : "Size unavailable"}
                </span>
              </div>

              {hasParsedData && (
                <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm">
                  <p className="font-medium text-foreground">Parsed resume data saved to your profile</p>
                  <p className="mt-1">Your summary, skills, experience, education, projects, certifications, and links are ready for editing in the Profile section.</p>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
