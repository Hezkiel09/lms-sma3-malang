import React, { useState, useEffect } from 'react';
import {
    ArrowLeft, FileText, Calendar, Clock, Download,
    CheckCircle, AlertCircle, RefreshCw, ExternalLink
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import ToastB5 from '../../../components/B5/ToastB5';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import ErrorBoundary from '../../../components/B5/ErrorBoundary';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';
import {
    getStudentAssignmentDetail,
    getStudentMySubmission,
    getStudentProfile,
    downloadFileDirect
} from './studentApi';

const stripDownloadParam = (url = '') => {
    if (!url) return '';
    try {
        const parsed = new URL(url);
        parsed.searchParams.delete('download');
        return parsed.toString();
    } catch {
        return url;
    }
};

const StatusTugasSiswa = ({
    tugasId,
    onKembali,
    onKeDashboard,
    onKeKirimUlang,
    onKeProfil,
    onPilihNotif
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [tugas, setTugas] = useState(null);
    const [mySubmission, setMySubmission] = useState(null);
    const [profilSiswa, setProfilSiswa] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [downloadingFile, setDownloadingFile] = useState(null);
    const [toast, setToast] = useState(() => {
        const msg = sessionStorage.getItem('b5_student_toast');
        if (msg) {
            sessionStorage.removeItem('b5_student_toast');
            return { message: msg, type: 'success' };
        }
        return { message: '', type: 'success' };
    });

    const handleDownloadFile = async (url, fileName, fileId) => {
        if (!url) return;
        const targetId = fileId || fileName;
        try {
            setDownloadingFile(targetId);
            await downloadFileDirect(url, fileName);
        } catch (err) {
            console.error('Download error:', err);
        } finally {
            setDownloadingFile(null);
        }
    };

    const fetchData = async () => {
        if (!tugasId) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);
            const [tugasRes, subRes, profileRes] = await Promise.all([
                getStudentAssignmentDetail(tugasId),
                getStudentMySubmission(tugasId).catch(() => null),
                getStudentProfile().catch(() => null),
            ]);

            setTugas(tugasRes);
            setMySubmission(subRes || tugasRes?.my_submission || null);
            setProfilSiswa(profileRes);
        } catch (err) {
            console.error('Error fetching data in StatusTugasSiswa:', err);
            setError(err.message || 'Gagal memuat status pengumpulan tugas');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [tugasId]);

    if (loading) {
        return (
            <div
                className="flex justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                Memuat status pengumpulan...
            </div>
        );
    }

    if (error) {
        return (
            <div
                className="flex flex-col justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D] gap-3"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                <p className="text-red-500 font-semibold">{error}</p>
                <button
                    onClick={onKembali}
                    className="px-4 py-2 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-semibold transition cursor-pointer"
                >
                    Kembali
                </button>
            </div>
        );
    }

    const isGraded = mySubmission && mySubmission.score !== null;
    const isDeadlinePassed = tugas?.deadline_raw ? new Date() > new Date(tugas.deadline_raw) : false;
    const canResubmit = !isGraded && (!isDeadlinePassed || Boolean(tugas?.allow_late_submission));
    const studentName = profilSiswa?.name || 'Siswa SMAN 3 Malang';
    const submittedFile = mySubmission?.submission_files?.[0] || null;
    const activeCourseId = tugas?.course_id || localStorage.getItem('student_active_course_id');

    return (
        <div
            className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >
            <ToastB5
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ message: '', type: 'success' })}
            />
            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => {
                    if (menu === 'beranda' && onKembali) onKembali();
                }}
            />

            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,136,168,0.12)] border-l border-[#E6E6FA]">
                <TopbarSiswa
                    searchTerm={searchTerm}
                    onSearchChange={(val) => setSearchTerm(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                    onPilihNotif={onPilihNotif}
                />

                {/* BREADCRUMB INTERAKTIF */}
                {(() => {
                    const resolvedCourseId =
                        mySubmission?.course_id ||
                        tugas?.course_id ||
                        activeCourseId;
                    let savedCourseName = '';
                    try {
                        const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
                        if (saved && (!resolvedCourseId || saved.id === resolvedCourseId)) {
                            savedCourseName = saved.nama || saved.title || '';
                        }
                    } catch { /* ignore */ }
                    const courseLabel =
                        mySubmission?.course_name ||
                        tugas?.course_name ||
                        tugas?.kelas_nama ||
                        savedCourseName ||
                        'Mata Pelajaran';
                    const tugasTabUrl = resolvedCourseId ? `/kelas/detail/${resolvedCourseId}?tab=tugas` : '/kelas-saya';
                    const courseUrl = resolvedCourseId ? `/kelas/detail/${resolvedCourseId}` : '/kelas-saya';

                    return (
                        <BreadcrumbB5
                            backTo={
                                tugasId
                                    ? `/kelas/detail/tugas/${tugasId}`
                                    : tugasTabUrl
                            }
                            onBack={onKembali}
                            items={[
                                { label: 'Beranda', to: '/dashboard-siswa' },
                                { label: 'Kelas Saya', to: '/kelas-saya' },
                                { label: courseLabel, to: courseUrl },
                                { label: 'Tugas', to: tugasTabUrl },
                                {
                                    label: tugas?.title || mySubmission?.assignment_title || 'Detail Tugas',
                                    to: tugasId ? `/kelas/detail/tugas/${tugasId}` : undefined,
                                },
                                { label: 'Status Pengumpulan' },
                            ]}
                        />
                    );
                })()}

                {/* KARTU 1: DETAIL TUGAS ATAS */}
                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full mb-6">
                    <div>
                        <h1 className="text-[28px] font-bold text-[#17242E]">
                            {tugas?.title || 'Latihan Mandiri: Grafik Parabola'}
                        </h1>
                        <p className="text-[15px] font-medium text-[#71808D] mt-1">
                            Kelas: {tugas?.kelas_nama || 'Matematika Kelas X-A'}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[16px] shadow-2xs shrink-0">
                            {tugas?.guru_nama ? tugas.guru_nama.charAt(0).toUpperCase() : 'G'}
                        </div>
                        <div>
                            <p className="text-[15px] font-semibold text-[#17242E]">
                                {tugas?.guru_nama || 'Guru Pengampu'}
                            </p>
                            <p className="text-[15px] font-medium text-[#71808D]">
                                {tugas?.guru_role || 'Guru Mata Pelajaran'}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Tanggal Mulai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Calendar size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.start_date || '20 Jan 2026'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Waktu Mulai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Clock size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.start_time || '10:00 AM'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Tanggal Selesai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Calendar size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.due_date || '27 Jan 2026'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Waktu Selesai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Clock size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.due_time || '23:59'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Instruksi</h2>
                        <div className="p-5 rounded-2xl bg-[#E6E6FA]/40 border border-[#000080]/15 text-[15px] font-medium text-[#17242E] leading-relaxed">
                            <div
                                className="b5-rich-html space-y-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizeRichHtml(tugas?.instructions || 'Selesaikan soal sesuai petunjuk guru.'),
                                }}
                            />
                        </div>
                    </div>

                    {tugas?.assignment_files && tugas.assignment_files.length > 0 && (
                        <div className="space-y-3">
                            <h2 className="text-[18px] font-bold text-[#17242E]">Lampiran Soal</h2>
                            {tugas.assignment_files.map((file, idx) => (
                                <div key={file.id || idx} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0">
                                            <FileText size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-semibold text-[#17242E] truncate">{file.file_name || 'Lampiran Tugas'}</p>
                                            <p className="text-[15px] font-medium text-[#71808D]">
                                                {file.file_type || 'PDF'} • {file.file_size_formatted || `${Math.round((file.file_size || 0) / 1024)} KB`}
                                            </p>
                                        </div>
                                    </div>
                                    {file.signed_url || file.file_url ? (
                                        <a
                                            href={file.signed_url || file.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0"
                                            title="Unduh lampiran soal"
                                        >
                                            <Download size={18} />
                                        </a>
                                    ) : null}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="space-y-3 pt-2 border-t border-gray-100">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Jenis Pengumpulan</h2>
                        <span className="px-4 py-2 rounded-xl bg-[#E6E6FA] border border-[#000080]/20 text-[#000080] font-semibold text-[15px] inline-flex items-center gap-2">
                            <CheckCircle size={16} className="text-[#000080]" /> PDF
                        </span>
                    </div>
                </div>

                {/* KARTU 2: STATUS PENGIRIMAN */}
                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Pengumpulan</h2>
                        <span className={`px-3.5 py-1 border rounded-lg text-[15px] font-semibold flex items-center gap-1.5 ${
                            mySubmission?.is_late
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-[#E6E6FA] text-[#000080] border-[#000080]/20'
                        }`}>
                            <CheckCircle size={16} />
                            {mySubmission?.is_late ? 'Terlambat' : 'Terkirim'}
                        </span>
                    </div>

                    <div className="space-y-6">
                        <div className="p-6 bg-[#E6E6FA]/50 border border-[#000080]/20 rounded-2xl flex items-start gap-4">
                            <div className="p-2.5 bg-[#000080] text-white rounded-full mt-0.5 shrink-0">
                                <CheckCircle size={20} />
                            </div>
                            <div>
                                <h3 className="font-bold text-[16px] text-[#17242E]">
                                    {isGraded
                                        ? `Tugas telah diperiksa guru (Nilai: ${mySubmission.score} / 100)`
                                        : 'Tugas berhasil terkirim!'}
                                </h3>
                                <p className="text-[15px] font-medium text-[#71808D] mt-0.5">
                                    {isGraded
                                        ? 'Guru telah memberikan penilaian pada tugas yang Anda kumpulkan.'
                                        : 'Tugasmu sudah diterima di sistem. Lampiran tersimpan untuk diperiksa oleh guru.'}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-gray-100 text-[15px]">
                            <div>
                                <p className="text-[#71808D] text-[12px] uppercase font-semibold tracking-wider">Dikumpulkan oleh</p>
                                <p className="font-medium text-[#17242E] mt-1">{studentName}</p>
                            </div>
                            <div>
                                <p className="text-[#71808D] text-[12px] uppercase font-semibold tracking-wider">Waktu pengumpulan</p>
                                <p className="font-medium text-[#17242E] mt-1">
                                    {mySubmission?.submitted_at_formatted || 'Tersimpan'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[#71808D] text-[12px] uppercase font-semibold tracking-wider">Status pengumpulan</p>
                                <p className={`font-semibold mt-1 ${
                                    mySubmission?.is_late ? 'text-amber-700' : 'text-emerald-700'
                                }`}>
                                    {mySubmission?.is_late ? 'Terkirim (Terlambat)' : 'Sudah dikumpulkan'}
                                </p>
                            </div>
                            <div>
                                <p className="text-[#71808D] text-[12px] uppercase font-semibold tracking-wider">Percobaan</p>
                                <p className="font-semibold text-[#000080] mt-1">
                                    Percobaan ke-{mySubmission?.submission_attempt || 1}
                                </p>
                            </div>
                        </div>

                        {/* CATATAN SISWA JIKA ADA */}
                        {mySubmission?.feedback && (
                            <div className="space-y-2 pt-2 border-t border-gray-100">
                                <p className="text-[12px] font-semibold text-[#71808D] uppercase tracking-wider">
                                    FEEDBACK GURU
                                </p>
                                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-[15px] text-emerald-950 leading-relaxed font-medium">
                                    {mySubmission.feedback}
                                </div>
                            </div>
                        )}

                        <div className="space-y-3 pt-2 border-t border-gray-100">
                            <div className="flex flex-wrap justify-between items-center gap-2">
                                <p className="text-[12px] font-semibold text-[#71808D] uppercase tracking-wider">
                                    BERKAS YANG DIKUMPULKAN
                                </p>
                                <span className="text-[15px] font-medium text-[#71808D]">
                                    {mySubmission?.submission_files?.length || 0} berkas
                                </span>
                            </div>

                            {submittedFile ? (
                                <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0">
                                            <FileText size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-semibold text-[#17242E] truncate">
                                                {submittedFile.file_name}
                                            </p>
                                            <p className="text-[15px] font-medium text-[#71808D]">
                                                {submittedFile.file_type || 'PDF'} • {submittedFile.file_size_formatted || `${Math.round((submittedFile.file_size || 0) / 1024)} KB`}
                                            </p>
                                        </div>
                                    </div>
                                    {submittedFile.signed_url || submittedFile.file_url ? (
                                        <a
                                            href={stripDownloadParam(submittedFile.signed_url || submittedFile.file_url)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0"
                                            title="Buka di tab baru"
                                            aria-label="Buka di tab baru"
                                        >
                                            <ExternalLink size={18} />
                                        </a>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl text-[15px] font-medium text-[#71808D]">
                                    Tidak ada file yang tercatat pada submission ini.
                                </div>
                            )}

                            {/* FILE KOREKSI GURU (KONDISIONAL) */}
                            {mySubmission?.correction_files && mySubmission.correction_files.length > 0 && (
                                <div className="space-y-3 pt-3 border-t border-gray-100">
                                    <div className="flex flex-wrap justify-between items-center gap-2">
                                        <p className="text-[12px] font-semibold text-[#71808D] uppercase tracking-wider">
                                            FILE KOREKSI GURU
                                        </p>
                                        <span className="text-[15px] font-medium text-[#71808D]">
                                            {mySubmission.correction_files.length} berkas
                                        </span>
                                    </div>

                                    {mySubmission.correction_files.map((file, idx) => (
                                        <div
                                            key={file.id || idx}
                                            className="flex flex-wrap items-center justify-between gap-3 p-4 bg-emerald-50/50 border border-emerald-200 rounded-2xl"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                                                    <FileText size={20} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[15px] font-semibold text-[#17242E] truncate">
                                                        {file.file_name}
                                                    </p>
                                                    <p className="text-[15px] font-medium text-[#71808D]">
                                                        {file.file_type || 'PDF'} • {file.file_size_formatted || `${Math.round((file.file_size || 0) / 1024)} KB`}
                                                    </p>
                                                </div>
                                            </div>
                                            {file.signed_url || file.file_url ? (
                                                <a
                                                    href={stripDownloadParam(file.signed_url || file.file_url)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0"
                                                    title="Buka di tab baru"
                                                    aria-label="Buka di tab baru"
                                                >
                                                    <ExternalLink size={18} />
                                                </a>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                <p className="text-[15px] font-medium italic">
                                    {isGraded ? (
                                        <span className="text-emerald-700 font-semibold">
                                            ✓ Tugas telah selesai diperiksa oleh guru.
                                        </span>
                                    ) : (
                                        <span className="text-amber-700">
                                            ⏳ Tugas menunggu pemeriksaan guru.
                                        </span>
                                    )}
                                </p>

                                {canResubmit && onKeKirimUlang && (
                                    <button
                                        type="button"
                                        onClick={onKeKirimUlang}
                                        className="px-4 py-2.5 bg-white border border-[#000080] text-[#000080] hover:bg-[#E6E6FA]/50 rounded-xl text-[15px] font-semibold transition flex items-center gap-2 cursor-pointer shadow-xs"
                                    >
                                        <RefreshCw size={15} />
                                        <span>Kirim Ulang Berkas</span>
                                    </button>
                                )}
                            </div>
                        </div>

                    </div>
                </div>

            </main>
        </div>
    );
};

const StatusTugasSiswaWithBoundary = (props) => (
    <ErrorBoundary>
        <StatusTugasSiswa {...props} />
    </ErrorBoundary>
);

export default StatusTugasSiswaWithBoundary;