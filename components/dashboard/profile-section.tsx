"use client";

import { useState } from "react";
import { User, FileText, Briefcase, Target, Save, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DashboardProfile, profileToFormValues } from "@/lib/resume";
import { ProfileCompletenessCard } from "@/components/dashboard/profile-completeness-card";

type ProfileSectionProps = {
  profile: DashboardProfile | null;
  onUploadResume: () => void;
};

const JOB_TYPES = ["", "Full-time", "Part-time", "Contract", "Internship", "Remote"];

export function ProfileSection({ profile, onUploadResume }: ProfileSectionProps) {
  const [values, setValues] = useState(() => profileToFormValues(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  function updateValue(key: keyof typeof values, nextValue: string) {
    setValues((current) => ({ ...current, [key]: nextValue }));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setWarning(null);
    setSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string; warning?: string };

      if (!response.ok) {
        setError(payload.error ?? "We could not save your profile.");
        return;
      }

      setSuccess("Profile saved successfully.");
      setWarning(payload.warning ?? null);
    } catch {
      setError("We could not reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
      <form className="min-w-0 space-y-6" onSubmit={handleSave}>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/30 px-4 py-3">
          <p className="text-xs text-muted-foreground">
            Fields are populated automatically from your resume. Upload a new resume anytime to re-parse and refresh this section.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onUploadResume}>
            <Upload className="size-3.5" />
            Upload resume to auto-fill
          </Button>
        </div>

        <Tabs defaultValue="basics">
          <TabsList className="flex w-full sm:w-fit">
            <TabsTrigger value="basics">
              <User />
              Basics
            </TabsTrigger>
            <TabsTrigger value="summary">
              <FileText />
              Summary & Skills
            </TabsTrigger>
            <TabsTrigger value="experience">
              <Briefcase />
              Experience
            </TabsTrigger>
            <TabsTrigger value="preferences">
              <Target />
              Job Preferences
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basics">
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
          </TabsContent>

          <TabsContent value="summary">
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
          </TabsContent>

          <TabsContent value="experience">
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
          </TabsContent>

          <TabsContent value="preferences">
            <Card className="border-border/70 bg-background/90 shadow-sm">
              <CardHeader>
                <CardTitle>Job search preferences</CardTitle>
                <CardDescription>
                  These preferences power your job discovery search across Greenhouse, Lever, Workable, and Wellfound.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <Label htmlFor="preferredRole">Target role</Label>
                    <Input id="preferredRole" value={values.preferredRole} onChange={(event) => updateValue("preferredRole", event.target.value)} placeholder="Senior Frontend Engineer" />
                  </Field>
                  <Field>
                    <Label htmlFor="preferredLocation">Preferred location</Label>
                    <Input id="preferredLocation" value={values.preferredLocation} onChange={(event) => updateValue("preferredLocation", event.target.value)} placeholder="Remote, New York, Berlin ..." />
                  </Field>
                  <Field>
                    <Label htmlFor="preferredJobType">Preferred job type</Label>
                    <NativeSelect
                      id="preferredJobType"
                      className="w-full"
                      value={values.preferredJobType}
                      onChange={(event) => updateValue("preferredJobType", event.target.value)}
                    >
                      {JOB_TYPES.map((jobType) => (
                        <NativeSelectOption key={jobType} value={jobType}>
                          {jobType || "Any"}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field className="sm:col-span-2">
                    <Label htmlFor="techStack">Tech stack</Label>
                    <Textarea id="techStack" value={values.techStack} onChange={(event) => updateValue("techStack", event.target.value)} className="min-h-24" placeholder="React, TypeScript, Node.js, SQL" />
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {error && <FieldError>{error}</FieldError>}
        {warning && (
          <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-400">
            {warning}
          </p>
        )}
        {success && <p className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">{success}</p>}

        <div className="flex justify-end">
          <Button type="submit" disabled={saving} className="px-6">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? "Saving profile…" : "Save profile"}
          </Button>
        </div>
      </form>

      <ProfileCompletenessCard
        profile={profile}
        className="h-fit lg:sticky lg:top-4"
      />
    </div>
  );
}
