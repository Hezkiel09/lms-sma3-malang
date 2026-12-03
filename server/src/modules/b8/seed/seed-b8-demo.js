// Seed demo B8 (ringkas & terintegrasi).
//   npm run seed:b8:demo         -> isi data
//   npm run seed:b8:demo:live    -> + slot "Bimbingan Wali Kelas" pada jam WIB sekarang
//   npm run seed:b8:demo:clean   -> hapus semua data demo (termasuk demo versi lama)
// Prasyarat: sql/005_demo_requirements.sql sudah dijalankan. Password semua akun: Demo1234!
try { process.loadEnvFile(new URL('../../../../.env', import.meta.url)); } catch { /* .env opsional */ }
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !KEY) {
  console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diisi di .env');
  process.exit(1);
}
const sb = createClient(SUPABASE_URL, KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const PASSWORD = 'Demo1234!';
const args = process.argv.slice(2);
const LIVE = args.includes('--live');
const CLEAN = args.includes('--clean');
const HISTORY_DAYS = 10; // hari sekolah ke belakang

// ------------------------------------------------------------ data tetap
const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const SLOTS = [['07:00', '08:30'], ['08:45', '10:15'], ['10:30', '12:00'], ['12:45', '14:15']];

const TEACHERS = {
  budi: { email: 'guru.budi@example.com', name: 'Budi Santoso, S.Pd', nip: 'DEMO-NIP-1', subjects: ['Matematika', 'Fisika'] },
  sari: { email: 'guru.sari@example.com', name: 'Sari Wulandari, S.Pd', nip: 'DEMO-NIP-2', subjects: ['Bahasa Indonesia', 'Biologi'] },
};
const CLASSES = {
  ipa1: { name: 'X IPA 1', homeroom: 'budi' },
  ipa2: { name: 'X IPA 2', homeroom: 'sari' },
};
const PARENTS = {
  yusuf: { email: 'ortu.farhan@example.com', name: 'Yusuf Hidayat' },
  rina: { email: 'ortu.nadia@example.com', name: 'Rina Kusuma' },
  heru: { email: 'ortu.rafi@example.com', name: 'Heru Prasetyo' },
  dewi: { email: 'ortu.salsa@example.com', name: 'Dewi Lestari' },
};
// off = pola ketidakhadiran: hari-sekolah-ke-belakang (1 = kemarin) -> status; 'first' = hanya sesi pertama hari itu
const STUDENTS = {
  farhan: { email: 'siswa.farhan@example.com', name: 'Farhan Maulana Yusuf', nis: '2026201', cls: 'ipa2', parent: 'yusuf',
    off: { 3: 'sakit', 6: ['izin', 'first'], 8: ['alpha', 'first'] }, base: 82 },
  salsa: { email: 'siswa.salsa@example.com', name: 'Salsabila Putri', nis: '2026202', cls: 'ipa2', parent: 'dewi',
    off: {}, base: 90 },
  nadia: { email: 'siswa.nadia@example.com', name: 'Nadia Kusuma', nis: '2026101', cls: 'ipa1', parent: 'rina',
    off: { 5: 'sakit' }, base: 88 },
  rafi: { email: 'siswa.rafi@example.com', name: 'Rafi Prasetyo', nis: '2026102', cls: 'ipa1', parent: 'heru',
    off: { 2: 'alpha', 4: 'alpha', 7: 'izin', 9: 'alpha' }, base: 68 }, // < 80% -> memicu peringatan
};
const EMAILS = [
  ...Object.values(TEACHERS), ...Object.values(PARENTS), ...Object.values(STUDENTS),
].map((x) => x.email);
// email demo versi lama ikut dibersihkan
const OLD_EMAILS = [
  'guru.budi', 'guru.sari', 'guru.rudi', 'guru.dewi', 'guru.agus', 'guru.ani', 'guru.eko',
  ...['farhan', 'nadia', 'rafi', 'salsa', 'dimas', 'putri', 'bagas', 'citra', 'andre', 'laras', 'gilang', 'maya'].flatMap((n) => [`siswa.${n}`, `ortu.${n}`]),
].map((e) => `${e}@example.com`);
const ALL_EMAILS = [...new Set([...EMAILS, ...OLD_EMAILS])];

// ------------------------------------------------------------ helper db
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data; };

async function ensureAuthUser(email) {
  const { data, error } = await sb.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (!error) return data.user.id;
  for (let page = 1; ; page++) {
    const { data: list, error: e2 } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (e2) throw e2;
    const found = list.users.find((u) => u.email === email);
    if (found) {
      await sb.auth.admin.updateUserById(found.id, { password: PASSWORD, email_confirm: true });
      return found.id;
    }
    if (list.users.length < 200) break;
  }
  throw error;
}

async function findOrCreate(schema, table, match, row = {}) {
  let q = sb.schema(schema).from(table).select('id');
  for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
  const found = must(await q.limit(1), `${schema}.${table} select`);
  if (found.length) {
    if (Object.keys(row).length) must(await sb.schema(schema).from(table).update(row).eq('id', found[0].id), `${schema}.${table} update`);
    return found[0].id;
  }
  const d = must(await sb.schema(schema).from(table).insert({ ...match, ...row }).select('id').single(), `${schema}.${table} insert`);
  return d.id;
}

async function makeUser(email, role, name) {
  const id = await ensureAuthUser(email);
  await findOrCreate('master', 'users', { id }, { name, email, role });
  return id;
}

// ------------------------------------------------------------ waktu (WIB)
const pad = (n) => String(n).padStart(2, '0');
const wibNow = () => new Date(Date.now() + 7 * 3600e3); // getUTC* = jam dinding WIB
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const wibIso = (date, hhmm) => `${date}T${hhmm}:00+07:00`;
const hhmm = (d) => `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
const DAY_NAME = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function pastSchoolDays(n) {
  const out = [];
  const d = wibNow();
  d.setUTCHours(0, 0, 0, 0);
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() - 1);
    const dow = d.getUTCDay();
    if (dow >= 1 && dow <= 5) out.push({ date: ymd(d), day: DAY_NAME[dow] }); // index 0 = kemarin (1)
  }
  return out;
}
const addMin = (t, m) => { const [h, mi] = t.split(':').map(Number); const x = h * 60 + mi + m; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };

// ------------------------------------------------------------ clean
async function clean() {
  const { data: users } = await sb.schema('master').from('users').select('id').in('email', ALL_EMAILS);
  const uids = (users ?? []).map((u) => u.id);
  const sel = async (t, col, vals) => (vals.length ? must(await sb.schema('master').from(t).select(t === 'students' ? 'id, class_id' : 'id').in(col, vals), t) : []);
  const teachers = await sel('teachers', 'user_id', uids);
  const parents = await sel('parents', 'user_id', uids);
  const students = await sel('students', 'user_id', uids);
  const tIds = teachers.map((x) => x.id), pIds = parents.map((x) => x.id), sIds = students.map((x) => x.id);
  const cIds = [...new Set(students.map((x) => x.class_id).filter(Boolean))];

  const del = async (schema, table, col, vals) => { if (vals.length) must(await sb.schema(schema).from(table).delete().in(col, vals), `${table} delete`); };
  const byTeacher = tIds.length ? must(await sb.schema('master').from('schedules').select('id').in('teacher_id', tIds), 'schedules') : [];
  const byClass = cIds.length ? must(await sb.schema('master').from('schedules').select('id').in('class_id', cIds), 'schedules') : [];
  const scheds = [...new Map([...byTeacher, ...byClass].map((x) => [x.id, x])).values()];
  const schedIds = scheds.map((x) => x.id);
  const sess = schedIds.length ? must(await sb.schema('b8').from('attendance_sessions').select('id').in('schedule_id', schedIds), 'sessions') : [];
  const sessIds = sess.map((x) => x.id);

  await del('b8', 'attendances', 'session_id', sessIds);
  await del('b8', 'attendances', 'student_id', sIds);
  await del('b8', 'attendance_sessions', 'id', sessIds);
  await del('b8', 'general_grades', 'student_id', sIds);
  await del('b8', 'parent_teacher_chats', 'parent_id', pIds);
  await del('b8', 'parent_teacher_chats', 'teacher_id', tIds);
  await del('b8', 'notifications', 'user_id', uids);
  await del('b8', 'push_subscriptions', 'user_id', uids);
  await del('b8', 'reports', 'user_id', uids);
  await del('master', 'schedules', 'id', schedIds);
  await del('master', 'students', 'id', sIds);
  await del('master', 'parents', 'id', pIds);
  if (cIds.length) must(await sb.schema('master').from('classes').update({ homeroom_teacher_id: null }).in('id', cIds), 'classes unlink');
  await del('master', 'teachers', 'id', tIds);
  await del('master', 'classes', 'id', cIds);
  await del('master', 'users', 'id', uids);
  for (const id of uids) await sb.auth.admin.deleteUser(id);
  console.log(`Bersih: ${uids.length} akun, ${sIds.length} siswa, ${sessIds.length} sesi presensi.`);
}

// ------------------------------------------------------------ seed
async function seed() {
  // akun + profil
  const uid = {};
  for (const [k, t] of Object.entries(TEACHERS)) uid[k] = await makeUser(t.email, 'teacher', t.name);
  for (const [k, p] of Object.entries(PARENTS)) uid[k] = await makeUser(p.email, 'parent', p.name);
  for (const [k, s] of Object.entries(STUDENTS)) uid[k] = await makeUser(s.email, 'student', s.name);

  const teacherId = {};
  for (const [k, t] of Object.entries(TEACHERS)) teacherId[k] = await findOrCreate('master', 'teachers', { user_id: uid[k] }, { name: t.name, nip: t.nip });
  const parentId = {};
  for (const [k, p] of Object.entries(PARENTS)) parentId[k] = await findOrCreate('master', 'parents', { user_id: uid[k] }, { name: p.name });

  const classId = {};
  for (const [k, c] of Object.entries(CLASSES)) {
    classId[k] = await findOrCreate('master', 'classes', { name: c.name }, { level: 'X', major: 'IPA', homeroom_teacher_id: teacherId[c.homeroom] });
  }
  const subjectId = {};
  for (const n of ['Matematika', 'Fisika', 'Bahasa Indonesia', 'Biologi']) subjectId[n] = await findOrCreate('master', 'subjects', { name: n });

  const studentId = {};
  for (const [k, s] of Object.entries(STUDENTS)) {
    studentId[k] = await findOrCreate('master', 'students', { nis: s.nis }, { user_id: uid[k], name: s.name, class_id: classId[s.cls], parent_id: parentId[s.parent] });
  }

  // jadwal penuh Senin-Jumat: 4 slot/hari/kelas; dua kelas selalu diajar guru berbeda pada slot yang sama
  const schedules = []; // {id, cls, day, subject, teacher, start, end}
  for (let d = 0; d < DAYS.length; d++) {
    for (let s = 0; s < SLOTS.length; s++) {
      const [start, end] = SLOTS[s];
      const pair = (s + d) % 2 === 0 ? ['budi', 'sari'] : ['sari', 'budi']; // [ipa1, ipa2]
      const turn = Math.floor((s + d * SLOTS.length) / 2); // rotasi mapel tiap guru
      for (const [ci, cls] of ['ipa1', 'ipa2'].entries()) {
        const t = pair[ci];
        const subj = TEACHERS[t].subjects[(turn + ci) % 2];
        const id = await findOrCreate('master', 'schedules',
          { class_id: classId[cls], subject_id: subjectId[subj], teacher_id: teacherId[t], day: DAYS[d] },
          { start_time: start, end_time: end });
        schedules.push({ id, cls, day: DAYS[d], subject: subj, teacher: t, start, end });
      }
    }
  }

  // riwayat presensi: sesi tertutup tiap hari sekolah lampau
  const history = pastSchoolDays(HISTORY_DAYS);
  let nSess = 0, nAtt = 0;
  for (const [i, h] of history.entries()) {
    const ago = i + 1;
    const daySched = schedules.filter((x) => x.day === h.day).sort((a, b) => a.start.localeCompare(b.start));
    for (const sc of daySched) {
      const first = !daySched.some((o) => o.cls === sc.cls && o.start < sc.start);
      const sessionRow = must(await sb.schema('b8').from('attendance_sessions').upsert({
        schedule_id: sc.id, date: h.date, opened_by: teacherId[sc.teacher], status: 'closed',
        opened_at: wibIso(h.date, sc.start), closed_at: wibIso(h.date, sc.end),
      }, { onConflict: 'schedule_id,date' }).select('id').single(), 'session');
      nSess++;
      const rows = [];
      for (const [k, s] of Object.entries(STUDENTS).filter(([, v]) => v.cls === sc.cls)) {
        let status = 'hadir';
        const o = s.off[ago];
        if (o) {
          if (Array.isArray(o)) { if (first) status = o[0]; } else status = o;
        }
        rows.push({
          session_id: sessionRow.id, student_id: studentId[k], status, date: h.date,
          recorded_at: status === 'alpha' ? null : wibIso(h.date, addMin(sc.start, status === 'hadir' ? 3 : 0)),
          source: 'siswa',
          ...(status === 'alpha' ? { source: 'guru' } : {}),
        });
      }
      must(await sb.schema('b8').from('attendances').upsert(rows, { onConflict: 'session_id,student_id' }), 'attendances');
      nAtt += rows.length;
    }
  }

  // nilai harian (konsisten: guru = pengajar mapel itu di kelas siswa)
  const gradeRows = [];
  const TYPES = ['tugas', 'tugas', 'ulangan', 'uts'];
  for (const [k, s] of Object.entries(STUDENTS)) {
    const subs = [...new Map(schedules.filter((x) => x.cls === s.cls).map((x) => [x.subject, x])).values()];
    subs.forEach((sc, si) => {
      TYPES.forEach((type, ti) => {
        const wave = ((si * 5 + ti * 3 + s.nis.length * 2 + Number(s.nis.slice(-1))) % 9) - 4; // -4..+4, deterministik
        const score = Math.max(40, Math.min(100, s.base + wave * 2 + (si % 2 ? 3 : -2)));
        const day = history[Math.min(history.length - 1, 2 + ti * 2 + (si % 2))].date;
        gradeRows.push({ student_id: studentId[k], subject_id: subjectId[sc.subject], teacher_id: teacherId[sc.teacher], type, score, date: day });
      });
    });
  }
  // hapus nilai lama siswa demo lalu isi ulang agar tidak dobel
  must(await sb.schema('b8').from('general_grades').delete().in('student_id', Object.values(studentId)), 'grades reset');
  must(await sb.schema('b8').from('general_grades').insert(gradeRows), 'grades');

  // chat guru <-> ortu (tentang anak masing-masing)
  must(await sb.schema('b8').from('parent_teacher_chats').delete().in('parent_id', Object.values(parentId)), 'chat reset');
  const chats = [];
  const wibStamp = (agoDays, t) => wibIso(history[agoDays - 1].date, t);
  const say = (pk, tk, sender, ago, t, message, is_read = true) =>
    chats.push({ parent_id: parentId[pk], teacher_id: teacherId[tk], sender, message, is_read, created_at: wibStamp(ago, t) });
  // Farhan (X IPA 2, wali kelas Sari)
  say('yusuf', 'sari', 'parent', 3, '08:10', 'Selamat pagi Bu Sari, Farhan hari ini sakit demam dan belum bisa masuk. Mohon izin ya Bu.');
  say('yusuf', 'sari', 'teacher', 3, '08:40', 'Pagi Pak Yusuf, baik, semoga Farhan lekas sembuh. Surat dokter bisa menyusul bila ada.');
  say('yusuf', 'sari', 'parent', 2, '16:20', 'Terima kasih Bu. Bagaimana perkembangan nilai Farhan di Bahasa Indonesia?');
  say('yusuf', 'sari', 'teacher', 1, '10:05', 'Nilai Farhan di Bahasa Indonesia sudah baik Pak, tinggal rutin mengumpulkan tugas.', false);
  say('yusuf', 'budi', 'teacher', 6, '14:30', 'Pak Yusuf, Farhan izin saat pelajaran Matematika kemarin. Materinya bisa dipelajari lewat catatan teman.');
  say('yusuf', 'budi', 'parent', 6, '19:15', 'Baik Pak Budi, terima kasih informasinya.');
  // Salsabila (X IPA 2)
  say('dewi', 'sari', 'teacher', 4, '11:00', 'Bu Dewi, Salsabila aktif sekali di kelas, nilai tugasnya konsisten bagus.');
  say('dewi', 'sari', 'parent', 4, '18:45', 'Alhamdulillah, terima kasih Bu Sari atas kabarnya.', false);
  // Nadia (X IPA 1, wali kelas Budi)
  say('rina', 'budi', 'teacher', 5, '09:00', 'Bu Rina, Nadia sakit hari ini menurut keterangan yang masuk. Mohon kabari bila perlu tugas susulan.');
  say('rina', 'budi', 'parent', 5, '09:30', 'Iya Pak, Nadia demam. Besok insyaAllah masuk lagi.');
  // Rafi (X IPA 1) - kehadiran rendah
  say('heru', 'budi', 'teacher', 2, '13:00', 'Pak Heru, kehadiran Rafi bulan ini di bawah 80%. Bisa kita diskusikan penyebabnya?');
  say('heru', 'budi', 'parent', 2, '20:10', 'Baik Pak, Rafi kemarin ada urusan keluarga. Akan saya ingatkan agar tidak bolos lagi.');
  say('heru', 'budi', 'teacher', 1, '07:30', 'Terima kasih Pak. Mohon dipantau juga tugas Fisikanya ya.', false);
  must(await sb.schema('b8').from('parent_teacher_chats').insert(chats), 'chats');

  // notifikasi ortu & siswa
  must(await sb.schema('b8').from('notifications').delete().in('user_id', Object.keys(uid).map((k) => uid[k])), 'notif reset');
  const notifs = [];
  for (const [k, s] of Object.entries(STUDENTS)) {
    const bad = Object.entries(s.off).sort((a, b) => Number(a[0]) - Number(b[0]));
    for (const [ago, v] of bad) {
      const st = Array.isArray(v) ? v[0] : v;
      const date = history[Number(ago) - 1].date;
      const title = `Presensi ${s.name.split(' ')[0]}: ${st[0].toUpperCase() + st.slice(1)}`;
      notifs.push({ user_id: uid[s.parent], type: 'presensi', title, message: `${s.name} tercatat ${st} pada ${date}.`, data: { student_id: studentId[k], date, status: st }, is_read: Number(ago) > 3 });
    }
    notifs.push({ user_id: uid[k], type: 'nilai', title: 'Nilai baru', message: 'Nilai UTS sudah diinput oleh guru.', data: { student_id: studentId[k] }, is_read: false });
  }
  notifs.push({ user_id: uid.yusuf, type: 'chat', title: 'Pesan baru dari Sari Wulandari, S.Pd', message: 'Nilai Farhan di Bahasa Indonesia sudah baik Pak…', data: { teacher_id: teacherId.sari }, is_read: false });
  notifs.push({ user_id: uid.heru, type: 'chat', title: 'Pesan baru dari Budi Santoso, S.Pd', message: 'Terima kasih Pak. Mohon dipantau juga tugas Fisikanya ya.', data: { teacher_id: teacherId.budi }, is_read: false });
  must(await sb.schema('b8').from('notifications').insert(notifs), 'notifications');

  if (LIVE) await refreshLive(schedules, classId, subjectId, teacherId);

  console.log(`Seed selesai: ${Object.keys(TEACHERS).length} guru, ${Object.keys(CLASSES).length} kelas, ${Object.keys(STUDENTS).length} siswa, ${Object.keys(PARENTS).length} ortu, ${schedules.length} jadwal, ${nSess} sesi, ${nAtt} presensi, ${gradeRows.length} nilai, ${chats.length} chat, ${notifs.length} notifikasi.`);
  console.log(`Password semua akun: ${PASSWORD}`);
  console.log('Guru: guru.budi / guru.sari  | Siswa: siswa.farhan | Ortu: ortu.farhan (@example.com)');
}

// slot "Bimbingan Wali Kelas" yang dimulai ~2 menit lagi (WIB), per wali kelas, hari ini
async function refreshLive(_s, classId, subjectId, teacherId) {
  const now = wibNow();
  const dow = now.getUTCDay();
  if (dow < 1 || dow > 5) { console.log('--live dilewati: hari ini bukan Senin-Jumat.'); return; }
  const start = addMin(hhmm(now), 2), end = addMin(hhmm(now), 32);
  const subj = await findOrCreate('master', 'subjects', { name: 'Bimbingan Wali Kelas' });
  for (const [ck, c] of Object.entries(CLASSES)) {
    await findOrCreate('master', 'schedules',
      { class_id: classId[ck], subject_id: subj, teacher_id: teacherId[c.homeroom], day: DAY_NAME[dow] },
      { start_time: start, end_time: end });
  }
  console.log(`Slot live: ${start}-${end} WIB (${DAY_NAME[dow]}).`);
}

try {
  await clean(); // selalu bersihkan dulu supaya hasil sama setiap kali dijalankan
  if (!CLEAN) await seed();
} catch (e) {
  console.error('Seed gagal:', e.message);
  process.exit(1);
}