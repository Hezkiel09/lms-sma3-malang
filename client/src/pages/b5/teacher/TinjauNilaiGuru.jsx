import React, { useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { 
  FileText, Download, 
  ArrowLeft, ChevronLeft, ChevronRight, UploadCloud, 
  History, PenTool, Loader2, CheckCircle, X 
} from 'lucide-react';
import PdfAnnotatorModal from '../../../components/B5/PdfAnnotatorModal';
import ErrorBoundary from '../../../components/B5/ErrorBoundary';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';
import ToastB5 from '../../../components/B5/ToastB5';

// ==========================================
// HALAMAN TINJAU & NILAI GURU (UC-07)
// ==========================================
const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const TinjauNilaiGuru = ({ studentData, courseId: propCourseId, courseName: propCourseName, tingkatKelas: propTingkatKelas, onKembali, onSimpanSukses }) => {
  // State untuk input nilai, feedback, dan file koreksi
  const [nilai, setNilai] = useState(studentData?.score ?? '');
  const [feedback, setFeedback] = useState(studentData?.feedback || '');
  const [fileKoreksi, setFileKoreksi] = useState(null);
  const [fileError, setFileError] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  // State detail submission dari backend (memastikan signed_url & file_type tersedia)
  const [submissionDetail, setSubmissionDetail] = useState(null);

  // State modal PDF Annotator
  const [isAnnotatorOpen, setIsAnnotatorOpen] = useState(false);
  const [annotatorPdfBytes, setAnnotatorPdfBytes] = useState(null);
  const [annotatorFileName, setAnnotatorFileName] = useState('dokumen.pdf');
  const [loadingPdfBuffer, setLoadingPdfBuffer] = useState(false);

  const subIdForFetch = studentData?.submission_id || studentData?.id;
  useEffect(() => {
    const isUuid =
      typeof subIdForFetch === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subIdForFetch);
    if (!isUuid) return;

    let cancelled = false;
    const fetchDetail = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subIdForFetch}`);
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && json?.data) {
          setSubmissionDetail(json.data);
        }
      } catch (err) {
        console.warn('[TinjauNilaiGuru] Gagal mengambil detail submission:', err);
      }
    };
    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [subIdForFetch]);

  const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

  const handleFileKoreksiChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      const ukuranMb = (selectedFile.size / (1024 * 1024)).toFixed(2);
      setFileKoreksi(null);
      setFileError(`Ukuran file (${ukuranMb} MB) melebihi batas maksimal 5 MB. Silakan pilih file yang lebih kecil.`);
      e.target.value = '';
      return;
    }

    setFileError('');
    setFileKoreksi(selectedFile);
  };

  const primarySubFile = submissionDetail?.files?.[0] || null;

  // Data default dengan pengaman jika studentData kosong
  const currentStudent = {
    id: studentData?.id || studentData?.submission_id,
    submission_id: studentData?.submission_id || studentData?.id,
    name: submissionDetail?.student?.name || studentData?.nama || studentData?.name || "Dedi Kurniawan",
    nis: submissionDetail?.student?.nis || studentData?.nis || "0012345",
    kelas: submissionDetail?.student?.class_name || studentData?.kelas || "X - A",
    tugas: submissionDetail?.assignment?.title || studentData?.asesmen || "Latihan Mandiri: Grafik Parabola",
    waktuPengumpulan:
      studentData?.dikumpulkan && studentData?.dikumpulkan !== '--'
        ? studentData.dikumpulkan
        : 'Belum mengumpulkan',
    status: submissionDetail?.status || studentData?.status || "DISERAHKAN",
    fileName:
      primarySubFile?.file_name ||
      studentData?.fileName ||
      studentData?.file ||
      "Tugas_Grafikparabola_dedi_kurniawan.pdf",
    fileSize: primarySubFile?.file_size_formatted || studentData?.fileSize || "2.4 MB",
    fileType: primarySubFile?.file_type || studentData?.fileType || "",
    fileUrl: primarySubFile?.signed_url || studentData?.fileUrl || "",
    files: submissionDetail?.files || studentData?.files || [],
    score: studentData?.score ?? null,
    feedback: studentData?.feedback || "",
    fileKoreksiName: studentData?.fileKoreksiName || null,
    fileKoreksiUrl: studentData?.fileKoreksiUrl || null,
  };

  const isPdfFile = (fileObj) => {
    const fType = String(fileObj?.file_type || fileObj?.fileType || '').toLowerCase();
    const fName = String(fileObj?.file_name || fileObj?.fileName || '').toLowerCase();
    return fType === 'application/pdf' || fName.endsWith('.pdf');
  };

  const handleOpenAnnotator = async (url, fName) => {
    if (!url) {
      setToast({ message: 'URL berkas PDF belum tersedia.', type: 'error' });
      return;
    }
    try {
      setLoadingPdfBuffer(true);
      const res = await fetch(url);
      if (!res.ok) throw new Error('Gagal mengunduh berkas PDF.');
      const buffer = await res.arrayBuffer();
      setAnnotatorPdfBytes(new Uint8Array(buffer));
      setAnnotatorFileName(fName || 'dokumen.pdf');
      setIsAnnotatorOpen(true);
    } catch (err) {
      console.error('[TinjauNilaiGuru] Gagal membuka annotator:', err);
      setToast({ message: err.message || 'Gagal membuka editor PDF.', type: 'error' });
    } finally {
      setLoadingPdfBuffer(false);
    }
  };

  const handleSimpanNilai = async (e) => {
    e.preventDefault();

    if (fileError) {
      setToast({ message: fileError, type: 'error' });
      return;
    }

    const nilaiAngka = Number(nilai);

    if (
      nilai === '' ||
      !Number.isFinite(nilaiAngka) ||
      nilaiAngka < 0 ||
      nilaiAngka > 100
    ) {
      setToast({ message: 'Masukkan nilai yang valid antara 0 sampai 100.', type: 'error' });
      return;
    }

    const subId = currentStudent.submission_id;
    const isUuid = typeof subId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subId);

    if (isUuid) {
      try {
        setLoading(true);
        let res;
        if (fileKoreksi) {
          const formData = new FormData();
          formData.append('score', String(nilaiAngka));
          if (feedback) formData.append('feedback', feedback);
          formData.append('files', fileKoreksi);
          res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subId}/grade`, {
            method: 'PUT',
            body: formData,
          });
        } else {
          res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subId}/grade`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ score: nilaiAngka, feedback }),
          });
        }

        const json = await res.json();
        if (!res.ok) {
          setToast({ message: json.message || 'Gagal menyimpan nilai.', type: 'error' });
          setLoading(false);
          return;
        }

        setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
        if (onSimpanSukses) {
          onSimpanSukses(json.data);
        }
      } catch (err) {
        console.error('Error saat menyimpan nilai:', err);
        setToast({ message: 'Terjadi kesalahan koneksi saat menyimpan nilai.', type: 'error' });
      } finally {
        setLoading(false);
      }
    } else {
      // Fallback jika menggunakan data lokal
      const dataNilai = {
        ...currentStudent,
        score: nilaiAngka,
        feedback: feedback,
        status: "SUDAH DINILAI",
        fileKoreksiName: fileKoreksi ? fileKoreksi.name : currentStudent.fileKoreksiName,
      };

      setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
      if (onSimpanSukses) {
        onSimpanSukses(dataNilai);
      }
    }
  };

  const handleDownload = () => {
    if (!currentStudent.fileUrl) {
      setToast({ message: 'File siswa belum terhubung dengan URL unduhan.', type: 'error' });
      return;
    }
    const link = document.createElement("a");
    link.href = currentStudent.fileUrl;
    link.download = currentStudent.fileName;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <ErrorBoundary onReset={onKembali}>
      <div
        className="w-full text-[#17242E] text-[16px] font-bold"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* BREADCRUMB */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {(() => {
          const activeCourseId =
            propCourseId ||
            submissionDetail?.course_id ||
            submissionDetail?.assignment?.course_id ||
            studentData?.course_id ||
            localStorage.getItem('teacher_active_course_id');
          let savedCourseName = '';
          try {
            const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
            if (saved && (!activeCourseId || saved.id === activeCourseId)) {
              savedCourseName = saved.nama || saved.title || '';
            }
          } catch { /* ignore */ }
          const courseLabel =
            propCourseName ||
            submissionDetail?.course_name ||
            studentData?.course_name ||
            savedCourseName ||
            'Mata Pelajaran';
          const tingkat = getTeacherGradeLevel(
            courseLabel || submissionDetail?.class_name || currentStudent.kelas,
            propTingkatKelas
          );
          const kelasListUrl = `/kelas/${tingkat}`;
          const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
          const nilaiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=nilai` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={nilaiTabUrl}
              onBack={onKembali}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Nilai', ...(onKembali ? { onClick: onKembali } : { to: nilaiTabUrl }) },
                { label: currentStudent.name ? `Tinjau Nilai (${currentStudent.name})` : 'Tinjau & Nilai' },
              ]}
            />
          );
        })()}

        {/* TOMBOL NAVIGASI SEBELUMNYA / BERIKUTNYA */}
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setToast({ message: 'Fitur navigasi antar siswa tersedia saat daftar siswa aktif.', type: 'error' })}
            className="px-4 py-2 rounded-full border border-[#000080]/20 text-[15px] font-bold text-[#000080] hover:bg-[#E6E6FA] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <ChevronLeft size={16} /> Sebelumnya
          </button>
          <button 
            onClick={() => setToast({ message: 'Fitur navigasi antar siswa tersedia saat daftar siswa aktif.', type: 'error' })}
            className="px-4 py-2 rounded-full border border-[#000080]/20 text-[15px] font-bold text-[#000080] hover:bg-[#E6E6FA] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            Berikutnya <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* HEADER JUDUL */}
      <div className="mb-6">
        <h1 className="text-[28px] font-bold text-[#17242E]">Tinjau &amp; Nilai Pengumpulan</h1>
        <p className="text-[16px] font-bold text-[#71808D] mt-1">Tinjau jawaban atau file siswa, berikan umpan balik, masukkan nilai, lalu simpan penilaian.</p>
      </div>

      {/* KONTEN UTAMA: GRID 2 KOLOM */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* KOLOM KIRI (2 Kolom span) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* CARD INFORMASI SISWA & PENGUMPULAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] relative flex items-start justify-between gap-4">
            
            {/* KIRI: AVATAR & DETAIL LENGKAP SISWA */}
            <div className="flex items-start gap-5 min-w-0">
              <div className="w-14 h-14 rounded-full bg-[#E6E6FA] border border-[#000080]/15 text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[18px] font-bold">{currentStudent?.name ? currentStudent.name.charAt(0) : 'D'}</span>
              </div>
              
              <div className="space-y-4 min-w-0">
                <div>
                  <h2 className="text-[18px] font-bold text-[#000080]">{currentStudent.name}</h2>
                  <p className="text-[15px] font-bold text-[#17242E] mt-0.5">NIS: {currentStudent.nis}</p>
                </div>

                {/* DETAIL INFORMASI: KELAS, TUGAS, WAKTU PENGUMPULAN */}
                <div className="flex flex-wrap items-start gap-10 text-[15px]">
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">KELAS</p>
                    <p className="font-bold text-[#17242E]">{currentStudent.kelas}</p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">TUGAS</p>
                    <p className="font-bold text-[#17242E]">{currentStudent.tugas}</p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">WAKTU PENGUMPULAN</p>
                    <p className="font-bold text-[#17242E]">{currentStudent.waktuPengumpulan}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* BADGE STATUS DI KANAN ATAS */}
            <div className="shrink-0">
              <span className={`px-4 py-1.5 rounded-full text-white text-[15px] font-bold tracking-wider inline-block whitespace-nowrap ${
                currentStudent.status === 'SUDAH DINILAI' || currentStudent.status === 'Sudah dinilai' ? 'bg-[#10B981]' : 
                currentStudent.status === 'TERLAMBAT' || currentStudent.status === 'Terlambat' ? 'bg-orange-500' : 'bg-[#000080]'
              }`}>
                {String(currentStudent.status).toUpperCase()}
              </span>
            </div>

          </div>

          {/* CARD FILE YANG DIKUMPULKAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">File yang Dikumpulkan</h3>
              <span className="text-[15px] font-bold text-[#71808D]">
                {currentStudent.files.length > 0 ? `${currentStudent.files.length} file terkait` : '1 file terkait'}
              </span>
            </div>

            {currentStudent.files.length > 0 ? (
              <div className="space-y-3">
                {currentStudent.files.map((fileItem, idx) => {
                  const fName = fileItem.file_name || currentStudent.fileName;
                  const fUrl = fileItem.signed_url || fileItem.file_url || '';
                  const fSize = fileItem.file_size_formatted || currentStudent.fileSize;
                  const canAnnotate = isPdfFile(fileItem);

                  return (
                    <div
                      key={fileItem.id || idx}
                      className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="p-3 bg-white text-[#000080] rounded-xl shrink-0">
                          <FileText size={22} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[16px] font-bold text-[#17242E] truncate">{fName}</p>
                          <p className="text-[15px] font-bold text-[#71808D] mt-0.5">DOKUMEN • {fSize}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {canAnnotate && (
                          <button
                            type="button"
                            disabled={loadingPdfBuffer}
                            onClick={() => handleOpenAnnotator(fUrl, fName)}
                            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#E6E6FA] hover:bg-[#D8D8F6] text-[#000080] border border-[#000080]/20 rounded-xl text-[15px] font-bold transition cursor-pointer disabled:opacity-60"
                          >
                            {loadingPdfBuffer ? (
                              <Loader2 size={16} className="animate-spin" />
                            ) : (
                              <PenTool size={16} />
                            )}
                            Koreksi Langsung
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (!fUrl) {
                              setToast({ message: 'File siswa belum terhubung dengan URL unduhan.', type: 'error' });
                              return;
                            }
                            const link = document.createElement('a');
                            link.href = fUrl;
                            link.download = fName;
                            link.target = '_blank';
                            link.rel = 'noopener noreferrer';
                            document.body.appendChild(link);
                            link.click();
                            link.remove();
                          }}
                          className="flex items-center gap-2 px-4 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs"
                        >
                          <Download size={16} /> Unduh
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="p-3 bg-white text-[#000080] rounded-xl shrink-0">
                    <FileText size={22} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold text-[#17242E] truncate">{currentStudent.fileName}</p>
                    <p className="text-[15px] font-bold text-[#71808D] mt-0.5">DOKUMEN • {currentStudent.fileSize}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isPdfFile(currentStudent) && (
                    <button
                      type="button"
                      disabled={loadingPdfBuffer}
                      onClick={() => handleOpenAnnotator(currentStudent.fileUrl, currentStudent.fileName)}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#E6E6FA] hover:bg-[#D8D8F6] text-[#000080] border border-[#000080]/20 rounded-xl text-[15px] font-bold transition cursor-pointer disabled:opacity-60"
                    >
                      {loadingPdfBuffer ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <PenTool size={16} />
                      )}
                      Koreksi Langsung
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex items-center gap-2 px-4 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs"
                  >
                    <Download size={16} /> Unduh
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* CARD UNGGAH KOREKSI FILE */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
            <h3 className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">Unggah File Koreksi (Opsional)</h3>
            
            <label className="border-2 border-dashed border-[#000080]/25 hover:border-[#000080] bg-[#E6E6FA]/25 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer transition">
              <div className="w-12 h-12 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center mb-3">
                <UploadCloud size={24} />
              </div>
              <p className="text-[16px] font-bold text-[#17242E]">Klik untuk mengunggah atau seret dan lepaskan file ke sini</p>
              <p className="text-[15px] font-bold text-[#71808D] mt-1">PDF, DOC, ZIP, PPTX, XLS, PNG, JPG (Maks. 5 MB)</p>
              <input 
                type="file" 
                className="hidden" 
                onChange={handleFileKoreksiChange}
              />
            </label>
            {fileError && (
              <p className="text-[15px] text-red-600 font-bold">{fileError}</p>
            )}
            {fileKoreksi && (
              <div className="flex items-center justify-between gap-3 p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-2xl">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                    <CheckCircle size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold text-[#17242E] truncate">
                      {fileKoreksi?.name || 'File koreksi.pdf'}
                    </p>
                    <p className="text-[15px] font-bold text-emerald-700 mt-0.5">
                      Siap diunggah • {(Number(fileKoreksi?.size || 0) / 1024).toFixed(1)} KB
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFileKoreksi(null);
                    setFileError('');
                  }}
                  title="Hapus file koreksi"
                  className="p-1.5 rounded-lg text-[#71808D] hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

        </div>

        {/* KOLOM KANAN: PANEL PENILAIAN & RIWAYAT */}
        <div className="space-y-6">
          
          {/* PANEL PENILAIAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-5">
            <h3 className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">Penilaian</h3>

            <div className="space-y-2">
              <label className="text-[15px] font-bold text-[#71808D] tracking-wider uppercase block">Nilai</label>
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <input 
                    type="number" 
                    min="0" 
                    max="100"
                    value={nilai}
                    onChange={(e) => setNilai(e.target.value)}
                    placeholder="00"
                    className="w-full py-3 px-4 bg-[#E6E6FA]/40 border border-[#000080]/20 rounded-2xl text-center text-[18px] font-bold text-[#000080] focus:outline-none focus:ring-2 focus:ring-[#000080]"
                  />
                </div>
                <span className="text-[16px] font-bold text-[#71808D]">/ 100</span>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[15px] font-bold text-[#71808D] tracking-wider uppercase block">Umpan Balik (Opsional)</label>
              <textarea 
                rows="4"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Tambahkan komentar atau umpan balik untuk siswa..."
                className="w-full p-3.5 bg-[#E6E6FA]/30 border border-[#000080]/15 rounded-2xl text-[16px] font-bold text-[#17242E] focus:outline-none focus:ring-2 focus:ring-[#000080] placeholder-[#71808D] resize-none"
              />
            </div>

            <button 
              onClick={handleSimpanNilai}
              disabled={loading}
              className={`w-full py-3.5 text-white rounded-2xl text-[16px] font-bold transition cursor-pointer shadow-md flex items-center justify-center gap-2 ${
                loading ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#000080] hover:bg-[#000060]'
              }`}
            >
              {loading ? 'Menyimpan Nilai...' : 'Simpan Nilai'}
            </button>
          </div>

          {/* PANEL RIWAYAT STATUS */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">Riwayat Status</h3>
              <History size={18} className="text-[#000080]" />
            </div>

            <div className="space-y-4 pt-2 relative border-l-2 border-[#000080]/20 ml-2 pl-4">
              <div className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#000080]"></span>
                <p className="text-[16px] font-bold text-[#17242E]">Ditetapkan</p>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">Sesuai tenggat tugas</p>
              </div>

              <div className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#000080]"></span>
                <p className="text-[16px] font-bold text-[#17242E]">Dikumpulkan</p>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">{currentStudent.waktuPengumpulan}</p>
              </div>

              <div className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#000080]"></span>
                <p className="text-[16px] font-bold text-[#17242E]">Sedang Ditinjau</p>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">Dalam proses evaluasi</p>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* MODAL FULLSCREEN PDF ANNOTATOR */}
      {isAnnotatorOpen && (
        <PdfAnnotatorModal
          isOpen={isAnnotatorOpen}
          pdfBytes={annotatorPdfBytes}
          fileName={annotatorFileName}
          onClose={() => setIsAnnotatorOpen(false)}
          onSave={(annotatedFile) => {
            if (annotatedFile && annotatedFile.size > MAX_FILE_SIZE_BYTES) {
              const ukuranMb = (annotatedFile.size / (1024 * 1024)).toFixed(2);
              setFileKoreksi(null);
              setFileError(`Ukuran file (${ukuranMb} MB) melebihi batas maksimal 5 MB. Silakan pilih file yang lebih kecil.`);
            } else {
              setFileError('');
              setFileKoreksi(annotatedFile);
            }
            setIsAnnotatorOpen(false);
          }}
        />
      )}
      </div>
    </ErrorBoundary>
  );
};

export default TinjauNilaiGuru;