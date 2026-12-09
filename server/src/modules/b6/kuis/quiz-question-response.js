const MULTIPLE_CHOICE_TYPES = new Set(['PILIHANGANDA', 'MULTIPLECHOICE', 'MCQ']);

export function formatQuizQuestionForDelivery(quizQuestion) {
  const question = quizQuestion?.questions;
  if (!question) return quizQuestion;

  const options = Array.isArray(question.options) ? question.options : [];
  const questionType = String(question.question_type || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const allowMultipleAnswers = MULTIPLE_CHOICE_TYPES.has(questionType)
    && options.filter((option) => option.is_correct === true).length > 1;
  const safeOptions = options.map((option) => {
    const safeOption = { ...option };
    delete safeOption.is_correct;
    return safeOption;
  });

  return {
    ...quizQuestion,
    questions: {
      ...question,
      allow_multiple_answers: allowMultipleAnswers,
      options: safeOptions,
    },
  };
}
