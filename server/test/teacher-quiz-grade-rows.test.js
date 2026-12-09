import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTeacherQuizRows, filterTeacherGradeRows } from '../src/modules/b5/grades/quiz-grade-rows.js';

const now = new Date('2026-12-09T10:00:00Z');
const formatDate = (value) => value ? value.slice(0, 10) : '--';
const students = [{ id: 's1', name: 'Ani', nis: '001' }, { id: 's2', name: 'Budi', nis: '002' }];
const quizzes = [
  { id: 'essay', title: 'Kuis Esai', status: 'PUBLISHED', end_at: '2026-12-10T10:00:00Z', quiz_questions: [{ question_id: 'q1', questions: { question_type: 'ESAI' } }] },
  { id: 'choice', title: 'Kuis Pilihan', status: 'PUBLISHED', end_at: '2026-12-08T10:00:00Z', quiz_questions: [{ question_id: 'q2', questions: { question_type: 'PILIHAN_GANDA' } }] },
  { id: 'draft', title: 'Kuis Draf', status: 'DRAFT', quiz_questions: [] },
];

test('maps quiz submissions, statuses, and essay grading access per student', () => {
  const attempts = [
    { id: 'essay-done', quiz_id: 'essay', student_id: 's1', status: 'SELESAI', total_score: null, submitted_at: '2026-12-09T09:00:00Z' },
    { id: 'choice-done', quiz_id: 'choice', student_id: 's1', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-08T09:00:00Z' },
    { id: 'essay-active', quiz_id: 'essay', student_id: 's2', status: 'SEDANG_MENGERJAKAN', total_score: null },
  ];
  const rows = buildTeacherQuizRows(quizzes, students, attempts, now, formatDate);
  assert.equal(rows.length, 6);
  const find = (student, quiz) => rows.find((row) => row.student_id === student && row.quiz_id === quiz);
  assert.equal(find('s1', 'essay').status, 'BELUM DINILAI');
  assert.equal(find('s1', 'essay').can_grade_essay, true);
  assert.equal(find('s1', 'essay').submitted_at_formatted, '2026-12-09');
  assert.equal(find('s1', 'choice').score, 0);
  assert.equal(find('s1', 'choice').status, 'SUDAH DINILAI');
  assert.equal(find('s1', 'choice').can_grade_essay, false);
  assert.equal(find('s2', 'essay').status, 'SEDANG DIKERJAKAN');
  assert.equal(find('s2', 'essay').can_grade_essay, false);
  assert.equal(find('s2', 'choice').status, 'TERLEWAT');
  assert.equal(find('s1', 'draft').status, 'DRAF');
});

test('assessment type, selected quiz, and student search filters work together', () => {
  const quizRows = buildTeacherQuizRows(quizzes, students, [], now, formatDate);
  const rows = [...quizRows, { assessment_id: 'assignment', jenis_asesmen: 'TUGAS', student_name: 'Ani', student_nis: '001' }];
  assert.equal(filterTeacherGradeRows(rows, { jenis: 'KUIS' }).length, 6);
  assert.equal(filterTeacherGradeRows(rows, { jenis: 'TUGAS' }).length, 1);
  const filtered = filterTeacherGradeRows(rows, { jenis: 'KUIS', assignmentId: 'essay', search: '002' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].student_name, 'Budi');
  assert.equal(filtered[0].assessment_title, 'Kuis Esai');
});

test('prefers a finished attempt and hides grading when all essays have been scored', () => {
  const attempts = [
    { id: 'running', quiz_id: 'essay', student_id: 's1', status: 'SEDANG_MENGERJAKAN' },
    { id: 'finished', quiz_id: 'essay', student_id: 's1', status: 'SELESAI', total_score: 75, submitted_at: '2026-12-09T09:00:00Z' },
  ];
  const answers = [{ attempt_id: 'finished', question_id: 'q1', score: 0 }];
  const [row] = buildTeacherQuizRows([quizzes[0]], [students[0]], attempts, now, formatDate, answers);
  assert.equal(row.attempt_id, 'finished');
  assert.equal(row.status, 'SUDAH DINILAI');
  assert.equal(row.can_grade_essay, false);
  assert.equal(row.pending_essay_count, 0);
});

test('publication requires all completed quiz attempts to be graded, even outside the displayed students', () => {
  const quiz = { ...quizzes[0] };
  const completed = { id: 'a1', quiz_id: quiz.id, student_id: 's1', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-09T08:00:00Z' };
  const pending = { id: 'a2', quiz_id: quiz.id, student_id: 'other', status: 'SUBMITTED', total_score: null, submitted_at: '2026-12-09T09:00:00Z' };
  const row = (attempts) => buildTeacherQuizRows([quiz], [students[0]], attempts, now, formatDate)[0];

  assert.equal(row([]).can_publish_results, false);
  assert.equal(row([completed, pending]).can_publish_results, false);
  assert.equal(row([completed, { ...pending, status: 'SEDANG_MENGERJAKAN' }]).can_publish_results, true);
  assert.equal(row([completed, { ...pending, total_score: 80 }]).can_publish_results, true);
});

test('publication is offered again when a later completed attempt has been graded', () => {
  const quiz = { ...quizzes[1], results_published_at: '2026-12-09T09:00:00Z' };
  const before = { id: 'a1', quiz_id: quiz.id, student_id: 's1', status: 'COMPLETED', total_score: 75, submitted_at: '2026-12-09T08:00:00Z' };
  const after = { id: 'a2', quiz_id: quiz.id, student_id: 's2', status: 'SELESAI', total_score: null, submitted_at: '2026-12-09T09:30:00Z' };
  const rows = (attempts) => buildTeacherQuizRows([quiz], students, attempts, now, formatDate);

  assert.equal(rows([before])[0].can_publish_results, false);
  assert.equal(rows([before, after])[0].can_publish_results, false);
  assert.equal(rows([before, { ...after, total_score: 90 }])[0].can_publish_results, true);
  assert.equal(rows([before])[0].status, 'SUDAH DINILAI');
  const filtered = filterTeacherGradeRows(rows([before, { ...after, total_score: 90 }]), { search: '001' });
  assert.equal(filtered[0].can_publish_results, true);
});
