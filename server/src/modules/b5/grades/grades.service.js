import { supabaseAdmin } from '../../../config/supabase.js';
import { isValidUUID } from '../../../utils/validation.js';

const formatTanggalIndonesia = (dateStr) => {
  if (!dateStr) return '--';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Service: mengambil rekap nilai kelas (cross-join siswa kelas × asesmen)
 * beserta ringkasan statistik dan opsi filter asesmen.
 * GET /api/v1/b5/courses/:courseId/grades
 */
export const getCourseGradesService = async (courseId, filters = {}) => {
  if (!isValidUUID(courseId)) {
    const err = new Error('ID course tidak valid.');
    err.statusCode = 400;
    throw err;
  }

  // 1. Ambil data course untuk mendapatkan class_id
  const { data: course, error: courseError } = await supabaseAdmin
    .schema('master')
    .from('courses')
    .select('id, class_id')
    .eq('id', courseId)
    .maybeSingle();

  if (courseError) throw courseError;
  if (!course) {
    return {
      summary: {
        rata_rata: null,
        nilai_tertinggi: null,
        nilai_terendah: null,
        belum_dinilai: 0,
      },
      assessment_options: [],
      rows: [],
    };
  }

  // 2. Ambil seluruh siswa di kelas tersebut, urutkan berdasarkan nama
  const { data: students, error: studentsError } = await supabaseAdmin
    .schema('master')
    .from('students')
    .select('id, nis, name')
    .eq('class_id', course.class_id)
    .order('name', { ascending: true });

  if (studentsError) throw studentsError;

  // 3. Ambil seluruh tugas pada course tersebut
  const { data: assignments, error: assignmentsError } = await supabaseAdmin
    .schema('b5')
    .from('assignments')
    .select('id, title, deadline, created_at')
    .eq('course_id', courseId)
    .order('created_at', { ascending: true });

  if (assignmentsError) throw assignmentsError;

  const assignmentList = assignments || [];
  const studentList = students || [];
  const assignmentIds = assignmentList.map((a) => a.id);

  // 4. Ambil seluruh pengumpulan untuk daftar assignment tersebut
  let submissionsList = [];
  if (assignmentIds.length > 0) {
    const { data: submissions, error: submissionsError } = await supabaseAdmin
      .schema('b5')
      .from('submissions')
      .select('id, assignment_id, student_id, submitted_at, is_late, status, score, feedback')
      .in('assignment_id', assignmentIds);

    if (submissionsError) throw submissionsError;
    submissionsList = submissions || [];
  }

  // Map submission berdasarkan `${assignment_id}_${student_id}`
  const submissionMap = new Map();
  for (const sub of submissionsList) {
    submissionMap.set(`${sub.assignment_id}_${sub.student_id}`, sub);
  }

  const now = new Date();
  const allRows = [];

  // 5. Cross-join siswa × asesmen
  for (const student of studentList) {
    for (const assignment of assignmentList) {
      const sub = submissionMap.get(`${assignment.id}_${student.id}`);

      let status = 'BELUM MENGUMPULKAN';
      if (sub) {
        if (sub.score !== null && sub.score !== undefined) {
          status = 'SUDAH DINILAI';
        } else if (sub.is_late === true || sub.status === 'Terlambat') {
          status = 'TERLAMBAT';
        } else {
          status = 'BELUM DINILAI';
        }
      } else if (assignment.deadline && now > new Date(assignment.deadline)) {
        status = 'TERLEWAT';
      }

      allRows.push({
        id: `${student.id}_${assignment.id}`,
        submission_id: sub?.id || null,
        assignment_id: assignment.id,
        student_id: student.id,
        student_name: student.name,
        student_nis: student.nis || '-',
        assessment_title: assignment.title,
        jenis_asesmen: 'TUGAS',
        submitted_at: sub?.submitted_at || null,
        submitted_at_formatted: formatTanggalIndonesia(sub?.submitted_at),
        status,
        score: sub?.score ?? null,
        feedback: sub?.feedback || '',
        file_url: sub?.file_url || '',
        file_name: sub?.file_name || '',
        file_size: sub?.file_size || null,
      });
    }
  }

  // 6. Terapkan filter query parameter
  const { assignmentId = 'all', jenis = 'all', search = '' } = filters;
  const searchLower = String(search || '').trim().toLowerCase();

  const filteredRows = allRows.filter((row) => {
    if (assignmentId && assignmentId !== 'all' && row.assignment_id !== assignmentId) {
      return false;
    }
    if (jenis && jenis !== 'all' && row.jenis_asesmen.toUpperCase() !== String(jenis).toUpperCase()) {
      return false;
    }
    if (searchLower) {
      const matchName = row.student_name.toLowerCase().includes(searchLower);
      const matchNis = row.student_nis.toLowerCase().includes(searchLower);
      if (!matchName && !matchNis) return false;
    }
    return true;
  });

  // 7. Hitung 4 metrik ringkasan dari hasil data yang terfilter
  const scoredRows = filteredRows.filter((r) => r.score !== null && r.score !== undefined);
  const scores = scoredRows.map((r) => Number(r.score));

  const rata_rata =
    scores.length > 0
      ? Number((scores.reduce((acc, val) => acc + val, 0) / scores.length).toFixed(1))
      : null;
  const nilai_tertinggi = scores.length > 0 ? Math.max(...scores) : null;
  const nilai_terendah = scores.length > 0 ? Math.min(...scores) : null;
  const belum_dinilai = filteredRows.filter(
    (r) => r.status === 'BELUM DINILAI' || r.status === 'TERLAMBAT'
  ).length;

  const assessment_options = assignmentList.map((a) => ({
    id: a.id,
    title: a.title,
    jenis: 'TUGAS',
  }));

  return {
    summary: {
      rata_rata,
      nilai_tertinggi,
      nilai_terendah,
      belum_dinilai,
    },
    assessment_options,
    rows: filteredRows,
  };
};
