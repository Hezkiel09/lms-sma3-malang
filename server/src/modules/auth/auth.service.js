import { supabaseAdmin as supabase, supabaseAdmin, createAuthClient } from '../../config/supabase.js';
import { recordActivityEvent } from '../master/activity-aggregator.service.js';

const invalidCredentials = () => {
  const error = new Error('Identitas atau kata sandi tidak valid.');
  error.statusCode = 401;
  return error;
};

const unavailableAuth = () => {
  const error = new Error('Layanan login sementara tidak tersedia. Coba lagi nanti.');
  error.statusCode = 503;
  return error;
};

const isAuthServiceUnavailable = (error) => {
  const message = `${error?.message || ''} ${error?.cause?.message || ''}`.toLowerCase();
  return message.includes('fetch failed') || message.includes('enotfound')
    || message.includes('econnrefused') || message.includes('etimedout')
    || message.includes('network');
};


const resolveIdentityCandidates = async (identifier) => {
  const cleanIdentifier = String(identifier ?? '').trim();

  if (!cleanIdentifier) return [];

  // 1. Login menggunakan email
  if (cleanIdentifier.includes('@')) {
    return [{
      email: cleanIdentifier.toLowerCase(),
      userId: null,
      role: null,
    }];
  }

  // 2. Cari akun berdasarkan NIS siswa atau NIP guru
  const [
    { data: students, error: studentError },
    { data: teachers, error: teacherError },
  ] = await Promise.all([
    supabaseAdmin
      .schema('master')
      .from('students')
      .select('user_id, parent_id')
      .eq('nis', cleanIdentifier),

    supabaseAdmin
      .schema('master')
      .from('teachers')
      .select('user_id')
      .eq('nip', cleanIdentifier),
  ]);

  if (studentError || teacherError) {
    throw unavailableAuth();
  }

  // 3. Kumpulkan profil siswa dan guru
  const profiles = [
    ...(students || [])
      .filter((student) => student.user_id)
      .map((student) => ({
        userId: student.user_id,
        role: 'student',
      })),

    ...(teachers || [])
      .filter((teacher) => teacher.user_id)
      .map((teacher) => ({
        userId: teacher.user_id,
        role: 'teacher',
      })),
  ];

  // 4. Cari akun orang tua berdasarkan NIS siswa yang terhubung
  const parentIds = [
    ...new Set(
      (students || [])
        .map((student) => student.parent_id)
        .filter(Boolean)
    ),
  ];

  if (parentIds.length > 0) {
    const { data: parents, error: parentError } = await supabaseAdmin
      .schema('master')
      .from('parents')
      .select('user_id')
      .in('id', parentIds);

    if (parentError) {
      throw unavailableAuth();
    }

    profiles.push(
      ...(parents || [])
        .filter((parent) => parent.user_id)
        .map((parent) => ({
          userId: parent.user_id,
          role: 'parent',
        }))
    );
  }

  // 5. Hilangkan profil duplikat
  const uniqueProfiles = [
    ...new Map(
      profiles.map((profile) => [
        `${profile.role}:${profile.userId}`,
        profile,
      ])
    ).values(),
  ];

  if (uniqueProfiles.length === 0) return [];

  // 6. Ambil email dan role dari tabel users
  const { data: users, error: usersError } = await supabaseAdmin
    .schema('master')
    .from('users')
    .select('id, email, role')
    .in(
      'id',
      [...new Set(uniqueProfiles.map((profile) => profile.userId))]
    );

  if (usersError) {
    throw unavailableAuth();
  }

  const userById = new Map(
    (users || []).map((user) => [user.id, user])
  );

  // 7. Pastikan role profil sesuai dengan role akun
  return uniqueProfiles.flatMap((profile) => {
    const user = userById.get(profile.userId);

    return user?.role === profile.role && user.email
      ? [{
          email: user.email.toLowerCase(),
          userId: user.id,
          role: user.role,
        }]
      : [];
  });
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
export const loginService = async ({ identifier, email, password }) => {
  const cleanIdentifier = String(identifier || email || '').trim();
  if (!cleanIdentifier || typeof password !== 'string' || password.length === 0) {
    const error = new Error('Masukkan identitas dan kata sandi.');
    error.statusCode = 400;
    throw error;
  }

  let candidates;
  try {
    candidates = await resolveIdentityCandidates(cleanIdentifier);
  } catch (error) {
    if (error.statusCode === 503) throw error;
    throw unavailableAuth();
  }
  if (candidates.length === 0) throw invalidCredentials();

  const authClient = createAuthClient();
  let authData = null;
  let matchedCandidate = null;

  for (const candidate of candidates) {
    const result = await authClient.auth.signInWithPassword({ email: candidate.email, password });
    if (result.error) {
      if (isAuthServiceUnavailable(result.error)) throw unavailableAuth();
      continue;
    }
    if (!result.data?.user || !result.data?.session) continue;
    if (candidate.userId && result.data.user.id !== candidate.userId) continue;
    authData = result.data;
    matchedCandidate = candidate;
    break;
  }

  if (!authData || !matchedCandidate) throw invalidCredentials();

  const { data: userData, error: userError } = await supabaseAdmin
    .schema('master')
    .from('users')
    .select('id, name, email, role, created_at')
    .eq('id', authData.user.id)
    .maybeSingle();

  if (userError) throw unavailableAuth();
  const validRoles = ['admin', 'teacher', 'student', 'parent'];
  if (!userData || !validRoles.includes(userData.role)) throw invalidCredentials();
  if (matchedCandidate.role && userData.role !== matchedCandidate.role) throw invalidCredentials();

  const userId = authData.user.id;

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
