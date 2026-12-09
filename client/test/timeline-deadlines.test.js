import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeTimelineDeadlines } from '../src/pages/b5/student/timelineDeadlines.js';

test('orders unfinished assignments and quizzes by deadline while excluding completed items', () => {
  const assignments = [
    { id: 'task', status: 'BELUM DIKERJAKAN', deadline_iso: '2026-12-10T10:00:00Z' },
    { id: 'done-task', status: 'SELESAI', deadline_iso: '2026-12-08T10:00:00Z' },
  ];
  const quizzes = [
    { id: 'quiz', status: 'BELUM DIMULAI', deadline_iso: '2026-12-09T10:00:00Z' },
    { id: 'done-quiz', status: 'SELESAI', deadline_iso: '2026-12-08T09:00:00Z' },
  ];
  assert.deepEqual(mergeTimelineDeadlines(assignments, quizzes).map((item) => item.id), ['quiz', 'task']);
});
