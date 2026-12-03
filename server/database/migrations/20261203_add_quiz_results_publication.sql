ALTER TABLE b6.quizzes
  ADD COLUMN IF NOT EXISTS results_published_at timestamptz;

NOTIFY pgrst, 'reload schema';
