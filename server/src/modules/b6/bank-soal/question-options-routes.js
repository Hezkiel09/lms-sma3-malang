import { Router } from 'express';
import * as optionController from './question-options-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';

const router = Router();
router.use(authenticateUser, requireRole(['teacher', 'admin']));

router.get('/question/:questionId', optionController.getOptionsByQuestionId);
router.get('/:id', optionController.getOptionById);
router.post('/', optionController.createOption);
router.put('/:id', optionController.updateOption);
router.patch('/:id', optionController.updateOption);
router.delete('/:id', optionController.deleteOption);

export default router;
