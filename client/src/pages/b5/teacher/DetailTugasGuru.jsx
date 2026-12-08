import React, { useState, useEffect } from "react";
import { b5Fetch as fetch } from '../../../lib/api.js';
import {
  Download,
  ArrowLeft,
  FileText,
  Users,
  Check,
  Clock,
  Star,
  Paperclip,
  ExternalLink
} from "lucide-react";

import DetailNilaiGuru from "./DetailNilaiGuru"; 
import TinjauNilaiGuru from "./TinjauNilaiGuru";
import EditNilaiGuru from "./EditNilaiGuru";
import SidebarGuru from "./SidebarGuru";
import TopbarGuru from "./TopbarGuru";
import BreadcrumbB5, { getTeacherGradeLevel } from "../../../components/B5/BreadcrumbB5";
import ToastB5 from "../../../components/B5/ToastB5";
import { sanitizeRichHtml } from "../../../utils/sanitizeHtml";

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, "");

// ==========================================
// DATA DUMMY TUGAS
// ==========================================

const dummyAssignment = {
  id: 1,
  title: "Latihan Mandiri: Grafik Parabola",
  publishedAt: "12 Jan 2026",
  instruction:
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.",
  subject: "Matematika",
  className: "X - A",
  deadline: "27 Jan 2026, 23:59",
  attachment: "latihan_grafik_parabola.pdf",
  attachmentSize: "2.4 MB",
  attachmentUrl: "",
};

// ==========================================
// DATA DUMMY PENGUMPULAN SISWA
// ==========================================

const dummyStudents = [
  {
    id: 1,
    name: "Budi Santoso",
    nis: "0012345",
    submittedAt: "21 Jan 2026",
    time: "09:15 AM",
    status: "Sudah dinilai",
    score: 92,
    file: "jawaban_budi.pdf",
    fileUrl: "",
  },
  {
    id: 2,
    name: "Citra Kirana",
    nis: "0012346",
    submittedAt: "",
    time: "",
    status: "Terlambat",
    score: null,
    file: "",
    fileUrl: "",
  },
  {
    id: 3,
    name: "Dedi Kurniawan",
    nis: "0012347",
    submittedAt: "22 Jan 2026",
    time: "11:05 AM",
    status: "Diserahkan",
    score: null,
    file: "jawaban_dedi.pdf",
    fileUrl: "",
  },
  {
    id: 4,
    name: "Eko Susilo",
    nis: "0012348",
    submittedAt: "22 Jan 2026",
    time: "01:00 PM",
    status: "Sudah dinilai",
    score: 88,
    file: "jawaban_eko.pdf",
    fileUrl: "",
  },
  {
    id: 5,
    name: "Fani Rahmawati",
    nis: "0012349",
    submittedAt: "22 Jan 2026",
    time: "02:15 PM",
    status: "Diserahkan",
    score: null,
    file: "jawaban_fani.pdf",
    fileUrl: "",
  },
  {
    id: 6,
    name: "Guntur Wibowo",
    nis: "0012350",
    submittedAt: "",
    time: "",
    status: "Terlambat",
    score: null,
    file: "",
    fileUrl: "",
  },
  {
    id: 7,
    name: "Hana Pertiwi",
    nis: "0012351",
    submittedAt: "23 Jan 2026",
    time: "08:30 AM",
    status: "Sudah dinilai",
    score: 95,
    file: "jawaban_hana.pdf",
    fileUrl: "",
  },
  {
    id: 8,
    name: "Indra Lesmana",
    nis: "0012352",
    submittedAt: "23 Jan 2026",
    time: "09:45 AM",
    status: "Diserahkan",
    score: null,
    file: "jawaban_indra.pdf",
    fileUrl: "",
  },
  {
    id: 9,
    name: "Jihan Nurul",
    nis: "0012353",
    submittedAt: "23 Jan 2026",
    time: "10:00 AM",
    status: "Sudah dinilai",
    score: 90,
    file: "jawaban_jihan.pdf",
    fileUrl: "",
  },
  {
    id: 10,
    name: "Kevin Pratama",
    nis: "0012354",
    submittedAt: "",
    time: "",
    status: "Terlambat",
    score: null,
    file: "",
    fileUrl: "",
  },
];

// ==========================================
// KOMPONEN RINGKASAN
// ==========================================

const SummaryRow = ({ icon: Icon, label, value }) => (
  <div className="grid min-h-[42px] grid-cols-[32px_1fr_auto] items-center gap-3">
    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E6E6FA] text-[#000080]">
      <Icon size={16} />
    </span>

    <span className="text-[15px] font-bold text-[#71808D]">{label}</span>

    <strong className="text-[16px] font-bold text-[#000080]">{value}</strong>
  </div>
);

// ==========================================
// BADGE STATUS
// ==========================================

const StatusBadge = ({ status }) => {
  const styles = {
    "Sudah Dinilai": "bg-[#E6E6FA] text-[#000080]",
    "Sudah dinilai": "bg-[#E6E6FA] text-[#000080]",
    "Belum Dinilai": "bg-[#E6E6FA] text-[#000080]",
    "Terlambat": "bg-[#FFF3C4] text-[#8C6D00]",
    "Terlewat": "bg-[#FFF0F0] text-[#E53935]",
    "Belum Mengumpulkan": "bg-slate-100 text-[#71808D]",
    "Diserahkan": "bg-[#E6E6FA] text-[#000080]",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3.5 py-1 text-[15px] font-bold ${
        styles[status] || "bg-slate-100 text-[#71808D]"
      }`}
    >
      {status}
    </span>
  );
};

const formatDeadlineIndo = (dateStr) => {
  if (!dateStr) return "-";
  if (typeof dateStr === "string" && dateStr.includes("WIB")) {
    return dateStr;
  }
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;

    const dateFormatted = d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    });

    const timeFormatted = d.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Jakarta",
    }).replace(":", ".");

    return `${dateFormatted}, ${timeFormatted} WIB`;
  } catch (err) {
    return dateStr;
  }
};

// ==========================================
// HALAMAN DETAIL TUGAS GURU
// ==========================================

const DetailTugasGuru = ({
  assignmentId,
  courseId: propCourseId,
  courseName: propCourseName,
  tingkatKelas: propTingkatKelas,
  onKembali,
  onLogout,
  onEdit,
  onDelete,
  onViewSubmission,
  onGrade,
  embedded = false,
  onKeProfil,
  onPilihNotif
}) => {
  const [assignment, setAssignment] = useState(null);
  const [halamanAktif, setHalamanAktif] = useState('tabel'); // 'tabel', 'detailNilai', 'tinjauNilai'
  const [siswaTerpilih, setSiswaTerpilih] = useState(null);
  const [students, setStudents] = useState([]);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [filter, setFilter] = useState("Semua");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState({
    totalSiswa: 0,
    jumlahDiserahkan: 0,
    jumlahBelum: 0,
    jumlahDinilai: 0,
    participationRate: 0,
  });

  useEffect(() => {
    if (!assignmentId) {
      setAssignment(dummyAssignment);
      setStudents(dummyStudents);
      setSummary({
        totalSiswa: 32,
        jumlahDiserahkan: 28,
        jumlahBelum: 4,
        jumlahDinilai: 12,
        participationRate: 87.5,
      });
      setLoading(false);
      return;
    }

    const fetchDetail = async () => {
      try {
        setLoading(true);
        setError("");
        const [res, resSubs] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/b5/assignments/${assignmentId}`),
          fetch(`${API_BASE_URL}/api/v1/b5/assignments/${assignmentId}/submissions`)
        ]);

        if (res.ok) {
          const result = await res.json();
          setAssignment(result.data);
        } else {
          setAssignment(dummyAssignment);
        }

        if (resSubs.ok) {
          const subsResult = await resSubs.json();
          const subsList = subsResult.data?.submissions || [];
          const sum = subsResult.data?.summary || {};
          setStudents(subsList);
          setSummary({
            totalSiswa: sum.total_siswa ?? sum.total_submissions ?? subsList.length,
            jumlahDiserahkan: sum.diserahkan ?? sum.total_submitted ?? 0,
            jumlahBelum: sum.belum_diserahkan ?? 0,
            jumlahDinilai: sum.sudah_dinilai ?? sum.total_graded ?? 0,
            participationRate: sum.persentase_partisipasi ?? 0,
          });
        } else {
          setStudents([]);
        }
      } catch (err) {
        console.warn("Menggunakan data dummy karena backend:", err);
        setAssignment(dummyAssignment);
        setStudents(dummyStudents);
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [assignmentId]);

  // ========================================
  // TOMBOL KEMBALI
  // ========================================

  const handleBack = () => {
    if (onKembali) {
      onKembali();
    } else {
      window.history.back();
    }
  };

  // ========================================
  // DATA RINGKASAN
  // ========================================

  const totalSiswa = summary.totalSiswa;
  const jumlahDiserahkan = summary.jumlahDiserahkan;
  const jumlahBelum = summary.jumlahBelum;
  const jumlahDinilai = summary.jumlahDinilai;
  const participationRate = summary.participationRate;

  // ========================================
  // FILTER SISWA
  // ========================================

  const siswaTampil = students.filter((siswa) => {
    const statusLower = String(siswa.status || '').toLowerCase();
    const cocokFilter =
      filter === "Semua" ||
      (filter === "Tertunda" &&
        (statusLower === "belum dinilai" || statusLower === "terlambat")) ||
      (filter === "Sudah dinilai" &&
        statusLower === "sudah dinilai");

    const cocokSearch =
      String(siswa.name || '').toLowerCase().includes(search.toLowerCase()) ||
      String(siswa.nis || '').includes(search);

    return cocokFilter && cocokSearch;
  });

  // ========================================
  // DOWNLOAD FILE
  // ========================================

  const handleDownload = (url, fileName) => {
    if (!url) {
      setToast({ message: 'File belum terhubung. Silakan hubungkan alamat file melalui sistem.', type: 'error' });
      return;
    }

    const link = document.createElement("a");
    link.href = url;
    link.download = fileName || "file";
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  // ========================================
  // TAMPILAN UTAMA
  // ========================================

  if (loading) {
    return (
      <div
        className="flex min-h-[300px] items-center justify-center bg-white text-[15px] font-bold text-[#71808D]"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        Memuat detail tugas...
      </div>
    );
  }

  if (error || !assignment) {
    return (
      <div
        className="bg-white p-4 text-[15px] font-bold"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <button
          onClick={handleBack}
          className="mb-4 flex cursor-pointer items-center gap-2 rounded-xl p-2.5 text-[15px] font-bold text-[#71808D] hover:bg-[#E6E6FA] hover:text-[#000080]"
        >
          <ArrowLeft size={18} /> Kembali
        </button>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[15px] font-bold text-red-600">
          {error || 'Data tugas tidak ditemukan.'}
        </div>
      </div>
    );
  }

  const contentBody = (
    <div
      className="w-full text-[15px] font-bold text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />
      {/* KONDISI HALAMAN AKTIF */}
      {halamanAktif === 'detailNilai' ? (
        <DetailNilaiGuru 
          studentData={siswaTerpilih}
          courseId={assignment?.course_id || propCourseId || localStorage.getItem('teacher_active_course_id')}
          courseName={propCourseName || assignment?.course_name || assignment?.course?.name}
          tingkatKelas={propTingkatKelas || getTeacherGradeLevel(propCourseName || assignment?.course_name || assignment?.className)}
          onKembali={() => setHalamanAktif('tabel')}
          onEditNilai={() => setHalamanAktif('editNilai')} // <--- Ini akan memicu state ke 'editNilai'
        />
      ) : halamanAktif === 'editNilai' ? (
        <EditNilaiGuru 
          studentData={siswaTerpilih}
          courseId={assignment?.course_id || propCourseId || localStorage.getItem('teacher_active_course_id')}
          courseName={propCourseName || assignment?.course_name || assignment?.course?.name}
          tingkatKelas={propTingkatKelas || getTeacherGradeLevel(propCourseName || assignment?.course_name || assignment?.className)}
          onBatal={() => setHalamanAktif('detailNilai')} // Kembali ke detail nilai jika dibatalkan
          onSimpanPerubahan={(updatedData) => {
            setSiswaTerpilih(updatedData);
            setStudents((prev) =>
              prev.map((s) => (s.id === updatedData.id ? { ...s, ...updatedData } : s))
            );
            setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
            setHalamanAktif('detailNilai'); // Kembali ke detail nilai setelah disimpan
          }}
        />
      ) : halamanAktif === 'tinjauNilai' ? (
        <TinjauNilaiGuru 
          studentData={siswaTerpilih}
          courseId={assignment?.course_id || propCourseId || localStorage.getItem('teacher_active_course_id')}
          courseName={propCourseName || assignment?.course_name || assignment?.course?.name}
          tingkatKelas={propTingkatKelas || getTeacherGradeLevel(propCourseName || assignment?.course_name || assignment?.className)}
          onKembali={() => setHalamanAktif('tabel')}
          onSimpanSukses={(updatedData) => {
            setSiswaTerpilih(updatedData);
            setStudents((prev) =>
              prev.map((s) => (s.id === updatedData.id ? { ...s, ...updatedData } : s))
            );
            setToast({ message: 'Nilai tugas berhasil disimpan', type: 'success' });
            setHalamanAktif('detailNilai');
          }}
        />
      ) : (
        <>
          {/* ================================= */}
          {/* BREADCRUMB & TOMBOL KEMBALI */}
          {/* ================================= */}

          {(() => {
            const activeCourseId = assignment?.course_id || propCourseId || localStorage.getItem('teacher_active_course_id');
            let savedCourseName = '';
            try {
              const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
              if (saved && (!activeCourseId || saved.id === activeCourseId)) {
                savedCourseName = saved.nama || saved.title || '';
              }
            } catch { /* ignore */ }
            const courseLabel =
              propCourseName ||
              assignment?.course_name ||
              assignment?.course?.name ||
              (assignment?.subject && assignment?.className ? `${assignment.subject} ${assignment.className}` : assignment?.className) ||
              savedCourseName ||
              'Mata Pelajaran';
            const tingkat = getTeacherGradeLevel(courseLabel || assignment?.className, propTingkatKelas);
            const kelasListUrl = `/kelas/${tingkat}`;
            const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
            const tugasTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=tugas` : kelasListUrl;

            return (
              <BreadcrumbB5
                backTo={tugasTabUrl}
                onBack={handleBack}
                items={[
                  { label: 'Beranda', to: '/dashboard' },
                  { label: `Kelas ${tingkat}`, to: kelasListUrl },
                  { label: courseLabel, to: courseUrl },
                  { label: 'Tugas', to: tugasTabUrl },
                  { label: assignment?.title || 'Detail Tugas' },
                ]}
              />
            );
          })()}

          {/* ================================= */}
          {/* HEADER JUDUL HALAMAN */}
          {/* ================================= */}

          <div className="flex justify-between items-start mb-6 w-full">
            <div>
              <h1 className="text-[28px] font-bold text-[#17242E]">Detail Tugas</h1>
              <p className="text-[16px] font-bold text-[#71808D] mt-1">Kelola dan tinjau pengumpulan tugas siswa.</p>
            </div>
          </div>

          {/* ================================= */}
          {/* DETAIL TUGAS DAN RINGKASAN */}
          {/* ================================= */}

          <section className="mb-7 grid grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)] gap-5 max-xl:grid-cols-1">

            {/* DETAIL TUGAS */}
            <article className="flex min-h-[385px] flex-col rounded-3xl border border-[#000080]/15 bg-white p-6 shadow-[0_8px_20px_rgba(0,0,128,0.08)]">
              <h2 className="text-[20px] font-bold tracking-tight text-[#17242E]">
                {assignment.title}
              </h2>

              <p className="mt-1 text-[15px] font-bold text-[#71808D]">
                Published on {assignment.publishedAt}
              </p>

              <h3 className="mb-2.5 mt-7 text-[15px] font-bold text-[#000080] uppercase tracking-wider">
                INSTRUKSI
              </h3>

              <div
                className="text-[15px] font-bold leading-[1.8] text-[#71808D] [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(assignment.instruction || assignment.instructions || assignment.description || ''),
                }}
              />

              {/* INFORMASI TUGAS */}
              <div className="mt-auto flex flex-wrap gap-3 pt-8">
                <div className="flex min-w-[120px] flex-col gap-1 rounded-xl border border-[#000080]/15 bg-[#E6E6FA]/60 px-4 py-3">
                  <span className="text-[15px] font-bold text-[#000080]">
                    MATA PELAJARAN
                  </span>
                  <strong className="text-[15px] font-bold text-[#17242E]">
                    {assignment.subject}
                  </strong>
                </div>

                <div className="flex min-w-[115px] flex-col gap-1 rounded-xl border border-[#000080]/15 bg-[#E6E6FA]/60 px-4 py-3">
                  <span className="text-[15px] font-bold text-[#000080]">
                    KELAS
                  </span>
                  <strong className="text-[15px] font-bold text-[#17242E]">
                    {assignment.className}
                  </strong>
                </div>

                <div className="flex min-w-[140px] flex-col gap-1 rounded-xl border border-[#000080]/15 bg-[#E6E6FA]/60 px-4 py-3">
                  <span className="text-[15px] font-bold text-[#000080]">
                    TENGGAT
                  </span>
                  <strong className="text-[15px] font-bold text-[#17242E]">
                    {formatDeadlineIndo(assignment.deadline_formatted || assignment.deadline)}
                  </strong>
                </div>
              </div>
            </article>

            {/* KOLOM KANAN */}
            <div className="flex flex-col gap-5">

              {/* LAMPIRAN */}
              <article className="rounded-3xl border border-[#000080]/15 bg-white p-5 shadow-[0_8px_20px_rgba(0,0,128,0.08)]">
                <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold text-[#000080] uppercase tracking-wider">
                  <Paperclip size={16} />
                  LAMPIRAN
                </h3>

                <div className="flex items-center gap-3 rounded-2xl border border-[#000080]/15 bg-[#E6E6FA]/50 p-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#000080]">
                    <FileText size={20} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[15px] font-bold text-[#17242E]">
                      {assignment.attachment}
                    </p>

                    <p className="mt-0.5 text-[15px] font-bold text-[#71808D]">
                      {assignment.attachmentSize} • File PDF
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        assignment.attachmentUrl,
                        assignment.attachment
                      )
                    }
                    className="p-2 text-[#000080] hover:bg-white rounded-xl transition cursor-pointer shrink-0"
                    title="Buka di tab baru"
                    aria-label="Buka di tab baru"
                  >
                    <ExternalLink size={18} />
                  </button>
                </div>
              </article>

              {/* RINGKASAN PENGUMPULAN */}
              <article className="flex-1 rounded-3xl border border-[#000080]/15 bg-white p-5 shadow-[0_8px_20px_rgba(0,0,128,0.08)]">
                <h3 className="mb-3 text-[15px] font-bold text-[#000080] uppercase tracking-wider">
                  Ringkasan Pengumpulan
                </h3>

                <div className="flex flex-col gap-1">
                  <SummaryRow
                    icon={Users}
                    label="Total Siswa"
                    value={totalSiswa}
                  />

                  <SummaryRow
                    icon={Check}
                    label="Diserahkan"
                    value={jumlahDiserahkan}
                  />

                  <SummaryRow
                    icon={Clock}
                    label="Belum diserahkan"
                    value={jumlahBelum}
                  />

                  <SummaryRow
                    icon={Star}
                    label="Sudah dinilai"
                    value={jumlahDinilai}
                  />
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#E6E6FA]">
                  <div
                    className="h-full bg-gradient-to-r from-[#000080] to-[#3B4CCA] rounded-full"
                    style={{ width: `${participationRate}%` }}
                  />
                </div>

                <p className="mt-2 text-[15px] font-bold text-[#000080]">
                  {participationRate}% tingkat partisipasi
                </p>
              </article>
            </div>
          </section>

          {/* ================================= */}
          {/* TABEL PENGUMPULAN SISWA */}
          {/* ================================= */}

          <section className="overflow-hidden rounded-3xl border border-[#000080]/15 bg-white shadow-[0_8px_20px_rgba(0,0,128,0.08)]">

            {/* JUDUL DAN FILTER */}
            <div className="flex items-center justify-between gap-4 p-5 max-md:flex-col max-md:items-start">
              <h2 className="text-[18px] font-bold text-[#17242E]">
                Pengumpulan Siswa
              </h2>

              <div className="flex flex-wrap gap-2">
                {["Semua", "Tertunda", "Sudah dinilai"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFilter(item)}
                    className={`rounded-xl border px-4 py-2 text-[15px] font-bold transition cursor-pointer ${
                      filter === item
                        ? "border-[#000080] bg-[#000080] text-white"
                        : "border-[#000080]/15 bg-white text-[#000080] hover:bg-[#E6E6FA]"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {/* TABEL */}
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left text-[15px] font-bold">
                <thead className="bg-[#E6E6FA]/70 text-[#000080] border-b border-[#000080]/15">
                  <tr>
                    <th className="px-4 py-3.5 text-[15px] font-bold">
                      SISWA
                    </th>

                    <th className="px-4 py-3.5 text-[15px] font-bold">
                      DIKUMPULKAN
                    </th>

                    <th className="px-4 py-3.5 text-[15px] font-bold">
                      STATUS
                    </th>

                    <th className="px-4 py-3.5 text-[15px] font-bold">
                      FILE
                    </th>

                    <th className="px-4 py-3.5 text-[15px] font-bold">
                      NILAI
                    </th>

                    <th className="px-4 py-3.5 text-right text-[15px] font-bold">
                      AKSI
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {siswaTampil.map((siswa) => (
                    <tr
                      key={siswa.id}
                      className="border-b border-gray-100 last:border-0 hover:bg-[#E6E6FA]/25"
                    >
                      {/* NAMA SISWA */}
                      <td className="px-4 py-4">
                        <p className="font-bold text-[#17242E]">
                          {siswa.name}
                        </p>

                        <p className="mt-1 text-[15px] font-bold text-[#71808D]">
                          NIS: {siswa.nis}
                        </p>
                      </td>

                      {/* TANGGAL PENGUMPULAN */}
                      <td className="px-4 py-4">
                        {siswa.submittedAt ? (
                          <>
                            <p className="text-[#17242E]">{siswa.submittedAt}</p>
                            <p className="mt-1 text-[15px] font-bold text-[#71808D]">
                              {siswa.time}
                            </p>
                          </>
                        ) : (
                          <span className="italic text-[#E53935]">
                            Tertunda
                          </span>
                        )}
                      </td>

                      {/* STATUS */}
                      <td className="px-4 py-4">
                        <StatusBadge status={siswa.status} />
                      </td>

                      {/* FILE */}
                      <td className="px-4 py-4">
                        {siswa.file ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleDownload(siswa.fileUrl, siswa.file)
                            }
                            title="Unduh file siswa"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6E6FA] text-[#000080] hover:bg-[#D8D8F6] cursor-pointer"
                          >
                            <FileText size={18} />
                          </button>
                        ) : (
                          <span className="text-[#71808D]">--</span>
                        )}
                      </td>

                      {/* NILAI */}
                      <td className="px-4 py-4">
                        {siswa.score !== null && siswa.score !== undefined ? (
                          <strong className="font-bold text-[#17242E]">{siswa.score}/100</strong>
                        ) : (
                          <span className="text-[#71808D]">--</span>
                        )}
                      </td>

                      {/* AKSI */}
                      <td className="px-4 py-4 text-right">
                        {siswa.status === "Sudah Dinilai" || siswa.status === "Sudah dinilai" || siswa.status === "SUDAH DINILAI" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSiswaTerpilih({
                                ...siswa,
                                id: siswa.id,
                                submission_id: siswa.submission_id || siswa.id,
                                nama: siswa.name || siswa.nama,
                                nis: siswa.nis,
                                asesmen: assignment?.title || "Tugas",
                                score: siswa.score,
                                status: "SUDAH DINILAI",
                                dikumpulkan: siswa.submitted_at_formatted || (siswa.submittedAt ? `${siswa.submittedAt}, ${siswa.time}` : 'Sudah dikumpulkan'),
                                fileName: siswa.fileName || siswa.file || "jawaban_siswa.pdf",
                                fileSize: siswa.fileSize || "1.5 MB",
                                fileUrl: siswa.fileUrl || "",
                                feedback: siswa.feedback || "",
                                fileKoreksiName: siswa.fileKoreksiName || null,
                                fileKoreksiUrl: siswa.fileKoreksiUrl || null,
                                correction_files: siswa.correction_files || []
                              });
                              setHalamanAktif('detailNilai');
                            }}
                            className="whitespace-nowrap rounded-xl border border-[#000080]/20 px-3.5 py-2 text-[15px] font-bold text-[#000080] hover:bg-[#E6E6FA] cursor-pointer"
                          >
                            Lihat Pengumpulan
                          </button>
                        ) : siswa.submission_id ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSiswaTerpilih({
                                ...siswa,
                                id: siswa.id,
                                submission_id: siswa.submission_id || siswa.id,
                                nama: siswa.name || siswa.nama,
                                nis: siswa.nis,
                                asesmen: assignment?.title || "Tugas",
                                status: (siswa.status === "Terlambat" || siswa.status === "TERLAMBAT") ? "TERLAMBAT" : "DISERAHKAN",
                                dikumpulkan: siswa.submitted_at_formatted || (siswa.submittedAt ? `${siswa.submittedAt}, ${siswa.time}` : '--'),
                                fileName: siswa.fileName || siswa.file || "jawaban_siswa.pdf",
                                fileSize: siswa.fileSize || "1.5 MB",
                                fileUrl: siswa.fileUrl || "",
                                feedback: siswa.feedback || "",
                                score: siswa.score,
                              });
                              setHalamanAktif('tinjauNilai');
                            }}
                            className="whitespace-nowrap rounded-xl bg-[#000080] px-3.5 py-2 text-[15px] font-bold text-white hover:bg-[#000060] cursor-pointer"
                          >
                            Tinjau &amp; Nilai
                          </button>
                        ) : (
                          <span className="text-[#71808D]">--</span>
                        )}
                      </td>
                    </tr>
                  ))}

                  {siswaTampil.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-[15px] font-bold text-[#71808D]"
                      >
                        {students.length === 0
                          ? "Belum ada siswa yang terdaftar pada kelas ini."
                          : "Tidak ada siswa yang sesuai dengan filter."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* FOOTER TABEL */}
            <div className="border-t border-gray-100 px-5 py-3.5 text-[15px] font-bold text-[#71808D]">
              Menampilkan {siswaTampil.length} dari {students.length} siswa
            </div>
          </section>
        </>
      )}
    </div>
  );

  if (embedded) {
    return contentBody;
  }

  return (
    <div className="flex min-h-screen bg-white font-sans text-[#17242E] w-full">
      <SidebarGuru
        menuAktif="beranda"
        onPilihMenu={(menu) => {
          if (menu === "beranda" && handleBack) handleBack();
        }}
      />
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#000080]/15">
        <TopbarGuru
          searchTerm={search}
          onSearchChange={(val) => setSearch(val)}
          placeholder="Cari siswa atau NIS..."
        />
        {contentBody}
      </main>
    </div>
  );
};

export default DetailTugasGuru;