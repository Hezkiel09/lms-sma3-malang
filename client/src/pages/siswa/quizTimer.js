export function getClientDeadline(attempt, receivedAt = performance.now()) {
  const serverNow = Date.parse(attempt?.server_now || '');
  const deadline = Date.parse(attempt?.deadline_at || '');
  if (!Number.isFinite(serverNow) || !Number.isFinite(deadline)) {
    throw new Error('Batas waktu dari server tidak tersedia. Coba buka ulang kuis.');
  }
  return receivedAt + Math.max(0, deadline - serverNow);
}

export function getRemainingQuizSeconds(deadline, now = performance.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
