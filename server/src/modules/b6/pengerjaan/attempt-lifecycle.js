import { supabase } from '../../../config/supabase.js';
import { gradeAttempt } from '../penilaian/grading-service.js';
import { AttemptError, rpcRow, throwAttemptRpcError } from './attempt-error.js';

const queues = new Map();
const PAGE_SIZE = 500;

async function readAllPages(makeQuery) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await makeQuery().range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export async function withAttemptLock(attemptId, action) {
  const key = String(attemptId);
  const previous = queues.get(key) || Promise.resolve();
  const current = previous.catch(() => {}).then(action);
  queues.set(key, current);
  try {
    return await current;
  } finally {
    if (queues.get(key) === current) queues.delete(key);
  }
}

export function getAttemptDeadline(attempt, quiz) {
  const startedAt = Date.parse(attempt?.started_at || '');
  const durationMinutes = Number(quiz?.duration_minutes);
  if (!Number.isFinite(startedAt) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new AttemptError(422, 'Waktu mulai atau durasi kuis tidak valid.');
  }
  const durationDeadline = startedAt + durationMinutes * 60 * 1000;
  const endAt = quiz?.end_at ? Date.parse(quiz.end_at) : null;
  if (endAt !== null && !Number.isFinite(endAt)) throw new AttemptError(422, 'Batas akhir kuis tidak valid.');
  return endAt === null ? durationDeadline : Math.min(durationDeadline, endAt);
}

export function attemptTiming(attempt, quiz, now = Date.now()) {
  return { deadline_at: new Date(getAttemptDeadline(attempt, quiz)).toISOString(), server_now: new Date(now).toISOString() };
}

async function gradeIfPending(attempt) {
  if (attempt.status !== 'SELESAI' || !['BELUM_MULAI', null, undefined].includes(attempt.grading_status)) return;
  try {
    await gradeAttempt(attempt.id);
  } catch (error) {
    console.error('[quiz grading] Penilaian otomatis akan dicoba kembali:', error.message);
  }
}

export async function finalizeAttempt(attemptId, { studentId, onlyIfExpired = false } = {}) {
  return withAttemptLock(attemptId, async () => {
    const { data, error } = await supabase.schema('b6').rpc('submit_quiz_attempt', {
      p_attempt_id: attemptId,
      p_student_id: studentId ?? null,
      p_only_if_expired: onlyIfExpired,
    });
    throwAttemptRpcError(error);
    const attempt = rpcRow(data);
    await gradeIfPending(attempt);
    return attempt;
  });
}

export async function reconcileStudentAttempts(studentId, quizId) {
  const attempts = await readAllPages(() => {
    let query = supabase.schema('b6').from('quiz_attempts').select('id')
      .eq('student_id', studentId).eq('status', 'SEDANG_MENGERJAKAN');
    if (quizId) query = query.eq('quiz_id', quizId);
    return query.order('id', { ascending: true });
  });
  for (const attempt of attempts) {
    try {
      await finalizeAttempt(attempt.id, { studentId, onlyIfExpired: true });
    } catch (error) {
      if (![404, 422].includes(error.statusCode)) throw error;
      console.error('[quiz reconciliation] Data attempt tidak lengkap:', attempt.id, error.message);
    }
  }
}

export async function processExpiredQuizAttempts() {
  const attempts = await readAllPages(() => supabase.schema('b6').from('quiz_attempts')
    .select('id, started_at, quizzes(duration_minutes, end_at)')
    .eq('status', 'SEDANG_MENGERJAKAN').order('id', { ascending: true }));
  const now = Date.now();
  for (const attempt of attempts) {
    const quiz = Array.isArray(attempt.quizzes) ? attempt.quizzes[0] : attempt.quizzes;
    try {
      if (now >= getAttemptDeadline(attempt, quiz)) await finalizeAttempt(attempt.id, { onlyIfExpired: true });
    } catch (err) {
      console.error('[quiz scheduler] Gagal memproses attempt:', attempt.id, err.message);
    }
  }

  const pending = await readAllPages(() => supabase.schema('b6').from('quiz_attempts')
    .select('id').eq('status', 'SELESAI').eq('grading_status', 'BELUM_MULAI').order('id', { ascending: true }));
  for (const attempt of pending) {
    try { await finalizeAttempt(attempt.id, { onlyIfExpired: true }); }
    catch (err) { console.error('[quiz scheduler] Gagal memproses nilai:', attempt.id, err.message); }
  }
}
