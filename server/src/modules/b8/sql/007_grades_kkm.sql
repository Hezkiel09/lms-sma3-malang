-- 007: KKM per mata pelajaran untuk halaman nilai orang tua/siswa.
-- Jalankan sekali di Supabase SQL Editor. Aman dijalankan berulang.

alter table master.subjects
  add column if not exists kkm numeric not null default 75;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'subjects_kkm_check') then
    alter table master.subjects
      add constraint subjects_kkm_check check (kkm >= 0 and kkm <= 100);
  end if;
end $$;

-- Pastikan data lama ikut terisi (default kolom hanya untuk baris baru).
update master.subjects
   set kkm = 75
 where kkm is null;

notify pgrst, 'reload schema';
