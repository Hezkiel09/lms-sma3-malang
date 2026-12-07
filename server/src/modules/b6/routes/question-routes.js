import { Router } from 'express';
import multer from 'multer';
import * as QuestionController from '../controllers/question-controller.js';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';

const router = Router({ mergeParams: true });

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!/\.(xlsx|xls)$/i.test(file.originalname)) {
            const error = new Error('File harus berformat .xlsx atau .xls.');
            error.code = 'INVALID_FILE_TYPE';
            return callback(error);
        }
        return callback(null, true);
    },
});

const handleExcelUpload = (req, res, next) => upload.single('excel_file')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, message: 'Ukuran file maksimal 5 MB.' });
    }
    return res.status(400).json({
        success: false,
        message: error.code === 'INVALID_FILE_TYPE'
            ? error.message
            : 'Unggahan harus memakai satu file pada field excel_file.',
    });
});

const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!['image/png', 'image/jpeg'].includes(file.mimetype)) {
            const error = new Error('Format gambar harus PNG atau JPG.');
            error.code = 'INVALID_IMAGE_TYPE';
            return callback(error);
        }
        return callback(null, true);
    },
});

const handleImageUpload = (req, res, next) => imageUpload.single('image')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, message: 'Ukuran gambar maksimal 5 MB.' });
    }
    return res.status(400).json({
        success: false,
        message: error.code === 'INVALID_IMAGE_TYPE'
            ? error.message
            : 'Unggahan gambar tidak valid.',
    });
});

router.get('/', QuestionController.getQuestionsByBankId);
router.post('/manual', QuestionController.createQuestion);
router.post(
    '/:questionId/image',
    authenticateUser,
    requireRole(['teacher', 'admin']),
    handleImageUpload,
    QuestionController.uploadQuestionImage,
);
router.delete(
    '/:questionId/image',
    authenticateUser,
    requireRole(['teacher', 'admin']),
    QuestionController.deleteQuestionImage,
);
router.post(
    '/import',
    authenticateUser,
    requireRole(['teacher', 'admin']),
    handleExcelUpload,
    QuestionController.importExcel,
);
router.put('/:questionId', QuestionController.updateQuestion);
router.patch('/:questionId', QuestionController.patchQuestion);
router.delete('/:questionId', QuestionController.deleteQuestion);

export default router;
