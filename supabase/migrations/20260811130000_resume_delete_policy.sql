-- Allow users to delete their own resume rows, matching the existing
-- SELECT/INSERT/UPDATE policies on public.resumes.
DROP POLICY IF EXISTS "Users can delete own resumes" ON public.resumes;
CREATE POLICY "Users can delete own resumes"
  ON public.resumes FOR DELETE
  USING (auth.uid() = user_id);
