import React, { useRef, useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { handleCleanRichPaste } from '../../../utils/sanitizeHtml';
import {
  ArrowLeft,
  UploadCloud,
  File as FileIcon,
  X,
  Trash2,
  ExternalLink,
  Save,
  Loader2,
  AlertCircle,
  Bold,
  Italic,
  Underline,
  List,
} from 'lucide-react';

import SidebarGuru from './SidebarGuru'; // <--- Komponen Sidebar Terpisah
import TopbarGuru from './TopbarGuru';     // <--- Komponen Topbar Terpisah
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');
const BASE_URL = `${API_BASE_URL}/api/v1/b5`;

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 5;
const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx', '.zip', '.ppt', '.pptx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png', '.txt'];
const SUBMISSION_TYPES = ['pdf', 'doc', 'zip', 'pptx', 'video', 'jpg', 'catatan', 'png'];

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// Mengonversi string ISO ke tanggal (YYYY-MM-DD) dan waktu (HH:mm) zona Asia/Jakarta (WIB)
const parseIsoToWib = (isoString, defaultTime = '00:00') => {
  if (!isoString) return { date: '', time: defaultTime };
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return { date: '', time: defaultTime };

  try {
    const dateFormatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });

    const timeFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });

    return {
      date: dateFormatter.format(d),
      time: timeFormatter.format(d),
    };
  } catch (err) {
    console.error('Error parsing date to WIB:', err);
    return { date: '', time: defaultTime };
  }
};

const EditAssignmentGuru = ({ assignmentId, onKembali, onSaveSuccess, onKeProfil, onPilihNotif }) => {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [judul, setJudul] = useState('');
  const [instruksi, setInstruksi] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [allowLate, setAllowLate] = useState(false);
  const [submissionTypes, setSubmissionTypes] = useState(['pdf']);

  const toggleSubmissionType = (type) => {
    setSubmissionTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };
  const [sectionTitle, setSectionTitle] = useState('');
  const [courseMeta, setCourseMeta] = useState(null);

  // Lampiran tersimpan di database
  const [existingFiles, setExistingFiles] = useState([]);
  const [deletedFileIds, setDeletedFileIds] = useState([]);

  // Lampiran baru yang akan diunggah
  const [newFiles, setNewFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef(null);
  const editorRef = useRef(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // 1. Ambil data tugas berdasarkan ID dari database
  useEffect(() => {
    const fetchAssignment = async () => {
      if (!assignmentId) {
        setLoadError('ID Tugas tidak valid.');
        setLoading(false);
        return;
      }

      if (['1', '2', '3'].includes(String(assignmentId))) {
        setLoading(true);
        setLoadError('');
        const dummyJudul = (
          assignmentId === '1' ? 'Latihan Mandiri: Grafik Parabola' : 
          assignmentId === '2' ? 'Proyek Matematika: Analisis Data' : 
          'Tugas Trigonometri'
        );
        const dummyInstruksi = 'Contoh instruksi tugas untuk keperluan uji coba tampilan.';
        setJudul(dummyJudul);
        setInstruksi(dummyInstruksi);
        setStartDate('2026-01-20');
        setDeadlineDate('2026-01-27');
        setAllowLate(true);
        if (editorRef.current) {
          editorRef.current.innerHTML = dummyInstruksi;
        }
        setLoading(false);
        return; 
      }

      try {
        setLoading(true);
        setLoadError('');
        const res = await fetch(`${BASE_URL}/assignments/${assignmentId}`);
        const result = await res.json();

        if (!res.ok) {
          throw new Error(result.message || 'Gagal memuat data tugas.');
        }

        const data = result.data;
        if (data) {
          const loadedInstruksi = data.instructions || data.instruction || data.description || '';
          setJudul(data.title || '');
          setInstruksi(loadedInstruksi);
          setAllowLate(Boolean(data.allow_late_submission));
          const rawTypes = String(data.submission_type || 'pdf')
            .split(',')
            .map((t) => t.trim().toLowerCase())
            .filter((t) => SUBMISSION_TYPES.includes(t));
          setSubmissionTypes(rawTypes.length > 0 ? rawTypes : ['pdf']);
          setSectionTitle(data.section?.title || '');
          setCourseMeta({
            course_id: data.course_id || data.course?.id || null,
            course_name: data.course_name || data.course?.name || '',
            class_name: data.class_name || data.className || data.course?.class_name || '',
          });

          if (editorRef.current) {
            editorRef.current.innerHTML = loadedInstruksi;
          }

          // Parse start_at ke format YYYY-MM-DD dan HH:mm WIB
          const startWib = parseIsoToWib(data.start_at || data.start_date, '10:00');
          setStartDate(startWib.date);
          setStartTime(startWib.time);

          // Parse deadline ke format YYYY-MM-DD dan HH:mm WIB
          const deadlineWib = parseIsoToWib(data.deadline || data.deadline_raw, '23:59');
          setDeadlineDate(deadlineWib.date);
          setDeadlineTime(deadlineWib.time);

          // Lampiran yang sudah ada
          const files = data.assignment_files || data.files || [];
          setExistingFiles(files);
        }
      } catch (err) {
        console.error('Error fetching assignment for edit:', err);
        setLoadError(err.message || 'Terjadi kesalahan saat memuat tugas.');
      } finally {
        setLoading(false);
      }
    };

    fetchAssignment();
  }, [assignmentId]);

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

  // Handler menambahkan file baru
  const handleAddNewFiles = (fileList) => {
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

    const totalActiveFiles = existingFiles.length + newFiles.length + validFiles.length;
    if (totalActiveFiles > MAX_FILES) {
      errors.push(`Maksimal total ${MAX_FILES} file lampiran.`);
    }

    const remainingSlots = Math.max(0, MAX_FILES - existingFiles.length - newFiles.length);
    const filesToAdd = validFiles.slice(0, remainingSlots);

    setNewFiles((prev) => [...prev, ...filesToAdd]);
    setFileError(errors.join(' '));
  };

  // Hapus lampiran tersimpan
  const handleRemoveExistingFile = (fileId) => {
    setDeletedFileIds((prev) => [...prev, fileId]);
    setExistingFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  // Hapus lampiran baru yang belum disimpan
  const handleRemoveNewFile = (index) => {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Simpan perubahan ke backend
  const handleSimpanPerubahan = async (e) => {
    if (e) e.preventDefault();
    setSaveError('');

    if (!judul.trim()) {
      setSaveError('Judul tugas wajib diisi.');
      return;
    }
    if (!startDate) {
      setSaveError('Tanggal mulai wajib diisi.');
      return;
    }
    if (!deadlineDate) {
      setSaveError('Tanggal selesai/tenggat wajib diisi.');
      return;
    }

    setIsSaving(true);
    try {
      const formData = new FormData();
      formData.append('title', judul.trim());
      formData.append('instructions', instruksi.trim());
      formData.append('startDate', startDate);
      formData.append('startTime', startTime);
      formData.append('deadlineDate', deadlineDate);
      formData.append('deadlineTime', deadlineTime);
      formData.append('allowLateSubmission', allowLate ? 'true' : 'false');
      formData.append('submission_type', submissionTypes.length > 0 ? submissionTypes.join(',') : 'pdf');
      formData.append('deletedFileIds', JSON.stringify(deletedFileIds));

      newFiles.forEach((file) => {
        formData.append('files', file);
      });

      const res = await fetch(`${BASE_URL}/assignments/${assignmentId}`, {
        method: 'PUT',
        body: formData,
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.message || 'Gagal menyimpan perubahan tugas.');
      }

      if (onSaveSuccess) {
        onSaveSuccess(assignmentId, result.data);
      } else {
        onKembali();
      }
    } catch (err) {
      console.error('Error updating assignment:', err);
      setSaveError(err.message || 'Terjadi kesalahan saat menyimpan perubahan.');
    } finally {
      setIsSaving(false);
    }
  };

  const jumlahKataInstruksi = instruksi.trim()
    ? instruksi.replace(/<[^>]*>/g, '').trim().split(/\s+/).filter(Boolean).length
    : 0;

  if (loading) {
    return (
      <div
        className="flex items-center justify-center min-h-[500px] w-full text-[15px] font-bold text-[#71808D]"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <Loader2 className="w-8 h-8 animate-spin text-[#000080]" />
        <span className="ml-3">Memuat data tugas...</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        className="flex items-center justify-center min-h-[400px] w-full text-[15px] font-bold"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <div className="text-center p-6 bg-red-50 rounded-2xl border border-red-200 max-w-md">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <p className="text-[15px] font-bold text-red-700 mb-4">{loadError}</p>
          <button
            onClick={onKembali}
            className="px-5 py-2.5 bg-[#000080] text-white text-[15px] font-bold rounded-xl hover:bg-[#000060] transition cursor-pointer"
          >
            Kembali
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      {/* SIDEBAR TERPISAH */}
      <SidebarGuru 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda') onKembali();
        }} 
      />

      {/* MAIN CONTENT */}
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
          const tugasTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=tugas` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={tugasTabUrl}
              onBack={onKembali}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Tugas', to: tugasTabUrl },
                { label: 'Edit Tugas' },
              ]}
            />
          );
        })()}

        {/* TITLE */}
        <div className="mb-6">
          <h2 className="text-[28px] font-bold text-[#17242E]">Edit Tugas</h2>
          <p className="text-[16px] font-bold text-[#71808D] mt-1">
            Edit informasi tugas, instruksi, tenggat waktu pengumpulan, dan kelola file lampiran.
            {sectionTitle && <span className="font-bold text-[#000080]"> (Bab: {sectionTitle})</span>}
          </p>
        </div>

        {/* ERROR ALERT */}
        {saveError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-700 text-[15px] font-bold">
            <AlertCircle size={18} className="shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* FORM */}
        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6">
          {/* Judul Tugas */}
          <div>
            <label className="block text-[15px] font-bold text-[#000080] mb-2">
              Judul Tugas <span className="text-[#E53935]">*</span>
            </label>
            <input
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Masukkan judul tugas..."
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

          {/* Tanggal & Waktu Mulai dan Selesai (WIB) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-1.5">
                TANGGAL MULAI <span className="text-[#E53935]">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-1.5">
                WAKTU MULAI (WIB)
              </label>
              <div className="relative">
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-1.5">
                TANGGAL SELESAI <span className="text-[#E53935]">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-1.5">
                WAKTU SELESAI (WIB)
              </label>
              <div className="relative">
                <input
                  type="time"
                  value={deadlineTime}
                  onChange={(e) => setDeadlineTime(e.target.value)}
                  className="w-full px-3 py-2.5 bg-[#E6E6FA]/40 rounded-xl text-[15px] font-bold text-[#17242E] border border-[#000080]/15 focus:outline-none focus:ring-1 focus:ring-[#000080]"
                />
              </div>
            </div>
          </div>

          {/* Opsi Pengumpulan Terlambat */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAllowLate((v) => !v)}
              className={`w-12 h-7 rounded-full transition-colors relative cursor-pointer ${
                allowLate ? 'bg-[#000080]' : 'bg-gray-200'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transform transition-transform ${
                  allowLate ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <label
              onClick={() => setAllowLate((v) => !v)}
              className="text-[15px] font-bold text-[#17242E] cursor-pointer"
            >
              Izinkan Pengumpulan Terlambat
            </label>
          </div>

          {/* LAMPIRAN TERSIMPAN (EXISTING FILES) */}
          {existingFiles.length > 0 && (
            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-2">
                LAMPIRAN TERSIMPAN ({existingFiles.length})
              </label>
              <div className="space-y-2">
                {existingFiles.map((file) => (
                  <div
                    key={file.id}
                    className="bg-[#E6E6FA]/50 border border-[#000080]/15 p-3.5 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-4">
                      <FileIcon size={18} className="text-[#000080] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[15px] font-bold text-[#17242E] truncate block">
                          {file.file_name}
                        </span>
                        {file.file_size && (
                          <span className="text-[15px] font-bold text-[#71808D]">
                            {formatFileSize(file.file_size)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {file.signed_url || file.file_url ? (
                        <a
                          href={file.signed_url || file.file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 text-[#000080] hover:bg-[#E6E6FA] rounded-lg transition"
                          title="Lihat / Unduh File"
                        >
                          <ExternalLink size={16} />
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleRemoveExistingFile(file.id)}
                        className="p-2 text-[#71808D] hover:text-[#E53935] hover:bg-[#FFF0F0] rounded-lg transition cursor-pointer"
                        title="Hapus Lampiran Ini"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* UPLOAD LAMPIRAN BARU */}
          <div>
            <label className="block text-[15px] font-bold text-[#000080] mb-2">
              TAMBAH LAMPIRAN BARU (OPSIONAL)
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleAddNewFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed p-6 rounded-2xl text-center cursor-pointer transition ${
                isDragging
                  ? 'border-[#000080] bg-[#E6E6FA]/60'
                  : 'border-[#000080]/25 bg-[#E6E6FA]/30 hover:bg-[#E6E6FA]/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ALLOWED_EXTENSIONS.join(',')}
                className="hidden"
                onChange={(e) => handleAddNewFiles(e.target.files)}
              />
              <UploadCloud size={28} className="mx-auto text-[#000080] mb-2" />
              <p className="text-[15px] font-bold text-[#17242E]">
                Klik untuk mengunggah atau seret dan lepaskan file ke sini
              </p>
              <p className="text-[15px] font-bold text-[#71808D] mt-1">
                PDF, DOC, ZIP, atau PPTX (maks. 5 MB)
              </p>
            </div>

            {fileError && <p className="text-[15px] font-bold text-[#E53935] mt-2">{fileError}</p>}

            {/* List File Baru */}
            {newFiles.length > 0 && (
              <div className="mt-3 space-y-2">
                {newFiles.map((file, idx) => (
                  <div
                    key={idx}
                    className="bg-[#E6E6FA]/50 border border-[#000080]/15 p-3 rounded-xl flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-4">
                      <FileIcon size={16} className="text-[#000080] shrink-0" />
                      <span className="text-[15px] font-bold text-[#17242E] truncate">
                        {file.name}
                      </span>
                      <span className="text-[15px] font-bold text-[#71808D] shrink-0">
                        ({formatFileSize(file.size)})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveNewFile(idx)}
                      className="p-1.5 text-[#71808D] hover:text-[#E53935] transition cursor-pointer shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Jenis Pengumpulan */}
          <div>
            <label className="block text-[15px] font-bold text-[#000080] mb-2">Jenis Pengumpulan</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[15px] text-[#17242E] font-bold">
              {SUBMISSION_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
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

          {/* TOMBOL AKSI */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={onKembali}
              disabled={isSaving}
              className="px-6 py-2.5 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold hover:bg-gray-200 hover:text-[#17242E] cursor-pointer transition disabled:opacity-50"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={handleSimpanPerubahan}
              disabled={isSaving}
              className="px-7 py-2.5 bg-[#000080] text-white rounded-xl text-[15px] font-bold hover:bg-[#000060] cursor-pointer transition shadow-xs flex items-center gap-2 disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save size={16} />
                  <span>Simpan Perubahan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default EditAssignmentGuru;