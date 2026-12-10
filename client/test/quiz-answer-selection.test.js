import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getNextSelectedOptionIds,
  normalizeSelectedOptionIds,
} from '../src/pages/b6/siswa/quiz-answer-selection.js';

test('single-answer questions replace the current answer instead of toggling multiple options', () => {
  const question = { questionType: 'PILIHAN_GANDA', allowMultipleAnswers: false };

  assert.deepEqual(getNextSelectedOptionIds(question, ['option-a'], 'option-b'), ['option-b']);
  assert.deepEqual(getNextSelectedOptionIds(question, ['option-a'], 'option-a'), ['option-a']);
});

test('multiple-answer pilihan ganda toggles each selected option', () => {
  const question = { questionType: 'PILIHAN_GANDA', allowMultipleAnswers: true };

  assert.deepEqual(getNextSelectedOptionIds(question, ['option-a'], 'option-b'), ['option-a', 'option-b']);
  assert.deepEqual(getNextSelectedOptionIds(question, ['option-a', 'option-b'], 'option-a'), ['option-b']);
});

test('restored legacy answers are limited to one option when multi-select is not allowed', () => {
  const question = { questionType: 'PILIHAN_GANDA', allowMultipleAnswers: false };

  assert.deepEqual(normalizeSelectedOptionIds(question, ['option-a', 'option-b']), ['option-a']);
});

test('true-false questions remain single-select even if multi-select metadata is present', () => {
  const question = { questionType: 'BENAR_SALAH', allowMultipleAnswers: true };

  assert.deepEqual(getNextSelectedOptionIds(question, ['true'], 'false'), ['false']);
});
