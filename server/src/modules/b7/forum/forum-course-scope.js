// A course determines the subject shown in its forum tab. The optional query
// parameter must not widen or change that scope, including for legacy forums
// that are attached to a subject but have no course_id.
export function resolveForumSubject(course, requestedSubjectId) {
  if (!course) return requestedSubjectId || null;
  const courseSubjectId = course.subject_id || null;
  if (requestedSubjectId && String(requestedSubjectId) !== String(courseSubjectId)) {
    const error = new Error('Mata pelajaran tidak sesuai dengan course yang dibuka.');
    error.statusCode = 400;
    throw error;
  }
  return courseSubjectId;
}
