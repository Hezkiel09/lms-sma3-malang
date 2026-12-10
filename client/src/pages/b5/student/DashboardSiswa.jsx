import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    BookOpen,
    FileText,
    ClipboardList,
    Calendar as CalendarIcon,
    Clock,
    ChevronLeft,
    ChevronRight,
    X
} from 'lucide-react';
import bannerSiswaImg from '../../../assets/siswa.png';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import ProfilSiswa from './ProfilSiswa';
import DaftarKelas from './DaftarKelas';
import DetailCourseSiswa from './DetailCourseSiswa';
import DetailMateriSiswa from './DetailMateriSiswa';
import DetailTugasSiswa from './DetailTugasSiswa';
import KirimTugasSiswa from './KirimTugasSiswa';
import StatusTugasSiswa from './StatusTugasSiswa';
import DetailNilaiSiswa from './DetailNilaiSiswa';
import { mergeTimelineDeadlines } from './timelineDeadlines';
import { getQuizNotificationDestination } from '../quizNotificationNavigation';
import { returnNavigationState } from '../../../lib/returnNavigation';
import {
    getStudentProfile,
    getStudentCourses,
    getStudentTimelineAssignments,
    getStudentTimelineQuizzes,
} from './studentApi';

const DashboardSiswa = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [halamanAktif, setHalamanAktif] = useState('beranda');

    // --- STATE KALENDER & FILTER TIMELINE ---
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(null);

    // Data Kelas Saya & Timeline Tugas dari Backend
    const [kelasSaya, setKelasSaya] = useState([]);
    const [timelineTugas, setTimelineTugas] = useState([]);
    const [timelineKuis, setTimelineKuis] = useState([]);
    const [timelineKuisError, setTimelineKuisError] = useState(false);
    const [studentName, setStudentName] = useState('Siswa');
    const [loadingDashboard, setLoadingDashboard] = useState(true);

    const [kelasTerpilih, setKelasTerpilih] = useState(null);
    const [idMateriTerpilih, setIdMateriTerpilih] = useState(null);
    const [idTugasTerpilih, setIdTugasTerpilih] = useState(null);
    const [idNilaiTerpilih, setIdNilaiTerpilih] = useState(null);

    // Ambil data riil dashboard siswa saat komponen dimuat
    useEffect(() => {
        const loadDashboard = async () => {
            try {
                setLoadingDashboard(true);
                const [profileRes, coursesRes, timelineRes, quizTimelineRes] = await Promise.allSettled([
                    getStudentProfile(),
                    getStudentCourses(),
                    getStudentTimelineAssignments(),
                    getStudentTimelineQuizzes(),
                ]);

                if (profileRes.status === 'fulfilled' && profileRes.value?.name) {
                    const firstName = profileRes.value.name.split(',')[0].split(' ')[0];
                    setStudentName(firstName || 'Siswa');
                }

                if (coursesRes.status === 'fulfilled' && Array.isArray(coursesRes.value)) {
                    setKelasSaya(coursesRes.value);
                }

                if (timelineRes.status === 'fulfilled' && Array.isArray(timelineRes.value)) {
                    setTimelineTugas(timelineRes.value);
                }
                if (quizTimelineRes.status === 'fulfilled' && Array.isArray(quizTimelineRes.value)) {
                    setTimelineKuis(quizTimelineRes.value);
                } else {
                    setTimelineKuisError(true);
                }
            } catch (err) {
                console.warn('Gagal memuat data dashboard siswa:', err);
            } finally {
                setLoadingDashboard(false);
            }
        };

        loadDashboard();
    }, []);

    // Tugas dan kuis yang sudah selesai tidak lagi menjadi deadline aktif.
    const activeTasksOnly = mergeTimelineDeadlines(timelineTugas, timelineKuis);

    // Navigasi Bulan Kalender
    const handlePrevMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    };

    const monthNames = [
        "Januari", "Februari", "Maret", "April", "Mei", "Juni",
        "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];

    const currentMonthName = monthNames[currentDate.getMonth()];
    const currentYear = currentDate.getFullYear();

    const daysInMonth = new Date(currentYear, currentDate.getMonth() + 1, 0).getDate();
    const firstDayIndex = new Date(currentYear, currentDate.getMonth(), 1).getDay();

    // Tanggal deadline tugas aktif
    const deadlineDates = activeTasksOnly
        .filter(t => t.month === currentDate.getMonth() && t.year === currentYear)
        .map(t => t.day);

    // Filter Timeline Tugas berdasarkan tanggal DL yang diklik
    const filteredTimelineTugas = activeTasksOnly.filter(tugas => {
        if (selectedDate !== null) {
            return tugas.day === selectedDate && tugas.month === currentDate.getMonth() && tugas.year === currentYear;
        }
        return true;
    });

    // Card Batas Waktu Mendatang di bawah kalender
    const activeDeadlineDate = selectedDate !== null ? selectedDate : (deadlineDates[0] || 6);
    const deadlineCardTugas = activeTasksOnly.filter(tugas =>
        tugas.day === activeDeadlineDate && tugas.month === currentDate.getMonth() && tugas.year === currentYear
    );

    // Sinkronisasi URL browser menggunakan React Router agar Link/Breadcrumb selalu re-render
    const ubahHalaman = (halaman, urlPath, options) => {
        setHalamanAktif(halaman);
        navigate(urlPath, options);
    };

    // Fungsi Terpusat untuk Profil Siswa
    const handleKeProfil = () => {
        ubahHalaman('profil', '/profil-siswa');
    };

    useEffect(() => {
        const path = location.pathname;
        if (path === '/profil-siswa') {
            setHalamanAktif('profil');
        } else if (path === '/kelas-saya') {
            setHalamanAktif('daftarKelas');
        } else if (path.startsWith('/kelas/detail')) {
            setHalamanAktif('detailCourseSiswa');
        } else {
            setHalamanAktif('beranda');
        }
    }, [location.pathname]);

    // Render Halaman Profil Siswa secara kondisional (persis seperti DashboardGuru)
    if (halamanAktif === 'profil') {
        return (
            <ProfilSiswa
                onKembali={() => ubahHalaman('beranda', '/dashboard-siswa')}
            />
        );
    }

    // Rute Kirim Tugas Siswa (Form Input Catatan & Upload File)
    if (halamanAktif === 'kirimTugasSiswa') {
        return (
            <KirimTugasSiswa
                tugasId={idTugasTerpilih}
                onKembali={() => ubahHalaman('detailTugasSiswa', '/kelas/detail/tugas')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKirimSukses={() => {
                    // Di sini kita bisa arahkan ke halaman status terkirim
                    ubahHalaman('statusTugasSiswa', '/kelas/detail/tugas/terkirim');
                }}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Rute Status Tugas Berhasil Terkirim (Halaman setelah tombol KIRIM TUGAS diklik)
    if (halamanAktif === 'statusTugasSiswa') {
        return (
            <StatusTugasSiswa
                tugasId={idTugasTerpilih}
                onKembali={() => ubahHalaman('detailTugasSiswa', '/kelas/detail/tugas')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeKirimUlang={() => ubahHalaman('kirimTugasSiswa', '/kelas/detail/tugas/kirim')}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Tambahkan rute DetailNilaiSiswa:
    if (halamanAktif === 'detailNilaiSiswa') {
        return (
            <DetailNilaiSiswa
                nilaiId={idNilaiTerpilih}
                onKembali={() => ubahHalaman('detailCourseSiswa', '/kelas/detail')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Tambahkan rute DetailTugasSiswa:
    if (halamanAktif === 'detailTugasSiswa') {
        return (
            <DetailTugasSiswa
                tugasId={idTugasTerpilih}
                onKembali={() => ubahHalaman('detailCourseSiswa', '/kelas/detail')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeKirimTugas={() => ubahHalaman('kirimTugasSiswa', '/kelas/detail/tugas/kirim')}
                onKeStatusTugas={() => ubahHalaman('statusTugasSiswa', '/kelas/detail/tugas/terkirim')}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Render Halaman Detail Materi Siswa
    if (halamanAktif === 'detailMateriSiswa') {
        return (
            <DetailMateriSiswa
                materialId={idMateriTerpilih}
                onKembali={() => ubahHalaman('detailCourseSiswa', '/kelas/detail')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Render Halaman Detail Course Siswa
    if (halamanAktif === 'detailCourseSiswa') {
        return (
            <DetailCourseSiswa
                kelasData={kelasTerpilih}
                onKembali={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeDashboard={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onKeDaftarKelas={() => ubahHalaman('daftarKelas', '/kelas-saya')}
                onPilihMateri={(idMateri) => {
                    setIdMateriTerpilih(idMateri);
                    ubahHalaman('detailMateriSiswa', `/kelas/detail/file/${idMateri}`);
                }}
                onPilihTugas={(idTugas) => {
                    setIdTugasTerpilih(idTugas);
                    ubahHalaman('detailTugasSiswa', `/kelas/detail/tugas/${idTugas}`);
                }}
                onPilihNilai={(idNilai) => {
                    setIdNilaiTerpilih(idNilai);
                    ubahHalaman('detailNilaiSiswa', `/kelas/detail/nilai/${idNilai}`);
                }}
                onKeProfil={handleKeProfil}
            />
        );
    }

    // Render Halaman Daftar Kelas / Kelas Saya
    if (halamanAktif === 'daftarKelas') {
        return (
            <DaftarKelas
                onKembali={() => ubahHalaman('beranda', '/dashboard-siswa')}
                onPilihKelas={(kelas) => {
                    setKelasTerpilih(kelas);
                    ubahHalaman('detailCourseSiswa', '/kelas/detail');
                }}
                onKeProfil={handleKeProfil}
            />
        );
    }

    return (
        <div
            className="flex min-h-screen bg-[#F4F5FC] text-[#172554] text-[18px] font-medium w-full"
            style={{ fontFamily: "'Roboto', 'Inter', system-ui, sans-serif" }}
        >

            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => {
                    if (menu === 'beranda') ubahHalaman('beranda', '/dashboard-siswa');
                    if (menu === 'forum') ubahHalaman('forum', '/b7/forum');
                    if (menu === 'pesan') ubahHalaman('pesan', '/b7/chat');
                }}
            />

            <main className="flex-1 w-full overflow-y-auto bg-[#F4F5FC] p-4 sm:p-6 lg:px-[30px] lg:pb-[45px] lg:pt-[26px]">

                <TopbarSiswa
                    showSearch={false}
                    showNotifications
                    onKeProfil={handleKeProfil}
                    onPilihNotif={(notif) => {
                        const quizDestination = getQuizNotificationDestination(notif);
                        if (quizDestination) {
                            navigate(quizDestination.pathname, { state: { ...quizDestination.state, ...returnNavigationState(location) } });
                            return;
                        }
                        const targetCourseId =
                            notif?.course_id ||
                            notif?.courseId ||
                            notif?.data?.course_id ||
                            notif?.data?.courseId;

                        if (targetCourseId && kelasSaya.length > 0) {
                            const matchedCourse = kelasSaya.find(
                                (k) =>
                                    String(k.id) === String(targetCourseId) ||
                                    String(k.course_id) === String(targetCourseId)
                            );
                            if (matchedCourse) {
                                setKelasTerpilih(matchedCourse);
                            }
                        }

                        const teksNotif = (
                            notif?.text ||
                            notif?.title ||
                            notif?.message ||
                            ''
                        ).toLowerCase();

                        // Cek jika teks notifikasi mengandung kata 'nilai', arahkan langsung ke Detail Nilai beserta ID-nya
                        if (
                            notif?.type === 'grade' ||
                            notif?.type === 'nilai' ||
                            teksNotif.includes('nilai') ||
                            teksNotif.includes('memberikan nilai')
                        ) {
                            const nilaiId =
                                notif?.nilai_id ||
                                notif?.grade_id ||
                                notif?.submission_id ||
                                notif?.submissionId ||
                                notif?.assignment_id ||
                                notif?.assignmentId ||
                                notif?.target_id ||
                                notif?.data?.submission_id ||
                                notif?.data?.assignment_id ||
                                notif?.id ||
                                null;
                            setIdNilaiTerpilih(nilaiId);
                            ubahHalaman(
                                'detailNilaiSiswa',
                                nilaiId ? `/kelas/detail/nilai/${nilaiId}` : '/kelas/detail/nilai',
                                { state: returnNavigationState(location) }
                            );
                        } else {
                            // Jika notifikasi tugas baru, ambil ID tugas dan arahkan langsung ke Detail Tugas
                            const tugasId =
                                notif?.assignment_id ||
                                notif?.assignmentId ||
                                notif?.tugas_id ||
                                notif?.tugasId ||
                                notif?.task_id ||
                                notif?.taskId ||
                                notif?.target_id ||
                                notif?.reference_id ||
                                notif?.entity_id ||
                                notif?.data?.assignment_id ||
                                notif?.data?.tugas_id ||
                                notif?.id ||
                                null;

                            setIdTugasTerpilih(tugasId);
                            ubahHalaman(
                                'detailTugasSiswa',
                                tugasId ? `/kelas/detail/tugas/${tugasId}` : '/kelas/detail/tugas',
                                { state: returnNavigationState(location) }
                            );
                        }
                    }}
                />

                <div className="mb-6">
                    <h1 className="text-[30px] font-extrabold text-[#10058F]">Beranda</h1>
                </div>

                {/* WELCOME BANNER SISWA */}
                <section className="bg-gradient-to-r from-[#10058F] via-[#172C91] to-[#1765A2] px-6 py-8 sm:px-[38px] sm:py-[32px] rounded-[22px] mb-8 flex justify-between items-center relative overflow-hidden w-full min-h-[225px]">
                    <div className="w-full lg:max-w-[65%] z-10 pr-2">
                        <h3 className="text-[30px] sm:text-[34px] font-bold text-white mb-2 leading-tight">
                            Selamat Datang<br />{studentName}
                        </h3>
                        <p className="text-[18px] text-white/95 font-normal leading-relaxed">
                            Siap untuk belajar hari ini? Jangan lupa selesaikan tugas sebelum batas waktu ya!
                        </p>
                    </div>

                    <div className="hidden lg:flex absolute right-4 bottom-0 h-full items-end justify-end pointer-events-none z-10">
                        <img
                            src={bannerSiswaImg}
                            alt="Ilustrasi siswa 3D"
                            className="h-[115%] w-auto object-contain object-bottom max-w-[240px]"
                        />
                    </div>
                </section>

                {/* SECTION: KELAS SAYA */}
                <section className="mb-8 w-full">
                    <div className="flex justify-between items-center mb-3">
                        <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px]">KELAS SAYA</p>
                        <button
                            onClick={() => ubahHalaman('daftarKelas', '/kelas-saya')}
                            className="text-[18px] font-bold text-[#10058F] hover:underline cursor-pointer"
                        >
                            Lihat Semua
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
                        {loadingDashboard ? (
                            <div className="col-span-full py-8 text-center text-[#52627A] text-[18px] font-medium">
                                Memuat data kelas saya...
                            </div>
                        ) : kelasSaya.length === 0 ? (
                            <div className="col-span-full py-8 text-center text-[#52627A] text-[18px] font-medium">
                                Belum ada kelas yang terdaftar untuk akun Anda.
                            </div>
                        ) : (
                            kelasSaya.map((kelas) => (
                                <div
                                    key={kelas.id}
                                    className="bg-white rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] overflow-hidden flex flex-col justify-between transition hover:shadow-lg"
                                >
                                    <div
                                        className={`h-28 ${kelas.coverBg || 'bg-gradient-to-br from-[#10058F] via-[#172C91] to-b8-light'
                                            } p-4 flex items-center justify-center text-[#10058F] relative`}
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-t from-[#10058F]/20 to-transparent"></div>
                                        <span className="text-[18px] font-semibold bg-white/90 backdrop-blur-xs px-3.5 py-1 rounded-full z-10 uppercase tracking-wider text-[#10058F] shadow-2xs">
                                            {kelas.kelasBadge || 'KELAS X A'}
                                        </span>
                                    </div>

                                    <div className="p-[22px] flex-1 flex flex-col justify-between">
                                        <div>
                                            <h4 className="font-bold text-[20px] text-[#172554] mb-1">{kelas.nama}</h4>
                                            <p className="text-[18px] font-medium text-[#52627A] line-clamp-2 mb-4 leading-relaxed">
                                                {kelas.desc || kelas.deskripsi || 'Mata pelajaran untuk semester aktif.'}
                                            </p>

                                            <div className="flex flex-wrap items-center gap-3 text-[18px] text-[#10058F] font-medium mb-4">
                                                <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                                                    <BookOpen size={18} /> {kelas.materi ?? kelas.materiCount ?? 0} Materi
                                                </span>
                                                <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                                                    <FileText size={18} /> {kelas.tugas ?? kelas.tugasCount ?? 0} Tugas
                                                </span>
                                                <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                                                    <ClipboardList size={18} /> {kelas.kuis ?? '—'} Kuis
                                                </span>
                                            </div>

                                            <div className="border-t border-[#DFE5F1] pt-3 text-[18px] font-medium text-[#52627A] space-y-1">
                                                <p>{kelas.tahun || kelas.tahunAjaran || '2026/2027 • Semester Ganjil'}</p>
                                                <p className="text-[#172554] font-medium">Guru pengajar: {kelas.guru || 'Guru Pengajar'}</p>
                                            </div>
                                        </div>

                                        <div className="mt-5">
                                            <div className="flex justify-between text-[18px] font-medium text-[#52627A] mb-1">
                                                <span>Progress</span>
                                                <span>{kelas.progress == null ? '—' : `${kelas.progress}%`}</span>
                                            </div>
                                            <div className="w-full bg-[#E8EDF7] h-2 rounded-full overflow-hidden mb-4">
                                                <div
                                                    className="bg-[#10058F] h-full rounded-full"
                                                    style={{ width: `${kelas.progress || 0}%` }}
                                                ></div>
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setKelasTerpilih(kelas);
                                                    if (kelas?.id) {
                                                        localStorage.setItem('student_active_course_id', kelas.id);
                                                    }
                                                    ubahHalaman('detailCourseSiswa', kelas?.id ? `/kelas/detail/${kelas.id}` : '/kelas/detail', { state: returnNavigationState(location) });
                                                }}
                                                className="w-full py-2.5 bg-[#10058F] hover:bg-[#172554] text-white text-[18px] font-bold rounded-[11px] transition cursor-pointer shadow-xs"
                                            >
                                                Lihat Kelas
                                            </button>

                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                {/* SECTION: TIMELINE TUGAS & KALENDER */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full">

                    {/* TIMELINE TUGAS (2 Kolom) */}
                    <section className="lg:col-span-2 bg-white p-6 rounded-[21px] shadow-[0_5px_20px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-5 gap-3">
                            <div>
                                <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px]">
                                    TIMELINE DEADLINE
                                </p>
                                {selectedDate !== null && (
                                    <p className="text-[18px] text-[#10058F] font-medium mt-0.5 flex flex-wrap items-center gap-2">
                                        <span>Filter deadline tanggal: {selectedDate} {currentMonthName} {currentYear}</span>
                                        <button
                                            onClick={() => setSelectedDate(null)}
                                            className="text-[18px] bg-b8-light text-[#10058F] hover:bg-b8-border px-2.5 py-0.5 rounded-md border border-[#DFE5F1] transition cursor-pointer font-semibold flex items-center gap-1"
                                        >
                                            <span>Reset Filter</span>
                                            <X size={18} />
                                        </button>
                                    </p>
                                )}
                            </div>
                        </div>

                        {timelineKuisError && <p role="alert" className="mb-4 text-[15px] text-red-700">Deadline kuis belum dapat dimuat. Coba muat ulang halaman.</p>}

                        <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
                            {filteredTimelineTugas.length > 0 ? (
                                filteredTimelineTugas.map((tugas) => (
                                    <div
                                        key={`${tugas.jenis || 'TUGAS'}-${tugas.id}`}
                                        onClick={() => {
                                            if (tugas.jenis === 'KUIS') {
                                                navigate(`/kelas/detail/${encodeURIComponent(tugas.course_id)}?tab=kuis`, { state: returnNavigationState(location) });
                                            } else {
                                                setIdTugasTerpilih(tugas.id);
                                                ubahHalaman('detailTugasSiswa', `/kelas/detail/tugas/${tugas.id}`, { state: returnNavigationState(location) });
                                            }
                                        }}
                                        className="p-4 rounded-[17px] border border-[#DFE5F1] hover:border-[#10058F] bg-[#F8FAFF] flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition cursor-pointer hover:shadow-xs"
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className="w-10 h-10 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center shrink-0 mt-0.5">
                                                <Clock size={18} />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-[18px] text-[#172554] hover:text-[#10058F] transition">{tugas.judul}</h4>
                                                {tugas.jenis === 'KUIS' && <span className="text-[15px] font-semibold text-[#10058F]">Kuis</span>}
                                                <p className="text-[18px] font-medium text-[#52627A] mt-0.5">Kelas: {tugas.kelas}</p>
                                                <div className="flex flex-wrap items-center gap-3 text-[18px] font-medium text-[#52627A] mt-2">
                                                    <span>📅 Deadline: {tugas.deadlineStr}</span>
                                                    <span>⏰ {tugas.waktu}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <span className="px-3 py-1 rounded-lg text-[18px] font-semibold self-start sm:self-center bg-[#FFF3C4] text-[#8C6D00]">
                                            {tugas.status}
                                        </span>
                                    </div>
                                ))
                            ) : (
                                <div className="py-12 text-center text-[#52627A] font-medium text-[18px]">
                                    {selectedDate !== null
                                        ? `Tidak ada deadline pada tanggal ${selectedDate} ${currentMonthName} ${currentYear}.`
                                        : 'Hore! Tidak ada deadline aktif saat ini.'}
                                </div>
                            )}
                        </div>
                    </section>

                    {/* KALENDER & BATAS WAKTU (1 Kolom) */}
                    <section className="bg-white p-6 rounded-[21px] shadow-[0_5px_20px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2 font-bold text-[18px] text-[#172554]">
                                    <CalendarIcon size={18} className="text-[#10058F]" />
                                    <span>Kalender Deadline</span>
                                </div>
                                <span className="text-[18px] font-semibold text-[#10058F]">{currentMonthName} {currentYear}</span>
                            </div>

                            {/* Kalender Interaktif */}
                            <div className="text-center mb-6">
                                <div className="flex justify-between items-center text-[18px] font-medium text-[#52627A] mb-3">
                                    <button
                                        onClick={handlePrevMonth}
                                        className="p-1.5 hover:bg-b8-light text-[#10058F] rounded-lg transition cursor-pointer"
                                    >
                                        <ChevronLeft size={18} />
                                    </button>
                                    <span>{currentMonthName} {currentYear}</span>
                                    <button
                                        onClick={handleNextMonth}
                                        className="p-1.5 hover:bg-b8-light text-[#10058F] rounded-lg transition cursor-pointer"
                                    >
                                        <ChevronRight size={18} />
                                    </button>
                                </div>

                                <div className="grid grid-cols-7 gap-1 text-[18px] font-semibold text-[#52627A] mb-2">
                                    <span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span>
                                </div>

                                <div className="grid grid-cols-7 gap-1 text-[18px] font-medium text-[#172554]">
                                    {Array.from({ length: firstDayIndex }, (_, i) => (
                                        <span key={`empty-${i}`} className="py-1.5"></span>
                                    ))}

                                    {Array.from({ length: daysInMonth }, (_, i) => {
                                        const day = i + 1;
                                        const hasDeadline = deadlineDates.includes(day);
                                        const isSelected = selectedDate === day;

                                        return (
                                            <button
                                                key={day}
                                                onClick={() => {
                                                    if (selectedDate === day) {
                                                        setSelectedDate(null);
                                                    } else {
                                                        setSelectedDate(day);
                                                    }
                                                }}
                                                className={`relative py-1.5 rounded-xl font-medium transition flex flex-col items-center justify-center cursor-pointer ${isSelected
                                                    ? 'bg-[#10058F] text-white font-semibold shadow-xs'
                                                    : 'hover:bg-b8-light text-[#172554]'
                                                    }`}
                                            >
                                                <span>{day}</span>
                                                {hasDeadline && !isSelected && (
                                                    <span className="absolute bottom-1 w-1.5 h-1.5 bg-[#10058F] rounded-full"></span>
                                                )}
                                                {hasDeadline && isSelected && (
                                                    <span className="absolute bottom-1 w-1.5 h-1.5 bg-white rounded-full"></span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>

                        {/* Batas Waktu Mendatang */}
                        <div>
                            <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-2">
                                DEADLINE ({activeDeadlineDate} {currentMonthName})
                            </p>
                            {deadlineCardTugas.length > 0 ? (
                                deadlineCardTugas.map((tugas) => (
                                    <div key={`${tugas.jenis || 'TUGAS'}-${tugas.id}`} className="p-3.5 bg-b8-light/60 rounded-[17px] border border-[#DFE5F1] flex items-center gap-3 mb-2 last:mb-0">
                                        <div className="bg-white px-2.5 py-1.5 rounded-xl text-center shadow-xs shrink-0">
                                            <p className="text-[18px] font-medium text-[#52627A] uppercase">{currentMonthName.substring(0, 3)}</p>
                                            <p className="text-[18px] font-bold text-[#10058F]">{activeDeadlineDate}</p>
                                        </div>
                                        <div className="overflow-hidden">
                                            <h5 className="font-bold text-[18px] text-[#172554] truncate">{tugas.judul}</h5>
                                            {tugas.jenis === 'KUIS' && <span className="text-[15px] font-semibold text-[#10058F]">Kuis</span>}
                                            <p className="text-[18px] font-medium text-[#52627A] mt-0.5">{tugas.deadlineStr} • {tugas.waktu}</p>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="p-3 bg-[#F8FAFF] rounded-xl text-center text-[18px] font-medium text-[#52627A] border border-[#DFE5F1]">
                                    Tidak ada deadline di tanggal ini.
                                </div>
                            )}
                        </div>

                    </section>

                </div>

            </main>
        </div>
    );
};

export default DashboardSiswa;
