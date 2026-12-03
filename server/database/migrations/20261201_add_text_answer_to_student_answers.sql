ALTER TABLE b6.student_answers
  ADD COLUMN IF NOT EXISTS text_answer text;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'b6'
      AND table_name = 'student_answers'
      AND column_name = 'answer_text'
  ) THEN
    EXECUTE '
      UPDATE b6.student_answers
      SET text_answer = answer_text
      WHERE text_answer IS NULL
    ';
  END IF;
END
$$;

NOTIFY pgrst, 'reload schema';
