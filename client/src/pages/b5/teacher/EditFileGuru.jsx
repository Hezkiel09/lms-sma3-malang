import React, { useRef, useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import {
  ArrowLeft,
  CloudUpload,
  File as FileIcon,
  X,
  Trash2,
  Save,
  Bold,
  Italic,
  Underline,
  List,
  ExternalLink,
} from 'lucide-react';

import SidebarGuru from './SidebarGuru'; // <--- Komponen Sidebar Terpisah
import TopbarGuru from './TopbarGuru';     // <--- Komponen Topbar Terpisah
import ToastB5 from '../../../components/B5/ToastB5';
import ConfirmDeleteModal from '../../../components/B5/ConfirmDeleteModal';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';
import { handleCleanRichPaste, sanitizeRichHtml } from '../../../utils/sanitizeHtml';

const rawApiUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 5;
const ALLOWED_EXTENSIONS = [
  '.pdf', '.doc', '.docx', '.zip', '.ppt', '.pptx',
];

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const EditFileGuru = ({ materialId, onKembali, onSaveSuccess, onKeProfil, onPilihNotif }) => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [statusPublikasi, setStatusPublikasi] = useState('published');
  const [sectionTitle, setSectionTitle] = useState('');
  const [courseMeta, setCourseMeta] = useState(null);

  // Lampiran yang sudah tersimpan di database
  const [existingFiles, setExistingFiles] = useState([]);
  // Lampiran baru yang akan diunggah
  const [newFiles, setNewFiles] = useState([]);
  const [linkUrl, setLinkUrl] = useState('');

  const isLinkMaterial = existingFiles.some((f) => f.file_type === 'link');

  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState(null);
  const [formError, setFormError] = useState('');
  const [fileError, setFileError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [deleteFileTarget, setDeleteFileTarget] = useState(null);

  const fileInputRef = useRef(null);
  const editorRef = useRef(null);

  // Ambil data materi saat ini dari backend
  useEffect(() => {
    const fetchMaterial = async () => {
      if (!materialId) {
        setLoadError('Material ID tidak valid.');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setLoadError('');

        const res = await fetch(`${API_BASE_URL}/api/v1/b5/materials/${materialId}`);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || `Gagal mengambil data materi (HTTP ${res.status})`);
        }

        const result = await res.json();
        const data = result.data;

        if (data) {
          setJudul(data.title || '');
          setDeskripsi(data.description || '');
          setStatusPublikasi(data.status || 'published');
          setExistingFiles(data.material_files || []);
          const linkFile = (data.material_files || []).find((f) => f.file_type === 'link');
          setLinkUrl(linkFile?.file_url || '');
          setSectionTitle(data.section?.title || '');
          setCourseMeta({
            course_id: data.course_id || data.section?.course_id || null,
            course_name: data.course_name || data.course_title || data.course?.name || '',
            class_name: data.class_name || data.course?.class_name || '',
          });
          
          if (editorRef.current) {
            editorRef.current.innerHTML = data.description || '';
          }
        }
      } catch (err) {
        console.error('Error fetching material for edit:', err);
        setLoadError(err.message || 'Gagal memuat materi.');
      } finally {
        setLoading(false);
      }
    };

    fetchMaterial();
  }, [materialId]);

  // Fungsi khusus untuk menyisipkan bullet point dengan aman ke contentEditable
  const handleInsertBullet = () => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);

    const textToInsert = `\n• ${selection.toString() || 'Poin daftar'}`;
    range.deleteContents();
    const textNode = document.createTextNode(textToInsert);
    range.insertNode(textNode);
    
    setDeskripsi(editor.innerHTML);
  };

  // Validasi dan tambah file baru
  const handleAddFiles = (fileList) => {
    const incomingFiles = Array.from(fileList || []);
    if (incomingFiles.length === 0) return;

    const validFiles = [];
    const errors = [];

    incomingFiles.forEach((file) => {
      const extension = `.${file.name.split('.').pop()}`.toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name}: format file tidak didukung.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
        errors.push(`Ukuran file (${fileSizeMB} MB) melebihi batas maksimal 5 MB. Silakan pilih file yang lebih kecil.`);
        return;
      }
      validFiles.push(file);
    });

    const totalAllowed = MAX_FILES - existingFiles.length;
    const mergedFiles = [...newFiles];

    validFiles.forEach((file) => {
      const alreadyAdded = mergedFiles.some(
        (f) => f.name === file.name && f.size === file.size
      );
      if (!alreadyAdded) {
        mergedFiles.push(file);
      }
    });

    if (mergedFiles.length > totalAllowed) {
      errors.push(`Maksimal total lampiran adalah ${MAX_FILES} file.`);
    }

    setNewFiles(mergedFiles.slice(0, Math.max(0, totalAllowed)));
    setFileError(errors.join(' '));
  };

  // Hapus lampiran yang sudah tersimpan di database
  const handleDeleteExistingFile = (fileId, fileName) => {
    setDeleteFileTarget({ fileId, fileName });
  };

  const confirmDeleteExistingFile = async () => {
    if (!deleteFileTarget) return;
    const { fileId } = deleteFileTarget;
    try {
      setDeletingFileId(fileId);
      const res = await fetch(
        `${API_BASE_URL}/api/v1/b5/materials/${materialId}/files/${fileId}`,
        { method: 'DELETE' }
      );

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Gagal menghapus lampiran');
      }

      setExistingFiles((prev) => prev.filter((f) => f.id !== fileId));
      setDeleteFileTarget(null);
      setToast({ message: 'Lampiran berhasil dihapus.', type: 'success' });
    } catch (err) {
      setToast({ message: 'Gagal menghapus lampiran: ' + err.message, type: 'error' });
    } finally {
      setDeletingFileId(null);
    }
  };

  // Submit form perubahan materi
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!judul.trim()) {
      setFormError('Judul materi wajib diisi.');
      return;
    }
    if (judul.trim().length > 255) {
      setFormError('Judul materi maksimal 255 karakter.');
      return;
    }

    if (isLinkMaterial) {
      const cleanUrl = linkUrl.trim();
      if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
        setFormError('URL tautan wajib diisi dan harus diawali dengan http:// atau https://.');
        return;
      }
    }

    try {
      setIsSubmitting(true);
      let res;
      if (isLinkMaterial) {
        res = await fetch(`${API_BASE_URL}/api/v1/b5/materials/${materialId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: judul.trim(),
            description: sanitizeRichHtml(deskripsi.trim()),
            status: statusPublikasi,
            url: linkUrl.trim(),
          }),
        });
      } else {
        const formData = new FormData();
        formData.append('title', judul.trim());
        formData.append('description', sanitizeRichHtml(deskripsi.trim()));
        formData.append('status', statusPublikasi);

        newFiles.forEach((file) => {
          formData.append('files', file);
        });

        res = await fetch(`${API_BASE_URL}/api/v1/b5/materials/${materialId}`, {
          method: 'PUT',
          body: formData,
        });
      }

      const result = await res.json().catch(() => null);

      if (!res.ok || !result?.success) {
        throw new Error(result?.message || `Gagal memperbarui materi (HTTP ${res.status}).`);
      }

      sessionStorage.setItem('b5_teacher_toast', 'Materi berhasil diperbarui');
      setToast({ message: 'Materi berhasil diperbarui', type: 'success' });
      if (onSaveSuccess) {
        onSaveSuccess(materialId, result.data);
      } else if (onKembali) {
        onKembali();
      }
    } catch (err) {
      console.error('Error updating material:', err);
      setFormError(err.message || 'Terjadi kesalahan saat memperbarui materi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const jumlahKata = deskripsi.trim()
    ? deskripsi.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(Boolean).length
    : 0;

  if (loading) {
    return (
      <div
        className="flex justify-center items-center h-screen bg-white text-[#71808D] text-[15px] font-bold"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        Memuat data materi untuk diedit...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        className="p-8 bg-white min-h-screen text-[15px] font-bold"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <button
          onClick={onKembali}
          className="p-2.5 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-xl transition text-[#71808D] mb-4 flex items-center gap-2 cursor-pointer text-[15px] font-bold"
        >
          <ArrowLeft size={18} /> Kembali
        </button>
        <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-[15px] font-bold">
          {loadError}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full relative"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(deleteFileTarget)}
        title="Hapus Lampiran?"
        itemName={deleteFileTarget?.fileName}
        isLoading={Boolean(deletingFileId)}
        onClose={() => setDeleteFileTarget(null)}
        onConfirm={confirmDeleteExistingFile}
      />
      {/* SIDEBAR TERPISAH */}
      <SidebarGuru 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda') onKembali();
        }} 
      />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
        
        {/* TOPBAR GURU */}
        <TopbarGuru 
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari informasi..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB */}
        {(() => {
          const activeCourseId = courseMeta?.course_id || localStorage.getItem('teacher_active_course_id');
          let savedCourseName = '';
          try {
            const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
            if (saved && (!activeCourseId || saved.id === activeCourseId)) {
              savedCourseName = saved.nama || saved.title || '';
            }
          } catch { /* ignore */ }
          const courseLabel = courseMeta?.course_name || savedCourseName || 'Mata Pelajaran';
          const tingkat = getTeacherGradeLevel(courseLabel || courseMeta?.class_name);
          const kelasListUrl = `/kelas/${tingkat}`;
          const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
          const materiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=materi` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={materiTabUrl}
              onBack={onKembali}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Materi', to: materiTabUrl },
                { label: 'Edit Materi' },
              ]}
            />
          );
        })()}

        {/* HEADER TITLE */}
        <div className="mb-6">
          <h2 className="text-[28px] font-bold text-[#17242E]">Edit Materi</h2>
          <p className="text-[16px] font-bold text-[#71808D] mt-1">
            Perbarui informasi materi pembelajaran {sectionTitle ? `untuk bagian ${sectionTitle}` : ''}.
          </p>
        </div>

        {formError && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-[15px] text-red-600 font-bold">
            {formError}
          </div>
        )}

        {/* FORM EDIT */}
        <form onSubmit={handleSubmit} className="space-y-6 w-full max-w-4xl">
          {/* JUDUL */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-2">
            <label className="block text-[15px] font-bold text-[#000080]">
              Judul Materi <span className="text-[#E53935]">*</span>
            </label>
            <input
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Contoh: Bab 4 Persamaan Garis Lurus"
              className="w-full px-4 py-3 rounded-2xl border border-[#000080]/15 bg-[#E6E6FA]/40 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
              required
            />
          </div>

          {/* DESKRIPSI DENGAN EDITOR INTERAKTIF */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-2">
            <label className="block text-[15px] font-bold text-[#000080]">
              Deskripsi Materi
            </label>

            <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-white">
              <div className="bg-[#F8FAFC] border-b border-[#000080]/15 px-3 py-2 flex flex-wrap items-center gap-2 text-[#17242E] text-[15px] font-bold">
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('bold', false, null)} 
                  className="p-2 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer transition" 
                  title="Tebal"
                >
                  <Bold size={16} />
                </button>
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('italic', false, null)} 
                  className="p-2 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer transition" 
                  title="Miring"
                >
                  <Italic size={16} />
                </button>
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('underline', false, null)} 
                  className="p-2 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer transition" 
                  title="Garis Bawah"
                >
                  <Underline size={16} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleInsertBullet}
                  className="p-2 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer flex items-center gap-1 transition"
                  title="Tambah Bullet Point"
                >
                  <List size={16} /> <span className="text-[15px] font-bold"></span>
                </button>
              </div>

              <div
                ref={editorRef}
                contentEditable="true"
                onInput={(e) => setDeskripsi(e.currentTarget.innerHTML || '')}
                onPaste={(e) => handleCleanRichPaste(e, editorRef.current, setDeskripsi)}
                className="w-full p-4 text-[15px] font-bold text-[#17242E] focus:outline-none min-h-[140px] bg-[#E6E6FA]/20"
                style={{ whiteSpace: 'pre-wrap' }}
              ></div>

              <div className="px-4 py-2 bg-gray-50 text-[15px] font-bold text-[#71808D] border-t border-gray-100 text-right">
                {jumlahKata} kata
              </div>
            </div>
          </div>

          {/* STATUS PUBLIKASI */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
            <label className="block text-[15px] font-bold text-[#000080]">
              Status Publikasi
            </label>
            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2.5 cursor-pointer text-[15px] font-bold text-[#17242E]">
                <input
                  type="radio"
                  name="status"
                  value="published"
                  checked={statusPublikasi === 'published'}
                  onChange={() => setStatusPublikasi('published')}
                  className="accent-[#000080] w-4 h-4 cursor-pointer"
                />
                Dipublikasikan (Dapat dilihat siswa)
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-[15px] font-bold text-[#17242E]">
                <input
                  type="radio"
                  name="status"
                  value="draft"
                  checked={statusPublikasi === 'draft'}
                  onChange={() => setStatusPublikasi('draft')}
                  className="accent-[#000080] w-4 h-4 cursor-pointer"
                />
                Draf (Disimpan sementara)
              </label>
            </div>
          </div>

          {isLinkMaterial ? (
            <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-2">
              <label className="block text-[15px] font-bold text-[#000080]">
                External URL <span className="text-[#E53935]">*</span>
              </label>
              <div className="relative">
                <ExternalLink
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#000080]"
                  size={18}
                />
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#000080]/15 bg-[#E6E6FA]/40 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
                  required
                />
              </div>
            </div>
          ) : (
          <>
          {/* LAMPIRAN SAAT INI (EXISTING FILES) */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
            <label className="block text-[15px] font-bold text-[#000080]">
              File Terlampir Saat Ini ({existingFiles.length})
            </label>
            {existingFiles.length === 0 ? (
              <p className="text-[15px] font-bold text-[#71808D] italic">Belum ada file terlampir.</p>
            ) : (
              <div className="space-y-2">
                {existingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center justify-between gap-3 p-3.5 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl text-[15px] font-bold"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2.5 bg-white text-[#000080] rounded-xl shrink-0">
                        <FileIcon size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#17242E] truncate">{file.file_name}</p>
                        <p className="text-[15px] font-bold text-[#71808D]">
                          {file.file_size ? formatFileSize(file.file_size) : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={deletingFileId === file.id}
                      onClick={() => handleDeleteExistingFile(file.id, file.file_name)}
                      className="p-2 text-[#E53935] hover:bg-[#FFF0F0] rounded-xl transition cursor-pointer flex items-center gap-1.5 text-[15px] font-bold shrink-0"
                      title="Hapus file ini"
                    >
                      <Trash2 size={16} />
                      {deletingFileId === file.id ? 'Menghapus...' : 'Hapus'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* UNGGAH LAMPIRAN BARU */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
            <label className="block text-[15px] font-bold text-[#000080]">
              Tambah Lampiran Baru (Opsional)
            </label>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.zip,.ppt,.pptx"
              onChange={(e) => {
                handleAddFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleAddFiles(e.dataTransfer.files);
              }}
              className={`border-2 border-dashed p-6 rounded-2xl text-center cursor-pointer transition ${
                isDragging
                  ? 'border-[#000080] bg-[#E6E6FA]/60'
                  : 'border-[#000080]/25 bg-[#E6E6FA]/30 hover:bg-[#E6E6FA]/50'
              }`}
            >
              <CloudUpload size={28} className="mx-auto text-[#000080] mb-2" />
              <p className="text-[15px] font-bold text-[#17242E]">
                Klik untuk mengunggah atau seret dan lepaskan file ke sini
              </p>
              <p className="text-[15px] font-bold text-[#71808D] mt-1">
                PDF, DOC, DOCX, ZIP, PPT, atau PPTX (maks. 5 MB/file, 5 file)
              </p>
            </div>

            {newFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                <p className="text-[15px] font-bold text-[#000080]">File baru yang akan diunggah:</p>
                {newFiles.map((file, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#E6E6FA]/50 border border-[#000080]/15 text-[15px] font-bold"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileIcon size={16} className="text-[#000080] shrink-0" />
                      <span className="font-bold text-[#17242E] truncate">{file.name}</span>
                      <span className="text-[#71808D] text-[15px] font-bold shrink-0">
                        ({formatFileSize(file.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNewFiles(newFiles.filter((_, i) => i !== idx))}
                      className="text-[#71808D] hover:text-[#E53935] p-1.5 cursor-pointer shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {fileError && <p className="text-[15px] font-bold text-[#E53935] mt-1">{fileError}</p>}
          </div>
          </>
          )}

          {/* TOMBOL AKSI */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onKembali}
              className="px-6 py-2.5 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold hover:bg-gray-200 hover:text-[#17242E] cursor-pointer transition"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-7 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Save size={16} />
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default EditFileGuru;