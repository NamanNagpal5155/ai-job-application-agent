"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DashboardProfile, profileToFormValues } from "@/lib/resume";

type ProfileSectionProps = {
  profile: DashboardProfile | null;
};

export function ProfileSection({ profile }: ProfileSectionProps) {
  const [values, setValues] = useState(() => profileToFormValues(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function updateValue(key: keyof typeof values, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    const response = await fetch("/api/profile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(values),
    });

    const payload = (await response.json().catch(() => ({}))) as { error?: string };

    if (!response.ok) {
      setError(payload.error ?? "We could not save your profile.");
      setSaving(false);
      return;
    }

    setSuccess("Profile saved successfully.");
    setSaving(false);
  }

  return (
    <form className="space-y-6" onSubmit={handleSave}>
      <Card className="border-border/70 bg-background/90 shadow-sm">
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
          <CardDescription>
            Update the information parsed from your resume or make manual edits anytime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            <Field>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" value={values.fullName} onChange={(event) => updateValue("fullName", event.target.value)} />
            </Field>
            <Field>
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={values.email} readOnly className="bg-muted/50" />
            </Field>
            <Field>
              <Label htmlFor="headline">Headline</Label>
              <Input id="headline" value={values.headline} onChange={(event) => updateValue("headline", event.target.value)} placeholder="Product designer, software engineer, recruiter, ..." />
            </Field>
            <Field>
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={values.phone} onChange={(event) => updateValue("phone", event.target.value)} />
            </Field>
            <Field>
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={values.location} onChange={(event) => updateValue("location", event.target.value)} />
            </Field>
            <Field>
              <Label htmlFor="website">Website / portfolio</Label>
              <Input id="website" value={values.website} onChange={(event) => updateValue("website", event.target.value)} />
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-background/90 shadow-sm">
        <CardHeader>
          <CardTitle>Summary and skills</CardTitle>
          <CardDescription>Use comma or line-separated entries for list fields.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <Label htmlFor="summary">Professional summary</Label>
            <Textarea id="summary" value={values.summary} onChange={(event) => updateValue("summary", event.target.value)} className="min-h-32" />
          </Field>
          <Field>
            <Label htmlFor="skills">Skills</Label>
            <Textarea id="skills" value={values.skills} onChange={(event) => updateValue("skills", event.target.value)} className="min-h-24" placeholder="React, Next.js, SQL, Product Strategy" />
          </Field>
          <Field>
            <Label htmlFor="certifications">Certifications</Label>
            <Textarea id="certifications" value={values.certifications} onChange={(event) => updateValue("certifications", event.target.value)} className="min-h-24" placeholder="AWS Certified Developer\nGoogle UX Design" />
          </Field>
          <Field>
            <Label htmlFor="links">Links</Label>
            <Textarea id="links" value={values.links} onChange={(event) => updateValue("links", event.target.value)} className="min-h-24" placeholder="https://linkedin.com/in/you\nhttps://github.com/you" />
          </Field>
        </CardContent>
      </Card>

      <Card className="border-border/70 bg-background/90 shadow-sm">
        <CardHeader>
          <CardTitle>Experience, education, and projects</CardTitle>
          <CardDescription>
            Enter one entry per block. For experience: company, title, duration, responsibilities. For education and projects, keep one field per line.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <Label htmlFor="experience">Work experience</Label>
            <Textarea id="experience" value={values.experience} onChange={(event) => updateValue("experience", event.target.value)} className="min-h-40" placeholder={"Company name\nJob title\nDuration\nResponsibility 1 | Responsibility 2\n\nNext company\nNext title\nDuration\nResponsibility 1 | Responsibility 2"} />
          </Field>
          <Field>
            <Label htmlFor="education">Education</Label>
            <Textarea id="education" value={values.education} onChange={(event) => updateValue("education", event.target.value)} className="min-h-32" placeholder={"Institution\nDegree\nDuration\nNotes\n\nInstitution\nDegree\nDuration\nNotes"} />
          </Field>
          <Field>
            <Label htmlFor="projects">Projects</Label>
            <Textarea id="projects" value={values.projects} onChange={(event) => updateValue("projects", event.target.value)} className="min-h-32" placeholder={"Project name\nDescription\nTechnologies\nLinks\n\nProject name\nDescription\nTechnologies\nLinks"} />
          </Field>
        </CardContent>
      </Card>

      {error && <FieldError>{error}</FieldError>}
      {success && <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">{success}</p>}

      <div className="flex justify-end">
        <Button type="submit" disabled={saving} className="px-6">
          {saving ? "Saving profile…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}
