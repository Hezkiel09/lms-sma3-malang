import test from 'node:test';
import assert from 'node:assert/strict';
import { getClientDeadline, getRemainingQuizSeconds } from '../src/pages/b6/siswa/quizTimer.js';

test('counts down using the server duration even when the device clock differs', () => {
  const clientNow = Date.parse('2026-12-09T05:00:00Z');
  const deadline = getClientDeadline({ server_now: '2026-12-09T10:00:00Z', deadline_at: '2026-12-09T10:02:00Z' }, clientNow);
  assert.equal(getRemainingQuizSeconds(deadline, clientNow), 120);
  assert.equal(getRemainingQuizSeconds(deadline, clientNow + 119500), 1);
  assert.equal(getRemainingQuizSeconds(deadline, clientNow + 150000), 0);
});

test('does not accept a missing or invalid server deadline', () => {
  assert.throws(() => getClientDeadline({ server_now: 'bad' }), /Batas waktu/);
});
