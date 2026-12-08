import React, { useState } from 'react';
import { 
  FileText, Download, 
  ArrowLeft 
} from 'lucide-react';
import ToastB5 from '../../../components/B5/ToastB5';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';

// ==========================================
// HALAMAN DETAIL NILAI GURU (SUDAH DINILAI) - UC-07
// ==========================================
const DetailNilaiGuru = ({ studentData, courseId: propCourseId, courseName: propCourseName, tingkatKelas: propTingkatKelas, onKembali, onEditNilai }) => {
  const [toast, setToast] = useState(() => {
    const msg = sessionStorage.getItem('b5_teacher_toast');
    if (msg) {
      sessionStorage.removeItem('b5_teacher_toast');
      return { message: msg, type: 'success' };
    }
    return { message: '', type: 'success' };
  });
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
      : '22 Jan 2026, 11:05 AM',
    status: studentData?.status || "SUDAH DINILAI",
    score: studentData?.score !== null && studentData?.score !== undefined ? studentData.score : (studentData?.nilai || 80),
    kkm: studentData?.kkm || 75,
    fileName: studentData?.fileName || studentData?.file || "Tugas_jawaban.pdf",
    fileSize: studentData?.fileSize || "2.4 MB",
    fileUrl: studentData?.fileUrl || "",
    feedback: studentData?.feedback || "Pemahaman yang sangat baik tentang konsep inti materi. Langkah pengerjaan logis dan terdokumentasi dengan baik.",
    fileKoreksiName: studentData?.fileKoreksiName || null,
    fileKoreksiUrl: studentData?.fileKoreksiUrl || null,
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

  const initial = currentStudent.name ? currentStudent.name.charAt(0).toUpperCase() : 'S';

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

      {/* BREADCRUMB */}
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
            onBack={onKembali}
            items={[
              { label: 'Beranda', to: '/dashboard' },
              { label: `Kelas ${tingkat}`, to: kelasListUrl },
              { label: courseLabel, to: courseUrl },
              { label: 'Nilai', ...(onKembali ? { onClick: onKembali } : { to: nilaiTabUrl }) },
              { label: 'Detail Nilai' },
            ]}
          />
        );
      })()}

      {/* KONTEN UTAMA: GRID 2 KOLOM (INFO SISWA & KARTU NILAI) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        
        {/* CARD INFORMASI SISWA (2 Kolom) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] relative flex flex-col justify-between">
          
          <div className="flex flex-wrap items-start justify-between gap-4">
            {/* KIRI: AVATAR INISIAL & DETAIL LENGKAP SISWA */}
            <div className="flex items-start gap-5">
              <div className="w-14 h-14 rounded-full bg-[#E6E6FA] border border-[#000080]/20 text-[#000080] flex items-center justify-center shrink-0 mt-0.5 font-bold text-[18px]">
                {initial}
              </div>
              
              <div className="space-y-4">
                <div>
                  <h2 className="text-[18px] font-bold text-[#000080]">{currentStudent.name}</h2>
                  <p className="text-[15px] font-bold text-[#71808D] mt-0.5">NIS: {currentStudent.nis}</p>
                </div>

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

            {/* BADGE STATUS */}
            <div>
              <span className="px-4 py-1.5 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold tracking-wider inline-block">
                {String(currentStudent.status).toUpperCase()}
              </span>
            </div>
          </div>

          {/* TOMBOL EDIT NILAI DI KANAN BAWAH */}
          <div className="flex justify-end mt-5">
            <button 
              onClick={() => {
                if (onEditNilai) {
                  onEditNilai(currentStudent);
                }
              }}
              className="px-6 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs"
            >
              Edit Nilai
            </button>
          </div>

        </div>

        {/* KARTU NILAI BESAR (KOLOM KANAN) */}
        <div className="bg-gradient-to-br from-[#000080] via-[#1D2B9C] to-[#3B4CCA] text-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.16)] flex flex-col items-center justify-center text-center">
          <p className="text-[15px] font-bold tracking-widest uppercase text-[#E6E6FA] mb-3">NILAI</p>
          <div className="w-24 h-24 rounded-full border-4 border-[#E6E6FA] flex items-center justify-center mb-2 shadow-inner bg-white/10">
            <span className="text-[32px] font-bold text-white">{currentStudent.score}</span>
          </div>
          <p className="text-[15px] font-bold text-[#E6E6FA]">KKM: {currentStudent.kkm}</p>
        </div>

      </div>

      {/* FILE YANG DIKUMPULKAN */}
      <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4 mb-6">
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

      {/* UMPAN BALIK GURU */}
      <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4 mb-6">
        <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">Umpan Balik Guru</h3>
        <div className="p-4 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl">
          <p className="text-[15px] font-bold text-[#17242E] leading-relaxed">
            {currentStudent.feedback || "Tidak ada catatan umpan balik."}
          </p>
        </div>
      </div>

      {/* FILE KOREKSI (JIKA TERSEDIA) */}
      {currentStudent.fileKoreksiName && (
        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">File Koreksi</h3>
              <p className="text-[15px] font-bold text-[#71808D] mt-0.5">Hasil koreksi evaluasi guru</p>
            </div>
            <span className="px-4 py-1.5 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold tracking-wider">
              SUDAH DIKOREKSI
            </span>
          </div>

          <div className="p-4 border border-[#000080]/15 bg-[#E6E6FA]/30 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="p-3 bg-white text-[#000080] rounded-xl shrink-0">
                <FileText size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-[16px] font-bold text-[#17242E] truncate">{currentStudent.fileKoreksiName}</p>
                <p className="text-[15px] font-bold text-[#71808D] mt-0.5">PDF / Dokumen • Hasil koreksi guru</p>
              </div>
            </div>
            <button 
              onClick={() => handleDownload(currentStudent.fileKoreksiUrl, currentStudent.fileKoreksiName)}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs shrink-0"
            >
              <Download size={16} /> Unduh
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default DetailNilaiGuru;