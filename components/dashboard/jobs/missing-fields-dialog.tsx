"use client";

import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, FileWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { JobApplication } from "@/components/dashboard/jobs/types";

type MissingFieldsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  application: JobApplication | null;
  onResolved?: () => void;
};

export function MissingFieldsDialog({
  open,
  onOpenChange,
  application,
  onResolved,
}: MissingFieldsDialogProps) {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const missingFields = application?.missing_fields ?? [];

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => {
        setAnswers({});
        setError(null);
        setSuccess(false);
      }, 0);

      return () => window.clearTimeout(timer);
    }
  }, [open, application?.id]);

  function isSelectField(kind: string) {
    return kind === "select" || kind === "radio";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!application) return;

    setError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/apply/missing-fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: application.id,
          answers,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        queueWarning?: string;
      };

      if (!response.ok) {
        setError(payload.error ?? "We could not save your answers.");
        return;
      }

      setSuccess(true);
      window.setTimeout(() => {
        onResolved?.();
        onOpenChange(false);
      }, 1200);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const hasResumeField = missingFields.some((field) => field.kind === "file");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(96vw,36rem)] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">A few more details needed</DialogTitle>
          <DialogDescription>
            The AI agent detected {missingFields.length} missing field{missingFields.length === 1 ? "" : "s"} on this application. Fill them in and we will save them to your profile and continue automatically.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="flex flex-col items-center gap-2 py-6 text-center">
            <CheckCircle2 className="size-10 text-emerald-500" />
            <p className="text-sm font-medium">Answers saved and application resumed!</p>
            <p className="text-xs text-muted-foreground">The AI agent will now finish submitting your application.</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleSubmit}>
            {hasResumeField && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-400">
                <FileWarning className="mt-0.5 size-4 shrink-0" />
                A resume upload field was detected. Upload a resume in the Resume section so the agent can attach it.
              </p>
            )}

            <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
              {missingFields.map((field) => (
                <Field key={field.key}>
                  <Label>
                    {field.label}
                    {field.required && <span className="text-destructive"> *</span>}
                  </Label>

                  {field.kind === "file" ? (
                    <p className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                      Resume file input — handle this from the Resume section.
                    </p>
                  ) : isSelectField(field.kind) && field.options.length > 0 ? (
                    <NativeSelect
                      className="w-full"
                      value={answers[field.key] ?? ""}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                    >
                      <NativeSelectOption value="">Select an option…</NativeSelectOption>
                      {field.options.map((option) => (
                        <NativeSelectOption key={option} value={option}>
                          {option}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  ) : field.kind === "textarea" ? (
                    <Textarea
                      value={answers[field.key] ?? ""}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                      className="min-h-24"
                    />
                  ) : (
                    <Input
                      type={field.kind === "email" ? "email" : field.kind === "number" ? "number" : "text"}
                      value={answers[field.key] ?? ""}
                      onChange={(event) =>
                        setAnswers((current) => ({ ...current, [field.key]: event.target.value }))
                      }
                    />
                  )}
                </Field>
              ))}
            </div>

            {error && <FieldError>{error}</FieldError>}

            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
                {submitting ? "Saving answers…" : "Save & resume application"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
