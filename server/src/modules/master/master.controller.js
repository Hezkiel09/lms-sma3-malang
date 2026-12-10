import * as masterService from './master.service.js';
import { classifyActivityLogError, getActivityLogService } from './activity-aggregator.service.js';

export const getStudentCourses = async (req, res) => {
  if (req.user?.role !== 'student') {
    return res.status(403).json({ success: false, message: 'Endpoint ini khusus untuk siswa.', data: null });
  }
  try {
    const courses = await masterService.getStudentCoursesService(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil course kelas siswa',
      data: courses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Gagal mengambil course kelas siswa',
      data: null,
      error: error.message,
    });
  }
};

//dashboard
export const getDashboardSummary = async (req, res) => {
  try {
    const data = await masterService.getDashboardSummaryService();
    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil data ringkasan dashboard admin',
      data,
    });
  } catch (error) {
    return handleControllerError(res, 'Gagal memuat ringkasan dashboard. Silakan coba lagi.', error);
  }
};

export const getActivityLog = async (req, res) => {
  try {
    const data = await getActivityLogService({
      search: String(req.query.search || '').trim(),
      role: String(req.query.role || '').trim(),
      action: String(req.query.action || '').trim(),
      module: String(req.query.module || '').trim(),
      dateFrom: String(req.query.dateFrom || '').trim(),
      dateTo: String(req.query.dateTo || '').trim(),
      sort: String(req.query.sort || 'desc').trim(),
      page: req.query.page,
      pageSize: req.query.pageSize,
    });
    return res.status(200).json({ success: true, message: 'Berhasil mengambil activity log', data });
  } catch (error) {
    const diagnosis = classifyActivityLogError(error);
    console.error('[activity-log] GET gagal:', {
      ...diagnosis,
      endpoint: 'GET /api/v1/master/monitoring/activities',
      operation: error?.operation || 'select Activity Log records',
      code: error?.code || null,
      message: error?.message || 'No database message',
      details: error?.details || null,
      hint: error?.hint || null,
    });
    return res.status(diagnosis.status).json({
      success: false,
      message: 'Gagal mendapatkan Activity Log. Coba lagi nanti.',
      code: diagnosis.category,
      data: null,
    });
  }
};


const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const hasNonEmptyFields = (payload, fields) =>
  fields.every((field) => typeof payload[field] === 'string' && payload[field].trim() !== '');

const hasRequiredValues = (payload, fields) =>
  fields.every((field) => payload[field] !== undefined
    && payload[field] !== null
    && String(payload[field]).trim() !== '');

const hasValidUpdateFields = (payload, fields, nullableFields = []) => {
  const providedFields = fields.filter((field) => Object.hasOwn(payload, field));
  return providedFields.length > 0 && providedFields.every((field) => {
    const value = payload[field];
    if (nullableFields.includes(field) && value === null) return true;
    if (typeof value === 'string') return value.trim() !== '';
    return typeof value === 'number' && Number.isFinite(value);
  });
};

const friendlyMasterError = (error, fallback = 'Operasi gagal. Silakan coba lagi.') => {
  if (error?.status === 404 || error?.message?.includes('tidak ditemukan')) return error.message;
  if (String(error?.code || '').startsWith('ADMIN_')) return error.message;
  if (error?.code === '23505' || error?.code === 'EMAIL_ALREADY_EXISTS') return 'Data dengan email, NIS, atau identitas tersebut sudah digunakan.';
  if (error?.code === '23503') return 'Data tidak dapat diproses karena masih terhubung dengan data lain.';
  if (error?.code === '22P02') return 'Format data yang dikirim tidak valid.';
  if (error?.code === 'PARENT_PROFILE_CLEANUP_FAILED' || error?.code === 'PARENT_PROFILE_SAVE_FAILED') return error.message;
  if (error?.code === 'PARENT_PROFILE_SYNC_FAILED' || error?.code === 'PARENT_DELETE_ROLLBACK_FAILED') return error.message;
  if (error?.code === 'ACCOUNT_PROFILE_SYNC_FAILED') return error.message;
  if (error?.status === 409) return error.message;
  if (error?.status === 400) return error.message;
  return fallback;
};

const handleUserMutationError = (res, error, action, entity) => {
  console.error(`Gagal ${action} ${entity}:`, error);
  const status = error?.status || (error?.message?.includes('tidak ditemukan') ? 404 : error?.code === '23505' ? 409 : 500);
  return res.status(status).json({ success: false, message: friendlyMasterError(error, `Gagal ${action} ${entity}. Silakan coba lagi.`), data: null, code: error?.code || 'MASTER_OPERATION_FAILED' });
};

const handleControllerError = (res, message, error) => {
  console.error(`${message}:`, error);
  return res.status(error?.status || 500).json({ success: false, message: friendlyMasterError(error, message), data: null, code: error?.code || 'MASTER_OPERATION_FAILED' });
};

// --- KELAS ---
export const getAllClasses = async (req, res) => {
  try {
    const classes = await masterService.getAllClassesService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data kelas', data: classes });
  } catch (error) {
    return handleControllerError(res, 'Gagal mengambil data kelas. Silakan coba lagi.', error);
  }
};

export const createClass = async (req, res) => {
  try {
    const { name, level, major, homeroom_teacher_id } = req.body;
    if (!name) {
      return res.status(400).json({ success: false, message: 'Nama kelas wajib diisi!', data: null });
    }
    const newClass = await masterService.createClassService({ name, level, major, homeroom_teacher_id });
    return res.status(201).json({ success: true, message: 'Berhasil membuat kelas baru', data: newClass });
  } catch (error) {
    return handleUserMutationError(res, error, 'membuat', 'kelas');
  }
};

export const deleteClass = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedClass = await masterService.deleteClassService(id);

    return res.status(200).json({
      success: true,
      message: 'Berhasil menghapus kelas',
      data: deletedClass,
    });
  } catch (error) {
    return handleUserMutationError(res, error, 'menghapus', 'kelas');
  }
};

export const updateHomeroom = async (req, res) => {
  try {
    const { id } = req.params;
    const { homeroom_teacher_id } = req.body;
    const updatedClass = await masterService.updateHomeroomTeacherService(id, homeroom_teacher_id);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate wali kelas', data: updatedClass });
  } catch (error) {
    return handleUserMutationError(res, error, 'mengubah', 'wali kelas');
  }
};

export const updateClass = async (req, res) => {
  try {
    const { id } = req.params;
    const updatedClass = await masterService.updateClassService(id, req.body);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate kelas', data: updatedClass });
  } catch (error) {
    return handleUserMutationError(res, error, 'mengubah', 'kelas');
  }
};

// --- MATA PELAJARAN ---
export const getAllSubjects = async (req, res) => {
  try {
    const subjects = await masterService.getAllSubjectsService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data mata pelajaran', data: subjects });
  } catch (error) {
    return handleControllerError(res, 'Gagal mengambil data mata pelajaran. Silakan coba lagi.', error);
  }
};

export const createSubject = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Nama mata pelajaran wajib diisi!', data: null });
    }
    const newSubject = await masterService.createSubjectService({ name: String(name).trim() });
    return res.status(201).json({ success: true, message: 'Berhasil membuat mata pelajaran baru', data: newSubject });
  } catch (error) {
    return handleUserMutationError(res, error, 'membuat', 'mata pelajaran');
  }
};

export const updateSubject = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Nama mata pelajaran tidak boleh kosong', data: null });
    }
    const subject = await masterService.updateSubjectService(req.params.id, { name: String(name).trim() });
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate mata pelajaran', data: subject });
  } catch (error) {
    return handleAcademicError(res, error, 'mengupdate mata pelajaran');
  }
};

export const deleteSubject = async (req, res) => {
  try {
    const subject = await masterService.deleteSubjectService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus mata pelajaran', data: subject });
  } catch (error) {
    return handleAcademicError(res, error, 'menghapus mata pelajaran');
  }
};

const handleAcademicError = (res, error, action) => {
  console.error(`Gagal ${action}:`, error);
  const notFound = error?.message?.includes('tidak ditemukan');
  const status = error.status || (error.code === '23505' ? 409 : notFound ? 404 : 500);
  return res.status(status).json({
    success: false,
    message: status === 500 ? `Gagal ${action}. Silakan coba lagi.` : friendlyMasterError(error, `Gagal ${action}.`),
    data: null,
    code: error.code || 'MASTER_OPERATION_FAILED',
  });
};

// --- TAHUN AJARAN ---
export const getAllAcademicYears = async (req, res) => {
  try {
    const years = await masterService.getAllAcademicYearsService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data tahun ajaran', data: years });
  } catch (error) {
    console.error('Gagal mengambil data tahun ajaran:', error);
    const relationMissing = error?.code === 'PGRST205'
      || error?.code === '42P01'
      || String(error?.message || '').includes("Could not find the table 'master.academic_years'");
    if (relationMissing) {
      return res.status(503).json({
        success: false,
        message: 'Master Tahun Ajaran belum tersedia. Terapkan migration database terlebih dahulu.',
        data: null,
      });
    }
    return res.status(500).json({ success: false, message: 'Gagal mengambil data tahun ajaran.', data: null });
  }
};

export const createAcademicYear = async (req, res) => {
  try {
    const year = await masterService.createAcademicYearService(req.body.name);
    return res.status(201).json({ success: true, message: 'Berhasil menambahkan tahun ajaran', data: year });
  } catch (error) {
    return handleAcademicError(res, error, 'menambahkan tahun ajaran');
  }
};

export const updateAcademicYear = async (req, res) => {
  try {
    if (req.body.is_active !== undefined && typeof req.body.is_active !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Status aktif tahun ajaran tidak valid.', data: null });
    }
    const year = await masterService.updateAcademicYearService(req.params.id, req.body.name, req.body.is_active);
    return res.status(200).json({ success: true, message: 'Berhasil memperbarui tahun ajaran', data: year });
  } catch (error) {
    return handleAcademicError(res, error, 'memperbarui tahun ajaran');
  }
};

export const deleteAcademicYear = async (req, res) => {
  try {
    const year = await masterService.deleteAcademicYearService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus tahun ajaran', data: year });
  } catch (error) {
    return handleAcademicError(res, error, 'menghapus tahun ajaran');
  }
};

// --- JADWAL PELAJARAN ---
export const getAllSchedules = async (req, res) => {
  try {
    const schedules = await masterService.getAllSchedulesService(req.query.class_id);
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data jadwal pelajaran', data: schedules });
  } catch (error) {
    return handleAcademicError(res, error, 'mengambil data jadwal pelajaran');
  }
};

export const createSchedule = async (req, res) => {
  try {
    const requiredFields = ['class_id', 'subject_id', 'teacher_id', 'day', 'start_time', 'end_time'];
    if (!hasRequiredValues(req.body, requiredFields)) {
      return res.status(400).json({ success: false, message: 'Class, subject, teacher, hari, waktu mulai, dan waktu selesai wajib diisi', data: null });
    }
    const schedule = await masterService.createScheduleService(req.body);
    return res.status(201).json({ success: true, message: 'Berhasil membuat jadwal pelajaran', data: schedule });
  } catch (error) {
    return handleAcademicError(res, error, 'membuat jadwal pelajaran');
  }
};

export const updateSchedule = async (req, res) => {
  try {
    const allowedFields = ['class_id', 'subject_id', 'teacher_id', 'day', 'start_time', 'end_time', 'room'];
    if (!hasValidUpdateFields(req.body, allowedFields)) {
      return res.status(400).json({ success: false, message: 'Isi minimal satu field valid untuk diperbarui', data: null });
    }
    const schedule = await masterService.updateScheduleService(req.params.id, req.body);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate jadwal pelajaran', data: schedule });
  } catch (error) {
    return handleAcademicError(res, error, 'mengupdate jadwal pelajaran');
  }
};

export const deleteSchedule = async (req, res) => {
  try {
    const schedule = await masterService.deleteScheduleService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus jadwal pelajaran', data: schedule });
  } catch (error) {
    return handleAcademicError(res, error, 'menghapus jadwal pelajaran');
  }
};

// --- GURU ---
export const getAllTeachers = async (req, res) => {
  try {
    const teachers = await masterService.getAllTeachersService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data guru', data: teachers });
  } catch (error) {
    return handleControllerError(res, 'Gagal mengambil data guru', error);
  }
};

export const createTeacher = async (req, res) => {
  try {
    const { email, password, name, nip, phone } = req.body;
    if (!hasNonEmptyFields(req.body, ['email', 'password', 'name', 'nip'])) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email, password, nama, dan NIP wajib diisi!',
        data: null,
      });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Format email tidak valid', data: null });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter', data: null });
    }

    const newTeacher = await masterService.createTeacherService({ email, password, name, nip, phone });
    
    return res.status(201).json({
      success: true,
      message: 'Berhasil mendaftarkan akun Guru baru',
      data: newTeacher
    });
  } catch (error) {
    console.error('Gagal membuat akun Guru:', error);
    const isConflict = error.code === '23505' || error.message?.includes('sudah terdaftar') || error.message?.includes('already');
    const statusCode = error.status || (isConflict ? 409 : 500);
    return res.status(statusCode).json({ 
      success: false, 
      message: isConflict ? 'Email atau NIP sudah digunakan.' : friendlyMasterError(error, 'Data Guru gagal disimpan. Silakan coba lagi.'),
      data: null,
      code: error.code || 'TEACHER_CREATE_FAILED',
    });
  }
};

export const updateTeacher = async (req, res) => {
  try {
    const allowedFields = ['name', 'nip', 'phone', 'password'];
    if (!hasValidUpdateFields(req.body, allowedFields)) {
      return res.status(400).json({ success: false, message: 'Isi minimal satu field valid untuk diperbarui', data: null });
    }
    const teacher = await masterService.updateTeacherService(req.params.id, req.body);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate data guru', data: teacher });
  } catch (error) {
    return handleUserMutationError(res, error, 'mengupdate', 'data guru');
  }
};

export const deleteTeacher = async (req, res) => {
  try {
    const teacher = await masterService.deleteTeacherService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus guru', data: teacher });
  } catch (error) {
    return handleUserMutationError(res, error, 'menghapus', 'guru');
  }
};

// --- SISWA ---
export const getAllStudents = async (req, res) => {
  try {
    const students = await masterService.getAllStudentsService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data siswa', data: students });
  } catch (error) {
    return handleControllerError(res, 'Gagal mengambil data siswa', error);
  }
};

export const getStudentCourseAssignments = async (req, res) => {
  try {
    const data = await masterService.getStudentCourseAssignmentsService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil mengambil mata pelajaran siswa', data });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({
      success: false,
      message: status === 500 ? 'Gagal mengambil mata pelajaran siswa.' : error.message,
      data: null,
    });
  }
};

export const createStudent = async (req, res) => {
  try {
    const { email, password, name, nis, class_id, course_ids = [] } = req.body;
    if (!Array.isArray(course_ids)) {
      return res.status(400).json({ success: false, message: 'Daftar mata pelajaran siswa tidak valid.', data: null });
    }
    if (!hasNonEmptyFields(req.body, ['email', 'password', 'name', 'nis'])) {
      return res.status(400).json({ success: false, message: 'Email, password, nama, dan NIS wajib diisi!', data: null });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Format email tidak valid', data: null });
    }
    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Kata sandi minimal 6 karakter', data: null });
    }

    const newStudent = await masterService.createStudentService({ email, password, name, nis, class_id, course_ids });
    return res.status(201).json({ success: true, message: 'Berhasil mendaftarkan siswa baru', data: newStudent });
  } catch (error) {
    console.error('Gagal membuat akun Siswa:', error);
    const isConflict = error.code === '23505' || error.message?.includes('sudah terdaftar') || error.message?.includes('already');
    const statusCode = error.status || (isConflict ? 409 : 500);
    return res.status(statusCode).json({
      success: false,
      message: isConflict ? 'Email atau NIS sudah digunakan.' : friendlyMasterError(error, 'Data Siswa gagal disimpan. Silakan coba lagi.'),
      data: null,
      code: error.code || 'STUDENT_CREATE_FAILED',
    });
  }
};

export const updateStudent = async (req, res) => {
  try {
    const allowedFields = ['name', 'nis', 'class_id', 'parent_id', 'password'];
    const hasProfileUpdate = hasValidUpdateFields(req.body, allowedFields, ['class_id', 'parent_id']);
    const hasCourseUpdate = Object.hasOwn(req.body, 'course_ids') && Array.isArray(req.body.course_ids);
    if (Object.hasOwn(req.body, 'course_ids') && !Array.isArray(req.body.course_ids)) {
      return res.status(400).json({ success: false, message: 'Daftar mata pelajaran siswa tidak valid.', data: null });
    }
    if (!hasProfileUpdate && !hasCourseUpdate) {
      return res.status(400).json({ success: false, message: 'Isi minimal satu field valid untuk diperbarui', data: null });
    }
    const student = await masterService.updateStudentService(req.params.id, req.body);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate data siswa', data: student });
  } catch (error) {
    return handleUserMutationError(res, error, 'mengupdate', 'data siswa');
  }
};

export const updateStudentCourseAssignments = async (req, res) => {
  try {
    if (!Array.isArray(req.body.course_ids)) {
      return res.status(400).json({ success: false, message: 'Daftar mata pelajaran siswa tidak valid.', data: null });
    }
    const student = await masterService.setStudentCourseAssignmentsService(req.params.id, req.body.course_ids);
    return res.status(200).json({ success: true, message: 'Assignment mata pelajaran siswa berhasil diperbarui.', data: student });
  } catch (error) {
    const status = error.status || 500;
    return res.status(status).json({ success: false, message: status === 500 ? 'Gagal memperbarui mata pelajaran siswa.' : error.message, data: null });
  }
};

export const deleteStudent = async (req, res) => {
  try {
    const student = await masterService.deleteStudentService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus siswa', data: student });
  } catch (error) {
    return handleUserMutationError(res, error, 'menghapus', 'siswa');
  }
};

// --- ORANG TUA ---
export const createParent = async (req, res) => {
  try {
    const { nis, password, name, phone } = req.body;
    if (!hasNonEmptyFields(req.body, ['nis', 'password', 'name'])) {
      return res.status(400).json({ success: false, message: 'NIS anak, password, dan nama orang tua wajib diisi!', data: null });
    }
    if (!/^\d{5,10}$/.test(nis.trim())) {
      return res.status(400).json({ success: false, message: 'NIS anak harus berupa 5–10 digit angka.', data: null, code: 'INVALID_NIS' });
    }
    if (password.length < 6 || password.length > 50) {
      return res.status(400).json({ success: false, message: 'Kata sandi harus antara 6–50 karakter.', data: null, code: 'INVALID_PASSWORD' });
    }
    if (name.trim().length > 100 || (phone && String(phone).trim().length > 30)) {
      return res.status(400).json({ success: false, message: 'Nama atau nomor telepon melebihi batas karakter.', data: null, code: 'INVALID_PARENT_DATA' });
    }

    const newParent = await masterService.createParentService({ nis, password, name, phone });
    return res.status(201).json({ success: true, message: 'Berhasil mendaftarkan Orang Tua', data: newParent });
  } catch (error) {
    console.error('Gagal mendaftarkan Orang Tua:', error);
    const isConflict = error.code === 'EMAIL_ALREADY_EXISTS' || error.code === '23505' || error.message?.includes('sudah terdaftar');
    const statusCode = error.status || (isConflict ? 409 : 500);
    return res.status(statusCode).json({
      success: false,
      message: isConflict ? 'Email atau NIS sudah digunakan. Periksa data sebelum mencoba lagi.' : friendlyMasterError(error, 'Data Orang Tua gagal disimpan. Silakan coba lagi.'),
      data: null,
      code: error.code || 'PARENT_CREATE_FAILED',
    });
  }
};

export const repairParentProfile = async (req, res) => {
  try {
    const { name, phone, address } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100
      || (phone != null && (typeof phone !== 'string' || phone.trim().length > 30))
      || (address != null && (typeof address !== 'string' || address.trim().length > 500))) {
      return res.status(400).json({ success: false, message: 'Nama, nomor telepon, atau alamat tidak valid.', data: null, code: 'INVALID_PARENT_PROFILE' });
    }
    const parent = await masterService.repairParentProfileService(req.params.userId, { name, phone, address });
    return res.status(200).json({ success: true, message: 'Profil Orang Tua berhasil dilengkapi.', data: parent });
  } catch (error) {
    return handleUserMutationError(res, error, 'melengkapi profil', 'Orang Tua');
  }
};

export const updateParent = async (req, res) => {
  try {
    const allowedFields = ['name', 'phone', 'address', 'password'];
    if (!hasValidUpdateFields(req.body, allowedFields)) {
      return res.status(400).json({ success: false, message: 'Isi minimal satu field valid untuk diperbarui', data: null });
    }
    const parent = await masterService.updateParentService(req.params.id, req.body);
    return res.status(200).json({ success: true, message: 'Berhasil mengupdate data orang tua', data: parent });
  } catch (error) {
    return handleUserMutationError(res, error, 'mengupdate', 'data orang tua');
  }
};

export const deleteParent = async (req, res) => {
  try {
    const parent = await masterService.deleteParentService(req.params.id);
    return res.status(200).json({ success: true, message: 'Berhasil menghapus orang tua', data: parent });
  } catch (error) {
    return handleUserMutationError(res, error, 'menghapus', 'orang tua');
  }
};

export const getAllParents = async (req, res) => {
  try {
    const parents = await masterService.getAllParentsService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil data orang tua', data: parents });
  } catch (error) {
    const code = String(error?.code || '').toUpperCase();
    const message = `${error?.message || ''} ${error?.details || ''}`.toLowerCase();
    let category = 'PARENT_LIST_QUERY_FAILED';
    let status = 500;
    if (['PGRST205', '42P01'].includes(code)) {
      category = 'TABLE_NOT_FOUND_OR_SCHEMA_CACHE';
      status = 503;
    } else if (code === 'PGRST106') {
      category = 'SCHEMA_NOT_EXPOSED_OR_SCHEMA_CACHE';
      status = 503;
    } else if (['PGRST200', 'PGRST201'].includes(code)) {
      category = 'FOREIGN_KEY_OR_RELATION_MISMATCH';
      status = 503;
    } else if (['PGRST204', '42703'].includes(code)) {
      category = 'COLUMN_NOT_FOUND_OR_SCHEMA_CACHE';
      status = 503;
    } else if (code === '42501' || message.includes('permission denied') || message.includes('row-level security')) {
      category = 'PERMISSION_OR_RLS_DENIED';
      status = 403;
    } else if (message.includes('fetch failed') || message.includes('enotfound') || message.includes('econnrefused') || message.includes('etimedout')) {
      category = 'DATABASE_CONNECTION_ERROR';
      status = 503;
    }
    console.error('[master-parents] GET gagal:', {
      endpoint: 'GET /api/v1/master/users/parents',
      operation: error?.operation || 'load parent accounts and profiles',
      category,
      status,
      code: error?.code || null,
      message: error?.message || 'No database message',
      details: error?.details || null,
      hint: error?.hint || null,
    });
    return res.status(status).json({
      success: false,
      message: 'Gagal mengambil data orang tua. Silakan coba lagi.',
      code: category,
      data: null,
    });
  }
};


// --- COURSES ---
const handleCourseError = (res, error, defaultMessage = 'Terjadi kesalahan') => {
  console.error('[master-courses] operasi gagal:', {
    endpoint: error?.operation || null,
    code: error?.code || null,
    message: error?.message || 'Unknown error',
    details: error?.details || null,
    hint: error?.hint || null,
  });

  const originalError = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`.toLowerCase();
  const referencesAcademicYearRelation = /academic_year_id|academic_years|courses_academic_year_id_fkey/.test(originalError);
  if (referencesAcademicYearRelation && ['42703', 'PGRST200', 'PGRST201', 'PGRST204', 'PGRST205'].includes(String(error?.code || '').toUpperCase())) {
    return res.status(503).json({
      success: false,
      message: 'Relasi tahun ajaran pada course belum tersedia. Tinjau dan terapkan migration 20261206_academic_year_course_fk.sql, lalu muat ulang schema Supabase.',
      code: 'ACADEMIC_YEAR_MIGRATION_REQUIRED',
      details: process.env.NODE_ENV === 'production' ? undefined : error.message,
      data: null,
    });
  }

  if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT') {
    return res.status(409).json({
      success: false,
      code: error.code,
      message: error.message,
      conflict: error.conflict,
      data: null,
    });
  }
  if (error.code === 'TEACHER_ASSIGNMENT_DUPLICATE' || error.code === '23505') {
    return res.status(409).json({
      success: false,
      code: error.code === '23505' ? 'TEACHER_ASSIGNMENT_CONFLICT' : error.code,
      message: error.code === '23505' ? 'Assignment kelas dan mata pelajaran pada periode tersebut sudah dimiliki Guru lain.' : error.message,
      conflict: error.conflict || null,
      data: null,
    });
  }
  const status = error.status || (error.message?.includes('tidak ditemukan') ? 404 : 500);
  return res.status(status).json({
    success: false,
    message: status === 500 ? `${defaultMessage}. Silakan coba lagi.` : friendlyMasterError(error, defaultMessage),
    data: null,
    code: error.code || 'COURSE_OPERATION_FAILED',
    details: process.env.NODE_ENV === 'production' ? undefined : error.message,
  });
};

const isValidAcademicYear = (value) => value === undefined || (
  typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 20
);

export const getAllCourses = async (req, res) => {
  try {
    const { search, class_id, semester, academic_year } = req.query;
    const filters = {
      search,
      class_id,
      semester,
      academic_year,
    };
    if (req.user?.role === 'teacher') {
      const teacher = await masterService.getTeacherForUserService(req.user.id);
      filters.teacher_id = teacher.id;
    }
    const courses = await masterService.getAllCoursesService(filters);
    return res.status(200).json({
      success: true,
      message: 'Berhasil mengambil data course',
      data: courses,
    });
  } catch (error) {
    error.operation = 'GET /api/v1/master/courses';
    return handleCourseError(res, error, 'Gagal mengambil data course');
  }
};

export const createCourse = async (req, res) => {
  try {
    const { class_id, subject_id, teacher_id, academic_year, semester } = req.body;

    if (!class_id || !subject_id || !teacher_id) {
      return res.status(400).json({
        success: false,
        message: 'Mata pelajaran, kelas, dan guru pengampu wajib diisi!',
        data: null,
      });
    }

    if (!academic_year || !isValidAcademicYear(academic_year)) {
      return res.status(400).json({
        success: false,
        message: 'Pilih tahun ajaran dari Master Tahun Ajaran.',
        data: null,
      });
    }

    const newCourse = await masterService.createCourseService({
      class_id,
      subject_id,
      teacher_id,
      academic_year,
      semester,
    });

    return res.status(201).json({
      success: true,
      message: 'Berhasil membuat course baru',
      data: newCourse,
    });
  } catch (error) {
    return handleCourseError(res, error, 'Gagal membuat course baru');
  }
};

export const updateCourse = async (req, res) => {
  try {
    const { class_id, subject_id, teacher_id, academic_year, semester } = req.body;

    if (!academic_year || !isValidAcademicYear(academic_year)) {
      return res.status(400).json({
        success: false,
        message: 'Pilih tahun ajaran dari Master Tahun Ajaran.',
        data: null,
      });
    }

    const updatedCourse = await masterService.updateCourseService(req.params.id, {
      class_id,
      subject_id,
      teacher_id,
      academic_year,
      semester,
    });

    return res.status(200).json({
      success: true,
      message: 'Berhasil mengupdate course',
      data: updatedCourse,
    });
  } catch (error) {
    return handleCourseError(res, error, 'Gagal mengupdate course');
  }
};

export const deleteCourse = async (req, res) => {
  try {
    const deleted = await masterService.deleteCourseService(req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Berhasil menghapus course',
      data: deleted,
    });
  } catch (error) {
    return handleCourseError(res, error, 'Gagal menghapus course');
  }
};

// --- ADMIN ACCOUNTS ---
export const getAllAdmins = async (req, res) => {
  try {
    const admins = await masterService.getAllAdminsService();
    return res.status(200).json({ success: true, message: 'Berhasil mengambil akun Admin', data: admins });
  } catch (error) {
    return handleControllerError(res, 'Gagal mengambil akun Admin. Silakan coba lagi.', error);
  }
};

export const createAdmin = async (req, res) => {
  try {
    const { name, email, password, passwordConfirmation } = req.body || {};
    if (!hasNonEmptyFields(req.body || {}, ['name', 'email', 'password'])) {
      return res.status(400).json({ success: false, message: 'Nama, email, dan password wajib diisi.', data: null });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Nama maksimal 100 karakter.', data: null });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Format email tidak valid.', data: null });
    }
    if (password.length < 6 || password.length > 50) {
      return res.status(400).json({ success: false, message: 'Password harus antara 6 - 50 karakter.', data: null });
    }
    if (passwordConfirmation !== undefined && passwordConfirmation !== password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password tidak cocok.', data: null });
    }

    const admin = await masterService.createAdminService({ name, email, password });
    return res.status(201).json({ success: true, message: 'Akun Admin berhasil dibuat.', data: admin });
  } catch (error) {
    // Jangan pernah log request body/password.
    console.error('Gagal membuat akun Admin:', { code: error?.code || null });
    const isConflict = error.code === '23505' || error.code === 'EMAIL_ALREADY_EXISTS' || error.status === 409;
    return res.status(error.status || (isConflict ? 409 : 500)).json({
      success: false,
      message: isConflict ? (error.message || 'Email sudah digunakan oleh akun lain.') : friendlyMasterError(error, 'Akun Admin gagal dibuat. Silakan coba lagi.'),
      data: null,
      code: error.code || 'ADMIN_CREATE_FAILED',
    });
  }
};

export const updateAdmin = async (req, res) => {
  try {
    const { name, email, password, passwordConfirmation } = req.body || {};
    if (!hasNonEmptyFields(req.body || {}, ['name', 'email'])) {
      return res.status(400).json({ success: false, message: 'Nama dan email wajib diisi.', data: null });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Nama maksimal 100 karakter.', data: null });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Format email tidak valid.', data: null });
    }
    if (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < 6 || password.length > 50)) {
      return res.status(400).json({ success: false, message: 'Password baru harus antara 6 - 50 karakter.', data: null });
    }
    if (password && passwordConfirmation !== password) {
      return res.status(400).json({ success: false, message: 'Konfirmasi password tidak cocok.', data: null });
    }

    const admin = await masterService.updateAdminService(req.params.id, { name, email, password: password || undefined });
    return res.status(200).json({ success: true, message: 'Akun Admin berhasil diperbarui.', data: admin });
  } catch (error) {
    return handleUserMutationError(res, error, 'memperbarui', 'akun Admin');
  }
};

export const deleteAdmin = async (req, res) => {
  try {
    const admin = await masterService.deleteAdminService(req.params.id, req.user.id);
    return res.status(200).json({ success: true, message: 'Akun Admin berhasil dihapus.', data: admin });
  } catch (error) {
    return handleUserMutationError(res, error, 'menghapus', 'akun Admin');
  }
};
