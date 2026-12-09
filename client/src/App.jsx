import { Routes, Route, Navigate, useNavigate, useParams, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import FeedbackProvider from './components/ui/FeedbackProvider';

import AdminLayout from './layouts/AdminLayout';
import AdminDashboard from './pages/admin/Dashboard';
import PenggunaPage from './pages/admin/Pengguna';
import AkademikPage from './pages/admin/Akademik';
import MonitoringPage from './pages/admin/Monitoring';
import LaporanPage from './pages/admin/Laporan';
import ProfilPage from './pages/admin/Profil';
import LoginPage from './pages/auth/Login';

import GuruLayout from './layouts/GuruLayout';
import B7ForumLayout from './layouts/B7ForumLayout';
import BankSoalPage from './pages/b6/guru/bank-soal/BankSoal';
import LihatKuisPage from './pages/b6/guru/kuis/LihatKuis';
import BuatKuisPage from './pages/b6/guru/kuis/BuatKuis';
import ImportSoalExcelPage from './pages/b6/guru/kuis/ImportSoalExcel';
import AmbilDariBankSoalPage from './pages/b6/guru/kuis/AmbilDariBankSoal';
import TambahSoalKuisPage from './pages/b6/guru/kuis/TambahSoalKuis';
import RekapHasilPage from './pages/b6/guru/rekap-nilai/RekapHasil';
import EditSoalPage from './pages/b6/guru/bank-soal/EditSoal';
import LihatSoalPage from './pages/b6/guru/bank-soal/LihatSoal';
import BuatSoal from './pages/b6/guru/bank-soal/BuatSoal';

import QuizSiswaDashboard from './pages/b6/siswa/SiswaDashboard';
import QuizSiswaLayout from './layouts/SiswaLayout';
import MengerjakanKuisPage from './pages/b6/siswa/MengerjakanKuis';
import HasilKuisPage from './pages/b6/siswa/HasilKuis';
import Forum from './pages/b7/Forum';
import ForumDetail from './pages/b7/ForumDetail';
import ChatPage from './pages/b7/Chat';


import DashboardGuru from './pages/b5/teacher/DashboardGuru';
import ProfilGuru from './pages/b5/teacher/ProfilGuru';
import DaftarKelas from './pages/b5/teacher/DaftarKelas';
import DetailCourseGuru from './pages/b5/teacher/DetailCourseGuru';
import KelolaCourseGuru from './pages/b5/teacher/KelolaCourseGuru';
import DetailFileGuru from './pages/b5/teacher/DetailFileGuru';
import DetailTugasGuru from './pages/b5/teacher/DetailTugasGuru';
import EditAssignmentGuru from './pages/b5/teacher/EditAssignmentGuru';
import TinjauNilaiGuru from './pages/b5/teacher/TinjauNilaiGuru';
import DetailNilaiGuru from './pages/b5/teacher/DetailNilaiGuru';

import DashboardSiswa from './pages/b5/student/DashboardSiswa';
import DaftarKelasSiswa from './pages/b5/student/DaftarKelas';
import DetailCourseSiswa from './pages/b5/student/DetailCourseSiswa';
import DetailMateriSiswa from './pages/b5/student/DetailMateriSiswa';
import DetailTugasSiswa from './pages/b5/student/DetailTugasSiswa';
import KirimTugasSiswa from './pages/b5/student/KirimTugasSiswa';
import StatusTugasSiswa from './pages/b5/student/StatusTugasSiswa';
import DetailNilaiSiswa from './pages/b5/student/DetailNilaiSiswa';
import ProfilSiswa from './pages/b5/student/ProfilSiswa';

// B8: Siswa
import SiswaLayout from './components/SiswaLayout';
import HariIni from './pages/b8/siswa/HariIni';
import Riwayat from './pages/b8/siswa/Riwayat';
import DetailMapel from './pages/b8/siswa/DetailMapel';

// B8: Guru presensi
import PresensiGuruLayout from './components/GuruLayout';
import PresensiGuru from './pages/b8/guru/PresensiGuru';
import BuatPresensi from './pages/b8/guru/BuatPresensi';
import SesiPresensi from './pages/b8/guru/SesiPresensi';
import PresensiManual from './pages/b8/guru/PresensiManual';
import RekapPresensi from './pages/b8/guru/RekapPresensi';

// B8: Orang tua
import OrtuLayout from './components/OrtuLayout';
import Beranda from './pages/b8/ortu/Beranda';
import PresensiAnak from './pages/b8/ortu/PresensiAnak';
import DetailPresensiAnak from './pages/b8/ortu/DetailPresensiAnak';
import PesanGuru from './pages/b8/ortu/PesanGuru';
import RekapNilai from './pages/b8/ortu/RekapNilai';
import DetailNilai from './pages/b8/ortu/DetailNilai';
import ProfilOrtu from './pages/b8/ortu/ProfilOrtu';
import { getReturnTarget, navigateToReturn, returnNavigationState } from './lib/returnNavigation';

const getActiveTeacherCourseId = () =>
  localStorage.getItem('teacher_active_course_id') || '';

function RootRedirect() {
  const { user, isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-3 border-b8-navy border-t-transparent" />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.role === 'admin') return <Navigate to="/admin/dashboard" replace />;
  if (user?.role === 'teacher') return <Navigate to="/dashboard" replace />;
  if (user?.role === 'student') return <Navigate to="/dashboard-siswa" replace />;
  if (user?.role === 'parent') return <Navigate to="/ortu" replace />;
  return <Navigate to="/login" replace />;
}

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/:audience" element={<LoginPage />} />
      <Route path="/lupa-kata-sandi" element={<LoginPage />} />
      <Route path="/lupa-kata-sandi/:audience" element={<LoginPage />} />

      <Route path="/b7" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student']}><B7ForumLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/b7/forum" replace />} />
        <Route path="forum" element={<Forum />} />
        <Route path="forum/:topicId" element={<ForumDetail />} />
      </Route>

<Route path="/b7/chat" element={<ProtectedRoute allowedRoles={['admin', 'teacher', 'student', 'parent']}><B7ForumLayout /></ProtectedRoute>}>
  <Route index element={<ChatPage />} />
</Route>

      {/* Rute B5: Guru & Siswa */}
      <Route
        path="/profil"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <ProfilGuru onKembali={() => navigate('/dashboard')} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <DashboardGuru />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard-siswa"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <DashboardSiswa />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profil-siswa"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <ProfilSiswa onKembali={() => navigate('/dashboard-siswa')} />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas-saya"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <DaftarKelasSiswa
              onKembali={() => navigate('/dashboard-siswa')}
              onKeProfil={() => navigate('/profil-siswa')}
              onPilihKelas={(kelas) => {
                if (kelas?.id) {
                  localStorage.setItem('student_active_course_id', kelas.id);
                  localStorage.setItem('student_active_course_data', JSON.stringify(kelas));
                  navigate(`/kelas/detail/${kelas.id}`, { state: returnNavigationState(location) });
                }
              }}
            />
          </ProtectedRoute>
        }
      />
      {['', '/10', '/11', '/12'].map((suffix) => {
        const tingkatVal = suffix ? suffix.slice(1) : '10';
        return (
          <Route
            key={`kelas-route-${tingkatVal}-${suffix || 'root'}`}
            path={`/kelas${suffix}`}
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <DaftarKelas
                  tingkat={tingkatVal}
                  onKembali={() => navigate('/dashboard')}
                  onKeProfil={() => navigate('/profil')}
                  onPilihKelas={(kelas) => {
                    if (kelas?.id) {
                      localStorage.setItem('teacher_active_tingkat', String(kelas.tingkat || tingkatVal));
                      localStorage.setItem('teacher_active_course_id', kelas.id);
                      localStorage.setItem('teacher_active_course_data', JSON.stringify(kelas));
                      navigate(`/kelas/detail/${kelas.id}`, { state: returnNavigationState(location) });
                    }
                  }}
                />
              </ProtectedRoute>
            }
          />
        );
      })}
      <Route
        path="/kelas/detail/:courseId"
        element={
          <ProtectedRoute allowedRoles={['teacher', 'student']}>
            <RoleBasedCourseDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail"
        element={
          <ProtectedRoute allowedRoles={['teacher', 'student']}>
            <RoleBasedCourseDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/file/:materialId"
        element={
          <ProtectedRoute allowedRoles={['teacher', 'student']}>
            <RoleBasedFileDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/:assignmentId"
        element={
          <ProtectedRoute allowedRoles={['teacher', 'student']}>
            <RoleBasedAssignmentDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/nilai/:nilaiId"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <DetailNilaiSiswaWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/:assignmentId/kirim"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <KirimTugasSiswaWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/:assignmentId/terkirim"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <StatusTugasSiswaWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/terkirim"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <StatusTugasSiswaWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/:assignmentId/tinjau"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <TinjauNilaiGuruWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/detail/tugas/:assignmentId/nilai"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <DetailNilaiGuruWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/tugas/edit/:assignmentId"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <EditAssignmentGuruWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/kelola/:courseId"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <KelolaCourseGuruWrapper />
          </ProtectedRoute>
        }
      />
      <Route
        path="/kelas/kelola"
        element={
          <ProtectedRoute allowedRoles={['teacher']}>
            <KelolaCourseGuruWrapper />
          </ProtectedRoute>
        }
      />

      {/* Rute B6, Siswa, Ortu, dan Admin */}
      <Route path="/b6" element={<ProtectedRoute allowedRoles={['teacher']}><GuruLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/b6/buat-kuis" replace />} />
        <Route path="beranda" element={<Navigate to="/dashboard" replace />} />
        <Route path="bank-soal" element={<BankSoalPage />} />
        <Route path="lihat-kuis" element={<LihatKuisPage />} />
        <Route path="bank-soal/edit-soal" element={<EditSoalPage />} />
        <Route path="bank-soal/lihat-soal" element={<LihatSoalPage />} />
        <Route path="buat-soal" element={<BuatSoal />} />
        <Route path="buat-kuis" element={<BuatKuisPage />} />
        <Route path="buat-kuis/import" element={<ImportSoalExcelPage />} />
        <Route path="buat-kuis/ambil-bank-soal" element={<AmbilDariBankSoalPage />} />
        <Route path="buat-kuis/tambah-soal" element={<TambahSoalKuisPage />} />
        <Route path="rekap-nilai" element={<RekapHasilPage />} />
        <Route path="asesmen/rekap-hasil" element={<RekapHasilPage />} />
        <Route path="presensi" element={<Navigate to="/guru/presensi" replace />} />
        
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>

      <Route path="/siswa" element={<Navigate to="/dashboard-siswa" replace />} />
      {/* B8: Siswa */}
      <Route path="/siswa/beranda" element={<Navigate to="/dashboard-siswa" replace />} />
      <Route path="/siswa/pesan" element={<Navigate to="/dashboard-siswa" replace />} />
      <Route element={<ProtectedRoute allowedRoles={['student']}><QuizSiswaLayout /></ProtectedRoute>}>
        <Route path="/siswa/kuis" element={<QuizSiswaDashboard />} />
        <Route path="/siswa/mengerjakan-kuis" element={<MengerjakanKuisPage />} />
        <Route path="/siswa/hasil-akhir" element={<HasilKuisPage />} />
      </Route>
      <Route
        element={<ProtectedRoute allowedRoles={['student']}><SiswaLayout /></ProtectedRoute>}
      >
        <Route path="/siswa/presensi" element={<HariIni />} />
        <Route path="/siswa/presensi/riwayat" element={<Riwayat />} />
        <Route path="/siswa/presensi/riwayat/:subjectId" element={<DetailMapel />} />
      </Route>

      {/* B8: Guru presensi */}
      <Route
        path="/guru"
        element={<ProtectedRoute allowedRoles={['teacher']}><PresensiGuruLayout /></ProtectedRoute>}
      >
        <Route index element={<Navigate to="/guru/presensi" replace />} />
        <Route path="presensi" element={<PresensiGuru />} />
        <Route path="presensi/buat" element={<BuatPresensi />} />
        <Route path="presensi/manual/:sessionId" element={<PresensiManual />} />
        <Route path="presensi/sesi/:sessionId" element={<SesiPresensi />} />
        <Route path="presensi/rekap" element={<RekapPresensi />} />
        <Route path="*" element={<Navigate to="/guru/presensi" replace />} />
      </Route>

      {/* B8: Orang tua */}
      <Route
        path="/ortu"
        element={<ProtectedRoute allowedRoles={['parent']}><OrtuLayout /></ProtectedRoute>}
      >
        <Route index element={<Beranda />} />
        <Route path="presensi" element={<PresensiAnak />} />
        <Route path="presensi/riwayat/:subjectId" element={<DetailPresensiAnak />} />
        <Route path="pesan" element={<PesanGuru />} />
        <Route path="nilai" element={<RekapNilai />} />
        <Route path="nilai/:subjectId" element={<DetailNilai />} />
        <Route path="profil" element={<Navigate to="/ortu" replace />} />
        <Route path="akun" element={<ProfilOrtu />} />
      </Route>

      <Route path="/admin" element={<ProtectedRoute allowedRoles={['admin']}><AdminLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="pengguna" element={<PenggunaPage />} />
        <Route path="akademik" element={<AkademikPage />} />
        <Route path="monitoring" element={<MonitoringPage />} />
        <Route path="forum" element={<Forum />} />
        <Route path="forum/:topicId" element={<ForumDetail />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="laporan" element={<LaporanPage />} />
        <Route path="profil" element={<ProfilPage />} />
        <Route path="siswa" element={<Navigate to="/admin/pengguna" replace />} />
        <Route path="guru" element={<Navigate to="/admin/pengguna" replace />} />
        <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
      </Route>

      <Route path="/buat-kuis" element={<Navigate to="/b6/buat-kuis" replace />} />
      <Route path="/bank-soal" element={<Navigate to="/b6/bank-soal" replace />} />
      <Route path="/buat-soal" element={<Navigate to="/b6/buat-soal" replace />} />
      <Route path="/rekap-nilai" element={<Navigate to="/b6/rekap-nilai" replace />} />
      <Route path="/rekap-hasil" element={<Navigate to="/b6/rekap-nilai" replace />} />
      <Route path="/beranda" element={<RootRedirect />} />
      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}

function RoleBasedCourseDetail() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  if (user?.role === 'student') {
    return (
      <DetailCourseSiswa
        onKembali={() => navigateToReturn(navigate, location.state, '/kelas-saya', [location.pathname])}
        onKeDashboard={() => navigate('/dashboard-siswa')}
        onKeDaftarKelas={() => navigate('/kelas-saya')}
        onKeProfil={() => navigate('/profil-siswa')}
        onPilihMateri={(idMateri) => navigate(`/kelas/detail/file/${idMateri}`, { state: returnNavigationState(location) })}
        onPilihTugas={(idTugas) => navigate(`/kelas/detail/tugas/${idTugas}`, { state: returnNavigationState(location) })}
        onPilihNilai={(idNilai) => navigate(`/kelas/detail/nilai/${idNilai}`, { state: returnNavigationState(location) })}
      />
    );
  }
  return <DetailCourseGuruWrapper />;
}

function RoleBasedFileDetail() {
  const { user } = useAuth();
  const { materialId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  if (user?.role === 'student') {
    const cId = localStorage.getItem('student_active_course_id');
    return (
      <DetailMateriSiswa
        materialId={materialId}
        onKembali={() => navigateToReturn(navigate, location.state, cId ? `/kelas/detail/${cId}?tab=materi` : '/kelas-saya', [location.pathname])}
        onKeDashboard={() => navigate('/dashboard-siswa')}
        onKeProfil={() => navigate('/profil-siswa')}
      />
    );
  }
  return (
    <DetailFileGuruWrapper
      onKembali={() => {
        const cId = getActiveTeacherCourseId();
        navigateToReturn(navigate, location.state, cId ? `/kelas/detail/${cId}?tab=materi` : '/kelas', [location.pathname]);
      }}
    />
  );
}

function RoleBasedAssignmentDetail() {
  const { user } = useAuth();
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  if (user?.role === 'student') {
    const cId = localStorage.getItem('student_active_course_id');
    return (
      <DetailTugasSiswa
        tugasId={assignmentId}
        onKembali={() => navigateToReturn(navigate, location.state, cId ? `/kelas/detail/${cId}?tab=tugas` : '/kelas-saya', [location.pathname])}
        onKeDashboard={() => navigate('/dashboard-siswa')}
        onKeProfil={() => navigate('/profil-siswa')}
        onKeKirimTugas={() => navigate(`/kelas/detail/tugas/${assignmentId}/kirim`, { state: { taskReturnTo: location.state?.returnTo } })}
        onKeStatusTugas={() => navigate(`/kelas/detail/tugas/${assignmentId}/terkirim`, { state: { taskReturnTo: location.state?.returnTo } })}
      />
    );
  }
  return (
    <DetailTugasGuruWrapper
      onKembali={() => {
        const cId = getActiveTeacherCourseId();
        navigateToReturn(navigate, location.state, cId ? `/kelas/detail/${cId}?tab=tugas` : '/kelas', [location.pathname]);
      }}
      onGrade={(studentData, aId) => {
        navigate(`/kelas/detail/tugas/${aId}/tinjau`, { state: { studentData, ...returnNavigationState(location) } });
      }}
      onViewSubmission={(studentData, aId) => {
        navigate(`/kelas/detail/tugas/${aId}/nilai`, { state: { studentData, ...returnNavigationState(location) } });
      }}
    />
  );
}

function KirimTugasSiswaWrapper() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const taskReturnTo = location.state?.taskReturnTo;
  return (
    <KirimTugasSiswa
      tugasId={assignmentId}
      onKembali={() => navigate(`/kelas/detail/tugas/${assignmentId}`, { state: { returnTo: taskReturnTo }, replace: true })}
      onKeDashboard={() => navigate('/dashboard-siswa')}
      onKirimSukses={() => navigate(`/kelas/detail/tugas/${assignmentId}/terkirim`, { state: { taskReturnTo }, replace: true })}
      onKeProfil={() => navigate('/profil-siswa')}
    />
  );
}

function StatusTugasSiswaWrapper() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const taskReturnTo = location.state?.taskReturnTo;
  const cId = localStorage.getItem('student_active_course_id');
  return (
    <StatusTugasSiswa
      tugasId={assignmentId}
      onKembali={() =>
        navigate(
          assignmentId
            ? `/kelas/detail/tugas/${assignmentId}`
            : cId
              ? `/kelas/detail/${cId}?tab=tugas`
              : '/kelas-saya',
          { state: { returnTo: taskReturnTo }, replace: true }
        )
      }
      onKeDashboard={() => navigate('/dashboard-siswa')}
      onKeKirimUlang={() =>
        navigate(assignmentId ? `/kelas/detail/tugas/${assignmentId}/kirim` : '/kelas-saya', { state: { taskReturnTo } })
      }
      onKeProfil={() => navigate('/profil-siswa')}
    />
  );
}

function DetailNilaiSiswaWrapper() {
  const { nilaiId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const courseId = localStorage.getItem('student_active_course_id');
  return (
    <DetailNilaiSiswa
      nilaiId={nilaiId}
      onKembali={() => navigateToReturn(navigate, location.state, courseId ? `/kelas/detail/${courseId}?tab=nilai` : '/kelas-saya', [location.pathname])}
      onKeDashboard={() => navigate('/dashboard-siswa')}
      onKeProfil={() => navigate('/profil-siswa')}
    />
  );
}

function DetailCourseGuruWrapper() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const activeId = courseId || getActiveTeacherCourseId();
  const activeTingkat = localStorage.getItem('teacher_active_tingkat') || '10';

  return (
    <DetailCourseGuru
      courseId={activeId}
      tingkatKelas={activeTingkat}
      onKembali={(tingkat) => navigateToReturn(navigate, location.state, `/kelas/${tingkat || activeTingkat}`, [location.pathname])}
      onKeModeEdit={() => navigate(activeId ? `/kelas/kelola/${activeId}` : '/kelas/kelola', { state: returnNavigationState(location) })}
      onKeEditTugas={(assignmentId) => {
        navigate(`/kelas/tugas/edit/${assignmentId}`, { state: returnNavigationState(location) });
      }}
      onPilihMateri={(materialId) => {
        navigate(`/kelas/detail/file/${materialId}`, { state: returnNavigationState(location) });
      }}
      onPilihTugas={(assignmentId) => {
        navigate(`/kelas/detail/tugas/${assignmentId}`, { state: returnNavigationState(location) });
      }}
    />
  );
}

function KelolaCourseGuruWrapper() {
  const { courseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const activeId = courseId || getActiveTeacherCourseId();

  return (
    <KelolaCourseGuru
      courseId={activeId}
      onKembali={() => navigateToReturn(navigate, location.state, activeId ? `/kelas/detail/${activeId}?tab=materi` : '/kelas', [location.pathname])}
    />
  );
}

function DetailFileGuruWrapper({ onKembali }) {
  const { materialId } = useParams();

  return (
    <DetailFileGuru
      materialId={materialId}
      courseId={getActiveTeacherCourseId()}
      onKembali={onKembali}
      onDelete={onKembali}
    />
  );
}

function DetailTugasGuruWrapper({
  onKembali,
  onGrade,
  onViewSubmission
}) {
  const { assignmentId } = useParams();

  return (
    <DetailTugasGuru
      assignmentId={assignmentId}
      courseId={getActiveTeacherCourseId()}
      onKembali={onKembali}
      onGrade={(studentData) => {
        onGrade(studentData, assignmentId);
      }}
      onViewSubmission={(studentData) => {
        onViewSubmission(studentData, assignmentId);
      }}
    />
  );
}

function EditAssignmentGuruWrapper() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <EditAssignmentGuru
      assignmentId={assignmentId}
      onKembali={() => {
        const courseId = getActiveTeacherCourseId();
        navigateToReturn(navigate, location.state, courseId ? `/kelas/detail/${courseId}?tab=tugas` : '/kelas', [location.pathname]);
      }}
      onSaveSuccess={() => {
        const cId = getActiveTeacherCourseId();
        const target = getReturnTarget(location.state, [location.pathname]);
        if (target?.pathname.startsWith('/kelas/detail/')) {
          navigate({ pathname: target.pathname, search: target.search || '', hash: target.hash || '' }, {
            state: { ...target.state, toastMessage: 'Tugas berhasil diperbarui' },
            replace: true,
          });
        } else {
          navigate(cId ? `/kelas/detail/${cId}?tab=tugas` : '/kelas', {
            state: { toastMessage: 'Tugas berhasil diperbarui' },
          });
        }
      }}
    />
  );
}

function TinjauNilaiGuruWrapper() {
  const { assignmentId } = useParams();
  const location = useLocation();
  const { state } = location;
  const navigate = useNavigate();

  return (
    <TinjauNilaiGuru
      studentData={state?.studentData}
      onKembali={() => navigateToReturn(navigate, state, `/kelas/detail/tugas/${assignmentId}`, [location.pathname])}
      onSimpanSukses={(studentData) => {
        sessionStorage.setItem('b5_teacher_toast', 'Nilai tugas berhasil disimpan');
        const detailPath = `/kelas/detail/tugas/${assignmentId}/nilai`;
        const returnTo = state?.returnTo?.pathname === detailPath
          ? state.returnTo.state?.returnTo : state?.returnTo;
        navigate(detailPath, { state: { studentData, returnTo }, replace: true });
      }}
    />
  );
}

function DetailNilaiGuruWrapper() {
  const { assignmentId } = useParams();
  const location = useLocation();
  const { state } = location;
  const navigate = useNavigate();

  return (
    <DetailNilaiGuru
      studentData={state?.studentData}
      onKembali={() => navigateToReturn(navigate, state, `/kelas/detail/tugas/${assignmentId}`, [location.pathname])}
      onEditNilai={() => {
        navigate(
          `/kelas/detail/tugas/${assignmentId}/tinjau`,
          { state: { studentData: state?.studentData, ...returnNavigationState(location) } }
        );
      }}
    />
  );
}

export default function App() {
  return (
    <FeedbackProvider><AuthProvider>
      <AppRoutes />
    </AuthProvider></FeedbackProvider>
  );
}
