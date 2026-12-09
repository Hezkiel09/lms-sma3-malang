export class AttemptError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Errors deliberately raised by the B6 database functions map to the API's
// existing status codes. Unexpected database failures remain server errors.
export function throwAttemptRpcError(error) {
  if (!error) return;
  const statusByCode = { P0002: 404, '42501': 403, '22023': 422, '22P02': 400, P0001: 409 };
  const status = statusByCode[error.code];
  if (status) throw new AttemptError(status, error.message);
  throw error;
}

export function rpcRow(data) {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== 'object') throw new Error('Fungsi database tidak mengembalikan data sesi atau jawaban.');
  return row;
}
