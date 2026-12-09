import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { rpcRow, throwAttemptRpcError } from '../src/modules/b6/pengerjaan/attempt-error.js';
import { finalizeAttempt, getAttemptDeadline, processExpiredQuizAttempts } from '../src/modules/b6/pengerjaan/attempt-lifecycle.js';
import { saveStudentAnswer } from '../src/modules/b6/pengerjaan/student-answer-service.js';
import { getAllAttempts, submitAttempt } from '../src/modules/b6/pengerjaan/quiz-attempt-service.js';

const START = Date.parse('2026-12-09T10:00:00Z');

function mockDatabase(t, { essay = false, gate = null, gradeFailures = 0, optionInsertFailures = 0 } = {}) {
  const attempts = [{ id: 'attempt', quiz_id: 'quiz', student_id: 'student', status: 'SEDANG_MENGERJAKAN', started_at: new Date(START).toISOString(), grading_status: 'BELUM_MULAI', total_score: null }];
  const quizzes = [{ id: 'quiz', duration_minutes: 1, end_at: null }];
  const questions = [{ id: 'qq', quiz_id: 'quiz', question_id: 'q1', points: 5, question_order: 1, questions: essay
    ? { id: 'q1', question_type: 'ESAI', question_options: [] }
    : { id: 'q1', question_type: 'PILIHAN_GANDA', question_options: [{ id: 'correct', is_correct: true }] } }];
  const answers = [];
  const options = [];
  const rpcCalls = [];
  const tables = { quiz_attempts: attempts, quizzes, quiz_questions: questions, student_answers: answers, student_answer_options: options };
  t.mock.method(supabase, 'schema', () => ({
    async rpc(name, params) {
      rpcCalls.push({ name, params });
      if (name === 'grade_quiz_attempt_transactional') {
        if (gradeFailures > 0) { gradeFailures -= 1; return { data: null, error: new Error('Database tidak tersedia') }; }
        const gradedAttempt = attempts.find((row) => row.id === params.p_attempt_id);
        if (!gradedAttempt) return { data: null, error: { code: 'P0002', message: 'Attempt tidak ditemukan' } };
        if (gradedAttempt.grading_status === 'BELUM_MULAI') {
          if (essay) gradedAttempt.grading_status = 'MENUNGGU_PENILAIAN_MANUAL';
          else {
            if (!answers.some((row) => row.attempt_id === gradedAttempt.id)) answers.push({ id: 'graded-answer', attempt_id: gradedAttempt.id, question_id: 'q1', score: 0 });
            Object.assign(gradedAttempt, { grading_status: 'SELESAI_DINILAI', total_score: 0 });
          }
        }
        return { data: structuredClone(gradedAttempt), error: null };
      }
      const attempt = attempts.find((row) => row.id === params.p_attempt_id);
      const fail = (code, message) => ({ data: null, error: { code, message } });
      if (!attempt) return fail('P0002', 'Attempt tidak ditemukan');
      if (params.p_student_id && params.p_student_id !== attempt.student_id) return fail('42501', 'Attempt bukan milik siswa');
      const quiz = quizzes.find((row) => row.id === attempt.quiz_id);
      const deadline = getAttemptDeadline(attempt, quiz);
      if (name === 'submit_quiz_attempt') {
        if (attempt.status === 'SELESAI') return { data: structuredClone(attempt), error: null };
        if (!params.p_only_if_expired || Date.now() >= deadline) {
          attempt.status = 'SELESAI';
          attempt.submitted_at = new Date(Math.min(Date.now(), deadline)).toISOString();
        }
        return { data: structuredClone(attempt), error: null };
      }
      if (name !== 'save_quiz_answer') throw new Error(`Unexpected RPC: ${name}`);
      if (attempt.status !== 'SEDANG_MENGERJAKAN' || Date.now() >= deadline) return fail('P0001', 'Waktu habis');
      if (optionInsertFailures > 0 && params.p_option_ids?.length) {
        optionInsertFailures -= 1;
        return { data: null, error: new Error('Penyimpanan pilihan gagal') };
      }
      if (gate && params.p_text_answer !== null) await gate();
      let answer = answers.find((row) => row.attempt_id === attempt.id && row.question_id === params.p_question_id);
      if (!answer) { answer = { id: `answer-${answers.length + 1}`, attempt_id: attempt.id, question_id: params.p_question_id, student_answer_options: [] }; answers.push(answer); }
      if (params.p_text_answer !== null) answer.text_answer = params.p_text_answer;
      if (params.p_option_ids !== null) {
        for (let i = options.length - 1; i >= 0; i -= 1) if (options[i].student_answer_id === answer.id) options.splice(i, 1);
        for (const option_id of new Set(params.p_option_ids)) options.push({ student_answer_id: answer.id, option_id });
      }
      return { data: structuredClone(answer), error: null };
    },
    from(table) {
      const filters = [];
      let op = 'read';
      let values;
      let fields = '';
      let first = 0;
      let last = Infinity;
      const query = {
        select(value) { fields = value || ''; return query; },
        eq(key, value) { filters.push((row) => row[key] === value); return query; },
        in(key, valuesIn) { filters.push((row) => valuesIn.includes(row[key])); return query; },
        order() { return query; },
        range(start, end) { first = start; last = end + 1; return query; },
        update(value) { op = 'update'; values = value; return query; },
        upsert(value) { op = 'upsert'; values = value; return query; },
        delete() { op = 'delete'; return query; },
        insert(value) { op = 'insert'; values = value; return query; },
        async execute() {
          if (table === 'student_answer_options' && op === 'insert' && optionInsertFailures > 0) {
            optionInsertFailures -= 1;
            return { data: null, error: new Error('Penyimpanan pilihan gagal') };
          }
          if (table === 'quiz_questions' && gradeFailures > 0) {
            gradeFailures -= 1;
            return { data: null, error: new Error('Database tidak tersedia') };
          }
          let rows = (tables[table] || []).filter((row) => filters.every((predicate) => predicate(row)));
          if (op === 'update') rows.forEach((row) => Object.assign(row, values));
          if (op === 'upsert') {
            if (table === 'student_answers' && gate && values.text_answer !== undefined) await gate();
            let row = answers.find((item) => item.attempt_id === values.attempt_id && item.question_id === values.question_id);
            if (!row) { row = { id: `answer-${answers.length + 1}`, student_answer_options: [] }; answers.push(row); }
            Object.assign(row, values);
            rows = [row];
          }
          if (op === 'delete') rows.forEach((row) => { const index = tables[table].indexOf(row); if (index >= 0) tables[table].splice(index, 1); });
          if (op === 'insert') { rows = Array.isArray(values) ? values : [values]; tables[table].push(...rows); }
          if (fields.includes('quizzes(')) rows = rows.map((row) => ({ ...row, quizzes: quizzes.find((quiz) => quiz.id === row.quiz_id) }));
          return { data: rows.slice(first, last).map((row) => structuredClone(row)), error: null };
        },
        async maybeSingle() { const result = await query.execute(); return { ...result, data: result.data[0] || null }; },
        async single() { const result = await query.execute(); return { ...result, data: result.data[0] || null }; },
        then(resolve, reject) { return query.execute().then(resolve, reject); },
      };
      return query;
    },
  }));
  return { attempts, quizzes, answers, options, rpcCalls };
}

test('deadline uses the earlier of duration and teacher end time', () => {
  const attempt = { started_at: new Date(START).toISOString() };
  assert.equal(getAttemptDeadline(attempt, { duration_minutes: 10 }), START + 600000);
  assert.equal(getAttemptDeadline(attempt, { duration_minutes: 10, end_at: new Date(START + 120000).toISOString() }), START + 120000);
  assert.throws(() => getAttemptDeadline(attempt, { duration_minutes: 0 }), { statusCode: 422 });
});

test('RPC responses and database errors preserve the API contract', () => {
  assert.deepEqual(rpcRow([{ id: 'attempt' }]), { id: 'attempt' });
  assert.deepEqual(rpcRow({ id: 'attempt' }), { id: 'attempt' });
  assert.throws(() => rpcRow(null), /tidak mengembalikan data/);
  for (const [code, statusCode] of [['P0002', 404], ['42501', 403], ['22023', 422], ['P0001', 409]]) {
    assert.throws(() => throwAttemptRpcError({ code, message: 'Kesalahan' }), { statusCode });
  }
});

test('save forwards an empty option list separately from an omitted list', async (t) => {
  const db = mockDatabase(t, { essay: true });
  t.mock.method(Date, 'now', () => START + 30000);
  await saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', text_answer: 'Jawaban' });
  await saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', option_ids: [] });
  assert.equal(db.rpcCalls[0].params.p_option_ids, null);
  assert.deepEqual(db.rpcCalls[1].params.p_option_ids, []);
  assert.equal(db.rpcCalls[1].params.p_text_answer, null);
});

test('scheduler submits and grades expired attempts, and repeated submission is idempotent', async (t) => {
  const db = mockDatabase(t);
  t.mock.method(Date, 'now', () => START + 120000);
  await processExpiredQuizAttempts();
  assert.equal(db.attempts[0].status, 'SELESAI');
  assert.equal(db.attempts[0].submitted_at, new Date(START + 60000).toISOString());
  assert.equal(db.attempts[0].grading_status, 'SELESAI_DINILAI');
  assert.equal(db.attempts[0].total_score, 0);
  await finalizeAttempt('attempt', { studentId: 'student' });
  assert.equal(db.answers.length, 1);
  await assert.rejects(finalizeAttempt('attempt', { studentId: 'other' }), { statusCode: 403 });
});

test('teacher end time closes a quiz even when the individual duration has not elapsed', async (t) => {
  const db = mockDatabase(t);
  db.quizzes[0].duration_minutes = 10;
  db.quizzes[0].end_at = new Date(START + 20000).toISOString();
  t.mock.method(Date, 'now', () => START + 21000);
  await processExpiredQuizAttempts();
  assert.equal(db.attempts[0].status, 'SELESAI');
  assert.equal(db.attempts[0].submitted_at, new Date(START + 20000).toISOString());
});

test('rejects a new answer after the deadline', async (t) => {
  const db = mockDatabase(t, { essay: true });
  t.mock.method(Date, 'now', () => START + 60000);
  await assert.rejects(saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', text_answer: 'Terlambat' }), { statusCode: 409 });
  assert.equal(db.answers.length, 0);
});

test('a failed option insert preserves the previously saved answer', async (t) => {
  const db = mockDatabase(t, { optionInsertFailures: 1 });
  db.answers.push({ id: 'answer', attempt_id: 'attempt', question_id: 'q1' });
  db.options.push({ student_answer_id: 'answer', option_id: 'old' });
  t.mock.method(Date, 'now', () => START + 30000);
  await assert.rejects(saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', option_ids: ['new'] }), /Penyimpanan pilihan gagal/);
  assert.deepEqual(db.options.map((option) => option.option_id), ['old']);
  await saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', option_ids: ['new'] });
  assert.deepEqual(db.options.map((option) => option.option_id), ['new']);
  assert.deepEqual(db.rpcCalls[1], { name: 'save_quiz_answer', params: { p_student_id: 'student', p_attempt_id: 'attempt', p_question_id: 'q1', p_text_answer: null, p_option_ids: ['new'] } });
});

test('a save accepted before the deadline finishes before automatic submission', async (t) => {
  let now = START + 59000;
  t.mock.method(Date, 'now', () => now);
  let startSave;
  let releaseSave;
  const started = new Promise((resolve) => { startSave = resolve; });
  const release = new Promise((resolve) => { releaseSave = resolve; });
  const db = mockDatabase(t, { essay: true, gate: async () => { startSave(); await release; } });
  const saving = saveStudentAnswer({ student_id: 'student', attempt_id: 'attempt', question_id: 'q1', text_answer: 'Jawaban' });
  await started;
  now = START + 61000;
  const finalizing = finalizeAttempt('attempt', { onlyIfExpired: true });
  releaseSave();
  await Promise.all([saving, finalizing]);
  assert.equal(db.answers[0].text_answer, 'Jawaban');
  assert.equal(db.attempts[0].status, 'SELESAI');
  assert.equal(db.attempts[0].grading_status, 'MENUNGGU_PENILAIAN_MANUAL');
});

test('reading attempts after a closed tab reconciles an expired attempt even before the scheduler runs', async (t) => {
  const db = mockDatabase(t);
  t.mock.method(Date, 'now', () => START + 61000);
  const rows = await getAllAttempts({ studentId: 'student', quizId: 'quiz' });
  assert.equal(rows[0].status, 'SELESAI');
  assert.equal(rows[0].total_score, null);
  assert.equal(db.attempts[0].total_score, 0);
});

test('manual submission and retry stay idempotent and do not expose unpublished scores', async (t) => {
  const db = mockDatabase(t);
  t.mock.method(Date, 'now', () => START + 30000);
  const first = await submitAttempt('attempt', 'student');
  const retry = await submitAttempt('attempt', 'student');
  assert.equal(first.status, 'SELESAI');
  assert.equal(first.total_score, null);
  assert.equal(retry.total_score, null);
  assert.equal(db.attempts[0].total_score, 0);
  assert.equal(db.attempts[0].submitted_at, new Date(START + 30000).toISOString());
});

test('grading failure after submission is retried by the scheduler', async (t) => {
  const db = mockDatabase(t, { gradeFailures: 2 });
  t.mock.method(Date, 'now', () => START + 61000);
  t.mock.method(console, 'error', () => {});
  await processExpiredQuizAttempts();
  assert.equal(db.attempts[0].status, 'SELESAI');
  assert.equal(db.attempts[0].grading_status, 'BELUM_MULAI');
  await processExpiredQuizAttempts();
  assert.equal(db.attempts[0].grading_status, 'SELESAI_DINILAI');
  assert.equal(db.attempts[0].total_score, 0);
});
