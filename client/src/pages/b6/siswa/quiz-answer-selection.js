const MULTIPLE_CHOICE_TYPES = new Set(['PILIHANGANDA', 'MULTIPLECHOICE', 'MCQ']);

const allowsMultipleAnswers = (question) => {
  const type = String(question?.questionType || question?.question_type || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return MULTIPLE_CHOICE_TYPES.has(type) && question?.allowMultipleAnswers === true;
};

export function normalizeSelectedOptionIds(question, optionIds) {
  const selectedIds = Array.isArray(optionIds) ? optionIds : [];
  return allowsMultipleAnswers(question) ? selectedIds : selectedIds.slice(0, 1);
}

export function getNextSelectedOptionIds(question, optionIds, selectedOptionId) {
  const selectedIds = normalizeSelectedOptionIds(question, optionIds);
  if (!allowsMultipleAnswers(question)) return [selectedOptionId];

  const isSelected = selectedIds.some((id) => String(id) === String(selectedOptionId));
  return isSelected
    ? selectedIds.filter((id) => String(id) !== String(selectedOptionId))
    : [...selectedIds, selectedOptionId];
}
