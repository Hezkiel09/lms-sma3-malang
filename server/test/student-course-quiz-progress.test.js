import test from 'node:test';
import assert from 'node:assert/strict';
import { supabaseAdmin } from '../src/config/supabase.js';
import { getCourseQuizProgress } from '../src/modules/b5/student/course-quiz-progress.js';
import { getStudentCoursesService } from '../src/modules/b5/student/student.service.js';

function database(tables, failingTable = '') {
  return {
    schema() {
      return {
        from(table) {
          let rows = [...(tables[table] || [])];
          let start = 0;
          let end = Infinity;
          const query = {
            select() { return query; },
            eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
            in(key, values) { rows = rows.filter((row) => values.includes(row[key])); return query; },
            order(key, { ascending }) { rows.sort((a, b) => String(a[key]).localeCompare(String(b[key])) * (ascending ? 1 : -1)); return query; },
            range(from, to) { start = from; end = to + 1; return query; },
            then(resolve, reject) { return Promise.resolve({ data: rows.slice(start, end), error: table === failingTable ? new Error('Database unavailable') : null }).then(resolve, reject); },
          };
          return query;
        },
      };
    },
  };
}

const user = { studentId: 'student', classId: 'class' };
const course = { id: 'course', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher', subject_name: 'Matematika', class_name: 'X-A' };
const quiz = { id: 'q1', class_id: 'class', subject_id: 'subject', teacher_id: 'teacher', status: 'PUBLISHED' };

test('counts only published quizzes in the matching course and unique completed attempts for this student', async () => {
  const quizzes = [quiz, { ...quiz, id: 'q2' }, { ...quiz, id: 'draft', status: 'DRAFT' }, { ...quiz, id: 'other-class', class_id: 'other' }, { ...quiz, id: 'other-subject', subject_id: 'other' }, { ...quiz, id: 'other-teacher', teacher_id: 'other' }];
  const attempts = [
    { id: 'a1', quiz_id: 'q1', student_id: 'student', status: 'SELESAI', total_score: null },
    { id: 'a2', quiz_id: 'q1', student_id: 'student', status: 'SELESAI' },
    { id: 'a3', quiz_id: 'q2', student_id: 'student', status: 'SEDANG_MENGERJAKAN' },
    { id: 'a4', quiz_id: 'q2', student_id: 'other', status: 'SELESAI' },
  ];
  const otherCourse = { ...course, id: 'other-course', class_id: 'other' };
  const result = await getCourseQuizProgress(database({ quizzes, quiz_attempts: attempts }), user, [course, otherCourse]);
  assert.deepEqual(result.get('course'), { total: 2, completed: 1 });
  assert.deepEqual(result.get('other-course'), { total: 0, completed: 0 });
});

test('counts published quizzes beyond the first database page', async () => {
  const quizzes = Array.from({ length: 501 }, (_, i) => ({ ...quiz, id: `q${String(i).padStart(3, '0')}` }));
  const result = await getCourseQuizProgress(database({ quizzes }), user, [course]);
  assert.deepEqual(result.get('course'), { total: 501, completed: 0 });
});

test('course progress combines distinct completed materials, tasks and quizzes', async (t) => {
  const db = database({
    course_details: [course], student_courses: [],
    course_sections: [{ id: 'section', course_id: 'course' }],
    materials: [{ id: 'm1', section_id: 'section', status: 'published' }, { id: 'm2', section_id: 'section', status: 'published' }],
    material_progress: [{ material_id: 'm1', student_id: 'student' }, { material_id: 'm1', student_id: 'student' }],
    assignments: [{ id: 'task', course_id: 'course' }],
    submissions: [{ assignment_id: 'task', student_id: 'student' }, { assignment_id: 'task', student_id: 'student' }],
    quizzes: [quiz, { ...quiz, id: 'q2' }],
    quiz_attempts: [{ id: 'a1', quiz_id: 'q1', student_id: 'student', status: 'SELESAI', total_score: null }],
  });
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  const [result] = await getStudentCoursesService(user);
  assert.deepEqual({ materi: result.materi, tugas: result.tugas, kuis: result.kuis, total: result.total_items, completed: result.completed_items, progress: result.progress },
    { materi: 2, tugas: 1, kuis: 2, total: 5, completed: 3, progress: 60 });
});

test('quiz data failure is not displayed as a false zero or partial progress', async (t) => {
  const db = database({ course_details: [course], student_courses: [], quizzes: [] }, 'quizzes');
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  t.mock.method(console, 'error', () => {});
  const [result] = await getStudentCoursesService(user);
  assert.equal(result.kuis, null);
  assert.equal(result.progress, null);
  assert.equal(result.total_items, null);
});

test('progress reaches 100% for a completed quiz without waiting for its grade', async (t) => {
  const db = database({
    course_details: [course], student_courses: [], quizzes: [quiz],
    quiz_attempts: [{ id: 'a', quiz_id: 'q1', student_id: 'student', status: 'SELESAI', total_score: null }],
  });
  t.mock.method(supabaseAdmin, 'schema', () => db.schema());
  const [result] = await getStudentCoursesService(user);
  assert.equal(result.kuis, 1);
  assert.equal(result.progress, 100);
});
