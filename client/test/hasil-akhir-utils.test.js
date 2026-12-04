import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countUnansweredQuestions,
  formatDuration,
  getEssayAnswerSummary,
  isQuestionAnswered,
} from '../src/pages/siswa/hasil-akhir-utils.js';

test('formats sub-minute attempts without rounding them down to zero minutes', () => {
  assert.equal(formatDuration(0), '0 detik');
  assert.equal(formatDuration(42), '42 detik');
  assert.equal(formatDuration(65), '1 menit');
});

test('counts essay text and selected options as answered, but not blank responses', () => {
  const questions = [
    { answer: { options: [{ id: 'option-1' }] } },
    { answer: { text_answer: '  Jawaban esai  ' } },
    { answer: { text_answer: '  ', options: [] } },
    { answer: null },
  ];

  assert.equal(isQuestionAnswered(questions[0]), true);
  assert.equal(isQuestionAnswered(questions[1]), true);
  assert.equal(countUnansweredQuestions(questions), 2);
});

test('summarizes answered essays separately from objectively correct and wrong answers', () => {
  const questions = [
    { question_type: 'Esai', answer: { text_answer: 'Jawaban siswa', score: 3 } },
    { question_type: 'ESSAY', answer: { text_answer: 'Jawaban belum dinilai', score: null } },
    { question_type: 'ESAI', answer: { text_answer: '   ' } },
    { question_type: 'Pilihan Ganda', answer: { options: [{ id: 'option-1' }] } },
  ];

  assert.deepEqual(getEssayAnswerSummary(questions, false), {
    totalCount: 3,
    answeredCount: 2,
    gradedCount: 0,
    pendingCount: 2,
  });
  assert.deepEqual(getEssayAnswerSummary(questions, true), {
    totalCount: 3,
    answeredCount: 2,
    gradedCount: 1,
    pendingCount: 1,
  });
});
