-- Automation hardening:
--  - failure_screenshot_path: where the worker stores a full-page PNG when a form-fill/submit fails
--  - cover_letter: AI-generated letter attached during form filling
--  - job_url on job_applications + UNIQUE (user_id, job_url): one application per posting per user
--  - failure-screenshots storage bucket + read policy

ALTER TABLE public.job_applications
  ADD COLUMN IF NOT EXISTS failure_screenshot_path TEXT,
  ADD COLUMN IF NOT EXISTS cover_letter TEXT,
  ADD COLUMN IF NOT EXISTS job_url TEXT;

-- Backfill job_url from the jobs table so every row is covered by the unique index.
UPDATE public.job_applications ja
  SET job_url = j.job_url
  FROM public.jobs j
  WHERE ja.job_id = j.id
    AND ja.job_url IS NULL;

-- Collapse any pre-existing duplicate rows (keep the newest per user + url) so the
-- unique index below can be created cleanly.
DELETE FROM public.job_applications a
  USING public.job_applications b
  WHERE a.user_id = b.user_id
    AND a.job_url = b.job_url
    AND a.id <> b.id
    AND a.created_at < b.created_at;

-- Race-condition guard: one application row per user per posting URL.
CREATE UNIQUE INDEX IF NOT EXISTS job_applications_user_job_url_key
  ON public.job_applications (user_id, job_url);

-- Failure screenshot storage (private; shown in the dashboard via signed URLs).
INSERT INTO storage.buckets (id, name, public)
VALUES ('failure-screenshots', 'failure-screenshots', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can read own failure screenshots"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'failure-screenshots' AND auth.uid() = owner);
