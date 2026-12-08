import React, { useState, useEffect, useCallback } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import {
  FileText,
  Calendar,
  Pencil,
  Trash2
} from 'lucide-react';
import ConfirmDeleteModal from '../../../components/B5/ConfirmDeleteModal';
import ToastB5 from '../../../components/B5/ToastB5';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const TabTugasGuru = ({ searchTerm = '', courseId = '', courseMeta = null, onKeEditTugas, onPilihTugas, onNotify }) => {
  const [daftarTugas, setDaftarTugas] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  const [errorToast, setErrorToast] = useState('');

  const fetchTugas = useCallback(async () => {
    try {
      const id = courseId || localStorage.getItem('teacher_active_course_id');
      if (!id) {
        setDaftarTugas([]);
        return;
      }
      const res = await fetch(`${API_BASE_URL}/api/v1/b5/courses/${id}/assignments`);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.data) && json.data.length > 0) {
          const mapped = json.data.map((t) => {
            const now = new Date();
            const deadlineDate = t.deadline ? new Date(t.deadline) : null;
            const startDate = t.start_date ? new Date(t.start_date) : null;

            let statusLabel = 'Aktif';
            if (startDate && startDate > now) {
              statusLabel = 'Dijadwalkan';
            } else if (deadlineDate && deadlineDate < now) {
              statusLabel = 'Tutup';
            }

            const submissionsCount = Number(
              t.submissions_count ?? t.total_submissions ?? t.submission_count ?? 0
            );
            const ungradedCount = Number(
              t.ungraded_count ?? t.need_grading_count ?? t.pending_count ?? 0
            );

            return {
              id: t.id,
              judul: t.title,
              dibuat: t.created_at
                ? `Dibuat pada ${new Date(t.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric'
                  })}`
                : '-',
              mapel: t.subject_name || t.course_name || t.subject || courseMeta?.subject_name || '-',
              kelas: t.class_name || t.kelas || courseMeta?.class_name || '-',
              tenggat:
                t.deadline_formatted ||
                (t.deadline
                  ? new Date(t.deadline).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })
                  : '-'),
              status: statusLabel,
              submissionsCount,
              ungradedCount
            };
          });
          setDaftarTugas(mapped);
        } else {
          setDaftarTugas([]);
        }
      }
    } catch (err) {
      console.warn('Gagal memuat tugas dari API di TabTugasGuru:', err);
    }
  }, [courseId]);

  useEffect(() => {
    fetchTugas();
  }, [fetchTugas]);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleHapusTugas = (idTugas, judulTugas) => {
    setDeleteTarget({ id: idTugas, title: judulTugas || 'ini' });
  };

  const confirmHapusTugas = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      const res = await fetch(`${API_BASE_URL}/api/v1/b5/assignments/${deleteTarget.id}`, {
        method: 'DELETE'
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Gagal menghapus tugas.');
      }
      setDaftarTugas((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      if (onNotify) onNotify('Tugas berhasil dihapus');
    } catch (err) {
      setErrorToast('Gagal menghapus tugas: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDaftarTugas = daftarTugas.filter((tugas) =>
    tugas.judul.toLowerCase().includes((searchTerm || '').toLowerCase()) ||
    tugas.mapel.toLowerCase().includes((searchTerm || '').toLowerCase())
  );

  const totalPengumpulan = daftarTugas.reduce(
    (acc, item) => acc + (Number(item.submissionsCount) || 0),
    0
  );
  const totalPerluDinilai = daftarTugas.reduce(
    (acc, item) => acc + (Number(item.ungradedCount) || 0),
    0
  );
  const totalTugasAktif = daftarTugas.filter((t) => t.status === 'Aktif').length;

  return (
    <div
      className="space-y-8 w-full text-[15px] font-bold text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={errorToast}
        type="error"
        onClose={() => setErrorToast('')}
      />
      {/* STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">
        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex flex-col justify-center items-center text-center">
          <h3 className="text-[28px] font-bold text-[#17242E] mb-1">{daftarTugas.length}</h3>
          <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">JUMLAH TUGAS</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex flex-col justify-center items-center text-center">
          <h3 className="text-[28px] font-bold text-[#17242E] mb-1">{totalPengumpulan}</h3>
          <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">PENGUMPULAN</p>
        </div>

        <div className="bg-[#000080] p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.2)] flex flex-col justify-center items-center text-center text-white">
          <h3 className="text-[28px] font-bold mb-1">{totalPerluDinilai}</h3>
          <p className="text-[15px] font-bold text-[#E6E6FA] uppercase tracking-wider">PERLU DINILAI</p>
        </div>

        <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex flex-col justify-center items-center text-center">
          <h3 className="text-[28px] font-bold text-[#17242E] mb-1">{totalTugasAktif}</h3>
          <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider">TUGAS AKTIF</p>
        </div>
      </div>

      {/* TABEL DAFTAR TUGAS */}
      <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] w-full">
        <div className="overflow-x-auto bg-white rounded-2xl border border-[#000080]/15 shadow-2xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#E6E6FA] text-[15px] font-bold text-[#000080] uppercase border-b border-[#000080]/15">
                <th className="py-4 px-5">TUGAS</th>
                <th className="py-4 px-5">MATA PELAJARAN</th>
                <th className="py-4 px-5">KELAS</th>
                <th className="py-4 px-5">TENGGAT</th>
                <th className="py-4 px-5">STATUS</th>
                <th className="py-4 px-5 text-center">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-[15px] font-bold">
              {filteredDaftarTugas.length > 0 ? (
                filteredDaftarTugas.map((tugas) => (
                  <tr key={tugas.id} className="hover:bg-[#E6E6FA]/25 transition">
                    <td className="py-4 px-5">
                      <p
                        onClick={() => {
                          if (onPilihTugas) {
                            onPilihTugas(tugas.id);
                          }
                        }}
                        className="font-bold text-[#17242E] hover:text-[#000080] transition cursor-pointer"
                      >
                        {tugas.judul}
                      </p>
                      <p className="text-[15px] font-bold text-[#71808D] mt-0.5">{tugas.dibuat}</p>
                    </td>
                    <td className="py-4 px-5 text-[#71808D] font-bold">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-8 h-8 rounded-lg bg-[#E6E6FA] text-[#000080] flex items-center justify-center shrink-0">
                          <FileText size={16} />
                        </span>
                        <span>{tugas.mapel}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5 text-[#71808D] font-bold">{tugas.kelas}</td>
                    <td className="py-4 px-5 text-[#71808D] font-bold">
                      <div className="inline-flex items-center gap-2">
                        <Calendar size={16} className="text-[#000080] shrink-0" />
                        <span>{tugas.tenggat}</span>
                      </div>
                    </td>
                    <td className="py-4 px-5">
                      {tugas.status === 'Aktif' && (
                        <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-[#E8F8F0] text-[#10B981] text-[15px] font-bold">Aktif</span>
                      )}
                      {tugas.status === 'Dijadwalkan' && (
                        <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold">Dijadwalkan</span>
                      )}
                      {tugas.status === 'Tutup' && (
                        <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-gray-100 text-[#71808D] text-[15px] font-bold">Tutup</span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => {
                            if (onKeEditTugas) {
                              onKeEditTugas(tugas.id);
                            }
                          }}
                          className="p-2.5 rounded-xl bg-[#E6E6FA] text-[#000080] hover:bg-[#D8D8F6] transition cursor-pointer"
                          title="Edit Tugas"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          disabled={deletingId === tugas.id}
                          onClick={() => handleHapusTugas(tugas.id, tugas.judul)}
                          className="p-2.5 rounded-xl bg-[#FFF0F0] text-[#E53935] hover:bg-red-100 transition cursor-pointer disabled:opacity-50"
                          title="Hapus Tugas"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-[#71808D] font-bold">
                    Tugas tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Tugas?"
        itemName={deleteTarget?.title}
        isLoading={Boolean(deletingId)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmHapusTugas}
      />
    </div>
  );
};

export default TabTugasGuru;