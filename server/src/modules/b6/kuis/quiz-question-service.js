import { supabase } from '../../../config/supabase.js';
import { isQuizWithinAvailabilityWindow } from './quiz-availability.js';
import { formatQuizQuestionForDelivery } from './quiz-question-response.js';
import { assertQuizAccess } from '../b6-access.js';

const createHttpError = (status, message) => Object.assign(new Error(message), { status });

const assertStudentCanReadQuizQuestions = async (quizId, userId) => {
  const [{ data: student, error: studentError }, { data: quiz, error: quizError }] = await Promise.all([
    supabase.schema('master').from('students').select('id, class_id').eq('user_id', userId).maybeSingle(),
    supabase.schema('b6').from('quizzes').select('id, status, class_id, subject_id, start_at, end_at').eq('id', quizId).maybeSingle(),
  ]);

  if (studentError) throw studentError;
  if (quizError) throw quizError;
  if (!quiz) throw createHttpError(404, 'Kuis tidak ditemukan.');
  if (!student?.class_id || String(quiz.class_id) !== String(student.class_id) || !quiz.subject_id) {
    throw createHttpError(403, 'Kuis ini tidak tersedia untuk kelas siswa.');
  }
  if (String(quiz.status || '').toUpperCase() !== 'PUBLISHED') {
    throw createHttpError(403, 'Kuis belum dipublikasikan.');
  }

  const { data: course, error: courseError } = await supabase.schema('master')
    .from('courses')
    .select('id')
    .eq('class_id', student.class_id)
    .eq('subject_id', quiz.subject_id)
    .limit(1)
    .maybeSingle();
  if (courseError) throw courseError;
  if (!course) {
    throw createHttpError(403, 'Mata pelajaran kuis tidak terdaftar untuk kelas siswa.');
  }

  if (!isQuizWithinAvailabilityWindow(quiz)) {
    const { data: existingAttempt, error: attemptError } = await supabase.schema('b6')
      .from('quiz_attempts')
      .select('id')
      .eq('quiz_id', quizId)
      .eq('student_id', student.id)
      .limit(1)
      .maybeSingle();
    if (attemptError) throw attemptError;
    if (!existingAttempt) {
      throw createHttpError(403, 'Kuis belum dimulai atau waktu pengerjaannya sudah berakhir.');
    }
  }
};

export const getQuestionsByQuizId = async (quizId, user = null) => {
  if (user?.role === 'student') {
    await assertStudentCanReadQuizQuestions(quizId, user.id);
  } else {
    await assertQuizAccess(user, quizId);
  }

  const { data, error } = await supabase
    .schema('b6')
    .from('quiz_questions')
    .select('id, quiz_id, question_id, points, question_order, questions(id, question_text, question_type, image_url, options:question_options(id, option_label, option_text, is_correct))')
    .eq('quiz_id', quizId)
    .order('question_order', { ascending: true });

  if (error) throw error;
  return Array.isArray(data) ? data.map(formatQuizQuestionForDelivery) : data;
};

export const attachQuestionToQuiz = async ({ quiz_id, question_id, question_order, points }) => {
  const { data: question, error: questionError } = await supabase.schema('b6')
    .from('questions').select('question_type').eq('id', question_id).single();
  if (questionError) throw questionError;
  if (['ESAI', 'ESSAY'].includes(String(question.question_type || '').toUpperCase())
    && (!Number.isFinite(Number(points)) || Number(points) < 0 || Number(points) > 10)) {
    const error = new Error('Poin soal esai harus di antara 0 dan 10.');
    error.status = 400;
    throw error;
  }
  const { data, error } = await supabase
    .schema('b6')
    .from('quiz_questions')
    .insert([{ quiz_id, question_id, question_order, points }])
    .select('*, questions(*, options:question_options(*))')
    .single();

  if (error) throw error;
  return data;
};

export const removeQuestionFromQuiz = async (id) => {
  const { data, error } = await supabase
    .schema('b6')
    .from('quiz_questions')
    .delete()
    .eq('id', id)
    .select()
    .maybeSingle();

  if (error) throw error;
  return data;
};
