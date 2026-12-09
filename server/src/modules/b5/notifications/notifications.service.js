import { supabaseAdmin } from '../../../config/supabase.js';
import { getTeacherQuizNotifications, sortNotifications } from './quiz-notifications.js';

/**
 * Service: mengambil daftar notifikasi untuk guru.
 * GET /api/v1/b5/notifications
 */
export const getNotificationsService = async (teacherId) => {
  if (!teacherId) {
    const error = new Error('Profil Guru tidak ditemukan.');
    error.statusCode = 404;
    throw error;
  }

  const { data: assignments, error: assignmentError } = await supabaseAdmin
    .schema('b5')
    .from('assignments')
    .select('id, title')
    .eq('teacher_id', teacherId);

  if (assignmentError) throw assignmentError;
  const assignmentById = new Map((assignments || []).map((assignment) => [assignment.id, assignment]));
  const { data: recentSubmissions, error: submissionError } = assignmentById.size ? await supabaseAdmin
    .schema('b5')
    .from('submissions')
    .select('id, assignment_id, student_id, submitted_at, status')
    .in('assignment_id', [...assignmentById.keys()])
    .order('submitted_at', { ascending: false })
    .limit(10) : { data: [], error: null };

  if (submissionError) throw submissionError;
  const studentIds = [...new Set((recentSubmissions || []).map((submission) => submission.student_id).filter(Boolean))];
  const { data: students, error: studentError } = studentIds.length
    ? await supabaseAdmin
      .schema('master')
      .from('students')
      .select('id, name')
      .in('id', studentIds)
    : { data: [], error: null };

  if (studentError) throw studentError;
  const studentById = new Map((students || []).map((student) => [student.id, student]));

  const taskNotifications = (recentSubmissions || []).flatMap((submission) => {
    const assignment = assignmentById.get(submission.assignment_id);
    if (!assignment) return [];
    const student = studentById.get(submission.student_id);
    return [{
      id: submission.id,
      text: `${student?.name || 'Siswa'} mengumpulkan tugas ${assignment.title}`,
      time: submission.submitted_at
        ? new Date(submission.submitted_at).toLocaleDateString('id-ID')
        : 'Baru saja',
      event_at: submission.submitted_at,
      assignmentId: assignment.id,
      read: false,
    }];
  });
  let quizNotifications = [];
  try {
    quizNotifications = await getTeacherQuizNotifications(supabaseAdmin, teacherId);
  } catch (error) {
    console.error('[getNotificationsService] Gagal memuat notifikasi kuis:', error);
  }
  return sortNotifications([...taskNotifications, ...quizNotifications]).slice(0, 10);
};
