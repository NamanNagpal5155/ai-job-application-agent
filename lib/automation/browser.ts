import { chromium, type Browser, type Locator, type Page } from "playwright";
import { getBrowserHeadless } from "@/lib/config";
import {
  type ApplicationFieldKind,
  type DetectedField,
  detectMissingFields,
  type MissingField,
  profileValueForField,
} from "@/lib/automation/fields";
import type { DashboardProfile } from "@/lib/resume";

export type AutomationConfig = {
  resumeFile?: {
    name: string;
    mimeType: string;
    buffer: Buffer;
  };
};

export const AWAITING_FINAL_CONFIRMATION = "AWAITING_FINAL_CONFIRMATION";

export class BrowserAutomationError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "BROWSER_AUTOMATION_FAILED", status = 500) {
    super(message);
    this.name = "BrowserAutomationError";
    this.code = code;
    this.status = status;
  }
}

async function launchBrowser(): Promise<{ browser: Browser; page: Page }> {
  let browser: Browser;
  try {
    browser = await chromium.launch({
      headless: getBrowserHeadless(),
      args: ["--disable-blink-features=AutomationControlled"],
    });
  } catch (error) {
    if (error instanceof Error && /Executable doesn't exist|browserType.launch/i.test(error.message)) {
      throw new BrowserAutomationError(
        "Playwright browsers are not installed. Run `npx playwright install chromium` and try again.",
        "PLAYWRIGHT_BROWSER_MISSING",
        500
      );
    }
    throw error;
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
  });
  const page = await context.newPage();

  return { browser, page };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mapKind(type: string | undefined, tag: string): ApplicationFieldKind {
  const inputType = (type ?? "").toLowerCase();

  if (tag === "textarea") return "textarea";
  if (tag === "select") return "select";

  switch (inputType) {
    case "email":
      return "email";
    case "tel":
      return "phone";
    case "radio":
      return "radio";
    case "checkbox":
      return "checkbox";
    case "file":
      return "file";
    case "date":
      return "date";
    case "number":
      return "number";
    case "url":
      return "url";
    case "hidden":
    case "submit":
    case "button":
    case "image":
    case "reset":
      return "unknown";
    default:
      return "text";
  }
}

function normalizeLabelText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

async function labelFor(page: Page, element: Locator): Promise<string> {
  const id = await element.getAttribute("id").catch(() => null);

  if (id) {
    const label = page.locator(`label[for="${CSS.escape(id)}"]`).first();
    const text = normalizeLabelText(await label.textContent().catch(() => "") ?? "");
    if (text) return text;
  }

  const ariaLabel = await element.getAttribute("aria-label").catch(() => null);
  if (ariaLabel) return normalizeLabelText(ariaLabel);

  const labelledBy = await element.getAttribute("aria-labelledby").catch(() => null);
  if (labelledBy) {
    const refText = await page
      .locator(`#${labelledBy.split(/\s+/)[0]}`)
      .first()
      .textContent()
      .catch(() => null);
    if (refText) return normalizeLabelText(refText);
  }

  const wrappingLabel = element.locator("xpath=ancestor::label[1]").first();
  const wrapText = normalizeLabelText(await wrappingLabel.textContent().catch(() => "") ?? "");
  if (wrapText) return wrapText;

  const placeholder = await element.getAttribute("placeholder").catch(() => null);
  if (placeholder) return normalizeLabelText(placeholder);

  const name = await element.getAttribute("name").catch(() => null);
  if (name) return normalizeLabelText(name);

  return "";
}

type RadioGroup = {
  name: string;
  options: string[];
};

async function collectRadioGroups(page: Page): Promise<RadioGroup[]> {
  const radios = page.locator('input[type="radio"]');
  const count = await radios.count().catch(() => 0);
  const groups: RadioGroup[] = [];

  for (let i = 0; i < count; i += 1) {
    const radio = radios.nth(i);
    const name = await radio.getAttribute("name").catch(() => null);

    if (!name) continue;

    let existing = groups.find((group) => group.name === name);
    if (!existing) {
      existing = { name, options: [] };
      groups.push(existing);
    }

    const optionLabel = normalizeLabelText(
      await radio
        .locator("xpath=ancestor::label[1]")
        .first()
        .textContent()
        .catch(() => "") ?? ""
    );
    if (optionLabel) existing.options.push(optionLabel);
  }

  return groups;
}

function buildElementSelector(_index: number) {
  return [
    'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"])',
    "textarea",
    "select",
  ].join(",");
}

async function collectFields(page: Page, radioGroups: RadioGroup[]): Promise<DetectedField[]> {
  const selector = buildElementSelector(0);
  const elements = page.locator(selector);
  const total = await elements.count().catch(() => 0);
  const fields: DetectedField[] = [];

  for (let i = 0; i < total; i += 1) {
    const element = elements.nth(i);
    const tag = await element.evaluate((node) => node.tagName.toLowerCase()).catch(() => "");
    const type = await element.getAttribute("type").catch(() => null);
    const kind = mapKind(type ?? undefined, tag);

    if (kind === "unknown") continue;

    const label = await labelFor(page, element);
    const required =
      (await element.getAttribute("required").catch(() => null)) !== null ||
      (await element.getAttribute("aria-required").catch(() => null)) === "true";

    let options: string[] = [];

    if (kind === "select") {
      options = await element
        .locator("option")
        .allTextContents()
        .then((items) => items.map((item) => item.trim()).filter(Boolean))
        .catch(() => []);
    }

    if (kind === "radio") {
      const name = await element.getAttribute("name").catch(() => null);
      const group = radioGroups.find((radioGroup) => radioGroup.name === name);
      options = group?.options ?? [];
    }

    if (kind === "checkbox") {
      options = ["Yes", "No"];
    }

    const key = `field_${i}`;

    if (!label) {
      fields.push({ key, label: key, kind, required, options });
      continue;
    }

    fields.push({ key, label, kind, required, options });
  }

  return fields;
}

export async function detectApplicationFields(
  url: string,
  _config: AutomationConfig = {}
): Promise<{
  fields: DetectedField[];
  sessionId: string | null;
  sessionUrl: string | null;
}> {
  const { browser, page } = await launchBrowser();

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForLoadState("domcontentloaded").catch(() => undefined);
    await sleep(1500);

    const radioGroups = await collectRadioGroups(page);
    const fields = await collectFields(page, radioGroups);

    return {
      fields,
      sessionId: `local-${Date.now()}`,
      sessionUrl: null,
    };
  } catch (error) {
    if (error instanceof BrowserAutomationError) throw error;
    throw new BrowserAutomationError(
      error instanceof Error ? error.message : "Could not inspect the application page.",
      "PAGE_NAVIGATION_FAILED",
      502
    );
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export function planFillFields(
  fields: DetectedField[],
  profile: DashboardProfile | null
): { missing: MissingField[]; fillable: DetectedField[] } {
  const missing = detectMissingFields(fields, profile);
  const missingKeys = new Set(missing.map((field) => field.key));

  return {
    missing,
    fillable: fields.filter((field) => !missingKeys.has(field.key)),
  };
}

function answerValueFor(
  field: DetectedField,
  extraValues: Record<string, string> | undefined,
  profile: DashboardProfile
): string | null {
  const extra = extraValues?.[field.key];
  if (typeof extra === "string") return extra;
  return profileValueForField(field, profile);
}

async function selectBestOption(
  page: Page,
  element: Locator,
  value: string,
  field: DetectedField
) {
  const option = page.locator("option", { hasText: value }).first();
  const hasExact = await option.count().catch(() => 0) > 0;
  if (hasExact) {
    await element.selectOption({ label: value });
    return;
  }

  const partial = field.options.find((candidate) =>
    candidate.toLowerCase().includes(value.toLowerCase())
  ) ?? field.options.find((candidate) =>
    value.toLowerCase().includes(candidate.toLowerCase())
  );

  if (partial) {
    await element.selectOption({ label: partial });
    return;
  }

  await element.selectOption({ index: 0 });
}

async function answerRadio(
  page: Page,
  element: Locator,
  value: string,
  field: DetectedField
) {
  const target = field.options.find((option) => option.toLowerCase() === value.toLowerCase())
    ?? field.options.find((option) => option.toLowerCase().includes(value.toLowerCase()));

  if (target) {
    await page
      .locator(`input[type="radio"]`)
      .filter({ hasText: target })
      .first()
      .check()
      .catch(() => element.check());
    return;
  }

  await element.check();
}

async function answerCheckbox(page: Page, element: Locator, value: string) {
  const yes = /^(yes|true|1|y|agree|accept|consent)$/i.test(value.trim());
  const isChecked = (await element.isChecked().catch(() => false)) ?? false;

  if (yes && !isChecked) {
    await element.check();
  } else if (!yes && isChecked) {
    await element.uncheck();
  }
}

async function fillField(
  page: Page,
  field: DetectedField,
  value: string,
  index: number,
  extraValues: Record<string, string> | undefined,
  resumeFile: AutomationConfig["resumeFile"]
) {
  const selector = buildElementSelector(index);
  const element = page.locator(selector).nth(index);

  if (field.kind === "file") {
    if (!resumeFile?.buffer) return;
    await element.setInputFiles({
      name: resumeFile.name,
      mimeType: resumeFile.mimeType,
      buffer: resumeFile.buffer,
    });
    return;
  }

  const resolved = answerValueFor(field, extraValues, {} as DashboardProfile) ?? value;

  if (field.kind === "checkbox") {
    await answerCheckbox(page, element, resolved);
    return;
  }

  if (field.kind === "radio") {
    await answerRadio(page, element, resolved, field);
    return;
  }

  if (field.kind === "select") {
    await selectBestOption(page, element, resolved, field);
    return;
  }

  await element.fill(resolved);
}

export async function submitApplication(
  url: string,
  options: {
    fields: DetectedField[];
    profile: DashboardProfile;
    extraValues?: Record<string, string>;
    resumeFile?: AutomationConfig["resumeFile"];
    confirmSubmission?: boolean;
  }
): Promise<{ submitted: boolean; sessionUrl: string | null }> {
  if (!options.confirmSubmission) {
    throw new BrowserAutomationError(
      "The form has been filled but not submitted. Review the application and confirm before submission.",
      AWAITING_FINAL_CONFIRMATION,
      428
    );
  }

  const { browser, page } = await launchBrowser();

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForLoadState("domcontentloaded").catch(() => undefined);
    await sleep(1500);

    const radioGroups = await collectRadioGroups(page);
    const currentFields = await collectFields(page, radioGroups);

    const byKey = new Map(options.fields.map((field, index) => [field.key, { field, index }]));

    for (const field of options.fields) {
      const match = byKey.get(field.key);
      if (!match) continue;

      const current = currentFields[match.index];
      if (!current) continue;

      const value =
        options.extraValues?.[field.key] ?? profileValueForField(field, options.profile);
      if (value === null || value === undefined || value === "__RESUME_FILE__") {
        continue;
      }

      await fillField(page, current, value, match.index, options.extraValues, options.resumeFile);
    }

    const submitButton = page.locator('button[type="submit"], input[type="submit"]').first();
    await submitButton.click({ timeout: 10000 }).catch(() => undefined);

    await sleep(3000);

    return { submitted: true, sessionUrl: null };
  } catch (error) {
    if (error instanceof BrowserAutomationError) throw error;
    throw new BrowserAutomationError(
      error instanceof Error ? error.message : "The application could not be submitted.",
      "SUBMIT_FAILED",
      502
    );
  } finally {
    await browser.close().catch(() => undefined);
  }
}
