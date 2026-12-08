import { supabase, supabaseAdmin } from '../config/supabase.js';

/**
 * Middleware verifikasi Token JWT Supabase Auth untuk SEMUA role
 */
export const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const isActivityLogRequest = req.originalUrl?.split('?')[0] === '/api/v1/master/monitoring/activities';

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      if (isActivityLogRequest) console.warn('[activity-log] Authorization header tidak ada.');
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Token autentikasi tidak ditemukan.',
      });
    }

    const token = authHeader.split(' ')[1];

    // Verifikasi token JWT ke Supabase Auth
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      const authErrorText = `${error?.message || ''} ${error?.cause?.message || ''}`.toLowerCase();
      const authServiceUnavailable = authErrorText.includes('fetch failed') || authErrorText.includes('enotfound')
        || authErrorText.includes('econnrefused') || authErrorText.includes('etimedout');
      if (isActivityLogRequest) {
        console.warn('[activity-log] Autentikasi Supabase gagal:', {
          category: authServiceUnavailable ? 'AUTH_SERVICE_CONNECTION_ERROR' : 'INVALID_JWT',
          code: error?.code || null,
          status: error?.status || (authServiceUnavailable ? 503 : 401),
          message: error?.message || 'Supabase Auth tidak mengembalikan user.',
        });
      }
      return res.status(authServiceUnavailable ? 503 : 401).json({
        success: false,
        message: authServiceUnavailable ? 'Layanan autentikasi belum dapat dijangkau.' : 'Token tidak valid atau sudah kadaluwarsa.',
      });
    }

    // Ambil data profil dari master.users untuk menyertakan role
    const { data: profile, error: profileError } = await supabaseAdmin
      .schema('master')
      .from('users')
      .select('id, name, email, role')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError || !profile) {
      const profileErrorText = `${profileError?.message || ''} ${profileError?.details || ''}`.toLowerCase();
      const profileServiceUnavailable = profileErrorText.includes('fetch failed') || profileErrorText.includes('enotfound')
        || profileErrorText.includes('econnrefused') || profileErrorText.includes('etimedout');
      if (isActivityLogRequest) {
        console.warn('[activity-log] Lookup profil pengguna gagal:', {
          category: profileServiceUnavailable ? 'DATABASE_CONNECTION_ERROR' : 'MASTER_USER_PROFILE_NOT_FOUND',
          code: profileError?.code || null,
          message: profileError?.message || null,
        });
      }
      return res.status(profileServiceUnavailable ? 503 : 401).json({
        success: false,
        message: profileServiceUnavailable ? 'Layanan database belum dapat dijangkau.' : 'Akun terautentikasi tetapi data profil di sistem tidak ditemukan.',
      });
    }

    req.user = {
      ...user,
      role: profile.role,
      name: profile.name,
      email: profile.email,
    };
    req.userProfile = profile;

    next();
  } catch (error) {
    const isActivityLogRequest = req.originalUrl?.split('?')[0] === '/api/v1/master/monitoring/activities';
    if (isActivityLogRequest) {
      const message = `${error?.message || ''} ${error?.cause?.message || ''}`.toLowerCase();
      const databaseUnavailable = message.includes('fetch failed') || message.includes('enotfound')
        || message.includes('econnrefused') || message.includes('etimedout');
      console.error('[activity-log] Autentikasi atau lookup profil gagal:', {
        category: databaseUnavailable ? 'DATABASE_CONNECTION_ERROR' : 'AUTHENTICATION_CHECK_FAILED',
        code: error?.code || null,
        message: error?.message || 'No error message',
      });
      return res.status(databaseUnavailable ? 503 : 500).json({
        success: false,
        message: databaseUnavailable ? 'Layanan database belum dapat dijangkau.' : 'Sesi Admin tidak dapat diverifikasi.',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat verifikasi autentikasi.',
      error: error.message,
    });
  }
};

/**
 * Middleware proteksi khusus role Admin
 */
export const requireAdmin = async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Akses dilarang. Fitur ini khusus untuk Administrator.',
      });
    }

    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server saat verifikasi hak akses.',
      error: error.message,
    });
  }
};

/**
 * Middleware proteksi berbasis role (bisa multiple roles)
 */
export const requireRole = (allowedRoles = []) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Akses ditolak. Fitur ini membutuhkan peran: ${allowedRoles.join(', ')}.`,
      });
    }
    next();
  };
};
