import { generateText } from "@/lib/ai";
import type { DashboardJob } from "@/lib/jobs";
import {
  formatEducationEntries,
  formatExperienceEntries,
  formatProjectEntries,
  formatStringList,
  type DashboardProfile,
} from "@/lib/resume";

const COVER_LETTER_PROMPT = [
  "You are a job application coach helping a candidate write a short, tailored cover letter.",
  "Write exactly 3-4 short paragraphs: a strong opening, a paragraph about the candidate's most relevant experience, a paragraph about relevant skills, and a concise closing that invites the next step.",
  "Ground every claim in the candidate's actual profile data. Never invent employers, titles, or achievements.",
  "Tailor the letter to the specific role and company in the job posting.",
  "Do not use placeholders like [Company] or [Your Name].",
  "End with a sign-off that includes the candidate's full name.",
  "Keep the entire letter under 250 words. Output only the letter text.",
  "The candidate profile is below.",
  "---PROFILE---",
  "The job posting is below.",
  "---JOB---",
].join(" ");

function buildProfileText(profile: DashboardProfile | null) {
  return [
    `Name: ${profile?.full_name ?? "Unknown candidate"}`,
    `Headline: ${profile?.headline ?? ""}`,
    `Location: ${profile?.location ?? ""}`,
    `Summary: ${profile?.summary ?? ""}`,
    `Skills: ${formatStringList(profile?.skills)}`,
    `Experience:\n${formatExperienceEntries(profile?.experience)}`,
    `Education:\n${formatEducationEntries(profile?.education)}`,
    `Projects:\n${formatProjectEntries(profile?.projects)}`,
    `Links: ${formatStringList(profile?.links)}`,
  ].join("\n");
}

export async function generateCoverLetter(params: {
  profile: DashboardProfile | null;
  job: Pick<DashboardJob, "title" | "company" | "description">;
}): Promise<string> {
  const profileText = buildProfileText(params.profile);
  const jobText = [
    `Role: ${params.job.title}`,
    `Company: ${params.job.company ?? ""}`,
    `Description: ${params.job.description ?? ""}`,
  ].join("\n");

  const raw = await generateText(
    `${COVER_LETTER_PROMPT}\n\n${profileText}\n\n${jobText}`,
    { temperature: 0.7 }
  );

  return raw.trim();
}
