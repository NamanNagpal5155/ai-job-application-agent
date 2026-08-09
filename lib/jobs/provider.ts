import {
  type JobSearchProfile,
  type NormalizedJob,
  computeMatchScore,
  detectPlatform,
  extractExperienceLevel,
  extractJobType,
  extractSalary,
  extractTags,
} from "@/lib/jobs";

export type JobSourceId = "remotive" | "jobicy" | "findwork";

export type JobSourceMeta = {
  id: JobSourceId;
  label: string;
  accent: string;
  requiresToken: boolean;
};

export const JOB_SOURCES: JobSourceMeta[] = [
  {
    id: "remotive",
    label: "Remotive",
    accent: "#e05a33",
    requiresToken: false,
  },
  {
    id: "jobicy",
    label: "Jobicy",
    accent: "#3d5afe",
    requiresToken: false,
  },
  {
    id: "findwork",
    label: "Findwork",
    accent: "#0a7a3d",
    requiresToken: true,
  },
];

export const SOURCE_BY_ID = new Map<JobSourceId, JobSourceMeta>(
  JOB_SOURCES.map((source) => [source.id, source])
);

export const SOURCE_DESCRIPTION: Record<JobSourceId, string> = {
  remotive: "Hand-curated remote jobs",
  jobicy: "Fresh remote roles aggregated daily",
  findwork: "Developer jobs indexed by Findwork",
};

export type SourceFetchError = {
  code: string;
  message: string;
};

export function isJobSourceId(value: string): value is JobSourceId {
  return SOURCE_BY_ID.has(value as JobSourceId);
}

export function findworkConfigured() {
  return Boolean(process.env.FINDWORK_API_TOKEN);
}

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toTags(value: unknown, extra: string[] = []): string[] {
  const tags = new Set<string>();
  if (Array.isArray(value)) {
    value.forEach((item) => {
      const text = cleanText(item);
      if (text) tags.add(text);
    });
  }
  extra.forEach((item) => {
    const text = cleanText(item);
    if (text) tags.add(text);
  });
  return Array.from(tags).slice(0, 8);
}

function normalizeJob(input: {
  sourceId: JobSourceId;
  url: string;
  title: string;
  company: string | null;
  company_logo: string | null;
  location: string | null;
  salary: string | null;
  job_type: string | null;
  experience_level: string | null;
  description: string | null;
  tags: string[];
  profile: JobSearchProfile;
}): NormalizedJob | null {
  const url = input.url.trim();
  const title = input.title.trim();

  if (!url || !title) return null;

  const platform = detectPlatform(url) !== "other" ? detectPlatform(url) : input.sourceId;

  const normalized: NormalizedJob = {
    platform,
    title,
    company: input.company,
    company_logo: input.company_logo,
    location: input.location,
    salary: input.salary,
    job_type: input.job_type,
    experience_level: input.experience_level,
    description: input.description,
    tags: input.tags,
    match_score: 0,
    job_url: url,
    source_url: null,
  };

  normalized.match_score = computeMatchScore(input.profile, normalized);
  return normalized;
}

function stripHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchRemotive(profile: JobSearchProfile, limit = 50): Promise<NormalizedJob[]> {
  const params = new URLSearchParams({
    search: profile.role || "software engineer",
    limit: String(limit),
  });

  const response = await fetch(`https://remotive.com/api/remote-jobs?${params.toString()}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Remotive returned HTTP ${response.status}.`);
  }

  const body = (await response.json()) as { jobs?: unknown };

  if (!Array.isArray(body.jobs)) return [];

  const jobs: NormalizedJob[] = [];

  for (const raw of body.jobs) {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

    const description = stripHtml(cleanText(item.description));
    const title = cleanText(item.title);
    const company = cleanText(item.company_name);
    const location = cleanText(item.candidate_required_location) || "Remote";

    const normalized = normalizeJob({
      sourceId: "remotive",
      url: cleanText(item.url),
      title,
      company: company || null,
      company_logo: cleanText(item.company_logo) || null,
      location: location || null,
      salary: extractSalary(description),
      job_type: extractJobType(`${cleanText(item.job_type)} ${description}`),
      experience_level: extractExperienceLevel(description),
      description: description || null,
      tags: toTags(item.tags, extractTags(title, description)),
      profile,
    });

    if (normalized) jobs.push(normalized);
  }

  return jobs;
}

async function fetchJobicy(profile: JobSearchProfile, count = 50): Promise<NormalizedJob[]> {
  const params = new URLSearchParams({ count: String(count) });
  const skills = [...profile.skills, ...profile.techStack].filter(Boolean);

  if (skills.length > 0) {
    params.set("tag", skills[0].toLowerCase().replace(/\s+/g, "-"));
  }

  const response = await fetch(`https://jobicy.com/api/v2/remote-jobs?${params.toString()}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Jobicy returned HTTP ${response.status}.`);
  }

  const body = (await response.json()) as { jobs?: unknown };

  if (!Array.isArray(body.jobs)) return [];

  const jobs: NormalizedJob[] = [];

  for (const raw of body.jobs) {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

    const description = stripHtml(
      cleanText(item.jobDescription) || cleanText(item.jobExcerpt)
    );
    const title = cleanText(item.jobTitle);
    const company = cleanText(item.companyName);
    const jobType = Array.isArray(item.jobType) ? cleanText(item.jobType[0]) : cleanText(item.jobType);
    const level = Array.isArray(item.jobLevel) ? cleanText(item.jobLevel[0]) : cleanText(item.jobLevel);

    const normalized = normalizeJob({
      sourceId: "jobicy",
      url: cleanText(item.url),
      title,
      company: company || null,
      company_logo: cleanText(item.companyLogo) || null,
      location: cleanText(item.jobGeo) || "Remote",
      salary: extractSalary(description),
      job_type: extractJobType(jobType) || extractJobType(description),
      experience_level: level || extractExperienceLevel(description),
      description: description || null,
      tags: toTags(item.jobIndustry, extractTags(title, description)),
      profile,
    });

    if (normalized) jobs.push(normalized);
  }

  return jobs;
}

async function fetchFindwork(profile: JobSearchProfile, limit = 50): Promise<NormalizedJob[]> {
  const token = process.env.FINDWORK_API_TOKEN;

  if (!token) {
    throw new Error(
      "FINDWORK_API_TOKEN is not configured. Add a free token to .env.local to enable Findwork as a job source."
    );
  }

  const params = new URLSearchParams({
    search: profile.role || "software engineer",
    sort_by: "relevance",
    limit: String(limit),
  });

  const response = await fetch(`https://findwork.dev/api/jobs/?${params.toString()}`, {
    headers: {
      Accept: "application/json",
      Authorization: `Token ${token}`,
    },
    cache: "no-store",
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("The Findwork API token is invalid or not authorized.");
  }

  if (!response.ok) {
    throw new Error(`Findwork returned HTTP ${response.status}.`);
  }

  const body = (await response.json()) as { results?: unknown };

  if (!Array.isArray(body.results)) return [];

  const jobs: NormalizedJob[] = [];

  for (const raw of body.results) {
    const item = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

    const description = stripHtml(cleanText(item.text));
    const title = cleanText(item.role);
    const employmentType = cleanText(item.employment_type);
    const remoteFlag = item.remote === true ? "Remote" : null;

    const normalized = normalizeJob({
      sourceId: "findwork",
      url: cleanText(item.url),
      title,
      company: cleanText(item.company_name) || null,
      company_logo: null,
      location: remoteFlag || cleanText(item.location) || null,
      salary: extractSalary(description),
      job_type: extractJobType(`${employmentType} ${description}`),
      experience_level: extractExperienceLevel(description),
      description: description || null,
      tags: toTags(item.keywords, extractTags(title, description)),
      profile,
    });

    if (normalized) jobs.push(normalized);
  }

  return jobs;
}

const FETCHERS: Record<JobSourceId, (profile: JobSearchProfile) => Promise<NormalizedJob[]>> = {
  remotive: fetchRemotive,
  jobicy: fetchJobicy,
  findwork: fetchFindwork,
};

export async function fetchJobsFromSources(
  profile: JobSearchProfile,
  sourceIds: JobSourceId[]
): Promise<{
  results: Partial<Record<JobSourceId, NormalizedJob[]>>;
  errors: Partial<Record<JobSourceId, SourceFetchError>>;
}> {
  const results: Partial<Record<JobSourceId, NormalizedJob[]>> = {};
  const errors: Partial<Record<JobSourceId, SourceFetchError>> = {};

  await Promise.all(
    sourceIds.map(async (sourceId) => {
      try {
        const jobs = await FETCHERS[sourceId](profile);
        results[sourceId] = jobs;
      } catch (error) {
        errors[sourceId] = {
          code: `${sourceId.toUpperCase()}_FETCH_FAILED`,
          message: error instanceof Error ? error.message : `Could not fetch jobs from ${sourceId}.`,
        };
      }
    })
  );

  return { results, errors };
}
