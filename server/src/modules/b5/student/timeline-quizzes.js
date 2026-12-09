const completedStatuses = new Set(['SELESAI', 'COMPLETED', 'SUBMITTED']);

export async function getStudentTimelineQuizzes(db, user, courses, now = new Date()) {
  const relevantCourses = courses.filter((course) => (
    user.classId && String(course.class_id) === String(user.classId)
    && course.subject_id && course.teacher_id
  ));
  if (!relevantCourses.length || !user.studentId) return [];

  const courseByQuizContext = new Map();
  for (const course of relevantCourses) {
    const key = `${course.class_id}:${course.subject_id}:${course.teacher_id}`;
    if (!courseByQuizContext.has(key)) courseByQuizContext.set(key, course);
  }
  const { data: quizData, error: quizError } = await db.schema('b6').from('quizzes')
    .select('id, title, class_id, subject_id, teacher_id, status, start_at, end_at')
    .eq('class_id', user.classId)
    .eq('status', 'PUBLISHED')
    .in('subject_id', [...new Set(relevantCourses.map((course) => course.subject_id))])
    .not('start_at', 'is', null)
    .not('end_at', 'is', null)
    .order('end_at', { ascending: true });
  if (quizError) throw quizError;

  const quizzes = (quizData || []).filter((quiz) => (
    courseByQuizContext.has(`${quiz.class_id}:${quiz.subject_id}:${quiz.teacher_id}`)
    && Number.isFinite(Date.parse(quiz.start_at || ''))
    && Number.isFinite(Date.parse(quiz.end_at || ''))
  ));
  if (!quizzes.length) return [];

  const { data: attempts, error: attemptError } = await db.schema('b6').from('quiz_attempts')
    .select('quiz_id, status')
    .eq('student_id', user.studentId)
    .in('quiz_id', quizzes.map((quiz) => quiz.id));
  if (attemptError) throw attemptError;
  const completed = new Set((attempts || []).filter((attempt) => completedStatuses.has(String(attempt.status || '').toUpperCase())).map((attempt) => String(attempt.quiz_id)));
  const inProgress = new Set((attempts || []).filter((attempt) => attempt.status === 'SEDANG_MENGERJAKAN').map((attempt) => String(attempt.quiz_id)));

  return quizzes.map((quiz) => {
    const course = courseByQuizContext.get(`${quiz.class_id}:${quiz.subject_id}:${quiz.teacher_id}`);
    const date = new Date(quiz.end_at);
    const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric',
    }).formatToParts(date).map(({ type, value }) => [type, value]));
    const startAt = Date.parse(quiz.start_at);
    const endAt = date.getTime();
    const status = completed.has(String(quiz.id)) ? 'SELESAI'
      : endAt <= now.getTime() ? 'TERLEWAT'
        : startAt > now.getTime() ? 'BELUM DIMULAI'
          : inProgress.has(String(quiz.id)) ? 'SEDANG DIKERJAKAN' : 'BELUM DIKERJAKAN';
    return {
      id: quiz.id,
      jenis: 'KUIS',
      course_id: course.id,
      judul: quiz.title || 'Kuis',
      kelas: [course.subject_name, course.class_name].filter(Boolean).join(' ') || 'Mata Pelajaran',
      deadline_iso: quiz.end_at,
      deadlineStr: date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }),
      day: Number(dateParts.day),
      month: Number(dateParts.month) - 1,
      year: Number(dateParts.year),
      waktu: `${date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace(':', '.')} WIB`,
      status,
    };
  });
}
