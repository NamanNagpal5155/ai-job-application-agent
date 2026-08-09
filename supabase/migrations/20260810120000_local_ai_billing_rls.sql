-- Local AI + demo billing support
-- Adds confirmation-gated application fields and RLS coverage for usage/billing writes.

ALTER TABLE public.job_applications
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS answered_fields JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Usage and billing rows are written by the apply route and the demo-billing
-- activation route. Add INSERT/UPDATE policies so the authenticated user client
-- can manage its own rows (admin client is still used as a fallback).

DROP POLICY IF EXISTS "Users can insert own usage" ON public.subscription_usage;
CREATE POLICY "Users can insert own usage"
  ON public.subscription_usage FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own usage" ON public.subscription_usage;
CREATE POLICY "Users can update own usage"
  ON public.subscription_usage FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own billing history" ON public.subscription_billing;
CREATE POLICY "Users can insert own billing history"
  ON public.subscription_billing FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own billing history" ON public.subscription_billing;
CREATE POLICY "Users can update own billing history"
  ON public.subscription_billing FOR UPDATE
  USING (auth.uid() = user_id);
