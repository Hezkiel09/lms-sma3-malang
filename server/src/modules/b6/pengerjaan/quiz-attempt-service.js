import { supabase } from '../../../config/supabase.js';
import { isQuizWithinAvailabilityWindow } from '../kuis/quiz-availability.js';
import { AttemptError } from './attempt-error.js';
import { attemptTiming, finalizeAttempt, reconcileStudentAttempts } from './attempt-lifecycle.js';

export { AttemptError } from './attempt-error.js';

const normalizeQuestionType = (question) =>
  String(question.question_type || question.type || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const isAutoGradableChoice = (question) =>
  ['PILIHANGANDA', 'MULTIPLECHOICE', 'MCQ', 'BENARSALAH', 'TRUEFALSE'].includes(normalizeQuestionType(question));

const isEssay = (question) => ['ESSAY', 'ESAI'].includes(normalizeQuestionType(question));

const roundScore = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const isAttemptResultPublished = (attempt, quiz) => {
  const publishedAt = Date.parse(quiz?.results_published_at || '');
  const submittedAt = Date.parse(attempt?.submitted_at || '');
  return attempt?.status === 'SELESAI'
    && Number.isFinite(publishedAt)
    && Number.isFinite(submittedAt)
    && submittedAt <= publishedAt;
};

const hideUnpublishedAttemptResults = (attempt, quiz) => (
  isAttemptResultPublished(attempt, quiz)
    ? { ...attempt, results_published: true }
    : {
      ...attempt,
      total_score: null,
      score: null,
      provisional_score: null,
      correct_count: null,
      incorrect_count: null,
      results_published: false,
    }
);

export const getStudentIdForUser = async (userId) => {
  const { data: profile, error } = await supabase.schema('master')
    .from('students').select('id').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  if (!profile) throw new AttemptError(403, 'Profil siswa tidak ditemukan.');
  return profile.id;
};

const attachQuizMetadataToAttempts = async (attempts) => {
  if (!attempts?.length) return [];

  const quizIds = [...new Set(attempts.map((attempt) => attempt.quiz_id).filter(Boolean))];
  if (!quizIds.length) return attempts;

  const { data: quizzes, error: quizError } = await supabase
    .schema('b6')
    .from('quizzes')
    .select('id, title, description, subject_id, class_id, duration_minutes, passing_grade, status, start_at, end_at, results_published_at, quiz_questions(count)')
    .in('id', quizIds);
  if (quizError) throw quizError;

  const subjectIds = [...new Set((quizzes || []).map((quiz) => quiz.subject_id).filter(Boolean))];
  let subjectById = new Map();
  if (subjectIds.length) {
    const { data: subjects, error: subjectError } = await supabase
      .schema('master')
      .from('subjects')
      .select('id, name')
      .in('id', subjectIds);
    if (subjectError) throw subjectError;
    subjectById = new Map((subjects || []).map((subject) => [String(subject.id), subject.name]));
  }

  const quizById = new Map((quizzes || []).map(({ quiz_questions: questionCounts, ...quiz }) => [
    String(quiz.id),
    {
      ...quiz,
      subject_name: subjectById.get(String(quiz.subject_id)) || null,
      question_count: Number(questionCounts?.[0]?.count || 0),
    },
  ]));

  return attempts.map((attempt) => {
    const quiz = quizById.get(String(attempt.quiz_id)) || null;
    let timing = {};
    if (attempt.status === 'SEDANG_MENGERJAKAN' && quiz) {
      try { timing = attemptTiming(attempt, quiz); } catch { /* Sesi yang tidak valid tidak boleh mengganggu daftar lain. */ }
    }
    return {
      ...hideUnpublishedAttemptResults(attempt, quiz),
      quiz,
      ...timing,
    };
  });
};

export const getAllAttempts = async ({ studentId, quizId }) => {
  await reconcileStudentAttempts(studentId, quizId);
  let query = supabase.schema('b6').from('quiz_attempts').select('*')
    .eq('student_id', studentId).order('started_at', { ascending: false });
  if (quizId) query = query.eq('quiz_id', quizId);
  const { data, error } = await query;
  if (error) throw error;
  return attachQuizMetadataToAttempts(data || []);
};

export const getAttemptById = async (id, studentId) => {
  await finalizeAttempt(id, { studentId, onlyIfExpired: true });
  const { data, error } = await supabase.schema('b6').from('quiz_attempts')
    .select('*').eq('id', id).eq('student_id', studentId).maybeSingle();
  if (error) throw error;
  if (!data) throw new AttemptError(404, 'Percobaan kuis tidak ditemukan.');
  const [enriched] = await attachQuizMetadataToAttempts([data]);
  return hideUnpublishedAttemptResults(enriched, enriched.quiz);
};

export const createAttempt = async ({ quizId, studentId }) => {
  const [{ data: quiz, error: quizError }, { data: student, error: studentError }] = await Promise.all([
    supabase.schema('b6').from('quizzes')
      .select('id, status, class_id, subject_id, duration_minutes, start_at, end_at')
      .eq('id', quizId).maybeSingle(),
    supabase.schema('master').from('students')
      .select('class_id').eq('id', studentId).maybeSingle(),
  ]);
  if (quizError) throw quizError;
  if (studentError) throw studentError;
  if (!quiz) throw new AttemptError(404, 'Kuis tidak ditemukan.');
  if (String(quiz.status || '').toUpperCase() !== 'PUBLISHED') {
    throw new AttemptError(403, 'Kuis belum dipublikasikan.');
  }
  if (!isQuizWithinAvailabilityWindow(quiz)) {
    throw new AttemptError(403, 'Kuis belum dimulai atau waktu pengerjaannya sudah berakhir.');
  }
  if (!student?.class_id || String(quiz.class_id) !== String(student.class_id) || !quiz.subject_id) {
    throw new AttemptError(403, 'Kuis ini tidak tersedia untuk kelas siswa.');
  }

  const { data: course, error: courseError } = await supabase.schema('master').from('courses')
    .select('id')
    .eq('class_id', student.class_id)
    .eq('subject_id', quiz.subject_id)
    .limit(1)
    .maybeSingle();
  if (courseError) throw courseError;
  if (!course) throw new AttemptError(403, 'Mata pelajaran kuis tidak terdaftar untuk kelas siswa.');

  await reconcileStudentAttempts(studentId, quizId);
  const { data: existingAttempts, error: existingError } = await supabase.schema('b6').from('quiz_attempts')
    .select('*')
    .eq('quiz_id', quizId)
    .eq('student_id', studentId)
    .order('started_at', { ascending: false });
  if (existingError) throw existingError;

  const activeAttempt = (existingAttempts || []).find((item) => item.status === 'SEDANG_MENGERJAKAN');
  if (activeAttempt) return { ...activeAttempt, ...attemptTiming(activeAttempt, quiz) };

  const finishedAttempt = (existingAttempts || []).find((item) => item.status === 'SELESAI');
  if (finishedAttempt) {
    throw new AttemptError(409, 'Kuis ini sudah diselesaikan sebelumnya.');
  }

  const { data, error } = await supabase.schema('b6').from('quiz_attempts')
    .insert({ quiz_id: quizId, student_id: studentId, status: 'SEDANG_MENGERJAKAN', grading_status: 'BELUM_MULAI' })
    .select().single();
  if (error) throw error;
  return { ...data, ...attemptTiming(data, quiz) };
};

export const submitAttempt = async (id, studentId) => {
  await finalizeAttempt(id, { studentId });
  return getAttemptById(id, studentId);
};

const getRecapActor = async (userId) => {
  const { data: user, error } = await supabase.schema('master').from('users')
    .select('role').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (!user || !['admin', 'teacher'].includes(user.role)) {
    throw new AttemptError(403, 'Hanya guru atau admin yang dapat melihat rekap hasil.');
  }
  if (user.role === 'admin') return { role: 'admin', teacherId: null };

  const { data: teacher, error: teacherError } = await supabase.schema('master').from('teachers')
    .select('id').eq('user_id', userId).maybeSingle();
  if (teacherError) throw teacherError;
  if (!teacher) throw new AttemptError(403, 'Profil guru tidak ditemukan.');
  return { role: 'teacher', teacherId: teacher.id };
};

const getTeacherCoursePairs = async (teacherId) => {
  const { data, error } = await supabase.schema('master').from('courses')
    .select('class_id, subject_id')
    .eq('teacher_id', teacherId);
  if (error) throw error;

  return new Set((data || [])
    .filter((course) => course.class_id && course.subject_id)
    .map((course) => `${String(course.class_id)}:${String(course.subject_id)}`));
};

const canTeacherAccessQuiz = (quiz, coursePairs) => coursePairs.has(
  `${String(quiz.class_id)}:${String(quiz.subject_id)}`,
);

const getRecapQuiz = async (quizId, actor) => {
  const { data: quiz, error } = await supabase.schema('b6').from('quizzes')
    .select('id, title, description, status, teacher_id, class_id, subject_id, duration_minutes, passing_grade, start_at, end_at, results_published_at')
    .eq('id', quizId).maybeSingle();
  if (error) throw error;
  if (!quiz) throw new AttemptError(404, 'Kuis tidak ditemukan.');
  if (actor.role === 'teacher' && String(quiz.teacher_id) !== String(actor.teacherId)) {
    throw new AttemptError(403, 'Guru hanya dapat melihat rekap kuis miliknya.');
  }
  if (actor.role === 'teacher') {
    const coursePairs = await getTeacherCoursePairs(actor.teacherId);
    if (!canTeacherAccessQuiz(quiz, coursePairs)) {
      throw new AttemptError(403, 'Kuis tidak tersedia pada course yang diampu guru ini.');
    }
  }
  return quiz;
};

export const getRecapQuizzes = async (userId) => {
  const actor = await getRecapActor(userId);
  let query = supabase.schema('b6').from('quizzes')
    .select('id, title, status, class_id, subject_id, duration_minutes, passing_grade, start_at, end_at, results_published_at')
    .order('created_at', { ascending: false });
  if (actor.role === 'teacher') query = query.eq('teacher_id', actor.teacherId);
  const { data, error } = await query;
  if (error) throw error;
  if (actor.role !== 'teacher') return data || [];

  const coursePairs = await getTeacherCoursePairs(actor.teacherId);
  return (data || []).filter((quiz) => canTeacherAccessQuiz(quiz, coursePairs));
};

export const getQuizAttemptRecap = async (quizId, userId) => {
  if (!quizId) throw new AttemptError(400, 'quiz_id wajib diisi.');
  const actor = await getRecapActor(userId);
  const quiz = await getRecapQuiz(quizId, actor);
  const { data: attempts, error } = await supabase.schema('b6').from('quiz_attempts')
    .select('id, quiz_id, student_id, status, total_score, correct_count, incorrect_count, started_at, submitted_at, grading_status')
    .eq('quiz_id', quizId).order('started_at', { ascending: false });
  if (error) throw error;

  const attemptIds = (attempts || []).map((attempt) => attempt.id);
  const [{ data: quizQuestions, error: questionError }, { data: answerRows, error: answerError }] = await Promise.all([
    supabase.schema('b6').from('quiz_questions')
      .select('question_id, points, questions(question_type, type, question_options(id, is_correct))')
      .eq('quiz_id', quizId),
    attemptIds.length
      ? supabase.schema('b6').from('student_answers')
        .select('attempt_id, question_id, score, student_answer_options(option_id)')
        .in('attempt_id', attemptIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (questionError) throw questionError;
  if (answerError) throw answerError;

  const answersByAttempt = new Map();
  (answerRows || []).forEach((answer) => {
    const attemptKey = String(answer.attempt_id);
    if (!answersByAttempt.has(attemptKey)) answersByAttempt.set(attemptKey, new Map());
    answersByAttempt.get(attemptKey).set(String(answer.question_id), answer);
  });
  const recapStatsByAttempt = new Map();
  (attempts || []).forEach((attempt) => {
    let correctCount = 0;
    let incorrectCount = 0;
    let earnedPoints = 0;
    let maxPoints = 0;
    let hasManualQuestions = false;
    let pendingEssayCount = 0;
    const answersByQuestion = answersByAttempt.get(String(attempt.id)) || new Map();

    (quizQuestions || []).forEach((quizQuestion) => {
      const question = quizQuestion.questions || {};
      if (!isAutoGradableChoice(question)) {
        hasManualQuestions = true;
        if (isEssay(question) && answersByQuestion.get(String(quizQuestion.question_id))?.score == null) {
          pendingEssayCount += 1;
        }
        return;
      }

      const points = Number(quizQuestion.points);
      const correctOptionIds = (question.question_options || [])
        .filter((option) => option.is_correct)
        .map((option) => String(option.id))
        .sort();
      if (!Number.isFinite(points) || points <= 0 || !correctOptionIds.length) {
        hasManualQuestions = true;
        return;
      }

      maxPoints += points;
      const answer = answersByQuestion.get(String(quizQuestion.question_id));
      const selectedOptionIds = (answer?.student_answer_options || [])
        .map((option) => String(option.option_id))
        .sort();
      const matchedCorrectOptionIds = selectedOptionIds.filter((id) => correctOptionIds.includes(id));
      const isCorrect = matchedCorrectOptionIds.length === correctOptionIds.length
        && selectedOptionIds.length === correctOptionIds.length;
      if (isCorrect) {
        correctCount += 1;
      } else if (selectedOptionIds.length > 0) {
        incorrectCount += 1;
      }
      if (correctOptionIds.length > 0) {
        earnedPoints += roundScore(
          (matchedCorrectOptionIds.length / correctOptionIds.length) * points,
        );
      }
    });

    recapStatsByAttempt.set(String(attempt.id), {
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      objective_score: maxPoints > 0 ? roundScore((earnedPoints / maxPoints) * 100) : null,
      has_manual_questions: hasManualQuestions,
      pending_essay_count: pendingEssayCount,
    });
  });

  const studentIds = [...new Set((attempts || []).map((attempt) => attempt.student_id).filter(Boolean))];
  const profileQueries = [];
  if (studentIds.length) {
    profileQueries.push(
      supabase.schema('master').from('students')
        .select('id, name, nis, class_id').in('id', studentIds),
    );
  }
  if (quiz.class_id) {
    profileQueries.push(
      supabase.schema('master').from('students')
        .select('id, name, nis, class_id').eq('class_id', quiz.class_id),
    );
  }
  const profileResults = await Promise.all(profileQueries);
  const profiles = profileResults.flatMap(({ data, error }) => {
    if (error) throw error;
    return data || [];
  });
  const profileById = new Map(profiles.map((profile) => [String(profile.id), profile]));
  return {
    quiz,
    students: [...profileById.values()],
    attempts: (attempts || []).map((attempt) => ({
      ...attempt,
      student: profileById.get(String(attempt.student_id)) || null,
      ...recapStatsByAttempt.get(String(attempt.id)),
    })),
  };
};

export const getAttemptRecapDetail = async (attemptId, userId) => {
  const { data: user, error: userError } = await supabase.schema('master').from('users')
    .select('role').eq('id', userId).maybeSingle();
  if (userError) throw userError;
  if (!user || !['admin', 'teacher', 'student'].includes(user.role)) {
    throw new AttemptError(403, 'Akun ini tidak diizinkan melihat detail jawaban.');
  }
  const actor = user.role === 'student' ? null : await getRecapActor(userId);
  const { data: attempt, error: attemptError } = await supabase.schema('b6').from('quiz_attempts')
    .select('id, quiz_id, student_id, status, total_score, correct_count, incorrect_count, started_at, submitted_at, grading_status')
    .eq('id', attemptId).maybeSingle();
  if (attemptError) throw attemptError;
  if (!attempt) throw new AttemptError(404, 'Attempt tidak ditemukan.');
  if (user.role === 'student') {
    const ownStudentId = await getStudentIdForUser(userId);
    if (String(attempt.student_id) !== String(ownStudentId)) {
      throw new AttemptError(403, 'Siswa hanya dapat melihat jawaban miliknya.');
    }
    if (attempt.status !== 'SELESAI') {
      throw new AttemptError(409, 'Jawaban hanya tersedia setelah kuis diselesaikan.');
    }
  }
  const quiz = user.role === 'student'
    ? await (async () => {
      const { data, error } = await supabase.schema('b6').from('quizzes')
        .select('id, title, description, status, class_id, subject_id, duration_minutes, passing_grade, start_at, end_at, results_published_at')
        .eq('id', attempt.quiz_id).maybeSingle();
      if (error) throw error;
      if (!data) throw new AttemptError(404, 'Kuis tidak ditemukan.');
      return data;
    })()
    : await getRecapQuiz(attempt.quiz_id, actor);
  const canViewCorrectAnswers = user.role !== 'student'
    || (attempt.status === 'SELESAI' && isAttemptResultPublished(attempt, quiz));

  const [{ data: quizQuestions, error: questionError }, { data: answers, error: answerError }, { data: student, error: studentError }] = await Promise.all([
    supabase.schema('b6').from('quiz_questions')
      .select('id, question_id, points, question_order, questions(id, question_text, question_type, type, image_url, reference_answer, grading_rubric, question_options(id, option_label, option_text, is_correct))')
      .eq('quiz_id', attempt.quiz_id).order('question_order', { ascending: true }),
    supabase.schema('b6').from('student_answers')
      .select('*, student_answer_options(option_id)').eq('attempt_id', attemptId),
    supabase.schema('master').from('students').select('id, name, nis').eq('id', attempt.student_id).maybeSingle(),
  ]);
  if (questionError) throw questionError;
  if (answerError) throw answerError;
  if (studentError) throw studentError;

  const answerByQuestion = new Map((answers || []).map((answer) => [String(answer.question_id), answer]));
  const questions = (quizQuestions || []).map((quizQuestion) => {
    const question = quizQuestion.questions || {};
    const options = question.question_options || [];
    const answer = answerByQuestion.get(String(quizQuestion.question_id));
    const selectedOptionIds = (answer?.student_answer_options || []).map((row) => String(row.option_id));
    const optionById = new Map(options.map((option) => [String(option.id), option]));
    const selectedOptions = selectedOptionIds.map((id) => optionById.get(id)).filter(Boolean)
      .map(({ id, option_label, option_text }) => ({ id, option_label, option_text }));
    const correctOptions = options.filter((option) => option.is_correct)
      .map(({ id, option_label, option_text }) => ({ id, option_label, option_text }));
    const isChoiceQuestion = isAutoGradableChoice(question);
    const correctOptionIds = correctOptions.map((option) => String(option.id)).sort();
    const sortedSelectedOptionIds = selectedOptionIds.slice().sort();
    const isObjectivelyCorrect = sortedSelectedOptionIds.length > 0
      && sortedSelectedOptionIds.length === correctOptionIds.length
      && sortedSelectedOptionIds.every((id, index) => id === correctOptionIds[index]);
    return {
      question_id: quizQuestion.question_id,
      question_order: quizQuestion.question_order,
      question_text: question.question_text,
      question_type: question.question_type || question.type || null,
      image_url: question.image_url || null,
      ...(canViewCorrectAnswers ? {
        reference_answer: question.reference_answer || null,
        grading_rubric: question.grading_rubric || null,
      } : {}),
      points: quizQuestion.points,
      answer: answer ? {
        text_answer: answer.text_answer ?? answer.answer_text ?? null,
        option_ids: selectedOptionIds,
        options: selectedOptions,
        ...(canViewCorrectAnswers ? {
          score: answer.score ?? null,
          is_correct: isChoiceQuestion ? isObjectivelyCorrect : answer.is_correct ?? null,
        } : {}),
      } : null,
      ...(canViewCorrectAnswers ? {
        correct_answer: correctOptions.length
          ? { option_ids: correctOptions.map((option) => option.id), options: correctOptions }
          : null,
      } : {}),
    };
  });

  return {
    quiz,
    attempt: {
      ...hideUnpublishedAttemptResults(attempt, quiz),
      student: student || null,
    },
    results_published: canViewCorrectAnswers,
    questions,
  };
};
