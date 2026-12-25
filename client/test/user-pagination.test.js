import test from 'node:test';
import assert from 'node:assert/strict';
import { visibleUserPages } from '../src/components/admin/users/pagination.js';

test('hanya menampilkan paling banyak lima halaman di awal, tengah, dan akhir', () => {
  assert.deepEqual(visibleUserPages(1, 200), [1, 2, 3, 4, 5]);
  assert.deepEqual(visibleUserPages(100, 200), [98, 99, 100, 101, 102]);
  assert.deepEqual(visibleUserPages(200, 200), [196, 197, 198, 199, 200]);
});
test('menangani daftar kosong, halaman sedikit, dan nilai di luar batas', () => {
  assert.deepEqual(visibleUserPages(1, 0), []);
  assert.deepEqual(visibleUserPages(1, 3), [1, 2, 3]);
  assert.deepEqual(visibleUserPages(500, 7), [3, 4, 5, 6, 7]);
});
