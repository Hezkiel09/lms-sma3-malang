import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const DashboardGuru = () => {
  const navigate = useNavigate();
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

  // State untuk pencarian di Beranda
  const [keywordPencarian, setKeywordPencarian] = useState('');

  const [teacherName, setTeacherName] = useState(user?.name || '');
  const [summary, setSummary] = useState({
    jumlah_mapel: 0,
    jumlah_tugas_aktif: 0,
    persen_tugas_aktif: 0,
    perlu_dinilai: 0,
    persen_perlu_dinilai: 0,
    total_siswa: 0,
  });
  const [riwayatTugas, setRiwayatTugas] = useState([]);
  const [riwayatPengumpulan, setRiwayatPengumpulan] = useState([]);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const headers = {};
        const tId = user?.teacher_id || user?.id;
        if (tId) headers['x-teacher-id'] = tId;
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/dashboard`, { headers });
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
              perlu_dinilai: 0,
              persen_perlu_dinilai: 0,
              total_siswa: 0,
            }
          );
          setRiwayatTugas(Array.isArray(data.riwayat_tugas) ? data.riwayat_tugas : []);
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

  // Logika Filter berdasarkan ketikan di search bar beranda
  const filteredRiwayatTugas = riwayatTugas.filter(item =>
    item.tugas.toLowerCase().includes(keywordPencarian.toLowerCase()) ||
    item.mapel.toLowerCase().includes(keywordPencarian.toLowerCase()) ||
    item.kelas.toLowerCase().includes(keywordPencarian.toLowerCase())
  );

  const filteredRiwayatPengumpulan = riwayatPengumpulan.filter(item =>
    item.nama.toLowerCase().includes(keywordPencarian.toLowerCase()) ||
    item.kelas.toLowerCase().includes(keywordPencarian.toLowerCase()) ||
    item.tugas.toLowerCase().includes(keywordPencarian.toLowerCase())
  );

  // Sinkronisasi URL browser secara aman tanpa merusak fungsi state
  const ubahHalaman = (halaman, urlPath) => {
    window.history.pushState({}, '', urlPath);
    setHalamanAktif(halaman);
  };

  // --- FUNGSI GLOBAL TERPUSAT UNTUK PROFIL & NOTIFIKASI ---
  const handleKeProfil = () => {
    ubahHalaman('profil', '/profil');
  };

  const handlePilihNotif = (idTugas) => {
    setSelectedAssignmentId(idTugas);
    ubahHalaman('detailAssignment', `/kelas/detail/tugas/${idTugas}`);
  };

  useEffect(() => {
    const syncFromPath = () => {
      const path = window.location.pathname;
      if (path === '/kelas') setHalamanAktif('kelas10');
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
    };
    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
  }, []);

  // Render Halaman Profil Guru
  if (halamanAktif === 'profil') {
    return (
      <ProfilGuru
        onKembali={() => ubahHalaman('beranda', '/dashboard')}
        onLogout={() => alert("Berhasil keluar akun")}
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
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >

      {/* --- SIDEBAR TERPISAH --- */}
      <SidebarGuru
        menuAktif="beranda"
        onPilihMenu={(menu) => {
          if (menu === 'beranda') ubahHalaman('beranda', '/dashboard');
        }}
      />

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">

        {/* --- TOPBAR GURU (TERHUBUNG KE HALAMAN PROFIL) --- */}
        <TopbarGuru
          searchTerm={keywordPencarian}
          onSearchChange={(val) => setKeywordPencarian(val)}
          placeholder="Cari informasi..."
          onKeProfil={handleKeProfil}
          onPilihNotif={handlePilihNotif}
        />

        {/* BREADCRUMB & TITLE */}
        <div className="mb-6">
          <p className="text-[15px] font-bold text-[#71808D] mb-1">Beranda /</p>
          <h2 className="text-[28px] font-bold text-[#17242E]">Beranda</h2>
        </div>

        {/* WELCOME BANNER GURU */}
        <section className="bg-gradient-to-r from-[#E6E6FA] via-[#EEF0FF] to-[#DCE2FF] px-6 sm:px-8 py-6 rounded-3xl mb-8 flex justify-between items-center relative overflow-hidden shadow-xs w-full min-h-[150px] border border-[#000080]/10">
          <div className="w-full lg:max-w-[65%] z-10 pr-2">
            <h3 className="text-[28px] sm:text-[32px] font-bold text-[#000080] mb-2 leading-tight">
              Selamat Datang,<br />{teacherName || user?.name || 'Guru'}
            </h3>
            <p className="text-[16px] text-[#000080] font-bold leading-relaxed">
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
          <p className="text-[15px] font-bold text-[#000080] uppercase tracking-wider mb-3">PILIHAN KELAS</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">

            <div
              onClick={() => ubahHalaman('kelas10', '/kelas')}
              className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 flex items-center justify-between hover:shadow-[0_12px_25px_rgba(0,0,128,0.18)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[18px] text-[#17242E] group-hover:text-[#000080] transition">Kelas 10</h4>
                <p className="text-[15px] font-bold text-[#71808D] mt-1">Buka halaman kelas untuk kelas 10</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

            <div
              onClick={() => ubahHalaman('kelas11', '/kelas/11')}
              className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 flex items-center justify-between hover:shadow-[0_12px_25px_rgba(0,0,128,0.18)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[18px] text-[#17242E] group-hover:text-[#000080] transition">Kelas 11</h4>
                <p className="text-[15px] font-bold text-[#71808D] mt-1">Buka halaman kelas untuk kelas 11</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

            <div
              onClick={() => ubahHalaman('kelas12', '/kelas/12')}
              className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 flex items-center justify-between hover:shadow-[0_12px_25px_rgba(0,0,128,0.18)] transition cursor-pointer group"
            >
              <div>
                <h4 className="font-bold text-[18px] text-[#17242E] group-hover:text-[#000080] transition">Kelas 12</h4>
                <p className="text-[15px] font-bold text-[#71808D] mt-1">Buka halaman kelas untuk kelas 12</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0">
                <ChevronRight size={18} />
              </div>
            </div>

          </div>
        </section>

        {/* SECTION: RINGKASAN MENGAJAR (4 STATISTIK) */}
        <section className="mb-8 w-full">
          <p className="text-[15px] font-bold text-[#000080] uppercase tracking-wider mb-3">RINGKASAN MENGAJAR</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">

            <div className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15">
              <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">JUMLAH MATA PELAJARAN</p>
              <p className="text-[28px] font-bold text-[#17242E] mt-2">{summary.jumlah_mapel}</p>
              <div className="w-full bg-gray-100 h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#000080] to-[#3B4CCA] h-full rounded-full transition-all"
                  style={{ width: summary.jumlah_mapel > 0 ? '100%' : '0%' }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15">
              <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">JUMLAH TUGAS AKTIF</p>
              <p className="text-[28px] font-bold text-[#17242E] mt-2">{summary.jumlah_tugas_aktif}</p>
              <div className="w-full bg-gray-100 h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#000080] to-[#3B4CCA] h-full rounded-full transition-all"
                  style={{ width: `${summary.persen_tugas_aktif || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15">
              <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">PERLU DINILAI</p>
              <p className="text-[28px] font-bold text-[#17242E] mt-2">{summary.perlu_dinilai}</p>
              <div className="w-full bg-gray-100 h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#000080] to-[#3B4CCA] h-full rounded-full transition-all"
                  style={{ width: `${summary.persen_perlu_dinilai || 0}%` }}
                ></div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15">
              <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">TOTAL SISWA</p>
              <p className="text-[28px] font-bold text-[#17242E] mt-2">{summary.total_siswa}</p>
              <div className="w-full bg-gray-100 h-2 rounded-full mt-3 overflow-hidden">
                <div
                  className="bg-gradient-to-r from-[#000080] to-[#3B4CCA] h-full rounded-full transition-all"
                  style={{ width: summary.total_siswa > 0 ? '100%' : '0%' }}
                ></div>
              </div>
            </div>

          </div>
        </section>

        {/* SECTION: RIWAYAT TUGAS */}
        <section className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 mb-6 w-full">
          <p className="text-[15px] font-bold text-[#000080] uppercase tracking-wider mb-4">
            RIWAYAT TUGAS
          </p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-[#E6E6FA]/70 text-[15px] font-bold text-[#000080] uppercase border-b border-[#000080]/15">
                  <th className="py-3 px-4">TUGAS</th>
                  <th className="py-3 px-4">KELAS</th>
                  <th className="py-3 px-4">MATA PELAJARAN</th>
                  <th className="py-3 px-4">TENGGAT</th>
                  <th className="py-3 px-4">STATUS</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 text-[15px] font-bold">
                {filteredRiwayatTugas.length > 0 ? (
                  filteredRiwayatTugas.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => navigate(`/kelas/detail/tugas/${item.id}`)}
                      className="hover:bg-[#E6E6FA]/30 transition cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-bold text-[#17242E]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[15px] shrink-0">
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

                      <td className="py-3.5 px-4 text-[#71808D]">
                        {item.kelas}
                      </td>

                      <td className="py-3.5 px-4 text-[#71808D]">
                        {item.mapel}
                      </td>

                      <td className="py-3.5 px-4 text-[#71808D]">
                        {item.deadline}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`px-3 py-1 rounded-md text-[15px] font-bold inline-block ${
                            item.status === 'Aktif' || item.status === 'ACTIVE'
                              ? 'bg-[#E6E6FA] text-[#000080]'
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
                    <td colSpan="5" className="py-6 text-center text-[#71808D]">
                      Belum ada tugas yang dibuat.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION: RIWAYAT PENGUMPULAN */}
        <section className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 w-full">
          <p className="text-[15px] font-bold text-[#000080] uppercase tracking-wider mb-4">RIWAYAT PENGUMPULAN</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left border-collapse">
              <thead>
                <tr className="bg-[#E6E6FA]/70 text-[15px] font-bold text-[#000080] uppercase border-b border-[#000080]/15">
                  <th className="py-3 px-4">NAMA SISWA</th>
                  <th className="py-3 px-4">KELAS</th>
                  <th className="py-3 px-4">TUGAS</th>
                  <th className="py-3 px-4">DIKUMPULKAN</th>
                  <th className="py-3 px-4">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-[15px] font-bold">
                {filteredRiwayatPengumpulan.length > 0 ? (
                  filteredRiwayatPengumpulan.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3.5 px-4 font-bold text-[#17242E]">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[15px] shrink-0">{item.inisial}</span>
                          <span>{item.nama}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#71808D]">{item.kelas}</td>
                      <td className="py-3.5 px-4 text-[#71808D]">{item.tugas}</td>
                      <td className="py-3.5 px-4 text-[#71808D]">{item.submitted}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-3 py-1 rounded-md bg-[#E6E6FA] text-[#000080] text-[15px] font-bold inline-block">
                          {item.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="py-6 text-center text-[#71808D]">Riwayat pengumpulan tidak ditemukan.</td>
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