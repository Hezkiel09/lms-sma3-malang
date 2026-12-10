import test from 'node:test';
import assert from 'node:assert/strict';
import { getPublishedCourseQuizzes } from '../src/pages/b5/teacher/courseQuizzes.js';

test('only includes published quizzes belonging to the course class, subject, and teacher', () => {
  const course = { class_id: 'kelas-a', subject_id: 'mapel-a', teacher_id: 'guru-a' };
  const base = { class_id: 'kelas-a', subject_id: 'mapel-a', teacher_id: 'guru-a' };
  const quizzes = [
    { ...base, id: 'match', status: 'PUBLISHED' },
    { ...base, id: 'draft', status: 'DRAFT' },
    { ...base, id: 'other-class', class_id: 'kelas-b', status: 'PUBLISHED' },
    { ...base, id: 'other-subject', subject_id: 'mapel-b', status: 'PUBLISHED' },
    { ...base, id: 'other-teacher', teacher_id: 'guru-b', status: 'PUBLISHED' },
  ];

  assert.deepEqual(getPublishedCourseQuizzes(quizzes, course).map((quiz) => quiz.id), ['match']);
});

test('does not show quizzes when course identity is incomplete', () => {
  const quiz = { status: 'PUBLISHED', class_id: 'kelas-a', subject_id: 'mapel-a', teacher_id: 'guru-a' };
  assert.deepEqual(getPublishedCourseQuizzes([quiz], null), []);
  assert.deepEqual(getPublishedCourseQuizzes([quiz], { class_id: 'kelas-a', subject_id: 'mapel-a' }), []);
});
