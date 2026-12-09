export function getPublishedCourseQuizzes(quizzes, course) {
  if (!course?.class_id || !course?.subject_id || !course?.teacher_id) return [];

  return (Array.isArray(quizzes) ? quizzes : []).filter((quiz) => (
    String(quiz.status || '').toUpperCase() === 'PUBLISHED'
    && String(quiz.class_id) === String(course.class_id)
    && String(quiz.subject_id) === String(course.subject_id)
    && String(quiz.teacher_id) === String(course.teacher_id)
  ));
}
