import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { gradeManualEssayAnswers } from '../src/modules/b6/services/grading-service.js';

function mockGradingDatabase(t) {
  const attempt = { id: 'attempt', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', submitted_at: '2026-12-09T10:00:00Z', total_score: null };
  const questions = [
    { id: 'qq1', question_id: 'choice', points: 5, question_order: 1, questions: { id: 'choice', question_type: 'PILIHAN_GANDA', question_options: [{ id: 'correct', is_correct: true }] } },
    { id: 'qq2', question_id: 'essay', points: 5, question_order: 2, questions: { id: 'essay', question_type: 'ESAI' } },
  ];
  const answers = [
    { id: 'answer1', attempt_id: 'attempt', question_id: 'choice', student_answer_options: [{ option_id: 'correct' }] },
    { id: 'answer2', attempt_id: 'attempt', question_id: 'essay', score: null, text_answer: 'Jawaban' },
  ];
  let writes = 0;
  t.mock.method(supabase, 'schema', () => ({
    from(table) {
      let updateValues;
      const result = () => ({ data: table === 'quiz_attempts' ? { ...attempt } : table === 'quiz_questions' ? questions : answers, error: null });
      const query = {
        select() { return query; },
        eq() { return query; },
        maybeSingle() { return Promise.resolve(result()); },
        order() { return Promise.resolve(result()); },
        update(values) { updateValues = values; return query; },
        single() { Object.assign(attempt, updateValues); writes += 1; return Promise.resolve(result()); },
        upsert(values) {
          writes += 1;
          const existing = answers.find((answer) => answer.question_id === values.question_id);
          if (existing) Object.assign(existing, values);
          else answers.push({ ...values, student_answer_options: [] });
          return Promise.resolve({ error: null });
        },
        then(resolve, reject) { return Promise.resolve(result()).then(resolve, reject); },
      };
      return query;
    },
  }));
  return { attempt, answers, getWrites: () => writes };
}

test('saves essay score and recalculates the combined quiz score', async (t) => {
  const db = mockGradingDatabase(t);
  const result = await gradeManualEssayAnswers('attempt', [{ question_id: 'essay', score: 3 }]);
  assert.equal(result.total_score, 80);
  assert.equal(result.grading_status, 'SELESAI_DINILAI');
  assert.equal(db.answers.find((answer) => answer.question_id === 'essay').score, 3);
  assert.equal(db.attempt.total_score, 80);
});

test('rejects essay scores outside the question limit before writing', async (t) => {
  const db = mockGradingDatabase(t);
  await assert.rejects(gradeManualEssayAnswers('attempt', [{ question_id: 'essay', score: 6 }]), { statusCode: 400 });
  assert.equal(db.getWrites(), 0);
});
