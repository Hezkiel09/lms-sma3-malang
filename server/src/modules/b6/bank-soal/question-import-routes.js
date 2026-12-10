import { Router } from 'express';
import * as questionImportController from './question-import-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';

const router = Router();
router.use(authenticateUser, requireRole(['teacher', 'admin']));

router.get('/', questionImportController.getAllImports);
router.get('/:id', questionImportController.getImportById);
router.post('/', questionImportController.createImportLog);
router.put('/:id', questionImportController.updateImportLog);
router.patch('/:id', questionImportController.updateImportLog);
router.delete('/:id', questionImportController.deleteImportLog);

export default router;
