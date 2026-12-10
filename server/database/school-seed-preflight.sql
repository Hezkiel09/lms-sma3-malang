-- Pemeriksaan baca-saja sebelum seeder data sekolah disusun/dijalankan.
-- Jalankan di Supabase SQL Editor; tidak menambah atau mengubah data.
-- Hasilnya menggambarkan database tujuan, bukan kelengkapan data CSV.

WITH required(schema_name, table_name, column_name) AS (
  VALUES
    ('master', 'users', 'id'), ('master', 'users', 'role'),
    ('master', 'teachers', 'user_id'), ('master', 'teachers', 'nip'),
    ('master', 'parents', 'user_id'), ('master', 'students', 'parent_id'),
    ('master', 'students', 'class_id'), ('master', 'students', 'nis'),
    ('master', 'classes', 'homeroom_teacher_id'),
    ('master', 'subjects', 'name'), ('master', 'subjects', 'kkm'),
    ('master', 'academic_years', 'name'),
    ('master', 'courses', 'academic_year_id'),
    ('master', 'courses', 'teacher_id'),
    ('master', 'student_courses', 'student_id'),
    ('master', 'student_courses', 'course_id'),
    ('master', 'schedules', 'start_time'), ('master', 'schedules', 'end_time'),
    ('b5', 'materials', 'section_id'), ('b5', 'assignments', 'course_id'),
    ('b6', 'quizzes', 'id'), ('b8', 'attendance_sessions', 'schedule_id'),
    ('public', 'forums', 'course_id'), ('public', 'forums', 'class_id'),
    ('public', 'b7_chat_conversations', 'class_id')
)
SELECT r.schema_name, r.table_name, r.column_name,
       EXISTS (
         SELECT 1 FROM information_schema.columns c
         WHERE c.table_schema = r.schema_name AND c.table_name = r.table_name
           AND c.column_name = r.column_name
       ) AS column_available
FROM required r
ORDER BY r.schema_name, r.table_name, r.column_name;

-- Gunakan untuk mendeteksi data ganda yang dapat merusak relasi atau .maybeSingle().
SELECT 'student_courses: siswa + course' AS pemeriksaan, COUNT(*) AS kelompok_duplikat
FROM (SELECT student_id, course_id FROM master.student_courses
      GROUP BY student_id, course_id HAVING COUNT(*) > 1) d
UNION ALL
SELECT 'courses: kelas + mapel + tahun + semester', COUNT(*)
FROM (SELECT class_id, subject_id, academic_year_id, semester FROM master.courses
      GROUP BY class_id, subject_id, academic_year_id, semester HAVING COUNT(*) > 1) d
UNION ALL
SELECT 'parents: akun pengguna', COUNT(*)
FROM (SELECT user_id FROM master.parents WHERE user_id IS NOT NULL
      GROUP BY user_id HAVING COUNT(*) > 1) d;

SELECT role, COUNT(*) AS jumlah FROM master.users GROUP BY role ORDER BY role;

-- Ringkasan RLS; kebijakan tetap perlu ditinjau bersama pemeriksaan backend.
SELECT n.nspname AS schema_name, c.relname AS table_name, c.relrowsecurity AS rls_enabled,
       COUNT(p.polname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policy p ON p.polrelid = c.oid
WHERE (n.nspname IN ('master', 'b5', 'b6', 'b8')
   OR (n.nspname = 'public' AND c.relname IN ('forums', 'b7_chat_conversations', 'b7_chat_participants', 'b7_chat_messages')))
  AND c.relkind IN ('r', 'p')
GROUP BY n.nspname, c.relname, c.relrowsecurity
ORDER BY n.nspname, c.relname;
