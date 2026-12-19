import { supabase, supabaseAdmin } from '../../../config/supabase.js';
import { randomUUID } from 'node:crypto';
import {
    importQuestionsFromWorkbook,
    QuestionImportValidationError,
    validateQuestionWorkbook,
} from './question-import-service.js';

const isEssayType = (type) => ['ESAI', 'ESSAY'].includes(String(type || '').trim().toUpperCase());

const validateEssayPoints = (questionType, defaultPoints, gradingRubric) => {
    if (!isEssayType(questionType)) return null;
    const maximum = Number(defaultPoints);
    if (!Number.isFinite(maximum) || maximum < 0 || maximum > 10) {
        return 'Poin maksimal soal esai harus di antara 0 dan 10.';
    }
    if (gradingRubric != null) {
        if (!Array.isArray(gradingRubric)) return 'Rubrik esai harus berupa daftar kriteria.';
        const points = gradingRubric.map((item) => Number(item?.points));
        if (points.some((value) => !Number.isFinite(value) || value < 0 || value > 10)) {
            return 'Poin setiap kriteria esai harus di antara 0 dan 10.';
        }
        if (points.reduce((sum, value) => sum + value, 0) > maximum) {
            return 'Jumlah poin rubrik tidak boleh melebihi poin maksimal soal.';
        }
    }
    return null;
};

// Mengambil semua soal beserta opsinya berdasarkan Bank Soal ID (GET by ID)
const getQuestionsByBankId = async (req, res) => {
    try {
        const { bankId } = req.params;

        const { data, error } = await supabase
            .schema('b6')
            .from('questions')
            .select(`
                *,
                question_options (*)
            `)
            .eq('question_bank_id', bankId);

        if (error) throw error;

        return res.status(200).json({
            success: true,
            message: 'Berhasil mengambil daftar soal',
            data: data
        });
    } catch (error) {
        console.error('Error fetching questions:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal mengambil daftar soal',
            error: error.message
        });
    }
};

// Menambahkan soal baru secara manual beserta pilihan jawabannya (POST)
const createQuestion = async (req, res) => {
    try {
        const { bankId } = req.params;
        const {
            question_text,
            question_type = 'PILIHAN_GANDA',
            default_points = 1.0,
            scoring_method,
            reference_answer,
            grading_rubric,
            image_url,
            explanation,
            options
        } = req.body;

        if (!question_text) {
            return res.status(400).json({
                success: false,
                message: 'Teks pertanyaan (question_text) wajib diisi'
            });
        }

        const pointsError = validateEssayPoints(question_type, default_points, grading_rubric);
        if (pointsError) return res.status(400).json({ success: false, message: pointsError });

        const { data: newQuestion, error: questionError } = await supabase
            .schema('b6')
            .from('questions')
            .insert([
                {
                    question_bank_id: bankId,
                    question_text,
                    question_type,
                    default_points,
                    scoring_method,
                    reference_answer,
                    grading_rubric,
                    image_url,
                    explanation
                }
            ])
            .select()
            .single();

        if (questionError) throw questionError;

        let insertedOptions = [];
        if (options && Array.isArray(options) && options.length > 0) {
            const formattedOptions = options.map((opt) => ({
                question_id: newQuestion.id,
                option_label: opt.option_label,
                option_text: opt.option_text,
                is_correct: opt.is_correct || false
            }));

            const { data: optionsData, error: optionsError } = await supabase
                .schema('b6')
                .from('question_options')
                .insert(formattedOptions)
                .select();

            if (optionsError) throw optionsError;
            insertedOptions = optionsData;
        }

        return res.status(201).json({
            success: true,
            message: 'Berhasil membuat soal dan opsi jawaban',
            data: {
                ...newQuestion,
                question_options: insertedOptions
            }
        });
    } catch (error) {
        console.error('Error creating question:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal membuat soal',
            error: error.message
        });
    }
};

const importExcel = async (req, res) => {
    if (!req.file || !req.file.buffer?.length) {
        return res.status(400).json({ success: false, message: 'File Excel wajib diunggah dan tidak boleh kosong.' });
    }

    const extension = req.file.originalname.split('.').pop()?.toLowerCase();
    const xlsxSignature = req.file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    const xlsSignature = req.file.buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    if (!['xlsx', 'xls'].includes(extension)
        || (extension === 'xlsx' && !xlsxSignature)
        || (extension === 'xls' && !xlsSignature)) {
        return res.status(400).json({ success: false, message: 'File harus berupa workbook .xlsx atau .xls yang valid.' });
    }

    try {
        if (req.query.validateOnly === 'true') {
            const questions = await validateQuestionWorkbook({
                bankId: req.params.bankId,
                user: req.user,
                buffer: req.file.buffer,
            });
            const previewLimit = 10;
            return res.status(200).json({
                success: true,
                message: `Validasi berhasil. ${questions.length} soal siap diimpor.`,
                data: {
                    validated: true,
                    total_valid: questions.length,
                    total_points: questions.reduce((sum, question) => sum + question.defaultPoints, 0),
                    preview_limit: previewLimit,
                    preview: questions.slice(0, previewLimit).map((question) => ({
                        row: question.row,
                        question_text: question.questionText,
                        question_type: question.questionType,
                        reference_answer: question.referenceAnswer,
                        options: question.options,
                        default_points: question.defaultPoints,
                    })),
                },
            });
        }

        const data = await importQuestionsFromWorkbook({
            bankId: req.params.bankId,
            user: req.user,
            buffer: req.file.buffer,
        });
        return res.status(201).json({
            success: true,
            message: `${data.total_imported} soal berhasil diimpor.`,
            data,
        });
    } catch (error) {
        if (error instanceof QuestionImportValidationError) {
            return res.status(400).json({
                success: false,
                message: error.message,
                errors: error.errors,
            });
        }
        if (error.status === 403 || error.status === 404) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error('Question import failed:', error.code || error.message);
        return res.status(500).json({
            success: false,
            message: error.message || 'Import soal gagal diproses.',
        });
    }
};

// Update soal dan opsinya (PUT/PATCH)
const updateQuestion = async (req, res) => {
    try {
        const { questionId } = req.params;
        const {
            question_text,
            question_type,
            default_points,
            scoring_method,
            reference_answer,
            grading_rubric,
            image_url,
            explanation,
            options
        } = req.body;

        let currentQuestion = null;
        if (question_type === undefined || default_points === undefined || grading_rubric === undefined) {
            const { data, error } = await supabase.schema('b6').from('questions')
                .select('question_type, default_points, grading_rubric').eq('id', questionId).single();
            if (error) throw error;
            currentQuestion = data;
        }
        const pointsError = validateEssayPoints(
            question_type ?? currentQuestion?.question_type,
            default_points ?? currentQuestion?.default_points,
            grading_rubric ?? currentQuestion?.grading_rubric,
        );
        if (pointsError) return res.status(400).json({ success: false, message: pointsError });

        // 1. Update tabel b6.questions
        const { data: updatedQuestion, error: questionError } = await supabase
            .schema('b6')
            .from('questions')
            .update({
                question_text,
                question_type,
                default_points,
                scoring_method,
                reference_answer,
                grading_rubric,
                image_url,
                explanation
            })
            .eq('id', questionId)
            .select()
            .single();

        if (questionError) throw questionError;

        // 2. Jika array options dikirim, perbarui opsi jawaban
        let updatedOptions = [];
        if (options && Array.isArray(options)) {
            // Hapus opsi lama
            await supabase
                .schema('b6')
                .from('question_options')
                .delete()
                .eq('question_id', questionId);

            // Insert opsi baru
            if (options.length > 0) {
                const formattedOptions = options.map((opt) => ({
                    question_id: questionId,
                    option_label: opt.option_label,
                    option_text: opt.option_text,
                    is_correct: opt.is_correct || false
                }));

                const { data: optionsData, error: optionsError } = await supabase
                    .schema('b6')
                    .from('question_options')
                    .insert(formattedOptions)
                    .select();

                if (optionsError) throw optionsError;
                updatedOptions = optionsData;
            }
        }

        return res.status(200).json({
            success: true,
            message: 'Berhasil memperbarui soal',
            data: {
                ...updatedQuestion,
                question_options: updatedOptions
            }
        });
    } catch (error) {
        console.error('Error updating question:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui soal',
            error: error.message
        });
    }
};

//Memperbarui sebagian soal (PATCH)
const patchQuestion = async (req, res) => {
    try {
        const { questionId } = req.params;
        const { options } = req.body;
        const allowed = ['question_text', 'question_type', 'default_points', 'scoring_method', 'reference_answer', 'grading_rubric', 'image_url', 'explanation'];
        const questionFields = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));

        if (questionFields.question_type !== undefined || questionFields.default_points !== undefined || questionFields.grading_rubric !== undefined) {
            const { data: existingQuestion, error: existingError } = await supabase
                .schema('b6').from('questions')
                .select('question_type, default_points, grading_rubric')
                .eq('id', questionId).single();
            if (existingError) throw existingError;
            const pointsError = validateEssayPoints(
                questionFields.question_type ?? existingQuestion.question_type,
                questionFields.default_points ?? existingQuestion.default_points,
                questionFields.grading_rubric ?? existingQuestion.grading_rubric,
            );
            if (pointsError) return res.status(400).json({ success: false, message: pointsError });
        }

        let updatedQuestion = null;

        // 1. Jika ada field soal yang dikirim (selain options), update tabel b6.questions
        if (Object.keys(questionFields).length > 0) {
            const { data, error } = await supabase
                .schema('b6')
                .from('questions')
                .update(questionFields)
                .eq('id', questionId)
                .select()
                .single();

            if (error) throw error;
            updatedQuestion = data;
        }

        // 2. Jika opsi jawaban juga disertakan, perbarui opsinya
        let updatedOptions = [];
        if (options && Array.isArray(options)) {
            await supabase
                .schema('b6')
                .from('question_options')
                .delete()
                .eq('question_id', questionId);

            if (options.length > 0) {
                const formattedOptions = options.map((opt) => ({
                    question_id: questionId,
                    option_label: opt.option_label,
                    option_text: opt.option_text,
                    is_correct: opt.is_correct || false
                }));

                const { data: optionsData, error: optionsError } = await supabase
                    .schema('b6')
                    .from('question_options')
                    .insert(formattedOptions)
                    .select();

                if (optionsError) throw optionsError;
                updatedOptions = optionsData;
            }
        }

        return res.status(200).json({
            success: true,
            message: 'Berhasil memperbarui sebagian data soal',
            data: {
                ...updatedQuestion,
                ...(options ? { question_options: updatedOptions } : {})
            }
        });
    } catch (error) {
        console.error('Error patching question:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal memperbarui soal',
            error: error.message
        });
    }
};

const uploadQuestionImage = async (req, res) => {
    try {
        const { bankId, questionId } = req.params;
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'File gambar wajib dipilih.' });
        }

        const { data: question, error: questionError } = await supabase
            .schema('b6')
            .from('questions')
            .select('id, question_bank_id, image_url')
            .eq('id', questionId)
            .maybeSingle();
        if (questionError) throw questionError;
        if (!question || String(question.question_bank_id) !== String(bankId)) {
            return res.status(404).json({ success: false, message: 'Soal tidak ditemukan pada bank soal ini.' });
        }

        const bucketName = 'question-images';
        const { data: buckets, error: bucketListError } = await supabaseAdmin.storage.listBuckets();
        if (bucketListError) throw bucketListError;
        if (!buckets?.some((bucket) => bucket.name === bucketName)) {
            const { error: bucketError } = await supabaseAdmin.storage.createBucket(bucketName, {
                public: true,
                fileSizeLimit: 5 * 1024 * 1024,
                allowedMimeTypes: ['image/png', 'image/jpeg'],
            });
            if (bucketError) throw bucketError;
        }

        const extension = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
        const objectPath = `${bankId}/${questionId}-${randomUUID()}.${extension}`;
        const { error: uploadError } = await supabaseAdmin.storage
            .from(bucketName)
            .upload(objectPath, req.file.buffer, {
                contentType: req.file.mimetype,
                upsert: false,
            });
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabaseAdmin.storage
            .from(bucketName)
            .getPublicUrl(objectPath);
        const imageUrl = publicUrlData?.publicUrl;
        if (!imageUrl) throw new Error('URL gambar publik tidak dapat dibuat.');

        const { data: updatedQuestion, error: updateError } = await supabase
            .schema('b6')
            .from('questions')
            .update({ image_url: imageUrl })
            .eq('id', questionId)
            .select()
            .single();
        if (updateError) throw updateError;

        if (question.image_url) {
            const marker = `/storage/v1/object/public/${bucketName}/`;
            const markerIndex = String(question.image_url).indexOf(marker);
            if (markerIndex >= 0) {
                const oldPath = String(question.image_url).slice(markerIndex + marker.length);
                if (oldPath) await supabaseAdmin.storage.from(bucketName).remove([decodeURIComponent(oldPath)]);
            }
        }

        return res.status(200).json({
            success: true,
            message: 'Gambar soal berhasil disimpan.',
            data: updatedQuestion,
        });
    } catch (error) {
        console.error('Error uploading question image:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menyimpan gambar soal.',
            error: error.message,
        });
    }
};

const deleteQuestionImage = async (req, res) => {
    try {
        const { bankId, questionId } = req.params;
        const { data: question, error: questionError } = await supabase
            .schema('b6')
            .from('questions')
            .select('id, question_bank_id, image_url')
            .eq('id', questionId)
            .maybeSingle();
        if (questionError) throw questionError;
        if (!question || String(question.question_bank_id) !== String(bankId)) {
            return res.status(404).json({ success: false, message: 'Soal tidak ditemukan pada bank soal ini.' });
        }

        const bucketName = 'question-images';
        if (question.image_url) {
            const marker = `/storage/v1/object/public/${bucketName}/`;
            const markerIndex = String(question.image_url).indexOf(marker);
            if (markerIndex >= 0) {
                const oldPath = String(question.image_url).slice(markerIndex + marker.length);
                if (oldPath) await supabaseAdmin.storage.from(bucketName).remove([decodeURIComponent(oldPath)]);
            }
        }

        const { data: updatedQuestion, error: updateError } = await supabase
            .schema('b6')
            .from('questions')
            .update({ image_url: null })
            .eq('id', questionId)
            .select()
            .single();
        if (updateError) throw updateError;

        return res.status(200).json({
            success: true,
            message: 'Gambar soal berhasil dihapus.',
            data: updatedQuestion,
        });
    } catch (error) {
        console.error('Error deleting question image:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus gambar soal.',
            error: error.message,
        });
    }
};

// Hapus 1 soal beserta opsi jawabannya (DELETE)
const deleteQuestion = async (req, res) => {
    try {
        const { questionId } = req.params;

        const { data: existingQuestion } = await supabase
            .schema('b6')
            .from('questions')
            .select('image_url')
            .eq('id', questionId)
            .maybeSingle();
        if (existingQuestion?.image_url) {
            const bucketName = 'question-images';
            const marker = `/storage/v1/object/public/${bucketName}/`;
            const markerIndex = String(existingQuestion.image_url).indexOf(marker);
            if (markerIndex >= 0) {
                const oldPath = String(existingQuestion.image_url).slice(markerIndex + marker.length);
                if (oldPath) await supabaseAdmin.storage.from(bucketName).remove([decodeURIComponent(oldPath)]);
            }
        }

        // Hapus opsi terlebih dahulu
        await supabase
            .schema('b6')
            .from('question_options')
            .delete()
            .eq('question_id', questionId);

        // Hapus soal utama
        const { error } = await supabase
            .schema('b6')
            .from('questions')
            .delete()
            .eq('id', questionId);

        if (error) throw error;

        return res.status(200).json({
            success: true,
            message: 'Berhasil menghapus soal'
        });
    } catch (error) {
        console.error('Error deleting question:', error);
        return res.status(500).json({
            success: false,
            message: 'Gagal menghapus soal',
            error: error.message
        });
    }
};

export {
    getQuestionsByBankId,
    createQuestion,
    importExcel,
    updateQuestion,
    patchQuestion,
    deleteQuestion,
    uploadQuestionImage,
    deleteQuestionImage
};
