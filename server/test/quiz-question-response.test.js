import assert from 'node:assert/strict';
import test from 'node:test';
import { formatQuizQuestionForDelivery } from '../src/modules/b6/services/quiz-question-response.js';

const makeQuestion = (questionType, correctOptionCount) => ({
  id: 'quiz-question-1',
  questions: {
    question_type: questionType,
    options: ['A', 'B', 'C'].map((option_label, index) => ({
      id: `option-${index + 1}`,
      option_label,
      option_text: `Pilihan ${option_label}`,
      is_correct: index < correctOptionCount,
    })),
  },
});

test('marks multiple-answer pilihan ganda without exposing answer keys', () => {
  const formatted = formatQuizQuestionForDelivery(makeQuestion('PILIHAN_GANDA', 2));

  assert.equal(formatted.questions.allow_multiple_answers, true);
  assert.ok(formatted.questions.options.every((option) => !Object.hasOwn(option, 'is_correct')));
});

test('marks single-answer pilihan ganda as single-select', () => {
  const formatted = formatQuizQuestionForDelivery(makeQuestion('PILIHAN_GANDA', 1));

  assert.equal(formatted.questions.allow_multiple_answers, false);
});

test('does not enable multi-select for non-pilihan-ganda questions', () => {
  const formatted = formatQuizQuestionForDelivery(makeQuestion('BENAR_SALAH', 2));

  assert.equal(formatted.questions.allow_multiple_answers, false);
});
