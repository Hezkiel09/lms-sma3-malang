import { Router } from 'express';
import * as bankController from './question-bank-controller.js';
import questionRouter from './question-routes.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';
import { assertBankAccess, teacherIdFor, protect } from '../b6-access.js';
import { supabase } from '../../../config/supabase.js';

const router = Router();

// Bank soal dan seluruh sub-rute soal hanya untuk pengguna yang terautentikasi
// sebagai guru atau admin. Pasang sebelum sub-router agar tidak ada rute lolos.
router.use(authenticateUser, requireRole(['teacher', 'admin']));
router.use('/:bankId/questions', protect((req) => assertBankAccess(req.user, req.params.bankId)));

// Sub-route ke soal berdasarkan bankId
router.use('/:bankId/questions', questionRouter);

// Endpoint Bank Soal
router.get('/', bankController.getAllQuestionBanks);
router.get('/:id', protect((req) => assertBankAccess(req.user, req.params.id)), bankController.getQuestionBankById);
router.post('/', bankController.createQuestionBank);
const protectBankUpdate = protect(async (req) => {
  const bank = await assertBankAccess(req.user, req.params.id);
  if (req.user.role !== 'teacher') return;
  if (String(bank.teacher_id) !== String(await teacherIdFor(req.user))) throw Object.assign(new Error('Hanya pemilik bank yang dapat mengubah bank.'), { status: 403 });
  delete req.body.teacher_id;
  delete req.body.id;
  if (req.body.course_ids !== undefined) {
    if (!Array.isArray(req.body.course_ids)) throw Object.assign(new Error('course_ids harus berupa daftar.'), { status: 400 });
    const ids = [...new Set(req.body.course_ids)];
    if (ids.length) {
      const teacherId = await teacherIdFor(req.user);
      const { data, error } = await supabase.schema('master').from('courses').select('id').in('id', ids).eq('teacher_id', teacherId);
      if (error) throw error;
      if ((data || []).length !== ids.length) throw Object.assign(new Error('Course harus diampu guru.'), { status: 403 });
    }
  }
});
router.put('/:id', protectBankUpdate, bankController.updateQuestionBank);
router.patch('/:id', protectBankUpdate, bankController.patchQuestionBank);
router.delete('/:id', protect(async (req) => {
  const bank = await assertBankAccess(req.user, req.params.id);
  if (req.user.role === 'teacher' && String(bank.teacher_id) !== String(await teacherIdFor(req.user))) {
    throw Object.assign(new Error('Hanya pemilik bank yang dapat menghapus bank.'), { status: 403 });
  }
}), bankController.deleteQuestionBank);

export default router;
