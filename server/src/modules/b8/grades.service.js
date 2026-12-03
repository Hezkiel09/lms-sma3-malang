// Nilai siswa dari tabel b8.general_grades (menggantikan gradesPlaceholder).
import { master, b8, unwrap } from './b8.db.js';
import { httpError } from './b8.http.js';
import { selectByIds } from './b8.utils.js';
import { supabaseAdmin } from '../../config/supabase.js';

const KKM = 75; // batas ketuntasan; di bawahnya dianggap "Perlu perhatian"
const TYPE_LABEL = { tugas: 'Tugas', kuis: 'Kuis', ulangan: 'Ulangan Harian', uts: 'UTS', uas: 'UAS', lainnya: 'Lainnya' };

const isValidDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
const round1 = (n) => Math.round(n * 10) / 10;
export const average = (rows) => (rows.length ? round1(rows.reduce((a, r) => a + Number(r.score), 0) / rows.length) : null);
export const levelOf = (avg) => (avg === null ? null : avg >= 85 ? 'Sangat baik' : avg >= KKM ? 'Baik' : 'Perlu perhatian');

// Terbaru dulu: tanggal, lalu id supaya urutannya stabil.
const newestFirst = (a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id));

// Fungsi murni (mudah diuji): baris nilai -> bentuk respons.
export function buildGradesPayload(rows, { subjectName = {}, teacherName = {}, recent = 5, includeItems = true } = {}) {
  const sorted = [...rows].sort(newestFirst);
  const toItem = (r) => ({
    id: r.id,
    subject_id: r.subject_id,
    subject_name: subjectName[r.subject_id] ?? null,
    type: r.type,
    type_label: TYPE_LABEL[r.type] ?? r.type,
    score: Number(r.score),
    date: r.date,
  });

  const bySubject = new Map();
  for (const r of sorted) {
    if (!bySubject.has(r.subject_id)) bySubject.set(r.subject_id, []);
    bySubject.get(r.subject_id).push(r);
  }
  const subjects = [...bySubject.entries()]
    .map(([subjectId, list]) => {
      const avg = average(list);
      return {
        subject_id: subjectId,
        subject_name: subjectName[subjectId] ?? null,
        teacher_name: teacherName[list[0].teacher_id] ?? null,
        count: list.length,
        average: avg,
        level: levelOf(avg),
        latest: toItem(list[0]),
        ...(includeItems ? { items: list.map(toItem) } : {}),
      };
    })
    .sort((a, b) => String(a.subject_name).localeCompare(String(b.subject_name)));

  const overall = average(sorted);
  return {
    available: true,
    message: sorted.length ? null : 'Belum ada data nilai.',
    summary: { count: sorted.length, average: overall, level: levelOf(overall), kkm: KKM },
    subjects,
    items: sorted.slice(0, recent).map(toItem), // nilai terbaru (flat)
  };
}

async function loadNames(rows) {
  const subs = await selectByIds(() => master().from('subjects'), 'id, name', rows.map((r) => r.subject_id));
  const tchs = await selectByIds(() => master().from('teachers'), 'id, name', rows.map((r) => r.teacher_id));
  return {
    subjectName: Object.fromEntries(subs.map((s) => [s.id, s.name])),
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
  );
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
          teacher_id: a[s.assignment_id]?.teacher_id ?? null, type: 'tugas', score: s.score, date: day(s.graded_at ?? s.submitted_at),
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
          teacher_id: q[x.quiz_id]?.teacher_id ?? null, type: TYPE_LABEL[t] ? t : 'kuis', score: x.total_score, date: day(x.submitted_at ?? x.started_at),
        });
      }
    }
  } catch (e) {
    console.warn('[grades] sumber B6 dilewati:', e.message);
  }

  return [...own, ...extra.filter((r) => r.date)].sort(newestFirst);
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
    return { available: true, message: 'Belum ada nilai yang diinput.', summary: { count: 0, average: null, level: null, kkm: KKM }, classes: [], items: [] };
  }
  const students = await selectByIds(() => master().from('students'), 'id, class_id', rows.map((r) => r.student_id));
  const classOf = Object.fromEntries(students.map((s) => [s.id, s.class_id]));
  const classes = await selectByIds(() => master().from('classes'), 'id, name', students.map((s) => s.class_id));
  const className = Object.fromEntries(classes.map((c) => [c.id, c.name]));
  const { subjectName } = await loadNames(rows);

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
        average: avg,
        level: levelOf(avg),
      };
    })
    .sort((a, b) => String(a.class_name).localeCompare(String(b.class_name)) || String(a.subject_name).localeCompare(String(b.subject_name)));

  const overall = average(rows);
  return { available: true, message: null, summary: { count: rows.length, average: overall, level: levelOf(overall), kkm: KKM }, classes: grouped, items: [] };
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
  const all = await fetchStudentRows(student.id);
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
    })), // untuk halaman riwayat: seluruh nilai sesuai filter
  };
}