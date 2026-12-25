export function visibleUserPages(currentPage, totalPages, maxVisible = 5) {
  const total = Math.max(0, Math.floor(Number(totalPages) || 0));
  const limit = Math.max(1, Math.floor(Number(maxVisible) || 5));
  if (!total) return [];
  const current = Math.min(total, Math.max(1, Math.floor(Number(currentPage) || 1)));
  const count = Math.min(total, limit);
  const start = Math.max(1, Math.min(current - Math.floor(count / 2), total - count + 1));
  return Array.from({ length: count }, (_, index) => start + index);
}
