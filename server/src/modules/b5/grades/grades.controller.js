import { getCourseGradesService } from './grades.service.js';

export const getCourseGrades = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { assignmentId, jenis, search } = req.query;

    const data = await getCourseGradesService(courseId, {
      assignmentId,
      jenis,
      search,
    });

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};
