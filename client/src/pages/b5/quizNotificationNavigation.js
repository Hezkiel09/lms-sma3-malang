export function getQuizNotificationDestination(notification) {
  const courseId = notification?.course_id;
  if (notification?.type === 'quiz_submission') {
    return courseId
      ? { pathname: `/kelas/detail/${encodeURIComponent(courseId)}?tab=nilai` }
      : { pathname: '/b6/lihat-kuis' };
  }
  if (notification?.type === 'quiz_published' && courseId) {
    return { pathname: `/kelas/detail/${encodeURIComponent(courseId)}?tab=kuis` };
  }
  if (notification?.type === 'quiz_result' && notification.attempt_id && courseId) {
    return {
      pathname: `/siswa/hasil-akhir?attemptId=${encodeURIComponent(notification.attempt_id)}`,
      state: { quizCourseId: courseId, quizReturnTab: 'nilai' },
    };
  }
  return null;
}
