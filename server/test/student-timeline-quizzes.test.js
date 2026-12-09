import test from 'node:test';
import assert from 'node:assert/strict';
import { getStudentTimelineQuizzes } from '../src/modules/b5/student/timeline-quizzes.js';

const user = { studentId: 'student', classId: 'class' };
const course = { id: 'course', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher', subject_name: 'Bahasa Indonesia', class_name: 'X-A' };
const quiz = { id: 'quiz', title: 'Kuis Terjadwal', status: 'PUBLISHED', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher', start_at: '2026-12-09T10:00:00Z', end_at: '2026-12-09T18:00:00Z' };

function database(quizzes, attempts = []) {
  return {
    schema() {
      return {
        from(table) {
          let rows = [...(table === 'quizzes' ? quizzes : attempts)];
          const query = {
            select() { return query; },
            eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
            in(key, values) { rows = rows.filter((row) => values.includes(row[key])); return query; },
            not(key, _operator, value) { rows = rows.filter((row) => row[key] !== value && row[key] !== undefined); return query; },
            order(key) { rows.sort((a, b) => String(a[key]).localeCompare(String(b[key]))); return query; },
            then(resolve, reject) { return Promise.resolve({ data: rows, error: null }).then(resolve, reject); },
          };
          return query;
        },
      };
    },
  };
}

test('only published quizzes with both dates matching student class, subject and teacher appear', async () => {
  const quizzes = [
    quiz,
    { ...quiz, id: 'no-start', start_at: null },
    { ...quiz, id: 'no-end', end_at: null },
    { ...quiz, id: 'draft', status: 'DRAFT' },
    { ...quiz, id: 'other-class', class_id: 'other' },
    { ...quiz, id: 'other-subject', subject_id: 'other' },
    { ...quiz, id: 'other-teacher', teacher_id: 'other' },
  ];
  const rows = await getStudentTimelineQuizzes(database(quizzes), user, [course], new Date('2026-12-09T08:00:00Z'));
  assert.deepEqual(rows.map((row) => row.id), ['quiz']);
  assert.equal(rows[0].status, 'BELUM DIMULAI');
  assert.equal(rows[0].course_id, 'course');
  assert.equal(rows[0].kelas, 'Bahasa Indonesia X-A');
  assert.deepEqual([rows[0].day, rows[0].month, rows[0].year], [10, 11, 2026]);
  assert.equal(rows[0].waktu, '01.00 WIB');
  assert.equal(rows[0].deadline_iso, quiz.end_at);
});

test('completion, ongoing work and missed deadlines match the selected student only', async () => {
  const quizzes = [quiz, { ...quiz, id: 'in-progress' }, { ...quiz, id: 'missed', end_at: '2026-12-09T10:30:00Z' }];
  const attempts = [
    { quiz_id: 'quiz', student_id: 'student', status: 'SELESAI' },
    { quiz_id: 'in-progress', student_id: 'student', status: 'SEDANG_MENGERJAKAN' },
    { quiz_id: 'missed', student_id: 'another-student', status: 'SELESAI' },
  ];
  const rows = await getStudentTimelineQuizzes(database(quizzes, attempts), user, [course], new Date('2026-12-09T11:00:00Z'));
  const status = (id) => rows.find((row) => row.id === id).status;
  assert.equal(status('quiz'), 'SELESAI');
  assert.equal(status('in-progress'), 'SEDANG DIKERJAKAN');
  assert.equal(status('missed'), 'TERLEWAT');
});

test('does not expose quizzes from other enrolled classes', async () => {
  const otherCourse = { ...course, class_id: 'other' };
  assert.deepEqual(await getStudentTimelineQuizzes(database([{ ...quiz, class_id: 'other' }]), user, [otherCourse]), []);
});
