import { requireTeacher } from '../../middleware/teacherMiddleware.js';
import { studentAuthMiddleware } from '../../middleware/devAuthMiddleware.js';

export const resolveB5Identity = (req, res, next) => {
  if (req.user?.role === 'teacher') return requireTeacher(req, res, next);
  if (req.user?.role === 'student') return studentAuthMiddleware(req, res, next);
  if (req.user?.role === 'admin') return next();

  return res.status(403).json({
    success: false,
    message: 'Akses ditolak. Fitur B5 hanya tersedia untuk Guru, Siswa, atau Admin.',
  });
};