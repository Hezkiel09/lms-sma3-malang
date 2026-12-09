import { supabase } from '../../../config/supabase.js';
import { AttemptError, rpcRow, throwAttemptRpcError } from './attempt-error.js';
import { withAttemptLock } from './attempt-lifecycle.js';

export const saveStudentAnswer = async ({
  student_id,
  attempt_id,
  question_id,
  text_answer,
  option_ids,
}) => withAttemptLock(attempt_id, async () => {
  const { data, error } = await supabase.schema('b6').rpc('save_quiz_answer', {
    p_student_id: student_id,
    p_attempt_id: attempt_id,
    p_question_id: question_id,
    // NULL means leave this field unchanged; an empty array clears options.
    p_text_answer: text_answer ?? null,
    p_option_ids: option_ids ?? null,
  });
  throwAttemptRpcError(error);
  const answer = rpcRow(data);
  return { ...answer, ...(option_ids !== undefined ? { option_ids } : {}) };
});

export const getAnswersByAttemptId = async (attemptId, studentId) => {
  const { data: attempt, error: attemptError } = await supabase.schema('b6')
    .from('quiz_attempts').select('student_id').eq('id', attemptId).maybeSingle();
  if (attemptError) throw attemptError;
  if (!attempt) throw new AttemptError(404, 'Attempt tidak ditemukan.');
  if (String(attempt.student_id) !== String(studentId)) throw new AttemptError(403, 'Attempt bukan milik siswa yang sedang login.');
  const { data, error } = await supabase
    .schema('b6')
    .from('student_answers')
    .select('*, student_answer_options(option_id)')
    .eq('attempt_id', attemptId);

  if (error) throw error;
  return data;
};
