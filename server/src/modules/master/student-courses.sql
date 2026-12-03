-- Enrollment siswa menunjuk ke course yang sudah terikat ke class + subject + teacher + periode.
CREATE TABLE IF NOT EXISTS master.student_courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES master.students(id) ON DELETE CASCADE,
  course_id uuid NOT NULL REFERENCES master.courses(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_courses_student_course_key UNIQUE (student_id, course_id)
);

NOTIFY pgrst, 'reload schema';
