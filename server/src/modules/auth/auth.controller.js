import * as authService from './auth.service.js';
import { recordActivityEvent } from '../master/activity-aggregator.service.js';
import { supabaseAdmin } from '../../config/supabase.js';

export const login = async (req, res) => {
  try {
    const { email, identifier, nis, password } = req.body;
    const loginIdentifier = identifier || nis || email;

    const result = await authService.loginService({
      identifier: loginIdentifier,
      email,
      password,
    });

    return res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message = statusCode === 400
      ? 'Masukkan identitas dan kata sandi.'
      : statusCode === 503
        ? 'Layanan login sementara tidak tersedia. Coba lagi nanti.'
        : statusCode === 401
          ? 'Identitas atau kata sandi tidak valid.'
          : 'Terjadi kesalahan saat memproses login.';

    return res.status(statusCode).json({
      success: false,
      message,
      data: null,
    });
  }
};

export const logout = async (req, res) => {
  const auditEvent = recordActivityEvent({
    userId: req.user.id,
    role: req.user.role,
    action: 'logout',
    status: 'success',
    module: 'authentication',
    targetType: 'session',
    description: 'Logout berhasil',
  }).catch((error) => {
    console.warn('[auth-logout] Audit write failed; continuing logout.', {
      endpoint: 'POST /api/v1/auth/logout',
      operation: 'insert master.activity_logs logout event',
      code: error?.code || null,
    });
    return false;
  });
  const auditTimeout = Symbol('audit-timeout');
  let auditTimer;
  const activityResult = await Promise.race([
    auditEvent,
    new Promise((resolve) => {
      auditTimer = setTimeout(() => resolve(auditTimeout), 4000);
    }),
  ]);
  clearTimeout(auditTimer);
  const activityLogged = activityResult === auditTimeout ? false : activityResult;
  if (activityResult === auditTimeout) {
    console.warn('[auth-logout] Activity Log write timed out; continuing logout.', {
      endpoint: 'POST /api/v1/auth/logout',
      operation: 'insert master.activity_logs logout event',
      category: 'DATABASE_CONNECTION_OR_QUERY_TIMEOUT',
    });
  }

  let sessionRevoked = false;
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (token) {
    try {
      const signOutRequest = supabaseAdmin.auth.admin.signOut(token, 'local');
      const signOutTimeout = Symbol('signout-timeout');
      let signOutTimer;
      const signOutResult = await Promise.race([
        signOutRequest,
        new Promise((resolve) => {
          signOutTimer = setTimeout(() => resolve(signOutTimeout), 4000);
        }),
      ]);
      clearTimeout(signOutTimer);
      if (signOutResult === signOutTimeout) {
        console.warn('[auth-logout] Supabase signOut timed out; local logout will continue.', {
          endpoint: 'POST /api/v1/auth/logout',
          operation: 'revoke current Supabase Auth session',
          category: 'AUTH_SERVICE_CONNECTION_OR_QUERY_TIMEOUT',
        });
        return res.status(200).json({
          success: true,
          message: 'Logout diproses.',
          data: { activityLogged, sessionRevoked: false },
        });
      }
      const { error } = signOutResult;
      if (error) throw error;
      sessionRevoked = true;
    } catch (error) {
      console.warn('[auth-logout] Supabase signOut gagal; sesi lokal tetap akan dibersihkan.', {
        status: error?.status || null,
        code: error?.code || null,
      });
    }
  }

  // Logout remains successful even when the audit table is unavailable.
  return res.status(200).json({
    success: true,
    message: 'Logout diproses.',
    data: { activityLogged, sessionRevoked },
  });
};

export const getMe = async (req, res) => {
  try {
    const user = await authService.getMeService(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil profil pengguna',
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
      data: null,
    });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const updated = await authService.updateProfileService(req.user.id, req.body);
    return res.status(200).json({
      success: true,
      message: 'Profil berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
      data: null,
    });
  }
};

export const updatePassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    const result = await authService.updatePasswordService(req.user.id, newPassword);
    return res.status(200).json({
      success: true,
      message: result.message,
      data: null,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
      data: null,
    });
  }
};
