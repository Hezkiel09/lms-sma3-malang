import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  ArrowLeft,
  FileText,
  ClipboardList,
  Download,
  ExternalLink
} from 'lucide-react';
import TabTugasGuru from './TabTugasGuru';
import TabNilaiGuru from './TabNilaiGuru';
import TinjauNilaiGuru from './TinjauNilaiGuru';
import DetailNilaiGuru from './DetailNilaiGuru';
import EditNilaiGuru from './EditNilaiGuru';
import DetailTugasGuru from './DetailTugasGuru';
import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru';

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
  const [daftarTugas, setDaftarTugas] = useState([]);
  const [loadingAPI, setLoadingAPI] = useState(true);
  const [errorAPI, setErrorAPI] = useState('');

  const [tabAktif, setTabAktif] = useState('materi');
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

  const filteredTugas = daftarTugas.filter(tugas =>
    (tugas.title && tugas.title.toLowerCase().includes(keywordPencarian.toLowerCase())) ||
    (tugas.instructions && tugas.instructions.toLowerCase().includes(keywordPencarian.toLowerCase()))
  );

  const [subHalamanNilai, setSubHalamanNilai] = useState('utama');
  const [siswaTerpilih, setSiswaTerpilih] = useState(null);
  const [nilaiRefreshKey, setNilaiRefreshKey] = useState(0);

  const [subHalamanTugas, setSubHalamanTugas] = useState('daftar');
  const [idTugasTerpilih, setIdTugasTerpilih] = useState(null);

  const [openBab, setOpenBab] = useState({});

  const activeCourseInfo = kelasData || courseMeta;

  const infoTab = {
    materi: {
      breadcrumb: "MATERI",
      judul: activeCourseInfo ? activeCourseInfo.nama : "Detail Kelas",
      deskripsi: activeCourseInfo ? activeCourseInfo.desc : "Kelola materi, modul pembelajaran, dan tugas pada kelas ini."
    },
    tugas: {
      breadcrumb: "TUGAS",
      judul: "Tugas",
      deskripsi: "Kelola dan pantau tugas siswa untuk mata pelajaran ini."
    },
    nilai: {
      breadcrumb: "NILAI",
      judul: "Rekap Nilai Kelas",
      deskripsi: "Kelola hasil kelas, filter tugas atau siswa, dan lihat siapa yang belum dinilai."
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

        const [responseSection, responseMateri, responseTugas] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/sections`),
          fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/materials`),
          fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/assignments`)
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

        if (responseTugas && responseTugas.ok) {
          const hasilTugas = await responseTugas.json();
          if (Array.isArray(hasilTugas.data)) {
            setDaftarTugas(hasilTugas.data);
          }
        }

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
    <div className="flex min-h-screen bg-white font-sans text-[#17242E] w-full">

      {/* --- SIDEBAR TERPISAH --- */}
      {(subHalamanNilai === 'utama' || subHalamanNilai === 'detailNilai' || subHalamanNilai === 'tinjauNilai' || subHalamanNilai === 'editNilai') && (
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
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,136,168,0.12)] border-l border-[#DDF6F9]">

        {/* TOPBAR GURU TERPISAH */}
        <TopbarGuru
          searchTerm={keywordPencarian}
          onSearchChange={(val) => setKeywordPencarian(val)}
          placeholder="Cari informasi..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB INTERAKTIF */}
        {subHalamanNilai === 'utama' && (
          <div className="mb-4 flex items-center gap-3">
            <button
              onClick={onKembali}
              className="p-2 rounded-xl bg-[#F8FAFC] border border-gray-200 text-[#71808D] hover:bg-cyan-50 hover:text-[#0088A8] transition cursor-pointer shadow-2xs"
            >
              <ArrowLeft size={18} />
            </button>
            <p className="text-[11px] text-[#71808D] flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.history.pushState({}, '', '/dashboard');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="hover:text-[#0088A8] hover:underline cursor-pointer font-medium"
              >
                BERANDA
              </button>

              <span>/</span>

              <button
                type="button"
                onClick={onKembali}
                className="hover:text-[#0088A8] hover:underline cursor-pointer font-medium uppercase"
              >
                KELAS {tingkatKelas}
              </button>

              <span>/</span>

              <span className="font-bold text-[#17242E] uppercase">{kontenAktif.breadcrumb}</span>
            </p>
          </div>
        )}

        {/* HEADER COURSE & TOMBOL EDIT (Hanya muncul di tab Materi) */}
        {subHalamanNilai === 'utama' && (
          <>
            <div className="flex justify-between items-start mb-6 w-full">
              <div>
                <h2 className="text-2xl font-bold text-[#17242E]">{kontenAktif.judul}</h2>
                <p className="text-xs text-[#71808D] mt-1">{kontenAktif.deskripsi}</p>
              </div>

              {tabAktif === 'materi' && (
                <button
                  onClick={onKeModeEdit}
                  className="px-5 py-2.5 bg-[#054C5A] hover:bg-[#033742] text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
                >
                  <Edit3 size={15} />
                  EDIT
                </button>
              )}
            </div>

            {/* TAB NAVIGASI (MATERI / TUGAS / NILAI) */}
            <div className="flex gap-8 border-b border-gray-200 mb-6 text-sm font-bold">
              <button
                onClick={() => setTabAktif('materi')}
                className={`pb-3 transition cursor-pointer ${tabAktif === 'materi'
                  ? 'text-[#0088A8] border-b-2 border-[#0088A8]'
                  : 'text-gray-400 hover:text-gray-600'
                  }`}
              >
                Materi
              </button>
              <button
                onClick={() => setTabAktif('tugas')}
                className={`pb-3 transition cursor-pointer ${tabAktif === 'tugas'
                  ? 'text-[#0088A8] border-b-2 border-[#0088A8]'
                  : 'text-gray-400 hover:text-gray-600'
                  }`}
              >
                Tugas
              </button>
              <button
                onClick={() => setTabAktif('nilai')}
                className={`pb-3 transition cursor-pointer ${tabAktif === 'nilai'
                  ? 'text-[#0088A8] border-b-2 border-[#0088A8]'
                  : 'text-gray-400 hover:text-gray-600'
                  }`}
              >
                Nilai
              </button>
            </div>
          </>
        )}

        {/* ISI TAB: MATERI) */}
        {tabAktif === 'materi' && subHalamanNilai === 'utama' && (
          <div className="space-y-6 w-full">

            {loadingAPI ? (
              <p className="text-sm text-gray-500">Memuat data materi...</p>
            ) : errorAPI ? (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                <p className="text-sm text-red-600">{errorAPI}</p>
              </div>
            ) : filteredBab.length === 0 ? (
              <p className="text-sm text-gray-500">Materi atau bab tidak ditemukan.</p>
            ) : (
              filteredBab.map((bab) => {
                const materiPerSection = filteredMateri.filter(
                  (materi) => materi.section_id === bab.id && !isLinkMaterial(materi)
                );
                const tugasPerSection = filteredTugas.filter(
                  (tugas) => tugas.section_id === bab.id
                );
                const linkPerSection = filteredMateri.filter(
                  (materi) => materi.section_id === bab.id && isLinkMaterial(materi)
                );

                return (
                  <div
                    key={bab.id}
                    className="bg-white rounded-3xl border border-gray-100 shadow-[0_4px_20px_rgba(0,136,168,0.08)] overflow-hidden"
                  >
                    {/* Header Bab Akordeon */}
                    <div
                      onClick={() => toggleBab(bab.id)}
                      className="p-5 flex justify-between items-center bg-[#F8FAFC]/60 border-b border-gray-100 cursor-pointer hover:bg-cyan-50/20 transition"
                    >
                      <div className="flex items-center gap-3">
                        {openBab[bab.id] ? (
                          <ChevronUp size={18} className="text-[#0088A8]" />
                        ) : (
                          <ChevronDown size={18} className="text-gray-400" />
                        )}
                        <h3 className="font-bold text-base text-[#17242E]">
                          {bab.title}
                        </h3>
                      </div>

                      <span className="text-[11px] text-[#71808D]">
                        {materiPerSection.length + linkPerSection.length} materi • {tugasPerSection.length} tugas
                      </span>
                    </div>

                    {/* Isi Bab */}
                    {openBab[bab.id] && (
                      <div className="p-6 space-y-4">
                        {materiPerSection.length === 0 && tugasPerSection.length === 0 && linkPerSection.length === 0 ? (
                          <p className="text-xs text-gray-500">Belum ada materi atau tugas pada bagian ini.</p>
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
                            className="bg-white border border-cyan-100/80 p-4 rounded-2xl shadow-2xs space-y-3 cursor-pointer hover:border-[#0088A8] transition"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-[#E0F7FA] text-[#0088A8] flex items-center justify-center shrink-0 mt-0.5">
                                  <FileText size={18} />
                                </div>
                                <div>
                                  <h4 className="font-bold text-xs text-[#17242E] transition">
                                    {materi.title || 'Dokumen Materi.pdf'}
                                  </h4>
                                  {materi.description && (
                                    <p className="text-xs text-[#71808D] leading-relaxed mt-0.5">
                                      {materi.description}
                                    </p>
                                  )}
                                  <p className="text-[10px] text-[#71808D] uppercase mt-1">DOKUMEN • 2.4 MB</p>
                                </div>
                              </div>

                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  alert(`Mengunduh file: ${materi.title || 'Dokumen Materi'}`);
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 bg-[#054C5A] text-white hover:bg-[#033742]"
                              >
                                <Download size={14} /> Unduh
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
                              className="bg-white border border-cyan-100/80 p-4 rounded-2xl shadow-2xs space-y-2.5 cursor-pointer hover:border-[#0088A8] transition"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-xl bg-[#E0F7FA] text-[#0088A8] flex items-center justify-center shrink-0 mt-0.5">
                                    <ExternalLink size={18} />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[9px] font-bold uppercase tracking-wider bg-cyan-50 text-[#0088A8] px-2 py-0.5 rounded border border-cyan-100 inline-block">
                                      TAUTAN (URL)
                                    </span>
                                    <h4 className="font-bold text-xs text-[#17242E] mt-1">
                                      {link.title}
                                    </h4>
                                    {link.description && (
                                      <p className="text-xs text-[#71808D] leading-relaxed mt-0.5">
                                        {link.description}
                                      </p>
                                    )}
                                    {linkUrl && (
                                      <a
                                        href={linkUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="text-[11px] text-[#0088A8] hover:underline break-all inline-block mt-1"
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
                                    className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 bg-[#054C5A] text-white hover:bg-[#033742]"
                                  >
                                    <ExternalLink size={14} /> Buka
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* 3. List Tugas dari Database */}
                        {tugasPerSection.map((tugas) => (
                          <div
                            key={tugas.id}
                            onClick={() => {
                              if (onPilihTugas) {
                                onPilihTugas(tugas.id);
                              } else {
                                window.location.href = `/kelas/detail/tugas/${tugas.id}`;
                              }
                            }}
                            className="bg-white border border-cyan-100/80 p-4 rounded-2xl shadow-2xs space-y-3 cursor-pointer hover:border-[#0088A8] transition"
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-xl bg-pink-100 text-pink-600 flex items-center justify-center shrink-0 mt-0.5">
                                <ClipboardList size={18} />
                              </div>
                              <div className="flex-1">
                                <span className="text-[9px] font-bold uppercase tracking-wider bg-pink-50 text-pink-600 px-2 py-0.5 rounded border border-pink-100 inline-block">
                                  TUGAS
                                </span>
                                <h4 className="font-bold text-xs text-[#17242E] mt-1">{tugas.title || 'Latihan Mandiri'}</h4>
                                {tugas.instructions && (
                                  <p className="text-xs text-[#71808D] leading-relaxed mt-0.5">{tugas.instructions}</p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                              <span className="text-[11px] text-[#71808D]">
                                Tenggat: <span className="font-semibold text-cyan-800">{tugas.deadline_formatted || tugas.deadline || '20 Okt 2026'}</span>
                              </span>
                            </div>
                          </div>
                        ))}

                      </div>
                    )}
                  </div>
                );
              })
            )}

          </div>
        )}

        {/* ISI TAB: TUGAS */}
        {tabAktif === 'tugas' && subHalamanTugas === 'daftar' && (
          <TabTugasGuru
            searchTerm={keywordPencarian}
            courseId={activeCourseId}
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

        {/* HALAMAN DETAIL TUGAS GURU */}
        {subHalamanTugas === 'detailTugas' && subHalamanNilai === 'utama' && (
          <DetailTugasGuru
            assignmentId={idTugasTerpilih}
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
            onKeDetailNilai={(dataSiswa) => {
              setSiswaTerpilih(dataSiswa);
              setSubHalamanNilai('detailNilai');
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
            onKembali={() => setSubHalamanNilai('utama')}
            onEditNilai={() => setSubHalamanNilai('editNilai')}
          />
        )}

        {/* HALAMAN EDIT NILAI GURU */}
        {tabAktif === 'nilai' && subHalamanNilai === 'editNilai' && (
          <EditNilaiGuru
            studentData={siswaTerpilih}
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