export function formatDuration(totalSeconds) {
  if (totalSeconds == null || !Number.isFinite(totalSeconds)) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0 && minutes > 0) return `${hours} jam ${minutes} menit`;
  if (hours > 0) return `${hours} jam`;
  if (minutes === 0) return `${seconds} detik`;
  return `${minutes} menit`;
}

export function getSubjectAttempts(attempts, targetAttemptId) {
  const completed = (Array.isArray(attempts) ? attempts : [])
    .filter((attempt) => attempt.status === 'SELESAI');
  const selected = completed.find((attempt) => String(attempt.id) === String(targetAttemptId));
  if (!selected) return [];

  const subjectId = selected.quiz?.subject_id;
  const classId = selected.quiz?.class_id;
  if (!subjectId) return [selected];

  return completed.filter((attempt) => (
    String(attempt.quiz?.subject_id || '') === String(subjectId)
    && (!classId || String(attempt.quiz?.class_id || '') === String(classId))
  ));
}

export function isQuestionAnswered(question) {
  return String(question.answer?.text_answer || '').trim().length > 0
    || (Array.isArray(question.answer?.options) && question.answer.options.length > 0);
}

export function countUnansweredQuestions(questions, totalQuestions = questions.length) {
  return Math.max(0, Number(totalQuestions) - questions.filter(isQuestionAnswered).length);
}

export function getEssayAnswerSummary(questions, resultsPublished) {
  const essayQuestions = questions.filter((question) => (
    ['ESSAY', 'ESAI'].includes(
      String(question.question_type || '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
    )
  ));
  const answeredQuestions = essayQuestions.filter(isQuestionAnswered);
  const gradedCount = resultsPublished
    ? answeredQuestions.filter((question) => question.answer?.score != null).length
    : 0;

  return {
    totalCount: essayQuestions.length,
    answeredCount: answeredQuestions.length,
    gradedCount,
    pendingCount: Math.max(0, answeredQuestions.length - gradedCount),
  };
}
