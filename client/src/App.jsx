
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom';

import {
  AuthProvider,
  useAuth
} from './context/AuthContext';

import ProtectedRoute from './components/auth/ProtectedRoute';

// ==========================================
// ADMIN
// ==========================================

import AdminLayout from './layouts/AdminLayout';
import AdminDashboard from './pages/admin/Dashboard';
import PenggunaPage from './pages/admin/Pengguna';
import AkademikPage from './pages/admin/Akademik';
import MonitoringPage from './pages/admin/Monitoring';
import PengumumanPage from './pages/admin/Pengumuman';
import LaporanPage from './pages/admin/Laporan';
import ProfilPage from './pages/admin/Profil';

// ==========================================
// AUTH
// ==========================================

import LoginPage from './pages/auth/Login';

// ==========================================
// GURU B6
// ==========================================

import GuruLayout from './layouts/GuruLayout';
import BankSoalPage from './pages/b6/BankSoal';
import BuatKuisPage from './pages/b6/BuatKuis';
import ImportSoalExcelPage from './pages/b6/ImportSoalExcel';
import AmbilDariBankSoalPage from './pages/b6/AmbilDariBankSoal';
import TambahSoalKuisPage from './pages/b6/TambahSoalKuis';
import RekapHasilPage from './pages/b6/RekapHasil';
import EditSoalPage from './pages/b6/EditSoal';
import LihatSoalPage from './pages/b6/LihatSoal';
import BuatSoal from './pages/b6/BuatSoal';

// ==========================================
// SISWA
// ==========================================

import SiswaDashboard from './pages/siswa/SiswaDashboard';
import SiswaLayout from './components/SiswaLayout';

import HariIni from './pages/siswa/HariIni';
import Riwayat from './pages/siswa/Riwayat';
import DetailMapel from './pages/siswa/DetailMapel';

// ==========================================
// GURU PRESENSI B8
// ==========================================

import PresensiGuruLayout from './components/GuruLayout';
import PresensiGuru from './pages/guru/PresensiGuru';
import BuatPresensi from './pages/guru/BuatPresensi';
import SesiPresensi from './pages/guru/SesiPresensi';
import PresensiManual from './pages/guru/PresensiManual';
import RekapPresensi from './pages/guru/RekapPresensi';

// ==========================================
// ORANG TUA B8
// ==========================================

import OrtuLayout from './components/OrtuLayout';
import Beranda from './pages/ortu/Beranda';
import PresensiAnak from './pages/ortu/PresensiAnak';
import DetailPresensiAnak from './pages/ortu/DetailPresensiAnak';
import PesanGuru from './pages/ortu/PesanGuru';
import RekapNilai from './pages/ortu/RekapNilai';
import DetailNilai from './pages/ortu/DetailNilai';
import ProfilOrtu from './pages/ortu/ProfilOrtu';

// ==========================================
// PLACEHOLDER GURU
// ==========================================

function GuruPlaceholder({ title }) {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
          {title}
        </h1>

        <p className="mt-1 text-sm text-slate-400">
          Halaman {title} guru SMANTI Connect.
        </p>
      </div>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <h3 className="text-base font-semibold text-slate-700">
          Area {title}
        </h3>

        <p className="mt-1 text-sm text-slate-400">
          Silakan gunakan menu Bank Soal,
          Buat Kuis, atau Rekap Nilai.
        </p>
      </div>
    </div>
  );
}

// ==========================================
// REDIRECT SESUAI ROLE
// ==========================================

function RootRedirect() {
  const {
    user,
    isAuthenticated,
    loading
  } = useAuth();

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          minHeight: '100vh',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#F4F5FC'
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            border: '4px solid #EAF1FF',
            borderTopColor: '#10058F',
            borderRadius: '50%',
            animation: 'app-spin .8s linear infinite'
          }}
        />

        <style>
          {`
            @keyframes app-spin {
              to {
                transform: rotate(360deg);
              }
            }
          `}
        </style>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role === 'admin') {
    return <Navigate to="/admin/dashboard" replace />;
  }

  if (user?.role === 'teacher') {
    return <Navigate to="/b6/buat-kuis" replace />;
  }

  if (user?.role === 'student') {
    return <Navigate to="/siswa" replace />;
  }

  if (user?.role === 'parent') {
    return <Navigate to="/ortu" replace />;
  }

  return <Navigate to="/login" replace />;
}

// ==========================================
// APP DAN ROUTING
// ==========================================

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* ==================================
              LOGIN
          ================================== */}

          <Route
            path="/login"
            element={<LoginPage />}
          />

          <Route
            path="/login/:audience"
            element={<LoginPage />}
          />

          <Route
            path="/lupa-kata-sandi/:audience"
            element={<LoginPage />}
          />

          {/* ==================================
              GURU B6
          ================================== */}

          <Route
            path="/b6"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <GuruLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={<Navigate to="/b6/buat-kuis" replace />}
            />

            <Route
              path="beranda"
              element={<GuruPlaceholder title="Beranda Guru" />}
            />

            <Route
              path="bank-soal"
              element={<BankSoalPage />}
            />

            <Route
              path="bank-soal/edit-soal"
              element={<EditSoalPage />}
            />

            <Route
              path="bank-soal/lihat-soal"
              element={<LihatSoalPage />}
            />

            <Route
              path="buat-soal"
              element={<BuatSoal />}
            />

            <Route
              path="buat-kuis"
              element={<BuatKuisPage />}
            />

            <Route
              path="buat-kuis/import"
              element={<ImportSoalExcelPage />}
            />

            <Route
              path="buat-kuis/ambil-bank-soal"
              element={<AmbilDariBankSoalPage />}
            />

            <Route
              path="buat-kuis/tambah-soal"
              element={<TambahSoalKuisPage />}
            />

            <Route
              path="rekap-nilai"
              element={<RekapHasilPage />}
            />

            <Route
              path="asesmen/rekap-hasil"
              element={<RekapHasilPage />}
            />

            <Route
              path="presensi"
              element={<Navigate to="/guru/presensi" replace />}
            />

            <Route
              path="pesan"
              element={<GuruPlaceholder title="Pesan" />}
            />

            <Route
              path="*"
              element={<Navigate to="/b6/buat-kuis" replace />}
            />
          </Route>

          {/* ==================================
              SISWA
          ================================== */}

          <Route
            path="/siswa"
            element={<Navigate to="/siswa/presensi" replace />}
          />

          <Route
            path="/siswa/beranda"
            element={
              <ProtectedRoute allowedRoles={['student', 'admin']}>
                <SiswaDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <SiswaLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/siswa/presensi"
              element={<HariIni />}
            />

            <Route
              path="/siswa/presensi/riwayat"
              element={<Riwayat />}
            />

            <Route
              path="/siswa/presensi/riwayat/:subjectId"
              element={<DetailMapel />}
            />
          </Route>

          {/* ==================================
              GURU PRESENSI B8
          ================================== */}

          <Route
            path="/guru"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <PresensiGuruLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={<Navigate to="/guru/presensi" replace />}
            />

            <Route
              path="presensi"
              element={<PresensiGuru />}
            />

            <Route
              path="presensi/buat"
              element={<BuatPresensi />}
            />

            <Route
              path="presensi/manual/:sessionId"
              element={<PresensiManual />}
            />

            <Route
              path="presensi/sesi/:sessionId"
              element={<SesiPresensi />}
            />

            <Route
              path="presensi/rekap"
              element={<RekapPresensi />}
            />

            <Route
              path="*"
              element={<Navigate to="/guru/presensi" replace />}
            />
          </Route>

          {/* ==================================
              ORANG TUA B8
          ================================== */}

          <Route
            path="/ortu"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <OrtuLayout />
              </ProtectedRoute>
            }
          >
            {/* BERANDA ORANG TUA */}

            <Route
              index
              element={<Beranda />}
            />

            {/* PRESENSI ANAK */}

            <Route
              path="presensi"
              element={<PresensiAnak />}
            />

            {/* DETAIL PRESENSI */}

            <Route
              path="presensi/riwayat/:subjectId"
              element={<DetailPresensiAnak />}
            />

            {/* PESAN DENGAN GURU */}

            <Route
              path="pesan"
              element={<PesanGuru />}
            />

            {/* REKAP NILAI */}

            <Route
              path="nilai"
              element={<RekapNilai />}
            />

            {/* DETAIL NILAI */}

            <Route
              path="nilai/:subjectId"
              element={<DetailNilai />}
            />

            {/* PROFIL ORANG TUA */}
            <Route
              path="profil"
              element={<Navigate to="/ortu" replace />}
            />
            <Route path="akun" element={<ProfilOrtu />} />
          </Route>

          {/* ==================================
              ADMIN
          ================================== */}

          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route
              index
              element={<Navigate to="/admin/dashboard" replace />}
            />

            <Route
              path="dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="pengguna"
              element={<PenggunaPage />}
            />

            <Route
              path="akademik"
              element={<AkademikPage />}
            />

            <Route
              path="monitoring"
              element={<MonitoringPage />}
            />

            <Route
              path="pengumuman"
              element={<PengumumanPage />}
            />

            <Route
              path="laporan"
              element={<LaporanPage />}
            />

            <Route
              path="profil"
              element={<ProfilPage />}
            />

            <Route
              path="siswa"
              element={<Navigate to="/admin/pengguna" replace />}
            />

            <Route
              path="guru"
              element={<Navigate to="/admin/pengguna" replace />}
            />

            <Route
              path="*"
              element={<Navigate to="/admin/dashboard" replace />}
            />
          </Route>

          {/* ==================================
              REDIRECT ROUTE LAMA
          ================================== */}

          <Route
            path="/buat-kuis"
            element={<Navigate to="/b6/buat-kuis" replace />}
          />

          <Route
            path="/bank-soal"
            element={<Navigate to="/b6/bank-soal" replace />}
          />

          <Route
            path="/buat-soal"
            element={<Navigate to="/b6/buat-soal" replace />}
          />

          <Route
            path="/rekap-nilai"
            element={<Navigate to="/b6/rekap-nilai" replace />}
          />

          <Route
            path="/rekap-hasil"
            element={<Navigate to="/b6/rekap-nilai" replace />}
          />

          {/* ==================================
              ROOT DAN FALLBACK
          ================================== */}

          <Route
            path="/"
            element={<RootRedirect />}
          />

          <Route
            path="*"
            element={<RootRedirect />}
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
