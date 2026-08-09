import { describe, expect, it } from "vitest";
import {
  detectMissingFields,
  mapAnswerToProfileColumn,
  normalizeLabel,
  profileValueForField,
  type DetectedField,
} from "@/lib/automation/fields";
import type { DashboardProfile } from "@/lib/resume";

const profile = {
  full_name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+1 555 0100",
  location: "London",
  headline: "Frontend Engineer",
  website: "https://ada.dev",
  summary: "Engineer and mathematician.",
  links: ["https://linkedin.com/in/ada"],
  resume_file_path: "resumes/ada/resume.pdf",
} as unknown as DashboardProfile;

function field(overrides: Partial<DetectedField>): DetectedField {
  return {
    key: "field_0",
    label: "Full name",
    kind: "text",
    required: true,
    options: [],
    ...overrides,
  };
}

describe("normalizeLabel", () => {
  it("lowercases and collapses punctuation and spaces", () => {
    expect(normalizeLabel("  How did you  hear about us? ")).toBe(
      "how did you hear about us"
    );
  });
});

describe("profileValueForField", () => {
  it("resolves name, email, phone and links from the profile", () => {
    expect(profileValueForField(field({ label: "Full name" }), profile)).toBe(
      "Ada Lovelace"
    );
    expect(profileValueForField(field({ label: "Email address" }), profile)).toBe(
      "ada@example.com"
    );
    expect(profileValueForField(field({ label: "Mobile number" }), profile)).toBe(
      "+1 555 0100"
    );
    expect(profileValueForField(field({ label: "LinkedIn" }), profile)).toBe(
      "https://linkedin.com/in/ada"
    );
  });

  it("applies safe default answers for EEO questions", () => {
    expect(profileValueForField(field({ label: "Do you require sponsorship?" }), profile)).toBe(
      "No"
    );
    expect(profileValueForField(field({ label: "Gender" }), profile)).toBe(
      "Decline to self identify"
    );
  });

  it("returns a resume sentinel for file fields", () => {
    expect(profileValueForField(field({ label: "Resume", kind: "file" }), profile)).toBe(
      "__RESUME_FILE__"
    );
  });

  it("returns null when nothing matches", () => {
    expect(profileValueForField(field({ label: "Favorite color" }), profile)).toBeNull();
  });
});

describe("detectMissingFields", () => {
  it("flags required fields the profile cannot answer", () => {
    const missing = detectMissingFields(
      [
        field({ label: "Full name" }),
        field({ label: "LinkedIn" }),
      ],
      { ...profile, links: [] } as unknown as DashboardProfile
    );
    expect(missing.map((m) => m.label)).toEqual(["LinkedIn"]);
  });

  it("flags file fields when no resume exists", () => {
    const missing = detectMissingFields(
      [field({ label: "Upload resume", kind: "file" })],
      { ...profile, resume_file_path: null } as unknown as DashboardProfile
    );
    expect(missing).toHaveLength(1);
  });

  it("does not flag file fields when a resume exists", () => {
    const missing = detectMissingFields(
      [field({ label: "Upload resume", kind: "file" })],
      profile
    );
    expect(missing).toHaveLength(0);
  });
});

describe("mapAnswerToProfileColumn", () => {
  it("maps known labels to profile columns", () => {
    expect(mapAnswerToProfileColumn(field({ label: "Phone" }), "+1 555")).toBe("phone");
    expect(mapAnswerToProfileColumn(field({ label: "GitHub" }), "https://github.com/a")).toBe(
      "links"
    );
    expect(mapAnswerToProfileColumn(field({ label: "Something else" }), "x")).toBeNull();
  });
});
