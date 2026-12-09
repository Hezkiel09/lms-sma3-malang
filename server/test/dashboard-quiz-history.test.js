import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboardQuizHistory, getDashboardQuizStatus, getRecentDashboardSubmissions } from '../src/modules/b5/teacher/dashboard-quiz-history.js';
import { supabaseAdmin } from '../src/config/supabase.js';
import { getTeacherDashboardService } from '../src/modules/b5/teacher/teacher.service.js';

const now = new Date('2026-12-09T10:00:00Z');

function mockDatabase(tables, failingTable = '') {
  return {
    schema() {
      return {
        from(table) {
          let rows = [...(tables[table] || [])];
          let start = 0;
          let end = Infinity;
          let countRequested = false;
          const query = {
            select(_columns, options) { countRequested = Boolean(options?.count); return query; },
            eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
            in(key, values) { rows = rows.filter((row) => values.includes(row[key])); return query; },
            not(key, _operator, value) { rows = rows.filter((row) => row[key] !== value && row[key] !== undefined); return query; },
            order(key, { ascending }) {
              rows.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || '')) * (ascending ? 1 : -1));
              return query;
            },
            range(from, to) { start = from; end = to + 1; return query; },
            limit(count) { end = count; return query; },
            maybeSingle() { return Promise.resolve({ data: rows[0] || null, error: null }); },
            then(resolve, reject) { return Promise.resolve({ data: rows.slice(start, end), count: countRequested ? rows.length : null, error: table === failingTable ? new Error('Database unavailable') : null }).then(resolve, reject); },
          };
          return query;
        },
      };
    },
  };
}

test('quiz status respects draft, schedule, deadline and quizzes without deadlines', () => {
  assert.equal(getDashboardQuizStatus({ status: 'DRAFT' }, now), 'Draf');
  assert.equal(getDashboardQuizStatus({ status: 'PUBLISHED', start_at: '2026-12-10T00:00:00Z' }, now), 'Terjadwal');
  assert.equal(getDashboardQuizStatus({ status: 'PUBLISHED', end_at: '2026-12-09T10:00:00Z' }, now), 'Selesai');
  assert.equal(getDashboardQuizStatus({ status: 'PUBLISHED' }, now), 'Aktif');
});

test('loads all teacher quizzes across pages and only completed attempts for those quizzes', async () => {
  const quizzes = Array.from({ length: 501 }, (_, index) => ({
    id: `q${String(index).padStart(3, '0')}`, title: `Kuis ${index}`, teacher_id: 'teacher',
    class_id: 'class', subject_id: 'subject', status: index === 0 ? 'DRAFT' : 'PUBLISHED', created_at: '2026-12-01T00:00:00Z',
  }));
  quizzes.push({ id: 'other', title: 'Kuis guru lain', teacher_id: 'other', class_id: 'class', subject_id: 'subject' });
  const db = mockDatabase({
    quizzes,
    classes: [{ id: 'class', name: 'X-A' }],
    subjects: [{ id: 'subject', name: 'Matematika' }],
    quiz_attempts: [
      { id: 'a1', quiz_id: 'q000', student_id: 's1', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-09T09:00:00Z' },
      { id: 'a2', quiz_id: 'q500', student_id: 's2', status: 'SELESAI', total_score: null, submitted_at: '2026-12-09T09:30:00Z' },
      { id: 'a3', quiz_id: 'q000', status: 'SEDANG_MENGERJAKAN', submitted_at: null },
      { id: 'other-attempt', quiz_id: 'other', status: 'SELESAI', submitted_at: '2026-12-09T10:00:00Z' },
    ],
  });
  const result = await getDashboardQuizHistory(db, 'teacher', [{ id: 'course', class_id: 'class', subject_id: 'subject' }], now);
  assert.equal(result.riwayatKuis.length, 501);
  assert.equal(result.jumlahKuisDipublikasi, 500);
  assert.equal(result.totalKuis, 501);
  assert.equal(result.riwayatKuis.find((quiz) => quiz.id === 'q000').status, 'Draf');
  assert.equal(result.riwayatKuis[0].kelas, 'X-A');
  assert.equal(result.riwayatKuis[0].mapel, 'Matematika');
  assert.equal(result.riwayatKuis[0].course_id, 'course');
  assert.deepEqual(result.quizAttempts.map((item) => item.id).sort(), ['a1', 'a2']);
  assert.equal(result.quizAttempts.find((item) => item.id === 'a1').total_score, 0);
});

test('merges quiz and assignment submissions by submission time and keeps only the five latest', () => {
  const tasks = Array.from({ length: 5 }, (_, index) => ({ id: `task${index}`, submitted_at: `2026-12-09T0${index}:00:00Z` }));
  const quizzes = [
    { id: 'quiz1', jenis: 'KUIS', submitted_at: '2026-12-09T03:30:00Z' },
    { id: 'quiz2', jenis: 'KUIS', submitted_at: '2026-12-09T06:00:00Z' },
  ];
  assert.deepEqual(getRecentDashboardSubmissions(tasks, quizzes).map((item) => item.id), ['quiz2', 'task4', 'quiz1', 'task3', 'task2']);
  assert.equal(getRecentDashboardSubmissions(tasks, quizzes)[1].jenis, 'TUGAS');
});

test('teacher dashboard combines task and quiz activity without changing task statistics', async (t) => {
  const teacherId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const db = mockDatabase({
    teachers: [{ id: teacherId, name: 'Guru' }],
    course_details: [{ id: 'course', teacher_id: teacherId, name: 'Matematika X-A', class_id: 'class', class_name: 'X-A', subject_id: 'subject', subject_name: 'Matematika' }],
    classes: [{ id: 'class', name: 'X-A', level: 'X' }],
    subjects: [{ id: 'subject', name: 'Matematika' }],
    students: [{ id: 'student', name: 'Ani Putri', class_id: 'class' }],
    course_sections: [],
    assignments: [{ id: 'task', course_id: 'course', title: 'Tugas', deadline: null, created_at: '2026-12-01T00:00:00Z' }],
    submissions: [{ id: 'submission', assignment_id: 'task', student_id: 'student', score: null, submitted_at: '2026-12-09T08:00:00Z' }],
    quizzes: [
      { id: 'quiz', teacher_id: teacherId, title: 'Kuis', class_id: 'class', subject_id: 'subject', status: 'PUBLISHED', created_at: '2026-12-04T00:00:00Z' },
      { id: 'scheduled', teacher_id: teacherId, title: 'Terjadwal', class_id: 'class', subject_id: 'subject', status: 'PUBLISHED', start_at: '2099-01-01T00:00:00Z', created_at: '2026-12-03T00:00:00Z' },
      { id: 'past', teacher_id: teacherId, title: 'Berakhir', class_id: 'class', subject_id: 'subject', status: 'PUBLISHED', end_at: '2020-01-01T00:00:00Z', created_at: '2026-12-02T00:00:00Z' },
      { id: 'draft', teacher_id: teacherId, title: 'Draf', class_id: 'class', subject_id: 'subject', status: 'DRAFT', created_at: '2026-12-01T00:00:00Z' },
      { id: 'other', teacher_id: 'other', title: 'Guru lain', status: 'PUBLISHED' },
    ],
    quiz_attempts: [{ id: 'attempt', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-09T09:00:00Z' }],
  });
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  const dashboard = await getTeacherDashboardService(teacherId);
  assert.equal(dashboard.summary.jumlah_tugas_aktif, 1);
  assert.equal(dashboard.summary.perlu_dinilai, 1);
  assert.equal(dashboard.riwayat_tugas[0].tugas, 'Tugas');
  assert.equal(dashboard.riwayat_kuis.find((quiz) => quiz.id === 'quiz').kuis, 'Kuis');
  assert.equal(dashboard.summary.jumlah_kuis_aktif, 3);
  assert.equal(dashboard.summary.persen_kuis_aktif, 75);
  assert.deepEqual(dashboard.riwayat_pengumpulan.map((item) => [item.jenis, item.nama, item.status]), [
    ['KUIS', 'Ani Putri', 'Sudah Dinilai'],
    ['TUGAS', 'Ani Putri', 'Belum Dinilai'],
  ]);
  assert.equal(dashboard.riwayat_kuis_error, false);
});

test('task dashboard remains available when quiz data cannot be loaded', async (t) => {
  const teacherId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const db = mockDatabase({
    teachers: [{ id: teacherId, name: 'Guru' }],
    course_details: [{ id: 'course', teacher_id: teacherId, class_id: 'class', subject_id: 'subject' }],
    classes: [{ id: 'class', name: 'X-A' }],
    assignments: [{ id: 'task', course_id: 'course', title: 'Tugas', deadline: null }],
  }, 'quizzes');
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  t.mock.method(console, 'error', () => {});
  const dashboard = await getTeacherDashboardService(teacherId);
  assert.equal(dashboard.riwayat_tugas[0].tugas, 'Tugas');
  assert.equal(dashboard.riwayat_kuis_error, true);
  assert.equal(dashboard.summary.jumlah_kuis_aktif, null);
  assert.deepEqual(dashboard.riwayat_kuis, []);
});
