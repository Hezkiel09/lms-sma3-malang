import { Router } from 'express';
import * as sectionsController from './sections.controller.js';
import { requireRole } from '../../../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

router.use(requireRole(['admin', 'teacher']));

/**
 * Rute Section Modul B5
 * Mounted at: /api/v1/b5/courses
 *
 * Endpoint:
 * GET /api/v1/b5/courses/:courseId/sections
 */
router.get('/:courseId/sections', sectionsController.getSectionsByCourseId);
router.post('/:courseId/sections', sectionsController.createSection);
router.put('/:courseId/sections/:sectionId', sectionsController.updateSection);

// Mendukung mounting langsung di /courses/:courseId/sections jika diperlukan
router.get('/', sectionsController.getSectionsByCourseId);

export default router;

