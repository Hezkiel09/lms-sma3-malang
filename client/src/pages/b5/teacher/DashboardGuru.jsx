import React, { useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import {
  ChevronRight
} from 'lucide-react';
import bannerGuruImg from '../../../assets/banner.png';
import DaftarKelas from './DaftarKelas';
import DetailCourseGuru from './DetailCourseGuru';
import KelolaCourseGuru from './KelolaCourseGuru';
import EditAssignmentGuru from './EditAssignmentGuru';
import DetailFileGuru from './DetailFileGuru';
import DetailTugasGuru from './DetailTugasGuru';
import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru';
import ProfilGuru from './ProfilGuru';
import { returnNavigationState } from '../../../lib/returnNavigation';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const DashboardGuru = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [halamanAktif, setHalamanAktif] = useState('beranda');
  const [selectedMaterialId, setSelectedMaterialId] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);
  const [kelasTerpilih, setKelasTerpilih] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
      return saved || null;
    } catch {
      return null;
    }
  });
  const activeCourseId = kelasTerpilih?.id || localStorage.getItem('teacher_active_course_id') || '';

  const [teacherName, setTeacherName] = useState(user?.name || '');
  const [summary, setSummary] = useState({
    jumlah_mapel: 0,
    jumlah_tugas_aktif: 0,
    persen_tugas_aktif: 0,
    jumlah_kuis_aktif: null,
    persen_kuis_aktif: 0,
    perlu_dinilai: 0,
    persen_perlu_dinilai: 0,
    total_siswa: 0,
  });
  const [riwayatTugas, setRiwayatTugas] = useState([]);
  const [riwayatKuis, setRiwayatKuis] = useState([]);
  const [riwayatKuisError, setRiwayatKuisError] = useState(false);
  const [riwayatPengumpulan, setRiwayatPengumpulan] = useState([]);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/dashboard`);
        if (!res.ok) return;
        const json = await res.json();
        const data = json?.data;
        if (data) {
          setTeacherName(data.teacher_name || user?.name || 'Guru');
          setSummary(
            data.summary || {
              jumlah_mapel: 0,
              jumlah_tugas_aktif: 0,
              persen_tugas_aktif: 0,
              jumlah_kuis_aktif: null,
              persen_kuis_aktif: 0,
              perlu_dinilai: 0,
              persen_perlu_dinilai: 0,
              total_siswa: 0,
            }
          );
          setRiwayatTugas(Array.isArray(data.riwayat_tugas) ? data.riwayat_tugas : []);
          setRiwayatKuis(Array.isArray(data.riwayat_kuis) ? data.riwayat_kuis : []);
          setRiwayatKuisError(Boolean(data.riwayat_kuis_error));
          setRiwayatPengumpulan(
            Array.isArray(data.riwayat_pengumpulan) ? data.riwayat_pengumpulan : []
          );
        }
      } catch (err) {
        console.warn('[DashboardGuru] Gagal mengambil data dashboard:', err);
      }
    };
    fetchDashboard();
  }, [user?.teacher_id, user?.id]);

  // Sinkronisasi URL browser menggunakan React Router agar Link/Breadcrumb selalu re-render
  const ubahHalaman = (halaman, urlPath, options) => {
    setHalamanAktif(halaman);
    navigate(urlPath, options);
  };

  // --- FUNGSI GLOBAL TERPUSAT UNTUK PROFIL & NOTIFIKASI ---
  const handleKeProfil = () => {
    ubahHalaman('profil', '/profil');
  };

  const handlePilihNotif = (idTugas) => {
    setSelectedAssignmentId(idTugas);
    ubahHalaman('detailAssignment', `/kelas/detail/tugas/${idTugas}`, { state: returnNavigationState(location) });
  };

  useEffect(() => {
    const path = location.pathname;
    if (path === '/kelas' || path === '/kelas/10') setHalamanAktif('kelas10');
    else if (path === '/kelas/11') setHalamanAktif('kelas11');
    else if (path === '/kelas/12') setHalamanAktif('kelas12');
    else if (path.startsWith('/kelas/detail/file/')) {
      const id = path.replace('/kelas/detail/file/', '');
      setSelectedMaterialId(id);
      setHalamanAktif('detailFile');
    }
    else if (path.startsWith('/kelas/detail/tugas/')) {
      const id = path.replace('/kelas/detail/tugas/', '');
      setSelectedAssignmentId(id);
      setHalamanAktif('detailAssignment');
    }
    else if (path.startsWith('/kelas/detail/')) {
      const cId = path.replace('/kelas/detail/', '');
      if (cId) {
        localStorage.setItem('teacher_active_course_id', cId);
        setKelasTerpilih((prev) => (prev && prev.id === cId ? prev : { id: cId }));
      }
      setHalamanAktif('detailCourse');
    }
    else if (path === '/kelas/detail') setHalamanAktif('detailCourse');
    else if (path.startsWith('/kelas/kelola/')) {
      const cId = path.replace('/kelas/kelola/', '');
      if (cId) {
        localStorage.setItem('teacher_active_course_id', cId);
        setKelasTerpilih((prev) => (prev && prev.id === cId ? prev : { id: cId }));
      }
      setHalamanAktif('kelolaCourse');
    }
    else if (path === '/kelas/kelola') setHalamanAktif('kelolaCourse');
    else if (path.startsWith('/kelas/edit-assignment/')) {
      const id = path.replace('/kelas/edit-assignment/', '');
      setSelectedAssignmentId(id);
      setHalamanAktif('editAssignment');
    }
    else if (path === '/kelas/edit-assignment') setHalamanAktif('editAssignment');
    else if (path === '/profil') setHalamanAktif('profil');
    else setHalamanAktif('beranda');
  }, [location.pathname]);

  // Render Halaman Profil Guru
  if (halamanAktif === 'profil') {
    return (
      <ProfilGuru
        onKembali={() => ubahHalaman('beranda', '/dashboard')}
      />
    );
  }

  const handlePilihKelas = (dataKelas) => {
    setKelasTerpilih(dataKelas);
    if (dataKelas?.id) {
      localStorage.setItem('teacher_active_course_id', dataKelas.id);
      localStorage.setItem('teacher_active_course_data', JSON.stringify(dataKelas));
      ubahHalaman('detailCourse', `/kelas/detail/${dataKelas.id}`);
    } else {
      ubahHalaman('detailCourse', '/kelas/detail');
    }
  };

  // Render Halaman Daftar Kelas 10
  if (halamanAktif === 'kelas10') {
    return (
      <DaftarKelas
        tingkat="10"
        onKembali={() => ubahHalaman('beranda', '/dashboard')}
        onPilihKelas={handlePilihKelas}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Halaman Daftar Kelas 11
  if (halamanAktif === 'kelas11') {
    return (
      <DaftarKelas
        tingkat="11"
        onKembali={() => ubahHalaman('beranda', '/dashboard')}
        onPilihKelas={handlePilihKelas}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Halaman Daftar Kelas 12
  if (halamanAktif === 'kelas12') {
    return (
      <DaftarKelas
        tingkat="12"
        onKembali={() => ubahHalaman('beranda', '/dashboard')}
        onPilihKelas={handlePilihKelas}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Halaman Detail Course
  if (halamanAktif === 'detailCourse') {
    const tingkatValue = kelasTerpilih
      ? (kelasTerpilih.tingkat ||
        ((kelasTerpilih.nama || '').includes('XII') ? '12'
          : (kelasTerpilih.nama || '').includes('XI') ? '11'
            : '10'))
      : '10';

    return (
      <DetailCourseGuru
        courseId={activeCourseId}
        kelasData={kelasTerpilih}
        tingkatKelas={tingkatValue}
        onKembali={() => {
          if (tingkatValue === '12') ubahHalaman('kelas12', '/kelas/12');
          else if (tingkatValue === '11') ubahHalaman('kelas11', '/kelas/11');
          else ubahHalaman('kelas10', '/kelas');
        }}
        onKeModeEdit={() => ubahHalaman('kelolaCourse', `/kelas/kelola/${activeCourseId}`)}
        onKeEditTugas={(idTugas) => {
          setSelectedAssignmentId(idTugas);
          ubahHalaman('editAssignment', `/kelas/edit-assignment/${idTugas}`);
        }}
        onPilihMateri={(id) => {
          setSelectedMaterialId(id);
          ubahHalaman('detailFile', `/kelas/detail/file/${id}`);
        }}
        onPilihTugas={(id) => {
          setSelectedAssignmentId(id);
          ubahHalaman('detailAssignment', `/kelas/detail/tugas/${id}`);
        }}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Halaman Detail File / Materi
  if (halamanAktif === 'detailFile') {
    return (
      <DetailFileGuru
        materialId={selectedMaterialId}
        courseId={activeCourseId}
        onKembali={() => ubahHalaman('detailCourse', activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas/detail')}
        onDelete={() => ubahHalaman('detailCourse', activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas/detail')}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Halaman Detail Assignment / Tugas
  if (halamanAktif === 'detailAssignment') {
    return (
      <DetailTugasGuru
        assignmentId={selectedAssignmentId}
        courseId={activeCourseId}
        onKembali={() => ubahHalaman('detailCourse', activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas/detail')}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Kelola Course
  if (halamanAktif === 'kelolaCourse') {
    return (
      <KelolaCourseGuru
        courseId={activeCourseId}
        kelasData={kelasTerpilih}
        onKembali={() => ubahHalaman('detailCourse', activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas/detail')}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  // Render Edit Assignment Guru
  if (halamanAktif === 'editAssignment') {
    return (
      <EditAssignmentGuru
        assignmentId={selectedAssignmentId}
        onKembali={() => ubahHalaman('detailCourse', activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas/detail')}
        onSaveSuccess={(id) => {
          setSelectedAssignmentId(id);
          ubahHalaman('detailAssignment', `/kelas/detail/tugas/${id}`);
        }}
        onKeProfil={handleKeProfil}
        onPilihNotif={handlePilihNotif}
      />
    );
  }

  return (
    <div
      className="flex min-h-screen bg-[#F4F5FC] text-[#172554] text-[18px] font-normal w-full"
      style={{ fontFamily: "'Roboto', 'Inter', system-ui, sans-serif" }}
    >

      {/* --- SIDEBAR TERPISAH --- */}
      <SidebarGuru
        menuAktif="beranda"
        onPilihMenu={(menu) => {
          if (menu === 'beranda') ubahHalaman('beranda', '/dashboard');
        }}
      />

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 w-full overflow-y-auto bg-[#F4F5FC] p-4 sm:p-6 lg:px-[30px] lg:pb-[45px] lg:pt-[26px]">

        {/* --- TOPBAR GURU (TERHUBUNG KE HALAMAN PROFIL) --- */}
        <TopbarGuru
          showSearch={false}
          showNotifications
          onKeProfil={handleKeProfil}
          onPilihNotif={handlePilihNotif}
        />

        {/* TITLE */}
        <div className="mb-6">
          <h1 className="text-[30px] font-extrabold text-[#10058F]">Beranda</h1>
        </div>

        {/* WELCOME BANNER GURU */}
        <section className="bg-gradient-to-r from-[#10058F] via-[#172C91] to-[#1765A2] px-6 py-8 sm:px-[38px] sm:py-[32px] rounded-[22px] mb-8 flex justify-between items-center relative overflow-hidden w-full min-h-[225px]">
          <div className="w-full lg:max-w-[65%] z-10 pr-2">
            <h3 className="text-[30px] sm:text-[34px] font-bold text-white mb-2 leading-tight">
              Selamat Datang,<br />{teacherName || user?.name || 'Guru'}
            </h3>
            <p className="text-[18px] text-white/95 font-normal leading-relaxed">
              Mari kelola materi dan evaluasi tugas siswa dengan lebih mudah dan cepat.
            </p>
          </div>

          <div className="hidden lg:flex absolute right-10 bottom-0 h-full items-end justify-end pointer-events-none z-10">
            <img
              src={bannerGuruImg}
              alt="Ilustrasi guru 3D"
              className="h-[110%] w-auto object-contain object-bottom max-w-[200px]"
            />
          </div>
        </section>

        {/* SECTION: PILIHAN KELAS (10, 11, 12) */}
        <section className="mb-8 w-full">
          <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-3">PILIHAN KELAS</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">

            <div
              onClick={() => ubahHalaman('kelas10', '/kelas')}
              className="bg-white p-[22px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex items-center justify-between hover:shadow-[0_10px_24px_rgba(16,5,143,0.12)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[20px] text-[#172554] group-hover:text-[#10058F] transition">Kelas 10</h4>
                <p className="text-[18px] font-normal text-[#52627A] mt-1">Buka halaman kelas untuk kelas 10</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

            <div
              onClick={() => ubahHalaman('kelas11', '/kelas/11')}
              className="bg-white p-[22px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex items-center justify-between hover:shadow-[0_10px_24px_rgba(16,5,143,0.12)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[20px] text-[#172554] group-hover:text-[#10058F] transition">Kelas 11</h4>
                <p className="text-[18px] font-normal text-[#52627A] mt-1">Buka halaman kelas untuk kelas 11</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

            <div
              onClick={() => ubahHalaman('kelas12', '/kelas/12')}
              className="bg-white p-[22px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex items-center justify-between hover:shadow-[0_10px_24px_rgba(16,5,143,0.12)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[20px] text-[#172554] group-hover:text-[#10058F] transition">Kelas 12</h4>
                <p className="text-[18px] font-normal text-[#52627A] mt-1">Buka halaman kelas untuk kelas 12</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

          </div>
        </section>

        {/* SECTION: RINGKASAN MENGAJAR */}
        <section className="mb-8 w-full">
          <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-3">RINGKASAN MENGAJAR</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 w-full">

            <div className="bg-white p-[22px] min-h-[180px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
              <p className="text-[18px] font-medium text-[#52627A] uppercase tracking-[0.5px]">JUMLAH MATA PELAJARAN</p>
              <p className="text-[31px] font-bold text-[#10058F] mt-2">{summary.jumlah_mapel}</p>
              <div className="w-full bg-[#E8EDF7] h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#10058F] to-[#1765A2] h-full rounded-full transition-all"
                  style={{ width: summary.jumlah_mapel > 0 ? '100%' : '0%' }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-[22px] min-h-[180px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
              <p className="text-[18px] font-medium text-[#52627A] uppercase tracking-[0.5px]">JUMLAH TUGAS AKTIF</p>
              <p className="text-[31px] font-bold text-[#10058F] mt-2">{summary.jumlah_tugas_aktif}</p>
              <div className="w-full bg-[#E8EDF7] h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#10058F] to-[#1765A2] h-full rounded-full transition-all"
                  style={{ width: `${summary.persen_tugas_aktif || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-[22px] min-h-[180px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
              <p className="text-[18px] font-medium text-[#52627A] uppercase tracking-[0.5px]">JUMLAH KUIS AKTIF</p>
              <p className="text-[31px] font-bold text-[#10058F] mt-2">{summary.jumlah_kuis_aktif ?? '--'}</p>
              <div className="w-full bg-[#E8EDF7] h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#10058F] to-[#1765A2] h-full rounded-full transition-all"
                  style={{ width: `${summary.persen_kuis_aktif || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-[22px] min-h-[180px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
              <p className="text-[18px] font-medium text-[#52627A] uppercase tracking-[0.5px]">PERLU DINILAI</p>
              <p className="text-[31px] font-bold text-[#10058F] mt-2">{summary.perlu_dinilai}</p>
              <div className="w-full bg-[#E8EDF7] h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#10058F] to-[#1765A2] h-full rounded-full transition-all"
                  style={{ width: `${summary.persen_perlu_dinilai || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-[22px] min-h-[180px] rounded-[19px] shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1]">
              <p className="text-[18px] font-medium text-[#52627A] uppercase tracking-[0.5px]">TOTAL SISWA</p>
              <p className="text-[31px] font-bold text-[#10058F] mt-2">{summary.total_siswa}</p>
              <div className="w-full bg-[#E8EDF7] h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#10058F] to-[#1765A2] h-full rounded-full transition-all"
                  style={{ width: summary.total_siswa > 0 ? '100%' : '0%' }}
                ></div>
              </div>
            </div>

          </div>
        </section>

        {/* SECTION: RIWAYAT TUGAS */}
        <section className="bg-white p-6 rounded-[21px] shadow-[0_5px_20px_rgba(16,5,143,0.045)] border border-[#DFE5F1] mb-6 w-full">
          <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-4">
            RIWAYAT TUGAS
          </p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-b8-light/70 text-[18px] font-bold text-[#10058F] uppercase border-b border-[#DFE5F1]">
                  <th className="py-3 px-4">TUGAS</th>
                  <th className="py-3 px-4">KELAS</th>
                  <th className="py-3 px-4">MATA PELAJARAN</th>
                  <th className="py-3 px-4">TENGGAT</th>
                  <th className="py-3 px-4 text-center">STATUS</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#DFE5F1] text-[18px] font-normal">
                {riwayatTugas.length > 0 ? (
                  riwayatTugas.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => navigate(`/kelas/detail/tugas/${item.id}`, { state: returnNavigationState(location) })}
                      className="hover:bg-b8-light/30 transition cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-bold text-[#172554]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center font-bold text-[18px] shrink-0">
                            {item.tugas
                              .split(' ')
                              .slice(0, 2)
                              .map(kata => kata.charAt(0))
                              .join('')
                              .toUpperCase()}
                          </span>
                          <span>{item.tugas}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-[#52627A]">
                        {item.kelas}
                      </td>

                      <td className="py-3.5 px-4 text-[#52627A]">
                        {item.mapel}
                      </td>

                      <td className="py-3.5 px-4 text-[#52627A]">
                        {item.deadline}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-3 py-1 rounded-md text-[18px] font-bold inline-block ${
                            item.status === 'Aktif' || item.status === 'ACTIVE'
                              ? 'bg-b8-light text-[#10058F]'
                              : 'bg-[#FFF3C4] text-[#8C6D00]'
                          }`}
                        >
                          {item.status === 'ACTIVE' ? 'Aktif' : item.status === 'DRAFT' ? 'Draf' : item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-[#52627A]">
                      Belum ada tugas yang dibuat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION: RIWAYAT KUIS */}
        <section className="bg-white p-6 rounded-[21px] shadow-[0_5px_20px_rgba(16,5,143,0.045)] border border-[#DFE5F1] mb-6 w-full">
          <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-4">RIWAYAT KUIS</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-b8-light/70 text-[18px] font-bold text-[#10058F] uppercase border-b border-[#DFE5F1]">
                  <th className="py-3 px-4">KUIS</th>
                  <th className="py-3 px-4">KELAS</th>
                  <th className="py-3 px-4">MATA PELAJARAN</th>
                  <th className="py-3 px-4">TENGGAT</th>
                  <th className="py-3 px-4 text-center">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE5F1] text-[18px] font-normal">
                {riwayatKuisError ? (
                  <tr><td colSpan="5" className="py-6 text-center text-red-700">Riwayat kuis belum dapat dimuat. Coba muat ulang halaman.</td></tr>
                ) : riwayatKuis.length > 0 ? riwayatKuis.map((item) => (
                  <tr key={item.id} className="hover:bg-b8-light/30 transition">
                    <td className="py-3.5 px-4 font-bold text-[#172554]">
                      <button
                        type="button"
                        onClick={() => navigate(item.course_id ? `/kelas/detail/${item.course_id}?tab=nilai` : '/b6/lihat-kuis', { state: returnNavigationState(location) })}
                        style={{ fontSize: 18 }}
                        className="flex items-center gap-2.5 text-left hover:underline"
                      >
                        <span className="w-8 h-8 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center font-bold text-[18px] shrink-0">
                          {item.kuis.split(' ').slice(0, 2).map((kata) => kata.charAt(0)).join('').toUpperCase()}
                        </span>
                        <span>{item.kuis}</span>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-[#52627A]">{item.kelas}</td>
                    <td className="py-3.5 px-4 text-[#52627A]">{item.mapel}</td>
                    <td className="py-3.5 px-4 text-[#52627A]">{item.deadline}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`px-3 py-1 rounded-md text-[18px] font-bold inline-block ${item.status === 'Aktif' ? 'bg-b8-light text-[#10058F]' : 'bg-[#FFF3C4] text-[#8C6D00]'}`}>
                        {item.status}
                      </span>
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan="5" className="py-6 text-center text-[#52627A]">Belum ada kuis yang dibuat.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION: RIWAYAT PENGUMPULAN */}
        <section className="bg-white p-6 rounded-[21px] shadow-[0_5px_20px_rgba(16,5,143,0.045)] border border-[#DFE5F1] w-full">
          <p className="text-[18px] font-extrabold text-[#10058F] uppercase tracking-[0.5px] mb-4">RIWAYAT PENGUMPULAN</p>
          {riwayatKuisError && <p role="alert" className="mb-3 text-[15px] text-red-700">Pengumpulan kuis belum dapat dimuat; riwayat tugas tetap ditampilkan.</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-b8-light/70 text-[18px] font-bold text-[#10058F] uppercase border-b border-[#DFE5F1]">
                  <th className="py-3 px-4">NAMA SISWA</th>
                  <th className="py-3 px-4">KELAS</th>
                  <th className="py-3 px-4">ASESMEN</th>
                  <th className="py-3 px-4">DIKUMPULKAN</th>
                  <th className="py-3 px-4 text-center">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFE5F1] text-[18px] font-normal">
                {riwayatPengumpulan.length > 0 ? (
                  riwayatPengumpulan.map((item) => (
                    <tr key={`${item.jenis || 'TUGAS'}-${item.id}`}>
                      <td className="py-3.5 px-4 font-bold text-[#172554]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-b8-light text-[#10058F] flex items-center justify-center font-bold text-[18px] shrink-0">{item.inisial}</span>
                          <span>{item.nama}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#52627A]">{item.kelas}</td>
                      <td className="py-3.5 px-4 text-[#52627A]">
                        {item.tugas}{item.jenis === 'KUIS' && <span className="ml-2 text-[#10058F] text-[15px]">(Kuis)</span>}
                      </td>
                      <td className="py-3.5 px-4 text-[#52627A]">{item.submitted}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-3 py-1 rounded-md bg-b8-light text-[#10058F] text-[18px] font-bold inline-block">
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-[#52627A]">Riwayat pengumpulan tidak ditemukan.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

      </main>
    </div>
  );
};

export default DashboardGuru;
