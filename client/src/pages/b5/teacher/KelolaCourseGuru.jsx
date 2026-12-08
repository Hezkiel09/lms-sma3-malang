import React, { useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { useParams } from 'react-router-dom';
import {
  MessageSquare,
  FileText,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Pencil,
  MoreHorizontal,
  Plus,
  ArrowLeft,
  X,
  ClipboardList,
  ExternalLink,
  File,
  HelpCircle,
  Check,
  FolderPlus,
  Save,
  Download
} from 'lucide-react';

import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru';
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';
import TambahMateri from './TambahMateri';
import EditFileGuru from './EditFileGuru';
import EditAssignmentGuru from './EditAssignmentGuru';
import TambahAssignmentGuru from './TambahAssignmentGuru';
import DetailFileGuru from './DetailFileGuru';
import DetailTugasGuru from './DetailTugasGuru';
import ToastB5 from '../../../components/B5/ToastB5';
import ConfirmDeleteModal from '../../../components/B5/ConfirmDeleteModal';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const isLinkMaterial = (materi) =>
  Array.isArray(materi?.material_files) &&
  materi.material_files.some((f) => f.file_type === 'link');

const KelolaCourseGuru = ({ courseId: propCourseId, kelasData, onKembali, onKeProfil, onPilihNotif }) => {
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

  // State API
  const [loadingAPI, setLoadingAPI] = useState(true);
  const [errorAPI, setErrorAPI] = useState('');
  const [daftarMateriAPI, setDaftarMateriAPI] = useState([]);
  const [daftarTugasAPI, setDaftarTugasAPI] = useState([]);

  // State halaman
  const [subHalaman, setSubHalaman] = useState(null);
  const [showModalAktivitas, setShowModalAktivitas] = useState(false);
  const [pilihanAktivitas, setPilihanAktivitas] = useState('File');
  const [activePopover, setActivePopover] = useState(null);
  const [activeMaterialPopover, setActiveMaterialPopover] = useState(null);

  const [selectedMaterialId, setSelectedMaterialId] = useState(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState(null);

  // State Form Tambah Link
  const [linkJudul, setLinkJudul] = useState('');
  const [linkURL, setLinkURL] = useState('');
  const [linkDeskripsi, setLinkDeskripsi] = useState('');
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [linkError, setLinkError] = useState('');

  // State Daftar Bab dan Sub-bagian
  const [daftarBab, setDaftarBab] = useState([]);
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'success' });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  const confirmDeleteMaterialOrLink = async () => {
    if (!deleteTarget) return;
    try {
      setIsDeletingItem(true);
      const res = await fetch(
        `${API_BASE_URL}/api/v1/b5/materials/${deleteTarget.id}`,
        { method: 'DELETE' }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `Gagal menghapus ${deleteTarget.kind}.`);
      }
      setDaftarMateriAPI((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setToast({
        message: `${deleteTarget.kind === 'tautan' ? 'Tautan' : 'Materi'} berhasil dihapus`,
        type: 'success',
      });
      setDeleteTarget(null);
    } catch (err) {
      setToast({ message: `Gagal menghapus ${deleteTarget.kind}: ${err.message}`, type: 'error' });
    } finally {
      setIsDeletingItem(false);
    }
  };
  const [searchTerm, setSearchTerm] = useState('');

  // Mengambil data Section dan Materi dari backend
  useEffect(() => {
    if (!activeCourseId) {
      setLoadingAPI(false);
      setErrorAPI('ID Course tidak ditemukan. Silakan pilih kelas terlebih dahulu.');
      return;
    }

    localStorage.setItem('teacher_active_course_id', activeCourseId);

    const fetchData = async () => {
      try {
        setLoadingAPI(true);
        setErrorAPI('');

        const [responseSection, responseMateri, responseTugas] = await Promise.all([
          fetch(
            `${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/sections`
          ),
          fetch(
            `${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/materials`
          ),
          fetch(
            `${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/assignments`
          )
        ]);

        if (!responseSection.ok || !responseMateri.ok) {
          throw new Error('Gagal mengambil data dari backend.');
        }

        const hasilSection = await responseSection.json();
        const hasilMateri = await responseMateri.json();

        if (!Array.isArray(hasilSection.data)) {
          throw new Error('Format data Section dari backend tidak sesuai.');
        }

        if (!Array.isArray(hasilMateri.data)) {
          throw new Error('Format data Materi dari backend tidak sesuai.');
        }

        // Mengubah data Section agar sesuai dengan struktur tampilan (isOpen: true agar langsung terbuka)
        setDaftarBab(
          hasilSection.data.map((section) => ({
            id: section.id,
            judul: section.title,
            isOpen: true,
            subBagian: []
          }))
        );

        // Menyimpan data Materi dari backend
        setDaftarMateriAPI(hasilMateri.data);

        if (responseTugas && responseTugas.ok) {
          const hasilTugas = await responseTugas.json();
          if (Array.isArray(hasilTugas.data)) {
            setDaftarTugasAPI(hasilTugas.data);
          }
        }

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

  // Fungsi sinkronisasi daftar tugas terbaru dari backend
  const fetchTugas = async () => {
    if (!activeCourseId) return;
    try {
      const responseTugas = await fetch(
        `${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/assignments`
      );
      if (responseTugas && responseTugas.ok) {
        const hasilTugas = await responseTugas.json();
        if (Array.isArray(hasilTugas.data)) {
          setDaftarTugasAPI(hasilTugas.data);
        }
      }
    } catch (err) {
      console.error('Error mengambil daftar tugas:', err);
    }
  };

  // Sinkronisasi otomatis saat kembali ke halaman utama Course
  useEffect(() => {
    if (subHalaman === null) {
      fetchTugas();
    }
  }, [subHalaman, activeCourseId]);

  // State Form Tambah Bab Utama
  const [isAddingBab, setIsAddingBab] = useState(false);
  const [newBabTitle, setNewBabTitle] = useState('');

  // State Tambah Sub-bagian
  const [addingSubBabId, setAddingSubBabId] = useState(null);
  const [newSubBabTitle, setNewSubBabTitle] = useState('');

  // State Edit Judul Bab
  const [editingBabId, setEditingBabId] = useState(null);
  const [tempJudul, setTempJudul] = useState('');

  // State Edit Judul Sub-bagian
  const [editingSubId, setEditingSubId] = useState(null);
  const [tempSubJudul, setTempSubJudul] = useState('');

  // Memulai edit judul bab
  const handleStartEditJudul = (id, currentTitle, e) => {
    if (e) e.stopPropagation();

    setEditingBabId(id);
    setTempJudul(currentTitle);
  };

  // Menyimpan perubahan judul bab
  const handleSaveEditJudul = (id) => {
    if (tempJudul.trim() !== '') {
      setDaftarBab((prev) =>
        prev.map((bab) =>
          bab.id === id
            ? { ...bab, judul: tempJudul }
            : bab
        )
      );
    }

    setEditingBabId(null);
  };

  // Memulai edit sub-bagian
  const handleStartEditSub = (subId, currentTitle, e) => {
    if (e) e.stopPropagation();

    setEditingSubId(subId);
    setTempSubJudul(currentTitle);
  };

  // Menyimpan perubahan judul sub-bagian
  const handleSaveEditSub = (babId, subId) => {
    if (tempSubJudul.trim() !== '') {
      setDaftarBab((prev) =>
        prev.map((bab) => {
          if (bab.id === babId) {
            return {
              ...bab,
              subBagian: bab.subBagian.map((sub) =>
                sub.id === subId
                  ? { ...sub, judul: tempSubJudul }
                  : sub
              )
            };
          }

          return bab;
        })
      );
    }

    setEditingSubId(null);
  };

  // Membuka dan menutup bab
  const toggleBab = (id) => {
    setDaftarBab((prev) =>
      prev.map((bab) =>
        bab.id === id
          ? { ...bab, isOpen: !bab.isOpen }
          : bab
      )
    );
  };

  // Menambahkan bab baru ke backend
  const handleSimpanBabBaru = async () => {
    const trimmed = newBabTitle.trim();
    if (!trimmed) return true;

    if (!activeCourseId) {
      setToast({ message: 'ID Course tidak ditemukan.', type: 'error' });
      return false;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/b5/courses/${activeCourseId}/sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmed }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.message || 'Gagal menyimpan bagian baru.');
      }

      const created = json.data;
      setDaftarBab((prev) => [
        ...prev,
        {
          id: created.id,
          judul: created.title,
          isOpen: true,
          subBagian: [],
        },
      ]);
      setNewBabTitle('');
      setIsAddingBab(false);
      return true;
    } catch (err) {
      console.error('Gagal menambah section:', err);
      setToast({ message: err.message || 'Gagal menyimpan bagian baru ke database.', type: 'error' });
      return false;
    }
  };

  // Menambahkan sub-bagian secara lokal
  const handleSimpanSubBab = (babId) => {
    if (newSubBabTitle.trim() !== '') {
      setDaftarBab((prev) =>
        prev.map((bab) => {
          if (bab.id === babId) {
            return {
              ...bab,
              subBagian: [
                ...bab.subBagian,
                {
                  id: Date.now(),
                  judul: newSubBabTitle
                }
              ]
            };
          }

          return bab;
        })
      );

      setNewSubBabTitle('');
      setAddingSubBabId(null);
    }
  };

  // PENGONDISIAN SUB-HALAMAN

  // UC-02: Tambah Materi
  if (subHalaman === 'tambahMateri') {
    return (
      <TambahMateri
        onKembali={() => setSubHalaman(null)}
        sectionId={selectedSectionId}
        sectionTitle={
          daftarBab.find((bab) => bab.id === selectedSectionId)?.judul
        }
        onSaveSuccess={(newMaterialId, newMaterial) => {
          if (newMaterial) {
            setDaftarMateriAPI((previousMaterials) => [
              newMaterial,
              ...previousMaterials.filter(
                (materi) => materi.id !== newMaterial.id
              ),
            ]);
          }

          setSelectedMaterialId(newMaterialId);
          setSubHalaman('detailFile');
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // UC-03: Detail Materi
  if (subHalaman === 'detailFile') {
    return (
      <DetailFileGuru
        materialId={selectedMaterialId}
        courseId={activeCourseId}
        onKembali={() => setSubHalaman(null)}
        onDelete={() => {
          setDaftarMateriAPI((previousMaterials) =>
            previousMaterials.filter(
              (materi) => materi.id !== selectedMaterialId
            )
          );

          setSelectedMaterialId(null);
          setSubHalaman(null);
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // PENGONDISIAN ASSIGNMENT
  if (subHalaman === 'tambahAssignment') {
    return (
      <TambahAssignmentGuru
        onKembali={() => {
          fetchTugas();
          setSubHalaman(null);
        }}
        sectionId={selectedSectionId}
        courseId={activeCourseId}
        onSaveSuccess={(newId, newAssignment) => {
          if (newAssignment) {
            setDaftarTugasAPI((prev) => [
              newAssignment,
              ...prev.filter((t) => t.id !== newAssignment.id),
            ]);
          }
          fetchTugas();
          setToast({ message: 'Tugas berhasil diunggah', type: 'success' });
          setSelectedAssignmentId(newId);
          setSubHalaman('detailAssignment');
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // Assignment: Edit Tugas
  if (subHalaman === 'editAssignment') {
    return (
      <EditAssignmentGuru
        assignmentId={selectedAssignmentId}
        onKembali={() => {
          fetchTugas();
          setSubHalaman(null);
        }}
        onSaveSuccess={(id, updatedData) => {
          if (updatedData) {
            setDaftarTugasAPI((prev) =>
              prev.map((t) => (t.id === id ? { ...t, ...updatedData } : t))
            );
          }
          fetchTugas();
          setSelectedAssignmentId(id);
          setSubHalaman('detailAssignment');
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // Assignment: Detail Tugas
  if (subHalaman === 'detailAssignment') {
    return (
      <DetailTugasGuru
        assignmentId={selectedAssignmentId}
        courseId={activeCourseId}
        onKembali={() => {
          fetchTugas();
          setSubHalaman(null);
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // File: Edit Materi
  if (subHalaman === 'editFile') {
    return (
      <EditFileGuru
        materialId={selectedMaterialId}
        onKembali={() => setSubHalaman(null)}
        onSaveSuccess={(id, updatedData) => {
          if (updatedData) {
            setDaftarMateriAPI((prev) =>
              prev.map((m) => (m.id === id ? { ...m, ...updatedData } : m))
            );
          }
          setSelectedMaterialId(id);
          setSubHalaman('detailFile');
        }}
        onKeProfil={onKeProfil}
        onPilihNotif={onPilihNotif}
      />
    );
  }

  // TAMPILAN HALAMAN TAMBAH LINK MATERI
  if (subHalaman === 'tambahLink') {
    return (
      <div
        className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full relative"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <SidebarGuru
          menuAktif="beranda"
          onPilihMenu={(menu) => {
            if (menu === 'beranda') setSubHalaman(null);
          }}
        />

        <main onClick={() => { setActiveMaterialPopover(null); }} className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">

          <TopbarGuru
            searchTerm={searchTerm}
            onSearchChange={(val) => setSearchTerm(val)}
            placeholder="Cari informasi..."
            onKeProfil={onKeProfil}
            onPilihNotif={onPilihNotif}
          />

          {(() => {
            const courseLabel = courseMeta?.nama || courseMeta?.title || 'Mata Pelajaran';
            const tingkat = getTeacherGradeLevel(courseLabel || courseMeta?.class_name, courseMeta?.tingkat);
            const kelasListUrl = `/kelas/${tingkat}`;
            const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
            const materiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=materi` : kelasListUrl;

            return (
              <BreadcrumbB5
                backTo={materiTabUrl}
                onBack={() => setSubHalaman(null)}
                items={[
                  { label: 'Beranda', to: '/dashboard' },
                  { label: `Kelas ${tingkat}`, to: kelasListUrl },
                  { label: courseLabel, to: courseUrl },
                  { label: 'Materi', to: materiTabUrl },
                  { label: 'Kelola Materi', onClick: () => setSubHalaman(null) },
                  { label: 'Tambah Tautan' },
                ]}
              />
            );
          })()}

          <div className="mb-6">
            <h2 className="text-[28px] font-bold text-[#17242E]">
              Tambah Link Materi (URL)
            </h2>
            <p className="text-[16px] font-bold text-[#71808D] mt-1">
              Tambahkan tautan atau sumber materi eksternal untuk siswa.
            </p>
          </div>

          <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full max-w-4xl">
            {linkError && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-[15px] text-red-600 font-bold">
                {linkError}
              </div>
            )}

            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-2">
                Judul Link Materi / Sumber
              </label>

              <input
                type="text"
                placeholder="Masukkan judul link materi..."
                value={linkJudul}
                onChange={(e) => setLinkJudul(e.target.value)}
                className="w-full px-4 py-3 rounded-2xl border border-[#000080]/15 bg-[#E6E6FA]/40 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
              />
            </div>

            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-2">
                External URL
              </label>

              <div className="relative">
                <ExternalLink
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#000080]"
                  size={18}
                />

                <input
                  type="text"
                  placeholder="https://example.com"
                  value={linkURL}
                  onChange={(e) => setLinkURL(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-2xl border border-[#000080]/15 bg-[#E6E6FA]/40 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[15px] font-bold text-[#000080] mb-2">
                Deskripsi / Keterangan Materi
              </label>

              <textarea
                rows={4}
                placeholder="Masukkan deskripsi tautan materi..."
                value={linkDeskripsi}
                onChange={(e) => setLinkDeskripsi(e.target.value)}
                className="w-full p-4 rounded-2xl border border-[#000080]/15 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] bg-[#E6E6FA]/25 placeholder-[#71808D]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  setLinkError('');
                  setSubHalaman(null);
                }}
                className="px-6 py-2.5 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold hover:bg-gray-200 hover:text-[#17242E] cursor-pointer transition"
              >
                Batal
              </button>

              <button
                type="button"
                disabled={isSavingLink}
                onClick={async () => {
                  const cleanJudul = linkJudul.trim();
                  const cleanURL = linkURL.trim();
                  setLinkError('');

                  if (!selectedSectionId) {
                    setLinkError('Section tujuan tidak ditemukan.');
                    return;
                  }
                  if (!cleanJudul || !cleanURL) {
                    setLinkError('Judul link dan URL wajib diisi.');
                    return;
                  }
                  if (!/^https?:\/\//i.test(cleanURL)) {
                    setLinkError('URL harus diawali dengan http:// atau https://.');
                    return;
                  }

                  try {
                    setIsSavingLink(true);
                    const res = await fetch(`${API_BASE_URL}/api/v1/b5/materials`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        section_id: selectedSectionId,
                        title: cleanJudul,
                        description: linkDeskripsi.trim(),
                        url: cleanURL,
                        status: 'published',
                      }),
                    });

                    const result = await res.json().catch(() => null);
                    if (!res.ok || !result?.success) {
                      throw new Error(result?.message || `Gagal menyimpan tautan (HTTP ${res.status}).`);
                    }

                    setDaftarMateriAPI((prev) => [result.data, ...prev]);
                    setLinkJudul('');
                    setLinkURL('');
                    setLinkDeskripsi('');
                    setSubHalaman(null);
                  } catch (err) {
                    setLinkError(err.message || 'Terjadi kesalahan saat menyimpan tautan.');
                  } finally {
                    setIsSavingLink(false);
                  }
                }}
                className="px-7 py-2.5 bg-[#000080] text-white rounded-xl text-[15px] font-bold hover:bg-[#000060] cursor-pointer transition shadow-xs flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Save size={16} />
                {isSavingLink ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // Daftar aktivitas atau sumber khusus materi
  const daftarAktivitas = [
    { id: 'File', title: 'File Materi', icon: File },
    { id: 'Link (URL)', title: 'Tautan Materi (URL)', icon: ExternalLink },
  ];

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full relative"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'tautan' ? 'Hapus Tautan?' : 'Hapus Materi?'}
        itemName={deleteTarget?.title}
        isLoading={isDeletingItem}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteMaterialOrLink}
      />
      {/* SIDEBAR TERPISAH */}
      <SidebarGuru
        menuAktif="beranda"
        onPilihMenu={(menu) => {
          if (menu === 'beranda' && onKembali) onKembali();
        }}
      />

      {/* MAIN CONTENT */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">

        {/* TOPBAR GURU */}
        <TopbarGuru
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari informasi..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB */}
        {(() => {
          const courseLabel = courseMeta?.nama || courseMeta?.title || 'Mata Pelajaran';
          const tingkat = getTeacherGradeLevel(courseLabel || courseMeta?.class_name, courseMeta?.tingkat);
          const kelasListUrl = `/kelas/${tingkat}`;
          const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
          const materiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=materi` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={materiTabUrl}
              onBack={onKembali}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Materi', to: materiTabUrl },
                { label: 'Kelola Materi' },
              ]}
            />
          );
        })()}

        {/* HEADER COURSE */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6 w-full">
          <div>
            <h2 className="text-[28px] font-bold text-[#17242E]">
              {courseMeta?.nama || 'Kelola Materi'}
            </h2>

            <p className="text-[16px] font-bold text-[#71808D] mt-1">
              {courseMeta?.desc || 'Kelola dan atur materi pelajaran untuk siswa.'}
            </p>
          </div>

          <button
            onClick={async () => {
              if (isAddingBab && newBabTitle.trim() !== '') {
                const ok = await handleSimpanBabBaru();
                if (!ok) return;
              }
              if (onKembali) onKembali();
            }}
            className="px-6 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition shadow-xs cursor-pointer tracking-wider uppercase shrink-0"
          >
            SIMPAN PERUBAHAN
          </button>
        </div>

        {/* TAB NAVIGASI */}
        <div className="flex gap-8 border-b border-gray-200 mb-6 text-[16px] font-bold">
          <span className="pb-3 text-[#000080] border-b-2 border-[#000080] cursor-pointer">
            Materi
          </span>

          <span className="pb-3 text-[#71808D] hover:text-[#17242E] cursor-pointer transition">
            Tugas
          </span>

          <span className="pb-3 text-[#71808D] hover:text-[#17242E] cursor-pointer transition">
            Nilai
          </span>
        </div>

        {/* LIST BAB DINAMIS (KHUSUS MATERI) */}
        <div className="space-y-6 w-full">
          {loadingAPI ? (
            <p className="text-[15px] font-bold text-[#71808D]">
              Memuat data bagian dan materi...
            </p>
          ) : errorAPI ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200">
              <p className="text-[15px] text-red-600 font-bold">
                {errorAPI}
              </p>
            </div>
          ) : daftarBab.length === 0 ? (
            <div className="p-8 rounded-3xl border border-dashed border-[#000080]/25 bg-[#E6E6FA]/30 text-center space-y-3">
              <p className="text-[15px] font-bold text-[#71808D]">
                Belum ada bagian materi untuk mata pelajaran ini.
              </p>
              <button
                type="button"
                onClick={() => setIsAddingBab(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#000080] hover:bg-[#000060] text-white text-[15px] font-bold transition cursor-pointer shadow-xs"
              >
                <Plus size={16} /> Tambah Bagian / Section
              </button>
            </div>
          ) : (
            daftarBab.map((bab) => {
              const materiPerSection = daftarMateriAPI.filter(
                (materi) => materi.section_id === bab.id && !isLinkMaterial(materi)
              );
              const linkPerSection = daftarMateriAPI.filter(
                (materi) => materi.section_id === bab.id && isLinkMaterial(materi)
              );

              return (
                <div
                  key={bab.id}
                  className="bg-white rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] overflow-visible relative"
                >
                  {/* HEADER BAB UTAMA */}
                  <div className="p-5 flex justify-between items-center bg-white border-b border-gray-100 rounded-t-3xl">
                    <div
                      className="flex items-center gap-3 cursor-pointer flex-1"
                      onClick={() => toggleBab(bab.id)}
                    >
                      {bab.isOpen ? (
                        <ChevronUp size={18} className="text-[#000080]" />
                      ) : (
                        <ChevronDown size={18} className="text-[#71808D]" />
                      )}

                      {editingBabId === bab.id ? (
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            value={tempJudul}
                            onChange={(e) => setTempJudul(e.target.value)}
                            className="px-3 py-1.5 border border-[#000080]/20 rounded-lg text-[16px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080]"
                            autoFocus
                          />

                          <button
                            onClick={() => handleSaveEditJudul(bab.id)}
                            className="p-1.5 bg-[#000080] text-white rounded-md cursor-pointer"
                          >
                            <Check size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-[18px] text-[#17242E]">
                            {bab.judul}
                          </h3>

                          <Pencil
                            size={15}
                            className="text-[#71808D] hover:text-[#000080] cursor-pointer"
                            onClick={(e) =>
                              handleStartEditJudul(bab.id, bab.judul, e)
                            }
                            title="Edit Nama Bab"
                          />
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <button
                        onClick={() =>
                          setActivePopover(
                            activePopover === `bab-${bab.id}`
                              ? null
                              : `bab-${bab.id}`
                          )
                        }
                        className="p-1.5 text-[#71808D] hover:text-[#000080] rounded-lg cursor-pointer"
                      >
                        <MoreHorizontal size={18} />
                      </button>

                      {activePopover === `bab-${bab.id}` && (
                        <div className="absolute right-0 top-8 bg-white border border-[#000080]/15 rounded-xl shadow-xl p-1.5 w-44 z-50 space-y-1 text-[15px] font-bold">
                          <button
                            onClick={() => {
                              const targetMateri = daftarMateriAPI.find((m) => m.section_id === bab.id);
                              if (targetMateri) {
                                setSelectedMaterialId(targetMateri.id);
                                setSubHalaman('editFile');
                              } else {
                                setToast({ message: 'Belum ada materi di dalam bab ini untuk diedit.', type: 'error' });
                              }
                              setActivePopover(null);
                            }}
                            className="w-full text-left px-3 py-2 text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer"
                          >
                            Edit Bab / Materi
                          </button>

                          <button
                            onClick={() => {
                              setDaftarBab((prev) =>
                                prev.filter((b) => b.id !== bab.id)
                              );
                              setActivePopover(null);
                            }}
                            className="w-full text-left px-3 py-2 text-[#E53935] hover:bg-[#FFF0F0] rounded-lg cursor-pointer"
                          >
                            Hapus Bab
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ISI KONTEN BAB (KHUSUS MATERI) */}
                  {bab.isOpen && (
                    <div className="p-6 space-y-4">
                      {materiPerSection.length === 0 && linkPerSection.length === 0 ? (
                        <div className="p-4 rounded-2xl border border-dashed border-[#000080]/20 bg-[#E6E6FA]/25">
                          <p className="text-[15px] font-bold text-[#71808D]">
                            Belum ada materi pada bagian ini.
                          </p>
                        </div>
                      ) : null}

                      {/* MATERI PER SECTION */}
                      {materiPerSection.length > 0 && (
                        <div className="space-y-4">
                          {materiPerSection.map((materi) => (
                            <div
                              key={materi.id}
                              onClick={() => {
                                setSelectedMaterialId(materi.id);
                                setSubHalaman('detailFile');
                              }}
                              className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs space-y-3 cursor-pointer hover:border-[#000080] transition relative"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3 pr-8">
                                <div className="flex items-start gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-xl bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                    <FileText size={18} />
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="font-bold text-[16px] text-[#17242E] transition">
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
                                    <p className="text-[12px] font-bold text-[#71808D] uppercase mt-1">
                                      DOKUMEN • 2.4 MB &nbsp;•&nbsp; Status:{' '}
                                      <span className={materi.status && materi.status.toLowerCase() === 'published' ? 'text-green-600 font-bold' : 'text-amber-600 font-bold'}>
                                        {materi.status && materi.status.toLowerCase() === 'published' ? 'Dipublikasikan' : 'Draf'}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setToast({ message: `Mengunduh file: ${materi.title || 'Dokumen Materi'}`, type: 'success' });
                                  }}
                                  className="px-4 py-2 rounded-xl text-[15px] font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 bg-[#000080] text-white hover:bg-[#000060]"
                                >
                                  <Download size={16} /> Unduh
                                </button>
                              </div>

                              {/* Menu Tiga Titik Materi (Edit & Hapus) */}
                              <div className="absolute right-3 top-3" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveMaterialPopover(
                                      activeMaterialPopover === materi.id ? null : materi.id
                                    );
                                  }}
                                  className="p-1.5 text-[#71808D] hover:text-[#000080] rounded-lg cursor-pointer bg-white shadow-2xs border border-[#000080]/15"
                                >
                                  <MoreHorizontal size={16} />
                                </button>

                                {activeMaterialPopover === materi.id && (
                                  <div className="absolute right-0 top-8 bg-white border border-[#000080]/15 rounded-xl shadow-xl p-1.5 w-32 z-50 space-y-1 text-[15px] font-bold">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedMaterialId(materi.id);
                                        setSubHalaman('editFile');
                                        setActiveMaterialPopover(null);
                                      }}
                                      className="w-full text-left px-3 py-1.5 text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDeleteTarget({ id: materi.id, title: materi.title, kind: 'materi' });
                                          setActiveMaterialPopover(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 text-[#E53935] hover:bg-[#FFF0F0] rounded-lg cursor-pointer"
                                      >
                                        Hapus
                                      </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* TAUTAN (URL) MATERI TERSIMPAN PER SECTION */}
                      {linkPerSection.length > 0 && (
                        <div className="space-y-3">
                          {linkPerSection.map((link) => {
                            const linkFile =
                              link.material_files?.find((f) => f.file_type === 'link') ||
                              link.material_files?.[0];
                            const linkUrl = linkFile?.file_url || '';

                            return (
                              <div
                                key={link.id}
                                onClick={() => {
                                  setSelectedMaterialId(link.id);
                                  setSubHalaman('detailFile');
                                }}
                                className="bg-white border border-[#000080]/15 p-4 rounded-2xl shadow-2xs flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:border-[#000080] transition relative"
                              >
                                <div className="flex items-start gap-3 min-w-0 pr-8">
                                  <div className="w-10 h-10 rounded-xl bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0 mt-0.5">
                                    <ExternalLink size={18} />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="text-[13px] font-bold uppercase tracking-wider bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded border border-[#000080]/15 inline-block">
                                      TAUTAN (URL)
                                    </span>
                                    <h4 className="font-bold text-[14px] text-[#17242E] mt-1">
                                      {link.title}
                                    </h4>
                                    {link.description && (
                                      <div
                                        className="b5-rich-html text-[14px] font-bold text-[#71808D] mt-0.5 leading-relaxed space-y-1 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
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

                                <div className="flex items-center gap-2 pr-8 shrink-0">
                                  {linkUrl && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        window.open(linkUrl, '_blank', 'noopener,noreferrer');
                                      }}
                                      className="px-4 py-2 rounded-xl text-[15px] font-bold flex items-center gap-1.5 transition cursor-pointer bg-[#000080] text-white hover:bg-[#000060]"
                                    >
                                      <ExternalLink size={16} /> Buka
                                    </button>
                                  )}
                                </div>

                                {/* Menu Tiga Titik Tautan Materi (Edit & Hapus) */}
                                <div className="absolute right-3 top-3" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMaterialPopover(
                                        activeMaterialPopover === link.id ? null : link.id
                                      );
                                    }}
                                    className="p-1.5 text-[#71808D] hover:text-[#000080] rounded-lg cursor-pointer bg-white shadow-2xs border border-[#000080]/15"
                                  >
                                    <MoreHorizontal size={16} />
                                  </button>

                                  {activeMaterialPopover === link.id && (
                                    <div className="absolute right-0 top-8 bg-white border border-[#000080]/15 rounded-xl shadow-xl p-1.5 w-32 z-50 space-y-1 text-[15px] font-bold">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedMaterialId(link.id);
                                          setSubHalaman('editFile');
                                          setActiveMaterialPopover(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer"
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDeleteTarget({ id: link.id, title: link.title, kind: 'tautan' });
                                          setActiveMaterialPopover(null);
                                        }}
                                        className="w-full text-left px-3 py-1.5 text-[#E53935] hover:bg-[#FFF0F0] rounded-lg cursor-pointer"
                                      >
                                        Hapus
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* SUB-BAGIAN */}
                      {bab.subBagian.map((sub) => (
                        <div
                          key={sub.id}
                          className="border border-[#000080]/15 rounded-2xl p-4 space-y-3 bg-white"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <ChevronRight size={16} className="text-[#71808D]" />

                              {editingSubId === sub.id ? (
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={tempSubJudul}
                                    onChange={(e) =>
                                      setTempSubJudul(e.target.value)
                                    }
                                    className="px-2.5 py-1 border border-[#000080]/20 rounded text-[15px] font-bold text-[#17242E] focus:outline-none"
                                    autoFocus
                                  />

                                  <button
                                    onClick={() =>
                                      handleSaveEditSub(bab.id, sub.id)
                                    }
                                    className="p-1 bg-[#000080] text-white rounded"
                                  >
                                    <Check size={14} />
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-[15px] text-[#17242E]">
                                    {sub.judul}
                                  </span>

                                  <Pencil
                                    size={14}
                                    className="text-[#71808D] hover:text-[#000080] cursor-pointer"
                                    onClick={(e) =>
                                      handleStartEditSub(
                                        sub.id,
                                        sub.judul,
                                        e
                                      )
                                    }
                                    title="Edit Nama Sub-bagian"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="relative">
                              <button
                                onClick={() =>
                                  setActivePopover(
                                    activePopover === `sub-${sub.id}`
                                      ? null
                                      : `sub-${sub.id}`
                                  )
                                }
                                className="p-1 text-[#71808D] hover:text-[#000080] rounded cursor-pointer"
                              >
                                <MoreHorizontal size={18} />
                              </button>

                              {activePopover === `sub-${sub.id}` && (
                                <div className="absolute right-0 top-7 bg-white border border-[#000080]/15 rounded-xl shadow-xl p-1.5 w-32 z-50 space-y-1 text-[15px] font-bold">
                                  <button
                                    onClick={() => {
                                      handleStartEditSub(
                                        sub.id,
                                        sub.judul
                                      );
                                      setActivePopover(null);
                                    }}
                                    className="w-full text-left px-3 py-1.5 text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-lg cursor-pointer"
                                  >
                                    Edit
                                  </button>

                                  <button
                                    onClick={() => {
                                      setDaftarBab((prev) =>
                                        prev.map((b) =>
                                          b.id === bab.id
                                            ? {
                                              ...b,
                                              subBagian: b.subBagian.filter(
                                                (s) => s.id !== sub.id
                                              )
                                            }
                                            : b
                                        )
                                      );

                                      setActivePopover(null);
                                    }}
                                    className="w-full text-left px-3 py-1.5 text-[#E53935] hover:bg-[#FFF0F0] rounded-lg cursor-pointer"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="border border-dashed border-[#000080]/25 rounded-xl p-2.5 text-center bg-[#E6E6FA]/25 hover:bg-[#E6E6FA]/50 transition">
                            <button
                              onClick={() => {
                                setSelectedSectionId(bab.id);
                                setShowModalAktivitas(true);
                              }}
                              className="text-[15px] font-bold text-[#000080] flex items-center justify-center gap-2 w-full cursor-pointer"
                            >
                              <Plus size={16} />
                              Tambah Materi atau Sumber
                            </button>
                          </div>
                        </div>
                      ))}

                      {/* FORM TAMBAH SUB-BAGIAN */}
                      {addingSubBabId === bab.id ? (
                        <div className="p-4 border border-[#000080]/20 rounded-2xl bg-[#E6E6FA]/30 space-y-2">
                          <label className="block text-[15px] font-bold text-[#000080]">
                            Judul Sub-bagian Baru
                          </label>

                          <input
                            type="text"
                            placeholder="Contoh: Rangkuman Materi"
                            value={newSubBabTitle}
                            onChange={(e) =>
                              setNewSubBabTitle(e.target.value)
                            }
                            className="w-full px-3 py-2 bg-white rounded-xl border border-[#000080]/20 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080]"
                            autoFocus
                          />

                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              onClick={() => setAddingSubBabId(null)}
                              className="px-3.5 py-1.5 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold cursor-pointer hover:bg-gray-200"
                            >
                              Batal
                            </button>

                            <button
                              onClick={() => handleSimpanSubBab(bab.id)}
                              className="px-3.5 py-1.5 bg-[#000080] text-white rounded-xl text-[15px] font-bold cursor-pointer hover:bg-[#000060]"
                            >
                              Simpan Sub-bagian
                            </button>
                          </div>
                        </div>
                      ) : (
                        /* TOMBOL TAMBAH MATERI / SUMBER */
                        <div className="relative pt-1">
                          <button
                            onClick={() => {
                              setSelectedSectionId(bab.id);
                              setActivePopover(
                                activePopover === `tambah-opt-${bab.id}`
                                  ? null
                                  : `tambah-opt-${bab.id}`
                              );
                            }}
                            className="text-[15px] font-bold text-[#000080] flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#E6E6FA] transition cursor-pointer"
                          >
                            <Plus size={16} />
                            Tambah Materi atau Sumber
                          </button>

                          {activePopover === `tambah-opt-${bab.id}` && (
                            <div className="absolute left-0 top-11 bg-white border border-[#000080]/15 rounded-2xl shadow-2xl p-2 w-60 z-50 space-y-1">
                              <button
                                onClick={() => {
                                  setSelectedSectionId(bab.id);
                                  setShowModalAktivitas(true);
                                  setActivePopover(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-[15px] font-bold text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-xl flex items-center gap-2 cursor-pointer"
                              >
                                <Plus size={16} className="text-[#000080]" />
                                Materi atau Sumber
                              </button>

                              <button
                                onClick={() => {
                                  setAddingSubBabId(bab.id);
                                  setActivePopover(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-[15px] font-bold text-[#17242E] hover:bg-[#E6E6FA] hover:text-[#000080] rounded-xl flex items-center gap-2 cursor-pointer"
                              >
                                <FolderPlus size={16} className="text-[#000080]" />
                                Tambah Sub-bagian
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* KOTAK TAMBAH BAGIAN BARU */}
          {!loadingAPI && !errorAPI && (daftarBab.length > 0 || isAddingBab) && (
            <div className="pt-2">
              {isAddingBab ? (
                <div className="bg-white p-5 rounded-3xl border border-[#000080]/25 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
                  <label className="block text-[15px] font-bold text-[#000080]">
                    Judul Bagian / Bab Baru
                  </label>

                  <input
                    type="text"
                    placeholder="Contoh: Statistika & Peluang"
                    value={newBabTitle}
                    onChange={(e) => setNewBabTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#000080]/20 text-[15px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080]"
                    autoFocus
                  />

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      onClick={() => setIsAddingBab(false)}
                      className="px-4 py-2 bg-gray-100 text-[#71808D] rounded-xl text-[15px] font-bold hover:bg-gray-200 cursor-pointer"
                    >
                      Batal
                    </button>

                    <button
                      onClick={handleSimpanBabBaru}
                      className="px-4 py-2 bg-[#000080] text-white rounded-xl text-[15px] font-bold hover:bg-[#000060] cursor-pointer"
                    >
                      Simpan Bab
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setIsAddingBab(true)}
                  className="w-full py-3.5 border border-[#000080]/20 rounded-2xl text-[15px] font-bold text-[#000080] bg-[#E6E6FA]/30 hover:bg-[#E6E6FA]/60 flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs"
                >
                  <Plus size={16} />
                  Tambah Bagian Baru
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      {/* MODAL POPUP: PEMILIHAN MATERI ATAU SUMBER */}
      {showModalAktivitas && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-[#000080]/15 relative">
            <div className="relative flex items-center justify-center mb-10">
              <h3 className="text-[18px] font-bold text-[#17242E] text-center">
                Tambah Materi atau Sumber
              </h3>

              <button
                onClick={() => setShowModalAktivitas(false)}
                className="w-9 h-9 rounded-full bg-gray-100 text-[#71808D] hover:bg-[#E6E6FA] hover:text-[#000080] flex items-center justify-center transition cursor-pointer absolute right-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-5 mb-8">
              {daftarAktivitas.map((item) => {
                const IconComponent = item.icon;
                const isSelected = pilihanAktivitas === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => setPilihanAktivitas(item.id)}
                    className={`w-full sm:w-56 p-5 rounded-2xl border flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-200 ${isSelected
                      ? 'border-[#000080] bg-[#E6E6FA]/50 shadow-xs ring-1 ring-[#000080]'
                      : 'border-[#000080]/15 hover:border-[#000080]/40 hover:bg-[#E6E6FA]/25'
                      }`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#E6E6FA] text-[#000080] flex items-center justify-center mb-3">
                      <IconComponent size={22} />
                    </div>

                    <span className="text-[15px] font-bold text-[#17242E]">
                      {item.title}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-4 pt-4 border-t border-gray-100">
              <button
                onClick={() => {
                  setShowModalAktivitas(false);

                  if (pilihanAktivitas === 'Link (URL)') {
                    setSubHalaman('tambahLink');
                  } else if (pilihanAktivitas === 'File') {
                    setSubHalaman('tambahMateri');
                  } else {
                    setToast({ message: `Aktivitas ${pilihanAktivitas} belum tersedia.`, type: 'error' });
                  }
                }}
                className="px-7 py-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl text-[15px] font-bold transition shadow-xs cursor-pointer shrink-0"
              >
                Tambah
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KelolaCourseGuru;