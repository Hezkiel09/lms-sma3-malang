import * as XLSX from 'xlsx';
import { supabase } from '../../../config/supabase.js';

export const LEGACY_QUESTION_IMPORT_HEADERS = [
  'Pertanyaan',
  'Pilihan A',
  'Pilihan B',
  'Pilihan C',
  'Pilihan D',
  'Kunci',
  'Bobot',
];

export const PREVIOUS_QUESTION_IMPORT_HEADERS = [
  ...LEGACY_QUESTION_IMPORT_HEADERS,
  'Tipe Soal',
  'Jawaban Acuan',
];

export const QUESTION_IMPORT_HEADERS = [
  'Pertanyaan',
  'Pilihan A',
  'Pilihan B',
  'Pilihan C',
  'Pilihan D',
  'Pilihan E',
  'Kunci',
  'Bobot',
  'Tipe Soal',
  'Jawaban Acuan',
];

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'];

export class QuestionImportValidationError extends Error {
  constructor(errors) {
    super('Import gagal karena terdapat data tidak valid.');
    this.name = 'QuestionImportValidationError';
    this.errors = errors;
  }
}

const normalizeCell = (value) => String(value ?? '').replace(/^\uFEFF/, '').trim();

const normalizeType = (value) => {
  const type = normalizeCell(value).toUpperCase().replace(/[\s-]+/g, '_');
  if (['PG', 'PILIHAN_GANDA', 'MULTIPLE_CHOICE', 'MULTIPLECHOICE', 'MCQ'].includes(type)) {
    return 'PILIHAN_GANDA';
  }
  if (['TRUE_FALSE', 'TRUEFALSE', 'TF', 'BENAR_SALAH', 'BENAR/SALAH'].includes(type)) {
    return 'BENAR_SALAH';
  }
  if (['ESSAY', 'ESAI'].includes(type)) return 'ESAI';
  return '';
};

const matchingHeaderType = (row) => {
  const headers = (row || []).map(normalizeCell);
  const formats = [
    { type: 'legacy-four', headers: LEGACY_QUESTION_IMPORT_HEADERS, optionCount: 4, extended: false },
    { type: 'extended-four', headers: PREVIOUS_QUESTION_IMPORT_HEADERS, optionCount: 4, extended: true },
    { type: 'extended-five', headers: QUESTION_IMPORT_HEADERS, optionCount: 5, extended: true },
  ];
  return formats.find(({ headers: expected }) => (
    headers.length === expected.length
      && expected.every((header, index) => headers[index] === header)
  )) || null;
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

  const matchingSheets = (workbook.SheetNames || []).map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '', blankrows: true });
    const format = matchingHeaderType(rows[0]);
    if (!format) return null;

    const normalizedSheetName = normalizeCell(sheetName).toUpperCase().replace(/[\s-]+/g, '_');
    const fixedType = ({
      PILIHAN_GANDA: 'PILIHAN_GANDA',
      BENAR_SALAH: 'BENAR_SALAH',
      ESAI: 'ESAI',
    })[normalizedSheetName] || '';
    return { sheetName, sheet, rows, format, fixedType };
  }).filter(Boolean);

  if (!matchingSheets.length) {
    throw new QuestionImportValidationError([{
      row: 1,
      field: 'header',
      message: `Header sheet harus persis: ${QUESTION_IMPORT_HEADERS.join(', ')}.`,
    }]);
  }

  const questions = [];
  const errors = [];

  matchingSheets.forEach(({ rows, format, fixedType }) => {
    const columnCount = format.headers.length;

    rows.slice(1).forEach((row, index) => {
      const rowNumber = index + 2;
      const values = Array.from({ length: columnCount }, (_, column) => row[column]);
      if (values.every((value) => normalizeCell(value) === '')) return;

      if (row.slice(columnCount).some((value) => normalizeCell(value) !== '')) {
        errors.push({ row: rowNumber, field: 'row', message: 'Ada nilai pada kolom di luar template.' });
      }

      const normalizedValues = values.map(normalizeCell);
      const questionText = normalizedValues[0];
      const optionValues = normalizedValues.slice(1, 1 + format.optionCount);
      const answerIndex = 1 + format.optionCount;
      const answerKey = normalizedValues[answerIndex];
      const rawPoints = normalizedValues[answerIndex + 1];
      const questionTypeValue = fixedType
        || (format.extended ? normalizedValues[answerIndex + 2] : 'PG');
      const referenceAnswerCell = format.extended
        ? normalizedValues[answerIndex + 3]
        : '';
      const questionType = normalizeType(questionTypeValue);
      const optionColumnRange = format.optionCount === 5 ? 'A-E' : 'A-D';
      if (!questionText) errors.push({ row: rowNumber, field: 'Pertanyaan', message: 'Pertanyaan wajib diisi.' });
      if (format.extended && !fixedType && !questionTypeValue) {
        errors.push({ row: rowNumber, field: 'Tipe Soal', message: 'Tipe soal wajib diisi.' });
      } else if (questionTypeValue && !questionType) {
        errors.push({ row: rowNumber, field: 'Tipe Soal', message: `Tipe soal tidak dikenali: ${questionTypeValue}.` });
      }

      const normalizedAnswer = answerKey.toUpperCase();
      const normalizedAnswerKeys = normalizedAnswer
        .split(/[,;]/)
        .map((key) => key.trim())
        .filter(Boolean);
      let options = [];
      let referenceAnswer = null;
      let answerValid = true;
      let optionsValid = true;
      if (questionType === 'PILIHAN_GANDA') {
        optionValues.forEach((value, optionIndex) => {
          if (!value) {
            errors.push({ row: rowNumber, field: `Pilihan ${OPTION_LABELS[optionIndex]}`, message: `Soal PG harus memiliki opsi ${OPTION_LABELS[optionIndex]}.` });
            optionsValid = false;
          }
        });
        if (!answerKey) {
          errors.push({ row: rowNumber, field: 'Kunci', message: `Kunci PG wajib diisi dengan A sampai ${OPTION_LABELS[format.optionCount - 1]}.` });
          answerValid = false;
        } else if (normalizedAnswerKeys.some((key) =>
          !OPTION_LABELS.slice(0, format.optionCount).includes(key))) {
          errors.push({ row: rowNumber, field: 'Kunci', message: `Kunci PG harus berupa A sampai ${OPTION_LABELS[format.optionCount - 1]}, dipisahkan koma untuk beberapa jawaban benar.` });
          answerValid = false;
        }
        options = optionValues.map((optionText, optionIndex) => ({
          option_label: OPTION_LABELS[optionIndex],
          option_text: optionText,
          is_correct: normalizedAnswerKeys.includes(OPTION_LABELS[optionIndex]),
        }));
      } else if (questionType === 'BENAR_SALAH') {
        if (optionValues.some(Boolean)) {
          errors.push({ row: rowNumber, field: `Pilihan ${optionColumnRange}`, message: `Kosongkan Pilihan ${optionColumnRange} untuk soal True/False.` });
          optionsValid = false;
        }
        const trueFalseAnswer = ({ TRUE: 'B', BENAR: 'B', FALSE: 'S', SALAH: 'S' })[normalizedAnswer];
        if (!trueFalseAnswer) {
          errors.push({ row: rowNumber, field: 'Kunci', message: 'Soal True/False harus memiliki jawaban TRUE atau FALSE.' });
          answerValid = false;
        }
        options = [
          { option_label: 'B', option_text: 'Benar', is_correct: trueFalseAnswer === 'B' },
          { option_label: 'S', option_text: 'Salah', is_correct: trueFalseAnswer === 'S' },
        ];
      } else if (questionType === 'ESAI') {
        if (optionValues.some(Boolean)) {
          errors.push({ row: rowNumber, field: `Pilihan ${optionColumnRange}`, message: `Kosongkan Pilihan ${optionColumnRange} untuk soal Essay.` });
          optionsValid = false;
        }
        referenceAnswer = referenceAnswerCell || answerKey || null;
      }

      const points = parsePositiveNumber(rawPoints);
      if (!rawPoints) {
        errors.push({ row: rowNumber, field: 'Bobot', message: 'Bobot wajib diisi dengan angka lebih dari 0.' });
      } else if (!Number.isFinite(points) || points <= 0) {
        errors.push({ row: rowNumber, field: 'Bobot', message: 'Bobot harus berupa angka lebih dari 0.' });
      } else if (questionType === 'ESAI' && points > 10) {
        errors.push({ row: rowNumber, field: 'Bobot', message: 'Bobot soal Essay maksimal 10.' });
      }

      if (questionText && questionType && optionsValid && answerValid
        && Number.isFinite(points) && points > 0
        && !(questionType === 'ESAI' && points > 10)) {
        questions.push({
          row: rowNumber,
          questionText,
          questionType,
          defaultPoints: points,
          referenceAnswer,
          options,
        });
      }
    });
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
          question_type: question.questionType,
          reference_answer: question.referenceAnswer,
          grading_rubric: question.gradingRubric || null,
          default_points: question.defaultPoints,
        })
        .select('id')
        .single();
      if (questionError) throw questionError;

      insertedQuestionIds.push(inserted.id);
      if (question.options.length) {
        const options = question.options.map((option) => ({ ...option, question_id: inserted.id }));
        const { error: optionsError } = await supabase.schema('b6')
          .from('question_options').insert(options);
        if (optionsError) throw optionsError;
      }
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
    questions: questions.map((question, index) => ({
      question_id: insertedQuestionIds[index],
      points: question.defaultPoints,
    })),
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
    if (!teacher) {
      throw Object.assign(new Error('Guru hanya dapat mengimpor soal ke bank miliknya.'), { status: 403 });
    }

    if (String(bank.teacher_id) !== String(teacher.id)) {
      const { data: mappings, error: mappingError } = await supabase.schema('b6')
        .from('question_bank_courses').select('course_id').eq('question_bank_id', bankId);
      if (mappingError) throw mappingError;
      const courseIds = (mappings || []).map((mapping) => mapping.course_id);
      if (!courseIds.length) {
        throw Object.assign(new Error('Guru hanya dapat mengimpor soal ke bank miliknya.'), { status: 403 });
      }

      const { data: assignedCourse, error: courseError } = await supabase.schema('master')
        .from('courses').select('id').in('id', courseIds).eq('teacher_id', teacher.id).limit(1).maybeSingle();
      if (courseError) throw courseError;
      if (!assignedCourse) {
        throw Object.assign(new Error('Guru hanya dapat mengimpor soal ke bank pada course yang diampu.'), { status: 403 });
      }
    }
  }
  return parseQuestionWorkbook(buffer);
};
