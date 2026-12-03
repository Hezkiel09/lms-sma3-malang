-- Master Tahun Ajaran untuk schema master. Jalankan setelah master.courses tersedia.
CREATE SCHEMA IF NOT EXISTS master;

CREATE TABLE IF NOT EXISTS master.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Lengkapi kolom bila tabel pernah dibuat dari versi awal migration ini.
ALTER TABLE master.academic_years
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION master.set_academic_year_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academic_years_set_updated_at ON master.academic_years;
CREATE TRIGGER academic_years_set_updated_at
  BEFORE UPDATE ON master.academic_years
  FOR EACH ROW EXECUTE FUNCTION master.set_academic_year_updated_at();

-- Pertahankan periode yang sudah dipakai oleh assignment lama.
INSERT INTO master.academic_years (name)
SELECT DISTINCT btrim(academic_year)
FROM master.courses
WHERE academic_year IS NOT NULL AND btrim(academic_year) <> ''
ON CONFLICT (name) DO NOTHING;

-- Ikat course ke master tanpa menggagalkan pemasangan migration jika database lama
-- memiliki nilai legacy yang belum masuk master. Semua penulisan baru divalidasi.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'courses_academic_year_fkey'
      AND conrelid = 'master.courses'::regclass
  ) THEN
    ALTER TABLE master.courses
      ADD CONSTRAINT courses_academic_year_fkey
      FOREIGN KEY (academic_year)
      REFERENCES master.academic_years(name)
      ON UPDATE CASCADE
      ON DELETE RESTRICT
      NOT VALID;
  END IF;
END $$;

-- Tegakkan keunikan kelas + mapel + periode, tanpa bergantung pada guru pemilik.
DO $$
BEGIN
  DROP INDEX IF EXISTS master.courses_teacher_assignment_period_uidx;
  IF NOT EXISTS (
    SELECT 1
    FROM master.courses
    WHERE class_id IS NOT NULL
      AND subject_id IS NOT NULL
      AND academic_year IS NOT NULL
      AND semester IS NOT NULL
    GROUP BY class_id, subject_id, academic_year, semester
    HAVING COUNT(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS courses_class_subject_period_uidx
      ON master.courses (class_id, subject_id, academic_year, semester);
  ELSE
    RAISE WARNING 'Unique class/subject/period index was not created because duplicate legacy rows exist.';
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
