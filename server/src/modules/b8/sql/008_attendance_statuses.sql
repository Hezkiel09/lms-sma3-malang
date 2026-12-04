-- 008: Tambah status presensi "Bolos" dan "Dispensasi".
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan berulang.
--
-- - Nilai lama (hadir/izin/sakit/alpha) tetap dipertahankan.
-- - "alpha" tetap jadi nilai internal untuk Alfa.
-- - Constraint lama dicari berdasarkan definisinya, jadi tetap kena
--   walau namanya berbeda dari yang dibuat di 001_b8_additions.sql.

do $$
declare
  c record;
begin
  for c in
    select conname
      from pg_constraint
     where conrelid = 'b8.attendances'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%status%'
       and pg_get_constraintdef(oid) ilike '%hadir%'
  loop
    execute format('alter table b8.attendances drop constraint %I', c.conname);
  end loop;
end $$;

alter table b8.attendances
  add constraint attendances_status_check
  check (
    status is null
    or status = any (array['hadir', 'izin', 'sakit', 'alpha', 'bolos', 'dispensasi'])
  );

notify pgrst, 'reload schema';
