import React, { useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { useParams, useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  ArrowLeft,
  FileText,
  Plus,
  Download,
  ExternalLink,
  CheckCircle,
  X
} from 'lucide-react';
import TambahAssignmentGuru from './TambahAssignmentGuru';
import TabTugasGuru from './TabTugasGuru';
import TabKuisGuru from './TabKuisGuru';
import TabNilaiGuru from './TabNilaiGuru';
import TinjauNilaiGuru from './TinjauNilaiGuru';
import DetailNilaiGuru from './DetailNilaiGuru';
import DetailNilaiKuisGuru from './DetailNilaiKuisGuru';
import EditNilaiGuru from './EditNilaiGuru';
import DetailTugasGuru from './DetailTugasGuru';
import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru';
import Forum from '../../b7/Forum';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const isLinkMaterial = (materi) =>
  Array.isArray(materi?.material_files) &&
  materi.material_files.some((f) => f.file_type === 'link');

const DetailCourseGuru = ({ courseId: propCourseId, kelasData, tingkatKelas = '10', onKembali, onKeModeEdit, onKeEditTugas, onPilihMateri, onPilihTugas, onKeProfil, onPilihNotif }) => {
  const { courseId: routeCourseId } = useParams();
  const activeCourseId =
    propCourseId ||
    kelasData?.id ||
    routeCourseId ||
    localStorage.getItem('teacher_active_course_id') ||
    '';

  const [courseMeta, setCourseMeta] = useState(() => {
    if (kelasData) return kelasData;
    try {
      const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
      return saved && saved.id === activeCourseId ? saved : null;
    } catch {
      return null;
    }
  });

  const [daftarBab, setDaftarBab] = useState([]);
  const [daftarMateri, setDaftarMateri] = useState([]);
  const [loadingAPI, setLoadingAPI] = useState(true);
  const [errorAPI, setErrorAPI] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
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

  const [subHalamanNilai, setSubHalamanNilai] = useState('utama');
  const [siswaTerpilih, setSiswaTerpilih] = useState(null);
  const [nilaiRefreshKey, setNilaiRefreshKey] = useState(0);

  const [subHalamanTugas, setSubHalamanTugas] = useState('daftar');
  const [idTugasTerpilih, setIdTugasTerpilih] = useState(null);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    const incomingToast = location.state?.toastMessage || sessionStorage.getItem('b5_teacher_toast');
    if (incomingToast) {
      sessionStorage.removeItem('b5_teacher_toast');
      setToastMessage(incomingToast);
      if (location.state?.toastMessage) {
        const remainingState = { ...location.state };
        delete remainingState.toastMessage;
        navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, {
          replace: true,
          state: remainingState,
        });
      }
    }
  }, [location.state, location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(''), 3000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const [openBab, setOpenBab] = useState({});

  const activeCourseInfo = kelasData || courseMeta;
  const courseTitle = activeCourseInfo?.nama || activeCourseInfo?.title || "Mata Pelajaran";
  const resolvedTingkat = getTeacherGradeLevel(
    courseTitle || activeCourseInfo?.class_name,
    activeCourseInfo?.tingkat || tingkatKelas
  );
  const kelasListRoute = `/kelas/${resolvedTingkat}`;

  useEffect(() => {
    if (resolvedTingkat) {
      localStorage.setItem('teacher_active_tingkat', String(resolvedTingkat));
    }
  }, [resolvedTingkat]);

  const infoTab = {
    materi: {
      breadcrumb: "Materi",
      judul: courseTitle,
      deskripsi: activeCourseInfo?.desc || "Kelola materi dan bahan ajar untuk mata pelajaran ini."
    },
    tugas: {
      breadcrumb: "Tugas",
      judul: courseTitle,
      deskripsi: "Kelola dan pantau tugas siswa untuk mata pelajaran ini."
    },
    kuis: {
      breadcrumb: "Kuis",
      judul: courseTitle,
      deskripsi: "Lihat kuis yang telah dipublikasikan untuk kelas dan mata pelajaran ini."
    },
    nilai: {
      breadcrumb: "Nilai",
      judul: courseTitle,
      deskripsi: "Rekapitulasi dan pengelolaan nilai siswa untuk mata pelajaran ini."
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
    if (!activeCourseId) {
      setLoadingAPI(false);
      setErrorAPI('ID Course tidak ditemukan. Silakan pilih kelas dari daftar kelas.');
      return;
    }

    localStorage.setItem('teacher_active_course_id', activeCourseId);

    const fetchData = async () => {
      try {
        setLoadingAPI(true);
        setErrorAPI('');

        const [responseSection, responseMateri] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/sections`),
          fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/materials`)
        ]);

        if (!responseSection.ok || !responseMateri.ok) {
          throw new Error('Gagal mengambil data dari backend.');
        }

        const hasilSection = await responseSection.json();
        const hasilMateri = await responseMateri.json();

        if (!Array.isArray(hasilSection.data)) {
          throw new Error('Format data Section tidak sesuai.');
        }

        if (!Array.isArray(hasilMateri.data)) {
          throw new Error('Format data Materi tidak sesuai.');
        }

        setDaftarBab(hasilSection.data);
        setOpenBab(
          Object.fromEntries(
            hasilSection.data.map((bab) => [bab.id, true])
          )
        );
        setDaftarMateri(hasilMateri.data);

        // Jika metadata kelas belum ada (misal setelah refresh), ambil dari endpoint teacher/courses
        if (!kelasData && (!courseMeta || courseMeta.id !== activeCourseId)) {
          try {
            const resCourses = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/courses`);
            if (resCourses.ok) {
              const jsonCourses = await resCourses.json();
              const found = (jsonCourses.data || []).find((c) => c.id === activeCourseId);
              if (found) {
                setCourseMeta(found);
                localStorage.setItem('teacher_active_course_data', JSON.stringify(found));
              }
            }
          } catch {
            // ignore metadata fallback error
          }
        }
      } catch (error) {
        console.error('Error mengambil data:', error);
        setErrorAPI(error.message);
      } finally {
        setLoadingAPI(false);
      }
    };

    fetchData();
  }, [activeCourseId]);

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[18px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-lg text-xs font-bold">
          <CheckCircle size={16} className="shrink-0" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            className="p-0.5 hover:bg-emerald-700 rounded-lg cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* --- SIDEBAR TERPISAH --- */}
      {(subHalamanNilai === 'utama' || subHalamanNilai === 'detailNilai' || subHalamanNilai === 'detailNilaiKuis' || subHalamanNilai === 'tinjauNilai' || subHalamanNilai === 'editNilai') && (
        <SidebarGuru
          menuAktif="beranda"
          onPilihMenu={(menu) => {
            if (menu === 'beranda' && onKembali) {
              onKembali();
            }
          }}
        />
      )}

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-b8-light">

        {/* TOPBAR GURU TERPISAH */}
        <TopbarGuru
          searchTerm={keywordPencarian}
          onSearchChange={(val) => setKeywordPencarian(val)}
          placeholder="Cari informasi..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB INTERAKTIF */}
        {subHalamanNilai === 'utama' && subHalamanTugas !== 'detailTugas' && (
          <BreadcrumbB5
            backTo={kelasListRoute}
            onBack={() => {
              if (subHalamanTugas === 'tambahTugas') {
                setSubHalamanTugas('daftar');
              } else if (onKembali) {
                onKembali(resolvedTingkat);
              }
            }}
            items={[
              { label: 'Beranda', to: '/dashboard' },
              { label: `Kelas ${resolvedTingkat}`, to: kelasListRoute },
              {
                label: courseTitle,
                onClick: () => {
                  setSubHalamanTugas('daftar');
                  handleSelectTab('materi');
                },
              },
              ...(subHalamanTugas === 'tambahTugas'
                ? [
                    { label: 'Tugas', onClick: () => { setSubHalamanTugas('daftar'); handleSelectTab('tugas'); } },
                    { label: 'Buat Tugas' },
                  ]
                : [{ label: kontenAktif.breadcrumb }]),
            ]}
          />
        )}

        {/* HEADER COURSE & TOMBOL EDIT (Hanya muncul di tab Materi) */}
        {subHalamanNilai === 'utama' && subHalamanTugas !== 'tambahTugas' && subHalamanTugas !== 'detailTugas' && (
          <>
            <div className="flex flex-wrap justify-between items-start gap-4 mb-6 w-full">
              <div>
                <h1 className="text-[28px] font-bold text-[#17242E]">{kontenAktif.judul}</h1>
                <p className="text-[18px] font-bold text-[#71808D] mt-1">{kontenAktif.deskripsi}</p>
              </div>

              {tabAktif === 'materi' && (
                <button
                  onClick={onKeModeEdit}
                  style={{ fontSize: 15 }}
                  className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold flex items-center gap-2 shadow-xs transition cursor-pointer shrink-0"
                >
                  <Edit3 size={16} />
                  EDIT
                </button>
              )}

              {tabAktif === 'tugas' && subHalamanTugas === 'daftar' && (
                <button
                  type="button"
                  onClick={() => setSubHalamanTugas('tambahTugas')}
                  className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold flex items-center gap-2 shadow-xs transition cursor-pointer shrink-0"
                >
                  <Plus size={16} />
                  TAMBAH TUGAS
                </button>
              )}
            </div>

            {/* TAB NAVIGASI */}
            <div className="flex flex-wrap gap-8 border-b border-gray-200 mb-6 text-[18px] font-bold">
              <button
                onClick={() => handleSelectTab('materi')}
                className={`pb-3 transition cursor-pointer font-bold ${tabAktif === 'materi'
                  ? 'text-[#000080] border-b-2 border-[#000080]'
                  : 'text-[#71808D] hover:text-[#17242E]'
                  }`}
              >
                Materi
              </button>
              <button
                onClick={() => handleSelectTab('tugas')}
                className={`pb-3 transition cursor-pointer font-bold ${tabAktif === 'tugas'
                  ? 'text-[#000080] border-b-2 border-[#000080]'
                  : 'text-[#71808D] hover:text-[#17242E]'
                  }`}
              >
                Tugas
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('kuis')}
                className={`pb-3 transition cursor-pointer font-bold ${tabAktif === 'kuis'
                  ? 'text-[#000080] border-b-2 border-[#000080]'
                  : 'text-[#71808D] hover:text-[#17242E]'
                  }`}
              >
                Kuis
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSelectTab('forum');
                  setSubHalamanTugas('daftar');
                }}
                className={`pb-3 transition cursor-pointer font-bold ${tabAktif === 'forum'
                  ? 'text-[#000080] border-b-2 border-[#000080]'
                  : 'text-[#71808D] hover:text-[#17242E]'
                  }`}
              >
                Forum Diskusi
              </button>
              <button
                onClick={() => {
                  handleSelectTab('nilai');
                  setSubHalamanTugas('daftar');
                }}
                className={`pb-3 transition cursor-pointer font-bold ${tabAktif === 'nilai'
                  ? 'text-[#000080] border-b-2 border-[#000080]'
                  : 'text-[#71808D] hover:text-[#17242E]'
                  }`}
              >
                Nilai
              </button>
            </div>
          </>
        )}

        {tabAktif === 'forum' && subHalamanNilai === 'utama' && subHalamanTugas === 'daftar' && (
          <Forum
            key={activeCourseId}
            classId={activeCourseInfo?.class_id || activeCourseInfo?.classId}
            courseId={activeCourseId}
            subjectId={activeCourseInfo?.subject_id || activeCourseInfo?.subjectId}
          />
        )}

        {/* ISI TAB: MATERI */}
        {tabAktif === 'materi' && subHalamanNilai === 'utama' && (
          <div className="space-y-6 w-full">

            {loadingAPI ? (
              <p className="text-[15px] font-bold text-[#71808D]">Memuat data materi...</p>
            ) : errorAPI ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-[15px] font-bold text-red-600">{errorAPI}</p>
              </div>
            ) : filteredBab.length === 0 ? (
              <p className="text-[15px] font-bold text-[#71808D]">Materi atau bab tidak ditemukan.</p>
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
                    className="bg-white rounded-3xl border border-[#000080]/15 shadow-[0_4px_20px_rgba(0,0,128,0.08)] overflow-hidden"
                  >
                    {/* Header Bab Akordeon */}
                    <div
                      onClick={() => toggleBab(bab.id)}
                      className="p-5 flex justify-between items-center gap-4 bg-b8-light/60 border-b border-[#000080]/15 cursor-pointer hover:bg-b8-light transition"
                    >
                      <div className="flex items-center gap-3">
                        {openBab[bab.id] ? (
                          <ChevronUp size={18} className="text-[#000080] shrink-0" />
                        ) : (
                          <ChevronDown size={18} className="text-[#71808D] shrink-0" />
                        )}
                        <h3 className="font-bold text-[18px] text-[#17242E]">
                          {bab.title}
                        </h3>
                      </div>

                      <span className="text-[15px] font-bold text-[#000080] shrink-0">
                        {materiPerSection.length + linkPerSection.length} materi
                      </span>
                    </div>

                    {/* Isi Bab */}
                    {openBab[bab.id] && (
                      <div className="p-6 space-y-4">
                        {materiPerSection.length === 0 && linkPerSection.length === 0 ? (
                          <p className="text-[15px] font-bold text-[#71808D]">Belum ada materi pada bagian ini.</p>
                        ) : null}

                        {/* 1. List Materi dari Database */}
                        {materiPerSection.map((materi) => (
                          <div
                            key={materi.id}
                            onClick={() => {
                              if (onPilihMateri) {
                                onPilihMateri(materi.id);
                              } else {
                                window.location.href = `/kelas/detail/file/${materi.id}`;
                              }
                            }}
                            className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs space-y-3 cursor-pointer hover:border-[#000080] transition"
                          >
                            <div className="flex flex-row items-start justify-between gap-4">
                              <div className="flex items-start gap-3 flex-1 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-b8-light text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                  <FileText size={18} />
                                </div>
                                <div>
                                  <h4 className="font-bold text-[18px] text-[#17242E] transition">
                                    {materi.title || 'Dokumen Materi.pdf'}
                                  </h4>
                                  {materi.description && (
                                    <div
                                      className="b5-rich-html text-[15px] font-bold text-[#71808D] leading-relaxed mt-0.5 space-y-1 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                                      dangerouslySetInnerHTML={{
                                        __html: sanitizeRichHtml(materi.description),
                                      }}
                                    />
                                  )}
                                  <p className="text-[12px] font-bold text-[#71808D] uppercase mt-1">DOKUMEN • 2.4 MB</p>
                                </div>
                              </div>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setToastMessage(`Mengunduh file: ${materi.title || 'Dokumen Materi'}`);
                                }}
                                style={{ fontSize: 15 }}
                                className="px-4 py-2 rounded-xl text-[15px] font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 self-center bg-[#000080] text-white hover:bg-[#000060]"
                              >
                                <Download size={16} /> Unduh
                              </button>
                            </div>
                          </div>
                        ))}

                        {/* 2. List Tautan (URL) Tersimpan */}
                        {linkPerSection.map((link) => {
                          const linkFile =
                            link.material_files?.find((f) => f.file_type === 'link') ||
                            link.material_files?.[0];
                          const linkUrl = linkFile?.file_url || '';

                          return (
                            <div
                              key={link.id}
                              onClick={() => {
                                if (onPilihMateri) {
                                  onPilihMateri(link.id);
                                } else {
                                  window.location.href = `/kelas/detail/file/${link.id}`;
                                }
                              }}
                              className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs space-y-2.5 cursor-pointer hover:border-[#000080] transition"
                            >
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-xl bg-b8-light text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                    <ExternalLink size={18} />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[15px] font-bold uppercase tracking-wider bg-b8-light text-[#000080] px-2.5 py-0.5 rounded border border-[#000080]/15 inline-block">
                                      TAUTAN (URL)
                                    </span>
                                    <h4 className="font-bold text-[17px] text-[#17242E] mt-1">
                                      {link.title}
                                    </h4>
                                    {link.description && (
                                      <div
                                        className="b5-rich-html text-[15px] font-bold text-[#71808D] leading-relaxed mt-0.5 space-y-1 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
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
                                        className="text-[15px] font-bold text-[#000080] hover:underline break-all inline-block mt-1"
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
                                    style={{ fontSize: 15 }}
                                    className="px-4 py-2 rounded-xl text-[15px] font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 self-start sm:self-center bg-[#000080] text-white hover:bg-[#000060]"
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

        {/* ISI TAB: KUIS */}
        {tabAktif === 'kuis' && subHalamanNilai === 'utama' && (
          <TabKuisGuru key={activeCourseId} courseId={activeCourseId} searchTerm={keywordPencarian} />
        )}

        {/* ISI TAB: TUGAS */}
        {tabAktif === 'tugas' && subHalamanTugas === 'daftar' && (
          <TabTugasGuru
            searchTerm={keywordPencarian}
            courseId={activeCourseId}
            courseMeta={activeCourseInfo}
            onNotify={(msg) => setToastMessage(msg)}
            onKeEditTugas={(idTugas) => {
              console.log("Mengarahkan ke edit tugas dengan ID:", idTugas);
              if (onKeEditTugas) {
                onKeEditTugas(idTugas);
              } else {
                console.error("Prop onKeEditTugas belum dikirim dari App.jsx");
              }
            }}
            onPilihTugas={(idTugas) => {
              setIdTugasTerpilih(idTugas);
              setSubHalamanTugas('detailTugas');
            }}
          />
        )}

        {/* FORM TAMBAH TUGAS GURU */}
        {tabAktif === 'tugas' && subHalamanTugas === 'tambahTugas' && subHalamanNilai === 'utama' && (
          <TambahAssignmentGuru
            courseId={activeCourseId}
            sectionId={daftarBab[0]?.id}
            onKembali={() => setSubHalamanTugas('daftar')}
            onSaveSuccess={() => {
              setSubHalamanTugas('daftar');
              setTabAktif('tugas');
              setToastMessage('Tugas berhasil diunggah');
            }}
            onKeProfil={onKeProfil}
            onPilihNotif={onPilihNotif}
          />
        )}

        {/* HALAMAN DETAIL TUGAS GURU */}
        {subHalamanTugas === 'detailTugas' && subHalamanNilai === 'utama' && (
          <DetailTugasGuru
            assignmentId={idTugasTerpilih}
            courseId={activeCourseId}
            courseName={courseTitle}
            tingkatKelas={resolvedTingkat}
            embedded={true}
            onKembali={() => setSubHalamanTugas('daftar')}
            onViewSubmission={(dataSiswa) => {
              console.log("Membuka Detail Nilai:", dataSiswa);
              setSiswaTerpilih(dataSiswa);
              setSubHalamanTugas('daftar');
              setSubHalamanNilai('detailNilai');
            }}
            onGrade={(dataSiswa) => {
              console.log("Membuka Tinjau Nilai:", dataSiswa);
              setSiswaTerpilih(dataSiswa);
              setSubHalamanTugas('daftar');
              setSubHalamanNilai('tinjauNilai');
            }}
          />
        )}

        {/* ISI TAB: NILAI */}
        {tabAktif === 'nilai' && subHalamanNilai === 'utama' && (
          <TabNilaiGuru
            courseId={activeCourseId}
            refreshKey={nilaiRefreshKey}
            searchTerm={keywordPencarian}
            onNotify={(message) => setToastMessage(message)}
            onKeDetailNilai={(dataSiswa) => {
              setSiswaTerpilih(dataSiswa);
              setSubHalamanNilai('detailNilai');
            }}
            onKeDetailNilaiKuis={(dataSiswa) => {
              setSiswaTerpilih(dataSiswa);
              setSubHalamanNilai('detailNilaiKuis');
            }}
            onKeEditNilai={(dataSiswa) => {
              setSiswaTerpilih(dataSiswa);
              setSubHalamanNilai('editNilai');
            }}
            onKeTinjauNilai={(dataSiswa) => {
              setSiswaTerpilih(dataSiswa);
              setSubHalamanNilai('tinjauNilai');
            }}
            onKeDetailTugas={(idTugas) => {
              setIdTugasTerpilih(idTugas);
              setTabAktif('tugas');
              setSubHalamanTugas('detailTugas');
            }}
          />
        )}

        {/* HALAMAN TINJAU & NILAI GURU */}
        {subHalamanNilai === 'tinjauNilai' && (
          <TinjauNilaiGuru
            studentData={siswaTerpilih}
            courseId={activeCourseId}
            courseName={courseTitle}
            tingkatKelas={resolvedTingkat}
            onKembali={() => setSubHalamanNilai('utama')}
            onSimpanSukses={(updatedData) => {
              setSiswaTerpilih(updatedData);
              setNilaiRefreshKey((k) => k + 1);
              setSubHalamanNilai('detailNilai');
            }}
          />
        )}

        {/* HALAMAN DETAIL NILAI GURU */}
        {subHalamanNilai === 'detailNilai' && (
          <DetailNilaiGuru
            studentData={siswaTerpilih}
            courseId={activeCourseId}
            courseName={courseTitle}
            tingkatKelas={resolvedTingkat}
            onKembali={() => setSubHalamanNilai('utama')}
            onEditNilai={() => setSubHalamanNilai('editNilai')}
          />
        )}

        {subHalamanNilai === 'detailNilaiKuis' && (
          <DetailNilaiKuisGuru
            row={siswaTerpilih}
            courseId={activeCourseId}
            courseName={courseTitle}
            className={activeCourseInfo?.class_name}
            tingkatKelas={resolvedTingkat}
            onKembali={() => setSubHalamanNilai('utama')}
          />
        )}

        {/* HALAMAN EDIT NILAI GURU */}
        {tabAktif === 'nilai' && subHalamanNilai === 'editNilai' && (
          <EditNilaiGuru
            studentData={siswaTerpilih}
            courseId={activeCourseId}
            courseName={courseTitle}
            tingkatKelas={resolvedTingkat}
            onSimpanPerubahan={(updatedData) => {
              setSiswaTerpilih(updatedData);
              setNilaiRefreshKey((k) => k + 1);
              setSubHalamanNilai('detailNilai');
            }}
            onBatal={() => setSubHalamanNilai('detailNilai')}
          />
        )}

      </main>
    </div>
  );
};

export default DetailCourseGuru;
