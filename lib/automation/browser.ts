import { chromium, type Browser, type Locator, type Page, type Frame } from "playwright";
import { getBrowserHeadless } from "@/lib/config";
import {
  type ApplicationFieldKind,
  type DetectedField,
  detectMissingFields,
  type MissingField,
  matchesCoverLetterField,
  profileValueForField,
} from "@/lib/automation/fields";
import { withRetry } from "@/lib/automation/withRetry";
import { getAtsForUrl, SUPPORTED_ATS_LABELS } from "@/lib/automation/ats";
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
  screenshot?: Buffer;

  constructor(message: string, code = "BROWSER_AUTOMATION_FAILED", status = 500) {
    super(message);
    this.name = "BrowserAutomationError";
    this.code = code;
    this.status = status;
  }
}

async function captureFailureScreenshot(page: Page): Promise<Buffer | null> {
  try {
    return await page.screenshot({ fullPage: true, type: "png" });
  } catch {
    return null;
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

const PAGE_CONTENT_TIMEOUT_MS = 20000;

async function waitForPageContent(page: Page): Promise<boolean> {
  const deadline = Date.now() + PAGE_CONTENT_TIMEOUT_MS;
  const selector =
    'form, input:not([type="hidden"]), textarea, select, button, a[role="button"], [role="button"]';

  while (Date.now() < deadline) {
    const present = await page.locator(selector).count().catch(() => 0);
    if (present > 0) return true;
    await sleep(1000);
  }
  return false;
}

type PageOrFrame = Page | Frame;

function getContexts(page: Page): PageOrFrame[] {
  const frames = page.frames().filter((f) => !f.isDetached());
  return [page, ...frames];
}

async function revealApplicationFormIfNecessary(page: Page): Promise<boolean> {
  const selector = 'input:not([type="hidden"]), textarea, select';
  let hasFields = false;

  for (const context of getContexts(page)) {
    const count = await context.locator(selector).count().catch(() => 0);
    if (count > 0) {
      hasFields = true;
      break;
    }
  }

  if (hasFields) return false;

  const applyButtonPattern = /apply|apply now|apply for this job|apply for this role|start application/i;
  for (const context of getContexts(page)) {
    const candidates = context.locator('button, a, [role="button"]');
    const count = await candidates.count().catch(() => 0);

    for (let i = 0; i < Math.min(count, 30); i += 1) {
      const candidate = candidates.nth(i);
      const text = (await candidate.textContent().catch(() => "")) ?? "";
      if (applyButtonPattern.test(text)) {
        const visible = await candidate.isVisible().catch(() => false);
        if (visible) {
          await candidate.click({ timeout: 5000 }).catch(() => undefined);
          await page.waitForLoadState("domcontentloaded").catch(() => undefined);
          await sleep(2000);
          return true;
        }
      }
    }
  }

  return false;
}

async function navigateAndSettle(page: Page, url: string) {
  await withRetry(
    async () => {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForLoadState("load").catch(() => undefined);
    },
    { label: `page load (${url})` }
  );
  await waitForPageContent(page);
  await revealApplicationFormIfNecessary(page);
}

function assertSupportedAts(url: string) {
  const ats = getAtsForUrl(url);
  if (ats) return;

  throw new BrowserAutomationError(
    `This job's application page isn't hosted on a supported system. AI auto-apply currently works with ${SUPPORTED_ATS_LABELS}. Please apply manually from the job page.`,
    "UNSUPPORTED_ATS",
    422
  );
}

async function assertNotBlocked(page: Page) {
  const state = await page
    .evaluate(() => {
      const title = document.title;
      const html = document.documentElement.outerHTML.slice(0, 50000);
      const body = (document.body?.innerText ?? "").slice(0, 3000);
      const isCloudflareChallenge =
        /just a moment/i.test(title) &&
        /performing security verification|verify you are not a bot|_cf_chl|cf-chl-widget|challenge-platform/i.test(
          `${html} ${body}`
        );
      return { isCloudflareChallenge, title: title.slice(0, 80) };
    })
    .catch(() => ({ isCloudflareChallenge: false, title: "" }));

  if (state.isCloudflareChallenge) {
    throw new BrowserAutomationError(
      "The application page is protected by a bot check (Cloudflare) and could not be reached automatically. Please apply manually from the job page.",
      "PAGE_BLOCKED",
      502
    );
  }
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

async function labelFor(context: PageOrFrame, element: Locator): Promise<string> {
  const id = await element.getAttribute("id").catch(() => null);

  if (id) {
    const label = context.locator(`label[for="${CSS.escape(id)}"]`).first();
    const text = normalizeLabelText(await label.textContent().catch(() => "") ?? "");
    if (text) return text;
  }

  const ariaLabel = await element.getAttribute("aria-label").catch(() => null);
  if (ariaLabel) return normalizeLabelText(ariaLabel);

  const labelledBy = await element.getAttribute("aria-labelledby").catch(() => null);
  if (labelledBy) {
    const refText = await context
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
  const groups: RadioGroup[] = [];

  for (const context of getContexts(page)) {
    const radios = context.locator('input[type="radio"]');
    const count = await radios.count().catch(() => 0);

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
  const fields: DetectedField[] = [];
  let fieldIndex = 0;

  for (const context of getContexts(page)) {
    const selector = buildElementSelector(0);
    const elements = context.locator(selector);
    const total = await elements.count().catch(() => 0);

    for (let i = 0; i < total; i += 1) {
      const element = elements.nth(i);
      const tag = await element.evaluate((node) => node.tagName.toLowerCase()).catch(() => "");
      const type = await element.getAttribute("type").catch(() => null);
      const kind = mapKind(type ?? undefined, tag);

      if (kind === "unknown") continue;

      const label = await labelFor(context, element);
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

      const key = `field_${fieldIndex}`;
      fieldIndex += 1;

      if (!label) {
        fields.push({ key, label: key, kind, required, options });
        continue;
      }

      fields.push({ key, label, kind, required, options });
    }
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
  assertSupportedAts(url);

  const { browser, page } = await launchBrowser();

  try {
    await navigateAndSettle(page, url);
    await assertNotBlocked(page);

    const radioGroups = await collectRadioGroups(page);
    const fields = await collectFields(page, radioGroups);

    return {
      fields,
      sessionId: `local-${Date.now()}`,
      sessionUrl: null,
    };
  } catch (error) {
    if (error instanceof BrowserAutomationError) {
      error.screenshot = error.screenshot ?? (await captureFailureScreenshot(page)) ?? undefined;
      throw error;
    }
    const automationError = new BrowserAutomationError(
      error instanceof Error ? error.message : "Could not inspect the application page.",
      "PAGE_NAVIGATION_FAILED",
      502
    );
    automationError.screenshot = (await captureFailureScreenshot(page)) ?? undefined;
    throw automationError;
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

async function getElementAtIndex(
  page: Page,
  index: number
): Promise<{ context: PageOrFrame; locator: Locator } | null> {
  const selector = buildElementSelector(0);
  let currentIndex = 0;

  for (const context of getContexts(page)) {
    const elements = context.locator(selector);
    const count = await elements.count().catch(() => 0);

    if (index < currentIndex + count) {
      const localIndex = index - currentIndex;
      return { context, locator: elements.nth(localIndex) };
    }
    currentIndex += count;
  }

  return null;
}

async function selectBestOption(
  context: PageOrFrame,
  element: Locator,
  value: string,
  field: DetectedField
) {
  const option = context.locator("option", { hasText: value }).first();
  const hasExact = (await option.count().catch(() => 0)) > 0;
  if (hasExact) {
    await element.selectOption({ label: value });
    return;
  }

  const partial =
    field.options.find((candidate) => candidate.toLowerCase().includes(value.toLowerCase())) ??
    field.options.find((candidate) => value.toLowerCase().includes(candidate.toLowerCase()));

  if (partial) {
    await element.selectOption({ label: partial });
    return;
  }

  await element.selectOption({ index: 0 });
}

async function answerRadio(
  context: PageOrFrame,
  element: Locator,
  value: string,
  field: DetectedField
) {
  const target =
    field.options.find((option) => option.toLowerCase() === value.toLowerCase()) ??
    field.options.find((option) => option.toLowerCase().includes(value.toLowerCase()));

  if (target) {
    await context
      .locator(`input[type="radio"]`)
      .filter({ hasText: target })
      .first()
      .check()
      .catch(() => element.check());
    return;
  }

  await element.check();
}

async function answerCheckbox(element: Locator, value: string) {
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
  const target = await getElementAtIndex(page, index);
  if (!target) return;
  const { context, locator: element } = target;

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
    await answerCheckbox(element, resolved);
    return;
  }

  if (field.kind === "radio") {
    await answerRadio(context, element, resolved, field);
    return;
  }

  if (field.kind === "select") {
    await selectBestOption(context, element, resolved, field);
    return;
  }

  await element.fill(resolved);
}

const SUBMIT_BUTTON_LIKE =
  /submit|apply|send|confirm|continue|next|review|proceed|save|finish|done|complete|register|get started|sign up|create/i;

function submitCandidateSelectors() {
  return [
    'button[type="submit"], input[type="submit"]',
    `button:not([type]):has-text(${SUBMIT_BUTTON_LIKE.source}), button[type="button"]:has-text(${SUBMIT_BUTTON_LIKE.source})`,
    `input[type="button"]:has-text(${SUBMIT_BUTTON_LIKE.source})`,
    `[role="button"]:has-text(${SUBMIT_BUTTON_LIKE.source})`,
    `a:has-text(${SUBMIT_BUTTON_LIKE.source})`,
  ];
}

async function findMainForm(
  page: Page
): Promise<{ context: PageOrFrame; locator: Locator } | null> {
  let bestContext: PageOrFrame | null = null;
  let bestLocator: Locator | null = null;
  let maxFields = -1;

  for (const context of getContexts(page)) {
    const forms = context.locator("form");
    const count = await forms.count().catch(() => 0);
    if (count === 0) continue;

    const sizes = await forms
      .evaluateAll((nodes) =>
        nodes.map(
          (node) => node.querySelectorAll('input:not([type="hidden"]), textarea, select').length
        )
      )
      .catch(() => []);

    sizes.forEach((size, index) => {
      if (size > maxFields) {
        maxFields = size;
        bestContext = context;
        bestLocator = forms.nth(index);
      }
    });
  }

  if (bestContext && bestLocator) {
    return { context: bestContext, locator: bestLocator };
  }
  return null;
}

async function findVisibleSubmitButton(page: Page): Promise<Locator | null> {
  const mainForm = await findMainForm(page);
  const contexts = getContexts(page);
  const roots: Array<PageOrFrame | Locator> = mainForm
    ? [mainForm.locator, mainForm.context, ...contexts]
    : contexts;

  for (const root of roots) {
    for (const selector of submitCandidateSelectors()) {
      const locator = root.locator(selector);
      const count = await locator.count().catch(() => 0);

      for (let i = count - 1; i >= 0; i -= 1) {
        const candidate = locator.nth(i);
        const visible = await candidate.isVisible().catch(() => false);
        if (!visible) continue;
        const enabled = await candidate.isEnabled().catch(() => false);
        if (enabled) return candidate;
      }
    }
  }

  return null;
}

async function submitButtonSignature(button: Locator): Promise<string> {
  return button
    .evaluate((node) => {
      const element = node as HTMLElement;
      const label = (element.textContent ?? "").replace(/\s+/g, " ").trim().toLowerCase();
      return `${node.tagName}|${(node as HTMLButtonElement).type ?? ""}|${label}`;
    })
    .catch(() => "unknown");
}

async function submitFirstForm(page: Page): Promise<boolean> {
  for (const context of getContexts(page)) {
    const result = await context
      .evaluate(() => {
        const form = document.querySelector("form");
        if (!form) return false;

        const submitter = form.querySelector<HTMLButtonElement | HTMLInputElement>(
          'button[type="submit"], input[type="submit"]'
        );

        if (submitter) {
          try {
            form.requestSubmit(submitter);
            return true;
          } catch {
            // Fall through
          }
        }

        try {
          form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
          return true;
        } catch {
          return false;
        }
      })
      .catch(() => false);

    if (result) return true;
  }
  return false;
}

async function describePage(page: Page): Promise<string> {
  try {
    let totalForms = 0;
    let totalInputs = 0;
    let allButtons: Array<{ type: string; text: string; disabled: boolean }> = [];

    for (const context of getContexts(page)) {
      const info = await context
        .evaluate(() => {
          const buttons = Array.from(
            document.querySelectorAll("button, [role='button'], input[type='submit'], input[type='button']")
          )
            .map((button) => {
              const text = (button.textContent ?? (button as HTMLInputElement).value ?? "")
                .replace(/\s+/g, " ")
                .trim();
              return {
                type: (button as HTMLButtonElement).type ?? button.getAttribute("type") ?? "button",
                text: text.slice(0, 40),
                disabled: (button as HTMLButtonElement).disabled ?? false,
              };
            })
            .slice(0, 15);
          return {
            forms: document.querySelectorAll("form").length,
            inputs: document.querySelectorAll('input:not([type="hidden"]), textarea, select').length,
            buttons,
          };
        })
        .catch(() => ({ forms: 0, inputs: 0, buttons: [] }));

      totalForms += info.forms;
      totalInputs += info.inputs;
      allButtons = allButtons.concat(info.buttons);
    }

    return `The page had ${totalForms} form(s), ${totalInputs} field(s), and buttons: ${JSON.stringify(
      allButtons.slice(0, 15)
    )}. A failure screenshot was captured and attached to this application.`;
  } catch {
    return "";
  }
}

async function performSubmit(page: Page) {
  const clickedSignatures = new Set<string>();
  let lastUrl = page.url();

  for (let step = 0; step < 8; step += 1) {
    const button = await findVisibleSubmitButton(page);

    if (!button) {
      if (await submitFirstForm(page)) {
        await sleep(2000);
        return;
      }

      const firstInput = page
        .locator(
          'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="file"]), textarea'
        )
        .first();
      if ((await firstInput.count().catch(() => 0)) > 0) {
        await firstInput.press("Enter").catch(() => undefined);
        await sleep(2000);
        return;
      }

      const diagnostic = await describePage(page);
      throw new Error(
        `No submit button found and the form could not be submitted. ${diagnostic}`.trim()
      );
    }

    const signature = await submitButtonSignature(button);
    if (clickedSignatures.has(signature)) {
      await sleep(1500);
      return;
    }
    clickedSignatures.add(signature);

    await button.click({ timeout: 10000 });
    await page.waitForLoadState("domcontentloaded").catch(() => undefined);
    await sleep(1500);

    if (page.url() !== lastUrl) {
      lastUrl = page.url();
    }
  }
}

export async function submitApplication(
  url: string,
  options: {
    fields: DetectedField[];
    profile: DashboardProfile;
    extraValues?: Record<string, string>;
    resumeFile?: AutomationConfig["resumeFile"];
    confirmSubmission?: boolean;
    coverLetter?: string | null;
  }
): Promise<{ submitted: boolean; sessionUrl: string | null }> {
  assertSupportedAts(url);

  const { browser, page } = await launchBrowser();

  try {
    await navigateAndSettle(page, url);
    await assertNotBlocked(page);

    const radioGroups = await collectRadioGroups(page);
    const currentFields = await collectFields(page, radioGroups);

    const byKey = new Map(options.fields.map((field, index) => [field.key, { field, index }]));
    let filledCount = 0;

    for (const field of options.fields) {
      const match = byKey.get(field.key);
      if (!match) continue;

      const current = currentFields[match.index];
      if (!current) continue;

      const coverLetter =
        matchesCoverLetterField(field.label) && options.coverLetter
          ? options.coverLetter
          : null;

      const value =
        options.extraValues?.[field.key] ??
        coverLetter ??
        profileValueForField(field, options.profile);
      if (value === null || value === undefined) continue;
      if (value === "__RESUME_FILE__" && field.kind !== "file") continue;

      await fillField(page, current, value, match.index, options.extraValues, options.resumeFile);
      filledCount += 1;
    }

    if (options.fields.length > 0 && filledCount === 0) {
      throw new BrowserAutomationError(
        "The application form could not be found on the page, so nothing was filled. Please apply manually or retry.",
        "FORM_NOT_FOUND",
        502
      );
    }

    if (!options.confirmSubmission) {
      throw new BrowserAutomationError(
        "The form has been filled but not submitted. Review the application and confirm before submission.",
        AWAITING_FINAL_CONFIRMATION,
        428
      );
    }

    await withRetry(
      async () => {
        await performSubmit(page);
      },
      { label: "form submit" }
    );

    return { submitted: true, sessionUrl: null };
  } catch (error) {
    if (error instanceof BrowserAutomationError) {
      error.screenshot = error.screenshot ?? (await captureFailureScreenshot(page)) ?? undefined;
      throw error;
    }
    const automationError = new BrowserAutomationError(
      error instanceof Error ? error.message : "The application could not be submitted.",
      "SUBMIT_FAILED",
      502
    );
    automationError.screenshot = (await captureFailureScreenshot(page)) ?? undefined;
    throw automationError;
  } finally {
    await browser.close().catch(() => undefined);
  }
}
