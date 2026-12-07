import React, { useState, useEffect } from 'react';
import {
    ChevronDown,
    ChevronUp,
    ArrowLeft,
    FileText,
    Download,
    ExternalLink
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import TabTugasSiswa from './TabTugasSiswa';
import TabNilaiSiswa from './TabNilaiSiswa';
import {
    getStudentCourseSections,
    getStudentCourseMaterials,
    getStudentCourseAssignments,
} from './studentApi';

const DEFAULT_COURSE_ID = 'bf720e90-1886-4c01-9868-249181f900dc';

const isLinkMaterial = (materi) =>
    Array.isArray(materi?.material_files) &&
    materi.material_files.some((f) => f.file_type === 'link');

// Pastikan ada onPilihNilai di dalam kurung kurawal parameter ini:
const DetailCourseSiswa = ({ kelasData, onKembali, onKeDashboard, onKeDaftarKelas, onKeProfil, onPilihMateri, onPilihTugas, onPilihNilai }) => {
    const courseId = kelasData?.id || kelasData?.course_id || DEFAULT_COURSE_ID;
    const [daftarBab, setDaftarBab] = useState([]);
    const [daftarMateri, setDaftarMateri] = useState([]);
    const [daftarTugas, setDaftarTugas] = useState([]);
    const [loadingAPI, setLoadingAPI] = useState(true);
    const [errorAPI, setErrorAPI] = useState('');

    const [tabAktif, setTabAktif] = useState('materi');
    const [keywordPencarian, setKeywordPencarian] = useState('');
    const [openBab, setOpenBab] = useState({});

    const filteredBab = daftarBab.filter(bab =>
        bab.title.toLowerCase().includes(keywordPencarian.toLowerCase())
    );

    const filteredMateri = daftarMateri.filter(materi => {
        const keyword = keywordPencarian.toLowerCase();
        const linkUrl = materi.material_files?.find((f) => f.file_type === 'link')?.file_url || '';
        return (
            (materi.title && materi.title.toLowerCase().includes(keyword)) ||
            (materi.description && materi.description.toLowerCase().includes(keyword)) ||
            (linkUrl && linkUrl.toLowerCase().includes(keyword))
        );
    });

    const infoTab = {
        materi: {
            breadcrumb: "MATERI",
            judul: kelasData ? (kelasData.nama || kelasData.title || "") : "",
            deskripsi: kelasData ? (kelasData.desc || kelasData.deskripsi || "") : ""
        },
        tugas: {
            breadcrumb: "TUGAS",
            judul: "Tugas Siswa",
            deskripsi: "Daftar tugas dan evaluasi pembelajaran mata pelajaran ini."
        },
        nilai: {
            breadcrumb: "NILAI",
            judul: "Rekap Nilai Saya",
            deskripsi: "Daftar nilai dan hasil pengumpulan tugas yang telah dinilai oleh guru."
        }
    };

    const kontenAktif = infoTab[tabAktif] || infoTab.materi;

    const toggleBab = (id) => {
        setOpenBab((prev) => ({
            ...prev,
            [id]: !prev[id]
        }));
    };

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoadingAPI(true);
                setErrorAPI('');

                const [hasilSection, hasilMateri, hasilTugas] = await Promise.all([
                    getStudentCourseSections(courseId),
                    getStudentCourseMaterials(courseId),
                    getStudentCourseAssignments(courseId),
                ]);

                setDaftarBab(hasilSection || []);
                setOpenBab(
                    Object.fromEntries(
                        (hasilSection || []).map((bab) => [bab.id, true])
                    )
                );
                setDaftarMateri(hasilMateri || []);
                setDaftarTugas(hasilTugas || []);
            } catch (error) {
                console.error('Error mengambil data course siswa:', error);
                setErrorAPI(error.message || 'Gagal mengambil data dari server');
            } finally {
                setLoadingAPI(false);
            }
        };

        fetchData();
    }, [courseId]);

    return (
        <div
            className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >

            {/* --- SIDEBAR SISWA --- */}
            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => {
                    if (menu === 'beranda' && onKembali) {
                        onKembali();
                    }
                }}
            />

            {/* --- MAIN CONTENT AREA --- */}
            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">

                {/* TOPBAR SISWA */}
                <TopbarSiswa
                    searchTerm={keywordPencarian}
                    onSearchChange={(val) => setKeywordPencarian(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                />

                {/* BREADCRUMB INTERAKTIF */}
                <div className="mb-4 flex items-center gap-3 mt-2">
                    <button
                        onClick={onKembali}
                        className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#000080]/15 text-[#71808D] hover:bg-[#E6E6FA] hover:text-[#000080] transition cursor-pointer shadow-2xs shrink-0"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <p className="text-[15px] font-medium text-[#71808D] flex flex-wrap items-center gap-2">
                        {/* 1. Tombol BERANDA ke Dashboard Utama */}
                        <button
                            type="button"
                            onClick={() => { if (onKeDashboard) onKeDashboard(); else if (onKembali) onKembali(); }}
                            className="hover:text-[#000080] hover:underline cursor-pointer font-medium"
                        >
                            BERANDA
                        </button>
                        <span>/</span>
                        {/* 2. Tombol KELAS SAYA ke Halaman Daftar Kelas */}
                        <button
                            type="button"
                            onClick={() => {
                                if (onKeDaftarKelas) {
                                    onKeDaftarKelas(); // Panggil fungsi khusus ke daftar kelas
                                } else if (onKembali) {
                                    onKembali();
                                }
                            }}
                            className="hover:text-[#000080] hover:underline cursor-pointer font-medium"
                        >
                            KELAS SAYA
                        </button>
                        <span>/</span>
                        {/* 3. Posisi Tab Aktif */}
                        <span className="font-semibold text-[#17242E] uppercase">{kontenAktif.breadcrumb}</span>
                    </p>
                </div>

                {/* HEADER COURSE */}
                <div className="mb-6 w-full">
                    <h2 className="text-[28px] font-bold text-[#17242E]">{kontenAktif.judul}</h2>
                    <p className="text-[15px] font-medium text-[#71808D] mt-1">{kontenAktif.deskripsi}</p>
                </div>

                {/* TAB NAVIGASI (MATERI / TUGAS / NILAI) */}
                <div className="flex gap-8 border-b border-gray-200 mb-6 text-[15px] font-semibold">
                    <button
                        onClick={() => setTabAktif('materi')}
                        className={`pb-3 transition cursor-pointer ${tabAktif === 'materi'
                            ? 'text-[#000080] border-b-2 border-[#000080]'
                            : 'text-[#71808D] hover:text-[#17242E]'
                            }`}
                    >
                        Materi
                    </button>
                    <button
                        onClick={() => setTabAktif('tugas')}
                        className={`pb-3 transition cursor-pointer ${tabAktif === 'tugas'
                            ? 'text-[#000080] border-b-2 border-[#000080]'
                            : 'text-[#71808D] hover:text-[#17242E]'
                            }`}
                    >
                        Tugas
                    </button>
                    <button
                        onClick={() => setTabAktif('nilai')}
                        className={`pb-3 transition cursor-pointer ${tabAktif === 'nilai'
                            ? 'text-[#000080] border-b-2 border-[#000080]'
                            : 'text-[#71808D] hover:text-[#17242E]'
                            }`}
                    >
                        Nilai
                    </button>
                </div>

                {/* ISI TAB: MATERI */}
                {tabAktif === 'materi' && (
                    <div className="space-y-6 w-full">

                        {loadingAPI ? (
                            <p className="text-[15px] font-medium text-[#71808D]">Memuat data materi...</p>
                        ) : errorAPI ? (
                            <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                                <p className="text-[15px] font-medium text-red-600">{errorAPI}</p>
                            </div>
                        ) : filteredBab.length === 0 ? (
                            <p className="text-[15px] font-medium text-[#71808D]">Materi atau bab tidak ditemukan.</p>
                        ) : (
                            filteredBab.map((bab) => {
                                const materiPerSection = filteredMateri.filter(
                                    (materi) => materi.section_id === bab.id && !isLinkMaterial(materi)
                                );
                                const linkPerSection = filteredMateri.filter(
                                    (materi) => materi.section_id === bab.id && isLinkMaterial(materi)
                                );

                                return (
                                    <div
                                        key={bab.id}
                                        className="bg-white rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] overflow-hidden"
                                    >
                                        {/* Header Bab Akordeon */}
                                        <div
                                            onClick={() => toggleBab(bab.id)}
                                            className="p-5 flex justify-between items-center bg-[#F8FAFC] border-b border-gray-100 cursor-pointer hover:bg-[#E6E6FA]/40 transition gap-3"
                                        >
                                            <div className="flex items-center gap-3">
                                                {openBab[bab.id] ? (
                                                    <ChevronUp size={18} className="text-[#000080] shrink-0" />
                                                ) : (
                                                    <ChevronDown size={18} className="text-[#71808D] shrink-0" />
                                                )}
                                                <h3 className="font-semibold text-[18px] text-[#17242E]">
                                                    {bab.title}
                                                </h3>
                                            </div>

                                            {bab.created_at_formatted || bab.date_formatted ? (
                                                <span className="text-[15px] font-medium text-[#71808D] shrink-0">
                                                    {bab.created_at_formatted || bab.date_formatted}
                                                </span>
                                            ) : null}
                                        </div>

                                        {/* Isi Bab */}
                                        {openBab[bab.id] && (
                                            <div className="p-6 space-y-4">
                                                {materiPerSection.length === 0 && linkPerSection.length === 0 ? (
                                                    <p className="text-[15px] font-medium text-[#71808D]">Belum ada materi pada bagian ini.</p>
                                                ) : null}

                                                {/* 1. List Materi Dokumen PDF */}
                                                {materiPerSection.map((materi) => (
                                                    <div
                                                        key={materi.id}
                                                        onClick={() => {
                                                            if (onPilihMateri) {
                                                                onPilihMateri(materi.id);
                                                            }
                                                        }}
                                                        className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs cursor-pointer hover:border-[#000080] transition"
                                                    >
                                                        <div className="flex items-start sm:items-center justify-between gap-4">
                                                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                <div className="w-10 h-10 rounded-xl bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                                                    <FileText size={18} />
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <h4 className="font-semibold text-[16px] text-[#17242E] transition">
                                                                        {materi.title || materi.file_name || ''}
                                                                    </h4>
                                                                    {materi.description && (
                                                                        <p className="text-[15px] font-medium text-[#71808D] leading-relaxed mt-0.5">
                                                                            {materi.description}
                                                                        </p>
                                                                    )}
                                                                    <p className="text-[12px] font-medium text-[#71808D] uppercase mt-1">
                                                                        {materi.file_name ? materi.file_name : 'DOKUMEN'}{materi.file_size ? ` • ${Math.round(materi.file_size / 1024)} KB` : ''}
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (materi.file_url) {
                                                                        window.open(materi.file_url, '_blank');
                                                                    } else {
                                                                        alert(`File materi ${materi.title || ''} belum tersedia.`);
                                                                    }
                                                                }}
                                                                className="px-4 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 bg-[#000080] text-white hover:bg-[#000060]"
                                                            >
                                                                <Download size={16} /> Unduh
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}

                                                {/* 2. List Tautan (URL) dalam Bab */}
                                                {linkPerSection.map((link) => {
                                                    const linkFile =
                                                        link.material_files?.find((f) => f.file_type === 'link') ||
                                                        link.material_files?.[0];
                                                    const linkUrl = linkFile?.signed_url || linkFile?.file_url || link.file_url || '';

                                                    return (
                                                        <div
                                                            key={link.id}
                                                            onClick={() => {
                                                                if (onPilihMateri) {
                                                                    onPilihMateri(link.id);
                                                                }
                                                            }}
                                                            className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs cursor-pointer hover:border-[#000080] transition"
                                                        >
                                                            <div className="flex items-start sm:items-center justify-between gap-4">
                                                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                    <div className="w-10 h-10 rounded-xl bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                                                        <ExternalLink size={18} />
                                                                    </div>
                                                                    <div className="min-w-0 flex-1">
                                                                        <span className="text-[13px] font-semibold uppercase tracking-wider bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded-lg border border-[#000080]/15 inline-block">
                                                                            TAUTAN (URL)
                                                                        </span>
                                                                        <h4 className="font-semibold text-[16px] text-[#17242E] mt-1">
                                                                            {link.title}
                                                                        </h4>
                                                                        {link.description && (
                                                                            <p className="text-[15px] font-medium text-[#71808D] leading-relaxed mt-0.5">
                                                                                {link.description}
                                                                            </p>
                                                                        )}
                                                                        {linkUrl && (
                                                                            <a
                                                                                href={linkUrl}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                                onClick={(e) => e.stopPropagation()}
                                                                                className="text-[13px] font-medium text-[#000080] hover:underline break-all inline-block mt-1"
                                                                            >
                                                                                {linkUrl}
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {linkUrl && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            window.open(linkUrl, '_blank', 'noopener,noreferrer');
                                                                        }}
                                                                        className="px-4 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 bg-[#000080] text-white hover:bg-[#000060]"
                                                                    >
                                                                        <ExternalLink size={16} /> Buka
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}

                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        )}

                    </div>
                )}

                {tabAktif === 'tugas' && (
                    <TabTugasSiswa
                        daftarTugas={daftarTugas}
                        onPilihTugas={onPilihTugas}
                    />
                )}

                {tabAktif === 'nilai' && (
                    <TabNilaiSiswa
                        courseId={courseId}
                        onPilihNilai={(idNilai) => {
                            if (onPilihNilai) {
                                onPilihNilai(idNilai);
                            } else {
                                console.error("onPilihNilai belum dikirim dari DashboardSiswa ke DetailCourseSiswa!");
                            }
                        }}
                    />
                )}

            </main>
        </div>
    );
};

export default DetailCourseSiswa;