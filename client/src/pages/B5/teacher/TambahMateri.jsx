import React, { useRef, useState } from 'react';
import {
  CloudUpload,
  Bold,
  Italic,
  Underline,
  Heading1,
  List,
  X,
  File as FileIcon,
} from 'lucide-react';

import SidebarGuru from './SidebarGuru';

const rawApiUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 5;

const ALLOWED_EXTENSIONS = [
  '.pdf', '.doc', '.docx', '.zip', '.ppt', '.pptx',
];

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TambahMateri = ({
  onKembali,
  onSaveSuccess,
  sectionId,
  sectionTitle,
}) => {
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [statusPublikasi, setStatusPublikasi] = useState('published');

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fileError, setFileError] = useState('');

  const fileInputRef = useRef(null);
  const editorRef = useRef(null);

  // Fungsi khusus untuk menyisipkan bullet point dengan aman ke contentEditable
  const handleInsertBullet = () => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus();
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0);

    const textToInsert = `\n• ${selection.toString()}`;
    range.deleteContents();
    const textNode = document.createTextNode(textToInsert);
    range.insertNode(textNode);
    
    setDeskripsi(editor.innerHTML);
  };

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

    const mergedFiles = [...selectedFiles];
    validFiles.forEach((file) => {
      const alreadyAdded = mergedFiles.some((existingFile) => (
        existingFile.name === file.name &&
        existingFile.size === file.size &&
        existingFile.lastModified === file.lastModified
      ));
      if (!alreadyAdded) {
        mergedFiles.push(file);
      }
    });

    if (mergedFiles.length > MAX_FILES) {
      errors.push(`Maksimal ${MAX_FILES} file dapat diunggah.`);
    }

    setSelectedFiles(mergedFiles.slice(0, MAX_FILES));
    setFileError(errors.join(' '));
  };

  const handleFileInputChange = (event) => {
    handleAddFiles(event.target.files);
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    handleAddFiles(event.dataTransfer.files);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!sectionId) {
      setFormError('Section tujuan belum dipilih.');
      return;
    }
    if (!judul.trim()) {
      setFormError('Judul materi wajib diisi.');
      return;
    }
    if (selectedFiles.length === 0) {
      setFormError('Pilih minimal satu file materi.');
      return;
    }

    const formData = new FormData();
    formData.append('section_id', sectionId);
    formData.append('title', judul.trim());
    formData.append('description', deskripsi.trim());
    formData.append('status', statusPublikasi);

    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });

    try {
      setIsSubmitting(true);
      const response = await fetch(
        `${API_BASE_URL}/api/v1/b5/materials`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.message ||
          `Gagal menyimpan materi (HTTP ${response.status}).`
        );
      }

      if (onSaveSuccess) {
        onSaveSuccess(result.data.id, result.data);
      } else if (onKembali) {
        onKembali();
      }
    } catch (error) {
      console.error('Gagal menyimpan materi:', error);
      setFormError(error.message || 'Terjadi kesalahan saat menyimpan materi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const jumlahKata = deskripsi.trim()
    ? deskripsi.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="flex min-h-screen bg-white font-sans text-[#17242E] w-full relative">
      <SidebarGuru 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda' && onKembali) onKembali();
        }} 
      />

      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,136,168,0.12)] border-l border-[#DDF6F9]">
        <div className="mb-4">
          <p className="text-[11px] text-[#71808D]">
            BERANDA &nbsp;/&nbsp; KELAS 10 &nbsp;/&nbsp;
            <span className="font-bold text-[#17242E]">
              {sectionTitle || 'MATEMATIKA X A'}
            </span>
          </p>
        </div>

        <div className="mb-6">
          <h2 className="text-2xl font-bold text-[#17242E]">Tambah Materi</h2>
          <p className="text-xs text-[#71808D] mt-1">
            Buat materi pembelajaran baru untuk diakses oleh siswa.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white p-8 rounded-3xl border border-gray-200 shadow-2xs space-y-6 w-full max-w-4xl"
        >
          <div>
            <label
              htmlFor="material-title"
              className="block text-xs font-bold text-[#17242E] mb-2"
            >
              Judul Materi
            </label>
            <input
              id="material-title"
              type="text"
              maxLength={255}
              placeholder="Masukkan judul materi..."
              value={judul}
              onChange={(event) => setJudul(event.target.value)}
              className="w-full px-4 py-3 rounded-2xl border border-cyan-100 bg-[#E0F7FA]/20 text-xs text-[#17242E] focus:outline-none focus:border-[#0088A8]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="material-description"
              className="block text-xs font-bold text-[#17242E] mb-2"
            >
              Deskripsi
            </label>

            <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white">
              {/* Toolbar dengan execCommand original untuk Bold & Italic, plus tombol Bullet */}
              <div className="bg-[#F8FAFC] border-b border-gray-200 px-3 py-2 flex flex-wrap items-center gap-2 text-gray-600 text-xs">
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('bold', false, null)} 
                  className="p-1.5 hover:bg-gray-200 rounded cursor-pointer" 
                  title="Tebal"
                >
                  <Bold size={14} />
                </button>
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('italic', false, null)} 
                  className="p-1.5 hover:bg-gray-200 rounded cursor-pointer" 
                  title="Miring"
                >
                  <Italic size={14} />
                </button>
                <button 
                  type="button" 
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => document.execCommand('underline', false, null)} 
                  className="p-1.5 hover:bg-gray-200 rounded cursor-pointer" 
                  title="Garis Bawah"
                >
                  <Underline size={14} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleInsertBullet}
                  className="p-1.5 hover:bg-gray-200 rounded cursor-pointer flex items-center gap-1"
                  title="Tambah Bullet Point"
                >
                  <List size={14} /> <span className="text-[10px]"></span>
                </button>
              </div>

              <div
                ref={editorRef}
                contentEditable="true"
                onInput={(e) => setDeskripsi(e.currentTarget.innerHTML || '')}
                className="w-full p-4 text-xs text-[#17242E] focus:outline-none min-h-[120px] bg-[#E0F7FA]/10"
                style={{ whiteSpace: 'pre-wrap' }}
              ></div>

              <div className="px-4 py-2 bg-gray-50 text-[10px] text-gray-400 border-t border-gray-100 text-right">
                {jumlahKata} kata
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#17242E] mb-2">
              Unggah File Materi
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.zip,.ppt,.pptx"
              multiple
              onChange={handleFileInputChange}
              className="hidden"
            />
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setIsDragging(false);
                }
              }}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition cursor-pointer flex flex-col items-center justify-center ${
                isDragging
                  ? 'border-[#0088A8] bg-[#E0F7FA]/70'
                  : 'border-cyan-200 bg-[#E0F7FA]/20 hover:bg-[#E0F7FA]/40'
              }`}
            >
              <div className="w-12 h-12 rounded-full bg-[#0088A8]/10 text-[#0088A8] flex items-center justify-center mb-3">
                <CloudUpload size={24} />
              </div>
              <p className="text-xs font-bold text-[#17242E]">
                {isDragging
                  ? 'Lepaskan file di sini'
                  : 'Klik untuk mengunggah atau seret dan lepaskan file ke sini'}
              </p>
              <p className="text-[10px] text-[#71808D] mt-1">
                PDF, DOC, DOCX, ZIP, PPT, atau PPTX (maks. 5 MB/file, 5 file)
              </p>
            </div>

            {selectedFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${file.lastModified}-${index}`}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#E0F7FA]/50 border border-cyan-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-[#0088A8]/10 text-[#0088A8] flex items-center justify-center shrink-0">
                        <FileIcon size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#17242E] truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-[#71808D]">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFiles((currentFiles) =>
                          currentFiles.filter((_, fileIndex) => fileIndex !== index)
                        );
                        setFileError('');
                      }}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 cursor-pointer shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {fileError && (
              <p className="text-xs text-red-600 mt-2">{fileError}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#17242E] mb-2">
              Status Publikasi
            </label>
            <div className="flex items-center gap-6 text-xs font-medium text-[#17242E]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="published"
                  checked={statusPublikasi === 'published'}
                  onChange={() => setStatusPublikasi('published')}
                  className="accent-[#0088A8]"
                />
                Publikasi Langsung
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
                  value="draft"
                  checked={statusPublikasi === 'draft'}
                  onChange={() => setStatusPublikasi('draft')}
                  className="accent-[#0088A8]"
                />
                Simpan sebagai Draf
              </label>
            </div>
          </div>

          {formError && (
            <div className="p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onKembali}
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-gray-100 text-gray-600 rounded-xl text-xs font-bold hover:bg-gray-200 cursor-pointer transition disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !sectionId}
              className="px-7 py-2.5 bg-[#054C5A] text-white rounded-xl text-xs font-bold hover:bg-[#033742] cursor-pointer transition shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default TambahMateri;