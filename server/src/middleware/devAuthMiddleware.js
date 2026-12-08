import { supabaseAdmin } from '../config/supabase.js';

/**
 * Resolve the student profile from the already-verified JWT identity.
 * authenticateUser must run before this middleware.
 */
export const studentAuthMiddleware = async (req, res, next) => {
  try {
    if (!req.user?.id || req.user.role !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Akses ditolak. Fitur ini khusus untuk Siswa.',
      });
    }

    const { data: student, error: studentError } = await supabaseAdmin
      .schema('master')
      .from('students')
      .select('id, user_id, nis, name, class_id')
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (studentError) throw studentError;
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Data Siswa tidak ditemukan untuk akun ini.',
      });
    }

    let classData = null;
    if (student.class_id) {
      const { data: cls } = await supabaseAdmin
        .schema('master')
        .from('classes')
        .select('id, name, level, major')
        .eq('id', student.class_id)
        .maybeSingle();
      classData = cls;
    }

    req.student = student;
    req.user.studentId = student.id;
    req.user.nis = student.nis;
    req.user.classId = student.class_id;
    req.user.className = classData?.name || null;

    next();
  } catch (err) {
    console.error('[studentAuthMiddleware] Gagal memverifikasi profil siswa:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan saat memverifikasi profil Siswa.',
    });
  }
};
