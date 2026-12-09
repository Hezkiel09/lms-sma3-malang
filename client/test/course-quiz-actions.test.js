import test from 'node:test';
import assert from 'node:assert/strict';
import { getCourseQuizAction } from '../src/pages/b5/student/courseQuizActions.js';

const now = Date.parse('2026-12-08T04:00:00Z');
const quiz = { id: 'quiz-1', status: 'PUBLISHED', start_at: '2026-12-08T03:00:00Z', end_at: '2026-12-08T05:00:00Z' };

test('starts or resumes a published quiz only within its availability window', () => {
  assert.deepEqual(getCourseQuizAction(quiz, [], now), { type: 'start', label: 'Kerjakan Kuis' });
  assert.deepEqual(getCourseQuizAction(quiz, [{ quiz_id: 'quiz-1', status: 'SEDANG_MENGERJAKAN' }], now), { type: 'start', label: 'Lanjutkan Kuis' });
  assert.deepEqual(getCourseQuizAction(quiz, [], now - 7200000), { type: 'unavailable', label: 'Belum dimulai' });
  assert.deepEqual(getCourseQuizAction(quiz, [], now + 7200000), { type: 'unavailable', label: 'Waktu berakhir' });
});

test('opens the completed attempt even after the quiz window ends', () => {
  const attempts = [
    { id: 'other-attempt', quiz_id: 'quiz-2', status: 'SELESAI' },
    { id: 'finished-attempt', quiz_id: 'quiz-1', status: 'SELESAI' },
  ];
  assert.deepEqual(getCourseQuizAction(quiz, attempts, now + 7200000), {
    type: 'result', label: 'Lihat Hasil', attemptId: 'finished-attempt',
  });
});
