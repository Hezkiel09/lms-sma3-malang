import { Router } from 'express';
import * as materialsController from './materials.controller.js';
import { parseMaterialUpload } from '../../../middleware/materialUploadMiddleware.js';
import { requireRole } from '../../../middleware/authMiddleware.js';
import { requireMaterialAccess, requireSectionBodyAccess } from '../b5-resource-access.middleware.js';

const router = Router();

router.use(requireRole(['admin', 'teacher']));

/**
 * Rute Materi (UC-02 & UC-03)
 * Base Path: /api/v1/b5/materials
 */

// UC-03: Mengambil daftar materi
router.get('/', materialsController.getAllMaterials);

// UC-03: Mengambil detail materi berdasarkan ID
router.get('/:id', requireMaterialAccess('id'), materialsController.getMaterialById);

// UC-02: Menambah materi baru (multipart/form-data)
router.post('/', requireRole(['teacher']), parseMaterialUpload, requireSectionBodyAccess(), materialsController.createMaterial);

// UC-03: Mengubah nama satu lampiran
router.patch('/:id/files/:fileId', requireMaterialAccess('id'), materialsController.renameMaterialFile);

// UC-03: Menghapus satu lampiran
router.delete('/:id/files/:fileId', requireMaterialAccess('id'), materialsController.deleteMaterialFile);

// UC-03: Memperbarui informasi materi dan/atau menambahkan file baru
router.put('/:id', requireRole(['teacher']), requireMaterialAccess('id'), parseMaterialUpload, materialsController.updateMaterial);

// UC-03: Menghapus seluruh materi beserta seluruh lampirannya
router.delete('/:id', requireRole(['teacher']), requireMaterialAccess('id'), materialsController.deleteMaterial);

export default router;
