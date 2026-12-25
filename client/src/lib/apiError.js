// API dan platform hosting dapat mengirim detail error sebagai teks atau objek.
const readableMessage = (value) => {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && typeof value.message === 'string') return value.message.trim();
  return '';
};

export function formatApiError(result, status) {
  const message = readableMessage(result?.message);
  const detail = readableMessage(result?.error) || readableMessage(result?.details);
  if (message && detail && message !== detail) return `${message}: ${detail}`;
  return message || detail || `Permintaan gagal (HTTP ${status}).`;
}
