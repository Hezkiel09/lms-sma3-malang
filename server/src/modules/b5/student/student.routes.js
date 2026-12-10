import { Router } from 'express';
import { requireRole } from '../../../middleware/authMiddleware.js';
import { studentSubmissionUploadMiddleware } from '../../../middleware/submissionUploadMiddleware.js';
import * as studentController from './student.controller.js';
import { requireAssignmentAccess, requireCourseAccess, requireStudentMaterialAccess, requireSubmissionAccess } from '../b5-resource-access.middleware.js';

const router = Router();

router.use(requireRole(['student']));
router.use('/courses/:courseId', requireCourseAccess);
router.use('/materials/:materialId', requireStudentMaterialAccess);
router.use('/assignments/:assignmentId', requireAssignmentAccess('assignmentId'));
router.use('/submissions/:submissionId', requireSubmissionAccess('submissionId'));

// Profil & Notifikasi Siswa
router.get('/profile', studentController.getStudentProfile);
router.put('/profile', studentController.updateStudentProfile);
router.get('/notifications', studentController.getStudentNotifications);

// UC-08: Mengakses Course & Materi (Hanya Published)
router.get('/courses', studentController.getStudentCourses);
router.get('/courses/:courseId/sections', studentController.getStudentCourseSections);
router.get('/courses/:courseId/materials', studentController.getStudentCourseMaterials);
router.get('/materials/:materialId', studentController.getStudentMaterialDetail);
router.post('/materials/:materialId/toggle-complete', studentController.toggleMaterialComplete);

// UC-09: Melihat Tugas Siswa
router.get('/timeline-assignments', studentController.getStudentTimelineAssignments);
router.get('/timeline-quizzes', studentController.getStudentTimelineQuizzes);
router.get('/courses/:courseId/assignments', studentController.getStudentCourseAssignments);
router.get('/assignments/:assignmentId', studentController.getStudentAssignmentDetail);

// UC-10: Mengumpulkan Tugas Siswa (Submit & My Submission)
router.get('/assignments/:assignmentId/my-submission', studentController.getStudentMySubmission);
router.post(
  '/assignments/:assignmentId/submissions',
  studentSubmissionUploadMiddleware,
  studentController.submitStudentAssignment
);

// UC-11: Melihat Nilai, Feedback, dan File Koreksi Guru
router.get('/courses/:courseId/grades', studentController.getStudentCourseGrades);
router.get('/submissions/:submissionId/grade', studentController.getStudentSubmissionGrade);
router.get('/assignments/:assignmentId/grade', studentController.getStudentAssignmentGrade);

export default router;
