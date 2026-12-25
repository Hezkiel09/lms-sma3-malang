import { randomUUID } from 'node:crypto';
import { supabaseAdmin as supabase, supabaseAdmin } from '../../config/supabase.js';

const inferParentNis = (email) => email?.match(/^ortu\.(\d{5,10})@sman3malang\.sch\.id$/i)?.[1] || null;

const cleanupCreatedAccount = async (userId, profileTable) => {
  const errors = [];
  try {
    if (profileTable) {
      const { error } = await supabase.schema('master').from(profileTable).delete().eq('user_id', userId);
      if (error) errors.push(error);
    }
  } catch (error) { errors.push(error); }
  try {
    const { error } = await supabase.schema('master').from('users').delete().eq('id', userId);
    if (error) errors.push(error);
  } catch (error) { errors.push(error); }
  try {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) errors.push(error);
  } catch (error) { errors.push(error); }
  if (errors.length) console.error(`[cleanupCreatedAccount] Gagal membersihkan akun baru ${userId}:`, errors);
  return errors;
};

export const getStudentCoursesService = async (userId) => {
  const { data: student, error: studentError } = await supabase
    .schema('master')
    .from('students')
    .select('class_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (studentError) throw studentError;
  if (!student?.class_id) return [];

  const { data, error } = await supabase
    .schema('master')
    .from('courses')
    .select('id, class_id, subject_id, academic_year, semester, subjects:subjects!courses_subject_id_fkey(id, name)')
    .eq('class_id', student.class_id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
};

// --- KELAS ---
export const getAllClassesService = async () => {
  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .select(`
      id,
      name,
      level,
      major,
      teachers!classes_homeroom_teacher_id_fkey(id, name, nip),
      students:students!fk_students_class(count)
    `)
    .order('name', { ascending: true });

  if (error) {
    // Fallback jika relasi homeroom teacher atau count student mengalami kendala schema
    const { data: fallbackData, error: fallbackError } = await supabase
      .schema('master')
      .from('classes')
      .select('id, name, level, major, homeroom_teacher_id')
      .order('name', { ascending: true });

    if (fallbackError) throw fallbackError;
    return (fallbackData || []).map((cls) => ({ ...cls, total_students: 0 }));
  }

  return (data || []).map(({ students, ...classData }) => ({
    ...classData,
    total_students: Number(students?.[0]?.count ?? 0),
  }));
};

export const createClassService = async ({ name, level, major, homeroom_teacher_id }) => {
  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .insert([{ name, level, major, homeroom_teacher_id: homeroom_teacher_id || null }])
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteClassService = async (id) => {
  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .delete()
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw error;


  if (!data) {
    throw new Error('Kelas tidak ditemukan atau gagal dihapus');
  }

  return data;
};

export const updateHomeroomTeacherService = async (classId, homeroom_teacher_id) => {
  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .update({ homeroom_teacher_id: homeroom_teacher_id || null })
    .eq('id', classId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateClassService = async (id, payload) => {
  const allowed = ['name', 'level', 'major', 'homeroom_teacher_id'];
  const updates = Object.fromEntries(
    Object.entries(payload).filter(([k]) => allowed.includes(k)),
  );
  if (updates.homeroom_teacher_id === '') updates.homeroom_teacher_id = null;
  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;
  return data;
};

// --- MATA PELAJARAN ---
export const getAllSubjectsService = async () => {
  const { data, error } = await supabase
    .schema('master')
    .from('subjects')
    .select('*')
    .order('name', { ascending: true });

  if (error) throw error;
  return data;
};

// --- TAHUN AJARAN ---
export const getAllAcademicYearsService = async () => {
  const { data, error } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id, name, is_active, created_at, updated_at')
    .order('name', { ascending: false });

  if (error) throw error;
  return data || [];
};

export const createAcademicYearService = async (name) => {
  const cleanName = String(name || '').trim();
  if (!cleanName || cleanName.length > 20) {
    const error = new Error('Tahun ajaran wajib diisi dan maksimal 20 karakter.');
    error.status = 400;
    throw error;
  }

  const { data: existing, error: findError } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id')
    .eq('name', cleanName)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) {
    const error = new Error(`Tahun ajaran ${cleanName} sudah terdaftar.`);
    error.status = 409;
    throw error;
  }

  const { data, error } = await supabase
    .schema('master')
    .from('academic_years')
    .insert([{ id: randomUUID(), name: cleanName, is_active: false }])
    .select('id, name, is_active, created_at, updated_at')
    .single();
  if (error) throw error;
  return data;
};

export const updateAcademicYearService = async (id, name, isActive) => {
  const cleanName = String(name || '').trim();
  if (!cleanName || cleanName.length > 20) {
    const error = new Error('Tahun ajaran wajib diisi dan maksimal 20 karakter.');
    error.status = 400;
    throw error;
  }

  const { data: existing, error: findError } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id')
    .eq('name', cleanName)
    .neq('id', id)
    .maybeSingle();
  if (findError) throw findError;
  if (existing) {
    const error = new Error(`Tahun ajaran ${cleanName} sudah terdaftar.`);
    error.status = 409;
    throw error;
  }

  const { data: currentYear, error: currentError } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id')
    .eq('id', id)
    .maybeSingle();
  if (currentError) throw currentError;
  if (!currentYear) {
    const notFound = new Error('Tahun ajaran tidak ditemukan.');
    notFound.status = 404;
    throw notFound;
  }

  if (isActive === true) {
    const { error: deactivateError } = await supabase
      .schema('master')
      .from('academic_years')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('is_active', true)
      .neq('id', id);
    if (deactivateError) throw deactivateError;
  }

  const updates = { name: cleanName, updated_at: new Date().toISOString() };
  if (typeof isActive === 'boolean') updates.is_active = isActive;
  const { data, error } = await supabase
    .schema('master')
    .from('academic_years')
    .update(updates)
    .eq('id', id)
    .select('id, name, is_active, created_at, updated_at')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const notFound = new Error('Tahun ajaran tidak ditemukan.');
    notFound.status = 404;
    throw notFound;
  }
  return data;
};

export const deleteAcademicYearService = async (id) => {
  const { data: year, error: findError } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id, name, is_active')
    .eq('id', id)
    .maybeSingle();
  if (findError) throw findError;
  if (!year) {
    const notFound = new Error('Tahun ajaran tidak ditemukan.');
    notFound.status = 404;
    throw notFound;
  }

  if (year.is_active) {
    const conflict = new Error('Tahun ajaran aktif tidak dapat dihapus. Nonaktifkan atau aktifkan tahun ajaran pengganti terlebih dahulu.');
    conflict.status = 409;
    throw conflict;
  }

  const { count, error: usageError } = await supabase
    .schema('master')
    .from('courses')
    .select('id', { count: 'exact', head: true })
    .eq('academic_year_id', year.id);
  if (usageError) throw usageError;
  if (count > 0) {
    const conflict = new Error('Tahun ajaran tidak dapat dihapus karena masih digunakan oleh assignment Guru.');
    conflict.status = 409;
    throw conflict;
  }

  const { data, error } = await supabase
    .schema('master')
    .from('academic_years')
    .delete()
    .eq('id', id)
    .select('id, name, is_active, created_at, updated_at')
    .maybeSingle();
  if (error) throw error;
  if (!data) {
    const notFound = new Error('Tahun ajaran tidak ditemukan.');
    notFound.status = 404;
    throw notFound;
  }
  return data;
};

const requireMasterAcademicYear = async (name, { allowInactive = false } = {}) => {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    const error = new Error('Pilih tahun ajaran dari Master Tahun Ajaran.');
    error.status = 400;
    throw error;
  }
  const { data, error: lookupError } = await supabase
    .schema('master')
    .from('academic_years')
    .select('id, name, is_active')
    .eq('name', cleanName)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (!data) {
    const error = new Error('Tahun ajaran tidak ditemukan di Master Tahun Ajaran.');
    error.status = 400;
    throw error;
  }
  if (!data.is_active && !allowInactive) {
    const error = new Error('Tahun ajaran ini tidak aktif untuk assignment baru.');
    error.status = 400;
    throw error;
  }
  return data;
};

export const createSubjectService = async (subject) => {
  const name = typeof subject === 'string' ? subject : subject?.name;
  if (!name || !String(name).trim()) {
    throw new Error('Nama mata pelajaran wajib diisi');
  }

  // Catatan: Skema tabel master.subjects pada database PostgreSQL hanya memiliki kolom `id` dan `name`
  const { data, error } = await supabase
    .schema('master')
    .from('subjects')
    .insert([{ name: String(name).trim() }])
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const updateSubjectService = async (id, payload) => {
  const name = typeof payload === 'string' ? payload : payload?.name;
  if (!name || !String(name).trim()) {
    throw new Error('Nama mata pelajaran tidak boleh kosong');
  }

  // Catatan: Skema tabel master.subjects pada database PostgreSQL hanya memiliki kolom `id` dan `name`
  const { data, error } = await supabase
    .schema('master')
    .from('subjects')
    .update({ name: String(name).trim() })
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Mata pelajaran tidak ditemukan');
  return data;
};

export const deleteSubjectService = async (id) => {
  const [{ count: scheduleCount, error: scheduleError }, { count: courseCount, error: courseError }] = await Promise.all([
    supabase.schema('master').from('schedules').select('id', { count: 'exact', head: true }).eq('subject_id', id),
    supabase.schema('master').from('courses').select('id', { count: 'exact', head: true }).eq('subject_id', id),
  ]);

  if (scheduleError) throw scheduleError;
  if (courseError) throw courseError;
  if ((scheduleCount || 0) > 0 || (courseCount || 0) > 0) {
    const error = new Error('Mata pelajaran tidak dapat dihapus karena masih digunakan oleh Jadwal Pelajaran atau Course.');
    error.status = 409;
    throw error;
  }

  const { data, error } = await supabase
    .schema('master')
    .from('subjects')
    .delete()
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Mata pelajaran tidak ditemukan');
  return data;
};

// --- JADWAL PELAJARAN ---
const scheduleSelect = `
  id,
  class_id,
  subject_id,
  teacher_id,
  day,
  start_time,
  end_time,
  classes:classes!fk_schedules_class(id, name, level, major),
  subjects:subjects!schedules_subject_id_fkey(id, name),
  teachers:teachers!schedules_teacher_id_fkey(id, name, nip)
`;

export const getAllSchedulesService = async (classId) => {
  let query = supabase
    .schema('master')
    .from('schedules')
    .select(scheduleSelect)
    .order('day', { ascending: true })
    .order('start_time', { ascending: true });

  if (classId) query = query.eq('class_id', classId);

  const { data, error } = await query;
  if (error) throw error;
  return data;
};

export const createScheduleService = async (payload) => {
  const fields = ['class_id', 'subject_id', 'teacher_id', 'day', 'start_time', 'end_time'];
  const schedule = Object.fromEntries(
    Object.entries(payload).filter(([key]) => fields.includes(key)),
  );
  const { data, error } = await supabase
    .schema('master')
    .from('schedules')
    .insert([schedule])
    .select(scheduleSelect)
    .single();

  if (error) throw error;
  return data;
};

export const updateScheduleService = async (id, payload) => {
  const updates = Object.fromEntries(
    Object.entries(payload).filter(([key]) => [
      'class_id', 'subject_id', 'teacher_id', 'day', 'start_time', 'end_time',
    ].includes(key)),
  );
  const { data, error } = await supabase
    .schema('master')
    .from('schedules')
    .update(updates)
    .eq('id', id)
    .select(scheduleSelect)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Jadwal pelajaran tidak ditemukan');
  return data;
};

export const deleteScheduleService = async (id) => {
  const { data, error } = await supabase
    .schema('master')
    .from('schedules')
    .delete()
    .eq('id', id)
    .select(scheduleSelect)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Jadwal pelajaran tidak ditemukan');
  return data;
};

// --- GURU ---
export const getAllTeachersService = async () => {
  const { data, error } = await supabase
    .schema('master')
    .from('teachers')
    .select(`
      id,
      user_id,
      name,
      nip,
      phone,
      users:user_id ( id, email )
    `)
    .order('name', { ascending: true });

  if (error) {
    const fallback = await supabase
      .schema('master')
      .from('teachers')
      .select('*')
      .order('name', { ascending: true });
    if (fallback.error) throw fallback.error;
    return fallback.data;
  }

  return data;
};

export const updateTeacherService = async (id, payload) => {
  const { data: currentTeacher, error: findError } = await supabase
    .schema('master')
    .from('teachers')
    .select('id, user_id, name, nip, phone')
    .eq('id', id)
    .maybeSingle();

  if (findError) throw findError;
  if (!currentTeacher) throw new Error('Guru tidak ditemukan');
  if (payload.password && payload.password.length < 6) {
    const error = new Error('Kata sandi baru minimal 6 karakter.');
    error.status = 400;
    throw error;
  }

  // Jika NIP diubah, periksa duplikasi
  if (payload.nip && payload.nip !== currentTeacher.nip) {
    const { data: existingNip, error: nipCheckError } = await supabase
      .schema('master')
      .from('teachers')
      .select('id')
      .eq('nip', payload.nip)
      .neq('id', id)
      .maybeSingle();
    if (nipCheckError) throw nipCheckError;
    if (existingNip) {
      throw new Error(`NIP ${payload.nip} sudah digunakan oleh guru lain`);
    }
  }

  const updates = Object.fromEntries(
    Object.entries(payload).filter(([key]) => ['name', 'nip', 'phone'].includes(key)),
  );

  const { data, error } = await supabase
    .schema('master')
    .from('teachers')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;

  // Sinkronkan nama ke master.users dan auth metadata
  if (payload.name && currentTeacher.user_id) {
    const { error: userSyncError } = await supabase.schema('master').from('users')
      .update({ name: payload.name.trim() }).eq('id', currentTeacher.user_id);
    if (userSyncError) {
      console.error('Profil Guru tersimpan tetapi nama akun Master gagal disinkronkan:', userSyncError);
      const error = new Error('Data profil tersimpan, tetapi nama akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      error.code = 'ACCOUNT_PROFILE_SYNC_FAILED';
      throw error;
    }
    const { error: authSyncError } = await supabaseAdmin.auth.admin.updateUserById(currentTeacher.user_id, {
      user_metadata: { name: payload.name.trim(), role: 'teacher' },
    });
    if (authSyncError) {
      console.error('Profil Guru tersimpan tetapi metadata Auth gagal disinkronkan:', authSyncError);
      const error = new Error('Data profil tersimpan, tetapi metadata akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      error.code = 'ACCOUNT_PROFILE_SYNC_FAILED';
      throw error;
    }
  }

  // Update password di Supabase Auth jika diberikan
  if (payload.password && currentTeacher.user_id) {
    const { error: pwdError } = await supabaseAdmin.auth.admin.updateUserById(currentTeacher.user_id, {
      password: payload.password,
    });
    if (pwdError) throw pwdError;
  }

  return data;
};

export const deleteTeacherService = async (id) => deleteAccountProfile('teachers', id, 'Guru');

export const createTeacherService = async ({ email, password, name, nip, phone }) => {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (name || '').trim();
  const cleanNip = (nip || '').trim();

  // 1. Validasi duplikasi NIP di master.teachers
  if (cleanNip) {
    const { data: existingNip, error: nipCheckError } = await supabase
      .schema('master')
      .from('teachers')
      .select('id')
      .eq('nip', cleanNip)
      .maybeSingle();
    if (nipCheckError) throw nipCheckError;
    if (existingNip) {
      throw new Error(`NIP ${cleanNip} sudah terdaftar di sistem`);
    }
  }

  // 2. Validasi duplikasi Email di master.users
  const { data: existingUser, error: emailCheckError } = await supabase
    .schema('master')
    .from('users')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();
  if (emailCheckError) throw emailCheckError;
  if (existingUser) {
    throw new Error(`Email ${cleanEmail} sudah terdaftar di sistem`);
  }

  // 3. Buat akun di Supabase Auth
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: { name: cleanName, role: 'teacher' },
  });

  if (authError) throw authError;

  const userId = authData.user.id;

  try {
    // 4. Masukkan ke master.users
    const { error: userError } = await supabase
      .schema('master')
      .from('users')
      .insert([
        {
          id: userId,
          email: cleanEmail,
          name: cleanName,
          role: 'teacher'
        }
      ]);

    if (userError) throw userError;

    // 5. Masukkan ke master.teachers
    const { data: teacherData, error: teacherError } = await supabase
      .schema('master')
      .from('teachers')
      .insert([{ user_id: userId, name: cleanName, nip: cleanNip || null, phone: phone || null }])
      .select()
      .single();

    if (teacherError) throw teacherError;

    return teacherData;
  } catch (err) {
    // Rollback pembersihan agar tidak meninggalkan akun orphan
    const cleanupErrors = await cleanupCreatedAccount(userId, 'teachers');
    if (cleanupErrors.length) {
      const cleanupFailure = new Error('Akun Auth berhasil dibuat, tetapi profil Guru belum berhasil disimpan dan pembersihan akun parsial gagal. Silakan hubungi administrator.');
      cleanupFailure.code = 'ACCOUNT_CLEANUP_FAILED';
      throw cleanupFailure;
    }
    throw err;
  }
};

// --- SISWA ---
export const getAllStudentsService = async () => {
  const students = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .schema('master')
      .from('students')
      .select(`
        *,
        classes:classes!students_class_id_fkey (
          id,
          name,
          level,
          major
        ),
        parents:parents!students_parent_id_fkey (
          id,
          name,
          phone
        ),
        users:users!students_user_id_fkey (
          email,
          role
        )
      `)
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw error;
    students.push(...(data || []));
    if ((data || []).length < pageSize) break;
  }
  return students;
};

export const getStudentCourseAssignmentsService = async (studentId) => {
  const { data: student, error: studentError } = await supabase
    .schema('master')
    .from('students')
    .select('id, class_id')
    .eq('id', studentId)
    .maybeSingle();
  if (studentError) throw studentError;
  if (!student) {
    const error = new Error('Siswa tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  const { data: courses, error: coursesError } = student.class_id
    ? await supabase.schema('master').from('courses')
      .select('id, class_id, subject_id, teacher_id, academic_year, semester, subjects!courses_subject_id_fkey(name), teachers!courses_teacher_id_fkey(name)')
      .eq('class_id', student.class_id)
      .order('academic_year', { ascending: false })
      .order('semester', { ascending: true })
    : { data: [], error: null };
  if (coursesError) throw coursesError;

  const { data: enrollments, error: enrollmentError } = await supabase
    .schema('master')
    .from('student_courses')
    .select('course_id')
    .eq('student_id', studentId);
  if (enrollmentError) throw enrollmentError;
  const availableCourseIds = new Set((courses || []).map((course) => course.id));
  return {
    class_id: student.class_id,
    courses: courses || [],
    course_ids: (enrollments || []).map((row) => row.course_id).filter((courseId) => availableCourseIds.has(courseId)),
  };
};

export const syncStudentCourseAssignmentsService = async (studentId, classId, requestedCourseIds = []) => {
  if (!Array.isArray(requestedCourseIds)) {
    const error = new Error('Daftar mata pelajaran siswa tidak valid.');
    error.status = 400;
    throw error;
  }
  const courseIds = [...new Set(requestedCourseIds.filter((id) => typeof id === 'string' && id))];
  if (courseIds.length && !classId) {
    const error = new Error('Pilih kelas sebelum menentukan mata pelajaran siswa.');
    error.status = 400;
    throw error;
  }

  if (courseIds.length) {
    const { data: courses, error: coursesError } = await supabase
      .schema('master')
      .from('courses')
      .select('id, class_id')
      .in('id', courseIds);
    if (coursesError) throw coursesError;
    if ((courses || []).length !== courseIds.length || courses.some((course) => course.class_id !== classId)) {
      const error = new Error('Mata pelajaran yang dipilih harus berasal dari kelas siswa.');
      error.status = 400;
      throw error;
    }
  }

  const { data: existing, error: existingError } = await supabase
    .schema('master')
    .from('student_courses')
    .select('id, course_id')
    .eq('student_id', studentId);
  if (existingError) throw existingError;
  const existingIds = new Set((existing || []).map((row) => row.course_id));
  const wantedIds = new Set(courseIds);
  const additions = courseIds.filter((id) => !existingIds.has(id));
  const removals = (existing || []).filter((row) => !wantedIds.has(row.course_id));

  if (additions.length) {
    const { error } = await supabase.schema('master').from('student_courses')
      .insert(additions.map((course_id) => ({ student_id: studentId, course_id })));
    if (error) throw error;
  }
  for (const row of removals) {
    const { error } = await supabase.schema('master').from('student_courses').delete().eq('id', row.id);
    if (error) throw error;
  }
  return { course_ids: courseIds };
};

export const setStudentCourseAssignmentsService = async (studentId, courseIds) => {
  const { data: student, error } = await supabase.schema('master').from('students')
    .select('id, class_id').eq('id', studentId).maybeSingle();
  if (error) throw error;
  if (!student) {
    const notFound = new Error('Siswa tidak ditemukan.');
    notFound.status = 404;
    throw notFound;
  }
  return syncStudentCourseAssignmentsService(studentId, student.class_id, courseIds);
};

export const updateStudentService = async (id, payload) => {
  const { data: currentStudent, error: findError } = await supabase
    .schema('master')
    .from('students')
    .select('id, user_id, name, nis, class_id, parent_id')
    .eq('id', id)
    .maybeSingle();

  if (findError) throw findError;
  if (!currentStudent) throw new Error('Siswa tidak ditemukan');
  if (payload.password && (payload.password.length < 6 || payload.password.length > 50)) {
    const error = new Error('Kata sandi baru harus antara 6–50 karakter.');
    error.status = 400;
    throw error;
  }

  // Jika NIS diubah, periksa duplikasi
  if (payload.nis && payload.nis !== currentStudent.nis) {
    const { data: existingNis, error: nisLookupError } = await supabase
      .schema('master')
      .from('students')
      .select('id')
      .eq('nis', payload.nis)
      .neq('id', id)
      .maybeSingle();
    if (nisLookupError) throw nisLookupError;
    if (existingNis) {
      throw new Error(`NIS ${payload.nis} sudah digunakan oleh siswa lain`);
    }
  }

  const updates = Object.fromEntries(
    Object.entries(payload).filter(([key]) => ['name', 'nis', 'class_id', 'parent_id'].includes(key)),
  );
  if (updates.class_id === '') updates.class_id = null;
  if (updates.parent_id === '') updates.parent_id = null;

  const targetClassId = Object.hasOwn(updates, 'class_id') ? updates.class_id : currentStudent.class_id;
  const classChanged = targetClassId !== currentStudent.class_id;
  if (Array.isArray(payload.course_ids)) {
    const uniqueIds = [...new Set(payload.course_ids)];
    if (uniqueIds.length) {
      const { data: courses, error: coursesError } = await supabase.schema('master').from('courses')
        .select('id, class_id').in('id', uniqueIds);
      if (coursesError) throw coursesError;
      if (courses.length !== uniqueIds.length || courses.some((course) => course.class_id !== targetClassId)) {
        const invalid = new Error('Mata pelajaran yang dipilih harus berasal dari kelas siswa.');
        invalid.status = 400;
        throw invalid;
      }
    }
  }

  const { data, error } = await supabase
    .schema('master')
    .from('students')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;

  if (Array.isArray(payload.course_ids) || classChanged) {
    await syncStudentCourseAssignmentsService(id, targetClassId, payload.course_ids || []);
  }

  // Sinkronkan nama ke master.users dan auth metadata
  if (payload.name && currentStudent.user_id) {
    const { error: userSyncError } = await supabase.schema('master').from('users')
      .update({ name: payload.name.trim() }).eq('id', currentStudent.user_id);
    if (userSyncError) {
      console.error('Profil Siswa tersimpan tetapi nama akun Master gagal disinkronkan:', userSyncError);
      const error = new Error('Data profil tersimpan, tetapi nama akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      error.code = 'ACCOUNT_PROFILE_SYNC_FAILED';
      throw error;
    }
    const { error: authSyncError } = await supabaseAdmin.auth.admin.updateUserById(currentStudent.user_id, {
      user_metadata: { name: payload.name.trim(), role: 'student' },
    });
    if (authSyncError) {
      console.error('Profil Siswa tersimpan tetapi metadata Auth gagal disinkronkan:', authSyncError);
      const error = new Error('Data profil tersimpan, tetapi metadata akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      error.code = 'ACCOUNT_PROFILE_SYNC_FAILED';
      throw error;
    }
  }

  // Update password di Supabase Auth jika diberikan
  if (payload.password && currentStudent.user_id) {
    const { error: pwdError } = await supabaseAdmin.auth.admin.updateUserById(currentStudent.user_id, {
      password: payload.password,
    });
    if (pwdError) throw pwdError;
  }

  return data;
};

export const deleteStudentService = async (id) => deleteAccountProfile('students', id, 'Siswa');

export const createStudentService = async ({ email, password, name, nis, class_id, course_ids = [] }) => {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanName = (name || '').trim();
  const cleanNis = (nis || '').trim();

  if (!cleanNis) throw new Error('NIS siswa wajib diisi');

  // 1. Validasi duplikasi NIS di master.students
  const { data: existingNis, error: nisLookupError } = await supabase
    .schema('master')
    .from('students')
    .select('id')
    .eq('nis', cleanNis)
    .maybeSingle();
  if (nisLookupError) throw nisLookupError;
  if (existingNis) {
    throw new Error(`NIS ${cleanNis} sudah terdaftar di sistem`);
  }

  // 2. Validasi duplikasi Email di master.users
  const { data: existingUser, error: userLookupError } = await supabase
    .schema('master')
    .from('users')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();
  if (userLookupError) throw userLookupError;
  if (existingUser) {
    throw new Error(`Email ${cleanEmail} sudah terdaftar di sistem`);
  }

  // 3. Buat akun di Supabase Auth
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: { name: cleanName, role: 'student' },
  });
  if (authError) throw authError;

  const userId = authData.user.id;

  try {
    // 4. Masukkan ke master.users
    const { error: userError } = await supabase
      .schema('master')
      .from('users')
      .insert([{ id: userId, email: cleanEmail, name: cleanName, role: 'student' }]);

    if (userError) throw userError;

    // 5. Cari akun Orang Tua melalui email virtual; NIS tidak disimpan di master.parents.
    let parentId = null;
    if (cleanNis) {
      const { data: parentAccount, error: parentLookupError } = await supabase
        .schema('master')
        .from('users')
        .select('id')
        .eq('email', `ortu.${cleanNis}@sman3malang.sch.id`.toLowerCase())
        .eq('role', 'parent')
        .maybeSingle();
      if (parentLookupError) throw parentLookupError;
      if (parentAccount) {
        const { data: parentProfile, error: profileLookupError } = await supabase
          .schema('master').from('parents').select('id').eq('user_id', parentAccount.id).maybeSingle();
        if (profileLookupError) throw profileLookupError;
        parentId = parentProfile?.id || null;
      }
    }

    // 6. Masukkan ke master.students
    const { data: studentData, error: studentError } = await supabase
      .schema('master')
      .from('students')
      .insert([{ user_id: userId, name: cleanName, nis: cleanNis, class_id: class_id || null, parent_id: parentId }])
      .select()
      .single();

    if (studentError) throw studentError;
    if (Array.isArray(course_ids) && course_ids.length) {
      await syncStudentCourseAssignmentsService(studentData.id, class_id || null, course_ids);
    }
    return studentData;
  } catch (err) {
    // Rollback pembersihan
    const cleanupErrors = await cleanupCreatedAccount(userId, 'students');
    if (cleanupErrors.length) {
      const cleanupFailure = new Error('Akun Auth berhasil dibuat, tetapi profil Siswa belum berhasil disimpan dan pembersihan akun parsial gagal. Silakan hubungi administrator.');
      cleanupFailure.code = 'ACCOUNT_CLEANUP_FAILED';
      throw cleanupFailure;
    }
    throw err;
  }
};

// --- ORANG TUA ---
export const createParentService = async ({ nis, password, name, phone }) => {
  const cleanNis = (nis || '').trim();
  const cleanName = (name || '').trim();
  const virtualEmail = `ortu.${cleanNis}@sman3malang.sch.id`.toLowerCase();

  // NIS anak berada di master.students dan dikodekan pada email virtual akun wali.
  // Jangan mengandalkan master.parents.nis karena kolom tersebut tidak ada di schema.
  if (cleanNis) {
    const { data: linkedStudent, error: linkedStudentError } = await supabase
      .schema('master')
      .from('students')
      .select('id, parent_id')
      .eq('nis', cleanNis)
      .maybeSingle();
    if (linkedStudentError) throw linkedStudentError;
    if (linkedStudent?.parent_id) {
      throw new Error(`Orang tua/wali untuk NIS ${cleanNis} sudah terdaftar`);
    }
  }

  // 2. Validasi duplikasi virtual email di master.users
  const { data: existingUser, error: existingUserError } = await supabase
    .schema('master')
    .from('users')
    .select('id')
    .eq('email', virtualEmail)
    .maybeSingle();
  if (existingUserError) throw existingUserError;
  if (existingUser) {
    throw new Error(`Akun dengan virtual email ${virtualEmail} sudah terdaftar`);
  }

  // 3. Buat akun di Supabase Auth
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: virtualEmail,
    password,
    email_confirm: true,
    user_metadata: { name: cleanName, role: 'parent', nis: cleanNis },
  });
  if (authError) {
    if (authError.code === 'email_exists' || authError.message?.includes('already')) {
      const conflict = new Error('Email akun orang tua sudah digunakan.');
      conflict.code = 'EMAIL_ALREADY_EXISTS';
      throw conflict;
    }
    throw authError;
  }

  const userId = authData.user.id;

  try {
    // 4. Masukkan ke master.users
    const { error: userError } = await supabase
      .schema('master')
      .from('users')
      .insert([{ id: userId, email: virtualEmail, name: cleanName, role: 'parent' }]);

    if (userError) throw userError;

    // 5. Masukkan ke master.parents
    const { data: parentData, error: parentError } = await supabase
      .schema('master')
      .from('parents')
      .insert([{ user_id: userId, name: cleanName, phone: phone || null }])
      .select()
      .single();

    if (parentError) throw parentError;

    // 6. Hubungkan ke siswa yang memiliki NIS ini jika ada
    if (cleanNis && parentData?.id) {
      const { error: linkError } = await supabase
        .schema('master')
        .from('students')
        .update({ parent_id: parentData.id })
        .eq('nis', cleanNis);
      if (linkError) throw linkError;
    }

    return parentData;
  } catch (err) {
    // Hanya hapus record yang dibuat oleh operasi ini. Query Supabase thenable
    // diproses dengan await dan error hasilnya diperiksa secara eksplisit.
    const cleanupErrors = await cleanupCreatedAccount(userId, 'parents');

    console.error('[createParentService] Gagal membuat profil orang tua:', err);
    if (cleanupErrors.length) {
      console.error('[createParentService] Cleanup akun parsial juga gagal:', cleanupErrors);
      const cleanupFailure = new Error('Akun Auth berhasil dibuat, tetapi profil belum berhasil disimpan dan pembersihan akun parsial gagal. Silakan hubungi administrator.');
      cleanupFailure.code = 'PARENT_PROFILE_CLEANUP_FAILED';
      throw cleanupFailure;
    }
    const friendlyError = new Error('Data Orang Tua gagal disimpan. Periksa NIS dan coba lagi.');
    friendlyError.code = err.code || 'PARENT_PROFILE_SAVE_FAILED';
    throw friendlyError;
  }
};

export const repairParentProfileService = async (userId, { name, phone, address }) => {
  const cleanName = (name || '').trim();
  if (!cleanName) {
    const error = new Error('Nama orang tua/wali wajib diisi.');
    error.status = 400;
    throw error;
  }

  const { data: account, error: accountError } = await supabase.schema('master')
    .from('users').select('id, name, email, role').eq('id', userId).maybeSingle();
  if (accountError) throw accountError;
  if (!account || account.role !== 'parent') {
    const error = new Error('Akun orang tua tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  const { data: existing, error: existingError } = await supabase.schema('master')
    .from('parents').select('id, user_id').eq('user_id', userId).maybeSingle();
  if (existingError) throw existingError;

  const inferredNis = inferParentNis(account.email);
  if (!existing && inferredNis) {
    const { data: linkedStudent, error: nisLookupError } = await supabase.schema('master')
      .from('students').select('id, parent_id').eq('nis', inferredNis).maybeSingle();
    if (nisLookupError) throw nisLookupError;
    if (linkedStudent?.parent_id) {
      const error = new Error('NIS anak sudah terhubung ke profil Orang Tua lain. Periksa relasi akun sebelum melengkapi profil.');
      error.status = 409;
      error.code = 'PARENT_NIS_ALREADY_LINKED';
      throw error;
    }
  }
  const profilePayload = {
    user_id: userId,
    name: cleanName,
    phone: phone?.trim() || null,
    address: address?.trim() || null,
  };
  const query = existing
    ? supabase.schema('master').from('parents').update(profilePayload).eq('user_id', userId)
    : supabase.schema('master').from('parents').insert([profilePayload]);
  const { data: parent, error: profileError } = await query.select().single();
  if (profileError) throw profileError;

  const { error: userUpdateError } = await supabase.schema('master').from('users')
    .update({ name: cleanName }).eq('id', userId);
  if (userUpdateError) throw userUpdateError;
  const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
    user_metadata: { name: cleanName, role: 'parent' },
  });
  if (authUpdateError) throw authUpdateError;

  if (inferredNis) {
    const { error: linkError } = await supabase.schema('master').from('students')
      .update({ parent_id: parent.id }).eq('nis', inferredNis).is('parent_id', null);
    if (linkError) throw linkError;
  }
  return parent;
};

export const updateParentService = async (id, payload) => {
  if (payload.password && payload.password.length < 6) {
    const error = new Error('Kata sandi baru minimal 6 karakter.');
    error.status = 400;
    throw error;
  }
  const { data: currentParent, error: findError } = await supabase
    .schema('master')
    .from('parents')
    .select('id, user_id, name, phone, address')
    .eq('id', id)
    .maybeSingle();

  if (findError) throw findError;
  if (!currentParent) throw new Error('Orang tua tidak ditemukan');

  const updates = Object.fromEntries(
    Object.entries(payload).filter(([key]) => ['name', 'phone', 'address'].includes(key)),
  );

  const { data, error } = await supabase
    .schema('master')
    .from('parents')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;

  // Sinkronkan nama ke master.users dan auth metadata
  if (payload.name && currentParent.user_id) {
    const { error: userSyncError } = await supabase.schema('master').from('users')
      .update({ name: payload.name.trim() }).eq('id', currentParent.user_id);
    if (userSyncError) {
      console.error('Profil Wali tersimpan tetapi nama akun Master gagal disinkronkan:', userSyncError);
      const syncError = new Error('Data profil tersimpan, tetapi nama akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      syncError.code = 'PARENT_PROFILE_SYNC_FAILED';
      throw syncError;
    }
    const { error: authSyncError } = await supabaseAdmin.auth.admin.updateUserById(currentParent.user_id, {
      user_metadata: { name: payload.name.trim(), role: 'parent' },
    });
    if (authSyncError) {
      console.error('Profil Wali tersimpan tetapi metadata Auth gagal disinkronkan:', authSyncError);
      const syncError = new Error('Data profil tersimpan, tetapi metadata akun belum tersinkron. Silakan simpan ulang atau hubungi administrator.');
      syncError.code = 'PARENT_PROFILE_SYNC_FAILED';
      throw syncError;
    }
  }

  // Update password di Supabase Auth jika diberikan
  if (payload.password && currentParent.user_id) {
    const { error: pwdError } = await supabaseAdmin.auth.admin.updateUserById(currentParent.user_id, {
      password: payload.password,
    });
    if (pwdError) throw pwdError;
  }

  return data;
};

export const deleteParentService = async (id) => {
  const { data: profile, error: profileLookupError } = await supabase.schema('master')
    .from('parents').select('*').eq('id', id).maybeSingle();
  if (profileLookupError) throw profileLookupError;
  if (!profile) {
    const error = new Error('Orang tua tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  const { data: account, error: accountLookupError } = await supabase.schema('master')
    .from('users').select('*').eq('id', profile.user_id).maybeSingle();
  if (accountLookupError) throw accountLookupError;
  const { data: linkedStudents, error: studentsLookupError } = await supabase.schema('master')
    .from('students').select('id').eq('parent_id', id);
  if (studentsLookupError) throw studentsLookupError;

  let profileDeleted = false;
  let accountDeleted = false;
  try {
    const { error: detachError } = await supabase.schema('master').from('students')
      .update({ parent_id: null }).eq('parent_id', id);
    if (detachError) throw detachError;

    const { data: deletedProfile, error: deleteProfileError } = await supabase.schema('master')
      .from('parents').delete().eq('id', id).select('id').maybeSingle();
    if (deleteProfileError) throw deleteProfileError;
    if (!deletedProfile) throw new Error('Data Orang Tua tidak ditemukan atau sudah berubah.');
    profileDeleted = true;

    if (profile.user_id) {
      const { data: deletedAccount, error: deleteAccountError } = await supabase.schema('master')
        .from('users').delete().eq('id', profile.user_id).select('id').maybeSingle();
      if (deleteAccountError) throw deleteAccountError;
      accountDeleted = Boolean(deletedAccount);
      const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(profile.user_id);
      if (authDeleteError) throw authDeleteError;
    }
    return profile;
  } catch (error) {
    const rollbackErrors = [];
    if (accountDeleted && account) {
      const { error: restoreAccountError } = await supabase.schema('master').from('users').insert([account]);
      if (restoreAccountError) rollbackErrors.push(restoreAccountError);
    }
    if (profileDeleted) {
      const { error: restoreProfileError } = await supabase.schema('master').from('parents').insert([profile]);
      if (restoreProfileError) rollbackErrors.push(restoreProfileError);
    }
    const studentIds = (linkedStudents || []).map((student) => student.id);
    if (studentIds.length) {
      const { error: restoreLinksError } = await supabase.schema('master').from('students')
        .update({ parent_id: id }).in('id', studentIds);
      if (restoreLinksError) rollbackErrors.push(restoreLinksError);
    }
    console.error('[deleteParentService] Gagal menghapus profil Orang Tua:', error);
    if (rollbackErrors.length) {
      console.error('[deleteParentService] Rollback penghapusan Orang Tua gagal:', rollbackErrors);
      const rollbackFailure = new Error('Penghapusan Orang Tua gagal dan pemulihan data belum lengkap. Hubungi administrator sebelum mencoba lagi.');
      rollbackFailure.code = 'PARENT_DELETE_ROLLBACK_FAILED';
      throw rollbackFailure;
    }
    throw error;
  }
};

const deleteAccountProfile = async (table, id, label) => {
  const { data: profile, error: findError } = await supabase
    .schema('master')
    .from(table)
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (findError) throw findError;
  if (!profile) throw new Error(`${label} tidak ditemukan`);

  // Relational safety sebelum delete:
  if (table === 'parents') {
    // Putuskan relasi parent_id di students agar tidak foreign key violation
    const { error } = await supabase.schema('master').from('students').update({ parent_id: null }).eq('parent_id', id);
    if (error) throw error;
  } else if (table === 'teachers') {
    // Putuskan relasi wali kelas jika guru dihapus
    const { error } = await supabase.schema('master').from('classes').update({ homeroom_teacher_id: null }).eq('homeroom_teacher_id', id);
    if (error) throw error;
  }

  const { error: profileError } = await supabase
    .schema('master')
    .from(table)
    .delete()
    .eq('id', id);

  if (profileError) throw profileError;

  if (profile.user_id) {
    const { error: userDeleteError } = await supabase.schema('master').from('users')
      .delete().eq('id', profile.user_id);
    if (userDeleteError) throw userDeleteError;

    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(profile.user_id);
    if (authDeleteError) throw authDeleteError;
  }

  return profile;
};

export const getAllParentsService = async () => {
  // PostgREST membatasi jumlah baris per respons dan panjang URL untuk filter in(...).
  // Ambil akun bertahap, lalu cari profil dalam kelompok kecil.
  const accounts = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.schema('master').from('users')
      .select('id, name, email, role, created_at')
      .eq('role', 'parent')
      .order('name', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) {
      error.operation = 'select master.users where role=parent';
      throw error;
    }
    accounts.push(...(data || []));
    if ((data || []).length < pageSize) break;
  }
  if (!accounts.length) return [];

  const fetchProfiles = async (userIds) => {
    const { data: profiles, error } = await supabase
      .schema('master').from('parents')
      .select(`
        id,
        user_id,
        name,
        phone,
        address,
        students:students!students_parent_id_fkey (
          id,
          name,
          nis,
          classes:classes!students_class_id_fkey (
            id,
            name,
            level,
            major
          )
        )
      `).in('user_id', userIds);

    if (!error) return profiles || [];
    if (['PGRST200', 'PGRST201'].includes(String(error.code || '').toUpperCase())) {
      console.warn('[master-parents] Profil relasi tidak tersedia; mencoba query profil dasar:', {
        endpoint: 'GET /api/v1/master/users/parents',
        operation: 'select master.parents with related users and students',
        category: 'FOREIGN_KEY_OR_RELATION_MISMATCH',
        code: error.code || null,
        message: error.message || 'No database message',
      });
      const fallback = await supabase.schema('master').from('parents')
        .select('id, user_id, name, phone, address').in('user_id', userIds);
      if (fallback.error) {
        fallback.error.operation = 'select master.parents fallback profile fields';
        throw fallback.error;
      }
      return fallback.data || [];
    }
    error.operation = 'select master.parents with related users and students';
    throw error;
  };
  const userIds = accounts.map((account) => account.id);
  const chunks = [];
  for (let offset = 0; offset < userIds.length; offset += 100) chunks.push(userIds.slice(offset, offset + 100));
  const parentProfiles = [];
  for (let offset = 0; offset < chunks.length; offset += 4) {
    const batch = await Promise.all(chunks.slice(offset, offset + 4).map(fetchProfiles));
    parentProfiles.push(...batch.flat());
  }
  const profileByUserId = new Map((parentProfiles || []).map((profile) => [profile.user_id, profile]));
  return accounts.map((account) => {
    const profile = profileByUserId.get(account.id);
    const linkedStudents = Array.isArray(profile?.students) ? profile.students : [];
    return {
      ...(profile || {}),
      id: profile?.id || account.id,
      user_id: account.id,
      name: profile?.name || account.name || '',
      nis: linkedStudents[0]?.nis || inferParentNis(account.email),
      phone: profile?.phone || null,
      address: profile?.address || null,
      users: { id: account.id, name: account.name, email: account.email, role: account.role },
      students: profile?.students || [],
      profile_complete: Boolean(profile),
      profile_status: profile ? 'complete' : 'incomplete',
    };
  });
};

// COURSES
const findCourseAssignmentCollision = async ({ classId, subjectId, academicYearId, semester, excludeId, requestedTeacherId }) => {
  const buildQuery = () => {
    let query = supabase
      .schema('master')
      .from('courses')
      .select('id, teacher_id, class_id, subject_id, academic_year_id, academic_year, semester, teachers!courses_teacher_id_fkey(id, name, nip), classes!courses_class_id_fkey(name), subjects!courses_subject_id_fkey(name)')
      .eq('class_id', classId)
      .eq('subject_id', subjectId)
      .eq('academic_year_id', academicYearId)
      .eq('semester', semester)
      .limit(1);
    if (excludeId) query = query.neq('id', excludeId);
    return query;
  };
  const { data: otherTeacher, error: conflictError } = await buildQuery()
    .neq('teacher_id', requestedTeacherId).maybeSingle();
  if (conflictError) throw conflictError;
  if (otherTeacher) return otherTeacher;
  const { data, error } = await buildQuery().maybeSingle();
  if (error) throw error;
  return data;
};

const throwCourseAssignmentCollision = (collision, requestedTeacherId) => {
  if (!collision) return;
  const teacher = collision.teachers || {};
  const subject = collision.subjects || {};
  const cls = collision.classes || {};
  const sameTeacher = collision.teacher_id === requestedTeacherId;
  const error = new Error(sameTeacher
    ? `Assignment ${subject.name || 'mata pelajaran'} — ${cls.name || 'kelas'} sudah tercatat untuk guru ini pada periode tersebut.`
    : `${subject.name || 'Mata pelajaran'} untuk kelas ${cls.name || 'tersebut'} sudah diampu oleh ${teacher.name || 'Guru lain'}.`);
  error.status = 409;
  if (sameTeacher) {
    error.code = 'TEACHER_ASSIGNMENT_DUPLICATE';
    throw error;
  }
  error.code = 'TEACHER_ASSIGNMENT_CONFLICT';
  error.conflict = {
    teacherId: collision.teacher_id,
    teacherName: teacher.name || 'Guru lain',
    teacherNip: teacher.nip || null,
    classId: collision.class_id,
    subjectId: collision.subject_id,
    subjectName: subject.name || 'Mata Pelajaran',
    className: cls.name || 'Kelas',
    academicYear: collision.academic_year || undefined,
    semester: collision.semester || undefined,
  };
  throw error;
};

const formatCourseRow = (item, studentCountMap = null, sectionCountMap = null) => {
  const rawClass = item.classes || {};
  const rawSubject = item.subjects || {};
  const rawTeacher = item.teachers || {};

  let studentCount = 0;
  if (studentCountMap && item.class_id) {
    studentCount = studentCountMap[item.class_id] || 0;
  } else if (rawClass.students && Array.isArray(rawClass.students) && rawClass.students[0]) {
    studentCount = Number(rawClass.students[0].count || 0);
  }

  let sectionCount = 0;
  if (sectionCountMap && item.id) {
    sectionCount = sectionCountMap[item.id] || 0;
  } else if (item.course_sections && Array.isArray(item.course_sections) && item.course_sections[0]) {
    sectionCount = Number(item.course_sections[0].count || 0);
  }

  const classObj = {
    id: rawClass.id || item.class_id,
    name: rawClass.name || '-',
    level: rawClass.level || '-',
    major: rawClass.major || '-',
  };

  const subjectObj = {
    id: rawSubject.id || item.subject_id,
    name: rawSubject.name || '-',
  };

  const teacherObj = rawTeacher && rawTeacher.id ? {
    id: rawTeacher.id,
    name: rawTeacher.name || '-',
    nip: rawTeacher.nip || '-',
  } : null;

  return {
    id: item.id,
    class_id: item.class_id,
    subject_id: item.subject_id,
    teacher_id: item.teacher_id,
    academic_year_id: item.academic_year_id || null,
    academic_year: item.academic_years?.name || item.academic_year || null,
    semester: item.semester || 'Ganjil',
    created_at: item.created_at,
    subject: subjectObj,
    class: classObj,
    teacher: teacherObj,
    // Aliases
    subjects: subjectObj,
    classes: classObj,
    teachers: teacherObj,
    student_count: studentCount,
    section_count: sectionCount,
  };
};

const isMissingAcademicYearCourseRelation = (error) => {
  const code = String(error?.code || '').toUpperCase();
  const message = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`.toLowerCase();
  const referencesAcademicYearRelation = /academic_year_id|academic_years|courses_academic_year_id_fkey/.test(message);
  return referencesAcademicYearRelation && ['42703', 'PGRST200', 'PGRST201', 'PGRST204', 'PGRST205'].includes(code);
};

export const getAllCoursesService = async (filters = {}) => {
  const { search, class_id, semester, academic_year, teacher_id } = filters;

  let academicYearIdFilter = null;
  if (academic_year && academic_year.trim()) {
    const { data: academicYear, error: yearLookupError } = await supabase
      .schema('master')
      .from('academic_years')
      .select('id')
      .eq('name', academic_year.trim())
      .maybeSingle();
    if (yearLookupError) throw yearLookupError;
    if (!academicYear) return [];
    academicYearIdFilter = academicYear.id;
  }

  const courseSelect = `
    id,
    class_id,
    subject_id,
    teacher_id,
    academic_year_id,
    academic_year,
    semester,
    created_at,
    classes:classes!courses_class_id_fkey(id, name, level, major, students(count)),
    subjects:subjects!courses_subject_id_fkey(id, name),
    teachers:teachers!courses_teacher_id_fkey(id, name, nip),
    academic_years:academic_years!courses_academic_year_id_fkey(id, name, is_active),
    course_sections:course_sections!course_sections_course_id_fkey(count)
  `;

  let query = supabase
    .schema('master')
    .from('courses')
    .select(courseSelect)
    .order('created_at', { ascending: false });

  if (class_id && class_id !== 'Semua Kelas') {
    query = query.eq('class_id', class_id);
  }
  if (semester && semester !== 'Semua Semester') {
    query = query.eq('semester', semester);
  }
  if (academicYearIdFilter) {
    query = query.eq('academic_year_id', academicYearIdFilter);
  }
  if (teacher_id) {
    query = query.eq('teacher_id', teacher_id);
  }

  let { data, error } = await query;
  let coursesList = [];

  if (error) {
    if (isMissingAcademicYearCourseRelation(error)) throw error;
    // Fallback jika relasi nested atau alias postgrest berbeda
    let fallbackQuery = supabase
      .schema('master')
      .from('courses')
      .select(`
        id,
        class_id,
        subject_id,
        teacher_id,
        academic_year_id,
        academic_year,
        semester,
        created_at,
        classes(id, name, level, major),
        subjects(id, name),
        teachers(id, name, nip)
      `)
      .order('created_at', { ascending: false });

    if (class_id && class_id !== 'Semua Kelas') {
      fallbackQuery = fallbackQuery.eq('class_id', class_id);
    }
    if (semester && semester !== 'Semua Semester') {
      fallbackQuery = fallbackQuery.eq('semester', semester);
    }
    if (academicYearIdFilter) {
      fallbackQuery = fallbackQuery.eq('academic_year_id', academicYearIdFilter);
    }
    if (teacher_id) {
      fallbackQuery = fallbackQuery.eq('teacher_id', teacher_id);
    }

    const { data: fbData, error: fbError } = await fallbackQuery;
    if (fbError) throw fbError;

    // Hitung count student dan section secara paralel
    const [{ data: students }, { data: sections }] = await Promise.all([
      supabase.schema('master').from('students').select('class_id'),
      supabase.schema('master').from('course_sections').select('course_id'),
    ]);

    const studentCountMap = {};
    (students || []).forEach((st) => {
      if (st.class_id) {
        studentCountMap[st.class_id] = (studentCountMap[st.class_id] || 0) + 1;
      }
    });

    const sectionCountMap = {};
    (sections || []).forEach((sec) => {
      if (sec.course_id) {
        sectionCountMap[sec.course_id] = (sectionCountMap[sec.course_id] || 0) + 1;
      }
    });

    coursesList = (fbData || []).map((item) =>
      formatCourseRow(item, studentCountMap, sectionCountMap)
    );
  } else {
    coursesList = (data || []).map((item) => formatCourseRow(item));
  }

  // Filter pencarian (search nama course, mapel, guru, kelas)
  if (search && search.trim() !== '') {
    const kw = search.trim().toLowerCase();
    coursesList = coursesList.filter((c) => {
      const subjectName = (c.subject?.name || '').toLowerCase();
      const className = (c.class?.name || '').toLowerCase();
      const teacherName = (c.teacher?.name || '').toLowerCase();
      const courseTitle = `${subjectName} — ${className}`.toLowerCase();
      return (
        courseTitle.includes(kw) ||
        subjectName.includes(kw) ||
        className.includes(kw) ||
        teacherName.includes(kw)
      );
    });
  }

  return coursesList;
};

export const getTeacherForUserService = async (userId) => {
  const { data, error } = await supabase
    .schema('master')
    .from('teachers')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const notFoundError = new Error('Profil guru tidak ditemukan.');
    notFoundError.status = 403;
    throw notFoundError;
  }

  return data;
};

export const getCourseByIdService = async (id) => {
  const courses = await getAllCoursesService();
  const course = courses.find((c) => c.id === id);
  if (!course) {
    const error = new Error('Course tidak ditemukan');
    error.status = 404;
    throw error;
  }
  return course;
};

export const createCourseService = async ({ class_id, subject_id, teacher_id, academic_year, semester }) => {
  if (!subject_id || !class_id || !teacher_id) {
    const error = new Error('Mata pelajaran, kelas, dan guru pengampu wajib diisi!');
    error.status = 400;
    throw error;
  }

  // 1. Validasi keberadaan subject_id
  const { data: subject, error: subjErr } = await supabase
    .schema('master')
    .from('subjects')
    .select('id, name')
    .eq('id', subject_id)
    .maybeSingle();

  if (subjErr) throw subjErr;
  if (!subject) {
    const error = new Error('Mata pelajaran tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  // 2. Validasi keberadaan class_id
  const { data: cls, error: clsErr } = await supabase
    .schema('master')
    .from('classes')
    .select('id, name')
    .eq('id', class_id)
    .maybeSingle();

  if (clsErr) throw clsErr;
  if (!cls) {
    const error = new Error('Kelas tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  // 3. Validasi keberadaan teacher_id
  const { data: teacher, error: teacherErr } = await supabase
    .schema('master')
    .from('teachers')
    .select('id, name')
    .eq('id', teacher_id)
    .maybeSingle();

  if (teacherErr) throw teacherErr;
  if (!teacher) {
    const error = new Error('Guru pengampu tidak ditemukan.');
    error.status = 404;
    throw error;
  }

  const academicYear = await requireMasterAcademicYear(academic_year);
  const semesterVal = semester?.trim() || 'Ganjil';

  // Satu course adalah kombinasi unik guru + kelas + mapel + periode.
  const collision = await findCourseAssignmentCollision({
    classId: class_id, subjectId: subject_id, academicYearId: academicYear.id, semester: semesterVal, requestedTeacherId: teacher_id,
  });
  throwCourseAssignmentCollision(collision, teacher_id);

  // 5. Simpan course baru
  const { data: newCourse, error: insertErr } = await supabase
    .schema('master')
    .from('courses')
    .insert([
      {
        class_id,
        subject_id,
        teacher_id,
        academic_year: academicYear.name,
        academic_year_id: academicYear.id,
        semester: semesterVal,
      },
    ])
    .select('id')
    .single();

  if (insertErr?.code === '23505') {
    const collision = await findCourseAssignmentCollision({
      classId: class_id, subjectId: subject_id, academicYearId: academicYear.id, semester: semesterVal, requestedTeacherId: teacher_id,
    });
    throwCourseAssignmentCollision(collision, teacher_id);
    const conflict = new Error('Assignment Guru untuk kombinasi ini sudah terdaftar.');
    conflict.status = 409;
    conflict.code = 'TEACHER_ASSIGNMENT_CONFLICT';
    throw conflict;
  }
  if (insertErr) throw insertErr;
  return await getCourseByIdService(newCourse.id);
};

export const updateCourseService = async (id, { class_id, subject_id, teacher_id, academic_year, semester }) => {
  // 1. Cek keberadaan course
  const { data: currentCourse, error: getErr } = await supabase
    .schema('master')
    .from('courses')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (getErr) throw getErr;
  if (!currentCourse) {
    const error = new Error('Course tidak ditemukan');
    error.status = 404;
    throw error;
  }

  const targetClassId = class_id || currentCourse.class_id;
  const targetSubjectId = subject_id || currentCourse.subject_id;
  const targetTeacherId = teacher_id || currentCourse.teacher_id;
  const targetAcademicYear = await requireMasterAcademicYear(academic_year || currentCourse.academic_year, {
    allowInactive: !academic_year || academic_year === currentCourse.academic_year,
  });
  const targetSemester = semester?.trim() || currentCourse.semester || 'Ganjil';

  // 2. Validasi foreign keys jika diperbarui
  if (class_id && class_id !== currentCourse.class_id) {
    const { data: cls } = await supabase
      .schema('master')
      .from('classes')
      .select('id')
      .eq('id', targetClassId)
      .maybeSingle();
    if (!cls) {
      const error = new Error('Kelas tidak ditemukan.');
      error.status = 404;
      throw error;
    }
  }

  if (subject_id && subject_id !== currentCourse.subject_id) {
    const { data: subj } = await supabase
      .schema('master')
      .from('subjects')
      .select('id')
      .eq('id', targetSubjectId)
      .maybeSingle();
    if (!subj) {
      const error = new Error('Mata pelajaran tidak ditemukan.');
      error.status = 404;
      throw error;
    }
  }

  if (teacher_id && teacher_id !== currentCourse.teacher_id) {
    const { data: tchr } = await supabase
      .schema('master')
      .from('teachers')
      .select('id')
      .eq('id', targetTeacherId)
      .maybeSingle();
    if (!tchr) {
      const error = new Error('Guru pengampu tidak ditemukan.');
      error.status = 404;
      throw error;
    }
  }

  // 3. Cek duplikasi untuk kombinasi guru + kelas + mapel + periode.
  const collision = await findCourseAssignmentCollision({
    classId: targetClassId, subjectId: targetSubjectId,
    academicYearId: targetAcademicYear.id, semester: targetSemester, excludeId: id, requestedTeacherId: targetTeacherId,
  });
  throwCourseAssignmentCollision(collision, targetTeacherId);

  // 4. Update data course
  const { error: updateErr } = await supabase
    .schema('master')
    .from('courses')
    .update({
      class_id: targetClassId,
      subject_id: targetSubjectId,
      teacher_id: targetTeacherId,
      academic_year: targetAcademicYear.name,
      academic_year_id: targetAcademicYear.id,
      semester: targetSemester,
    })
    .eq('id', id);

  if (updateErr?.code === '23505') {
    const collision = await findCourseAssignmentCollision({
      classId: targetClassId, subjectId: targetSubjectId,
      academicYearId: targetAcademicYear.id, semester: targetSemester, excludeId: id, requestedTeacherId: targetTeacherId,
    });
    throwCourseAssignmentCollision(collision, targetTeacherId);
    const conflict = new Error('Assignment Guru untuk kombinasi ini sudah terdaftar.');
    conflict.status = 409;
    conflict.code = 'TEACHER_ASSIGNMENT_CONFLICT';
    throw conflict;
  }
  if (updateErr) throw updateErr;
  return await getCourseByIdService(id);
};

export const deleteCourseService = async (id) => {
  // 1. Cek keberadaan course
  const { data: currentCourse, error: getErr } = await supabase
    .schema('master')
    .from('courses')
    .select('id')
    .eq('id', id)
    .maybeSingle();

  if (getErr) throw getErr;
  if (!currentCourse) {
    const error = new Error('Course tidak ditemukan');
    error.status = 404;
    throw error;
  }

  // 2. Cek apakah course masih memiliki sections
  const { count: sectionCount, error: secErr } = await supabase

    .schema('master')
    .from('course_sections')
    .select('*', { count: 'exact', head: true })
    .eq('course_id', id);

  if (secErr) throw secErr;
  if (sectionCount && sectionCount > 0) {
    const error = new Error('Course tidak dapat dihapus karena masih memiliki section, materi, atau tugas di dalamnya.');
    error.status = 400;
    throw error;
  }

  // 3. Eksekusi delete
  const { error: deleteErr } = await supabase
    .schema('master')
    .from('courses')
    .delete()
    .eq('id', id);

  if (deleteErr) {
    if (
      deleteErr.code === '23503' ||
      (deleteErr.message && deleteErr.message.toLowerCase().includes('foreign key'))
    ) {
      const error = new Error('Course tidak dapat dihapus karena masih memiliki section, materi, atau tugas di dalamnya.');
      error.status = 400;
      throw error;
    }
    throw deleteErr;
  }

  return { id };
};

// endpoint dashboard admin

export const getDashboardSummaryService = async () => {
  const results = await Promise.all([
    supabase.schema('master').from('students').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('teachers').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('parents').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('classes').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('subjects').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('schedules').select('*', { count: 'exact', head: true }),
    supabase.schema('master').from('courses').select('*', { count: 'exact', head: true }),
  ]);

  const [students, teachers, parents, classes, subjects, schedules, courses] = results;
  const failedResult = results.find(({ error }) => error);
  if (failedResult?.error) throw failedResult.error;

  return {
    total_students: students.count ?? 0,
    total_teachers: teachers.count ?? 0,
    total_parents: parents.count ?? 0,
    total_classes: classes.count ?? 0,
    total_subjects: subjects.count ?? 0,
    total_schedules: schedules.count ?? 0,
    total_courses: courses.count ?? 0,
  };
};

// --- ADMIN ACCOUNTS ---
const makeAdminError = (message, status, code) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

export const getAllAdminsService = async () => {
  const { data, error } = await supabase.schema('master').from('users')
    .select('id, name, email, role, created_at')
    .eq('role', 'admin')
    .order('name', { ascending: true });
  if (error) throw error;

  return Promise.all((data || []).map(async (admin) => {
    const { data: authResult, error: authError } = await supabaseAdmin.auth.admin.getUserById(admin.id);
    return {
      ...admin,
      auth_linked: !authError && Boolean(authResult?.user),
    };
  }));
};

export const createAdminService = async ({ name, email, password }) => {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const { data: duplicate, error: duplicateError } = await supabase.schema('master').from('users')
    .select('id').ilike('email', cleanEmail).maybeSingle();
  if (duplicateError) throw duplicateError;
  if (duplicate) throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');

  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email: cleanEmail,
    password,
    email_confirm: true,
    user_metadata: { name: cleanName, role: 'admin' },
  });
  if (authError) {
    if (authError.code === 'email_exists' || authError.status === 422) {
      throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');
    }
    throw authError;
  }

  const authUserId = authData.user.id;
  const { data: profile, error: profileError } = await supabase.schema('master').from('users')
    .insert([{ id: authUserId, name: cleanName, email: cleanEmail, role: 'admin' }])
    .select('id, name, email, role, created_at')
    .single();
  if (profileError) {
    const { error: cleanupError } = await supabaseAdmin.auth.admin.deleteUser(authUserId);
    if (cleanupError) {
      console.error('Cleanup akun Admin gagal setelah profil tidak tersimpan:', {
        userId: authUserId,
        code: cleanupError.code || null,
      });
      const cleanupFailure = makeAdminError('Akun Auth berhasil dibuat tetapi profil gagal disimpan dan pembersihan otomatis gagal. Hubungi operator.', 500, 'ADMIN_ACCOUNT_CLEANUP_FAILED');
      cleanupFailure.cause = profileError;
      throw cleanupFailure;
    }
    if (profileError.code === '23505') {
      throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');
    }
    const failure = makeAdminError('Profil Admin gagal disimpan. Silakan periksa data dan coba lagi.', 500, 'ADMIN_PROFILE_SAVE_FAILED');
    failure.cause = profileError;
    throw failure;
  }

  return { ...profile, auth_linked: true };
};

export const updateAdminService = async (id, { name, email, password }) => {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const { data: current, error: currentError } = await supabase.schema('master').from('users')
    .select('id, name, email, role, created_at')
    .eq('id', id).eq('role', 'admin').maybeSingle();
  if (currentError) throw currentError;
  if (!current) throw makeAdminError('Akun Admin tidak ditemukan.', 404, 'ADMIN_NOT_FOUND');

  const { data: duplicate, error: duplicateError } = await supabase.schema('master').from('users')
    .select('id').ilike('email', cleanEmail).neq('id', id).maybeSingle();
  if (duplicateError) throw duplicateError;
  if (duplicate) throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');

  const { data: authAccount, error: authLookupError } = await supabaseAdmin.auth.admin.getUserById(id);
  if (authLookupError || !authAccount?.user) {
    throw makeAdminError('Akun Admin tidak terhubung dengan Supabase Auth.', 409, 'ADMIN_AUTH_ACCOUNT_MISSING');
  }

  const { data: updatedProfile, error: profileError } = await supabase.schema('master').from('users')
    .update({ name: cleanName, email: cleanEmail })
    .eq('id', id).eq('role', 'admin')
    .select('id, name, email, role, created_at').maybeSingle();
  if (profileError) {
    if (profileError.code === '23505') throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');
    throw profileError;
  }
  if (!updatedProfile) throw makeAdminError('Akun Admin tidak ditemukan.', 404, 'ADMIN_NOT_FOUND');

  const authUpdates = { user_metadata: { name: cleanName, role: 'admin' } };
  if (cleanEmail !== current.email) {
    authUpdates.email = cleanEmail;
    authUpdates.email_confirm = true;
  }
  if (password) authUpdates.password = password;

  const { error: authUpdateError } = await supabaseAdmin.auth.admin.updateUserById(id, authUpdates);
  if (authUpdateError) {
    const { error: rollbackError } = await supabase.schema('master').from('users')
      .update({ name: current.name, email: current.email }).eq('id', id).eq('role', 'admin');
    if (rollbackError) {
      console.error('Rollback profil Admin gagal setelah sinkronisasi Auth gagal:', {
        userId: id,
        code: rollbackError.code || null,
      });
      throw makeAdminError('Sinkronisasi akun gagal dan profil perlu diperiksa oleh operator.', 500, 'ADMIN_PROFILE_ROLLBACK_FAILED');
    }
    if (authUpdateError.code === 'email_exists' || authUpdateError.status === 422) {
      throw makeAdminError('Email sudah digunakan oleh akun lain.', 409, 'EMAIL_ALREADY_EXISTS');
    }
    const failure = makeAdminError('Perubahan akun gagal disinkronkan dengan Supabase Auth.', 500, 'ADMIN_AUTH_SYNC_FAILED');
    failure.cause = authUpdateError;
    throw failure;
  }

  return { ...updatedProfile, auth_linked: true };
};

export const deleteAdminService = async (id, actorId) => {
  if (id === actorId) {
    throw makeAdminError('Anda tidak dapat menghapus akun Admin yang sedang digunakan.', 403, 'ADMIN_SELF_DELETE_FORBIDDEN');
  }

  const { data: admin, error: findError } = await supabase.schema('master').from('users')
    .select('id, name, email, role, created_at')
    .eq('id', id).eq('role', 'admin').maybeSingle();
  if (findError) throw findError;
  if (!admin) throw makeAdminError('Akun Admin tidak ditemukan.', 404, 'ADMIN_NOT_FOUND');

  const { count, error: countError } = await supabase.schema('master').from('users')
    .select('id', { count: 'exact', head: true }).eq('role', 'admin');
  if (countError) throw countError;
  if (count <= 1) throw makeAdminError('Akun Admin terakhir tidak dapat dihapus.', 409, 'LAST_ADMIN_PROTECTED');

  const { data: deletedProfile, error: deleteProfileError } = await supabase.schema('master').from('users')
    .delete().eq('id', id).eq('role', 'admin').select('id').maybeSingle();
  if (deleteProfileError) throw deleteProfileError;
  if (!deletedProfile) throw makeAdminError('Akun Admin tidak ditemukan.', 404, 'ADMIN_NOT_FOUND');

  // Recheck after deletion to protect the last account even if two admins
  // submit deletes at nearly the same time. Restore this profile on failure.
  const restoreAdminProfile = async () => {
    const { error: restoreError } = await supabase.schema('master').from('users').insert([admin]);
    if (restoreError) {
      console.error('Rollback penghapusan akun Admin gagal:', { userId: id, code: restoreError.code || null });
      throw makeAdminError('Penghapusan akun gagal dan pemulihan profil Admin juga gagal. Hubungi operator.', 500, 'ADMIN_DELETE_ROLLBACK_FAILED');
    }
  };
  const { count: remainingAdmins, error: remainingCountError } = await supabase.schema('master').from('users')
    .select('id', { count: 'exact', head: true }).eq('role', 'admin');
  if (remainingCountError) {
    await restoreAdminProfile();
    throw remainingCountError;
  }
  if (remainingAdmins === 0) {
    await restoreAdminProfile();
    throw makeAdminError('Akun Admin terakhir tidak dapat dihapus.', 409, 'LAST_ADMIN_PROTECTED');
  }

  const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (authDeleteError) {
    await restoreAdminProfile();
    const failure = makeAdminError('Akun Supabase Auth gagal dihapus; profil Admin telah dipulihkan.', 500, 'ADMIN_AUTH_DELETE_FAILED');
    failure.cause = authDeleteError;
    throw failure;
  }
  return admin;
};

// --- AKTIVITAS PEMBELAJARAN ---
export const getLearningMonitoringService = async ({ dateFrom = '', dateTo = '', teacherId = '', classId = '', subjectId = '', activityType = '', page = 1, pageSize = 50 } = {}) => {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safePageSize = Math.min(100, Math.max(1, Number.parseInt(pageSize, 10) || 50));

  const [teachersRes, classesRes, subjectsRes, schedulesRes, materialsRes, assignmentsRes, submissionsRes, forumsRes, postsRes, sessionsRes, attendancesRes] = await Promise.all([
    supabase.schema('master').from('teachers').select('id, user_id, name'),
    supabase.schema('master').from('classes').select('id, name, level, major'),
    supabase.schema('master').from('subjects').select('id, name'),
    supabase.schema('master').from('schedules').select('id, class_id, subject_id, teacher_id'),
    supabase.schema('b5').from('materials').select('id, teacher_id, title, subject_id, status, created_at, material_classes(class_id)').order('created_at', { ascending: false }).limit(1000),
    supabase.schema('b5').from('assignments').select('id, teacher_id, subject_id, class_id, course_id, title, deadline, created_at, start_at').order('created_at', { ascending: false }).limit(1000),
    supabase.schema('b5').from('submissions').select('assignment_id'),
    supabase.schema('public').from('forums').select('id, creator_id, subject_id, class_id, course_id, title, created_at').order('created_at', { ascending: false }).limit(1000),
    supabase.schema('public').from('forum_posts').select('forum_id'),
    supabase.schema('b8').from('attendance_sessions').select('id, schedule_id, opened_by, date, opened_at, closed_at, status, method, topic').order('date', { ascending: false }).limit(1000),
    supabase.schema('b8').from('attendances').select('id, session_id, student_id, status, recorded_at, recorded_by, source').limit(1000),
  ]);

  const sources = [teachersRes, classesRes, subjectsRes, schedulesRes, materialsRes, assignmentsRes, submissionsRes, forumsRes, postsRes, sessionsRes, attendancesRes];
  const failed = sources.find((result) => result.error);
  if (failed?.error) throw failed.error;

  const teachers = teachersRes.data || [];
  const classes = classesRes.data || [];
  const subjects = subjectsRes.data || [];
  const schedules = schedulesRes.data || [];
  const teacherById = new Map(teachers.map((item) => [String(item.id), item]));
  const classById = new Map(classes.map((item) => [String(item.id), item]));
  const subjectById = new Map(subjects.map((item) => [String(item.id), item]));
  const scheduleById = new Map(schedules.map((item) => [String(item.id), item]));

  const submissionCounts = new Map();
  (submissionsRes.data || []).forEach((row) => {
    const key = String(row.assignment_id);
    submissionCounts.set(key, (submissionCounts.get(key) || 0) + 1);
  });
  const postCounts = new Map();
  (postsRes.data || []).forEach((row) => {
    const key = String(row.forum_id);
    postCounts.set(key, (postCounts.get(key) || 0) + 1);
  });

  const dateMatches = (value) => {
    if (!value) return true;
    const date = String(value).slice(0, 10);
    return (!dateFrom || date >= dateFrom) && (!dateTo || date <= dateTo);
  };
  const typeAllowed = (type) => !activityType || activityType === type;
  const activities = [];

  (materialsRes.data || []).forEach((row) => {
    if (!typeAllowed('material') || !dateMatches(row.created_at)) return;
    if (teacherId && String(row.teacher_id) !== String(teacherId)) return;
    if (subjectId && String(row.subject_id) !== String(subjectId)) return;
    const linkedClassIds = (row.material_classes || []).map((item) => String(item.class_id)).filter(Boolean);
    if (classId && !linkedClassIds.includes(String(classId))) return;
    const teacher = teacherById.get(String(row.teacher_id));
    const classNames = linkedClassIds.map((id) => classById.get(id)?.name).filter(Boolean);
    activities.push({
      id: `material:${row.id}`, type: 'material', typeLabel: 'Unggah materi',
      teacherId: row.teacher_id, teacherName: teacher?.name || 'Guru tidak tersedia',
      title: row.title, detail: row.title,
      subjectName: subjectById.get(String(row.subject_id))?.name || 'Mata pelajaran tidak tersedia',
      className: classNames.join(', ') || 'Kelas tidak tersedia', timestamp: row.created_at,
      status: row.status || 'Tersimpan',
    });
  });

  (assignmentsRes.data || []).forEach((row) => {
    if (!typeAllowed('assignment') || !dateMatches(row.created_at)) return;
    if (teacherId && String(row.teacher_id) !== String(teacherId)) return;
    if (subjectId && String(row.subject_id) !== String(subjectId)) return;
    if (classId && String(row.class_id) !== String(classId)) return;
    const teacher = teacherById.get(String(row.teacher_id));
    activities.push({
      id: `assignment:${row.id}`, type: 'assignment', typeLabel: 'Buat tugas',
      teacherId: row.teacher_id, teacherName: teacher?.name || 'Guru tidak tersedia',
      title: row.title, detail: row.title,
      subjectName: subjectById.get(String(row.subject_id))?.name || 'Mata pelajaran tidak tersedia',
      className: classById.get(String(row.class_id))?.name || 'Kelas tidak tersedia', timestamp: row.created_at,
      deadline: row.deadline, submissionCount: submissionCounts.get(String(row.id)) || 0, status: 'Tersimpan',
    });
  });

  (forumsRes.data || []).forEach((row) => {
    if (!typeAllowed('forum') || !dateMatches(row.created_at)) return;
    if (teacherId && String(row.creator_id) !== String(teacherId)) return;
    if (subjectId && String(row.subject_id) !== String(subjectId)) return;
    if (classId && String(row.class_id) !== String(classId)) return;
    const teacher = teacherById.get(String(row.creator_id));
    activities.push({
      id: `forum:${row.id}`, type: 'forum', typeLabel: 'Buat forum',
      teacherId: row.creator_id, teacherName: teacher?.name || 'Guru tidak tersedia',
      title: row.title, detail: row.title,
      subjectName: subjectById.get(String(row.subject_id))?.name || 'Umum Kelas',
      className: classById.get(String(row.class_id))?.name || 'Kelas tidak tersedia', timestamp: row.created_at,
      postCount: postCounts.get(String(row.id)) || 0, status: 'Aktif',
    });
  });

  const attendanceSessions = (sessionsRes.data || []).filter((row) => {
    if (!dateMatches(row.date)) return false;
    const schedule = scheduleById.get(String(row.schedule_id));
    if (teacherId && String(row.opened_by) !== String(teacherId) && String(schedule?.teacher_id) !== String(teacherId)) return false;
    if (classId && String(schedule?.class_id) !== String(classId)) return false;
    if (subjectId && String(schedule?.subject_id) !== String(subjectId)) return false;
    return true;
  });

  const attendanceRecords = [];
  (attendancesRes.data || []).forEach((row) => {
    const session = attendanceSessions.find((item) => String(item.id) === String(row.session_id));
    if (!session) return;
    const schedule = scheduleById.get(String(session.schedule_id));
    attendanceRecords.push({
      id: row.id, sessionId: row.session_id, date: session.date,
      teacherId: session.opened_by, teacherName: teacherById.get(String(session.opened_by))?.name || 'Guru tidak tersedia',
      className: classById.get(String(schedule?.class_id))?.name || 'Kelas tidak tersedia',
      subjectName: subjectById.get(String(schedule?.subject_id))?.name || 'Mata pelajaran tidak tersedia',
      studentId: row.student_id, status: row.status, source: row.source, recordedAt: row.recorded_at,
    });
  });

  activities.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
  const from = (safePage - 1) * safePageSize;
  const pagedActivities = activities.slice(from, from + safePageSize);

  return {
    summary: {
      totalMaterials: (materialsRes.data || []).length,
      totalAssignments: (assignmentsRes.data || []).length,
      totalForums: (forumsRes.data || []).length,
      totalAttendanceSessions: attendanceSessions.length,
      totalAttendanceRecords: attendanceRecords.length,
    },
    activities: pagedActivities,
    attendance: {
      sessions: attendanceSessions.map((row) => {
        const schedule = scheduleById.get(String(row.schedule_id));
        return {
          id: row.id, date: row.date, openedAt: row.opened_at, closedAt: row.closed_at, status: row.status,
          method: row.method, topic: row.topic, teacherId: row.opened_by,
          teacherName: teacherById.get(String(row.opened_by))?.name || 'Guru tidak tersedia',
          className: classById.get(String(schedule?.class_id))?.name || 'Kelas tidak tersedia',
          subjectName: subjectById.get(String(schedule?.subject_id))?.name || 'Mata pelajaran tidak tersedia',
        };
      }),
      records: attendanceRecords,
    },
    pagination: { page: safePage, pageSize: safePageSize, total: activities.length, totalPages: Math.ceil(activities.length / safePageSize) },
  };
};
