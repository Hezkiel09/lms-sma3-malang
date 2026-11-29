import { supabaseAdmin } from '../../../config/supabase.js';
import { isValidUUID } from '../../../utils/validation.js';

// ID Guru default jika user belum login via session auth
const DEFAULT_TEACHER_ID = 'd6ccb24b-e097-469d-bd8c-b0dedc66794d'; // Siti Rahmawati, S.Pd. / NIP 198807202012012003

/**
 * Service: ambil profil guru beserta akun user institusinya.
 * GET /api/v1/b5/teacher/profile
 */
export const getTeacherProfileService = async (teacherId = DEFAULT_TEACHER_ID) => {
  // 1. Ambil data guru dari master.teachers
  let query = supabaseAdmin
    .schema('master')
    .from('teachers')
    .select('id, user_id, nip, name, phone');

  if (teacherId && isValidUUID(teacherId)) {
    query = query.eq('id', teacherId);
  } else {
    query = query.eq('id', DEFAULT_TEACHER_ID);
  }

  const { data: teacher, error } = await query.maybeSingle();

  if (error) throw error;

  let userData = null;
  if (teacher?.user_id) {
    const { data: user } = await supabaseAdmin
      .schema('master')
      .from('users')
      .select('id, email, role, created_at')
      .eq('id', teacher.user_id)
      .maybeSingle();
    userData = user;
  }

  const profile = {
    id: teacher?.id || DEFAULT_TEACHER_ID,
    name: teacher?.name || 'Karina, S.Pd.',
    nip: teacher?.nip || '198807202012012003',
    phone: teacher?.phone || '081234567890',
    email: userData?.email || 'karina@sman3malang.sch.id',
    role: userData?.role || 'teacher',
    subject: 'Guru Mata Pelajaran Matematika',
    school: 'SMAN 3 Malang',
    status: 'Aktif Mengajar',
    avatar_url: null,
  };

  return profile;
};

/**
 * Service: perbarui profil guru (misal nomor telepon atau nama).
 * PUT /api/v1/b5/teacher/profile
 */
export const updateTeacherProfileService = async (teacherId = DEFAULT_TEACHER_ID, { phone, name }) => {
  const targetId = teacherId && isValidUUID(teacherId) ? teacherId : DEFAULT_TEACHER_ID;

  const updateData = {};
  if (phone !== undefined) updateData.phone = String(phone).trim();
  if (name !== undefined) updateData.name = String(name).trim();

  if (Object.keys(updateData).length > 0) {
    const { error } = await supabaseAdmin
      .schema('master')
      .from('teachers')
      .update(updateData)
      .eq('id', targetId);

    if (error) throw error;
  }

  return await getTeacherProfileService(targetId);
};

/**
 * Helper: konversi level kelas (X/XI/XII) ke tingkat angka ('10'/'11'/'12')
 */
const resolveTingkatKelas = (level, className = '') => {
  const normalizedLevel = String(level || '').trim().toUpperCase();
  const normalizedName = String(className || '').trim().toUpperCase();

  if (normalizedLevel === 'XII' || normalizedLevel === '12' || normalizedName.startsWith('XII')) {
    return '12';
  }
  if (normalizedLevel === 'XI' || normalizedLevel === '11' || normalizedName.startsWith('XI')) {
    return '11';
  }
  return '10';
};

/**
 * Service: ambil daftar Course dari master.course_details beserta jumlah materi & tugas per course.
 * GET /api/v1/b5/teacher/courses
 */
export const getTeacherCoursesService = async (teacherId = null) => {
  let query = supabaseAdmin
    .schema('master')
    .from('course_details')
    .select('id, name, class_id, class_name, subject_id, subject_name, teacher_id, teacher_name, academic_year, semester, created_at')
    .order('created_at', { ascending: true });

  if (teacherId && isValidUUID(teacherId)) {
    query = query.eq('teacher_id', teacherId);
  }

  const { data: courses, error: coursesError } = await query;
  if (coursesError) throw coursesError;

  const courseList = courses || [];
  if (courseList.length === 0) return [];

  const courseIds = courseList.map((c) => c.id);
  const classIds = [...new Set(courseList.map((c) => c.class_id).filter(Boolean))];

  // Ambil level kelas dari master.classes
  const classLevelMap = new Map();
  if (classIds.length > 0) {
    const { data: classes } = await supabaseAdmin
      .schema('master')
      .from('classes')
      .select('id, level, name')
      .in('id', classIds);
    (classes || []).forEach((cls) => classLevelMap.set(cls.id, cls.level));
  }

  // Ambil semua section milik courses ini untuk menghitung jumlah materi per course
  const { data: sections } = await supabaseAdmin
    .schema('master')
    .from('course_sections')
    .select('id, course_id')
    .in('course_id', courseIds);

  const sectionToCourse = new Map();
  const allSectionIds = [];
  (sections || []).forEach((sec) => {
    sectionToCourse.set(sec.id, sec.course_id);
    allSectionIds.push(sec.id);
  });

  const materialCountByCourse = new Map();
  if (allSectionIds.length > 0) {
    const { data: materials } = await supabaseAdmin
      .schema('b5')
      .from('materials')
      .select('id, section_id')
      .in('section_id', allSectionIds);

    (materials || []).forEach((mat) => {
      const cId = sectionToCourse.get(mat.section_id);
      if (cId) {
        materialCountByCourse.set(cId, (materialCountByCourse.get(cId) || 0) + 1);
      }
    });
  }

  // Hitung jumlah tugas per course dari b5.assignments
  const assignmentCountByCourse = new Map();
  const { data: assignments } = await supabaseAdmin
    .schema('b5')
    .from('assignments')
    .select('id, course_id')
    .in('course_id', courseIds);

  (assignments || []).forEach((asg) => {
    if (asg.course_id) {
      assignmentCountByCourse.set(asg.course_id, (assignmentCountByCourse.get(asg.course_id) || 0) + 1);
    }
  });

  return courseList.map((c) => {
    const level = classLevelMap.get(c.class_id);
    const tingkat = resolveTingkatKelas(level, c.class_name);
    const subjectName = c.subject_name || 'Mata Pelajaran';
    const className = c.class_name || '';

    return {
      id: c.id,
      nama: c.name || `${subjectName} ${className}`.trim(),
      subject_id: c.subject_id,
      subject_name: subjectName,
      class_id: c.class_id,
      class_name: className,
      tingkat,
      desc: `Kelola materi, modul pembelajaran, dan tugas ${subjectName} untuk kelas ${className}.`,
      materi: materialCountByCourse.get(c.id) || 0,
      tugas: assignmentCountByCourse.get(c.id) || 0,
      tahun: c.academic_year || '2026 / 2027',
      semester: c.semester || 'Ganjil',
      teacher_id: c.teacher_id,
      teacher_name: c.teacher_name || 'Guru Pengampu',
    };
  });
};
