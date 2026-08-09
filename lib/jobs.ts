import type { DashboardProfile } from "@/lib/resume";

export type JobPlatform = "greenhouse" | "lever" | "workable" | "wellfound";

export type DashboardJob = {
  id: string;
  platform: string;
  title: string;
  company: string | null;
  company_logo: string | null;
  location: string | null;
  salary: string | null;
  job_type: string | null;
  experience_level: string | null;
  description: string | null;
  tags: unknown;
  match_score: number;
  job_url: string;
  source_url: string | null;
  applied_status: string;
  saved_status: boolean;
  ats_supported: boolean;
  fetched_at: string;
};

export type JobPlatformMeta = {
  id: JobPlatform;
  label: string;
  domain: string;
  siteQuery: string;
  accent: string;
};

export const JOB_PLATFORMS: JobPlatformMeta[] = [
  {
    id: "greenhouse",
    label: "Greenhouse",
    domain: "greenhouse.io",
    siteQuery: "site:boards.greenhouse.io OR site:job-boards.greenhouse.io OR site:careers.greenhouse.io",
    accent: "#0a7a3d",
  },
  {
    id: "lever",
    label: "Lever",
    domain: "lever.co",
    siteQuery: "site:jobs.lever.co OR site:careers.lever.co",
    accent: "#3d5afe",
  },
  {
    id: "workable",
    label: "Workable",
    domain: "workable.com",
    siteQuery: "site:apply.workable.com OR site:jobs.workable.com",
    accent: "#00a1e0",
  },
  {
    id: "wellfound",
    label: "Wellfound",
    domain: "wellfound.com",
    siteQuery: "site:wellfound.com/jobs",
    accent: "#f0575a",
  },
];

export const PLATFORM_BY_ID = new Map<string, JobPlatformMeta>(
  JOB_PLATFORMS.map((platform) => [platform.id, platform])
);

export function detectPlatform(url: string): string {
  const value = url.toLowerCase();

  if (value.includes("greenhouse.io")) return "greenhouse";
  if (value.includes("lever.co")) return "lever";
  if (value.includes("workable.com")) return "workable";
  if (value.includes("wellfound.com")) return "wellfound";

  return "other";
}

export type JobSearchProfile = {
  role: string;
  skills: string[];
  location: string;
  jobType: string;
  techStack: string[];
};

export function buildSearchProfile(profile: DashboardProfile | null): JobSearchProfile {
  const headline = profile?.headline?.trim() ?? "";
  const preferredRole = profile?.preferred_role?.trim() ?? "";
  const role = preferredRole || headline || "Software Engineer";
  const skills = Array.isArray(profile?.skills) ? (profile?.skills as string[]) : [];
  const techStack = Array.isArray(profile?.tech_stack) ? (profile?.tech_stack as string[]) : [];
  const location = profile?.preferred_location?.trim() || profile?.location?.trim() || "";
  const jobType = profile?.preferred_job_type?.trim() ?? "";

  return { role, skills, location, jobType, techStack };
}

export function cleanSearchToken(value: string) {
  return value
    .replace(/[|(){}\[\]#"^~\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildPlatformSearchQuery(
  profile: JobSearchProfile,
  platform: JobPlatformMeta
) {
  const parts: string[] = [platform.siteQuery];

  const role = cleanSearchToken(profile.role);
  if (role) {
    parts.push(`"${role}"`);
  }

  const skillTerms = [...profile.skills, ...profile.techStack]
    .map((item) => cleanSearchToken(item))
    .filter(Boolean)
    .slice(0, 3);
  if (skillTerms.length) {
    parts.push(...skillTerms);
  }

  if (profile.location) {
    parts.push(cleanSearchToken(profile.location));
  }

  if (profile.jobType) {
    const jobType = cleanSearchToken(profile.jobType).toLowerCase();
    if (jobType.includes("remote")) {
      parts.push("remote");
    } else if (jobType.includes("full")) {
      parts.push("full-time");
    } else if (jobType.includes("part")) {
      parts.push("part-time");
    } else if (jobType.includes("contract")) {
      parts.push("contract");
    } else if (jobType.includes("intern")) {
      parts.push("internship");
    } else {
      parts.push(jobType);
    }
  }

  parts.push("jobs");

  return parts.filter(Boolean).join(" ");
}

export type NormalizedJob = {
  platform: string;
  title: string;
  company: string | null;
  company_logo: string | null;
  location: string | null;
  salary: string | null;
  job_type: string | null;
  experience_level: string | null;
  description: string | null;
  tags: string[];
  match_score: number;
  job_url: string;
  source_url: string | null;
};

export function extractSalary(text: string): string | null {
  const match = text?.match(
    /(\$[\d,.kK]+\s*(?:-\s*\$[\d,.kK]+)?(?:\s*\/\s*(?:yr|year|hr|hour))?(?:\s*(?:per\s+)?(?:year|yr|hour|hr|month|mo|annum|annually))?)/
  );
  return match?.[1]?.trim() ?? null;
}

function extractLocation(text: string): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();

  if (lower.includes("remote")) return "Remote";

  const patterns = [
    /\b(?:in|based\s+in|location:?)\s+([A-Z][a-zA-Z.\s]+(?:,\s*[A-Z]{2})?)/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      return match[1].trim();
    }
  }
  return null;
}

function extractJobType(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes("full-time") || lower.includes("full time")) return "Full-time";
  if (lower.includes("part-time") || lower.includes("part time")) return "Part-time";
  if (lower.includes("contract")) return "Contract";
  if (lower.includes("intern")) return "Internship";
  return null;
}

function extractExperienceLevel(text: string): string | null {
  const lower = text.toLowerCase();
  if (lower.includes("senior") || lower.includes("sr.")) return "Senior";
  if (lower.includes("junior") || lower.includes("entry level") || lower.includes("entry-level")) return "Junior";
  if (lower.includes("mid-level") || lower.includes("mid level")) return "Mid-level";
  if (lower.includes("lead") || lower.includes("staff") || lower.includes("principal")) return "Lead / Staff";
  return null;
}

function extractTags(title: string, description: string): string[] {
  const tags = new Set<string>();
  const source = `${title} ${description}`.toLowerCase();
  const keywords = [
    "react",
    "typescript",
    "javascript",
    "node",
    "next.js",
    "nextjs",
    "python",
    "java",
    "go",
    "rust",
    "sql",
    "postgresql",
    "aws",
    "gcp",
    "azure",
    "docker",
    "kubernetes",
    "machine learning",
    "data",
    "frontend",
    "backend",
    "full-stack",
    "fullstack",
    "remote",
    "design",
    "product",
  ];

  for (const keyword of keywords) {
    if (source.includes(keyword)) {
      tags.add(keyword === "fullstack" ? "full-stack" : keyword);
    }
  }

  return Array.from(tags).slice(0, 6);
}

export { extractTags };

export { extractLocation, extractJobType, extractExperienceLevel };

export function computeMatchScore(
  profile: JobSearchProfile,
  job: Pick<NormalizedJob, "title" | "description" | "location" | "tags" | "company">
): number {
  let score = 30;
  const source = `${job.title} ${job.description ?? ""} ${job.location ?? ""} ${job.company ?? ""}`.toLowerCase();

  const role = profile.role.toLowerCase();
  const roleTerms = role.split(/\s+/).filter((term) => term.length > 2);
  if (roleTerms.some((term) => source.includes(term))) {
    score += 20;
  }

  const allKeywords = [...profile.skills, ...profile.techStack];
  const matchedKeywords = allKeywords.filter((keyword) => source.includes(keyword.toLowerCase()));
  score += Math.min(30, matchedKeywords.length * 6);

  if (profile.location) {
    const locationTerms = profile.location.toLowerCase().split(/\s+/).filter(Boolean);
    if (locationTerms.some((term) => source.includes(term))) {
      score += 10;
    }
  }
  if (profile.jobType?.toLowerCase().includes("remote") && source.includes("remote")) {
    score += 5;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}
