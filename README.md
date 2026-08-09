# AI Job Application Agent

An AI job application agent. It discovers jobs from free/public sources, analyzes and fills application forms with your profile and resume, and always pauses for **your explicit confirmation** before submitting anything.

Built with **Next.js + Supabase** for the web app, **Groq** for AI, and **local Playwright** for browser automation. There are **no mandatory paid APIs** — Groq's free tier powers resume parsing and cover letters, and there's no Brave Search, no Stripe, no Browserbase, no OpenAI/Anthropic/Gemini, no Inngest cloud.

## Features

- **Job discovery** from free public APIs (Remotive, Jobicy, and optionally Findwork) — no paid search API required.
- **Match scoring** — every listing is scored against your role, skills, location, and job-type preferences.
- **Resume parsing** — upload a PDF/DOCX/TXT resume and the **Groq** model extracts your profile data.
- **AI-assisted applications** — a **local Playwright** browser detects the form fields, fills them from your profile, and attaches your resume.
- **Explicit confirmation gates** — the agent never submits silently:
  1. You consent before the agent starts.
  2. The agent fills the form and pauses.
  3. You review and **confirm the final submission**.
- **Application tracking** — a live status panel from `queued` → field detection → missing info → filling → `pending_confirmation` → `submitted`.
- **Demo billing** — Free / Pro / Unlimited plans with daily AI-apply limits. Payments are disabled; upgrading activates a demo plan instantly with no charges.
- **Supabase auth + storage + RLS** — per-user data isolation on every table.

## Architecture

```mermaid
graph TB
    subgraph WEBAPP["Next.js web app (Vercel)"]
        UI["Dashboard UI<br/>Jobs / Saved / Resume / Profile /<br/>Application Status / Billing"]
        API["API routes<br/>/api/jobs, /api/applications,<br/>/api/resume/upload, /api/subscription/*"]
        UI --> API
    end

    subgraph DB["Supabase (Postgres + RLS)"]
        POSTGRES[("Database<br/>job_applications queue<br/>jobs · profiles · resumes<br/>subscriptions · usage")]
    end

    subgraph WORKER["Local worker (npm run worker)"]
        POLL["Queue poller"]
        DETECT["Field detection"]
        FILL["Form filling + submit"]
        POLL --> DETECT
        DETECT --> FILL
    end

    AI["Groq Cloud API"]
    BROWSER["Playwright Chromium"]

    API -->|"reads / writes (RLS)"| POSTGRES
    UI ---|"auth + storage"| POSTGRES
    POLL -->|"polls status = 'queued'"| POSTGRES
    FILL -->|"status updates"| POSTGRES
    DETECT -->|"navigate + inspect forms"| BROWSER
    FILL -->|"fill fields + attach resume"| BROWSER
    FILL -->|"submit after confirmation"| BROWSER
    API -->|"AI: resume parsing + cover letter generation"| AI
```

The web app, the database, and the worker all talk to the same Supabase project. The **worker must run on a machine with Playwright installed** (it drives a real browser) — it cannot run on Vercel. The web app itself can be deployed to Vercel for the UI/API; background automation happens locally or on your own server.

## Tech stack

| Concern        | Choice                                                            |
| -------------- | ----------------------------------------------------------------- |
| Web framework  | Next.js 16 (App Router), React 19, TypeScript                     |
| UI             | Tailwind CSS v4, shadcn/ui                                        |
| Database/Auth  | Supabase (Postgres, Auth, Storage, RLS)                           |
| AI             | Groq (`GROQ_MODEL`, default `llama-3.3-70b-versatile`)         |
| Automation     | Playwright (`chromium`)                                           |
| Job sources    | Remotive, Jobicy (free) + optional Findwork (free token)          |
| Billing        | Demo billing (no payment processing)                              |
| Worker         | Node `tsx` polling worker                                         |
| Tests          | Vitest                                                            |

## Local setup

### Prerequisites

- Node.js 20+ (built against 22)
- A free Groq API key from [console.groq.com](https://console.groq.com) — set it as `GROQ_API_KEY` in `.env.local` (Groq's free tier is enough for resume parsing and cover letters).
- A Supabase project (free tier is fine).

### 1. Install dependencies

```bash
npm install
npx playwright install chromium
```

### 2. Configure environment

Copy the example files and fill in your values:

```bash
cp .env.local.example .env.local
```

Required variables:

| Variable                            | Description                                        |
| ----------------------------------- | -------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`          | Your Supabase project URL                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable key                   |
| `SUPABASE_SERVICE_ROLE_KEY`         | Service-role key (worker, billing, resume parsing) |
| `GROQ_API_KEY`                      | Groq API key (free tier — console.groq.com)        |
| `GROQ_MODEL`                        | Default `llama-3.3-70b-versatile`                   |
| `BROWSER_HEADLESS`                  | `true` by default                                  |
| `APP_MODE`                          | `demo` (disables payment processing)               |

Optional:

| Variable                  | Description                                              |
| ------------------------- | -------------------------------------------------------- |
| `FINDWORK_API_TOKEN`      | Free token enabling the Findwork job source              |
| `WORKER_POLL_INTERVAL_MS` | Worker poll interval (default `10000`)                   |
| `NEXT_PUBLIC_APP_URL`     | Public app URL (default `http://localhost:3000`)         |

### 3. Apply database migrations

Run the SQL files in `supabase/migrations/` against your Supabase project (SQL Editor or `supabase db push`). The latest migration adds the confirmation gate fields and RLS policies for usage/billing writes.

### 4. Run the app + worker

Terminal 1 — web app:

```bash
npm run dev
```

Terminal 2 — automation worker (drives Playwright + reads the queue):

```bash
npm run worker
```

Open http://localhost:3000, sign up, upload your resume, and start applying.

## How an AI application works (safety-first)

1. From the Jobs page you pick **"Apply automatically with AI"** and consent to the agent acting on your behalf.
2. The worker detects the application's form fields (labels, types, required, options).
3. If your profile is missing values the form needs, you're prompted to fill them in.
4. The agent **fills** the form and attaches your resume.
5. The application moves to **"Needs confirmation"** and the agent pauses.
6. You review and press **"Confirm and submit"** — only then is the form submitted.
7. The status panel shows the result (`submitted` or `failed` with the error).

The agent never bypasses CAPTCHAs or security controls. If a page looks interactive (CAPTCHA, login wall, etc.), the application will pause or fail cleanly so you can handle it manually.

## Known Limitations

These are based on what the current automation code actually does — not aspirational behavior. See `lib/automation/` and `worker/` for the implementation.

- **Multi-step / multi-page application forms are not supported.** Field detection (`detectApplicationFields`) inspects only the fields present in the DOM after a single page load, and submission clicks the first submit button and stops. Forms that advance through a wizard — one question per page, "Next" steps, upload-then-next flows like **Workday**, or Greenhouse/Lever flows that need multiple rounds — are not handled. Workday is not even in the detected platform list (`lib/jobs.ts`); a Workday URL is treated as `other` and almost always lands in `missing_profile_info` or `failed`.
- **CAPTCHA / security challenges are not detected or bypassed.** There is no CAPTCHA-specific logic. A challenge typically surfaces either as unanswerable fields (the application pauses at `Needs info` so you can finish it manually) or as a failed submission. Because the current submit path does not verify success after clicking (it waits a few seconds and reports `submitted` optimistically), a page that silently blocks the submission can still be marked `submitted` — the dashboard screenshot feature helps you spot this.
- **Forms rendered inside iframes are not filled.** Field collection uses plain page locators and does not pierce iframes (`frameLocator` is not used), so iframe-based ATS widgets can look like empty forms.
- **Only the uploaded resume is attached as a file.** File-upload fields other than the resume are treated as unanswerable (`missing_profile_info`), and only one file can be attached.
- **Fields with no label, placeholder, or `name` attribute cannot be answered.** They fall back to the field index as their label, become "missing," and pause the application for manual input.
- **Single-page assumptions:** detection and filling are two separate page loads with a fixed 1.5s render wait. Very slow single-page apps (heavy JS) can be detected with zero fields, and fields added by JavaScript *after* detection won't be filled on the submit pass.
- **Submission success is not verified.** After clicking submit there is no URL-change or success-message check, so `submitted` means "the submit button was clicked," not "the employer received it."
- **Retries use a bounded exponential backoff** (3 attempts, 1s/2s/3s) around page load and form submit. An application is only marked `failed` after those retries are exhausted.

## Deployment

### Vercel (web app)

1. Push the repo to GitHub and import it into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `GROQ_API_KEY`, `GROQ_MODEL`, `BROWSER_HEADLESS`, `APP_MODE` as environment variables.
3. Deploy.

> **Note:** Playwright **cannot run on Vercel**. Job discovery, resume upload (which calls Groq), and the app UI work on Vercel, but the actual form-filling automation must run on your own machine/server via `npm run worker`.

### Worker (any Node host with Chromium)

Run `npm run worker` on a machine with the `SUPABASE_SERVICE_ROLE_KEY` set and `npx playwright install chromium` completed. It polls `job_applications` and processes the queue.

## Cost & privacy

- **Free:** Next.js, Supabase free tier, Groq free tier, Playwright, Remotive, Jobicy, Findwork.
- **No paid APIs are required.** Findwork needs a free account token; without it that source is simply disabled.
- **Privacy:** resume parsing and cover-letter generation send your profile and resume text to the Groq API for processing. Resume files live in your own Supabase Storage bucket.
- **Demo billing:** `APP_MODE=demo` keeps billing fully offline. If you later wire up real payments, replace the demo routes under `app/api/subscription/` and `lib/billing/demo.ts`.

## Troubleshooting

- **"The Groq API is unavailable" or "GROQ_API_KEY is missing or invalid"** — add a valid `GROQ_API_KEY` from [console.groq.com](https://console.groq.com) to your environment, and check that `GROQ_MODEL` is a model Groq supports (default `llama-3.3-70b-versatile`).
- **"Playwright browsers are not installed"** — run `npx playwright install chromium`.
- **Resume upload fails on the bucket** — create the `resumes` bucket in Supabase Storage or provide `SUPABASE_SERVICE_ROLE_KEY` so the app can create it.
- **No jobs appear** — check that the sources are selected and that the fetch error banner (if any) explains the issue. Findwork requires `FINDWORK_API_TOKEN` to be set.
- **Applications stay queued** — make sure `npm run worker` is running with `SUPABASE_SERVICE_ROLE_KEY` set.

## Development

```bash
npm run lint      # ESLint
npm run build     # Next.js production build
npm test          # Vitest unit tests
npm run worker    # Local automation worker
```

## Project layout

```
app/                    Next.js app router (pages + API routes)
components/dashboard/   Dashboard UI (jobs, applications, billing, profile, resume)
lib/                    Shared logic (config, AI, jobs, automation, billing, supabase)
lib/ai/                 Groq client + resume parsing
lib/jobs/               Free job source providers + normalization
lib/automation/         Playwright field detection/filling + answer heuristics
worker/                 Local background worker (queue polling + automation)
supabase/migrations/    Database schema + RLS
```
