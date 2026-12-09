const normalizeType = (value) => String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const isCompleted = (attempt) => ['SELESAI', 'COMPLETED', 'SUBMITTED'].includes(String(attempt?.status || '').toUpperCase());

export function buildTeacherQuizRows(quizzes, students, attempts, now, formatDate, answers = []) {
  const attemptsByQuizAndStudent = new Map();
  for (const attempt of attempts) {
    const key = `${attempt.quiz_id}:${attempt.student_id}`;
    const existing = attemptsByQuizAndStudent.get(key);
    if (!existing || (!isCompleted(existing) && isCompleted(attempt))) {
      attemptsByQuizAndStudent.set(key, attempt);
    }
  }

  const completedByQuiz = new Map();
  for (const attempt of attempts) {
    if (!isCompleted(attempt)) continue;
    if (!completedByQuiz.has(attempt.quiz_id)) completedByQuiz.set(attempt.quiz_id, []);
    completedByQuiz.get(attempt.quiz_id).push(attempt);
  }
  const publicationByQuiz = new Map(quizzes.map((quiz) => {
    const completed = completedByQuiz.get(quiz.id) || [];
    const publishedAt = Date.parse(quiz.results_published_at || '');
    const allScored = completed.length > 0 && completed.every((attempt) => attempt.total_score != null);
    const hasUnpublished = completed.some((attempt) => {
      const submittedAt = Date.parse(attempt.submitted_at || '');
      return !Number.isFinite(publishedAt) || !Number.isFinite(submittedAt) || submittedAt > publishedAt;
    });
    return [quiz.id, allScored && hasUnpublished];
  }));

  const gradedAnswers = new Set(answers.filter((answer) => answer.score != null)
    .map((answer) => `${answer.attempt_id}:${answer.question_id}`));

  const rows = [];
  for (const student of students) {
    for (const quiz of quizzes) {
      const attempt = attemptsByQuizAndStudent.get(`${quiz.id}:${student.id}`);
      const completed = isCompleted(attempt);
      const score = completed && attempt.total_score != null && Number.isFinite(Number(attempt.total_score))
        ? Number(attempt.total_score) : null;
      const essayQuestions = (quiz.quiz_questions || []).filter((item) => {
        const question = Array.isArray(item.questions) ? item.questions[0] : item.questions;
        return ['ESAI', 'ESSAY'].includes(normalizeType(question?.question_type || question?.type));
      });
      const pendingEssayCount = essayQuestions.filter((item) => !gradedAnswers.has(`${attempt?.id}:${item.question_id}`)).length;
      const endAt = quiz.end_at ? Date.parse(quiz.end_at) : NaN;
      let status = 'BELUM MENGUMPULKAN';
      if (score !== null) status = 'SUDAH DINILAI';
      else if (completed) status = 'BELUM DINILAI';
      else if (String(quiz.status || '').toUpperCase() !== 'PUBLISHED') status = 'DRAF';
      else if (Number.isFinite(endAt) && endAt <= now.getTime()) status = 'TERLEWAT';
      else if (attempt?.status === 'SEDANG_MENGERJAKAN') status = 'SEDANG DIKERJAKAN';

      rows.push({
        id: `quiz-${quiz.id}-${student.id}`,
        assessment_id: quiz.id,
        quiz_id: quiz.id,
        attempt_id: attempt?.id || null,
        student_id: student.id,
        student_name: student.name,
        student_nis: student.nis || '-',
        assessment_title: quiz.title,
        jenis_asesmen: 'KUIS',
        submitted_at: completed ? attempt.submitted_at || null : null,
        submitted_at_formatted: formatDate(completed ? attempt.submitted_at : null),
        status,
        score,
        has_essay: essayQuestions.length > 0,
        pending_essay_count: completed ? pendingEssayCount : 0,
        can_grade_essay: Boolean(completed && attempt?.id && attempt.submitted_at && pendingEssayCount > 0),
        can_publish_results: publicationByQuiz.get(quiz.id) || false,
      });
    }
  }
  return rows;
}

export function filterTeacherGradeRows(rows, { assignmentId = 'all', jenis = 'all', search = '' } = {}) {
  const query = String(search || '').trim().toLowerCase();
  return rows.filter((row) => {
    if (assignmentId && assignmentId !== 'all' && String(row.assessment_id) !== String(assignmentId)) return false;
    if (jenis && jenis !== 'all' && String(row.jenis_asesmen).toUpperCase() !== String(jenis).toUpperCase()) return false;
    return !query || String(row.student_name || '').toLowerCase().includes(query)
      || String(row.student_nis || '').toLowerCase().includes(query);
  });
}
