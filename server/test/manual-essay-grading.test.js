import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { gradeManualEssayAnswers } from '../src/modules/b6/penilaian/grading-service.js';

test('passes every essay score to the database transaction and returns the combined grade', async (t) => {
  let request;
  t.mock.method(supabase, 'schema', () => ({ rpc(name, args) {
    request = { name, args };
    return Promise.resolve({ data: { total_score: 80, grading_status: 'SELESAI_DINILAI' }, error: null });
  } }));
  const result = await gradeManualEssayAnswers('attempt', [{ question_id: 'essay', score: 3 }]);
  assert.deepEqual(request, { name: 'grade_quiz_attempt_transactional', args: { p_attempt_id: 'attempt', p_grades: [{ question_id: 'essay', score: 3 }] } });
  assert.equal(result.total_score, 80);
  assert.equal(result.grading_status, 'SELESAI_DINILAI');
});

test('propagates invalid essay score errors from the database', async (t) => {
  t.mock.method(supabase, 'schema', () => ({ rpc() {
    return Promise.resolve({ data: null, error: { code: '22023', message: 'Nilai soal esai tidak valid' } });
  } }));
  await assert.rejects(gradeManualEssayAnswers('attempt', [{ question_id: 'essay', score: 6 }]), { statusCode: 400 });
});
