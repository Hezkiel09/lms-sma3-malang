import { supabase } from '../../../config/supabase.js';

export class GradingError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function gradeTransaction(attemptId, grades) {
  const { data, error } = await supabase.schema('b6').rpc('grade_quiz_attempt_transactional', {
    p_attempt_id: attemptId,
    p_grades: grades,
  });
  if (error) {
    const status = { P0002: 404, P0001: 409, '22023': grades === null ? 422 : 400, '22P02': 400, '42501': 403 }[error.code];
    if (status) throw new GradingError(status, error.message);
    if (error.code === 'PGRST202') {
      throw new Error('Fungsi transaksi penilaian belum tersedia. Jalankan server/database/b6-grading-transaction-functions.sql.');
    }
    throw error;
  }
  const result = Array.isArray(data) ? data[0] : data;
  if (!result || typeof result !== 'object') throw new Error('Fungsi penilaian tidak mengembalikan hasil.');
  return result;
}

export const gradeAttempt = (attemptId) => gradeTransaction(attemptId, null);

export const gradeManualEssayAnswers = async (attemptId, grades) => {
  if (!Array.isArray(grades)) throw new GradingError(400, 'Nilai untuk seluruh soal esai harus diisi sebelum disimpan.');
  const normalized = grades.map((grade) => {
    const score = Number(grade?.score);
    if (!grade?.question_id || !Number.isFinite(score)) throw new GradingError(400, 'Daftar soal esai atau nilainya tidak valid.');
    return { question_id: String(grade.question_id), score };
  });
  return gradeTransaction(attemptId, normalized);
};
