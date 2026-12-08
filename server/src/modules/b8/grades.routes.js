import { Router } from 'express';
import { requireRole } from './b8.middleware.js';
import { ok, handle } from './b8.http.js';
import { getStudentGrades } from './grades.service.js';

const router = Router();

// Nilai harian dan riwayat nilai satu siswa. studentId = id siswa (siswa boleh pakai "me").
// Query opsional: subjectId, from, to (YYYY-MM-DD).
router.get(
  '/grades/student/:studentId',
  requireRole('student', 'parent', 'teacher', 'admin'),
  handle(async (req, res) => {
    const { subjectId, from, to } = req.query;
    ok(res, await getStudentGrades(req.user.id, req.role, req.params.studentId, { subjectId, from, to }));
  })
);

export default router;