import { isQuizAvailableNow } from '../../../lib/quizAvailability.js';

export function getCourseQuizAction(quiz, attempts, now = Date.now()) {
  const matching = (Array.isArray(attempts) ? attempts : [])
    .filter((attempt) => String(attempt.quiz_id) === String(quiz.id));
  const finished = matching.find((attempt) => attempt.status === 'SELESAI');
  if (finished?.id) return { type: 'result', label: 'Lihat Hasil', attemptId: finished.id };

  if (isQuizAvailableNow(quiz, now)) {
    return {
      type: 'start',
      label: matching.some((attempt) => attempt.status === 'SEDANG_MENGERJAKAN') ? 'Lanjutkan Kuis' : 'Kerjakan Kuis',
    };
  }

  const startsAt = quiz.start_at ? Date.parse(quiz.start_at) : null;
  const endsAt = quiz.end_at ? Date.parse(quiz.end_at) : null;
  if (startsAt !== null && Number.isFinite(startsAt) && startsAt > now) {
    return { type: 'unavailable', label: 'Belum dimulai' };
  }
  if (endsAt !== null && Number.isFinite(endsAt) && endsAt <= now) {
    return { type: 'unavailable', label: 'Waktu berakhir' };
  }
  return { type: 'unavailable', label: 'Tidak tersedia' };
}
