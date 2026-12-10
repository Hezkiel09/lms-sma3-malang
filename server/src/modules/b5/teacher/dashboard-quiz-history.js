const PAGE_SIZE = 500;
const BATCH_SIZE = 200;
const batches = (items) => Array.from({ length: Math.ceil(items.length / BATCH_SIZE) }, (_, index) => (
  items.slice(index * BATCH_SIZE, (index + 1) * BATCH_SIZE)
));

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' })
    : '-';
};

export function getDashboardQuizStatus(quiz, now = new Date()) {
  if (String(quiz.status || '').toUpperCase() !== 'PUBLISHED') return 'Draf';
  const start = quiz.start_at ? Date.parse(quiz.start_at) : NaN;
  const end = quiz.end_at ? Date.parse(quiz.end_at) : NaN;
  if (Number.isFinite(start) && start > now.getTime()) return 'Terjadwal';
  if (Number.isFinite(end) && end <= now.getTime()) return 'Selesai';
  return 'Aktif';
}

export async function getDashboardQuizHistory(db, teacherId, courses, now = new Date()) {
  const quizzes = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db.schema('b6').from('quizzes')
      .select('id, title, teacher_id, class_id, subject_id, status, start_at, end_at, created_at')
      .eq('teacher_id', teacherId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    quizzes.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  if (!quizzes.length) return { riwayatKuis: [], quizAttempts: [], jumlahKuisDipublikasi: 0, totalKuis: 0 };

  const classIds = [...new Set(quizzes.map((quiz) => quiz.class_id).filter(Boolean))];
  const subjectIds = [...new Set(quizzes.map((quiz) => quiz.subject_id).filter(Boolean))];
  const [classResults, subjectResults, attemptResults] = await Promise.all([
    Promise.all(batches(classIds).map((ids) => db.schema('master').from('classes').select('id, name').in('id', ids))),
    Promise.all(batches(subjectIds).map((ids) => db.schema('master').from('subjects').select('id, name').in('id', ids))),
    Promise.all(batches(quizzes.map((quiz) => quiz.id)).map((ids) => db.schema('b6').from('quiz_attempts')
      .select('id, quiz_id, student_id, total_score, submitted_at')
      .in('quiz_id', ids)
      .in('status', ['SELESAI', 'COMPLETED', 'SUBMITTED'])
      .not('submitted_at', 'is', null)
      .order('submitted_at', { ascending: false })
      .limit(5))),
  ]);
  for (const result of [...classResults, ...subjectResults, ...attemptResults]) {
    if (result.error) throw result.error;
  }
  const classes = new Map(classResults.flatMap((result) => result.data || []).map((item) => [item.id, item.name]));
  const subjects = new Map(subjectResults.flatMap((result) => result.data || []).map((item) => [item.id, item.name]));
  const courseByClassSubject = new Map(courses.map((course) => [`${course.class_id}:${course.subject_id}`, course]));
  const quizMap = new Map(quizzes.map((quiz) => [quiz.id, quiz]));
  const riwayatKuis = quizzes.map((quiz) => ({
    id: quiz.id,
    kuis: quiz.title || 'Kuis tanpa judul',
    kelas: classes.get(quiz.class_id) || '-',
    mapel: subjects.get(quiz.subject_id) || '-',
    deadline: formatDate(quiz.end_at),
    status: getDashboardQuizStatus(quiz, now),
    course_id: courseByClassSubject.get(`${quiz.class_id}:${quiz.subject_id}`)?.id || null,
  }));
  const quizAttempts = attemptResults.flatMap((result) => result.data || []).map((attempt) => {
    const quiz = quizMap.get(attempt.quiz_id);
    return {
      ...attempt,
      jenis: 'KUIS',
      assessment_title: quiz?.title || 'Kuis',
      class_name: classes.get(quiz?.class_id) || '-',
    };
  });
  return {
    riwayatKuis,
    quizAttempts,
    jumlahKuisDipublikasi: quizzes.filter((quiz) => String(quiz.status || '').toUpperCase() === 'PUBLISHED').length,
    totalKuis: quizzes.length,
  };
}

export function getRecentDashboardSubmissions(submissions, quizAttempts, limit = 5) {
  return [...submissions.map((item) => ({ ...item, jenis: 'TUGAS' })), ...quizAttempts]
    .sort((a, b) => (Date.parse(b.submitted_at || '') || 0) - (Date.parse(a.submitted_at || '') || 0))
    .slice(0, limit);
}
