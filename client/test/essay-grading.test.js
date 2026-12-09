import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareEssayGrades } from '../src/pages/b5/teacher/essay-grading.js';

const questions = [
  { question_id: 'q1', question_order: 1, points: 5 },
  { question_id: 'q2', question_order: 2, points: 10 },
];

test('accepts zero, decimal, and maximum essay scores', () => {
  assert.deepEqual(prepareEssayGrades(questions, { q1: '0', q2: '7.5' }), [
    { question_id: 'q1', score: 0 }, { question_id: 'q2', score: 7.5 },
  ]);
  assert.equal(prepareEssayGrades(questions, { q1: '5', q2: '10' })[1].score, 10);
});

test('requires a valid score for every essay within its question limit', () => {
  for (const value of ['', ' ', '-1', '6', 'abc']) {
    assert.throws(() => prepareEssayGrades(questions, { q1: value, q2: '5' }), /soal esai 1/);
  }
  assert.throws(() => prepareEssayGrades(questions, { q1: '3' }), /soal esai 2/);
  assert.throws(() => prepareEssayGrades([], {}), /Tidak ada soal esai/);
});
