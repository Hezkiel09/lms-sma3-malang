import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Readable } from 'node:stream';
import { ServerResponse } from 'node:http';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-key';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { default: banks } = await import('../src/modules/b6/bank-soal/question-bank-routes.js');
const { default: options } = await import('../src/modules/b6/bank-soal/question-options-routes.js');
const { default: imports } = await import('../src/modules/b6/bank-soal/question-import-routes.js');

const originalGetUser = supabaseAdmin.auth.getUser;
const originalSchema = supabaseAdmin.schema;
let bankQueries = 0;
supabaseAdmin.auth.getUser = async (token) => token === 'invalid'
  ? { data: { user: null }, error: new Error('invalid token') }
  : { data: { user: { id: token } }, error: null };
supabaseAdmin.schema = (schema) => ({
  from(table) {
    if (schema === 'master' && table === 'teachers') {
      const query = { select() { return query; }, eq() { return query; }, async maybeSingle() { return { data: { id: 'teacher' }, error: null }; } };
      return query;
    }
    if (schema === 'master' && table === 'users') {
      let userId;
      const query = {
        select() { return query; },
        eq(_field, value) { userId = value; return query; },
        async maybeSingle() { return { data: { id: userId, role: userId, name: userId, email: `${userId}@example.test` }, error: null }; },
      };
      return query;
    }
    if (schema === 'b6') {
      bankQueries += 1;
      const query = {
        select() { return query; },
        eq() { return query; },
        order() { return query; },
        async maybeSingle() {
          if (table === 'question_banks') return { data: { id: 'bank-a', teacher_id: 'teacher' }, error: null };
          if (table === 'questions') return { data: { id: 'q-a', question_bank_id: 'bank-a' }, error: null };
          return { data: null, error: null };
        },
        then(resolve, reject) { return Promise.resolve({ data: [], error: null }).then(resolve, reject); },
      };
      return query;
    }
    throw new Error(`Unexpected query ${schema}.${table}`);
  },
});

const app = express();
app.use(express.json());
app.use('/banks', banks);
app.use('/options', options);
app.use('/imports', imports);
test.after(() => {
  supabaseAdmin.auth.getUser = originalGetUser;
  supabaseAdmin.schema = originalSchema;
});
const request = (path, token, method = 'GET') => new Promise((resolve, reject) => {
  const req = new Readable({ read() { this.push(null); } });
  req.method = method;
  req.url = path;
  req.headers = token ? { authorization: `Bearer ${token}` } : {};
  const res = new ServerResponse(req);
  res.end = (body) => {
    const status = res.statusCode;
    resolve({ status, json: async () => JSON.parse(String(body || '{}')) });
  };
  app.handle(req, res, reject);
});

test('akses bank soal dan sub-rutenya tanpa login atau dengan token invalid ditolak sebelum membaca data', async () => {
  const before = bankQueries;
  for (const [path, method] of [['/banks', 'GET'], ['/banks/bank-a', 'GET'], ['/banks/bank-a', 'DELETE'], ['/banks/bank-a/questions', 'GET'], ['/banks/bank-a/questions/manual', 'POST'], ['/options/question/q-a', 'GET'], ['/imports', 'GET']]) {
    assert.equal((await request(path, null, method)).status, 401, `${method} ${path}`);
  }
  assert.equal((await request('/banks', 'invalid')).status, 401);
  assert.equal(bankQueries, before);
});

test('siswa dan orang tua tidak dapat mengakses bank soal, opsi, atau riwayat impor', async () => {
  const before = bankQueries;
  for (const role of ['student', 'parent']) {
    for (const path of ['/banks', '/banks/bank-a/questions', '/options/question/q-a', '/imports']) {
      assert.equal((await request(path, role)).status, 403, `${role} ${path}`);
    }
  }
  assert.equal(bankQueries, before);
});

test('guru dan admin tetap dapat membaca daftar bank dan soal setelah login', async () => {
  for (const role of ['teacher', 'admin']) {
    for (const path of ['/banks', '/banks/bank-a/questions', '/options/question/q-a', '/imports']) {
      const res = await request(path, role);
      assert.equal(res.status, 200, `${role} ${path}`);
      assert.deepEqual((await res.json()).data, []);
    }
  }
});
