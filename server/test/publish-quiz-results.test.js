import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { publishQuizResults } from '../src/modules/b6/controllers/quiz-controller.js';

function mockDatabase(t, attempts, ownsQuiz = true) {
  const quiz = { id: 'quiz', results_published_at: null };
  let writes = 0;
  t.mock.method(supabase, 'schema', () => ({
    from(table) {
      let updates;
      const query = {
        select() { return query; },
        eq() { return query; },
        in() { return query; },
        update(values) { updates = values; return query; },
        maybeSingle() {
          return Promise.resolve({ data: table === 'teachers' ? { id: 'teacher' } : ownsQuiz ? { ...quiz } : null, error: null });
        },
        single() {
          writes += 1;
          Object.assign(quiz, updates);
          return Promise.resolve({ data: { ...quiz }, error: null });
        },
        then(resolve, reject) { return Promise.resolve({ data: attempts, error: null }).then(resolve, reject); },
      };
      return query;
    },
  }));
  return { quiz, writes: () => writes };
}

async function publish() {
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await publishQuizResults({ params: { id: 'quiz' }, user: { id: 'user' } }, res);
  return res;
}

test('publishes graded results, including a score of zero', async (t) => {
  const db = mockDatabase(t, [{ id: 'a1', total_score: 0 }, { id: 'a2', total_score: 85 }]);
  const res = await publish();
  assert.equal(res.statusCode, 200);
  assert.ok(Number.isFinite(Date.parse(res.body.data.results_published_at)));
  assert.equal(db.writes(), 1);
});

test('rejects publication when any completed attempt is ungraded', async (t) => {
  const db = mockDatabase(t, [{ id: 'a1', total_score: 85 }, { id: 'a2', total_score: null }]);
  const res = await publish();
  assert.equal(res.statusCode, 409);
  assert.equal(db.writes(), 0);
  assert.equal(db.quiz.results_published_at, null);
});

test('rejects publication when no one completed the quiz', async (t) => {
  const db = mockDatabase(t, []);
  assert.equal((await publish()).statusCode, 409);
  assert.equal(db.writes(), 0);
});

test('rejects publication for another teacher’s quiz', async (t) => {
  const db = mockDatabase(t, [{ id: 'a1', total_score: 85 }], false);
  assert.equal((await publish()).statusCode, 404);
  assert.equal(db.writes(), 0);
});
