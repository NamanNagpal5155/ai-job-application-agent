export type AtsMeta = {
  id: string;
  label: string;
};

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname.toLowerCase();
  } catch {
    return "";
  }
}

function isDomain(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

type AtsRule = {
  id: string;
  label: string;
  matches: (url: string) => boolean;
};

const ATS_RULES: AtsRule[] = [
  {
    id: "lever",
    label: "Lever",
    matches: (url) => isDomain(hostnameOf(url), "jobs.lever.co"),
  },
  {
    id: "greenhouse",
    label: "Greenhouse",
    matches: (url) =>
      ["boards.greenhouse.io", "boards.eu.greenhouse.io", "job-boards.greenhouse.io", "careers.greenhouse.io"].some(
        (domain) => isDomain(hostnameOf(url), domain)
      ),
  },
  {
    id: "ashby",
    label: "Ashby",
    matches: (url) => isDomain(hostnameOf(url), "jobs.ashbyhq.com"),
  },
  {
    id: "workday",
    label: "Workday",
    matches: (url) =>
      isDomain(hostnameOf(url), "myworkdayjobs.com") || hostnameOf(url) === "ats.workday.com",
  },
  {
    id: "bamboohr",
    label: "BambooHR",
    matches: (url) =>
      isDomain(hostnameOf(url), "bamboohr.com") &&
      (pathOf(url).startsWith("/careers") || pathOf(url).startsWith("/jobs")),
  },
  {
    id: "workable",
    label: "Workable",
    matches: (url) =>
      isDomain(hostnameOf(url), "apply.workable.com") ||
      isDomain(hostnameOf(url), "jobs.workable.com"),
  },
  {
    id: "smartrecruiters",
    label: "SmartRecruiters",
    matches: (url) => isDomain(hostnameOf(url), "jobs.smartrecruiters.com"),
  },
  {
    id: "recruitee",
    label: "Recruitee",
    matches: (url) => {
      const host = hostnameOf(url);
      return (
        isDomain(host, "recruitee.com") &&
        host !== "recruitee.com" &&
        host !== "www.recruitee.com"
      );
    },
  },
  {
    id: "teamtailor",
    label: "Teamtailor",
    matches: (url) => isDomain(hostnameOf(url), "teamtailor.com") && pathOf(url).startsWith("/jobs"),
  },
];

export function getAtsForUrl(url: string): AtsMeta | null {
  for (const rule of ATS_RULES) {
    if (rule.matches(url)) return { id: rule.id, label: rule.label };
  }
  return null;
}

export function isSupportedAtsUrl(url: string): boolean {
  return getAtsForUrl(url) !== null;
}

export const SUPPORTED_ATS_LABELS = ATS_RULES.map((rule) => rule.label).join(", ");
