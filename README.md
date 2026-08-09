# AI Job Application Agent

A privacy-first, local-first AI job application agent. It discovers jobs from free/public sources, analyzes and fills application forms with your profile and resume, and always pauses for **your explicit confirmation** before submitting anything.

Built with **Next.js + Supabase** for the web app and **local tooling** (Ollama + Playwright) for AI and browser automation. There are **no mandatory paid APIs** — no Brave Search, no Stripe, no Browserbase, no OpenAI/Anthropic/Gemini, no Inngest cloud.

## Features

- **Job discovery** from free public APIs (Remotive, Jobicy, and optionally Findwork) — no paid search API required.
- **Match scoring** — every listing is scored against your role, skills, location, and job-type preferences.
- **Resume parsing** — upload a PDF/DOCX/TXT resume and the **local Ollama** model extracts your profile data. Nothing is sent to a third party.
- **AI-assisted applications** — a **local Playwright** browser detects the form fields, fills them from your profile, and attaches your resume.
- **Explicit confirmation gates** — the agent never submits silently:
  1. You consent before the agent starts.
  2. The agent fills the form and pauses.
  3. You review and **confirm the final submission**.
- **Application tracking** — a live status panel from `queued` → field detection → missing info → filling → `pending_confirmation` → `submitted`.
- **Demo billing** — Free / Pro / Unlimited plans with daily AI-apply limits. Payments are disabled; upgrading activates a demo plan instantly with no charges.
- **Supabase auth + storage + RLS** — per-user data isolation on every table.

## Architecture

```
┌─────────────────────────────┐        ┌──────────────────────────────┐
│  Next.js web app (Vercel)   │        │  Local worker (npm run worker)│
│  ─────────────────────────  │        │  ───────────────────────────  │
│  Jobs page / Saved / Resume │        │  Polls job_applications via   │
│  Profile / Billing / Status │        │  Supabase admin client        │
│  ─────────────────────────  │        │                               │
│  API routes: /api/jobs,     │  DB    │  · Field detection (Playwright)│
│  /api/applications,         │◄──────►│  · Form filling (Playwright)  │
│  /api/resume/upload,        │        │  · Final submit after confirm │
│  /api/subscription/*        │        │  · Resume parsing (Ollama)    │
└─────────────────────────────┘        └──────────────────────────────┘
         │  Supabase (auth, storage, Postgres + RLS)
         ▼
   Ollama (localhost:11434) + Playwright Chromium (local)
```

The web app, the database, and the worker all talk to the same Supabase project. The **worker must run on a machine with Playwright installed** (it drives a real browser) — it cannot run on Vercel. The web app itself can be deployed to Vercel for the UI/API; background automation happens locally or on your own server.

## Tech stack

| Concern        | Choice                                                            |
| -------------- | ----------------------------------------------------------------- |
| Web framework  | Next.js 16 (App Router), React 19, TypeScript                     |
| UI             | Tailwind CSS v4, shadcn/ui                                        |
| Database/Auth  | Supabase (Postgres, Auth, Storage, RLS)                           |
| Local AI       | Ollama (`OLLAMA_MODEL`, default `qwen2.5:7b`)                     |
| Automation     | Playwright (`chromium`)                                           |
| Job sources    | Remotive, Jobicy (free) + optional Findwork (free token)          |
| Billing        | Demo billing (no payment processing)                              |
| Worker         | Node `tsx` polling worker                                         |
| Tests          | Vitest                                                            |

## Local setup

### Prerequisites

- Node.js 20+ (built against 22)
- [Ollama](https://ollama.com) running locally with a model pulled:
  ```bash
  ollama pull qwen2.5:7b
  ```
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
| `OLLAMA_BASE_URL`                   | Default `http://localhost:11434`                   |
| `OLLAMA_MODEL`                      | Default `qwen2.5:7b`                               |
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

## Deployment

### Vercel (web app)

1. Push the repo to GitHub and import it into Vercel.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `BROWSER_HEADLESS`, `APP_MODE` as environment variables.
3. Deploy.

> **Note:** Ollama and Playwright **cannot run on Vercel**. Job discovery, resume upload (which calls local Ollama), and the app UI work on Vercel, but the actual form-filling automation must run on your own machine/server via `npm run worker`.

### Worker (any Node host with Chromium)

Run `npm run worker` on a machine with the `SUPABASE_SERVICE_ROLE_KEY` set and `npx playwright install chromium` completed. It polls `job_applications` and processes the queue.

## Cost & privacy

- **Free:** Next.js, Supabase free tier, Ollama, Playwright, Remotive, Jobicy, Findwork.
- **No paid APIs are required.** Findwork needs a free account token; without it that source is simply disabled.
- **Privacy:** resume parsing and form interpretation happen locally against your Ollama instance. Resume files live in your own Supabase Storage bucket.
- **Demo billing:** `APP_MODE=demo` keeps billing fully offline. If you later wire up real payments, replace the demo routes under `app/api/subscription/` and `lib/billing/demo.ts`.

## Troubleshooting

- **"Local AI service is unavailable"** — Ollama isn't running or the model isn't installed. Start Ollama and run `ollama pull qwen2.5:7b`.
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
lib/ai/                 Ollama client + resume parsing
lib/jobs/               Free job source providers + normalization
lib/automation/         Playwright field detection/filling + answer heuristics
worker/                 Local background worker (queue polling + automation)
supabase/migrations/    Database schema + RLS
```
