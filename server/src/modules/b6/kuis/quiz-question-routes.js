import { Router } from 'express';
import * as quizQuestionController from './quiz-question-controller.js';
import { authenticateUser } from '../../../middleware/authMiddleware.js';
import { requireRole } from '../../../middleware/authMiddleware.js';
import { assertQuizAccess, assertQuestionAccess, protect } from '../b6-access.js';
import { supabase } from '../../../config/supabase.js';

const router = Router();

router.get('/quizzes/:quizId/questions', authenticateUser, quizQuestionController.getQuestionsByQuizId);
router.post('/quizzes/questions', authenticateUser, requireRole(['teacher']), protect(async (req) => {
  await assertQuizAccess(req.user, req.body.quiz_id);
  await assertQuestionAccess(req.user, req.body.question_id);
}), quizQuestionController.attachQuestionToQuiz);
router.delete('/quizzes/questions/:id', authenticateUser, requireRole(['teacher']), protect(async (req) => {
  const { data, error } = await supabase.schema('b6').from('quiz_questions').select('quiz_id').eq('id', req.params.id).maybeSingle();
  if (error) throw error;
  if (!data) throw Object.assign(new Error('Soal kuis tidak ditemukan.'), { status: 404 });
  await assertQuizAccess(req.user, data.quiz_id);
}), quizQuestionController.removeQuestionFromQuiz);

export default router;
