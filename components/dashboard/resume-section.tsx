"use client";

import { formatDistanceToNow } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardResume } from "@/lib/resume";

type ResumeSectionProps = {
  resumes: DashboardResume[];
};

export function ResumeSection({ resumes }: ResumeSectionProps) {
  if (!resumes.length) {
    return (
      <Card className="border-border/70 bg-background/90 shadow-sm">
        <CardHeader>
          <CardTitle>No resumes uploaded yet</CardTitle>
          <CardDescription>
            Upload your resume to automatically populate your profile and make it available here.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {resumes.map((resume) => {
        const hasParsedData = Boolean(
          resume.parsed_data && typeof resume.parsed_data === "object"
        );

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
