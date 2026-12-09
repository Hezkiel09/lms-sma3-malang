import { supabaseAdmin } from '../../../config/supabase.js';
import { isValidUUID } from '../../../utils/validation.js';
import { getDashboardQuizHistory, getRecentDashboardSubmissions } from './dashboard-quiz-history.js';

/**
 * Service: ambil profil guru beserta akun user institusinya.
 * GET /api/v1/b5/teacher/profile
 */
export const getTeacherProfileService = async (teacherId = null) => {
  if (!teacherId || !isValidUUID(teacherId)) {
    return {
      id: null,
      user_id: null,
      name: '',
      nip: '',
      phone: '',
      email: '',
      role: 'teacher',
      subject: '',
      school: 'SMAN 3 Malang',
      status: 'Aktif Mengajar',
      avatar_url: null,
    };
  }

  // 1. Cari data guru di master.teachers berdasarkan id ATAU user_id
  const { data: teacher, error } = await supabaseAdmin
    .schema('master')
    .from('teachers')
    .select('id, user_id, nip, name, phone')
    .or(`id.eq.${teacherId},user_id.eq.${teacherId}`)
    .maybeSingle();

  if (error) throw error;

  // 2. Ambil data akun dari master.users berdasarkan teacher.user_id atau incomingId
  const targetUserId = teacher?.user_id || teacherId;
  let userData = null;
  if (targetUserId && isValidUUID(targetUserId)) {
    const { data: user } = await supabaseAdmin
      .schema('master')
      .from('users')
      .select('id, name, email, role, created_at')
      .eq('id', targetUserId)
      .maybeSingle();
    userData = user;
  }

  return {
    id: teacher?.id || null,
    user_id: userData?.id || teacher?.user_id || targetUserId,
    name: teacher?.name || userData?.name || '',
    nip: teacher?.nip || '',
    phone: teacher?.phone || '',
    email: userData?.email || '',
    role: userData?.role || 'teacher',
    subject: 'Guru Mata Pelajaran',
    school: 'SMAN 3 Malang',
    status: 'Aktif Mengajar',
    avatar_url: null,
  };
};

/**
 * Service: perbarui profil guru (misal nomor telepon atau nama).
 * PUT /api/v1/b5/teacher/profile
 */
export const updateTeacherProfileService = async (teacherId = null, { phone, name }) => {
  if (!teacherId || !isValidUUID(teacherId)) {
    const err = new Error('ID guru tidak valid.');
    err.statusCode = 400;
    throw err;
  }

  const { data: existingTeacher, error: findErr } = await supabaseAdmin
    .schema('master')
    .from('teachers')
    .select('id, user_id, name')
    .or(`id.eq.${teacherId},user_id.eq.${teacherId}`)
    .maybeSingle();

  if (findErr) throw findErr;

  const updateData = {};
  if (phone !== undefined) updateData.phone = String(phone).trim();
  if (name !== undefined && String(name).trim()) updateData.name = String(name).trim();

  if (existingTeacher) {
    if (Object.keys(updateData).length > 0) {
      const { error } = await supabaseAdmin
        .schema('master')
        .from('teachers')
        .update(updateData)
        .eq('id', existingTeacher.id);
      if (error) throw error;
    }
    if (updateData.name && existingTeacher.user_id) {
      await supabaseAdmin
        .schema('master')
        .from('users')
        .update({ name: updateData.name })
        .eq('id', existingTeacher.user_id);
    }
  } else {
    const { data: userRow } = await supabaseAdmin
      .schema('master')
      .from('users')
      .select('id, name')
      .eq('id', teacherId)
      .maybeSingle();

    if (userRow) {
      if (updateData.name) {
        await supabaseAdmin
          .schema('master')
          .from('users')
          .update({ name: updateData.name })
          .eq('id', userRow.id);
      }
      await supabaseAdmin
        .schema('master')
        .from('teachers')
        .insert({
          user_id: userRow.id,
          name: updateData.name || userRow.name || '',
          phone: updateData.phone || '',
        });
    }
  }

  return await getTeacherProfileService(teacherId);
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
export const getTeacherCoursesService = async (teacherId) => {
  if (!isValidUUID(teacherId)) {
    const error = new Error('ID Guru tidak valid.');
    error.statusCode = 401;
    throw error;
  }

  const { data: courses, error: coursesError } = await supabaseAdmin
    .schema('master')
    .from('course_details')
    .select('id, name, class_id, class_name, subject_id, subject_name, teacher_id, teacher_name, academic_year, semester, created_at')
    .eq('teacher_id', teacherId)
    .order('created_at', { ascending: true });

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

/**
 * Service: ambil data dashboard guru (ringkasan, riwayat tugas, riwayat pengumpulan)
 * berdasarkan teacher_id aktif.
 * GET /api/v1/b5/teacher/dashboard
 */
export const getTeacherDashboardService = async (teacherId) => {
  if (!isValidUUID(teacherId)) {
    const error = new Error('ID Guru tidak valid.');
    error.statusCode = 401;
    throw error;
  }

  const { data: teacher, error: teacherError } = await supabaseAdmin
    .schema('master')
    .from('teachers')
    .select('id, user_id, name')
    .eq('id', teacherId)
    .maybeSingle();

  if (teacherError) throw teacherError;
  if (!teacher) {
    const error = new Error('Data Guru tidak ditemukan.');
    error.statusCode = 404;
    throw error;
  }

  const effectiveTeacherId = teacher.id;

  // 2. Ambil course yang diampu guru secara ketat berdasarkan effectiveTeacherId
  const courseList = await getTeacherCoursesService(effectiveTeacherId);
  const courseIds = courseList.map((c) => c.id);
  const courseMap = new Map(courseList.map((c) => [c.id, c]));
  const uniqueClassIds = [...new Set(courseList.map((c) => c.class_id).filter(Boolean))];

  // 3. Total siswa pada semua kelas yang diampu guru
  let total_siswa = 0;
  if (uniqueClassIds.length > 0) {
    const { count: studentCount } = await supabaseAdmin
      .schema('master')
      .from('students')
      .select('id', { count: 'exact', head: true })
      .in('class_id', uniqueClassIds);
    total_siswa = studentCount || 0;
  }

  // 4. Tugas milik guru (berdasarkan course_id)
  let assignmentList = [];
  if (courseIds.length > 0) {
    const { data: assignments, error: asgErr } = await supabaseAdmin
      .schema('b5')
      .from('assignments')
      .select('id, title, course_id, class_id, subject_id, deadline, created_at')
      .in('course_id', courseIds)
      .order('created_at', { ascending: false });

    if (asgErr) throw asgErr;
    assignmentList = assignments || [];
  }

  const now = new Date();
  const jumlah_tugas_aktif = assignmentList.filter(
    (a) => !a.deadline || new Date(a.deadline) > now
  ).length;
  const persen_tugas_aktif =
    assignmentList.length > 0
      ? Math.round((jumlah_tugas_aktif / assignmentList.length) * 100)
      : 0;

  const assignmentIds = assignmentList.map((a) => a.id);
  const assignmentMap = new Map(assignmentList.map((a) => [a.id, a]));

  // 5. Pengumpulan tugas siswa pada tugas-tugas guru
  let submissionList = [];
  if (assignmentIds.length > 0) {
    const { data: submissions, error: subErr } = await supabaseAdmin
      .schema('b5')
      .from('submissions')
      .select('id, assignment_id, student_id, status, is_late, score, submitted_at')
      .in('assignment_id', assignmentIds)
      .order('submitted_at', { ascending: false });

    if (subErr) throw subErr;
    submissionList = submissions || [];
  }

  const perlu_dinilai = submissionList.filter(
    (s) => s.score === null || s.score === undefined
  ).length;
  const persen_perlu_dinilai =
    submissionList.length > 0
      ? Math.round((perlu_dinilai / submissionList.length) * 100)
      : 0;

  // 6. Format Riwayat Tugas (LIMIT 5)
  const riwayat_tugas = assignmentList.slice(0, 5).map((a) => {
    const course = courseMap.get(a.course_id);
    const deadlineFormatted = a.deadline
      ? new Date(a.deadline).toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '-';

    return {
      id: a.id,
      tugas: a.title,
      kelas: course?.class_name || '-',
      mapel: course?.subject_name || '-',
      deadline: deadlineFormatted,
      status: !a.deadline || new Date(a.deadline) > now ? 'Aktif' : 'Selesai',
    };
  });

  // 7. Gabungkan lima pengumpulan terbaru dari tugas dan kuis milik guru.
  let riwayatKuis = [];
  let quizAttempts = [];
  let jumlahKuisDipublikasi = null;
  let totalKuis = 0;
  let quizHistoryError = false;
  try {
    ({ riwayatKuis, quizAttempts, jumlahKuisDipublikasi, totalKuis } = await getDashboardQuizHistory(supabaseAdmin, effectiveTeacherId, courseList, now));
  } catch (error) {
    console.error('[getTeacherDashboardService] Gagal memuat riwayat kuis:', error);
    quizHistoryError = true;
  }
  const topSubmissions = getRecentDashboardSubmissions(submissionList, quizAttempts);
  const studentIds = [...new Set(topSubmissions.map((s) => s.student_id).filter(Boolean))];

  let studentMap = new Map();
  if (studentIds.length > 0) {
    const { data: students } = await supabaseAdmin
      .schema('master')
      .from('students')
      .select('id, name, class_id')
      .in('id', studentIds);
    studentMap = new Map((students || []).map((st) => [st.id, st]));
  }

  const riwayat_pengumpulan = topSubmissions.map((sub) => {
    const asg = assignmentMap.get(sub.assignment_id);
    const course = asg ? courseMap.get(asg.course_id) : null;
    const student = studentMap.get(sub.student_id);
    const studentName = student?.name || 'Siswa';
    const parts = studentName.trim().split(/\s+/);
    const inisial =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : studentName.slice(0, 2).toUpperCase();

    const submittedFormatted = sub.submitted_at
      ? new Date(sub.submitted_at).toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Asia/Jakarta',
        }).replace(':', '.') + ' WIB'
      : '-';

    const score = sub.jenis === 'KUIS' ? sub.total_score : sub.score;
    const statusLabel =
      score !== null && score !== undefined
        ? 'Sudah Dinilai'
        : sub.is_late || sub.status === 'Terlambat'
          ? 'Terlambat'
          : 'Belum Dinilai';

    return {
      id: sub.id,
      assignment_id: sub.assignment_id,
      jenis: sub.jenis,
      nama: studentName,
      inisial,
      kelas: sub.jenis === 'KUIS' ? sub.class_name : course?.class_name || '-',
      tugas: sub.jenis === 'KUIS' ? sub.assessment_title : asg?.title || 'Tugas',
      submitted: submittedFormatted,
      status: statusLabel,
    };
  });

  return {
    teacher_name: teacher?.name || 'Guru',
    summary: {
      jumlah_mapel: courseList.length,
      jumlah_tugas_aktif,
      persen_tugas_aktif,
      jumlah_kuis_aktif: jumlahKuisDipublikasi,
      persen_kuis_aktif: totalKuis > 0 ? Math.round((jumlahKuisDipublikasi / totalKuis) * 100) : 0,
      perlu_dinilai,
      persen_perlu_dinilai,
      total_siswa,
    },
    riwayat_tugas,
    riwayat_kuis: riwayatKuis,
    riwayat_kuis_error: quizHistoryError,
    riwayat_pengumpulan,
  };
};
