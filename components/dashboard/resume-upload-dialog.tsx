"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Upload01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ResumeUploadDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUploaded?: () => void;
  preventClose?: boolean;
};

export function ResumeUploadDialog({
  open,
  onOpenChange,
  onUploaded,
  preventClose = false,
}: ResumeUploadDialogProps) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function resetForm() {
    setFile(null);
    setError(null);
    setNotice(null);
  }

  function finishUpload() {
    resetForm();
    router.refresh();
    onUploaded?.();
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file) {
      setError("Choose a resume file to continue.");
      return;
    }

    setError(null);
    setNotice(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("resume", file);

      const response = await fetch("/api/resume/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        warning?: string;
        missingResumesTable?: boolean;
      };

      if (!response.ok) {
        const aiErrorMessage =
          payload.error === "AI_SERVICE_UNAVAILABLE"
            ? "The Groq AI service is unavailable. Please check your connection and try again."
            : payload.error === "AI_MODEL_INVALID"
              ? "The configured Groq model is invalid. Check the GROQ_MODEL value and try again."
              : null;

        setError(
          payload.error === "STORAGE_BUCKET_MISSING"
            ? payload.message ?? "Resume storage is not set up yet. Please create the resumes bucket in Supabase Storage and try again."
            : aiErrorMessage ?? payload.message ?? payload.error ?? "We could not upload the resume."
        );
        return;
      }

      if (payload.warning) {
        setNotice(payload.warning);
        window.setTimeout(() => {
          finishUpload();
        }, 2600);
        return;
      }

      if (payload.missingResumesTable) {
        setNotice(
          "The resume was uploaded and your profile was updated, but resume history could not be saved because the public.resumes table is missing in Supabase. Create the table from the migration to store uploads too."
        );
        window.setTimeout(() => {
          finishUpload();
        }, 1800);
        return;
      }

      finishUpload();
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (preventClose && next === false) return;
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={!preventClose}
        className="w-[min(96vw,72rem)] max-w-none overflow-hidden rounded-[32px] border-border/70 bg-background p-0 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.55)] sm:max-w-none"
      >
        <div className="grid min-h-136 gap-0 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="hidden flex-col justify-between bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.24),transparent_42%),linear-gradient(135deg,#0f172a,#1e293b)] p-8 text-white lg:flex">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
                Welcome to CareerPilot AI
              </p>
              <h2 className="mt-4 text-2xl font-semibold leading-tight">
                Upload your resume once and let the dashboard do the rest.
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-6 text-white/70">
                We will parse your resume with the Groq AI API, save it to Supabase Storage, and auto-fill your profile data.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-white/70">
              <p>• Profile details</p>
              <p>• Skills and summary</p>
              <p>• Experience, education, and projects</p>
            </div>
          </div>

          <div className="p-6 sm:p-8 lg:p-10">
            <DialogHeader className="space-y-3">
              <DialogTitle className="text-2xl font-semibold tracking-tight">
                Upload your resume to continue
              </DialogTitle>
              <DialogDescription className="text-sm leading-6 text-muted-foreground">
                This step is required before you can access the dashboard. Your resume will be parsed automatically and your profile will be populated for you.
              </DialogDescription>
            </DialogHeader>

            <form className="mt-6 space-y-5" onSubmit={handleUpload}>
              <label className="flex min-h-56 cursor-pointer flex-col items-center justify-center rounded-[24px] border border-dashed border-border/80 bg-muted/30 px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-primary/5">
                <HugeiconsIcon icon={Upload01Icon} strokeWidth={2} className="size-8 text-primary" />
                <span className="mt-3 text-sm font-medium">Drop your resume here or click to browse</span>
                <span className="mt-1 text-xs text-muted-foreground">
                  PDF, DOC, DOCX, or TXT
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  className="sr-only"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>

              {file && (
                <div className="rounded-2xl border border-border/70 bg-muted/40 px-4 py-3 text-sm text-muted-foreground break-all">
                  Selected file: <span className="font-medium text-foreground">{file.name}</span>
                </div>
              )}

              {error && (
                <p className="rounded-2xl border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              {notice && (
                <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  {notice}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="h-11 w-full text-sm"
                disabled={isUploading}
              >
                {isUploading ? "Processing resume…" : "Upload and continue"}
              </Button>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
