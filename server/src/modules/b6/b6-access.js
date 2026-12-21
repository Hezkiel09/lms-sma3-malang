import { supabase } from '../../config/supabase.js';

const denied = () => Object.assign(new Error('Data tidak ditemukan atau akses ditolak.'), { status: 404 });

export async function teacherIdFor(user) {
  if (user?.role !== 'teacher') throw denied();
  const { data, error } = await supabase.schema('master').from('teachers')
    .select('id').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  if (!data) throw denied();
  return data.id;
}

export async function assertBankAccess(user, bankId) {
  const { data: bank, error } = await supabase.schema('b6').from('question_banks')
    .select('id, teacher_id').eq('id', bankId).maybeSingle();
  if (error) throw error;
  if (!bank) throw denied();
  if (user.role === 'admin') return bank;
  const teacherId = await teacherIdFor(user);
  if (String(bank.teacher_id) === String(teacherId)) return bank;
  const { data: mappings, error: mappingError } = await supabase.schema('b6')
    .from('question_bank_courses').select('course_id').eq('question_bank_id', bankId);
  if (mappingError) throw mappingError;
  const courseIds = (mappings || []).map((m) => m.course_id);
  if (!courseIds.length) throw denied();
  const { data: course, error: courseError } = await supabase.schema('master').from('courses')
    .select('id').in('id', courseIds).eq('teacher_id', teacherId).limit(1).maybeSingle();
  if (courseError) throw courseError;
  if (!course) throw denied();
  return bank;
}

export async function assertQuestionAccess(user, questionId, bankId) {
  const { data, error } = await supabase.schema('b6').from('questions')
    .select('id, question_bank_id').eq('id', questionId).maybeSingle();
  if (error) throw error;
  if (!data || (bankId && String(data.question_bank_id) !== String(bankId))) throw denied();
  await assertBankAccess(user, data.question_bank_id);
  return data;
}

export async function assertQuizAccess(user, quizId) {
  if (user.role !== 'teacher' && user.role !== 'admin') throw denied();
  const { data, error } = await supabase.schema('b6').from('quizzes')
    .select('id, teacher_id').eq('id', quizId).maybeSingle();
  if (error) throw error;
  if (!data) throw denied();
  if (user.role === 'teacher' && String(data.teacher_id) !== String(await teacherIdFor(user))) throw denied();
  return data;
}

export const protect = (check) => async (req, res, next) => {
  try { await check(req); next(); }
  catch (error) { res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Gagal memeriksa hak akses.' }); }
};
