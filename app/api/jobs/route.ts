import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  buildSearchProfile,
  cleanSearchToken,
} from "@/lib/jobs";
import { isSupportedAtsUrl } from "@/lib/automation/ats";
import {
  fetchJobsFromSources,
  findworkConfigured,
  isJobSourceId,
  JOB_SOURCES,
  SOURCE_BY_ID,
  type JobSourceId,
} from "@/lib/jobs/provider";
import type { DashboardProfile } from "@/lib/resume";

const JOBS_CACHE_MS = 6 * 60 * 60 * 1000;

type JobRow = {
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
  fetched_at: string;
};

type SerializedJob = JobRow & { ats_supported: boolean };

function serializeJob(row: JobRow): SerializedJob {
  return { ...row, ats_supported: isSupportedAtsUrl(row.job_url) };
}

function enabledSources(): JobSourceId[] {
  return JOB_SOURCES.filter((source) => !source.requiresToken || findworkConfigured()).map(
    (source) => source.id
  );
}

function buildSourceSearchQuery(sourceId: JobSourceId, role: string, skills: string[]) {
  const parts: string[] = [];
  const cleanRole = cleanSearchToken(role);
  if (cleanRole) parts.push(cleanRole);

  const skillTerms = skills.map((item) => cleanSearchToken(item)).filter(Boolean).slice(0, 3);
  if (skillTerms.length) parts.push(...skillTerms);

  return parts.join(" ");
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const platformParam = url.searchParams.get("platform");
  const forceRefresh = url.searchParams.get("refresh") === "1";
  const savedOnly = url.searchParams.get("saved") === "1";

  const defaultSources = enabledSources();
  const sources: JobSourceId[] = platformParam
    ? platformParam
        .split(",")
        .filter((value): value is JobSourceId => isJobSourceId(value) && defaultSources.includes(value))
    : defaultSources;

  if (sources.length === 0) {
    return NextResponse.json({
      jobs: [],
      platforms: [],
      fetchedAt: new Date().toISOString(),
      fromCache: true,
      refreshedPlatforms: [],
      searchQuery: [],
      fetchError: null,
    });
  }

  const {
    data: profile,
    error: profileError,
  } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  const searchProfile = buildSearchProfile(profile as DashboardProfile | null);

  if (savedOnly) {
    const { data: savedJobs, error: savedError } = await supabase
      .from("jobs")
      .select("*")
      .eq("user_id", user.id)
      .eq("saved_status", true)
      .order("match_score", { ascending: false })
      .order("fetched_at", { ascending: false });

    if (savedError) {
      return NextResponse.json({ error: savedError.message }, { status: 400 });
    }

    return NextResponse.json({
      jobs: (savedJobs ?? []).map(serializeJob),
      platforms: [],
      fetchedAt: new Date().toISOString(),
      fromCache: true,
      refreshedPlatforms: [],
      searchQuery: [],
      fetchError: null,
    });
  }

  const jobsQuery = supabase
    .from("jobs")
    .select("*")
    .eq("user_id", user.id)
    .in("platform", sources);

  const { data: existingJobs, error: jobsError } = await jobsQuery;
  if (jobsError) {
    return NextResponse.json({ error: jobsError.message }, { status: 400 });
  }

  const rows = (existingJobs ?? []) as unknown as JobRow[];
  const now = Date.now();

  const sourcesToFetch = new Set<JobSourceId>();
  for (const source of sources) {
    const sourceRows = rows.filter((row) => row.platform === source);

    if (forceRefresh || sourceRows.length === 0) {
      sourcesToFetch.add(source);
      continue;
    }

    const newestFetch = Math.max(...sourceRows.map((row) => new Date(row.fetched_at).getTime()));
    if (now - newestFetch > JOBS_CACHE_MS) {
      sourcesToFetch.add(source);
    }
  }

  let fetchError: { code: string; message: string } | null = null;

  if (sourcesToFetch.size > 0) {
    const { results, errors } = await fetchJobsFromSources(searchProfile, Array.from(sourcesToFetch));

    const allJobs = Object.values(results).flat();
    const firstError = Object.values(errors)[0];

    if (firstError) {
      fetchError = { code: firstError.code, message: firstError.message };
    }

    if (allJobs.length > 0) {
      const upsertRows = allJobs.map((job) => ({
        user_id: user.id,
        platform: job.platform,
        title: job.title,
        company: job.company,
        company_logo: job.company_logo,
        location: job.location,
        salary: job.salary,
        job_type: job.job_type,
        experience_level: job.experience_level,
        description: job.description,
        tags: job.tags,
        match_score: job.match_score,
        job_url: job.job_url,
        source_url: job.source_url,
        fetched_at: new Date().toISOString(),
      }));

      const { error: upsertError } = await supabase
        .from("jobs")
        .upsert(upsertRows, { onConflict: "user_id,job_url" });

      if (upsertError) {
        return NextResponse.json({ error: upsertError.message }, { status: 400 });
      }
    }
  }

  const { data: finalJobs, error: finalError } = await supabase
    .from("jobs")
    .select("*")
    .eq("user_id", user.id)
    .in("platform", sources)
    .order("match_score", { ascending: false })
    .order("fetched_at", { ascending: false });

  if (finalError) {
    return NextResponse.json({ error: finalError.message }, { status: 400 });
  }

  const jobs = (finalJobs ?? []) as unknown as JobRow[];

  return NextResponse.json({
    jobs: jobs.map(serializeJob),
    platforms: sources.map((source) => ({
      id: source,
      label: SOURCE_BY_ID.get(source)?.label ?? source,
      count: jobs.filter((job) => job.platform === source).length,
      selected: true,
    })),
    fetchedAt: new Date().toISOString(),
    fromCache: sourcesToFetch.size === 0,
    refreshedPlatforms: Array.from(sourcesToFetch),
    searchQuery: sources.map((source) =>
      buildSourceSearchQuery(
        source,
        searchProfile.role,
        [...searchProfile.skills, ...searchProfile.techStack]
      )
    ),
    fetchError,
  });
}
