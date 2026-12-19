import { Router } from 'express';
import * as optionController from './question-options-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';
import { assertQuestionAccess, protect } from '../b6-access.js';
import { supabase } from '../../../config/supabase.js';

const router = Router();
router.use(authenticateUser, requireRole(['teacher', 'admin']));
router.use('/question/:questionId', protect((req) => assertQuestionAccess(req.user, req.params.questionId)));
router.post('/', protect((req) => assertQuestionAccess(req.user, req.body.question_id)));
const protectOption = protect(async (req) => {
  const { data, error } = await supabase.schema('b6').from('question_options').select('question_id').eq('id', req.params.id).maybeSingle();
  if (error) throw error;
  if (!data) throw Object.assign(new Error('Pilihan tidak ditemukan.'), { status: 404 });
  await assertQuestionAccess(req.user, data.question_id);
  if (req.body && Object.hasOwn(req.body, 'question_id') && String(req.body.question_id) !== String(data.question_id)) {
    throw Object.assign(new Error('Soal pilihan tidak dapat diubah.'), { status: 400 });
  }
});

router.get('/question/:questionId', optionController.getOptionsByQuestionId);
router.get('/:id', protectOption, optionController.getOptionById);
router.post('/', optionController.createOption);
router.put('/:id', protectOption, optionController.updateOption);
router.patch('/:id', protectOption, optionController.updateOption);
router.delete('/:id', protectOption, optionController.deleteOption);

export default router;
