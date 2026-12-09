import test from 'node:test';
import assert from 'node:assert/strict';
import { getReturnTarget, navigateToReturn, returnNavigationState } from '../src/lib/returnNavigation.js';
import { getQuizNotificationDestination } from '../src/pages/b5/quizNotificationNavigation.js';

const location = (pathname, search = '', state = null) => ({ pathname, search, hash: '', state });

test('a quiz result opened from a notification returns to the student dashboard', () => {
  const dashboard = location('/dashboard-siswa');
  const notification = getQuizNotificationDestination({ type: 'quiz_result', course_id: 'course', attempt_id: 'attempt' });
  const resultState = { ...notification.state, ...returnNavigationState(dashboard) };
  const calls = [];
  navigateToReturn((...args) => calls.push(args), resultState, '/fallback', ['/siswa/hasil-akhir', '/siswa/mengerjakan-kuis']);
  assert.equal(calls[0][0].pathname, '/dashboard-siswa');
  assert.equal(calls[0][1].replace, true);
});

test('quiz work and result keep the course tab and the course previous page', () => {
  const dashboard = location('/dashboard-siswa');
  const course = location('/kelas/detail/course', '?tab=kuis', returnNavigationState(dashboard));
  const workState = { quizCourseId: 'course', ...returnNavigationState(course) };
  const resultState = { quizCourseId: workState.quizCourseId, returnTo: workState.returnTo };
  const calls = [];
  navigateToReturn((...args) => calls.push(args), resultState, '/fallback');
  assert.deepEqual(calls[0][0], { pathname: '/kelas/detail/course', search: '?tab=kuis', hash: '' });
  assert.equal(getReturnTarget(calls[0][1].state).pathname, '/dashboard-siswa');
});

test('returns to the exact grade tab or task source including search and navigation state', () => {
  const course = location('/kelas/detail/course', '?tab=nilai', { marker: 'course' });
  const state = returnNavigationState(course);
  const calls = [];
  navigateToReturn((...args) => calls.push(args), state, '/fallback');
  assert.equal(calls[0][0].search, '?tab=nilai');
  assert.deepEqual(calls[0][1].state, { marker: 'course' });
});

test('direct links and unsafe or excluded return paths use the fallback', () => {
  for (const state of [null, { returnTo: { pathname: '//external.example' } }, { returnTo: { pathname: '/siswa/mengerjakan-kuis' } }, { returnTo: { pathname: '/\\external.example' } }]) {
    const calls = [];
    navigateToReturn((...args) => calls.push(args), state, '/dashboard-siswa', ['/siswa/mengerjakan-kuis']);
    assert.equal(calls[0][0], '/dashboard-siswa');
  }
});

test('question editing can restore the bank selection or the question detail', () => {
  const selectedBank = location('/b6/bank-soal', '', { restoreStep: 3, restoreKelas: { id: 'class' }, restoreMapel: { id: 'subject' } });
  const questionDetail = location('/b6/bank-soal/lihat-soal', '?bankId=bank&questionId=question', { bankId: 'bank', questionId: 'question' });
  for (const source of [selectedBank, questionDetail]) {
    const calls = [];
    navigateToReturn((...args) => calls.push(args), returnNavigationState(source), '/b6/bank-soal');
    assert.equal(calls[0][0].pathname, source.pathname);
    assert.deepEqual(calls[0][1].state, source.state);
  }
});
