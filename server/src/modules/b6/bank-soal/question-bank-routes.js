import { Router } from 'express';
import * as bankController from './question-bank-controller.js';
import questionRouter from './question-routes.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';

const router = Router();

// Bank soal dan seluruh sub-rute soal hanya untuk pengguna yang terautentikasi
// sebagai guru atau admin. Pasang sebelum sub-router agar tidak ada rute lolos.
router.use(authenticateUser, requireRole(['teacher', 'admin']));

// Sub-route ke soal berdasarkan bankId
router.use('/:bankId/questions', questionRouter);

// Endpoint Bank Soal
router.get('/', bankController.getAllQuestionBanks);
router.get('/:id', bankController.getQuestionBankById);
router.post('/', bankController.createQuestionBank);
router.put('/:id', bankController.updateQuestionBank);
router.patch('/:id', bankController.patchQuestionBank);
router.delete('/:id', bankController.deleteQuestionBank);

export default router;
