-- Required by the B8 scheduled-opening dispatcher.
alter table b8.attendance_sessions
  add column if not exists opens_at timestamptz,
  add column if not exists open_notified_at timestamptz,
  add column if not exists auto_reminded_at timestamptz;
notify pgrst, 'reload schema';
