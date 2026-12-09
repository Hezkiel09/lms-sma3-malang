import { isValidUUID } from '../../../utils/validation.js';

const courseQuizError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

export async function getStudentCourseQuizzes(db, userId, courseId) {
  if (!isValidUUID(courseId)) throw courseQuizError(400, 'ID course tidak valid.');

  const [studentResult, courseResult] = await Promise.all([
    db.schema('master').from('students').select('class_id').eq('user_id', userId).maybeSingle(),
    db.schema('master').from('courses').select('id, class_id, subject_id, teacher_id').eq('id', courseId).maybeSingle(),
  ]);
  if (studentResult.error) throw studentResult.error;
  if (courseResult.error) throw courseResult.error;
  const student = studentResult.data;
  const course = courseResult.data;
  if (!student?.class_id || !course?.class_id || String(student.class_id) !== String(course.class_id)) {
    throw courseQuizError(404, 'Course tidak ditemukan atau tidak tersedia untuk siswa ini.');
  }
  if (!course.subject_id || !course.teacher_id) {
    throw courseQuizError(422, 'Mata pelajaran atau guru course belum tersedia.');
  }

  const { data, error } = await db.schema('b6').from('quizzes')
    .select('id, title, description, class_id, subject_id, duration_minutes, status, start_at, end_at, created_at, quiz_questions(count)')
    .eq('class_id', course.class_id)
    .eq('subject_id', course.subject_id)
    .eq('teacher_id', course.teacher_id)
    .eq('status', 'PUBLISHED')
    .order('created_at', { ascending: false });
  if (error) throw error;

  return (data || []).map(({ quiz_questions: questionCounts, ...quiz }) => ({
    ...quiz,
    question_count: Number(questionCounts?.[0]?.count || 0),
  }));
}
