import * as XLSX from 'xlsx';
import { supabase } from '../../../config/supabase.js';

export const QUESTION_IMPORT_HEADERS = [
  'Pertanyaan',
  'Pilihan A',
  'Pilihan B',
  'Pilihan C',
  'Pilihan D',
  'Kunci',
  'Bobot',
];

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

export class QuestionImportValidationError extends Error {
  constructor(errors) {
    super('Import gagal karena terdapat data tidak valid.');
    this.name = 'QuestionImportValidationError';
    this.errors = errors;
  }
}

const normalizeCell = (value) => String(value ?? '').replace(/^\uFEFF/, '').trim();

const sameHeaders = (row) => {
  const headers = (row || []).map(normalizeCell);
  return headers.length === QUESTION_IMPORT_HEADERS.length
    && QUESTION_IMPORT_HEADERS.every((header, index) => headers[index] === header);
};

const parsePositiveNumber = (value) => {
  const normalized = normalizeCell(value);
  if (!normalized) return NaN;
  const decimalNormalized = normalized.includes(',') && !normalized.includes('.')
    ? normalized.replace(',', '.')
    : normalized;
  return Number(decimalNormalized);
};

export const parseQuestionWorkbook = (buffer) => {
  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: 'buffer', raw: false, cellDates: false });
  } catch {
    throw new QuestionImportValidationError([{
      row: 1,
      field: 'file',
      message: 'File tidak dapat dibaca sebagai workbook Excel yang valid.',
    }]);
  }

  const matchingSheets = (workbook.SheetNames || []).filter((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true });
    return sameHeaders(rows[0]);
  });

  if (matchingSheets.length !== 1) {
    throw new QuestionImportValidationError([{
      row: 1,
      field: 'header',
      message: matchingSheets.length
        ? 'Workbook memiliki lebih dari satu sheet dengan header template.'
        : `Header sheet harus persis: ${QUESTION_IMPORT_HEADERS.join(', ')}.`,
    }]);
  }

  const sheet = workbook.Sheets[matchingSheets[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true });
  const questions = [];
  const errors = [];

  rows.slice(1).forEach((row, index) => {
    const rowNumber = index + 2;
    const values = Array.from({ length: QUESTION_IMPORT_HEADERS.length }, (_, column) => row[column]);
    if (values.every((value) => normalizeCell(value) === '')) return;

    if (row.slice(QUESTION_IMPORT_HEADERS.length).some((value) => normalizeCell(value) !== '')) {
      errors.push({ row: rowNumber, field: 'row', message: 'Ada nilai pada kolom di luar template.' });
    }

    const [questionText, ...remaining] = values.map(normalizeCell);
    const [optionA, optionB, optionC, optionD, answerKey, rawPoints] = remaining;
    const fields = [
      ['Pertanyaan', questionText],
      ['Pilihan A', optionA],
      ['Pilihan B', optionB],
      ['Pilihan C', optionC],
      ['Pilihan D', optionD],
      ['Kunci', answerKey],
      ['Bobot', rawPoints],
    ];
    fields.forEach(([field, value]) => {
      if (!value) errors.push({ row: rowNumber, field, message: `${field} wajib diisi.` });
    });

    const normalizedAnswer = answerKey.toUpperCase();
    if (answerKey && !OPTION_LABELS.includes(normalizedAnswer)) {
      errors.push({ row: rowNumber, field: 'Kunci', message: 'Kunci harus berupa A, B, C, atau D.' });
    }

    const points = parsePositiveNumber(rawPoints);
    if (rawPoints && (!Number.isFinite(points) || points <= 0)) {
      errors.push({ row: rowNumber, field: 'Bobot', message: 'Bobot harus berupa angka lebih dari 0.' });
    }

    if (fields.every(([, value]) => value)
      && OPTION_LABELS.includes(normalizedAnswer)
      && Number.isFinite(points) && points > 0) {
      questions.push({
        row: rowNumber,
        questionText,
        defaultPoints: points,
        options: [optionA, optionB, optionC, optionD].map((optionText, optionIndex) => ({
          option_label: OPTION_LABELS[optionIndex],
          option_text: optionText,
          is_correct: OPTION_LABELS[optionIndex] === normalizedAnswer,
        })),
      });
    }
  });

  if (!questions.length && !errors.length) {
    errors.push({ row: 2, field: 'row', message: 'Workbook belum berisi soal.' });
  }
  if (errors.length) throw new QuestionImportValidationError(errors);
  return questions;
};

const rollbackImportedQuestions = async (questionIds) => {
  if (!questionIds.length) return null;
  const { error: optionError } = await supabase.schema('b6').from('question_options')
    .delete().in('question_id', questionIds);
  if (optionError) return optionError;
  const { error: questionError } = await supabase.schema('b6').from('questions')
    .delete().in('id', questionIds);
  return questionError || null;
};

export const importQuestionsFromWorkbook = async ({ bankId, user, buffer }) => {
  const questions = await validateQuestionWorkbook({ bankId, user, buffer });
  const insertedQuestionIds = [];

  try {
    for (const question of questions) {
      const { data: inserted, error: questionError } = await supabase.schema('b6')
        .from('questions')
        .insert({
          question_bank_id: bankId,
          question_text: question.questionText,
          question_type: 'PILIHAN_GANDA',
          default_points: question.defaultPoints,
        })
        .select('id')
        .single();
      if (questionError) throw questionError;

      insertedQuestionIds.push(inserted.id);
      const options = question.options.map((option) => ({ ...option, question_id: inserted.id }));
      const { error: optionsError } = await supabase.schema('b6')
        .from('question_options').insert(options);
      if (optionsError) throw optionsError;
    }
  } catch (error) {
    const rollbackError = await rollbackImportedQuestions(insertedQuestionIds);
    if (rollbackError) {
      console.error('Question import cleanup failed:', rollbackError.code || rollbackError.message);
      throw Object.assign(new Error('Import gagal dan pembersihan data sementara juga gagal. Hubungi administrator.'), {
        status: 500,
        cleanupFailed: true,
      });
    }
    console.error('Question import persistence failed:', error.code || error.message);
    throw Object.assign(new Error('Import gagal saat menyimpan soal. Tidak ada soal dari file ini yang dipertahankan.'), {
      status: 500,
    });
  }

  return {
    imported: true,
    total_imported: questions.length,
    question_ids: insertedQuestionIds,
    rows: questions.map(({ row }) => row),
  };
};

export const validateQuestionWorkbook = async ({ bankId, user, buffer }) => {
  const { data: bank, error: bankError } = await supabase.schema('b6')
    .from('question_banks').select('id, teacher_id').eq('id', bankId).maybeSingle();
  if (bankError) throw bankError;
  if (!bank) throw Object.assign(new Error('Bank soal tidak ditemukan.'), { status: 404 });

  if (user?.role !== 'admin') {
    const { data: teacher, error: teacherError } = await supabase.schema('master')
      .from('teachers').select('id').eq('user_id', user?.id).maybeSingle();
    if (teacherError) throw teacherError;
    if (!teacher || String(bank.teacher_id) !== String(teacher.id)) {
      throw Object.assign(new Error('Guru hanya dapat mengimpor soal ke bank miliknya.'), { status: 403 });
    }
  }
  return parseQuestionWorkbook(buffer);
};
