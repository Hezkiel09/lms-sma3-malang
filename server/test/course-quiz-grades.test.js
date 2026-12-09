import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCourseQuizGrades, calculateCourseGradeStats } from '../src/modules/b5/student/course-quiz-grades.js';

const now = new Date('2026-12-09T10:00:00Z');
const formatDate = (value) => value.slice(0, 10);

test('maps quiz states and never includes unpublished scores in rows or statistics', () => {
  const quizzes = [
    { id: 'new', title: 'Belum', end_at: '2026-12-10T10:00:00Z' },
    { id: 'active', title: 'Berjalan', end_at: '2026-12-10T10:00:00Z' },
    { id: 'missed', title: 'Terlewat', end_at: '2026-12-08T10:00:00Z' },
    { id: 'pending', title: 'Esai', end_at: '2026-12-10T10:00:00Z' },
    { id: 'hidden', title: 'Belum diumumkan', end_at: '2026-12-10T10:00:00Z' },
    { id: 'graded', title: 'Sudah diumumkan', end_at: '2026-12-10T10:00:00Z' },
  ];
  const attempts = [
    { id: 'active-a', quiz_id: 'active', status: 'SEDANG_MENGERJAKAN' },
    { id: 'pending-a', quiz_id: 'pending', status: 'SELESAI', grading_status: 'MENUNGGU_PENILAIAN_MANUAL', submitted_at: '2026-12-08T08:00:00Z', results_published: false },
    { id: 'hidden-a', quiz_id: 'hidden', status: 'SELESAI', grading_status: 'SELESAI_DINILAI', submitted_at: '2026-12-08T08:00:00Z', total_score: 90, results_published: false },
    { id: 'graded-a', quiz_id: 'graded', status: 'SELESAI', grading_status: 'SELESAI_DINILAI', submitted_at: '2026-12-09T08:00:00Z', total_score: 80, results_published: true },
  ];
  const { items, summary } = buildCourseQuizGrades(quizzes, attempts, now, formatDate);
  assert.deepEqual(items.map((item) => item.status), [
    'BELUM DIKERJAKAN', 'SEDANG DIKERJAKAN', 'TERLEWAT',
    'MENUNGGU PENILAIAN', 'MENUNGGU PUBLIKASI', 'SUDAH DINILAI',
  ]);
  assert.deepEqual(items.map((item) => item.action_status), ['incomplete', 'incomplete', 'incomplete', 'ungraded', 'unpublished', 'view']);
  assert.equal(items[4].nilai, '—');
  assert.equal(items[4].nilaiAngka, 0);
  assert.equal(items[5].nilai, '80/100');
  assert.equal(items[5].dikumpulkan, '2026-12-09');
  assert.equal(items[5].attempt_id, 'graded-a');
  assert.ok(items.every((item) => item.assessment_type === 'Kuis'));
  assert.deepEqual(summary, { total: 6, completed: 3, graded: 1, scoreTotal: 80, missed: 1 });
});

test('combines task and quiz results in average and completion statistics', () => {
  const stats = calculateCourseGradeStats({ total: 4, scoreTotal: 150, graded: 2, completed: 3, late: 1, missed: 1 });
  assert.deepEqual(stats, {
    rata_rata: '75,00', rata_rata_num: 75, penyelesaian: '75%', penyelesaian_num: 75,
    total_asesmen: 4, sudah_dinilai: 2, terlambat: 1, terlewat: 1,
  });
  assert.equal(calculateCourseGradeStats({ total: 0, scoreTotal: 0, graded: 0, completed: 0, late: 0, missed: 0 }).penyelesaian, '0%');
});

test('recognizes a published score of zero and prefers a completed attempt', () => {
  const quizzes = [{ id: 'quiz', title: 'Kuis' }];
  const attempts = [
    { id: 'ongoing', quiz_id: 'quiz', status: 'SEDANG_MENGERJAKAN' },
    { id: 'finished', quiz_id: 'quiz', status: 'SELESAI', submitted_at: '2026-12-09T09:00:00Z', total_score: 0, results_published: true },
  ];
  const { items, summary } = buildCourseQuizGrades(quizzes, attempts, now, formatDate);
  assert.equal(items[0].nilai, '0/100');
  assert.equal(items[0].attempt_id, 'finished');
  assert.equal(summary.graded, 1);
  assert.equal(summary.completed, 1);
});

test('counts only unfinished quizzes whose configured deadline has passed as missed', () => {
  const quizzes = [
    { id: 'past', title: 'Sudah lewat', end_at: '2026-12-09T09:59:59Z' },
    { id: 'boundary', title: 'Tepat berakhir', end_at: '2026-12-09T10:00:00Z' },
    { id: 'future', title: 'Belum lewat', end_at: '2026-12-09T10:00:01Z' },
    { id: 'no-deadline', title: 'Tanpa batas waktu', end_at: null },
    { id: 'finished', title: 'Sudah selesai', end_at: '2026-12-08T10:00:00Z' },
  ];
  const attempts = [
    { id: 'unfinished', quiz_id: 'boundary', status: 'SEDANG_MENGERJAKAN' },
    { id: 'done', quiz_id: 'finished', status: 'SELESAI', submitted_at: '2026-12-08T09:00:00Z' },
  ];
  const { items, summary } = buildCourseQuizGrades(quizzes, attempts, now, formatDate);
  assert.deepEqual(items.map((item) => item.status), [
    'TERLEWAT', 'TERLEWAT', 'BELUM DIKERJAKAN', 'BELUM DIKERJAKAN', 'MENUNGGU PENILAIAN',
  ]);
  assert.equal(summary.missed, 2);
  const stats = calculateCourseGradeStats({
    total: summary.total, scoreTotal: summary.scoreTotal, graded: summary.graded,
    completed: summary.completed, late: 1, missed: 3 + summary.missed,
  });
  assert.equal(stats.terlambat, 1);
  assert.equal(stats.terlewat, 5);
});
