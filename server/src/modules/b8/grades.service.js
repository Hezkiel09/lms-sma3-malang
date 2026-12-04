// Nilai siswa dari tabel b8.general_grades (menggantikan gradesPlaceholder).
import { master, b8, unwrap } from './b8.db.js';
import { httpError } from './b8.http.js';
import { selectByIds } from './b8.utils.js';
import { supabaseAdmin } from '../../config/supabase.js';

const DEFAULT_KKM = 75; // dipakai kalau master.subjects.kkm belum ada / tidak valid
const TYPE_LABEL = { tugas: 'Tugas', kuis: 'Kuis', ulangan: 'Ulangan Harian', uts: 'UTS', uas: 'UAS', lainnya: 'Lainnya' };

const isValidDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
const round1 = (n) => Math.round(n * 10) / 10;
const validKkm = (value) => {
  if (value === null || value === undefined || value === '') return DEFAULT_KKM;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : DEFAULT_KKM;
};

// Kolom master.subjects.kkm baru ada setelah migrasi 007 dijalankan.
// Dicek ulang tiap menit supaya server tidak perlu restart setelah migrasi.
let kkmColumnReady = false;
let kkmColumnCheckedAt = 0;
const KKM_RECHECK_MS = 60_000;
export const average = (rows) => (rows.length ? round1(rows.reduce((a, r) => a + Number(r.score), 0) / rows.length) : null);
export const levelOf = (avg, kkm = DEFAULT_KKM) => {
  if (avg === null) return null;
  if (avg < kkm) return 'Perlu perhatian';
  return avg >= 85 ? 'Sangat baik' : 'Baik';
};

// Terbaru dulu: tanggal, lalu id supaya urutannya stabil.
const newestFirst = (a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id));

// Fungsi murni (mudah diuji): baris nilai -> bentuk respons.
export function buildGradesPayload(rows, {
  subjectName = {},
  subjectKkm = {},
  teacherName = {},
  recent = 5,
  includeItems = true,
} = {}) {
  const sorted = [...rows].sort(newestFirst);
  const kkmOf = (subjectId) => validKkm(subjectKkm[subjectId]);
  const toItem = (r) => ({
    id: r.id,
    subject_id: r.subject_id,
    subject_name: subjectName[r.subject_id] ?? null,
    type: r.type,
    type_label: TYPE_LABEL[r.type] ?? r.type,
    score: Number(r.score),
    date: r.date,
    class_average: r.class_average ?? null,
  });

  const bySubject = new Map();
  for (const r of sorted) {
    if (!bySubject.has(r.subject_id)) bySubject.set(r.subject_id, []);
    bySubject.get(r.subject_id).push(r);
  }
  const subjects = [...bySubject.entries()]
    .map(([subjectId, list]) => {
      const avg = average(list);
      const kkm = kkmOf(subjectId);
      return {
        subject_id: subjectId,
        subject_name: subjectName[subjectId] ?? null,
        teacher_name: teacherName[list[0].teacher_id] ?? null,
        count: list.length,
        kkm,
        average: avg,
        level: levelOf(avg, kkm),
        latest: toItem(list[0]),
        ...(includeItems ? { items: list.map(toItem) } : {}),
      };
    })
    .sort((a, b) => String(a.subject_name).localeCompare(String(b.subject_name)));

  const overall = average(sorted);
  return {
    available: true,
    message: sorted.length ? null : 'Belum ada data nilai.',
    // KKM utama ada di tiap subject; summary.kkm hanya fallback untuk tampilan lama.
    summary: { count: sorted.length, average: overall, level: levelOf(overall), kkm: DEFAULT_KKM },
    subjects,
    items: sorted.slice(0, recent).map(toItem), // nilai terbaru (flat)
  };
}

async function loadNames(rows) {
  const subjectIds = rows.map((r) => r.subject_id);
  let subs;
  const now = Date.now();
  if (!kkmColumnReady && now - kkmColumnCheckedAt > KKM_RECHECK_MS) {
    kkmColumnCheckedAt = now;
    try {
      subs = await selectByIds(() => master().from('subjects'), 'id, name, kkm', subjectIds);
      kkmColumnReady = true;
    } catch (e) {
      // Migrasi 007 belum dijalankan: halaman nilai tetap tampil dengan KKM default.
      console.warn('[grades] kolom kkm belum ada, memakai KKM default:', e.message);
    }
  }
  if (!subs) {
    subs = await selectByIds(() => master().from('subjects'), 'id, name', subjectIds);
  }
  const tchs = await selectByIds(() => master().from('teachers'), 'id, name', rows.map((r) => r.teacher_id));
  return {
    subjectName: Object.fromEntries(subs.map((s) => [s.id, s.name])),
    subjectKkm: Object.fromEntries(subs.map((s) => [s.id, validKkm(s.kkm)])),
    teacherName: Object.fromEntries(tchs.map((t) => [t.id, t.name])),
  };
}

// Nilai satu siswa dari tiga sumber, semua dibentuk seperti baris b8.general_grades:
// b8.general_grades (guru), b5.submissions (tugas), b6.quiz_attempts (kuis).
// Sumber yang gagal dibaca dilewati supaya halaman nilai tetap tampil.
async function fetchStudentRows(studentId) {
  const own = unwrap(
    await b8()
      .from('general_grades')
      .select('id, student_id, subject_id, teacher_id, type, score, date')
      .eq('student_id', studentId)
      .order('date', { ascending: false })
      .limit(1000)
  ).map((r) => ({ ...r, group_key: `gg|${r.subject_id}|${r.type}|${r.date}` }));
  const stu = unwrap(await master().from('students').select('user_id').eq('id', studentId).maybeSingle());
  // student_id di B5/B6 bisa berisi students.id atau user id; cocokkan keduanya.
  const ids = [...new Set([studentId, stu?.user_id].filter(Boolean))];
  const pick = async (schema, table, cols, col, vals) => unwrap(await supabaseAdmin.schema(schema).from(table).select(cols).in(col, vals));
  const day = (v) => (v ? String(v).slice(0, 10) : null);
  const extra = [];

  try {
    const subs = (await pick('b5', 'submissions', 'id, assignment_id, score, graded_at, submitted_at', 'student_id', ids)).filter((s) => s.score !== null);
    if (subs.length) {
      const asg = await pick('b5', 'assignments', 'id, teacher_id, subject_id', 'id', [...new Set(subs.map((s) => s.assignment_id))]);
      const a = Object.fromEntries(asg.map((x) => [x.id, x]));
      for (const s of subs) {
        extra.push({
          id: s.id, student_id: studentId, subject_id: a[s.assignment_id]?.subject_id ?? null,
          teacher_id: a[s.assignment_id]?.teacher_id ?? null, type: 'tugas', score: s.score,
          date: day(s.graded_at ?? s.submitted_at), group_key: `b5|${s.assignment_id}`,
        });
      }
    }
  } catch (e) {
    console.warn('[grades] sumber B5 dilewati:', e.message);
  }

  try {
    const att = (await pick('b6', 'quiz_attempts', 'id, quiz_id, total_score, submitted_at, started_at', 'student_id', ids)).filter((x) => x.total_score !== null);
    if (att.length) {
      const qz = await pick('b6', 'quizzes', 'id, teacher_id, subject_id, assessment_type', 'id', [...new Set(att.map((x) => x.quiz_id))]);
      const q = Object.fromEntries(qz.map((x) => [x.id, x]));
      for (const x of att) {
        const t = String(q[x.quiz_id]?.assessment_type ?? '').toLowerCase();
        extra.push({
          id: x.id, student_id: studentId, subject_id: q[x.quiz_id]?.subject_id ?? null,
          teacher_id: q[x.quiz_id]?.teacher_id ?? null, type: TYPE_LABEL[t] ? t : 'kuis', score: x.total_score,
          date: day(x.submitted_at ?? x.started_at), group_key: `b6|${x.quiz_id}`,
        });
      }
    }
  } catch (e) {
    console.warn('[grades] sumber B6 dilewati:', e.message);
  }

  return [...own, ...extra.filter((r) => r.date)].sort(newestFirst);
}

// Ambil id siswa + user id semua teman sekelas (B5/B6 bisa memakai salah satunya).
async function classPeerIds(classId) {
  if (!classId) return [];
  const peers = unwrap(
    await master().from('students').select('id, user_id').eq('class_id', classId)
  );
  return [...new Set(peers.flatMap((p) => [p.id, p.user_id]).filter(Boolean))];
}

// Rata-rata kelas untuk tiap penilaian:
// - B8: dikelompokkan per subject_id + type + date.
// - B5/B6: dikelompokkan per assignment_id / quiz_id.
async function loadClassAverages(peerIds, rows) {
  const keys = new Set(rows.map((r) => r.group_key).filter(Boolean));
  if (!peerIds.length || !keys.size) return {};

  const wanted = (key) => keys.has(key);
  const scores = new Map();
  const add = (key, value) => {
    if (!wanted(key) || value === null || value === undefined || value === '') return;
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    if (!scores.has(key)) scores.set(key, []);
    scores.get(key).push(n);
  };

  const subjectIds = [...new Set(rows.map((r) => r.subject_id).filter(Boolean))];
  const dates = rows.map((r) => r.date).filter(Boolean).sort();

  try {
    let q = b8()
      .from('general_grades')
      .select('subject_id, type, date, score')
      .in('student_id', peerIds);
    if (subjectIds.length) q = q.in('subject_id', subjectIds);
    if (dates.length) q = q.gte('date', dates[0]).lte('date', dates[dates.length - 1]);
    const gg = unwrap(await q.limit(10000));
    for (const r of gg) add(`gg|${r.subject_id}|${r.type}|${r.date}`, r.score);
  } catch (e) {
    console.warn('[grades] rata-rata kelas B8 dilewati:', e.message);
  }

  const assignmentIds = [...new Set(rows
    .map((r) => (String(r.group_key ?? '').startsWith('b5|') ? r.group_key.slice(3) : null))
    .filter(Boolean))];
  if (assignmentIds.length) {
    try {
      const subs = unwrap(await supabaseAdmin.schema('b5').from('submissions')
        .select('assignment_id, score')
        .in('student_id', peerIds)
        .in('assignment_id', assignmentIds));
      for (const s of subs) add(`b5|${s.assignment_id}`, s.score);
    } catch (e) {
      console.warn('[grades] rata-rata kelas B5 dilewati:', e.message);
    }
  }

  const quizIds = [...new Set(rows
    .map((r) => (String(r.group_key ?? '').startsWith('b6|') ? r.group_key.slice(3) : null))
    .filter(Boolean))];
  if (quizIds.length) {
    try {
      const atts = unwrap(await supabaseAdmin.schema('b6').from('quiz_attempts')
        .select('quiz_id, total_score')
        .in('student_id', peerIds)
        .in('quiz_id', quizIds));
      for (const a of atts) add(`b6|${a.quiz_id}`, a.total_score);
    } catch (e) {
      console.warn('[grades] rata-rata kelas B6 dilewati:', e.message);
    }
  }

  return Object.fromEntries([...scores.entries()].map(([key, list]) => [
    key,
    list.length ? round1(list.reduce((a, b) => a + b, 0) / list.length) : null,
  ]));
}

async function attachClassAverages(student, rows) {
  if (!rows.length || !student?.class_id) return rows;
  try {
    const peerIds = await classPeerIds(student.class_id);
    const map = await loadClassAverages(peerIds, rows);
    return rows.map((r) => ({ ...r, class_average: map[r.group_key] ?? null }));
  } catch (e) {
    console.warn('[grades] gagal memuat rata-rata kelas:', e.message);
    return rows.map((r) => ({ ...r, class_average: null }));
  }
}

// Dipakai dashboard orang tua: ringkasan nilai satu anak.
export async function getGradesOverview(studentId) {
  const rows = await fetchStudentRows(studentId);
  return buildGradesPayload(rows, { ...(await loadNames(rows)), recent: 5, includeItems: false });
}

// Dipakai dashboard guru: rata-rata nilai yang diinput guru ini per kelas dan mapel.
export async function getTeacherGradesOverview(teacherId) {
  const rows = unwrap(
    await b8().from('general_grades').select('id, student_id, subject_id, teacher_id, type, score, date').eq('teacher_id', teacherId).limit(2000)
  );
  if (!rows.length) {
    return { available: true, message: 'Belum ada nilai yang diinput.', summary: { count: 0, average: null, level: null, kkm: DEFAULT_KKM }, classes: [], items: [] };
  }
  const students = await selectByIds(() => master().from('students'), 'id, class_id', rows.map((r) => r.student_id));
  const classOf = Object.fromEntries(students.map((s) => [s.id, s.class_id]));
  const classes = await selectByIds(() => master().from('classes'), 'id, name', students.map((s) => s.class_id));
  const className = Object.fromEntries(classes.map((c) => [c.id, c.name]));
  const { subjectName, subjectKkm } = await loadNames(rows);

  const groups = new Map();
  for (const r of rows) {
    const key = `${classOf[r.student_id]}|${r.subject_id}`;
    if (!groups.has(key)) groups.set(key, { class_id: classOf[r.student_id], subject_id: r.subject_id, list: [], students: new Set() });
    const g = groups.get(key);
    g.list.push(r);
    g.students.add(r.student_id);
  }
  const grouped = [...groups.values()]
    .map((g) => {
      const avg = average(g.list);
      return {
        class_id: g.class_id,
        class_name: className[g.class_id] ?? null,
        subject_id: g.subject_id,
        subject_name: subjectName[g.subject_id] ?? null,
        student_count: g.students.size,
        count: g.list.length,
        kkm: validKkm(subjectKkm[g.subject_id]),
        average: avg,
        level: levelOf(avg, validKkm(subjectKkm[g.subject_id])),
      };
    })
    .sort((a, b) => String(a.class_name).localeCompare(String(b.class_name)) || String(a.subject_name).localeCompare(String(b.subject_name)));

  const overall = average(rows);
  return { available: true, message: null, summary: { count: rows.length, average: overall, level: levelOf(overall), kkm: DEFAULT_KKM }, classes: grouped, items: [] };
}

// Siapa boleh melihat nilai siapa: siswa = dirinya, orang tua = anaknya, guru = siswa di kelas yang ia ajar, admin = bebas.
async function resolveStudent(userId, role, studentId) {
  const cols = 'id, nis, name, class_id, parent_id, user_id';
  if (role === 'student') {
    const me = unwrap(await master().from('students').select(cols).eq('user_id', userId).maybeSingle());
    if (!me) throw httpError(404, 'Profil siswa tidak ditemukan');
    if (studentId !== 'me' && studentId !== me.id) throw httpError(403, 'Tidak punya akses ke data siswa ini');
    return me;
  }
  if (studentId === 'me') throw httpError(422, 'studentId wajib diisi');
  const child = unwrap(await master().from('students').select(cols).eq('id', studentId).maybeSingle());
  if (!child) throw httpError(404, 'Siswa tidak ditemukan');
  if (role === 'parent') {
    const parent = unwrap(await master().from('parents').select('id').eq('user_id', userId).maybeSingle());
    if (!parent || child.parent_id !== parent.id) throw httpError(403, 'Tidak punya akses ke data siswa ini');
  } else if (role === 'teacher') {
    const teacher = unwrap(await master().from('teachers').select('id').eq('user_id', userId).maybeSingle());
    const teaches = teacher
      ? unwrap(await master().from('schedules').select('id').eq('teacher_id', teacher.id).eq('class_id', child.class_id).limit(1))
      : [];
    if (!teaches.length) throw httpError(403, 'Siswa ini bukan di kelas yang Anda ajar');
  }
  return child;
}

// UC nilai anak: nilai harian + riwayat, bisa difilter mapel dan rentang tanggal.
export async function getStudentGrades(userId, role, studentId, { subjectId, from, to } = {}) {
  if ((from && !isValidDate(from)) || (to && !isValidDate(to))) throw httpError(422, 'Format from/to tidak valid (pakai YYYY-MM-DD)');
  if (from && to && from > to) throw httpError(422, 'Rentang tanggal tidak valid (from lebih besar dari to)');

  const student = await resolveStudent(userId, role, studentId);
  const all = await attachClassAverages(student, await fetchStudentRows(student.id));
  const names = await loadNames(all);
  const subjectOptions = [...new Set(all.map((r) => r.subject_id))]
    .map((id) => ({ id, name: names.subjectName[id] ?? null }))
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const filtered = all.filter((r) => (!subjectId || r.subject_id === subjectId) && (!from || r.date >= from) && (!to || r.date <= to));
  const payload = buildGradesPayload(filtered, { ...names, recent: 10, includeItems: true });
  const filtering = Boolean(subjectId || from || to);
  if (filtering && !filtered.length && all.length) payload.message = 'Tidak ada nilai pada pilihan tersebut.';

  return {
    student: { id: student.id, name: student.name, nis: student.nis, class_id: student.class_id },
    filter: { subject_id: subjectId ?? null, from: from ?? null, to: to ?? null },
    subject_options: subjectOptions,
    ...payload,
    items: filtered.sort(newestFirst).map((r) => ({
      id: r.id,
      subject_id: r.subject_id,
      subject_name: names.subjectName[r.subject_id] ?? null,
      type: r.type,
      type_label: TYPE_LABEL[r.type] ?? r.type,
      score: Number(r.score),
      date: r.date,
      class_average: r.class_average ?? null,
      kkm: validKkm(names.subjectKkm[r.subject_id]),
    })), // untuk halaman riwayat: seluruh nilai sesuai filter
  };
}