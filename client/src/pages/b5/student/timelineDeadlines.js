export function mergeTimelineDeadlines(assignments, quizzes) {
  return [...assignments, ...quizzes]
    .filter((item) => item.status !== 'SELESAI')
    .sort((a, b) => {
      const first = Date.parse(a.deadline_iso || '');
      const second = Date.parse(b.deadline_iso || '');
      return (Number.isFinite(first) ? first : Infinity) - (Number.isFinite(second) ? second : Infinity);
    });
}
