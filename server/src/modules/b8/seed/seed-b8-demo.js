// Seed demo B8: memakai guru dan kelas YANG SUDAH ADA (Hendra Wijaya, Siti Rahmawati, kelas XI IPS 1).
// Yang dibuat: 4 siswa + 4 ortu di XI IPS 1, riwayat presensi, nilai, chat, notifikasi.
//   npm run seed:b8:demo         -> isi data
//   npm run seed:b8:demo:live    -> + slot "Bimbingan Wali Kelas" pada jam WIB sekarang (guru Hendra)
//   npm run seed:b8:demo:clean   -> hapus data demo (guru dan jadwal asli TIDAK disentuh)
// Prasyarat: sql/005_demo_requirements.sql sudah dijalankan. Password semua akun demo: Demo1234!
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

// ------------------------------------------------------------ data
const CLASS_NAME = 'XI IPS 1';
const TEACHER_LOOKUP = { hendra: 'Hendra Wijaya%', siti: 'Siti Rahmawati%' }; // dicari di master.teachers (ilike)
const LIVE_SUBJECT = 'Bimbingan Wali Kelas';

const PARENTS = {
  yusuf: { email: 'ortu.farhan@example.com', name: 'Yusuf Hidayat' },
  dewi: { email: 'ortu.salsa@example.com', name: 'Dewi Lestari' },
  rina: { email: 'ortu.nadia@example.com', name: 'Rina Kusuma' },
  heru: { email: 'ortu.rafi@example.com', name: 'Heru Prasetyo' },
};
// off = pola ketidakhadiran: hari-sekolah-ke-belakang (1 = kemarin) -> status; [status,'first'] = hanya sesi pertama hari itu
const STUDENTS = {
  farhan: { email: 'siswa.farhan@example.com', name: 'Farhan Maulana Yusuf', nis: '2026201', parent: 'yusuf',
    off: { 3: 'sakit', 6: ['izin', 'first'], 8: ['alpha', 'first'] }, base: 82 },
  salsa: { email: 'siswa.salsa@example.com', name: 'Salsabila Putri', nis: '2026202', parent: 'dewi', off: {}, base: 90 },
  nadia: { email: 'siswa.nadia@example.com', name: 'Nadia Kusuma', nis: '2026101', parent: 'rina', off: { 5: 'sakit' }, base: 88 },
  rafi: { email: 'siswa.rafi@example.com', name: 'Rafi Prasetyo', nis: '2026102', parent: 'heru',
    off: { 2: 'alpha', 4: 'alpha', 7: 'izin', 9: 'alpha' }, base: 68 }, // < 80% -> memicu peringatan
};
const DEMO_EMAILS = [...Object.values(PARENTS), ...Object.values(STUDENTS)].map((x) => x.email);
// Sisa seed versi lama (guru demo, siswa 12 orang, dsb.) ikut dibersihkan.
const OLD_EMAILS = [
  'guru.budi', 'guru.sari', 'guru.rudi', 'guru.dewi', 'guru.agus', 'guru.ani', 'guru.eko',
  ...['farhan', 'nadia', 'rafi', 'salsa', 'dimas', 'putri', 'bagas', 'citra', 'andre', 'laras', 'gilang', 'maya'].flatMap((n) => [`siswa.${n}`, `ortu.${n}`]),
].map((e) => `${e}@example.com`);
const ALL_EMAILS = [...new Set([...DEMO_EMAILS, ...OLD_EMAILS])];
const OLD_DEMO_CLASS_NAMES = ['X IPA 1', 'X IPA 2']; // kelas buatan seed lama; XI IPS 1 TIDAK pernah dihapus

// ------------------------------------------------------------ helper db
const must = (r, what) => { if (r.error) throw new Error(`${what}: ${r.error.message}`); return r.data; };
const M = () => sb.schema('master');
const B = () => sb.schema('b8');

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
  return must(await sb.schema(schema).from(table).insert({ ...match, ...row }).select('id').single(), `${schema}.${table} insert`).id;
}

async function makeUser(email, role, name) {
  const id = await ensureAuthUser(email);
  await findOrCreate('master', 'users', { id }, { name, email, role });
  return id;
}

// ------------------------------------------------------------ waktu (WIB)
const pad = (n) => String(n).padStart(2, '0');
const wibNow = () => new Date(Date.now() + 7 * 3600e3);
const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const wibIso = (date, t) => `${date}T${t}:00+07:00`;
const DAY_NAME = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const hm = (t) => String(t).slice(0, 5);
const addMin = (t, m) => { const [h, mi] = t.split(':').map(Number); const x = h * 60 + mi + m; return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`; };

function pastSchoolDays(n) {
  const out = [];
  const d = wibNow();
  d.setUTCHours(0, 0, 0, 0);
  while (out.length < n) {
    d.setUTCDate(d.getUTCDate() - 1);
    const dow = d.getUTCDay();
    if (dow >= 1 && dow <= 5) out.push({ date: ymd(d), day: DAY_NAME[dow] }); // index 0 = kemarin
  }
  return out;
}

// ------------------------------------------------------------ clean
async function clean() {
  const users = must(await M().from('users').select('id').in('email', ALL_EMAILS), 'users');
  const uids = users.map((u) => u.id);
  const pick = async (t, col, vals, cols = 'id') => (vals.length ? must(await M().from(t).select(cols).in(col, vals), t) : []);
  const teachers = await pick('teachers', 'user_id', uids); // hanya guru demo lama; guru asli tidak ada di ALL_EMAILS
  const parents = await pick('parents', 'user_id', uids);
  const students = await pick('students', 'user_id', uids, 'id, class_id');
  const tIds = teachers.map((x) => x.id), pIds = parents.map((x) => x.id), sIds = students.map((x) => x.id);

  const del = async (schema, table, col, vals) => { if (vals.length) must(await sb.schema(schema).from(table).delete().in(col, vals), `${table} delete`); };

  // jadwal yang boleh dihapus: milik guru demo lama, di kelas demo lama, atau slot "Bimbingan Wali Kelas"
  const oldClasses = must(await M().from('classes').select('id').in('name', OLD_DEMO_CLASS_NAMES), 'classes');
  const oldClassIds = oldClasses.map((c) => c.id);
  const live = must(await M().from('subjects').select('id').eq('name', LIVE_SUBJECT), 'subjects');
  const q = async (col, vals) => (vals.length ? must(await M().from('schedules').select('id').in(col, vals), 'schedules') : []);
  const doomed = [...new Set([...(await q('teacher_id', tIds)), ...(await q('class_id', oldClassIds)), ...(await q('subject_id', live.map((x) => x.id)))].map((x) => x.id))];

  // sesi presensi: milik jadwal yang dihapus + sesi di XI IPS 1 yang tidak punya presensi siswa lain
  const demoClass = must(await M().from('classes').select('id').eq('name', CLASS_NAME), 'classes').map((c) => c.id);
  const classScheds = demoClass.length ? must(await M().from('schedules').select('id').in('class_id', demoClass), 'schedules').map((x) => x.id) : [];
  await del('b8', 'attendances', 'student_id', sIds);
  const sessOfClass = classScheds.length ? must(await B().from('attendance_sessions').select('id').in('schedule_id', classScheds), 'sessions').map((x) => x.id) : [];
  const stillUsed = sessOfClass.length ? new Set(must(await B().from('attendances').select('session_id').in('session_id', sessOfClass), 'attendances').map((x) => x.session_id)) : new Set();
  const sessDoomed = doomed.length ? must(await B().from('attendance_sessions').select('id').in('schedule_id', doomed), 'sessions').map((x) => x.id) : [];
  const sessIds = [...new Set([...sessDoomed, ...sessOfClass.filter((id) => !stillUsed.has(id))])];

  await del('b8', 'attendances', 'session_id', sessIds);
  await del('b8', 'attendance_sessions', 'id', sessIds);
  await del('b8', 'general_grades', 'student_id', sIds);
  await del('b8', 'parent_teacher_chats', 'parent_id', pIds);
  await del('b8', 'parent_teacher_chats', 'teacher_id', tIds);
  await del('b8', 'notifications', 'user_id', uids);
  await del('b8', 'push_subscriptions', 'user_id', uids);
  await del('b8', 'reports', 'user_id', uids);
  await del('master', 'schedules', 'id', doomed);
  await del('master', 'students', 'id', sIds);
  await del('master', 'parents', 'id', pIds);
  if (oldClassIds.length) must(await M().from('classes').update({ homeroom_teacher_id: null }).in('id', oldClassIds), 'classes unlink');
  await del('master', 'teachers', 'id', tIds);
  if (oldClassIds.length) {
    const r = await M().from('classes').delete().in('id', oldClassIds); // dilewati kalau masih dipakai data lain
    if (r.error) console.warn(`Kelas demo lama tidak dihapus: ${r.error.message}`);
  }
  await del('master', 'users', 'id', uids);
  for (const id of uids) await sb.auth.admin.deleteUser(id);
  console.log(`Bersih: ${uids.length} akun demo, ${sIds.length} siswa, ${sessIds.length} sesi presensi.`);
}

// ------------------------------------------------------------ seed
async function seed() {
  // guru dan kelas yang sudah ada
  const teacher = {};
  for (const [k, pat] of Object.entries(TEACHER_LOOKUP)) {
    const r = must(await M().from('teachers').select('id, user_id, name').ilike('name', pat).limit(1), 'teachers');
    if (!r.length) throw new Error(`Guru "${pat.replace('%', '')}" tidak ditemukan di master.teachers`);
    teacher[k] = r[0];
  }
  const cls = must(await M().from('classes').select('id, name').eq('name', CLASS_NAME).limit(1), 'classes')[0];
  if (!cls) throw new Error(`Kelas "${CLASS_NAME}" tidak ditemukan di master.classes`);

  const teacherKeyById = Object.fromEntries(Object.entries(teacher).map(([k, t]) => [t.id, k]));
  const scheds = must(
    await M().from('schedules').select('id, subject_id, teacher_id, day, start_time, end_time')
      .eq('class_id', cls.id).in('teacher_id', Object.values(teacher).map((t) => t.id)),
    'schedules'
  );
  if (!scheds.length) throw new Error(`Hendra/Siti belum punya jadwal di ${CLASS_NAME}`);
  const subjRows = must(await M().from('subjects').select('id, name').in('id', [...new Set(scheds.map((s) => s.subject_id))]), 'subjects');
  const subjectName = Object.fromEntries(subjRows.map((s) => [s.id, s.name]));
  const mine = scheds.filter((s) => subjectName[s.subject_id] !== LIVE_SUBJECT);

  // akun siswa dan ortu
  const uid = {};
  for (const [k, p] of Object.entries(PARENTS)) uid[k] = await makeUser(p.email, 'parent', p.name);
  for (const [k, s] of Object.entries(STUDENTS)) uid[k] = await makeUser(s.email, 'student', s.name);
  const parentId = {};
  for (const [k, p] of Object.entries(PARENTS)) parentId[k] = await findOrCreate('master', 'parents', { user_id: uid[k] }, { name: p.name });
  const studentId = {};
  for (const [k, s] of Object.entries(STUDENTS)) {
    studentId[k] = await findOrCreate('master', 'students', { nis: s.nis }, { user_id: uid[k], name: s.name, class_id: cls.id, parent_id: parentId[s.parent] });
  }

  // riwayat presensi dari jadwal asli
  const history = pastSchoolDays(HISTORY_DAYS);
  let nSess = 0, nAtt = 0;
  for (const [i, h] of history.entries()) {
    const ago = i + 1;
    const day = mine.filter((x) => x.day === h.day).sort((a, b) => hm(a.start_time).localeCompare(hm(b.start_time)));
    for (const [idx, sc] of day.entries()) {
      const session = must(await B().from('attendance_sessions').upsert({
        schedule_id: sc.id, date: h.date, opened_by: sc.teacher_id, status: 'closed',
        opened_at: wibIso(h.date, hm(sc.start_time)), closed_at: wibIso(h.date, hm(sc.end_time)),
      }, { onConflict: 'schedule_id,date' }).select('id').single(), 'session');
      nSess++;
      const rows = Object.entries(STUDENTS).map(([k, s]) => {
        let status = 'hadir';
        const o = s.off[ago];
        if (o) { if (Array.isArray(o)) { if (idx === 0) status = o[0]; } else status = o; }
        return {
          session_id: session.id, schedule_id: sc.id, student_id: studentId[k], status, date: h.date,
          recorded_at: status === 'alpha' ? null : wibIso(h.date, addMin(hm(sc.start_time), status === 'hadir' ? 3 : 0)),
          source: status === 'alpha' ? 'guru' : 'siswa',
        };
      });
      must(await B().from('attendances').upsert(rows, { onConflict: 'session_id,student_id' }), 'attendances');
      nAtt += rows.length;
    }
  }

  // nilai: guru = pengajar mapel itu di XI IPS 1
  const pairs = [...new Map(mine.map((x) => [`${x.subject_id}|${x.teacher_id}`, x])).values()];
  const TYPES = ['tugas', 'tugas', 'ulangan', 'uts'];
  const gradeRows = [];
  for (const [k, s] of Object.entries(STUDENTS)) {
    pairs.forEach((p, pi) => {
      TYPES.forEach((type, ti) => {
        const wave = ((pi * 5 + ti * 3 + Number(s.nis.slice(-1)) * 2) % 9) - 4;
        const score = Math.max(40, Math.min(100, s.base + wave * 2 + (pi % 2 ? 3 : -2)));
        gradeRows.push({ student_id: studentId[k], subject_id: p.subject_id, teacher_id: p.teacher_id, type, score, date: history[Math.min(history.length - 1, 2 + ti * 2 + (pi % 2))].date });
      });
    });
  }
  must(await B().from('general_grades').insert(gradeRows), 'grades');

  // chat orang tua <-> guru asli
  const chats = [];
  const say = (pk, tk, sender, ago, t, message, is_read = true) =>
    chats.push({ parent_id: parentId[pk], teacher_id: teacher[tk].id, sender, message, is_read, created_at: wibIso(history[ago - 1].date, t) });
  say('yusuf', 'siti', 'parent', 3, '08:10', 'Selamat pagi Bu Siti, Farhan hari ini sakit demam dan belum bisa masuk. Mohon izin ya Bu.');
  say('yusuf', 'siti', 'teacher', 3, '08:40', 'Pagi Pak Yusuf, baik, semoga Farhan lekas sembuh. Surat dokter bisa menyusul bila ada.');
  say('yusuf', 'siti', 'parent', 2, '16:20', 'Terima kasih Bu. Bagaimana perkembangan nilai Farhan di Bahasa Indonesia?');
  say('yusuf', 'siti', 'teacher', 1, '10:05', 'Nilai Farhan di Bahasa Indonesia sudah baik Pak, tinggal rutin mengumpulkan tugas.', false);
  say('yusuf', 'hendra', 'teacher', 6, '14:30', 'Pak Yusuf, Farhan izin saat pelajaran Informatika kemarin. Materinya bisa dipelajari lewat catatan teman.');
  say('yusuf', 'hendra', 'parent', 6, '19:15', 'Baik Pak Hendra, terima kasih informasinya.');
  say('dewi', 'siti', 'teacher', 4, '11:00', 'Bu Dewi, Salsabila aktif sekali di kelas, nilai tugasnya konsisten bagus.');
  say('dewi', 'siti', 'parent', 4, '18:45', 'Alhamdulillah, terima kasih Bu Siti atas kabarnya.', false);
  say('rina', 'hendra', 'teacher', 5, '09:00', 'Bu Rina, Nadia sakit hari ini menurut keterangan yang masuk. Mohon kabari bila perlu tugas susulan.');
  say('rina', 'hendra', 'parent', 5, '09:30', 'Iya Pak, Nadia demam. Besok insyaAllah masuk lagi.');
  say('heru', 'hendra', 'teacher', 2, '13:00', 'Pak Heru, kehadiran Rafi bulan ini di bawah 80%. Bisa kita diskusikan penyebabnya?');
  say('heru', 'hendra', 'parent', 2, '20:10', 'Baik Pak, Rafi kemarin ada urusan keluarga. Akan saya ingatkan agar tidak bolos lagi.');
  say('heru', 'hendra', 'teacher', 1, '07:30', 'Terima kasih Pak. Mohon dipantau juga tugas Informatikanya ya.', false);
  must(await B().from('parent_teacher_chats').insert(chats), 'chats');

  // notifikasi
  const notifs = [];
  for (const [k, s] of Object.entries(STUDENTS)) {
    for (const [ago, v] of Object.entries(s.off)) {
      const st = Array.isArray(v) ? v[0] : v;
      const date = history[Number(ago) - 1].date;
      notifs.push({ user_id: uid[s.parent], type: 'presensi', title: `Presensi ${s.name.split(' ')[0]}: ${st[0].toUpperCase() + st.slice(1)}`,
        message: `${s.name} tercatat ${st} pada ${date}.`, data: { student_id: studentId[k], date, status: st }, is_read: Number(ago) > 3 });
    }
    notifs.push({ user_id: uid[k], type: 'nilai', title: 'Nilai baru', message: 'Nilai UTS sudah diinput oleh guru.', data: { student_id: studentId[k] }, is_read: false });
  }
  notifs.push({ user_id: uid.yusuf, type: 'chat', title: `Pesan baru dari ${teacher.siti.name}`, message: 'Nilai Farhan di Bahasa Indonesia sudah baik Pak…', data: { teacher_id: teacher.siti.id }, is_read: false });
  notifs.push({ user_id: uid.heru, type: 'chat', title: `Pesan baru dari ${teacher.hendra.name}`, message: 'Terima kasih Pak. Mohon dipantau juga tugas Informatikanya ya.', data: { teacher_id: teacher.hendra.id }, is_read: false });
  must(await B().from('notifications').insert(notifs), 'notifications');

  if (LIVE) await liveSlot(cls.id, teacher.hendra.id);

  console.log(`Seed selesai di ${CLASS_NAME}: ${Object.keys(STUDENTS).length} siswa, ${Object.keys(PARENTS).length} ortu, guru ${teacher.hendra.name} & ${teacher.siti.name}.`);
  console.log(`${mine.length} jadwal dipakai, ${nSess} sesi, ${nAtt} presensi, ${gradeRows.length} nilai, ${chats.length} chat, ${notifs.length} notifikasi.`);
  console.log(`Password akun demo: ${PASSWORD}`);
  console.log('Siswa: siswa.farhan | Ortu: ortu.farhan (@example.com). Guru: akun asli Hendra / Siti.');
}

// slot "Bimbingan Wali Kelas" yang mulai ~2 menit lagi (WIB), hari ini
async function liveSlot(classId, teacherId) {
  const now = wibNow();
  const dow = now.getUTCDay();
  if (dow < 1 || dow > 5) { console.log('--live dilewati: hari ini bukan Senin-Jumat.'); return; }
  const start = addMin(`${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`, 2);
  const end = addMin(start, 30);
  const subj = await findOrCreate('master', 'subjects', { name: LIVE_SUBJECT });
  await findOrCreate('master', 'schedules', { class_id: classId, subject_id: subj, teacher_id: teacherId, day: DAY_NAME[dow] }, { start_time: start, end_time: end });
  console.log(`Slot live: ${start}-${end} WIB (${DAY_NAME[dow]}) untuk guru Hendra.`);
}

try {
  await clean(); // selalu bersihkan dulu supaya hasil sama setiap kali dijalankan
  if (!CLEAN) await seed();
} catch (e) {
  console.error('Seed gagal:', e.message);
  process.exit(1);
}