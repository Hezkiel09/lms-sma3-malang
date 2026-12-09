import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { gradeAttempt, gradeManualEssayAnswers } from '../src/modules/b6/penilaian/grading-service.js';

test('automatic grading calls the transaction and returns its result', async (t) => {
  let request;
  t.mock.method(supabase, 'schema', (schema) => ({ rpc(name, args) {
    request = { schema, name, args };
    return Promise.resolve({ data: { attempt_id: 'a1', grading_status: 'SELESAI_DINILAI', total_score: 75 }, error: null });
  } }));
  const result = await gradeAttempt('a1');
  assert.deepEqual(request, { schema: 'b6', name: 'grade_quiz_attempt_transactional', args: { p_attempt_id: 'a1', p_grades: null } });
  assert.equal(result.total_score, 75);
});

test('essay scores are sent as numbers in a single transaction', async (t) => {
  let args;
  t.mock.method(supabase, 'schema', () => ({ rpc(_name, input) {
    args = input;
    return Promise.resolve({ data: { grading_status: 'SELESAI_DINILAI', total_score: 80 }, error: null });
  } }));
  const result = await gradeManualEssayAnswers('a1', [{ question_id: 'q1', score: '3.5' }]);
  assert.deepEqual(args.p_grades, [{ question_id: 'q1', score: 3.5 }]);
  assert.equal(result.total_score, 80);
  await assert.rejects(gradeManualEssayAnswers('a1', [{ question_id: 'q1', score: 'invalid' }]), { statusCode: 400 });
});

test('database execution errors do not fall back to the non-transactional flow', async (t) => {
  t.mock.method(supabase, 'schema', () => ({ rpc() {
    return Promise.resolve({ data: null, error: { code: 'P0001', message: 'Attempt belum selesai' } });
  }, from() { assert.fail('Database errors must not use the legacy flow'); } }));
  await assert.rejects(gradeAttempt('a1'), { statusCode: 409 });
});

test('network errors are not treated as a missing database function', async (t) => {
  t.mock.method(supabase, 'schema', () => ({ rpc() {
    return Promise.resolve({ data: null, error: { code: '', message: 'Koneksi terputus' } });
  }, from() { assert.fail('Network errors must not use the legacy flow'); } }));
  await assert.rejects(gradeAttempt('a1'), { message: 'Koneksi terputus' });
});
