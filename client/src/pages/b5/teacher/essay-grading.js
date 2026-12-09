export function prepareEssayGrades(questions, scores) {
  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error('Tidak ada soal esai yang dapat dinilai.');
  }
  return questions.map((question, index) => {
    const raw = scores[String(question.question_id)];
    const value = Number(raw);
    const maxPoints = Number(question.points);
    if (raw == null || String(raw).trim() === '' || !Number.isFinite(value)
      || !Number.isFinite(maxPoints) || maxPoints <= 0 || value < 0 || value > maxPoints) {
      throw new Error(`Isi nilai soal esai ${question.question_order || index + 1} antara 0 sampai ${question.points}.`);
    }
    return { question_id: question.question_id, score: value };
  });
}
