import { describe, expect, it } from "vitest";
import {
  buildSearchProfile,
  cleanSearchToken,
  computeMatchScore,
  detectPlatform,
  extractExperienceLevel,
  extractJobType,
  extractLocation,
  extractSalary,
  extractTags,
  type JobSearchProfile,
  type NormalizedJob,
} from "@/lib/jobs";
import type { DashboardProfile } from "@/lib/resume";

const profile: JobSearchProfile = {
  role: "Frontend Engineer",
  skills: ["react", "typescript"],
  location: "Remote",
  jobType: "Full-time",
  techStack: ["next.js", "tailwind"],
};

function job(overrides: Partial<NormalizedJob> = {}): NormalizedJob {
  return {
    platform: "remotive",
    title: "Frontend Engineer",
    company: "Test Inc",
    description: "React and TypeScript experience required. Remote.",
    location: "Remote",
    tags: ["react"],
    match_score: 0,
    job_url: "https://example.com/job",
    salary: null,
    job_type: "Full-time",
    experience_level: null,
    source_url: null,
    company_logo: null,
    ...overrides,
  };
}

describe("cleanSearchToken", () => {
  it("strips special characters and collapses whitespace", () => {
    expect(cleanSearchToken('Senior|Engineer {Remote} "React"')).toBe(
      "Senior Engineer Remote React"
    );
  });
});

describe("detectPlatform", () => {
  it("maps known ATS hosts", () => {
    expect(detectPlatform("https://boards.greenhouse.io/acme/jobs/1")).toBe("greenhouse");
    expect(detectPlatform("https://jobs.lever.co/acme/xyz")).toBe("lever");
    expect(detectPlatform("https://apply.workable.com/acme/j/ABC")).toBe("workable");
    expect(detectPlatform("https://wellfound.com/jobs/1234")).toBe("wellfound");
  });

  it("returns other for unknown hosts", () => {
    expect(detectPlatform("https://example.com/job")).toBe("other");
  });
});

describe("buildSearchProfile", () => {
  it("uses preferred_role over headline", () => {
    const result = buildSearchProfile({
      headline: "Fullstack Developer",
      preferred_role: "Backend Engineer",
      skills: ["go", "sql"],
      tech_stack: ["postgresql"],
      location: "Berlin",
      preferred_location: "Remote",
      preferred_job_type: "Full-time",
    } as unknown as DashboardProfile);

    expect(result.role).toBe("Backend Engineer");
    expect(result.location).toBe("Remote");
    expect(result.skills).toEqual(["go", "sql"]);
    expect(result.techStack).toEqual(["postgresql"]);
  });

  it("falls back to headline and a default role", () => {
    expect(buildSearchProfile(null).role).toBe("Software Engineer");
    expect(buildSearchProfile({ headline: "DevOps Engineer" } as DashboardProfile).role).toBe(
      "DevOps Engineer"
    );
  });
});

describe("extractSalary", () => {
  it("finds yearly ranges and hourly rates", () => {
    expect(extractSalary("Salary: $80,000 - $120,000 per year")).toBe(
      "$80,000 - $120,000 per year"
    );
    expect(extractSalary("Rate $60 / hr")).toBe("$60 / hr");
  });

  it("returns null when absent", () => {
    expect(extractSalary("No salary listed")).toBeNull();
  });
});

describe("extractLocation", () => {
  it("finds remote mentions and explicit locations", () => {
    expect(extractLocation("Fully remote role")).toBe("Remote");
    expect(extractLocation("Based in New York, NY")).toBe("New York, NY");
  });

  it("returns null when absent", () => {
    expect(extractLocation("Just a generic description.")).toBeNull();
  });
});

describe("extractJobType", () => {
  it("detects common job types", () => {
    expect(extractJobType("Full-time position")).toBe("Full-time");
    expect(extractJobType("Contract role")).toBe("Contract");
    expect(extractJobType("Summer internship")).toBe("Internship");
    expect(extractJobType("Part-time hours")).toBe("Part-time");
  });
});

describe("extractExperienceLevel", () => {
  it("detects seniority levels", () => {
    expect(extractExperienceLevel("Senior engineer with 8 years exp")).toBe("Senior");
    expect(extractExperienceLevel("Entry-level friendly")).toBe("Junior");
    expect(extractExperienceLevel("Staff engineer role")).toBe("Lead / Staff");
  });
});

describe("extractTags", () => {
  it("collects known keywords from title and description", () => {
    const tags = extractTags(
      "React Developer",
      "We need TypeScript and Node.js experience with PostgreSQL and Docker."
    );
    expect(tags).toContain("react");
    expect(tags).toContain("typescript");
    expect(tags).toContain("node");
    expect(tags).toContain("postgresql");
    expect(tags).toContain("docker");
  });
});

describe("computeMatchScore", () => {
  it("scores a strong match above 60", () => {
    expect(computeMatchScore(profile, job())).toBeGreaterThan(60);
  });

  it("scores a poor match below 50", () => {
    const score = computeMatchScore(
      profile,
      job({ title: "Barista", description: "Coffee and pastries.", location: "Paris" })
    );
    expect(score).toBeLessThan(50);
  });
});
