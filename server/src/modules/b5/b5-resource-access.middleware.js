import { supabaseAdmin } from '../../config/supabase.js';
import { isValidUUID } from '../../utils/validation.js';

const sendAccessError = (res, status, message) =>
  res.status(status).json({ success: false, message });

const verifyRequest = (check, { invalidIdPasses = false } = {}) => async (req, res, next) => {
  try {
    const result = await check(req);
    if (result === 'invalid' && invalidIdPasses) return next();
    if (result === 'not_found') return sendAccessError(res, 404, 'Resource B5 tidak ditemukan.');
    if (!result) return sendAccessError(res, 403, 'Akses ke resource B5 ditolak.');
    return next();
  } catch (error) {
    console.error('[B5 access] Gagal memverifikasi akses resource:', error.code || error.message);
    return sendAccessError(res, 500, 'Gagal memverifikasi akses resource B5.');
  }
};

const getCourse = async (courseId) => {
  const { data, error } = await supabaseAdmin
    .schema('master')
    .from('courses')
    .select('id, class_id, teacher_id')
    .eq('id', courseId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const hasCourseAccess = async (req, course) => {
  if (req.user?.role === 'admin') return true;
  if (!course) return false;

  if (req.user?.role === 'teacher') {
    return Boolean(req.teacher?.id && course.teacher_id === req.teacher.id);
  }

  if (req.user?.role !== 'student' || !req.student?.id) return false;
  if (course.class_id && course.class_id === req.student.class_id) return true;

  const { data, error } = await supabaseAdmin
    .schema('master')
    .from('student_courses')
    .select('course_id')
    .eq('student_id', req.student.id)
    .eq('course_id', course.id)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
};

const hasSectionAccess = async (req, sectionId) => {
  if (!isValidUUID(sectionId)) return 'invalid';
  const { data: section, error } = await supabaseAdmin
    .schema('master')
    .from('course_sections')
    .select('id, course_id')
    .eq('id', sectionId)
    .maybeSingle();

  if (error) throw error;
  if (!section) return 'not_found';
  const course = await getCourse(section.course_id);
  return course ? hasCourseAccess(req, course) : 'not_found';
};

const hasMaterialAccess = async (req, materialId, { publishedOnly = false } = {}) => {
  if (!isValidUUID(materialId)) return 'invalid';
  const { data: material, error } = await supabaseAdmin
    .schema('b5')
    .from('materials')
    .select('id, teacher_id, section_id, status')
    .eq('id', materialId)
    .maybeSingle();

  if (error) throw error;
  if (!material) return 'not_found';
  if (publishedOnly && material.status !== 'published') return false;
  if (material.section_id) return hasSectionAccess(req, material.section_id);

  if (req.user?.role === 'admin') return true;
  if (req.user?.role === 'teacher') return material.teacher_id === req.teacher?.id;
  if (req.user?.role === 'student' && req.student?.class_id) {
    const { data, error: relationError } = await supabaseAdmin
      .schema('b5')
      .from('material_classes')
      .select('class_id')
      .eq('material_id', material.id)
      .eq('class_id', req.student.class_id)
      .maybeSingle();

    if (relationError) throw relationError;
    return Boolean(data);
  }
  return false;
};

const getAssignment = async (assignmentId) => {
  const { data, error } = await supabaseAdmin
    .schema('b5')
    .from('assignments')
    .select('id, course_id, section_id, class_id, teacher_id')
    .eq('id', assignmentId)
    .maybeSingle();

  if (error) throw error;
  return data;
};

const hasAssignmentAccess = async (req, assignmentId) => {
  if (!isValidUUID(assignmentId)) return 'invalid';
  const assignment = await getAssignment(assignmentId);
  if (!assignment) return 'not_found';
  if (req.user?.role === 'admin') return true;

  if (assignment.course_id) {
    const course = await getCourse(assignment.course_id);
    return course ? hasCourseAccess(req, course) : 'not_found';
  }
  if (assignment.section_id) return hasSectionAccess(req, assignment.section_id);
  if (req.user?.role === 'teacher') return assignment.teacher_id === req.teacher?.id;
  if (req.user?.role === 'student') {
    return Boolean(assignment.class_id && assignment.class_id === req.student?.class_id);
  }
  return false;
};

export const requireCourseAccess = verifyRequest(async (req) => {
  const { courseId } = req.params;
  if (!isValidUUID(courseId)) return 'invalid';
  const course = await getCourse(courseId);
  if (!course) return 'not_found';
  return hasCourseAccess(req, course);
}, { invalidIdPasses: true });

export const requireSectionBodyAccess = (field = 'section_id') => verifyRequest(
  (req) => hasSectionAccess(req, req.body?.[field]),
  { invalidIdPasses: true }
);

export const requireMaterialAccess = (param = 'id', options = {}) => verifyRequest(
  (req) => hasMaterialAccess(req, req.params[param], options),
  { invalidIdPasses: true }
);

export const requireAssignmentAccess = (param = 'id') => verifyRequest(
  (req) => hasAssignmentAccess(req, req.params[param]),
  { invalidIdPasses: true }
);

export const requireSubmissionAssignmentAccess = (param = 'assignmentId') => verifyRequest(
  (req) => hasAssignmentAccess(req, req.params[param] || req.body?.assignmentId || req.body?.assignment_id),
  { invalidIdPasses: true }
);

export const requireSubmissionAccess = (param = 'submissionId') => verifyRequest(async (req) => {
  const submissionId = req.params[param];
  if (!isValidUUID(submissionId)) return 'invalid';

  const { data: submission, error } = await supabaseAdmin
    .schema('b5')
    .from('submissions')
    .select('id, assignment_id, student_id')
    .eq('id', submissionId)
    .maybeSingle();

  if (error) throw error;
  if (!submission) return 'not_found';
  if (req.user?.role === 'admin') return true;
  if (req.user?.role === 'student' && submission.student_id !== req.student?.id) return false;
  if (!['teacher', 'student'].includes(req.user?.role)) return false;
  return hasAssignmentAccess(req, submission.assignment_id);
}, { invalidIdPasses: true });

export const requireStudentMaterialAccess = verifyRequest(
  (req) => hasMaterialAccess(req, req.params.materialId, { publishedOnly: true }),
  { invalidIdPasses: true }
);