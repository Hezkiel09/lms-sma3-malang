import React, { useState } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { 
  FileText, Download, 
  ArrowLeft, ChevronLeft, ChevronRight, MoreHorizontal, X, UploadCloud 
} from 'lucide-react';
import ToastB5 from '../../../components/B5/ToastB5';
import ConfirmDeleteModal from '../../../components/B5/ConfirmDeleteModal';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';

// ==========================================
// HALAMAN EDIT NILAI GURU (UC-07)
// ==========================================
const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const EditNilaiGuru = ({ studentData, courseId: propCourseId, courseName: propCourseName, tingkatKelas: propTingkatKelas, onSimpanPerubahan, onBatal }) => {
  const [nilai, setNilai] = useState(
    studentData?.score !== null && studentData?.score !== undefined 
      ? String(studentData.score) 
      : studentData?.nilai !== '--' 
        ? String(studentData?.nilai || '85') 
        : '85'
  );
  const [feedback, setFeedback] = useState(
    studentData?.feedback || "Pemahaman yang baik tentang materi. Silakan periksa kembali ketelitian dalam langkah pengerjaan."
  );
  const [showMenuFile, setShowMenuFile] = useState(false);
  const [fileKoreksi, setFileKoreksi] = useState(null);
  const [fileError, setFileError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fileKoreksiTerhapus, setFileKoreksiTerhapus] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [showDeleteFileModal, setShowDeleteFileModal] = useState(false);
  const [isDeletingFile, setIsDeletingFile] = useState(false);

  const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

  const handleFileKoreksiChange = (e, fromGantiMenu = false) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE_BYTES) {
      const ukuranMb = (selectedFile.size / (1024 * 1024)).toFixed(2);
      setFileKoreksi(null);
      setFileError(`Ukuran file (${ukuranMb} MB) melebihi batas maksimal 5 MB. Silakan pilih file yang lebih kecil.`);
      if (fromGantiMenu) {
        setShowMenuFile(false);
      }
      e.target.value = '';
      return;
    }

    setFileError('');
    setFileKoreksi(selectedFile);
    setFileKoreksiTerhapus(false);
    if (fromGantiMenu) {
      setShowMenuFile(false);
    }
  };

  // Data default dengan pengaman jika studentData kosong
  const currentStudent = {
    id: studentData?.id || studentData?.submission_id,
    submission_id: studentData?.submission_id || studentData?.id,
    name: studentData?.nama || studentData?.name || "Dedi Kurniawan",
    nis: studentData?.nis || "0012348",
    kelas: studentData?.kelas || "X - A",
    tugas: studentData?.asesmen || "Latihan Mandiri: Grafik Parabola",
    waktuPengumpulan: studentData?.dikumpulkan && studentData?.dikumpulkan !== '--' 
      ? studentData.dikumpulkan 
      : '18 Jan 2026, 14:30 PM',
    status: studentData?.status || "SUDAH DINILAI",
    fileName: studentData?.fileName || studentData?.file || "Tugas_Grafikparabola_dedi_kurniawan.pdf",
    fileSize: studentData?.fileSize || "2.4 MB",
    fileUrl: studentData?.fileUrl || "",
    fileKoreksiName: studentData?.fileKoreksiName || null,
    fileKoreksiUrl: studentData?.fileKoreksiUrl || null,
    fileKoreksiId: studentData?.correction_files?.[0]?.id || null,
  };

  const handleSimpan = async (e) => {
    e.preventDefault();

    if (fileError) {
      setToast({ message: fileError, type: 'error' });
      return;
    }

    const nilaiAngka = Number(nilai);
    if (nilai === '' || isNaN(nilaiAngka) || nilaiAngka < 0 || nilaiAngka > 100) {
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
          if (fileKoreksiTerhapus && currentStudent.fileKoreksiId) {
            formData.append('removeCorrectionFileId', currentStudent.fileKoreksiId);
          }
          res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subId}/grade`, {
            method: 'PUT',
            body: formData,
          });
        } else {
          res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subId}/grade`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              score: nilaiAngka, 
              feedback,
              removeCorrectionFileId: fileKoreksiTerhapus ? currentStudent.fileKoreksiId : undefined,
            }),
          });
        }

        const json = await res.json();
        if (!res.ok) {
          setToast({ message: json.message || 'Gagal menyimpan perubahan nilai.', type: 'error' });
          setLoading(false);
          return;
        }

        setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
        if (onSimpanPerubahan) {
          onSimpanPerubahan(json.data);
        }
      } catch (err) {
        console.error('Error saat menyimpan nilai:', err);
        setToast({ message: 'Terjadi kesalahan koneksi saat menyimpan nilai.', type: 'error' });
      } finally {
        setLoading(false);
      }
    } else {
      setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
      if (onSimpanPerubahan) {
        onSimpanPerubahan({ 
          ...studentData, 
          score: nilaiAngka, 
          nilai: nilaiAngka,
          feedback: feedback,
          status: "SUDAH DINILAI",
          fileKoreksiName: fileKoreksi ? fileKoreksi.name : (fileKoreksiTerhapus ? null : currentStudent.fileKoreksiName),
        });
      }
    }
  };

  const handleHapusFileKoreksi = () => {
    setShowDeleteFileModal(true);
  };

  const confirmHapusFileKoreksi = async () => {
    const subId = currentStudent.submission_id;
    const fileId = currentStudent.fileKoreksiId;
    const isUuid = typeof subId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(subId);

    setIsDeletingFile(true);
    if (isUuid && fileId) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/submissions/${subId}/correction-files/${fileId}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setToast({ message: 'File koreksi berhasil dihapus.', type: 'success' });
        }
      } catch (err) {
        console.warn("Gagal menghapus file koreksi via API:", err);
        setToast({ message: 'Gagal menghapus file koreksi.', type: 'error' });
      }
    } else {
      setToast({ message: 'File koreksi berhasil dihapus.', type: 'success' });
    }

    setIsDeletingFile(false);
    setShowDeleteFileModal(false);
    setFileKoreksi(null);
    setFileError('');
    setFileKoreksiTerhapus(true);
    setShowMenuFile(false);
  };

  const handleDownload = (fileUrl, fileName) => {
    if (!fileUrl) {
      setToast({ message: 'Berkas belum tersedia untuk diunduh.', type: 'error' });
      return;
    }
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = fileName || "file";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const adaFileKoreksi = (currentStudent.fileKoreksiName || fileKoreksi) && !fileKoreksiTerhapus;

  return (
    <div
      className="w-full text-[15px] font-bold text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />
      <ConfirmDeleteModal
        isOpen={showDeleteFileModal}
        title="Hapus File Koreksi?"
        itemName={fileKoreksi ? fileKoreksi.name : currentStudent.fileKoreksiName}
        isLoading={isDeletingFile}
        onClose={() => setShowDeleteFileModal(false)}
        onConfirm={confirmHapusFileKoreksi}
      />

      {/* BREADCRUMB & TOMBOL NAVIGASI SEBELUMNYA/BERIKUTNYA */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {(() => {
          const activeCourseId =
            propCourseId ||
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
            studentData?.course_name ||
            savedCourseName ||
            'Mata Pelajaran';
          const tingkat = getTeacherGradeLevel(
            courseLabel || studentData?.class_name || currentStudent.kelas,
            propTingkatKelas
          );
          const kelasListUrl = `/kelas/${tingkat}`;
          const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
          const nilaiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=nilai` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={nilaiTabUrl}
              onBack={onBatal}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Nilai', ...(onBatal ? { onClick: onBatal } : { to: nilaiTabUrl }) },
                { label: 'Edit Nilai' },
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
        <h1 className="text-[28px] font-bold text-[#17242E]">Edit Nilai &amp; Evaluasi Pengumpulan</h1>
        <p className="text-[16px] font-bold text-[#71808D] mt-1">Perbarui nilai, ubah catatan evaluasi, atau perbarui file koreksi untuk siswa.</p>
      </div>

      {/* KONTEN UTAMA: GRID 2 KOLOM */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* KOLOM KIRI (2 Kolom span) */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* CARD INFORMASI SISWA & PENGUMPULAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] relative flex flex-wrap items-start justify-between gap-4">
            
            {/* KIRI: AVATAR & DETAIL LENGKAP SISWA */}
            <div className="flex items-start gap-5">
              <div className="w-14 h-14 rounded-full bg-[#E6E6FA] border border-[#000080]/20 text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[18px] font-bold">{currentStudent?.name ? currentStudent.name.charAt(0) : 'D'}</span>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h2 className="text-[18px] font-bold text-[#000080]">{currentStudent.name}</h2>
                  <p className="text-[15px] font-bold text-[#71808D] mt-0.5">NIS: {currentStudent.nis}</p>
                </div>

                {/* DETAIL INFORMASI: KELAS, TUGAS, WAKTU PENGUMPULAN */}
                <div className="flex flex-wrap items-start gap-8 text-[15px] font-bold">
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

            {/* BADGE STATUS SUDAH DINILAI */}
            <div>
              <span className="px-4 py-1.5 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold tracking-wider inline-block">
                {String(currentStudent.status).toUpperCase()}
              </span>
            </div>

          </div>

          {/* CARD FILE YANG DIKUMPULKAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
            <div className="flex justify-between items-center gap-2">
              <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">File yang Dikumpulkan</h3>
              <span className="text-[15px] font-bold text-[#71808D]">1 file terkait</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="p-3 bg-white text-[#000080] rounded-xl shrink-0">
                  <FileText size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-[16px] font-bold text-[#17242E] truncate">{currentStudent.fileName}</p>
                  <p className="text-[15px] font-bold text-[#71808D] mt-0.5">DOKUMEN • {currentStudent.fileSize}</p>
                </div>
              </div>
              <button 
                onClick={() => handleDownload(currentStudent.fileUrl, currentStudent.fileName)}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs shrink-0"
              >
                <Download size={16} /> Unduh
              </button>
            </div>
          </div>

          {/* FILE KOREKSI (SUDAH DIKOREKSI ATAU UPLOAD BARU) */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">File Koreksi</h3>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">Hasil koreksi evaluasi guru</p>
              </div>
              {adaFileKoreksi && (
                <span className="px-4 py-1.5 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold tracking-wider">
                  SUDAH DIKOREKSI
                </span>
              )}
            </div>

            {adaFileKoreksi ? (
              <div className="p-4 border border-[#000080]/15 bg-[#E6E6FA]/30 rounded-2xl flex items-center justify-between relative gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="p-3 bg-white text-[#000080] rounded-xl shrink-0">
                    <FileText size={22} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold text-[#17242E] truncate">
                      {fileKoreksi ? fileKoreksi.name : currentStudent.fileKoreksiName}
                    </p>
                    <p className="text-[15px] font-bold text-[#71808D] mt-0.5">PDF / Dokumen • Hasil koreksi guru</p>
                  </div>
                </div>

                {/* TOMBOL TITIK TIGA (MENU FILE KOREKSI) */}
                <div className="relative shrink-0">
                  <button 
                    onClick={() => setShowMenuFile(!showMenuFile)}
                    className="p-2 text-[#71808D] hover:text-[#000080] rounded-xl hover:bg-[#E6E6FA] transition cursor-pointer"
                  >
                    <MoreHorizontal size={18} />
                  </button>

                  {showMenuFile && (
                    <div className="absolute right-0 bottom-full mb-2 w-32 bg-white border border-[#000080]/15 rounded-xl shadow-md py-1.5 z-10 text-[15px] font-bold">
                      <label 
                        htmlFor="ganti-file-koreksi" 
                        className="block w-full px-3.5 py-2 text-left hover:bg-[#E6E6FA] text-[#17242E] cursor-pointer"
                      >
                        Ganti
                      </label>
                      <button 
                        onClick={handleHapusFileKoreksi}
                        className="w-full px-3.5 py-2 text-left hover:bg-[#FFF0F0] text-[#E53935] cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  )}
                  <input 
                    id="ganti-file-koreksi"
                    type="file" 
                    className="hidden" 
                    onChange={(e) => handleFileKoreksiChange(e, true)}
                  />
                </div>
              </div>
            ) : (
              <label className="border-2 border-dashed border-[#000080]/25 hover:border-[#000080] bg-[#E6E6FA]/30 hover:bg-[#E6E6FA]/50 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition">
                <UploadCloud size={26} className="text-[#000080] mb-2" />
                <p className="text-[15px] font-bold text-[#17242E]">Unggah File Koreksi Baru</p>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">(Maks 5MB)</p>
                <input 
                  type="file" 
                  className="hidden" 
                  onChange={(e) => handleFileKoreksiChange(e, false)}
                />
              </label>
            )}
            {fileError && (
              <p className="text-[15px] text-[#E53935] font-bold">{fileError}</p>
            )}
          </div>

        </div>

        {/* KOLOM KANAN: PANEL PENILAIAN & TOMBOL AKSI */}
        <div className="space-y-6">
          
          {/* PANEL PENILAIAN */}
          <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-5">
            <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">PENILAIAN</h3>

            <div className="space-y-3">
              <label className="block text-[15px] font-bold text-[#71808D] tracking-wider uppercase mb-2">NILAI</label>
               
              <div className="flex items-center gap-3">
                <input 
                  type="number" 
                  min="0" 
                  max="100"
                  value={nilai}
                  onChange={(e) => setNilai(e.target.value)}
                  className="w-32 py-3 px-4 bg-[#E6E6FA]/50 border border-[#000080]/20 rounded-2xl text-center text-[20px] font-bold text-[#000080] focus:outline-none focus:ring-2 focus:ring-[#000080] shadow-inner"
                />
                <span className="text-[16px] font-bold text-[#71808D]">/ 100</span>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="text-[15px] font-bold text-[#71808D] tracking-wider uppercase">UMPAN BALIK (OPSIONAL)</label>
              <textarea 
                rows="5"
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                className="w-full p-3.5 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-2 focus:ring-[#000080] resize-none leading-relaxed"
              />
            </div>

            {/* TOMBOL SIMPAN PERUBAHAN & BATAL */}
            <div className="space-y-3 pt-2">
              <button 
                onClick={handleSimpan}
                disabled={loading || Boolean(fileError)}
                className={`w-full py-3.5 text-white rounded-2xl text-[15px] font-bold transition shadow-md flex items-center justify-center gap-2 ${
                  loading || Boolean(fileError) ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#000080] hover:bg-[#000060] cursor-pointer'
                }`}
              >
                {loading ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
              <button 
                onClick={onBatal}
                className="w-full py-3.5 bg-[#E6E6FA] hover:bg-[#D8D8F6] text-[#000080] rounded-2xl text-[15px] font-bold transition cursor-pointer flex items-center justify-center gap-2 border border-[#000080]/15"
              >
                Batal
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

export default EditNilaiGuru;