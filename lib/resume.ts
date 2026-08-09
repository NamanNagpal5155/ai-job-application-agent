export type ResumeExperience = {
  companyName: string;
  jobTitle: string;
  duration: string;
  responsibilities: string[];
};

export type ResumeEducation = {
  institution: string;
  degree: string;
  duration: string;
  details: string;
};

export type ResumeProject = {
  name: string;
  description: string;
  technologies: string[];
  links: string[];
};

export type ParsedResume = {
  profile: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    headline: string;
    website: string;
  };
  summary: string;
  skills: string[];
  experience: ResumeExperience[];
  education: ResumeEducation[];
  projects: ResumeProject[];
  certifications: string[];
  links: string[];
  otherDetails: string[];
};

export type DashboardProfile = {
  id: string;
  email: string | null;
  full_name: string | null;
  headline: string | null;
  phone: string | null;
  location: string | null;
  website: string | null;
  summary: string | null;
  skills: unknown;
  experience: unknown;
  education: unknown;
  projects: unknown;
  certifications: unknown;
  links: unknown;
  preferred_location: string | null;
  preferred_role: string | null;
  preferred_job_type: string | null;
  tech_stack: unknown;
  resume_uploaded_at: string | null;
  resume_file_name: string | null;
  resume_file_path: string | null;
  updated_at: string | null;
};

export type DashboardResume = {
  id: string;
  user_id: string;
  file_name: string;
  original_file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size: number | null;
  parsed_data: unknown;
  uploaded_at: string;
  downloadUrl?: string | null;
};

function cleanText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function toStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    if (typeof value === "string" && value.trim()) {
      return value
        .split(/\n|,/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    return [];
  }

  return value
    .map((item) => cleanText(item))
    .filter(Boolean);
}

function normalizeLinks(value: unknown) {
  return toStringArray(value).map((item) => item.replace(/^[-•\s]+/, ""));
}

function splitBlocks(value: string) {
  return value
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function splitListLine(value: string) {
  return value
    .split(/[|•;,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function formatStringList(value: unknown) {
  return toStringArray(value).join("\n");
}

export function parseStringList(value: string) {
  return splitListLine(value);
}

export function formatExperienceEntries(value: unknown) {
  const entries = Array.isArray(value) ? (value as ResumeExperience[]) : [];

  return entries
    .map((entry) => {
      const responsibilities = entry.responsibilities.join(" | ");

      return [entry.companyName, entry.jobTitle, entry.duration, responsibilities]
        .map((item) => item?.trim?.() ?? "")
        .join("\n");
    })
    .join("\n\n");
}

export function parseExperienceEntries(value: string) {
  return splitBlocks(value)
    .map((block) => {
      const [companyName = "", jobTitle = "", duration = "", responsibilities = ""] = block
        .split(/\n+/)
        .map((item) => item.trim())
        .filter(Boolean);

      if (!companyName && !jobTitle && !duration && !responsibilities) {
        return null;
      }

      return {
        companyName,
        jobTitle,
        duration,
        responsibilities: splitListLine(responsibilities),
      } satisfies ResumeExperience;
    })
    .filter((entry): entry is ResumeExperience => Boolean(entry));
}

export function formatEducationEntries(value: unknown) {
  const entries = Array.isArray(value) ? (value as ResumeEducation[]) : [];

  return entries
    .map((entry) => [entry.institution, entry.degree, entry.duration, entry.details]
      .map((item) => item?.trim?.() ?? "")
      .join("\n"))
    .join("\n\n");
}

export function parseEducationEntries(value: string) {
  return splitBlocks(value)
    .map((block) => {
      const [institution = "", degree = "", duration = "", details = ""] = block
        .split(/\n+/)
        .map((item) => item.trim())
        .filter(Boolean);

      if (!institution && !degree && !duration && !details) {
        return null;
      }

      return {
        institution,
        degree,
        duration,
        details,
      } satisfies ResumeEducation;
    })
    .filter((entry): entry is ResumeEducation => Boolean(entry));
}

export function formatProjectEntries(value: unknown) {
  const entries = Array.isArray(value) ? (value as ResumeProject[]) : [];

  return entries
    .map((entry) => [entry.name, entry.description, entry.technologies.join(", "), entry.links.join(", ")]
      .map((item) => item?.trim?.() ?? "")
      .join("\n"))
    .join("\n\n");
}

export function parseProjectEntries(value: string) {
  return splitBlocks(value)
    .map((block) => {
      const [name = "", description = "", technologies = "", links = ""] = block
        .split(/\n+/)
        .map((item) => item.trim())
        .filter(Boolean);

      if (!name && !description && !technologies && !links) {
        return null;
      }

      return {
        name,
        description,
        technologies: splitListLine(technologies),
        links: normalizeLinks(links),
      } satisfies ResumeProject;
    })
    .filter((entry): entry is ResumeProject => Boolean(entry));
}

export function parsePlainListEntries(value: string) {
  return splitBlocks(value)
    .flatMap((block) => splitListLine(block))
    .filter(Boolean);
}

export function profileToFormValues(profile: DashboardProfile | null) {
  return {
    fullName: cleanText(profile?.full_name),
    email: cleanText(profile?.email),
    headline: cleanText(profile?.headline),
    phone: cleanText(profile?.phone),
    location: cleanText(profile?.location),
    website: cleanText(profile?.website),
    summary: cleanText(profile?.summary),
    skills: formatStringList(profile?.skills),
    experience: formatExperienceEntries(profile?.experience),
    education: formatEducationEntries(profile?.education),
    projects: formatProjectEntries(profile?.projects),
    certifications: formatStringList(profile?.certifications),
    links: formatStringList(profile?.links),
    preferredLocation: cleanText(profile?.preferred_location),
    preferredRole: cleanText(profile?.preferred_role),
    preferredJobType: cleanText(profile?.preferred_job_type),
    techStack: formatStringList(profile?.tech_stack),
  };
}

export function normalizeGeminiResume(raw: unknown): ParsedResume {
  const payload = typeof raw === "string" ? safeJsonParse(raw) : raw;
  const root = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const profile = (root.profile && typeof root.profile === "object" ? root.profile : {}) as Record<string, unknown>;

  return {
    profile: {
      fullName: cleanText(profile.fullName ?? profile.full_name),
      email: cleanText(profile.email),
      phone: cleanText(profile.phone),
      location: cleanText(profile.location),
      headline: cleanText(profile.headline),
      website: cleanText(profile.website),
    },
    summary: cleanText(root.summary),
    skills: toStringArray(root.skills),
    experience: Array.isArray(root.experience)
      ? root.experience.map((entry) => {
          const data = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {};

          return {
            companyName: cleanText(data.companyName ?? data.company_name),
            jobTitle: cleanText(data.jobTitle ?? data.job_title),
            duration: cleanText(data.duration),
            responsibilities: toStringArray(data.responsibilities),
          } satisfies ResumeExperience;
        })
      : [],
    education: Array.isArray(root.education)
      ? root.education.map((entry) => {
          const data = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {};

          return {
            institution: cleanText(data.institution),
            degree: cleanText(data.degree),
            duration: cleanText(data.duration),
            details: cleanText(data.details),
          } satisfies ResumeEducation;
        })
      : [],
    projects: Array.isArray(root.projects)
      ? root.projects.map((entry) => {
          const data = entry && typeof entry === "object" ? (entry as Record<string, unknown>) : {};

          return {
            name: cleanText(data.name),
            description: cleanText(data.description),
            technologies: toStringArray(data.technologies),
            links: normalizeLinks(data.links),
          } satisfies ResumeProject;
        })
      : [],
    certifications: toStringArray(root.certifications),
    links: normalizeLinks(root.links),
    otherDetails: toStringArray(root.otherDetails ?? root.other_details),
  };
}

export function safeJsonParse(value: string) {
  try {
    return JSON.parse(stripCodeFence(value));
  } catch {
    return JSON.parse(extractJsonBlock(value));
  }
}

export function extractJsonBlock(value: string) {
  const firstBrace = value.indexOf("{");
  const lastBrace = value.lastIndexOf("}");

  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return value.slice(firstBrace, lastBrace + 1);
  }

  return value;
}

export function stripCodeFence(value: string) {
  return value
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
}
