import test from 'node:test';
import assert from 'node:assert/strict';
import { getStudentCourseQuizzes } from '../src/modules/b6/services/student-course-quizzes.js';

const courseId = '12345678-1234-1234-1234-123456789012';

function mockDatabase({ studentClass = 'class-a' } = {}) {
  const calls = [];
  const records = {
    'master.students': [{ user_id: 'user-a', class_id: studentClass }],
    'master.courses': [{ id: courseId, class_id: 'class-a', subject_id: 'subject-a', teacher_id: 'teacher-a' }],
    'b6.quizzes': [
      { id: 'published', class_id: 'class-a', subject_id: 'subject-a', teacher_id: 'teacher-a', status: 'PUBLISHED', quiz_questions: [{ count: 3 }] },
      { id: 'draft', class_id: 'class-a', subject_id: 'subject-a', teacher_id: 'teacher-a', status: 'DRAFT' },
      { id: 'other-class', class_id: 'class-b', subject_id: 'subject-a', teacher_id: 'teacher-a', status: 'PUBLISHED' },
      { id: 'other-subject', class_id: 'class-a', subject_id: 'subject-b', teacher_id: 'teacher-a', status: 'PUBLISHED' },
      { id: 'other-teacher', class_id: 'class-a', subject_id: 'subject-a', teacher_id: 'teacher-b', status: 'PUBLISHED' },
    ],
  };
  return {
    calls,
    schema(schema) {
      return { from(table) {
        const key = `${schema}.${table}`;
        calls.push(key);
        const filters = [];
        const result = () => ({ data: records[key].filter((row) => filters.every(([field, value]) => row[field] === value)), error: null });
        const query = {
          select() { return query; },
          eq(field, value) { filters.push([field, value]); return query; },
          maybeSingle() { const response = result(); return Promise.resolve({ ...response, data: response.data[0] || null }); },
          order() { return Promise.resolve(result()); },
        };
        return query;
      } };
    },
  };
}

test('returns published quizzes for the authorized course, with question counts', async () => {
  const db = mockDatabase();
  const result = await getStudentCourseQuizzes(db, 'user-a', courseId);
  assert.deepEqual(result.map((quiz) => quiz.id), ['published']);
  assert.equal(result[0].question_count, 3);
  assert.equal(result[0].quiz_questions, undefined);
});

test('rejects access from another class before querying quizzes', async () => {
  const db = mockDatabase({ studentClass: 'class-b' });
  await assert.rejects(getStudentCourseQuizzes(db, 'user-a', courseId), { statusCode: 404 });
  assert.equal(db.calls.includes('b6.quizzes'), false);
});

test('rejects an invalid course identifier', async () => {
  const db = mockDatabase();
  await assert.rejects(getStudentCourseQuizzes(db, 'user-a', 'invalid'), { statusCode: 400 });
  assert.equal(db.calls.length, 0);
});
