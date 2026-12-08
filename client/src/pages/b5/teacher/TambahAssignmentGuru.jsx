import React, { useRef, useState } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { handleCleanRichPaste } from '../../../utils/sanitizeHtml';
import { 
  UploadCloud, File as FileIcon, X, 
  Bold, Italic, Underline, List 
} from 'lucide-react';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');
const BASE_URL = `${API_BASE_URL}/api/v1/b5`;

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 5;
const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.zip', '.ppt', '.pptx'];

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const SUBMISSION_TYPES = ['pdf', 'doc', 'zip', 'pptx', 'video', 'jpg', 'catatan', 'png'];

const TambahAssignmentGuru = ({ onKembali, onSaveSuccess, sectionId, courseId }) => {
  const [judul, setJudul] = useState('');
  const [instruksi, setInstruksi] = useState('');

  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [allowLate, setAllowLate] = useState(false);
  const [submissionTypes, setSubmissionTypes] = useState(['pdf']);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // State untuk Lampiran File Tugas
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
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

    const textToInsert = `\n• ${selection.toString() || 'Poin daftar'}`;
    range.deleteContents();
    const textNode = document.createTextNode(textToInsert);
    range.insertNode(textNode);
    
    setInstruksi(editor.innerHTML);
  };

  const handleAddFiles = (fileList) => {
    const incomingFiles = Array.from(fileList || []);
    if (incomingFiles.length === 0) return;

    const validFiles = [];
    const errors = [];

    incomingFiles.forEach((file) => {
      const extension = `.${file.name.split('.').pop()}`.toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name}: format tidak didukung.`);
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
      const exists = mergedFiles.some((f) => f.name === file.name && f.size === file.size);
      if (!exists) mergedFiles.push(file);
    });

    if (mergedFiles.length > MAX_FILES) {
      errors.push(`Maksimal ${MAX_FILES} file.`);
    }

    setSelectedFiles(mergedFiles.slice(0, MAX_FILES));
    setFileError(errors.join(' '));
  };

  const toggleSubmissionType = (type) => {
    setSubmissionTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleSimpanTugas = async () => {
    setSaveError('');

    if (!sectionId) {
      setSaveError('Konteks Section tujuan tidak ditemukan. Tambah tugas melalui tombol Tambah Aktivitas pada bab di halaman kelas.');
      return;
    }
    if (!judul.trim()) {
      setSaveError('Judul tugas wajib diisi.');
      return;
    }
    if (!startDate) {
      setSaveError('Tanggal mulai wajib diisi.');
      return;
    }
    if (!deadlineDate) {
      setSaveError('Tanggal selesai wajib diisi.');
      return;
    }

    const formData = new FormData();
    formData.append('section_id', sectionId);
    if (courseId) formData.append('course_id', courseId);
    formData.append('title', judul.trim());
    if (instruksi.trim()) formData.append('instructions', instruksi.trim());
    formData.append('start_date', startDate);
    formData.append('start_time', startTime);
    formData.append('deadline_date', deadlineDate);
    formData.append('deadline_time', deadlineTime);
    formData.append('submission_type', submissionTypes.length > 0 ? submissionTypes.join(',') : 'file');
    formData.append('allow_late_submission', allowLate ? 'true' : 'false');

    selectedFiles.forEach((file) => {
      formData.append('files', file);
    });

    setIsSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/assignments`, {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.message || 'Gagal menyimpan tugas.');
      }

      const newId = result.data?.id;
      if (onSaveSuccess) {
        onSaveSuccess(newId, result.data);
      } else {
        onKembali();
      }
    } catch (err) {
      console.error('Error menyimpan tugas:', err);
      setSaveError(err.message || 'Terjadi kesalahan saat menyimpan tugas.');
    } finally {
      setIsSaving(false);
    }
  };

  const jumlahKataInstruksi = instruksi.trim()
    ? instruksi.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div
      className="w-full text-[15px] font-bold text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <div className="mb-6">
        <h2 className="text-[28px] font-bold text-[#17242E]">Tambah Tugas</h2>
        <p className="text-[16px] font-bold text-[#71808D] mt-1">Isi detail di bawah ini untuk membuat tugas baru.</p>
      </div>

      {saveError && (
        <div className="mb-4 p-3.5 bg-red-50 border border-red-200 text-red-600 rounded-xl text-[15px] font-bold">
          {saveError}
        </div>
      )}

      <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6">
        {/* Judul Tugas */}
        <div>
          <label className="block text-[15px] font-bold text-[#000080] mb-2">
            Judul Tugas <span className="text-[#E53935]">*</span>
          </label>
          <input 
            type="text" 
            placeholder="Contoh: Latihan Mandiri: Grafik Parabola"
            value={judul} 
            onChange={(e) => setJudul(e.target.value)} 
            className="w-full px-4 py-3 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]" 
          />
        </div>

        {/* Instruksi dengan Editor Interaktif */}
        <div>
          <label className="block text-[15px] font-bold text-[#000080] mb-2">Instruksi</label>
          <div className="border border-[#000080]/15 rounded-xl overflow-hidden bg-white">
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
              onPaste={(e) => handleCleanRichPaste(e, editorRef.current, setInstruksi)}
              onInput={(e) => setInstruksi(e.currentTarget.innerHTML || '')}
              className="w-full p-4 text-[15px] font-bold text-[#17242E] focus:outline-none min-h-[120px] bg-[#E6E6FA]/20"
              style={{ whiteSpace: 'pre-wrap' }}
            ></div>

            <div className="px-4 py-2 bg-gray-50 text-[15px] font-bold text-[#71808D] border-t border-gray-100 text-right">
              {jumlahKataInstruksi} kata
            </div>
          </div>
        </div>

        {/* Tanggal & Waktu */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          <div className="min-w-0">
            <label className="block text-[15px] font-bold text-[#000080] mb-1.5 leading-snug">
              TANGGAL MULAI <span className="text-[#E53935]">*</span>
            </label>
            <input 
              type="date" 
              value={startDate} 
              onChange={(e) => setStartDate(e.target.value)} 
              className="w-full h-[42px] px-3 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080] cursor-pointer" 
            />
          </div>
          <div className="min-w-0">
            <label className="block text-[15px] font-bold text-[#000080] mb-1.5 leading-snug">
              WAKTU MULAI
            </label>
            <input 
              type="time" 
              value={startTime} 
              onChange={(e) => setStartTime(e.target.value)} 
              className="w-full h-[42px] px-3 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080] cursor-pointer" 
            />
          </div>
          <div className="min-w-0">
            <label className="block text-[15px] font-bold text-[#000080] mb-1.5 leading-snug">
              TANGGAL SELESAI (TENGGAT) <span className="text-[#E53935]">*</span>
            </label>
            <input 
              type="date" 
              value={deadlineDate} 
              onChange={(e) => setDeadlineDate(e.target.value)} 
              className="w-full h-[42px] px-3 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080] cursor-pointer" 
            />
          </div>
          <div className="min-w-0">
            <label className="block text-[15px] font-bold text-[#000080] mb-1.5 leading-snug">
              WAKTU SELESAI
            </label>
            <input 
              type="time" 
              value={deadlineTime} 
              onChange={(e) => setDeadlineTime(e.target.value)} 
              className="w-full h-[42px] px-3 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080] cursor-pointer" 
            />
          </div>
        </div>

        {/* Izinkan Pengumpulan Terlambat */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAllowLate((v) => !v)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer shrink-0 ${
              allowLate ? 'bg-[#000080]' : 'bg-gray-200'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                allowLate ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
          <label className="text-[15px] font-bold text-[#17242E] cursor-pointer select-none" onClick={() => setAllowLate((v) => !v)}>
            Izinkan Pengumpulan Terlambat
          </label>
        </div>

        {/* Lampiran */}
        <div>
          <label className="block text-[15px] font-bold text-[#000080] mb-2">Lampiran (Opsional)</label>
           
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
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleAddFiles(e.dataTransfer.files); }}
            className={`border-2 border-dashed p-6 rounded-2xl text-center cursor-pointer transition ${
              isDragging ? 'border-[#000080] bg-[#E6E6FA]/60' : 'border-[#000080]/25 bg-[#E6E6FA]/30 hover:bg-[#E6E6FA]/50'
            }`}
          >
            <UploadCloud size={28} className="mx-auto text-[#000080] mb-2" />
            <p className="text-[15px] font-bold text-[#17242E]">Klik untuk mengunggah atau seret dan lepaskan file ke sini</p>
            <p className="text-[15px] font-bold text-[#71808D] mt-1">PDF, DOC, ZIP, atau PPTX (maks. 5 MB)</p>
          </div>

          {selectedFiles.length > 0 && (
            <div className="mt-3 space-y-2">
              {selectedFiles.map((file, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#E6E6FA]/50 border border-[#000080]/15 text-[15px] font-bold">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileIcon size={16} className="text-[#000080] shrink-0" />
                    <span className="font-bold text-[#17242E] truncate">{file.name}</span>
                    <span className="text-[#71808D] text-[15px] font-bold shrink-0">({formatFileSize(file.size)})</span>
                  </div>
                  <button 
                    type="button"
                    onClick={() => setSelectedFiles(selectedFiles.filter((_, i) => i !== idx))}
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

        {/* Jenis Pengumpulan */}
        <div>
          <label className="block text-[15px] font-bold text-[#000080] mb-2">Jenis Pengumpulan</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[15px] text-[#17242E] font-bold">
            {SUBMISSION_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2.5 cursor-pointer">
                <input 
                  type="checkbox" 
                  checked={submissionTypes.includes(type)} 
                  onChange={() => toggleSubmissionType(type)} 
                  className="accent-[#000080] w-4 h-4 cursor-pointer" 
                />
                {type.toUpperCase()}
              </label>
            ))}
          </div>
        </div>

        {/* Tombol Aksi */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
          <button 
            type="button"
            onClick={onKembali}
            className="px-6 py-2.5 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold hover:bg-gray-200 hover:text-[#17242E] cursor-pointer transition"
          >
            Batal
          </button>
           
          <button 
            type="button"
            onClick={handleSimpanTugas}
            disabled={isSaving}
            className="px-7 py-2.5 bg-[#000080] text-white rounded-xl text-[15px] font-bold hover:bg-[#000060] cursor-pointer transition shadow-xs disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSaving ? 'Menyimpan...' : 'Simpan Tugas'}
          </button>
        </div>

      </div>
    </div>
  );
};

export default TambahAssignmentGuru;