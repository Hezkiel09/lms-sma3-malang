import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuizNotificationDestination } from '../src/pages/b5/quizNotificationNavigation.js';

test('opens published quiz at the course quiz tab', () => {
  assert.deepEqual(getQuizNotificationDestination({ type: 'quiz_published', course_id: 'course' }), { pathname: '/kelas/detail/course?tab=kuis' });
});

test('opens the correct quiz result and preserves its return tab', () => {
  assert.deepEqual(getQuizNotificationDestination({ type: 'quiz_result', course_id: 'course', attempt_id: 'attempt' }), {
    pathname: '/siswa/hasil-akhir?attemptId=attempt', state: { quizCourseId: 'course', quizReturnTab: 'nilai' },
  });
});

test('opens the teacher grade tab and preserves non-quiz notification behavior', () => {
  assert.equal(getQuizNotificationDestination({ type: 'quiz_submission', course_id: 'course' }).pathname, '/kelas/detail/course?tab=nilai');
  assert.equal(getQuizNotificationDestination({ type: 'quiz_submission' }).pathname, '/b6/lihat-kuis');
  assert.equal(getQuizNotificationDestination({ assignmentId: 'task' }), null);
});
