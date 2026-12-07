import React, { useState, useEffect } from 'react';
import { ArrowLeft, FileText, CheckCircle, Download, AlertCircle, Clock, Loader2 } from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import { getStudentGradeDetail, downloadFileDirect } from './studentApi';

const DetailNilaiSiswa = ({ nilaiId, onKembali, onKeDashboard, onKeProfil, onPilihNotif }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [detailNilai, setDetailNilai] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [downloadingId, setDownloadingId] = useState(null);

    const handleDownloadFile = async (url, fileName, fileId) => {
        if (!url) return;
        const targetId = fileId || fileName;
        try {
            setDownloadingId(targetId);
            await downloadFileDirect(url, fileName);
        } catch (err) {
            console.error('Download error:', err);
        } finally {
            setDownloadingId(null);
        }
    };

    useEffect(() => {
        const fetchDetail = async () => {
            if (!nilaiId) {
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                setError(null);
                const data = await getStudentGradeDetail(nilaiId);
                setDetailNilai(data);
            } catch (err) {
                console.error('[DetailNilaiSiswa] Error:', err);
                setError(err.message || 'Gagal memuat detail penilaian.');
            } finally {
                setLoading(false);
            }
        };
        fetchDetail();
    }, [nilaiId]);

    if (loading) {
        return (
            <div
                className="flex justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                Memuat detail penilaian...
            </div>
        );
    }

    if (error) {
        return (
            <div
                className="flex flex-col justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D] gap-3"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                <AlertCircle size={24} className="text-red-500" />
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

    if (!detailNilai) {
        return (
            <div
                className="flex flex-col justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D] gap-3"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                <p className="font-medium">Data penilaian tidak tersedia.</p>
                <button
                    onClick={onKembali}
                    className="px-4 py-2 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-semibold transition cursor-pointer"
                >
                    Kembali
                </button>
            </div>
        );
    }

    const isGraded = detailNilai.isGraded && detailNilai.nilai !== null;
    const initials = detailNilai.namaSiswa
        ? detailNilai.namaSiswa.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
        : 'S';

    return (
        <div
            className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >
            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => { if (menu === 'beranda' && onKembali) onKembali(); }}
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
                    const activeCourseId = detailNilai?.course_id || localStorage.getItem('student_active_course_id');
                    let savedCourseName = '';
                    try {
                        const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
                        if (saved && (!activeCourseId || saved.id === activeCourseId)) {
                            savedCourseName = saved.nama || saved.title || '';
                        }
                    } catch { /* ignore */ }
                    const courseLabel =
                        detailNilai?.course_name ||
                        savedCourseName ||
                        'Mata Pelajaran';
                    const nilaiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=nilai` : '/kelas-saya';
                    const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas-saya';

                    return (
                        <BreadcrumbB5
                            backTo={nilaiTabUrl}
                            onBack={onKembali}
                            items={[
                                { label: 'Beranda', to: '/dashboard-siswa' },
                                { label: 'Kelas Saya', to: '/kelas-saya' },
                                { label: courseLabel, to: courseUrl },
                                { label: 'Nilai', to: nilaiTabUrl },
                                { label: 'Detail Nilai' },
                            ]}
                        />
                    );
                })()}

                {/* BAGIAN ATAS: INFO SISWA & LINGKARAN NILAI */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

                    {/* KARTU KIRI: DETAIL PENGUMPULAN */}
                    <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex flex-col justify-between">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[18px] shadow-xs shrink-0">
                                    {initials}
                                </div>
                                <div>
                                    <h2 className="text-[20px] font-bold text-[#17242E]">{detailNilai.namaSiswa}</h2>
                                    <p className="text-[15px] font-medium text-[#71808D] mt-0.5">NIS: {detailNilai.nis}</p>
                                </div>
                            </div>
                            <span className={`px-3.5 py-1.5 rounded-xl text-[15px] font-semibold flex items-center gap-1.5 shadow-xs ${
                                isGraded
                                    ? 'bg-[#000080] text-white'
                                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}>
                                {isGraded ? <CheckCircle size={16} /> : <Clock size={16} />}
                                {isGraded ? 'SUDAH DINILAI' : 'MENUNGGU PENILAIAN'}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 mt-6 border-t border-gray-100 text-[15px]">
                            <div>
                                <p className="text-[#71808D] text-[15px] uppercase font-semibold tracking-wider">KELAS</p>
                                <p className="font-medium text-[#17242E] mt-1">{detailNilai.kelas}</p>
                            </div>
                            <div>
                                <p className="text-[#71808D] text-[15px] uppercase font-semibold tracking-wider">WAKTU PENGUMPULAN</p>
                                <p className="font-medium text-[#17242E] mt-1">{detailNilai.waktuPengumpulan}</p>
                            </div>
                            <div className="sm:col-span-2">
                                <p className="text-[#71808D] text-[15px] uppercase font-semibold tracking-wider">TUGAS</p>
                                <p className="font-medium text-[#17242E] mt-1">{detailNilai.namaTugas}</p>
                            </div>
                        </div>
                    </div>

                    {/* KARTU KANAN: LINGKARAN NILAI */}
                    <div className="bg-[#000080] p-8 rounded-3xl text-white flex flex-col items-center justify-center text-center shadow-md relative overflow-hidden">
                        <p className="text-[15px] font-semibold uppercase tracking-wider text-[#E6E6FA] mb-4">NILAI</p>
                        <div className="w-32 h-32 rounded-full border-4 border-dashed border-[#E6E6FA]/60 flex flex-col items-center justify-center bg-[#000060]/50 shadow-inner">
                            <span className="text-[36px] font-bold tracking-tight">
                                {isGraded ? detailNilai.nilai : '—'}
                            </span>
                        </div>
                        <p className="text-[15px] font-medium text-[#E6E6FA] mt-4">KKM: {detailNilai.kkm || 75}</p>
                    </div>

                </div>

                {/* BAGIAN BAWAH: KONDISIONAL BERDASARKAN ADA/TIDAKNYA FEEDBACK */}
                {isGraded ? (
                    detailNilai.hasFeedback ? (
                        <>
                            {/* KOTAK UMPAN BALIK GURU (jika ada feedbackText) */}
                            {detailNilai.feedbackText && (
                                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3 mb-6">
                                    <h3 className="text-[18px] font-bold text-[#17242E]">Umpan Balik Guru</h3>
                                    <div className="p-5 rounded-2xl bg-[#E6E6FA]/40 border border-[#000080]/15 text-[15px] text-[#17242E] leading-relaxed font-medium">
                                        {detailNilai.feedbackText}
                                    </div>
                                </div>
                            )}

                            {/* KOTAK FILE HASIL KOREKSI */}
                            {detailNilai.correction_files && detailNilai.correction_files.length > 0 ? (
                                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                                    <div className="flex flex-wrap justify-between items-center gap-3">
                                        <div>
                                            <h3 className="text-[18px] font-bold text-[#17242E]">File</h3>
                                            <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Hasil koreksi tinjauan guru</p>
                                        </div>
                                        <span className="px-3 py-1 bg-[#E6E6FA] text-[#000080] border border-[#000080]/20 rounded-lg text-[15px] font-semibold">
                                            SUDAH KOREKSI
                                        </span>
                                    </div>

                                    {detailNilai.correction_files.map((file, idx) => (
                                        <div key={file.id || idx} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0"><FileText size={20} /></div>
                                                <div className="min-w-0">
                                                    <p className="text-[15px] font-semibold text-[#17242E] truncate">{file.file_name}</p>
                                                    <p className="text-[15px] font-medium text-[#71808D]">
                                                        {file.file_type || 'PDF'} • {file.file_size_formatted || 'Hasil koreksi guru'}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0">
                                                {(file.signed_url || file.file_url) && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            disabled={downloadingId === (file.id || file.file_name)}
                                                            onClick={() => handleDownloadFile(file.signed_url || file.file_url, file.file_name, file.id)}
                                                            className="px-4 py-2 bg-white border border-[#000080]/20 hover:bg-[#E6E6FA]/50 text-[#17242E] font-semibold text-[15px] rounded-xl transition cursor-pointer shadow-2xs flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                                                        >
                                                            {downloadingId === (file.id || file.file_name) ? (
                                                                <>
                                                                    <Loader2 size={15} className="animate-spin text-[#000080]" />
                                                                    <span>Mengunduh...</span>
                                                                </>
                                                            ) : (
                                                                <span>Unduh</span>
                                                            )}
                                                        </button>
                                                        <a
                                                            href={file.signed_url || file.file_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-5 py-2 bg-[#000080] hover:bg-[#000060] text-white font-semibold text-[15px] rounded-xl transition cursor-pointer shadow-2xs inline-flex items-center"
                                                        >
                                                            Buka
                                                        </a>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                /* Jika ada feedback teks tapi TIDAK ada file koreksi */
                                !detailNilai.feedbackText && (
                                    <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                                        <div className="flex flex-wrap justify-between items-center gap-3">
                                            <div>
                                                <h3 className="text-[18px] font-bold text-[#17242E]">Detail Nilai</h3>
                                                <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Guru hanya memberikan nilai tanpa umpan balik dan lampiran koreksi.</p>
                                            </div>
                                            <span className="px-3 py-1 bg-[#E6E6FA] text-[#000080] border border-[#000080]/20 rounded-lg text-[15px] font-semibold">
                                                NILAI SAJA
                                            </span>
                                        </div>

                                        <div className="p-5 rounded-2xl bg-gray-50 border border-[#000080]/15 flex items-center gap-3">
                                            <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0"><FileText size={20} /></div>
                                            <div>
                                                <h4 className="text-[16px] font-semibold text-[#17242E]">Nilai akhir telah ditetapkan</h4>
                                                <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Tidak ada umpan balik maupun file koreksi yang diunggah oleh guru.</p>
                                            </div>
                                        </div>
                                    </div>
                                )
                            )}
                        </>
                    ) : (
                        /* TAMPILAN JIKA GURU HANYA MEMBERIKAN NILAI SAJA (TANPA FEEDBACK/KOREKSI) */
                        <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                            <div className="flex flex-wrap justify-between items-center gap-3">
                                <div>
                                    <h3 className="text-[18px] font-bold text-[#17242E]">Detail Nilai</h3>
                                    <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Guru hanya memberikan nilai tanpa umpan balik dan lampiran koreksi.</p>
                                </div>
                                <span className="px-3 py-1 bg-[#E6E6FA] text-[#000080] border border-[#000080]/20 rounded-lg text-[15px] font-semibold">
                                    NILAI SAJA
                                </span>
                            </div>

                            <div className="p-5 rounded-2xl bg-gray-50 border border-[#000080]/15 flex items-center gap-3">
                                <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0"><FileText size={20} /></div>
                                <div>
                                    <h4 className="text-[16px] font-semibold text-[#17242E]">Nilai akhir telah ditetapkan</h4>
                                    <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Tidak ada umpan balik maupun file koreksi yang diunggah oleh guru.</p>
                                </div>
                            </div>
                        </div>
                    )
                ) : (
                    /* TAMPILAN JIKA BELUM DINILAI */
                    <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                        <div className="flex flex-wrap justify-between items-center gap-3">
                            <div>
                                <h3 className="text-[18px] font-bold text-[#17242E]">Status Penilaian</h3>
                                <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Tugas sedang menunggu pemeriksaan guru.</p>
                            </div>
                            <span className="px-3 py-1 bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[15px] font-semibold">
                                MENUNGGU PENILAIAN
                            </span>
                        </div>

                        <div className="p-5 rounded-2xl bg-amber-50/60 border border-amber-200 flex items-center gap-3">
                            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl shrink-0"><Clock size={20} /></div>
                            <div>
                                <h4 className="text-[16px] font-semibold text-[#17242E]">Tugas sudah dikumpulkan</h4>
                                <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Guru belum memberikan nilai pada tugas ini. Silakan cek kembali nanti.</p>
                            </div>
                        </div>
                    </div>
                )}

            </main>
        </div>
    );
};

export default DetailNilaiSiswa;