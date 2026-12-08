import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ArrowLeft, FileText, Download,
    Calendar, Clock, CheckCircle, AlertCircle, Loader2
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import ToastB5 from '../../../components/B5/ToastB5';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';
import { getStudentAssignmentDetail, getStudentMySubmission, downloadFileDirect } from './studentApi';

const DetailTugasSiswa = ({
    tugasId,
    onKembali,
    onKeDashboard,
    onKeProfil,
    onPilihNotif,
    onKeKirimTugas,
    onKeStatusTugas,
    onKeNilai,
}) => {
    const navigate = useNavigate();
    const [tugas, setTugas] = useState(null);
    const [mySubmission, setMySubmission] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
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

    const fetchTugasDetail = async () => {
        if (!tugasId) {
            setTugas({
                title: "Latihan Mandiri: Grafik Parabola",
                kelas_nama: "Matematika Kelas X-A",
                guru_nama: "Karina",
                guru_role: "Guru Matematika",
                start_date: "20 Jan 2026",
                start_time: "10:00 AM",
                due_date: "27 Jan 2026",
                due_time: "23:59",
                instructions: `Selesaikan 5 soal sistem persamaan linear dua variabel. Gunakan metode eliminasi atau substitusi. Lampirkan langkah-langkah penyelesaian dan jawaban akhir.\n\nPastikan jawaban akhir ditulis dengan jelas dan konsisten dengan format yang diminta.`,
                instructions_list: [
                    "Gunakan metode eliminasi atau substitusi.",
                    "Lampirkan langkah-langkah penyelesaian.",
                    "Tulis jawaban akhir dengan jelas."
                ],
                submission_type: "PDF",
                assignment_files: [
                    {
                        id: 1,
                        file_name: "latihan_grafik_parabola.pdf",
                        file_size: 2516582,
                        file_url: "#"
                    }
                ]
            });
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);
            const [detailRes, subRes] = await Promise.all([
                getStudentAssignmentDetail(tugasId),
                getStudentMySubmission(tugasId).catch(() => null),
            ]);
            setTugas(detailRes);
            setMySubmission(subRes || detailRes?.my_submission || null);
        } catch (err) {
            console.error('Error fetching detail tugas:', err);
            setError(err.message || 'Gagal memuat detail tugas');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTugasDetail();
    }, [tugasId]);

    if (loading) {
        return (
            <div
                className="flex justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                Memuat detail tugas...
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

    const isSubmitted = Boolean(mySubmission);
    const isGraded = isSubmitted && mySubmission.score !== null;
    const isDeadlinePassed = tugas?.deadline_raw ? new Date() > new Date(tugas.deadline_raw) : false;
    const canSubmit = !isGraded && (!isDeadlinePassed || Boolean(tugas?.allow_late_submission));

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

            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
                <TopbarSiswa
                    searchTerm={searchTerm}
                    onSearchChange={(val) => setSearchTerm(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                    onPilihNotif={onPilihNotif}
                />

                {/* BREADCRUMB INTERAKTIF */}
                {(() => {
                    const activeCourseId = tugas?.course_id || localStorage.getItem('student_active_course_id');
                    let savedCourseName = '';
                    try {
                        const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
                        if (saved && (!activeCourseId || saved.id === activeCourseId)) {
                            savedCourseName = saved.nama || saved.title || '';
                        }
                    } catch { /* ignore */ }
                    const courseLabel =
                        tugas?.course_name ||
                        tugas?.kelas_nama ||
                        savedCourseName ||
                        'Mata Pelajaran';
                    const tugasTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=tugas` : '/kelas-saya';
                    const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas-saya';

                    return (
                        <BreadcrumbB5
                            backTo={tugasTabUrl}
                            onBack={onKembali}
                            items={[
                                { label: 'Beranda', to: '/dashboard-siswa' },
                                { label: 'Kelas Saya', to: '/kelas-saya' },
                                { label: courseLabel, to: courseUrl },
                                { label: 'Tugas', to: tugasTabUrl },
                                { label: tugas?.title || 'Detail Tugas' },
                            ]}
                        />
                    );
                })()}

                {/* KARTU UTAMA DETAIL TUGAS */}
                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full">
                    <div>
                        <h1 className="text-[28px] font-bold text-[#17242E]">{tugas?.title || 'Latihan Mandiri: Grafik Parabola'}</h1>
                        <p className="text-[15px] font-medium text-[#71808D] mt-1">Kelas: {tugas?.class_name || tugas?.kelas_nama || 'Matematika Kelas X-A'}</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[16px] shadow-2xs shrink-0">
                            {tugas?.teacher_name ? tugas.teacher_name.charAt(0).toUpperCase() : (tugas?.guru_nama ? tugas.guru_nama.charAt(0).toUpperCase() : 'G')}
                        </div>
                        <div>
                            <p className="text-[15px] font-semibold text-[#17242E]">{tugas?.teacher_name || tugas?.guru_nama || 'Guru Pengampu'}</p>
                            <p className="text-[15px] font-medium text-[#71808D]">{tugas?.guru_role || (tugas?.subject_name ? `Guru ${tugas.subject_name}` : 'Guru Mata Pelajaran')}</p>
                        </div>
                    </div>

                    {/* GRID WAKTU */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Tanggal Mulai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Calendar size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.start_date || (tugas?.start_at_raw ? new Date(tugas.start_at_raw).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '20 Jan 2026')}</span>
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
                                <span>{tugas?.due_date || (tugas?.deadline_raw ? new Date(tugas.deadline_raw).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '27 Jan 2026')}</span>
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

                    {/* INSTRUKSI */}
                    <div className="space-y-3">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Instruksi</h2>
                        <div className="p-5 rounded-2xl bg-[#E6E6FA]/40 border border-[#000080]/15 space-y-3 text-[15px] font-medium text-[#17242E] leading-relaxed">
                            <div
                                className="[&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizeRichHtml(tugas?.instructions || 'Selesaikan soal sesuai petunjuk guru.'),
                                }}
                            />
                        </div>
                    </div>

                    {/* LAMPIRAN */}
                    <div className="space-y-3">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Lampiran</h2>
                        {tugas?.assignment_files && tugas.assignment_files.length > 0 ? (
                            tugas.assignment_files.map((file, idx) => (
                                <div key={file.id || idx} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl mb-2">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0">
                                            <FileText size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-semibold text-[#17242E] truncate">{file.file_name || 'Lampiran Tugas'}</p>
                                            <p className="text-[15px] font-medium text-[#71808D]">
                                                {file.file_type || 'PDF'} • {file.file_size ? `${Math.round(file.file_size / 1024)} KB` : 'Lampiran'}
                                            </p>
                                        </div>
                                    </div>
                                    {file.file_url || file.signed_url ? (
                                        <button
                                            type="button"
                                            disabled={downloadingFile === (file.id || file.file_name)}
                                            onClick={() => handleDownloadFile(file.signed_url || file.file_url, file.file_name || 'Lampiran_Tugas.pdf', file.id)}
                                            className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
                                            title="Unduh lampiran"
                                        >
                                            {downloadingFile === (file.id || file.file_name) ? (
                                                <Loader2 size={18} className="animate-spin" />
                                            ) : (
                                                <Download size={18} />
                                            )}
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setToast({ message: 'File tidak dapat diakses.', type: 'error' })}
                                            className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs shrink-0"
                                        >
                                            <Download size={18} />
                                        </button>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl text-[15px] font-medium text-[#71808D]">
                                Tidak ada lampiran berkas pada tugas ini.
                            </div>
                        )}
                    </div>

                    {/* JENIS PENGUMPULAN & STATUS AKSI */}
                    <div className="space-y-4 pt-2 border-t border-gray-100">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Jenis Pengumpulan</h2>
                        <div className="flex flex-wrap items-center gap-2">
                            {String(tugas?.submission_type || 'PDF')
                                .split(',')
                                .map((f) => f.trim().toUpperCase())
                                .filter(Boolean)
                                .map((fmt) => (
                                    <span
                                        key={fmt}
                                        className="px-4 py-2 rounded-xl bg-[#E6E6FA] border border-[#000080]/20 text-[#000080] font-semibold text-[15px] flex items-center gap-2 shadow-2xs"
                                    >
                                        <CheckCircle size={16} className="text-[#000080]" /> {fmt}
                                    </span>
                                ))}
                        </div>
                    </div>

                    {/* STATUS PENGUMPULAN INFO BOX */}
                    {isSubmitted && (
                        <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-[15px] font-medium ${isGraded
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : mySubmission?.is_late
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-[#E6E6FA]/50 border-[#000080]/20 text-[#000080]'
                            }`}>
                            <div className="flex items-center gap-2.5">
                                <CheckCircle size={18} className="shrink-0" />
                                <div>
                                    <p className="font-semibold">
                                        {isGraded
                                            ? `Tugas telah dinilai — Skor: ${mySubmission.score} / 100`
                                            : `Tugas sudah dikumpulkan (${mySubmission?.is_late ? 'Terlambat' : 'Tepat Waktu'})`}
                                    </p>
                                    <p className="text-[15px] font-medium opacity-85">
                                        Percobaan ke-{mySubmission.submission_attempt || 1} • Dikumpulkan pada: {mySubmission.submitted_at_formatted || 'Tersimpan'}
                                    </p>
                                </div>
                            </div>
                            {isGraded && (
                                <span className="px-3 py-1 bg-emerald-600 text-white font-semibold rounded-xl text-[15px]">
                                    Selesai
                                </span>
                            )}
                        </div>
                    )}

                    {!isSubmitted && isDeadlinePassed && !tugas?.allow_late_submission && (
                        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2.5 text-[15px]">
                            <AlertCircle size={18} className="shrink-0" />
                            <p className="font-medium">
                                Batas waktu pengumpulan telah berakhir dan tugas ini tidak menerima pengumpulan terlambat.
                            </p>
                        </div>
                    )}

                    {/* TOMBOL AKSI PENGUMPULAN */}
                    <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-gray-100">
                        {isSubmitted && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (onKeStatusTugas) onKeStatusTugas();
                                    else if (tugasId || tugas?.id) navigate(`/kelas/detail/tugas/${tugasId || tugas?.id}/terkirim`);
                                }}
                                className="px-5 py-3 rounded-2xl text-[15px] font-semibold text-[#000080] border border-[#000080] hover:bg-[#E6E6FA]/50 transition cursor-pointer shadow-xs"
                            >
                                LIHAT STATUS PENGUMPULAN
                            </button>
                        )}

                        {isGraded ? (
                            <button
                                type="button"
                                disabled
                                className="px-6 py-3 rounded-2xl text-[15px] font-semibold text-[#71808D] bg-gray-100 cursor-not-allowed shadow-none"
                                title="Tugas sudah dinilai oleh guru dan tidak dapat dikirim ulang"
                            >
                                SUDAH DINILAI
                            </button>
                        ) : canSubmit ? (
                            <button
                                type="button"
                                onClick={() => {
                                    if (onKeKirimTugas) onKeKirimTugas();
                                    else if (tugasId || tugas?.id) navigate(`/kelas/detail/tugas/${tugasId || tugas?.id}/kirim`);
                                }}
                                className="px-7 py-3 rounded-2xl text-[15px] font-semibold text-white transition cursor-pointer shadow-sm flex items-center gap-2 bg-[#000080] hover:bg-[#000060]"
                            >
                                {isSubmitted ? 'KIRIM ULANG TUGAS' : 'KUMPULKAN TUGAS'}
                            </button>
                        ) : (
                            <button
                                type="button"
                                disabled
                                className="px-6 py-3 rounded-2xl text-[15px] font-semibold text-[#71808D] bg-gray-100 cursor-not-allowed shadow-none"
                                title="Batas waktu telah berakhir"
                            >
                                PENGUMPULAN DITUTUP
                            </button>
                        )}
                    </div>

                </div>
            </main>
        </div>
    );
};

export default DetailTugasSiswa;