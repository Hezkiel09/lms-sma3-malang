-- Aktifkan periode untuk uji coba data sekolah 2026/2027.
-- Jalankan secara terpisah di Supabase SQL Editor ketika siap melakukan impor.
-- Efek: tahun aktif sebelumnya dinonaktifkan; data tahun lain tidak dihapus.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM master.academic_years WHERE name = '2026/2027') THEN
    RAISE EXCEPTION 'Tahun ajaran 2026/2027 belum ada; proses dibatalkan.';
  END IF;
END $$;
UPDATE master.academic_years SET is_active = false, updated_at = now()
WHERE is_active AND name <> '2026/2027';
UPDATE master.academic_years SET is_active = true, updated_at = now()
WHERE name = '2026/2027' AND NOT is_active;
COMMIT;
