const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
    : 'Baru saja';
};

const contextKey = (item) => `${item.class_id}:${item.subject_id}:${item.teacher_id}`;

export async function getStudentQuizNotifications(db, user, courses) {
  const accessible = courses.filter((course) => (
    user.classId && String(course.class_id) === String(user.classId) && course.subject_id && course.teacher_id
  ));
  if (!accessible.length || !user.studentId) return [];
  const courseByContext = new Map();
  for (const course of accessible) {
    const key = contextKey(course);
    if (!courseByContext.has(key)) courseByContext.set(key, course);
  }
  const { data, error } = await db.schema('b6').from('quizzes')
    .select('id, title, class_id, subject_id, teacher_id, status, created_at, results_published_at')
    .eq('class_id', user.classId).eq('status', 'PUBLISHED')
    .in('subject_id', [...new Set(accessible.map((course) => course.subject_id))])
    .order('created_at', { ascending: false });
  if (error) throw error;
  const quizzes = (data || []).filter((quiz) => courseByContext.has(contextKey(quiz)));
  if (!quizzes.length) return [];

  const { data: attempts, error: attemptError } = await db.schema('b6').from('quiz_attempts')
    .select('id, quiz_id, status, submitted_at, total_score')
    .eq('student_id', user.studentId)
    .in('quiz_id', quizzes.map((quiz) => quiz.id));
  if (attemptError) throw attemptError;
  const quizById = new Map(quizzes.map((quiz) => [String(quiz.id), quiz]));

  const newQuizzes = quizzes.slice(0, 3).map((quiz) => ({
    id: `quiz-published-${quiz.id}`,
    type: 'quiz_published',
    text: `Guru mempublikasikan kuis "${quiz.title || 'Kuis'}"`,
    time: 'Kuis tersedia di mata pelajaran',
    event_at: quiz.created_at || null,
    quiz_id: quiz.id,
    course_id: courseByContext.get(contextKey(quiz)).id,
  }));

  const publishedResults = (attempts || []).flatMap((attempt) => {
    const quiz = quizById.get(String(attempt.quiz_id));
    const publishedAt = Date.parse(quiz?.results_published_at || '');
    const submittedAt = Date.parse(attempt.submitted_at || '');
    if (!quiz || attempt.status !== 'SELESAI' || attempt.total_score == null
        || !Number.isFinite(publishedAt) || !Number.isFinite(submittedAt) || submittedAt > publishedAt) return [];
    return [{
      id: `quiz-result-${attempt.id}`,
      type: 'quiz_result',
      text: `Nilai kuis "${quiz.title || 'Kuis'}" sudah dipublikasikan`,
      time: formatDate(quiz.results_published_at),
      event_at: quiz.results_published_at,
      quiz_id: quiz.id,
      attempt_id: attempt.id,
      course_id: courseByContext.get(contextKey(quiz)).id,
    }];
  }).sort((a, b) => Date.parse(b.event_at) - Date.parse(a.event_at)).slice(0, 3);
  return [...newQuizzes, ...publishedResults];
}

export async function getTeacherQuizNotifications(db, teacherId) {
  const [quizResult, courseResult] = await Promise.all([
    db.schema('b6').from('quizzes').select('id, title, class_id, subject_id, teacher_id')
      .eq('teacher_id', teacherId),
    db.schema('master').from('courses').select('id, class_id, subject_id, teacher_id')
      .eq('teacher_id', teacherId),
  ]);
  if (quizResult.error) throw quizResult.error;
  if (courseResult.error) throw courseResult.error;
  const quizzes = quizResult.data || [];
  if (!quizzes.length) return [];
  const quizById = new Map(quizzes.map((quiz) => [String(quiz.id), quiz]));
  const courseByContext = new Map((courseResult.data || []).map((course) => [contextKey(course), course]));
  const { data: attempts, error } = await db.schema('b6').from('quiz_attempts')
    .select('id, quiz_id, student_id, submitted_at, status')
    .in('quiz_id', quizzes.map((quiz) => quiz.id))
    .in('status', ['SELESAI', 'COMPLETED', 'SUBMITTED'])
    .not('submitted_at', 'is', null)
    .order('submitted_at', { ascending: false }).limit(10);
  if (error) throw error;
  const studentIds = [...new Set((attempts || []).map((attempt) => attempt.student_id).filter(Boolean))];
  const studentResult = studentIds.length
    ? await db.schema('master').from('students').select('id, name').in('id', studentIds)
    : { data: [] };
  if (studentResult.error) throw studentResult.error;
  const studentById = new Map((studentResult.data || []).map((student) => [String(student.id), student]));
  return (attempts || []).flatMap((attempt) => {
    const quiz = quizById.get(String(attempt.quiz_id));
    if (!quiz) return [];
    return [{
      id: `quiz-submission-${attempt.id}`,
      type: 'quiz_submission',
      text: `${studentById.get(String(attempt.student_id))?.name || 'Siswa'} menyelesaikan kuis ${quiz.title || 'Kuis'}`,
      time: formatDate(attempt.submitted_at),
      event_at: attempt.submitted_at,
      quiz_id: quiz.id,
      course_id: courseByContext.get(contextKey(quiz))?.id || null,
      read: false,
    }];
  });
}

export function sortNotifications(notifications) {
  return notifications.sort((a, b) => {
    const first = Date.parse(a.event_at || '');
    const second = Date.parse(b.event_at || '');
    return (Number.isFinite(second) ? second : 0) - (Number.isFinite(first) ? first : 0);
  });
}
