import type { DashboardProfile } from "@/lib/resume";

export type CompletenessField = {
  key: string;
  label: string;
  present: boolean;
};

export type ProfileCompleteness = {
  percent: number;
  fields: CompletenessField[];
  presentCount: number;
  totalCount: number;
  missing: CompletenessField[];
};

function isNonEmptyArray(value: unknown) {
  return Array.isArray(value) && value.length > 0;
}

function isNonEmptyString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0;
}

export function computeProfileCompleteness(
  profile: DashboardProfile | null | undefined
): ProfileCompleteness {
  const fields: CompletenessField[] = [
    { key: "full_name", label: "Full name", present: isNonEmptyString(profile?.full_name) },
    { key: "headline", label: "Headline", present: isNonEmptyString(profile?.headline) },
    { key: "phone", label: "Phone", present: isNonEmptyString(profile?.phone) },
    { key: "location", label: "Location", present: isNonEmptyString(profile?.location) },
    { key: "website", label: "Website / portfolio", present: isNonEmptyString(profile?.website) },
    { key: "summary", label: "Professional summary", present: isNonEmptyString(profile?.summary) },
    { key: "skills", label: "Skills", present: isNonEmptyArray(profile?.skills) },
    { key: "experience", label: "Work experience", present: isNonEmptyArray(profile?.experience) },
    { key: "education", label: "Education", present: isNonEmptyArray(profile?.education) },
    { key: "projects", label: "Projects", present: isNonEmptyArray(profile?.projects) },
    { key: "certifications", label: "Certifications", present: isNonEmptyArray(profile?.certifications) },
    { key: "links", label: "Links", present: isNonEmptyArray(profile?.links) },
  ];

  const presentCount = fields.filter((field) => field.present).length;
  const totalCount = fields.length;
  const percent = Math.round((presentCount / totalCount) * 100);

  return {
    percent,
    fields,
    presentCount,
    totalCount,
    missing: fields.filter((field) => !field.present),
  };
}

export function completenessTone(percent: number) {
  if (percent < 40) {
    return { text: "text-red-500", ring: "text-red-500", stroke: "#ef4444", label: "Needs attention" };
  }

  if (percent < 75) {
    return { text: "text-amber-500", ring: "text-amber-500", stroke: "#f59e0b", label: "Getting there" };
  }

  return { text: "text-emerald-500", ring: "text-emerald-500", stroke: "#10b981", label: "Great shape" };
}
