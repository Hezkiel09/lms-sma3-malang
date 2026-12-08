import { supabaseAdmin as supabase, supabaseAdmin, createAuthClient } from '../../config/supabase.js';
import { recordActivityEvent } from '../master/activity-aggregator.service.js';

/**
 * Resolve a non-email student identifier through the canonical student profile,
 * then authenticate the resulting email with the existing Supabase Auth flow.
 */
export const resolveLoginEmail = (identifier) => {
  const clean = (identifier || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) {
    return clean.toLowerCase();
  }
  // Format NIS untuk orang tua
  return `ortu.${clean}@sman3malang.sch.id`.toLowerCase();
};

const resolveStudentLoginEmail = async (nis) => {
  const cleanNis = (nis || '').trim();
  if (!cleanNis) throw new Error('NIS siswa wajib diisi');

  const { data: student, error: studentError } = await supabaseAdmin
    .schema('master')
    .from('students')
    .select('user_id')
    .eq('nis', cleanNis)
    .maybeSingle();

  if (studentError) throw new Error('Data NIS siswa tidak dapat diverifikasi');
  if (!student?.user_id) throw new Error('NIS siswa atau kata sandi tidak valid');

  const { data: user, error: userError } = await supabaseAdmin
    .schema('master')
    .from('users')
    .select('email, role')
    .eq('id', student.user_id)
    .maybeSingle();

  if (userError || !user?.email || user.role !== 'student') {
    throw new Error('Akun siswa untuk NIS tersebut tidak dapat diverifikasi');
  }
  return user.email.toLowerCase();
};

/**
 * Mengambil detail profil spesifik berdasarkan role
 */
export const getRoleProfile = async (role, userId, userEmail = '') => {
  if (!userId) return null;

  try {
    if (role === 'teacher') {
      const { data, error } = await supabase
        .schema('master')
        .from('teachers')
        .select('id, name, nip, phone')
        .eq('user_id', userId)
        .maybeSingle();
      if (!error && data) return data;
    } else if (role === 'student') {
      const { data, error } = await supabase
        .schema('master')
        .from('students')
        .select(`
          id,
          name,
          nis,
          class_id,
          classes:classes!students_class_id_fkey(id, name, level, major)
        `)
        .eq('user_id', userId)
        .maybeSingle();
      if (!error && data) return data;
    } else if (role === 'parent') {
      const { data, error } = await supabase
        .schema('master')
        .from('parents')
        .select(`
          id,
          name,
          phone,
          address,
          students:students!students_parent_id_fkey(id, name, nis)
        `)
        .eq('user_id', userId)
        .maybeSingle();
      if (!error && data) {
        const emailNis = userEmail.match(/^ortu\.(\d{5,10})@sman3malang\.sch\.id$/i)?.[1] || null;
        return { ...data, nis: data.students?.[0]?.nis || emailNis };
      }
    }
  } catch (err) {
    console.warn(`[getRoleProfile] Gagal mengambil profil role ${role}:`, err.message);
  }

  return null;
};

/**
 * Layanan login tunggal untuk SEMUA role:
 * - admin
 * - teacher
 * - student
 * - parent (via NIS / virtual email)
 */
export const loginService = async ({ identifier, email, password, expectedRole }) => {
  const rawIdentifier = identifier || email;

  if (!rawIdentifier || !password) {
    throw new Error('Email atau NIS dan kata sandi wajib diisi');
  }

  const isEmail = rawIdentifier.trim().includes('@');
  const resolvedEmail = expectedRole === 'student' && !isEmail
    ? await resolveStudentLoginEmail(rawIdentifier)
    : resolveLoginEmail(rawIdentifier);

  // 1. Autentikasi menggunakan client ephemeral Supabase Auth
  const authClient = createAuthClient();
  const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
    email: resolvedEmail,
    password,
  });

  if (authError || !authData.user || !authData.session) {
    throw new Error('Email/NIS atau kata sandi tidak valid');
  }

  const userId = authData.user.id;

  // 2. Ambil profil pengguna dari master.users
  const { data: userData, error: userError } = await supabaseAdmin
    .schema('master')
    .from('users')
    .select('id, name, email, role, created_at')
    .eq('id', userId)
    .single();

  if (userError || !userData) {
    throw new Error('Data profil pengguna tidak ditemukan di sistem');
  }

  const validRoles = ['admin', 'teacher', 'student', 'parent'];
  if (!validRoles.includes(userData.role)) {
    throw new Error(`Akses ditolak. Peran "${userData.role}" tidak valid.`);
  }
  if (expectedRole && validRoles.includes(expectedRole) && userData.role !== expectedRole) {
    const error = new Error('Akun ini tidak memiliki peran yang dipilih.');
    error.status = 403;
    throw error;
  }

  // 3. Ambil data profil spesifik sesuai role
  const roleProfile = await getRoleProfile(userData.role, userId, userData.email);

  // Simpan satu event setelah login dan verifikasi role berhasil. Logger
  // menangani kegagalan penyimpanan tanpa menggagalkan autentikasi.
  await recordActivityEvent({
    userId,
    role: userData.role,
    action: 'login',
    module: 'authentication',
    targetType: 'session',
    description: 'Login berhasil',
  });

  return {
    token: authData.session.access_token,
    user: {
      ...userData,
      profile: roleProfile,
    },
  };
};

// Alias untuk kompatibilitas ke belakang
export const loginAdminService = loginService;

/**
 * Mengambil informasi user yang sedang aktif
 */
export const getMeService = async (userId) => {
  const { data: userData, error } = await supabase
    .schema('master')
    .from('users')
    .select('id, name, email, role, created_at')
    .eq('id', userId)
    .single();

  if (error || !userData) {
    throw new Error('Profil pengguna tidak ditemukan');
  }

  const roleProfile = await getRoleProfile(userData.role, userId, userData.email);

  return {
    ...userData,
    profile: roleProfile,
  };
};

/**
 * Memperbarui profil dasar pengguna
 */
export const updateProfileService = async (userId, { name }) => {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    throw new Error('Nama lengkap tidak boleh kosong');
  }

  const { data: updatedUser, error } = await supabase
    .schema('master')
    .from('users')
    .update({ name: cleanName })
    .eq('id', userId)
    .select('id, name, email, role, created_at')
    .single();

  if (error || !updatedUser) {
    throw new Error('Gagal memperbarui profil pengguna');
  }

  // Sinkronkan nama di tabel role masing-masing
  try {
    if (updatedUser.role === 'teacher') {
      await supabase.schema('master').from('teachers').update({ name: cleanName }).eq('user_id', userId);
    } else if (updatedUser.role === 'student') {
      await supabase.schema('master').from('students').update({ name: cleanName }).eq('user_id', userId);
    } else if (updatedUser.role === 'parent') {
      await supabase.schema('master').from('parents').update({ name: cleanName }).eq('user_id', userId);
    }
  } catch (syncErr) {
    console.warn('Gagal sinkron nama ke tabel profile role:', syncErr.message);
  }

  // Sinkronkan metadata Supabase Auth
  try {
    await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: { name: cleanName },
    });
  } catch (err) {
    console.warn('Gagal sync user_metadata Supabase:', err.message);
  }

  const roleProfile = await getRoleProfile(updatedUser.role, userId, updatedUser.email);

  return {
    ...updatedUser,
    profile: roleProfile,
  };
};

/**
 * Memperbarui kata sandi pengguna via Supabase Auth Admin
 */
export const updatePasswordService = async (userId, newPassword) => {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter');
  }

  const { data, error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    password: newPassword,
  });

  if (error) {
    throw new Error(`Gagal mengubah kata sandi: ${error.message}`);
  }

  return { message: 'Kata sandi berhasil diperbarui' };
};
