import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  LEGACY_QUESTION_IMPORT_HEADERS,
  PREVIOUS_QUESTION_IMPORT_HEADERS,
  QUESTION_IMPORT_HEADERS,
  parseQuestionWorkbook,
  QuestionImportValidationError,
} from '../src/modules/b6/bank-soal/question-import-service.js';

const makeWorkbook = (headers, rows) => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([headers, ...rows]), 'Template Soal');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
};

test('imports a legacy PG template without requiring a type column', () => {
  const questions = parseQuestionWorkbook(makeWorkbook(LEGACY_QUESTION_IMPORT_HEADERS, [
    ['Ibu kota Indonesia?', 'Jakarta', 'Bandung', 'Surabaya', 'Medan', 'A', 5],
    ['2 + 2 = ?', '3', '4', '5', '6', 'B', 1],
    ['Air membeku pada 0°C?', 'Ya', 'Tidak', 'Mungkin', 'Tidak tahu', 'A', 2],
  ]));

  assert.equal(questions.length, 3);
  assert.ok(questions.every((question) => question.questionType === 'PILIHAN_GANDA'));
  assert.equal(questions[0].options[0].is_correct, true);
  assert.equal(questions[1].options[1].is_correct, true);
});

test('imports an older mixed PG, True/False, and Essay workbook', () => {
  const questions = parseQuestionWorkbook(makeWorkbook(PREVIOUS_QUESTION_IMPORT_HEADERS, [
    ['Ibu kota Indonesia?', 'Jakarta', 'Bandung', 'Surabaya', 'Medan', 'A', 5, 'PG', ''],
    ['2 + 2 = ?', '3', '4', '5', '6', 'B', 1, 'PILIHAN_GANDA', ''],
    ['Indonesia negara kepulauan.', '', '', '', '', 'TRUE', 2, 'TRUE_FALSE', ''],
    ['Matahari terbit dari barat.', '', '', '', '', 'FALSE', 2, 'BENAR_SALAH', ''],
    ['Jelaskan algoritma.', '', '', '', '', '', 5, 'ESSAY', 'Urutan langkah untuk menyelesaikan masalah.'],
    ['Jelaskan inheritance.', '', '', '', '', 'Konsep pewarisan.', 5, 'ESAI', ''],
  ]));

  assert.deepEqual(questions.map((question) => question.questionType), [
    'PILIHAN_GANDA', 'PILIHAN_GANDA', 'BENAR_SALAH', 'BENAR_SALAH', 'ESAI', 'ESAI',
  ]);
  assert.equal(questions[2].options[0].option_label, 'B');
  assert.equal(questions[2].options[0].is_correct, true);
  assert.equal(questions[3].options[1].is_correct, true);
  assert.equal(questions[4].options.length, 0);
  assert.equal(questions[4].referenceAnswer, 'Urutan langkah untuk menyelesaikan masalah.');
  assert.equal(questions[5].referenceAnswer, 'Konsep pewarisan.');
});

test('imports five options and accepts E as the correct answer', () => {
  const questions = parseQuestionWorkbook(makeWorkbook(QUESTION_IMPORT_HEADERS, [
    ['Pilih opsi E?', 'A', 'B', 'C', 'D', 'Jawaban E', 'E', 2, 'PG', ''],
  ]));

  assert.equal(questions.length, 1);
  assert.deepEqual(questions[0].options.map((option) => option.option_label), ['A', 'B', 'C', 'D', 'E']);
  assert.equal(questions[0].options[4].is_correct, true);
});

test('imports multiple correct answers for PG and marks all matching options', () => {
  const questions = parseQuestionWorkbook(makeWorkbook(QUESTION_IMPORT_HEADERS, [
    ['Pilih dua jawaban?', 'A', 'B', 'C', 'D', 'E', 'A,C,E', 2, 'PG', ''],
  ]));

  assert.equal(questions.length, 1);
  assert.deepEqual(
    questions[0].options.filter((option) => option.is_correct).map((option) => option.option_label),
    ['A', 'C', 'E'],
  );
});

test('rejects answer keys beyond option E', () => {
  const workbook = makeWorkbook(QUESTION_IMPORT_HEADERS, [
    ['Pilih opsi?', 'A', 'B', 'C', 'D', 'E', 'F', 2, 'PG', ''],
  ]);

  assert.throws(() => parseQuestionWorkbook(workbook), (error) => (
    error instanceof QuestionImportValidationError
      && error.errors.some((item) => item.field === 'Kunci')
  ));
});

test('imports questions from multiple type-specific template tabs', () => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    QUESTION_IMPORT_HEADERS,
    ['Pilihan ganda?', 'A', 'B', 'C', 'D', 'E', 'B', 2, '', ''],
  ]), 'Pilihan Ganda');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    QUESTION_IMPORT_HEADERS,
    ['Pernyataan benar?', '', '', '', '', '', 'TRUE', 1, '', ''],
  ]), 'Benar Salah');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    QUESTION_IMPORT_HEADERS,
    ['Jelaskan konsep?', '', '', '', '', '', '', 5, '', 'Contoh jawaban'],
  ]), 'Esai');

  const questions = parseQuestionWorkbook(XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }));
  assert.deepEqual(questions.map((question) => question.questionType), [
    'PILIHAN_GANDA', 'BENAR_SALAH', 'ESAI',
  ]);
});

test('reports row-specific errors for invalid type-specific fields', () => {
  const workbook = makeWorkbook(QUESTION_IMPORT_HEADERS, [
    ['Pernyataan?', '', '', '', '', '', 'MAYBE', 1, 'TRUE_FALSE', ''],
    ['', '', '', '', '', '', '', 1, 'ESSAY', ''],
    ['Pilihan ganda?', 'A', '', 'C', 'D', 'E', 'A', 1, 'PG', ''],
    ['Tipe acak?', '', '', '', '', '', '', 1, 'RANDOM', ''],
    ['Essay terlalu berat?', '', '', '', '', '', '', 11, 'ESSAY', ''],
  ]);

  assert.throws(() => parseQuestionWorkbook(workbook), (error) => {
    assert.ok(error instanceof QuestionImportValidationError);
    assert.ok(error.errors.some((item) => item.row === 2 && item.field === 'Kunci'));
    assert.ok(error.errors.some((item) => item.row === 3 && item.field === 'Pertanyaan'));
    assert.ok(error.errors.some((item) => item.row === 4 && item.field === 'Pilihan B'));
    assert.ok(error.errors.some((item) => item.row === 5 && item.field === 'Tipe Soal'));
    assert.ok(error.errors.some((item) => item.row === 6 && item.field === 'Bobot'));
    return true;
  });
});

test('downloaded workbook provides separate blank tabs for each type', async () => {
  const file = new URL('../../client/public/template_import_soal.xlsx', import.meta.url);
  const workbook = XLSX.read(await readFile(file), { type: 'buffer' });
  assert.ok(workbook.SheetNames.includes('Petunjuk'));
  for (const sheetName of ['Pilihan Ganda', 'Benar Salah', 'Esai']) {
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '' });
    assert.deepEqual(rows[0], QUESTION_IMPORT_HEADERS);
    assert.equal(rows.length, 1, `${sheetName} should not contain example questions`);
  }
});
