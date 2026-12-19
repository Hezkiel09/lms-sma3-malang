import { Router } from 'express';
import * as questionImportController from './question-import-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';
import { teacherIdFor, protect } from '../b6-access.js';
import { supabase } from '../../../config/supabase.js';

const router = Router();
router.use(authenticateUser, requireRole(['teacher', 'admin']));
router.use(protect(async (req) => {
    if (req.user.role !== 'teacher') return;
    const teacherId = await teacherIdFor(req.user);
    req.b6TeacherId = teacherId;
    if (req.params.id) return;
    if (req.method === 'POST') req.body.teacher_id = teacherId;
}));
const protectImport = protect(async (req) => {
    if (req.user.role === 'admin') return;
    const { data, error } = await supabase.schema('b6').from('question_imports')
        .select('teacher_id').eq('id', req.params.id).maybeSingle();
    if (error) throw error;
    if (!data || String(data.teacher_id) !== String(req.b6TeacherId)) throw Object.assign(new Error('Riwayat tidak ditemukan.'), { status: 404 });
    if (req.body) { delete req.body.teacher_id; delete req.body.id; delete req.body.question_bank_id; }
});

router.get('/', questionImportController.getAllImports);
router.get('/:id', protectImport, questionImportController.getImportById);
router.post('/', questionImportController.createImportLog);
router.put('/:id', protectImport, questionImportController.updateImportLog);
router.patch('/:id', protectImport, questionImportController.updateImportLog);
router.delete('/:id', protectImport, questionImportController.deleteImportLog);

export default router;
