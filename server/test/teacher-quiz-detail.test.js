import test from 'node:test';
import assert from 'node:assert/strict';
import { supabase } from '../src/config/supabase.js';
import { getAttemptRecapDetail } from '../src/modules/b6/pengerjaan/quiz-attempt-service.js';

function mockDetailDatabase(t, teacherId = 'teacher') {
  const data = {
    users: { role: 'teacher' },
    teachers: { id: teacherId },
    courses: [{ class_id: 'class', subject_id: 'subject' }],
    quizzes: { id: 'quiz', title: 'Kuis', teacher_id: 'teacher', class_id: 'class', subject_id: 'subject', passing_grade: 80, results_published_at: null },
    quiz_attempts: { id: 'attempt', quiz_id: 'quiz', student_id: 'student', status: 'SELESAI', total_score: 0, submitted_at: '2026-12-09T08:00:00Z' },
    students: { id: 'student', name: 'Ani', nis: '001' },
    quiz_questions: [
      { question_id: 'q1', question_order: 1, points: 5, questions: { question_text: 'Pilihan?', question_type: 'PILIHAN_GANDA', question_options: [{ id: 'a', option_label: 'A', option_text: 'Benar', is_correct: true }, { id: 'b', option_label: 'B', option_text: 'Salah', is_correct: false }] } },
      { question_id: 'q2', question_order: 2, points: 5, questions: { question_text: 'Esai?', question_type: 'ESAI', reference_answer: 'Acuan', grading_rubric: ['Kejelasan'], question_options: [] } },
    ],
    student_answers: [
      { question_id: 'q1', score: 0, student_answer_options: [{ option_id: 'b' }] },
      { question_id: 'q2', score: 0, text_answer: 'Jawaban esai', student_answer_options: [] },
    ],
  };
  t.mock.method(supabase, 'schema', () => ({
    from(table) {
      const query = {
        select() { return query; },
        eq() { return query; },
        order() { return query; },
        maybeSingle() { return Promise.resolve({ data: data[table], error: null }); },
        then(resolve, reject) { return Promise.resolve({ data: data[table], error: null }).then(resolve, reject); },
      };
      return query;
    },
  }));
}

test('authorized teacher receives the selected student, KKM, answers and scores before publication', async (t) => {
  mockDetailDatabase(t);
  const detail = await getAttemptRecapDetail('attempt', 'user');
  assert.equal(detail.quiz.passing_grade, 80);
  assert.equal(detail.attempt.student.name, 'Ani');
  assert.equal(detail.questions[0].answer.options[0].option_label, 'B');
  assert.equal(detail.questions[0].answer.is_correct, false);
  assert.equal(detail.questions[0].answer.score, 0);
  assert.equal(detail.questions[0].correct_answer.options[0].option_label, 'A');
  assert.equal(detail.questions[1].answer.text_answer, 'Jawaban esai');
  assert.equal(detail.questions[1].answer.score, 0);
  assert.equal(detail.questions[1].reference_answer, 'Acuan');
  assert.deepEqual(detail.questions[1].grading_rubric, ['Kejelasan']);
});

test('another teacher cannot view quiz answers', async (t) => {
  mockDetailDatabase(t, 'other-teacher');
  await assert.rejects(getAttemptRecapDetail('attempt', 'user'), { statusCode: 403 });
});
