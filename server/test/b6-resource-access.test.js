import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Readable } from 'node:stream';
import { ServerResponse } from 'node:http';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-secret';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { assertBankAccess, assertQuestionAccess, assertQuizAccess } = await import('../src/modules/b6/b6-access.js');
const { default: quizzes } = await import('../src/modules/b6/kuis/quiz-routes.js');
const { default: academic } = await import('../src/modules/b6/kuis/quiz-question-routes.js');
const original = supabaseAdmin.schema;
const originalGetUser = supabaseAdmin.auth.getUser;
supabaseAdmin.auth.getUser = async (token) => ({ data: { user: { id: token } }, error: null });
const rows = {
  'master.users': [{ id: 'u1', role: 'teacher' }, { id: 'u2', role: 'teacher' }, { id: 'p1', role: 'parent' }],
  'master.teachers': [{ id: 't1', user_id: 'u1' }, { id: 't2', user_id: 'u2' }],
  'master.courses': [{ id: 'course2', teacher_id: 't2' }],
  'b6.question_banks': [{ id: 'bank1', teacher_id: 't1' }, { id: 'bank2', teacher_id: 't1' }],
  'b6.question_bank_courses': [{ question_bank_id: 'bank2', course_id: 'course2' }],
  'b6.questions': [{ id: 'q1', question_bank_id: 'bank1' }],
  'b6.quizzes': [{ id: 'quiz1', teacher_id: 't1' }],
};
supabaseAdmin.schema = (schema) => ({ from(table) {
  const filters = [];
  const q = {
    select() { return q; }, eq(k, v) { filters.push((row) => row[k] === v); return q; },
    in(k, v) { filters.push((row) => v.includes(row[k])); return q; }, limit() { return q; },
    maybeSingle() { return Promise.resolve({ data: (rows[`${schema}.${table}`] || []).find((x) => filters.every((f) => f(x))) || null, error: null }); },
    then(resolve, reject) { return Promise.resolve({ data: (rows[`${schema}.${table}`] || []).filter((x) => filters.every((f) => f(x))), error: null }).then(resolve, reject); },
  };
  return q;
} });
test.after(() => { supabaseAdmin.schema = original; supabaseAdmin.auth.getUser = originalGetUser; });
const teacher1 = { id: 'u1', role: 'teacher' };
const teacher2 = { id: 'u2', role: 'teacher' };

test('bank milik sendiri dan bank pada course yang diampu dapat diakses', async () => {
  assert.equal((await assertBankAccess(teacher1, 'bank1')).id, 'bank1');
  assert.equal((await assertBankAccess(teacher2, 'bank2')).id, 'bank2');
  await assert.rejects(assertBankAccess(teacher2, 'bank1'), { status: 404 });
});
test('soal harus berasal dari bank yang diminta dan kuis harus milik guru', async () => {
  await assertQuestionAccess(teacher1, 'q1', 'bank1');
  await assert.rejects(assertQuestionAccess(teacher1, 'q1', 'bank2'), { status: 404 });
  await assert.rejects(assertQuestionAccess(teacher2, 'q1', 'bank1'), { status: 404 });
  await assertQuizAccess(teacher1, 'quiz1');
  await assert.rejects(assertQuizAccess(teacher2, 'quiz1'), { status: 404 });
  await assert.rejects(assertQuizAccess({ role: 'parent' }, 'quiz1'), { status: 404 });
});
const app = express();
app.use(express.json()); app.use('/quizzes', quizzes); app.use('/academic', academic);
const request = (path, method, token) => new Promise((resolve, reject) => {
  const req = new Readable({ read() { this.push(null); } }); req.method = method; req.url = path; req.headers = token ? { authorization: `Bearer ${token}` } : {};
  const res = new ServerResponse(req); res.end = () => resolve(res.statusCode); app.handle(req, res, reject);
});
test('detail kuis dan soal menolak guru lain dan orang tua', async () => {
  for (const token of ['u2', 'p1']) {
    assert.equal(await request('/quizzes/quiz1', 'GET', token), 404);
    assert.equal(await request('/academic/quizzes/quiz1/questions', 'GET', token), 404);
  }
});
test('perubahan kuis dan soal melalui API menolak permintaan tanpa login', async () => {
  for (const [path, method] of [['/quizzes/quiz1', 'DELETE'], ['/academic/quizzes/questions', 'POST'], ['/academic/quizzes/questions/q1', 'DELETE']]) {
    assert.equal(await request(path, method), 401);
  }
});
