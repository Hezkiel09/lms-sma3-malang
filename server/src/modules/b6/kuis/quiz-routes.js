import { Router } from 'express';
import * as quizController from './quiz-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';

const router = Router();

// CRUD Kuis Utama
router.get('/', authenticateUser, quizController.getAllQuizzes);
router.get('/course/:courseId', authenticateUser, requireRole(['student']), quizController.getCourseQuizzesForStudent);
router.get('/:id', authenticateUser, quizController.getQuizById);
router.post('/', authenticateUser, requireRole(['teacher']), quizController.createQuiz);
router.patch('/:id/publish', authenticateUser, requireRole(['teacher']), quizController.publishQuiz);
router.patch('/:id/publish-results', authenticateUser, requireRole(['teacher']), quizController.publishQuizResults);
router.put('/:id', authenticateUser, requireRole(['teacher']), quizController.updateQuiz);
router.patch('/:id', authenticateUser, requireRole(['teacher']), quizController.updateQuiz);
router.delete('/:id', authenticateUser, requireRole(['teacher']), quizController.deleteQuiz);

// Manajemen Soal di dalam Kuis
router.post('/:id/questions', authenticateUser, requireRole(['teacher']), quizController.addQuestionsToQuiz);
router.delete('/:id/questions/:questionId', authenticateUser, requireRole(['teacher']), quizController.removeQuestionFromQuiz);

export default router;
