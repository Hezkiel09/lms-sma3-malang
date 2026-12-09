const contextKey = (item) => `${item.class_id}:${item.subject_id}:${item.teacher_id}`;
const PAGE_SIZE = 500;
const BATCH_SIZE = 200;

async function fetchAllPages(makeQuery) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await makeQuery().range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export async function getCourseQuizProgress(db, user, courses) {
  const progressByCourse = new Map(courses.map((course) => [course.id, { total: 0, completed: 0 }]));
  const relevantCourses = courses.filter((course) => (
    user.classId && String(course.class_id) === String(user.classId) && course.subject_id && course.teacher_id
  ));
  if (!relevantCourses.length || !user.studentId) return progressByCourse;

  const courseContexts = new Set(relevantCourses.map(contextKey));
  const quizData = await fetchAllPages(() => db.schema('b6').from('quizzes')
    .select('id, class_id, subject_id, teacher_id, status')
    .eq('class_id', user.classId)
    .eq('status', 'PUBLISHED')
    .in('subject_id', [...new Set(relevantCourses.map((course) => course.subject_id))])
    .order('id', { ascending: true }));
  const quizzes = quizData.filter((quiz) => courseContexts.has(contextKey(quiz)));
  if (!quizzes.length) return progressByCourse;

  const quizIds = quizzes.map((quiz) => quiz.id);
  const batches = Array.from({ length: Math.ceil(quizIds.length / BATCH_SIZE) }, (_, index) => quizIds.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE));
  const attemptPages = await Promise.all(batches.map((ids) => fetchAllPages(() => db.schema('b6').from('quiz_attempts')
    .select('id, quiz_id, status')
    .eq('student_id', user.studentId)
    .eq('status', 'SELESAI')
    .in('quiz_id', ids)
    .order('id', { ascending: true }))));
  const completedIds = new Set(attemptPages.flat().map((attempt) => String(attempt.quiz_id)));
  const quizzesByContext = new Map();
  for (const quiz of quizzes) {
    const key = contextKey(quiz);
    if (!quizzesByContext.has(key)) quizzesByContext.set(key, new Set());
    quizzesByContext.get(key).add(String(quiz.id));
  }
  for (const course of relevantCourses) {
    const ids = quizzesByContext.get(contextKey(course)) || new Set();
    progressByCourse.set(course.id, {
      total: ids.size,
      completed: [...ids].filter((id) => completedIds.has(id)).length,
    });
  }
  return progressByCourse;
}
