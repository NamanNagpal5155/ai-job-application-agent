import type { DashboardProfile } from "@/lib/resume";

export type ApplicationFieldKind =
  | "text"
  | "email"
  | "phone"
  | "textarea"
  | "select"
  | "radio"
  | "checkbox"
  | "file"
  | "date"
  | "number"
  | "url"
  | "unknown";

export type DetectedField = {
  key: string;
  label: string;
  kind: ApplicationFieldKind;
  required: boolean;
  options: string[];
};

export type MissingField = {
  key: string;
  label: string;
  kind: ApplicationFieldKind;
  required: boolean;
  options: string[];
};

export function normalizeLabel(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchesCoverLetterField(label: string) {
  return /cover letter|coverletter|letter of interest|statement of interest|why (do you want|should we|are you interested|join|work)|tell us why/i.test(
    label
  );
}

const DEFAULT_ANSWERS: Record<string, string> = {
  sponsorship: "No",
  "require sponsorship": "No",
  "how did you hear": "LinkedIn",
  "how did you hear about us": "LinkedIn",
  "what is your desired salary": "",
  "desired salary": "",
  gender: "Decline to self identify",
  race: "Decline to self identify",
  ethnicity: "Decline to self identify",
  veteran: "I am not a protected veteran",
  "veteran status": "I am not a protected veteran",
  disability: "No",
  "equal opportunity": "No",
  "right to work": "Yes",
  "authorized to work": "Yes",
  "work in the united states": "Yes",
};

export function profileValueForField(field: Pick<DetectedField, "label" | "kind">, profile: DashboardProfile | null): string | null {
  const label = normalizeLabel(field.label);

  const textFields: Array<[RegExp, () => string | undefined]> = [
    [/full name|legal name|first.*last.*name|your name|name/i, () => profile?.full_name ?? undefined],
    [/first name/i, () => profile?.full_name?.split(/\s+/)[0] ?? undefined],
    [/last name/i, () => profile?.full_name?.split(/\s+/).slice(1).join(" ") || undefined],
    [/^email/i, () => profile?.email ?? undefined],
    [/phone|mobile|cell/i, () => profile?.phone ?? undefined],
    [/location|city|address/i, () => profile?.location ?? undefined],
    [/headline|title|role|position/i, () => profile?.headline ?? undefined],
    [/website|portfolio|personal site/i, () => profile?.website ?? undefined],
    [/linkedin/i, () => (Array.isArray(profile?.links) ? (profile?.links as string[]).find((link) => link.includes("linkedin")) : undefined)],
    [/github/i, () => (Array.isArray(profile?.links) ? (profile?.links as string[]).find((link) => link.includes("github")) : undefined)],
    [/summary|about|cover letter|bio/i, () => profile?.summary ?? undefined],
  ];

  for (const [pattern, resolver] of textFields) {
    if (pattern.test(label)) {
      const value = resolver();
      if (value) return value;
      break;
    }
  }

  if (field.kind === "file") {
    return "__RESUME_FILE__";
  }

  for (const [pattern, answer] of Object.entries(DEFAULT_ANSWERS)) {
    if (label.includes(pattern)) {
      return answer || null;
    }
  }

  if (field.kind === "select" || field.kind === "radio") {
    return pickBestOption(label, field as DetectedField, profile);
  }

  return null;
}

function pickBestOption(
  label: string,
  field: Pick<DetectedField, "options">,
  profile: DashboardProfile | null
): string | null {
  const options = field.options ?? [];
  if (!options.length) return null;

  const lowerLabel = label;

  const preferredMap: Array<[RegExp, string[]]> = [
    [/salary/i, ["/hr", "/year", "annual", "hourly"]],
    [/sponsorship|authoriz|work.*united|right to work/i, ["no", "yes"]],
    [/veteran/i, ["not a protected", "no"]],
    [/gender|race|ethnicity/i, ["decline", "rather not", "not"]],
    [/disability/i, ["no", "decline"]],
    [/how did you hear/i, ["linkedin", "other", "job board"]],
    [/desired.*salary/i, ["$", "negotiable"]],
  ];

  for (const [pattern, keywords] of preferredMap) {
    if (pattern.test(lowerLabel)) {
      for (const keyword of keywords) {
        const match = options.find((option) => option.toLowerCase().includes(keyword));
        if (match) return match;
      }
    }
  }

  const englishProfile = profile?.full_name ?? profile?.email ?? null;
  if (englishProfile && options.some((option) => option.toLowerCase().includes("decline"))) {
    return options.find((option) => option.toLowerCase().includes("decline")) ?? null;
  }

  return options[0] ?? null;
}

export function detectMissingFields(
  fields: DetectedField[],
  profile: DashboardProfile | null
): MissingField[] {
  const missing: MissingField[] = [];

  for (const field of fields) {
    if (field.kind === "file") {
      const hasResume = Boolean(
        profile?.resume_file_path ||
        profile?.resume_uploaded_at
      );
      if (!hasResume) {
        missing.push(toMissingField(field));
      }
      continue;
    }

    const value = profileValueForField(field, profile);

    if (!value) {
      missing.push(toMissingField(field));
    }
  }

  return missing;
}

function toMissingField(field: DetectedField): MissingField {
  return {
    key: field.key,
    label: field.label,
    kind: field.kind,
    required: field.required,
    options: field.options,
  };
}

export function isYesNoQuestion(label: string) {
  return /(sponsorship|authoriz|right to work|willing to relocate|clearance)/i.test(label);
}

export function mapAnswerToProfileColumn(
  field: Pick<DetectedField, "label">,
  value: string
): keyof DashboardProfile | null {
  const label = normalizeLabel(field.label);

  if (/full name|legal name|first.*last.*name|your name/i.test(label)) return "full_name";
  if (/^email/i.test(label) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "email";
  if (/phone|mobile|cell/i.test(label)) return "phone";
  if (/location|city|address/i.test(label)) return "location";
  if (/website|portfolio/i.test(label)) return "website";
  if (/headline|title|role|position/i.test(label)) return "headline";
  if (/summary|about|cover letter|bio/i.test(label)) return "summary";
  if (/linkedin|github/i.test(label)) return "links";

  return null;
}
