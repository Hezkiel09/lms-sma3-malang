import test from 'node:test';
import assert from 'node:assert/strict';
import { supabaseAdmin } from '../src/config/supabase.js';
import { getStudentQuizNotifications, getTeacherQuizNotifications, sortNotifications } from '../src/modules/b5/notifications/quiz-notifications.js';
import { getNotificationsService } from '../src/modules/b5/notifications/notifications.service.js';
import { getStudentNotificationsService } from '../src/modules/b5/student/student.service.js';

function database(tables) {
  return {
    schema() {
      return {
        from(table) {
          let rows = [...(tables[table] || [])];
          let limit = Infinity;
          const query = {
            select() { return query; },
            eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
            in(key, values) { rows = rows.filter((row) => values.includes(row[key])); return query; },
            not(key, _operator, value) { rows = rows.filter((row) => row[key] !== value && row[key] !== undefined); return query; },
            order(key, { ascending }) { rows.sort((a, b) => String(a[key] || '').localeCompare(String(b[key] || '')) * (ascending ? 1 : -1)); return query; },
            limit(value) { limit = value; return query; },
            maybeSingle() { return Promise.resolve({ data: rows[0] || null, error: null }); },
            then(resolve, reject) { return Promise.resolve({ data: rows.slice(0, limit), error: null }).then(resolve, reject); },
          };
          return query;
        },
      };
    },
  };
}

const course = { id: 'course', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher' };
const quiz = { id: 'quiz', title: 'Kuis IPA', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher', status: 'PUBLISHED', created_at: '2026-12-01T00:00:00Z', results_published_at: '2026-12-09T10:00:00Z' };

test('student sees only own authorized published quiz and results already released', async () => {
  const quizzes = [quiz, { ...quiz, id: 'draft', status: 'DRAFT' }, { ...quiz, id: 'wrong-class', class_id: 'other' }, { ...quiz, id: 'wrong-teacher', teacher_id: 'other' }];
  const attempts = [
    { id: 'mine', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-09T09:00:00Z' },
    { id: 'late', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: 85, submitted_at: '2026-12-09T11:00:00Z' },
    { id: 'other', quiz_id: 'quiz', student_id: 'other', status: 'SELESAI', total_score: 90, submitted_at: '2026-12-09T09:00:00Z' },
    { id: 'ungraded', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: null, submitted_at: '2026-12-09T09:00:00Z' },
  ];
  const items = await getStudentQuizNotifications(database({ quizzes, quiz_attempts: attempts }), { studentId: 'student', classId: 'class' }, [course]);
  assert.deepEqual(items.map((item) => item.id), ['quiz-published-quiz', 'quiz-result-mine']);
  assert.equal(items[0].course_id, 'course');
  assert.equal(items[1].attempt_id, 'mine');
});

test('teacher sees completed attempts from own quizzes, including without assignment notifications', async (t) => {
  const db = database({
    quizzes: [quiz, { ...quiz, id: 'other', teacher_id: 'other' }], courses: [course],
    quiz_attempts: [
      { id: 'done', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', submitted_at: '2026-12-09T10:00:00Z' },
      { id: 'ongoing', quiz_id: 'quiz', student_id: 'student', status: 'SEDANG_MENGERJAKAN', submitted_at: null },
      { id: 'other-done', quiz_id: 'other', student_id: 'student', status: 'SELESAI', submitted_at: '2026-12-09T10:00:00Z' },
    ],
    students: [{ id: 'student', name: 'Ani' }], assignments: [],
  });
  const items = await getTeacherQuizNotifications(db, 'teacher');
  assert.deepEqual(items.map((item) => item.id), ['quiz-submission-done']);
  assert.equal(items[0].course_id, 'course');
  assert.match(items[0].text, /Ani menyelesaikan kuis Kuis IPA/);
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  assert.deepEqual((await getNotificationsService('teacher')).map((item) => item.id), ['quiz-submission-done']);
});

test('combined task and quiz notifications are sorted by event time', () => {
  const rows = sortNotifications([{ id: 'old-task', event_at: '2026-12-01T00:00:00Z' }, { id: 'new-quiz', event_at: '2026-12-09T00:00:00Z' }]);
  assert.deepEqual(rows.map((row) => row.id), ['new-quiz', 'old-task']);
});

test('student notifications include quiz events even without assignment data', async (t) => {
  const db = database({
    course_details: [course], student_courses: [], assignments: [], submissions: [],
    quizzes: [quiz], quiz_attempts: [{ id: 'attempt', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: 75, submitted_at: '2026-12-09T09:00:00Z' }],
  });
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  const items = await getStudentNotificationsService({ studentId: 'student', classId: 'class' });
  assert.deepEqual(items.map((item) => item.id), ['quiz-result-attempt', 'quiz-published-quiz']);
});

test('assignment grade notification carries the submission ID needed to open its detail', async (t) => {
  const db = database({
    course_details: [course], student_courses: [],
    assignments: [{ id: 'task', course_id: 'course', title: 'Tugas', created_at: '2026-12-01T00:00:00Z' }],
    submissions: [{ id: 'submission', assignment_id: 'task', student_id: 'student', score: 80, graded_at: '2026-12-09T09:00:00Z' }],
  });
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  const items = await getStudentNotificationsService({ studentId: 'student', classId: 'class' });
  const grade = items.find((item) => item.type === 'grade');
  assert.equal(grade.submission_id, 'submission');
  assert.equal(grade.assignmentId, 'task');
});
