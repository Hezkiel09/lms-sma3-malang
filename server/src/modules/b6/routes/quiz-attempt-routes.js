import { Router } from 'express';
import * as attemptController from '../controllers/quiz-attempt-controller.js';
import { authenticateUser } from '../../../middleware/authMiddleware.js';
import {
  gradeAttemptController,
  gradeManualEssayController,
} from '../controllers/grading-controller.js';

const router = Router();

router.use(authenticateUser);
router.get('/recap/quizzes', attemptController.getRecapQuizzes);
router.get('/recap', attemptController.getQuizAttemptRecap);
router.get('/:id/recap', attemptController.getAttemptRecapDetail);
router.get('/', attemptController.getAllAttempts);
router.post('/:attemptId/grade', gradeAttemptController);
router.post('/:id/grade-manual', gradeManualEssayController);
router.get('/:id', attemptController.getAttemptById);
router.post('/', attemptController.createAttempt);
router.put('/:id', attemptController.updateAttempt);
router.patch('/:id', attemptController.updateAttempt);
router.delete('/:id', attemptController.deleteAttempt);

export default router;
