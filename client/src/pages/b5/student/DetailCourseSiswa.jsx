import React, { useState, useEffect } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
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
import TabKuisSiswa from './TabKuisSiswa';
import TabNilaiSiswa from './TabNilaiSiswa';
import Forum from '../../b7/Forum';
import ToastB5 from '../../../components/B5/ToastB5';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';
import {
    getStudentCourses,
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
    const { courseId: routeCourseId } = useParams();
    const location = useLocation();
    const courseId = routeCourseId || kelasData?.id || kelasData?.course_id || localStorage.getItem('student_active_course_id') || DEFAULT_COURSE_ID;

    useEffect(() => {
        if (courseId) {
            localStorage.setItem('student_active_course_id', courseId);
        }
    }, [courseId]);
    const [courseMeta, setCourseMeta] = useState(() => {
        if (kelasData) return kelasData;
        try {
            const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
            return saved && saved.id === courseId ? saved : null;
        } catch {
            return null;
        }
    });
    const [daftarBab, setDaftarBab] = useState([]);
    const [daftarMateri, setDaftarMateri] = useState([]);
    const [daftarTugas, setDaftarTugas] = useState([]);
    const [loadingAPI, setLoadingAPI] = useState(true);
    const [errorAPI, setErrorAPI] = useState('');
    const [toast, setToast] = useState({ message: '', type: 'error' });

    const [searchParams, setSearchParams] = useSearchParams();
    const initialTab = ['materi', 'tugas', 'kuis', 'nilai', 'forum'].includes(searchParams.get('tab'))
        ? searchParams.get('tab')
        : 'materi';
    const [tabAktif, setTabAktif] = useState(initialTab);

    useEffect(() => {
        const urlTab = searchParams.get('tab');
        if (urlTab && ['materi', 'tugas', 'kuis', 'nilai', 'forum'].includes(urlTab) && urlTab !== tabAktif) {
            setTabAktif(urlTab);
        }
    }, [searchParams]);

    const handleSelectTab = (tabId) => {
        setTabAktif(tabId);
        setSearchParams((current) => {
            const next = new URLSearchParams(current);
            next.set('tab', tabId);
            return next;
        }, { state: location.state });
    };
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

    const activeCourseInfo = kelasData || courseMeta;
    const courseTitle =
        activeCourseInfo?.nama ||
        activeCourseInfo?.title ||
        daftarTugas[0]?.course_title ||
        daftarTugas[0]?.class_name ||
        'Mata Pelajaran';
    const infoTab = {
        materi: {
            breadcrumb: "Materi",
            judul: courseTitle,
            deskripsi: activeCourseInfo?.desc || activeCourseInfo?.deskripsi || "Pelajari konsep materi, tugas, dan evaluasi pembelajaran mata pelajaran ini."
        },
        tugas: {
            breadcrumb: "Tugas",
            judul: courseTitle,
            deskripsi: "Daftar tugas dan evaluasi pembelajaran mata pelajaran ini."
        },
        kuis: {
            breadcrumb: "Kuis",
            judul: courseTitle,
            deskripsi: "Daftar kuis yang telah dipublikasikan untuk mata pelajaran ini."
        },
        nilai: {
            breadcrumb: "Nilai",
            judul: courseTitle,
            deskripsi: "Daftar nilai dan hasil pengumpulan tugas yang telah dinilai oleh guru."
        },
        forum: {
            breadcrumb: "Forum Diskusi",
            judul: courseTitle,
            deskripsi: "Diskusi bersama guru dan siswa di mata pelajaran ini."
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

                if (!kelasData && (!courseMeta || courseMeta.id !== courseId)) {
                    try {
                        const courses = await getStudentCourses();
                        const found = (courses || []).find((c) => c.id === courseId);
                        if (found) {
                            setCourseMeta(found);
                            localStorage.setItem('student_active_course_data', JSON.stringify(found));
                        }
                    } catch {
                        // abaikan error fallback metadata course
                    }
                }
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
            className="flex min-h-screen bg-white text-[#17242E] text-[18px] font-medium w-full"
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
            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-b8-light">
                <ToastB5
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ message: '', type: 'error' })}
                />

                {/* TOPBAR SISWA */}
                <TopbarSiswa
                    searchTerm={keywordPencarian}
                    onSearchChange={(val) => setKeywordPencarian(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                />

                {/* BREADCRUMB INTERAKTIF */}
                <BreadcrumbB5
                    backTo="/kelas-saya"
                    onBack={onKembali}
                    items={[
                        { label: 'Beranda', to: '/dashboard-siswa' },
                        { label: 'Kelas Saya', to: '/kelas-saya' },
                        {
                            label: courseTitle,
                            onClick: () => handleSelectTab('materi'),
                        },
                        { label: kontenAktif.breadcrumb },
                    ]}
                />

                {/* HEADER COURSE */}
                <div className="mb-6 w-full">
                    <h1 className="text-[28px] font-bold text-[#17242E]">{kontenAktif.judul}</h1>
                    <p className="text-[18px] font-medium text-[#71808D] mt-1">{kontenAktif.deskripsi}</p>
                </div>

                {/* TAB NAVIGASI */}
                <div className="flex flex-wrap gap-8 border-b border-gray-200 mb-6 text-[18px] font-semibold">
                    {[
                        { id: 'materi', label: 'Materi' },
                        { id: 'tugas', label: 'Tugas' },
                        { id: 'kuis', label: 'Kuis' },
                        { id: 'forum', label: 'Forum Diskusi' },
                        { id: 'nilai', label: 'Nilai' },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => handleSelectTab(tab.id)}
                            className={`pb-3 transition cursor-pointer ${tabAktif === tab.id
                                ? 'text-[#000080] border-b-2 border-[#000080]'
                                : 'text-[#71808D] hover:text-[#17242E]'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {tabAktif === 'forum' && (
                    <Forum
                        key={courseId}
                        classId={activeCourseInfo?.class_id || activeCourseInfo?.classId}
                        courseId={courseId}
                        subjectId={activeCourseInfo?.subject_id || activeCourseInfo?.subjectId}
                    />
                )}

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
                                            className="p-5 flex justify-between items-center bg-[#F8FAFC] border-b border-gray-100 cursor-pointer hover:bg-b8-light/40 transition gap-3"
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
                                                        <div className="flex flex-row items-start justify-between gap-4">
                                                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                <div className="w-10 h-10 rounded-xl bg-b8-light text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                                                    <FileText size={18} />
                                                                </div>
                                                                <div className="min-w-0 flex-1">
                                                                    <h4 className="font-semibold text-[16px] text-[#17242E] transition">
                                                                        {materi.title || materi.file_name || ''}
                                                                    </h4>
                                                                    {materi.description && (
                                                                        <div
                                                                            className="b5-rich-html text-[15px] font-medium text-[#71808D] leading-relaxed mt-0.5 space-y-1 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                                                                            dangerouslySetInnerHTML={{
                                                                                __html: sanitizeRichHtml(materi.description),
                                                                            }}
                                                                        />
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
                                                                        setToast({
                                                                            message: `File materi ${materi.title || ''} belum tersedia.`,
                                                                            type: 'error',
                                                                        });
                                                                    }
                                                                }}
                                                                className="px-4 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 self-start bg-[#000080] text-white hover:bg-[#000060]"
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
                                                            <div className="flex flex-row items-start justify-between gap-4">
                                                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                                                    <div className="w-10 h-10 rounded-xl bg-b8-light text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                                                        <ExternalLink size={18} />
                                                                    </div>
                                                                    <div className="min-w-0 flex-1">
                                                                        <span className="text-[13px] font-semibold uppercase tracking-wider bg-b8-light text-[#000080] px-2.5 py-0.5 rounded-lg border border-[#000080]/15 inline-block">
                                                                            TAUTAN (URL)
                                                                        </span>
                                                                        <h4 className="font-semibold text-[16px] text-[#17242E] mt-1">
                                                                            {link.title}
                                                                        </h4>
                                                                        {link.description && (
                                                                            <div
                                                                                className="b5-rich-html text-[15px] font-medium text-[#71808D] leading-relaxed mt-0.5 space-y-1 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                                                                                dangerouslySetInnerHTML={{
                                                                                    __html: sanitizeRichHtml(link.description),
                                                                                }}
                                                                            />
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
                                                                        className="px-4 py-2 rounded-xl text-[15px] font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 self-start bg-[#000080] text-white hover:bg-[#000060]"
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
                        courseName={courseTitle}
                        onPilihTugas={onPilihTugas}
                    />
                )}

                {tabAktif === 'kuis' && (
                    <TabKuisSiswa key={courseId} courseId={courseId} searchTerm={keywordPencarian} />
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
