import { Router } from 'express';
import { requireRole } from '../../../middleware/authMiddleware.js';
import {
  getTeacherProfile,
  updateTeacherProfile,
  getTeacherCourses,
  getTeacherDashboard,
} from './teacher.controller.js';

const router = Router();

router.use(requireRole(['teacher']));

/**
 * Router Profil Guru
 * Base Path: /api/v1/b5/teacher
 */

// GET /api/v1/b5/teacher/profile
router.get('/profile', getTeacherProfile);

// PUT /api/v1/b5/teacher/profile
router.put('/profile', updateTeacherProfile);

// GET /api/v1/b5/teacher/courses
router.get('/courses', getTeacherCourses);

// GET /api/v1/b5/teacher/dashboard
router.get('/dashboard', getTeacherDashboard);

export default router;
