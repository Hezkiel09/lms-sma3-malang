const scoreIsVisible = (attempt) => attempt?.status === 'SELESAI'
  && attempt.results_published === true
  && attempt.total_score !== null
  && attempt.total_score !== undefined
  && Number.isFinite(Number(attempt.total_score));

export function buildCourseQuizGrades(quizzes, attempts, now, formatDate) {
  const attemptsByQuiz = new Map();
  for (const attempt of attempts) {
    const key = String(attempt.quiz_id);
    const previous = attemptsByQuiz.get(key);
    if (!previous || (previous.status !== 'SELESAI' && attempt.status === 'SELESAI')) {
      attemptsByQuiz.set(key, attempt);
    }
  }

  const summary = { total: 0, completed: 0, graded: 0, scoreTotal: 0, missed: 0 };
  const items = quizzes.map((quiz) => {
    const attempt = attemptsByQuiz.get(String(quiz.id));
    const completed = attempt?.status === 'SELESAI';
    const visibleScore = scoreIsVisible(attempt);
    const gradedPendingPublication = completed && !visibleScore && attempt.grading_status === 'SELESAI_DINILAI';
    const endTime = quiz.end_at ? Date.parse(quiz.end_at) : NaN;
    const missed = !completed && Number.isFinite(endTime) && endTime <= now.getTime();
    let status = 'BELUM DIKERJAKAN';
    let badgeColor = 'bg-gray-100 text-gray-700';
    let actionStatus = 'incomplete';

    if (visibleScore) {
      status = 'SUDAH DINILAI';
      badgeColor = 'bg-emerald-100 text-emerald-700';
      actionStatus = 'view';
    } else if (gradedPendingPublication) {
      status = 'MENUNGGU PUBLIKASI';
      badgeColor = 'bg-blue-100 text-blue-700';
      actionStatus = 'unpublished';
    } else if (completed) {
      status = 'MENUNGGU PENILAIAN';
      badgeColor = 'bg-blue-100 text-blue-700';
      actionStatus = 'ungraded';
    } else if (missed) {
      status = 'TERLEWAT';
      badgeColor = 'bg-rose-100 text-rose-700';
    } else if (attempt?.status === 'SEDANG_MENGERJAKAN') {
      status = 'SEDANG DIKERJAKAN';
      badgeColor = 'bg-blue-100 text-blue-700';
    }

    summary.total += 1;
    if (completed) summary.completed += 1;
    if (visibleScore) {
      summary.graded += 1;
      summary.scoreTotal += Number(attempt.total_score);
    }
    if (missed) summary.missed += 1;

    return {
      id: `quiz-${quiz.id}`,
      quiz_id: quiz.id,
      attempt_id: completed ? attempt.id : null,
      asesmen: quiz.title,
      assessment_type: 'Kuis',
      jenis_asesmen: 'Kuis',
      jenis: 'Kuis',
      dikumpulkan: completed && attempt.submitted_at ? formatDate(attempt.submitted_at) : '—',
      status,
      badgeColor,
      nilaiAngka: visibleScore ? Number(attempt.total_score) : 0,
      nilai: visibleScore ? `${attempt.total_score}/100` : '—',
      action_status: actionStatus,
      deadline_iso: quiz.end_at || quiz.created_at || null,
    };
  });

  return { items, summary };
}

export function calculateCourseGradeStats({ total, scoreTotal, graded, completed, late, missed }) {
  const average = graded > 0 ? scoreTotal / graded : 0;
  const completion = total > 0 ? Math.round((completed / total) * 1000) / 10 : 0;
  return {
    rata_rata: graded > 0 ? average.toFixed(2).replace('.', ',') : '0',
    rata_rata_num: Math.round(average * 10) / 10,
    penyelesaian: `${completion}%`,
    penyelesaian_num: completion,
    total_asesmen: total,
    sudah_dinilai: graded,
    terlambat: late,
    terlewat: missed,
  };
}
