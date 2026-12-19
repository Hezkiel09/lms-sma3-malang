import test from 'node:test';
import assert from 'node:assert/strict';
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-secret';
const { isAutomaticReminderDue, dispatchAutomaticReminders } = await import('../src/modules/b8/attendance.guru.service.js');
const { supabaseAdmin } = await import('../src/config/supabase.js');
const session = { status: 'open', method: 'siswa', remind_unfilled: true, date: '2026-12-20', opened_at: '2026-12-20T01:00:00Z', remind_after_minutes: 15 };
const schedule = { end_time: '10:00:00' };
test('pengingat otomatis hanya berlaku setelah interval saat sesi masih terbuka', () => {
  assert.equal(isAutomaticReminderDue(session, schedule, new Date('2026-12-20T01:14:59Z')), false);
  assert.equal(isAutomaticReminderDue(session, schedule, new Date('2026-12-20T01:15:00Z')), true);
  assert.equal(isAutomaticReminderDue(session, schedule, new Date('2026-12-20T03:00:00Z')), false);
  assert.equal(isAutomaticReminderDue({ ...session, auto_reminded_at: '2026-12-20T01:15:00Z' }, schedule, new Date('2026-12-20T01:20:00Z')), false);
  assert.equal(isAutomaticReminderDue({ ...session, remind_unfilled: false }, schedule, new Date('2026-12-20T01:20:00Z')), false);
  assert.equal(isAutomaticReminderDue({ ...session, method: 'manual' }, schedule, new Date('2026-12-20T01:20:00Z')), false);
});
test('sesi terjadwal dihitung dari waktu pembukaannya, bukan waktu dibuat', () => {
  const scheduled = { ...session, opens_at: '2026-12-20T01:30:00Z' };
  assert.equal(isAutomaticReminderDue(scheduled, schedule, new Date('2026-12-20T01:40:00Z')), false);
  assert.equal(isAutomaticReminderDue(scheduled, schedule, new Date('2026-12-20T01:45:00Z')), true);
});
test('scheduler mengirim ke siswa yang belum mengisi satu kali', async () => {
  const original = supabaseAdmin.schema;
  const tables = {
    'b8.attendance_sessions': [{ ...session, id: 'session', schedule_id: 'schedule', auto_reminded_at: null }],
    'b8.attendances': [{ session_id: 'session', student_id: 's1', recorded_at: null }, { session_id: 'session', student_id: 's2', recorded_at: '2026-12-20T01:05:00Z' }],
    'b8.notifications': [],
    'master.students': [{ id: 's1', user_id: 'user1' }, { id: 's2', user_id: 'user2' }],
    'master.schedules': [{ id: 'schedule', subject_id: 'subject', end_time: '10:00:00' }],
    'master.subjects': [{ id: 'subject', name: 'Informatika' }],
  };
  supabaseAdmin.schema = (schema) => ({ from(table) {
    const filters = []; let operation = 'select'; let payload;
    const q = {
      select() { return q; }, eq(k, v) { filters.push((row) => row[k] === v); return q; },
      is(k, v) { filters.push((row) => (row[k] ?? null) === v); return q; },
      in(k, v) { filters.push((row) => v.includes(row[k])); return q; },
      update(value) { operation = 'update'; payload = value; return q; },
      insert(value) { operation = 'insert'; payload = value; return q; },
      maybeSingle() { return Promise.resolve({ data: (tables[`${schema}.${table}`] || []).find((r) => filters.every((f) => f(r))) || null, error: null }); },
      then(resolve, reject) {
        const list = tables[`${schema}.${table}`];
        if (operation === 'insert') { list.push(...payload); return Promise.resolve({ data: null, error: null }).then(resolve, reject); }
        const selected = list.filter((r) => filters.every((f) => f(r)));
        if (operation === 'update') selected.forEach((r) => Object.assign(r, payload));
        return Promise.resolve({ data: selected, error: null }).then(resolve, reject);
      },
    }; return q;
  } });
  try {
    const now = new Date('2026-12-20T01:20:00Z');
    assert.equal((await dispatchAutomaticReminders(now)).notified, 1);
    assert.equal((await dispatchAutomaticReminders(now)).notified, 0);
    assert.equal(tables['b8.notifications'].length, 1);
    assert.equal(tables['b8.notifications'][0].user_id, 'user1');
  } finally { supabaseAdmin.schema = original; }
});
