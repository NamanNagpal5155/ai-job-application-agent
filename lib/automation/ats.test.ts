import { describe, expect, it } from "vitest";
import { getAtsForUrl, isSupportedAtsUrl } from "@/lib/automation/ats";

describe("getAtsForUrl", () => {
  it.each([
    ["https://jobs.lever.co/acme/1a2b3c", "Lever"],
    ["https://boards.greenhouse.io/acme/jobs/123", "Greenhouse"],
    ["https://boards.eu.greenhouse.io/acme/jobs/123", "Greenhouse"],
    ["https://job-boards.greenhouse.io/acme/jobs/123", "Greenhouse"],
    ["https://jobs.ashbyhq.com/acme/abc123", "Ashby"],
    ["https://acme.wd3.myworkdayjobs.com/Acme", "Workday"],
    ["https://wd1.myworkdayjobs.com/Acme/jobs/123", "Workday"],
    ["https://ats.workday.com/acme", "Workday"],
    ["https://acme.bamboohr.com/careers/123", "BambooHR"],
    ["https://acme.bamboohr.com/jobs/123", "BambooHR"],
    ["https://apply.workable.com/acme/j/ABC123", "Workable"],
    ["https://jobs.smartrecruiters.com/Acme/743999", "SmartRecruiters"],
    ["https://acme.recruitee.com/o/engineer", "Recruitee"],
    ["https://acme.teamtailor.com/jobs/123", "Teamtailor"],
  ])("recognizes %s as %s", (url, label) => {
    expect(getAtsForUrl(url)?.label).toBe(label);
  });

  it.each([
    "https://remotive.com/remote-jobs/software-development/some-role-123",
    "https://jobicy.com/jobs/1234",
    "https://findwork.dev/jobs/123",
    "https://wellfound.com/jobs/123",
    "https://www.google.com/about/careers/applications/",
    "https://acme.com/careers/123",
    "https://www.recruitee.com",
    "https://acme.teamtailor.com/",
  ])("rejects non-ATS URL %s", (url) => {
    expect(isSupportedAtsUrl(url)).toBe(false);
  });

  it("treats invalid URLs as unsupported", () => {
    expect(isSupportedAtsUrl("not a url")).toBe(false);
    expect(isSupportedAtsUrl("")).toBe(false);
  });
});
