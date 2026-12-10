import test from 'node:test';
import assert from 'node:assert/strict';
import { getBankClassLevel } from '../src/pages/b6/shared/b6-utils.js';

test('uses the course class name when the level is a display placeholder', () => {
  assert.equal(getBankClassLevel({ classes: { name: 'XI MIPA 1', level: '-' } }, { nama: 'Kelas XI MIPA 1' }), 'XI');
});

test('uses the class name in preference to an incompatible numeric level', () => {
  assert.equal(getBankClassLevel({ classes: { name: 'XI MIPA 1', level: '11' } }, {}), 'XI');
});

test('supports X, XI, XII and numeric class names and the selected class fallback', () => {
  for (const [name, level] of [['X-A', 'X'], ['Kelas XI MIPA 2', 'XI'], ['XII IPS 1', 'XII'], ['10 MIPA 1', '10'], ['Kelas 12-A', '12']]) {
    assert.equal(getBankClassLevel({ classes: { name, level: null } }, {}), level);
  }
  assert.equal(getBankClassLevel({ classes: { name: '-', level: '-' } }, { nama: 'Kelas XI MIPA 1' }), 'XI');
  assert.equal(getBankClassLevel({ class: { level: 'XII' } }, {}), 'XII');
});

test('never uses a placeholder or unrelated number as the class level', () => {
  assert.equal(getBankClassLevel({ classes: { name: '-', level: '-' } }, { nama: 'Kelas tidak diketahui' }), null);
  assert.equal(getBankClassLevel({ classes: { name: 'MIPA 11', level: null } }, {}), null);
});
