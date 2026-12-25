import test from 'node:test';
import assert from 'node:assert/strict';
import { formatApiError } from '../src/lib/apiError.js';

test('menampilkan pesan dan detail error berbentuk teks maupun objek', () => {
  assert.equal(formatApiError({ message: 'Login gagal', error: { message: 'Layanan tidak tersedia' } }, 503), 'Login gagal: Layanan tidak tersedia');
  assert.equal(formatApiError({ message: 'Gagal', details: 'Periksa data' }, 400), 'Gagal: Periksa data');
  assert.equal(formatApiError({ error: { message: 'Autentikasi diperlukan' } }, 401), 'Autentikasi diperlukan');
});

test('menggunakan status HTTP jika tidak ada pesan yang dapat dibaca', () => {
  assert.equal(formatApiError({ error: { code: 'UNKNOWN' } }, 500), 'Permintaan gagal (HTTP 500).');
  assert.equal(formatApiError({ message: 'Gagal', error: { message: 'Gagal' } }, 400), 'Gagal');
});
