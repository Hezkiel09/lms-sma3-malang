import React, { useState, useEffect } from 'react';
import {
    ArrowLeft, FileText, Download,
    Calendar, BookOpen, CheckCircle, Layers, Loader2, ExternalLink, Paperclip
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import ToastB5 from '../../../components/B5/ToastB5';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';
import { getStudentMaterialDetail, toggleStudentMaterialComplete, downloadFileDirect } from './studentApi';

const getFileExtension = (fileName = '') => {
    const parts = String(fileName || '').toLowerCase().split('.');
    return parts.length > 1 ? parts.pop() : '';
};

const isPdfFile = (file) => {
    const fType = String(file?.file_type || '').toLowerCase();
    const ext = getFileExtension(file?.file_name);
    return fType === 'application/pdf' || ext === 'pdf';
};

const isImageFile = (file) => {
    const fType = String(file?.file_type || '').toLowerCase();
    const ext = getFileExtension(file?.file_name);
    return fType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
};

const getFileTypeLabel = (fileName = '', fileType = '') => {
    const fType = String(fileType || '').toLowerCase();
    const ext = getFileExtension(fileName);
    if (fType === 'link') return 'Tautan URL';
    if (ext === 'pdf' || fType === 'application/pdf') return 'PDF File';
    if (['doc', 'docx'].includes(ext) || fType.includes('wordprocessingml') || fType === 'application/msword') return 'Word Document';
    if (['ppt', 'pptx'].includes(ext) || fType.includes('presentationml') || fType.includes('powerpoint')) return 'PowerPoint';
    if (['xls', 'xlsx'].includes(ext) || fType.includes('spreadsheetml') || fType.includes('excel')) return 'Excel Spreadsheet';
    if (['zip', 'rar'].includes(ext) || fType.includes('zip')) return 'Arsip ZIP';
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || fType.startsWith('image/')) return 'Gambar';
    return ext ? `File ${ext.toUpperCase()}` : 'Dokumen';
};

const extractYouTubeVideoId = (url = '') => {
    if (!url) return null;
    try {
        const parsed = new URL(url);
        const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
        if (host === 'youtu.be') {
            return parsed.pathname.split('/').filter(Boolean)[0] || null;
        }
        if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
            if (parsed.pathname === '/watch') {
                return parsed.searchParams.get('v') || null;
            }
            const parts = parsed.pathname.split('/').filter(Boolean);
            if (['shorts', 'embed', 'live'].includes(parts[0])) {
                return parts[1] || null;
            }
        }
    } catch {
        return null;
    }
    return null;
};

const DetailMateriSiswa = ({ materialId, onKembali, onKeDashboard, onKeProfil, onPilihNotif }) => {
    const [material, setMaterial] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [downloadingFile, setDownloadingFile] = useState(null);
    const [toastMsg, setToastMsg] = useState('');

    const handleDownloadFile = async (url, fileName) => {
        if (!url) return;
        try {
            setDownloadingFile(fileName);
            await downloadFileDirect(url, fileName);
        } catch (err) {
            console.error('Download error:', err);
        } finally {
            setDownloadingFile(null);
        }
    };

    const formatSafeDate = (val, options = { day: 'numeric', month: 'short', year: 'numeric' }, fallback = '12 Okt 2026') => {
        if (!val) return fallback;
        const d = new Date(val);
        return isNaN(d.getTime()) ? val : d.toLocaleDateString('id-ID', options);
    };

    // State interaktif untuk tombol "Mark as Completed"
    const [isCompleted, setIsCompleted] = useState(false);
    const [togglingComplete, setTogglingComplete] = useState(false);

    const handleToggleComplete = async () => {
        if (!materialId || togglingComplete) return;
        try {
            setTogglingComplete(true);
            const res = await toggleStudentMaterialComplete(materialId);
            setIsCompleted(Boolean(res?.is_completed));
        } catch (err) {
            console.error('Gagal mengubah status selesai materi:', err);
        } finally {
            setTogglingComplete(false);
        }
    };

    const fetchMaterialDetail = async () => {
        if (!materialId) {
            // Data dummy/fallback jika materialId belum dikirim secara spesifik
            setMaterial({
                title: "Persamaan Garis Lurus",
                description: `Materi ini membahas konsep dasar persamaan garis lurus, gradien, dan grafiknya. Peserta didik akan memahami cara menentukan gradien dari dua titik, menulis bentuk umum persamaan garis, serta mengenali hubungan antara gradien, kemiringan, dan posisi garis pada bidang koordinat.\n\nMelalui materi ini, peserta didik juga akan belajar menggambar grafik garis lurus dari persamaan yang diberikan serta menerapkan konsep tersebut untuk menyelesaikan masalah sehari-hari yang terkait dengan perubahan posisi, kecepatan, atau keterhubungan antar titik.\n\nTujuan:\n1. Menentukan gradien dan persamaan garis lurus dari titik atau grafik yang diketahui.\n2. Menggambar grafik garis lurus dan menerapkannya untuk menyelesaikan masalah sehari-hari.`,
                created_at: "2026-10-12",
                status: "published",
                section: { title: "Persamaan Garis Lurus" },
                material_files: [
                    {
                        id: 1,
                        file_name: "Garis Lurus.pdf",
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

            const result = await getStudentMaterialDetail(materialId);
            setMaterial(result);
            setIsCompleted(Boolean(result?.is_completed));
        } catch (err) {
            console.error('Error fetching detail materi:', err);
            setError(err.message || 'Gagal memuat detail materi');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMaterialDetail();
    }, [materialId]);

    if (loading) {
        return (
            <div
                className="flex justify-center items-center h-screen bg-white text-[15px] font-medium text-[#71808D]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                Memuat detail materi...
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
                    onClick={() => onKembali?.(material)}
                    className="px-4 py-2 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-semibold transition cursor-pointer"
                >
                    Kembali
                </button>
            </div>
        );
    }

    return (
        <div
            className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >

            {/* SIDEBAR SISWA */}
            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => {
                    if (menu === 'beranda' && onKembali) onKembali();
                }}
            />

            {/* MAIN CONTENT AREA */}
            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
                <ToastB5
                    message={toastMsg}
                    type="success"
                    onClose={() => setToastMsg('')}
                />

                {/* TOPBAR SISWA */}
                <TopbarSiswa
                    searchTerm={searchTerm}
                    onSearchChange={(val) => setSearchTerm(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                    onPilihNotif={onPilihNotif}
                />

                {/* BREADCRUMB INTERAKTIF */}
                {(() => {
                    const activeCourseId = material?.course_id || material?.section?.course_id || localStorage.getItem('student_active_course_id');
                    let savedCourseName = '';
                    try {
                        const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
                        if (saved && (!activeCourseId || saved.id === activeCourseId)) {
                            savedCourseName = saved.nama || saved.title || '';
                        }
                    } catch { /* ignore */ }
                    const courseLabel =
                        material?.course_name ||
                        material?.course?.name ||
                        (material?.subject_name && material?.class_name ? `${material.subject_name} ${material.class_name}` : material?.subject_name) ||
                        savedCourseName ||
                        'Mata Pelajaran';
                    const materiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=materi` : '/kelas-saya';
                    const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas-saya';

                    return (
                        <BreadcrumbB5
                            backTo={materiTabUrl}
                            onBack={() => onKembali?.(material)}
                            items={[
                                { label: 'Beranda', to: '/dashboard-siswa' },
                                { label: 'Kelas Saya', to: '/kelas-saya' },
                                { label: courseLabel, to: courseUrl },
                                { label: 'Materi', to: materiTabUrl },
                                { label: material?.title || 'Detail Materi' },
                            ]}
                        />
                    );
                })()}

                {/* HEADER JUDUL & TOMBOL MARK AS COMPLETED */}
                <div className="flex flex-wrap justify-between items-start gap-4 mb-6 w-full">
                    <div>
                        <h1 className="text-[28px] font-bold text-[#17242E]">{material?.title || 'Tanpa Judul'}</h1>

                        {/* SUB-INFO META */}
                        <div className="flex flex-wrap items-center gap-3 mt-2 text-[15px] font-medium text-[#71808D]">
                            <span className="flex items-center gap-1.5">
                                <Calendar size={16} className="text-[#000080]" />
                                {formatSafeDate(material?.created_at, { day: 'numeric', month: 'short', year: 'numeric' }, '12 Okt 2026')}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1.5">
                                <Layers size={16} className="text-[#000080]" />
                                {material?.section_title || material?.section?.title || material?.class_name || 'X-A'}
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1.5">
                                <BookOpen size={16} className="text-[#000080]" />
                                {material?.subject_name || 'Matematika'}
                            </span>
                        </div>
                    </div>

                    {/* TOMBOL INTERAKTIF MARK AS COMPLETED SESUAI FIGMA */}
                    <button
                        type="button"
                        disabled={togglingComplete}
                        onClick={handleToggleComplete}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[15px] font-semibold transition cursor-pointer shadow-xs shrink-0 disabled:opacity-60 ${isCompleted
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-[#E6E6FA] text-[#000080] hover:bg-[#D8D8F6]'
                            }`}
                    >
                        {togglingComplete ? (
                            <Loader2 size={18} className="animate-spin" />
                        ) : (
                            <CheckCircle size={18} className={isCompleted ? 'text-white' : 'text-[#000080]'} />
                        )}
                        {isCompleted ? 'Completed' : 'Mark as Completed'}
                    </button>
                </div>

                {/* MAIN LAYOUT GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                    {/* KOLOM KIRI */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* CARD DESKRIPSI MATERI */}
                        <div className="bg-white p-7 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                            <h2 className="text-[18px] font-bold text-[#17242E]">Deskripsi Materi</h2>
                            <div
                                className="b5-rich-html text-[#17242E] font-medium text-[15px] leading-relaxed space-y-2 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizeRichHtml(material?.description || 'Tidak ada deskripsi materi.'),
                                }}
                            />
                        </div>

                        {/* CARD PRATINJAU FILE */}
                        <div className="bg-white p-7 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                            <h2 className="text-[18px] font-bold text-[#17242E]">
                                {material?.material_files?.length > 0 && material.material_files.every((f) => f.file_type === 'link')
                                    ? 'Pratinjau'
                                    : 'Pratinjau File'}
                            </h2>

                            {material?.material_files && material.material_files.length > 0 ? (
                                <div className="space-y-4">
                                    {material.material_files.map((file) => {
                                        const fileLink = (file.signed_url || file.file_url || '').startsWith('http')
                                            ? (file.signed_url || file.file_url)
                                            : `http://localhost:5000/${file.file_url}`;

                                        const isLink = file.file_type === 'link';
                                        const isWordFile = !isLink && (file.file_name.endsWith('.docx') || file.file_name.endsWith('.doc'));

                                        return (
                                            <div key={file.id || 1} className="space-y-3">
                                                <p className="text-[13px] font-semibold text-[#000080]">{file.file_name}</p>

                                                {isLink ? (
                                                    (() => {
                                                        const youtubeId = extractYouTubeVideoId(fileLink);
                                                        if (youtubeId) {
                                                            return (
                                                                <div className="space-y-2.5">
                                                                    <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#000080]/15 bg-black">
                                                                        <iframe
                                                                            src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                                                                            title={file.file_name || 'Video YouTube'}
                                                                            className="w-full h-full border-0"
                                                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                                                            allowFullScreen
                                                                        />
                                                                    </div>
                                                                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                                                                        <span className="text-[15px] font-medium text-[#71808D] truncate">{fileLink}</span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => window.open(fileLink, '_blank', 'noopener,noreferrer')}
                                                                            className="text-[15px] font-semibold text-[#000080] hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                                                                        >
                                                                            <ExternalLink size={15} /> Buka di YouTube
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        }
                                                        return (
                                                            <div className="p-6 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
                                                                <div className="p-3 bg-white text-[#000080] rounded-2xl shadow-xs">
                                                                    <ExternalLink size={28} />
                                                                </div>
                                                                <span className="text-[15px] font-semibold uppercase tracking-wider bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded-lg border border-[#000080]/15 inline-block">
                                                                    TAUTAN (URL)
                                                                </span>
                                                                <p className="text-[15px] font-medium text-[#000080] break-all max-w-lg">{fileLink}</p>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => window.open(fileLink, '_blank', 'noopener,noreferrer')}
                                                                    className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white text-[15px] font-semibold rounded-xl transition flex items-center gap-2 shadow-xs cursor-pointer"
                                                                >
                                                                    <ExternalLink size={16} /> Buka Tautan
                                                                </button>
                                                            </div>
                                                        );
                                                    })()
                                                ) : isPdfFile(file) ? (
                                                    /* Jika PDF, aman ditampilkan di iframe */
                                                    <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-gray-50">
                                                        <iframe
                                                            src={fileLink}
                                                            title={file.file_name}
                                                            className="w-full h-[500px] border-0"
                                                        />
                                                    </div>
                                                ) : isImageFile(file) ? (
                                                    <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-gray-50 p-3 flex justify-center">
                                                        <img
                                                            src={fileLink}
                                                            alt={file.file_name}
                                                            className="max-h-[500px] object-contain rounded-xl"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="p-6 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
                                                        <div className="p-3 bg-white text-[#000080] rounded-2xl shadow-xs">
                                                            <FileText size={32} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[16px] font-semibold text-[#17242E]">{getFileTypeLabel(file.file_name, file.file_type)}</p>
                                                            <p className="text-[15px] font-medium text-[#71808D] mt-0.5">Pratinjau langsung tidak tersedia untuk format ini. Silakan unduh file untuk melihat isinya.</p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            disabled={downloadingFile === file.file_name}
                                                            onClick={() => handleDownloadFile(fileLink, file.file_name)}
                                                            className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white text-[15px] font-semibold rounded-xl transition flex items-center gap-2 shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                                        >
                                                            {downloadingFile === file.file_name ? (
                                                                <>
                                                                    <Loader2 size={16} className="animate-spin" />
                                                                    <span>Mengunduh...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <Download size={16} />
                                                                    <span>Unduh Dokumen</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-gray-50 p-4">
                                    <iframe
                                        src="https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
                                        title="Pratinjau PDF"
                                        className="w-full h-[500px] border-0"
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* KOLOM KANAN - SIDEBAR INFORMASI */}
                    <div className="space-y-6">

                        {/* CARD LAMPIRAN */}
                        <div className="bg-white p-5 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
                            <h3 className="flex items-center gap-2 text-[15px] font-semibold uppercase tracking-wider text-[#000080]">
                                <Paperclip size={16} />
                                LAMPIRAN
                            </h3>
                            {material?.material_files && material.material_files.length > 0 ? (
                                material.material_files.map((file) => {
                                    const fileLink = (file.signed_url || file.file_url || '').startsWith('http')
                                        ? (file.signed_url || file.file_url)
                                        : `http://localhost:5000/${file.file_url}`;
                                    const isLink = file.file_type === 'link';

                                    return (
                                        <div key={file.id || 1} className="flex items-center justify-between p-3.5 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="p-2.5 bg-white text-[#000080] rounded-xl shrink-0">
                                                    {isLink ? <ExternalLink size={18} /> : <FileText size={18} />}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[13px] font-semibold text-[#17242E] truncate">{file.file_name}</p>
                                                    <p className="text-[13px] font-medium text-[#71808D]">
                                                        {isLink ? 'Tautan URL' : `${file.file_size ? `${Math.round(file.file_size / 1024)} KB` : '2.4 MB'} • ${getFileTypeLabel(file.file_name, file.file_type)}`}
                                                    </p>
                                                </div>
                                            </div>
                                            {isLink ? (
                                                <button
                                                    type="button"
                                                    onClick={() => window.open(fileLink, '_blank', 'noopener,noreferrer')}
                                                    className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs shrink-0 ml-2 inline-flex items-center justify-center"
                                                    title="Buka tautan"
                                                >
                                                    <ExternalLink size={16} />
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={downloadingFile === file.file_name}
                                                    onClick={() => handleDownloadFile(fileLink, file.file_name)}
                                                    className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs shrink-0 ml-2 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center"
                                                    title="Unduh file"
                                                >
                                                    {downloadingFile === file.file_name ? (
                                                        <Loader2 size={16} className="animate-spin" />
                                                    ) : (
                                                        <Download size={16} />
                                                    )}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="flex items-center justify-between p-3.5 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2.5 bg-white text-[#000080] rounded-xl shrink-0">
                                            <FileText size={18} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-semibold text-[#17242E] truncate">Garis Lurus.pdf</p>
                                            <p className="text-[15px] font-medium text-[#71808D]">2.4 MB • PDF File</p>
                                        </div>
                                    </div>
                                    <a
                                        href="#"
                                        onClick={(e) => { e.preventDefault(); setToastMsg('Mengunduh file Garis Lurus.pdf'); }}
                                        className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs shrink-0 ml-2"
                                        title="Unduh file"
                                    >
                                        <Download size={16} />
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* CARD INFORMASI TAMBAHAN */}
                        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                            <h3 className="text-[15px] font-semibold uppercase tracking-wider text-[#71808D]">Informasi Tambahan</h3>

                            <div className="space-y-3 text-[15px]">
                                <div>
                                    <p className="text-[15px] font-semibold text-[#71808D] tracking-wide">MATA PELAJARAN</p>
                                    <p className="font-medium text-[#17242E] mt-0.5">{material?.subject_name || '-'}</p>
                                </div>
                                <div>
                                    <p className="text-[15px] font-semibold text-[#71808D] tracking-wide">KELAS TARGET</p>
                                    <p className="font-medium text-[#17242E] mt-0.5">{material?.class_name || '-'}</p>
                                </div>
                                <div>
                                    <p className="text-[15px] font-semibold text-[#71808D] tracking-wide">TANGGAL UNGGAH</p>
                                    <p className="font-medium text-[#17242E] mt-0.5">
                                        {formatSafeDate(material?.created_at, { day: 'numeric', month: 'long', year: 'numeric' }, '-')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* CARD DIUNGGAH OLEH */}
                        <div className="bg-[#000080] p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.12)] space-y-3 text-white">
                            <h3 className="text-[15px] font-semibold uppercase tracking-wider text-[#E6E6FA]">Diunggah Oleh</h3>
                            <div className="flex items-center gap-3 pt-1">
                                <div className="w-10 h-10 rounded-full bg-white text-[#000080] flex items-center justify-center font-bold text-[16px] shadow-xs shrink-0">
                                    {(material?.teacher_name || material?.teacher?.name || 'G').charAt(0).toUpperCase()}
                                </div>
                                <div>
                                    <p className="text-[15px] font-semibold text-white">{material?.teacher_name || material?.teacher?.name || '-'}</p>
                                    <p className="text-[15px] text-[#E6E6FA] font-medium">
                                        {material?.subject_name ? `Guru ${material.subject_name}` : 'Guru Mata Pelajaran'}
                                    </p>
                                </div>
                            </div>
                        </div>

                    </div>

                </div>
            </main>
        </div>
    );
};

export default DetailMateriSiswa;
