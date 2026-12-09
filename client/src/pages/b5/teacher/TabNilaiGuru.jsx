import { useState, useEffect, useRef } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { b6ApiFetch } from '../../b6/shared/b6-api';
import NilaiEsaiKuis from './NilaiEsaiKuis';
import {
  TrendingUp,
  Award,
  TrendingDown,
  Clock,
  User,
  Search,
  ChevronDown
} from 'lucide-react';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

// ==========================================
// TAB REKAP NILAI GURU
// ==========================================
const TabNilaiGuru = ({
  courseId,
  refreshKey = 0,
  searchTerm = '',
  onKeDetailNilai,
  onKeDetailNilaiKuis,
  onKeEditNilai,
  onKeTinjauNilai,
  onNotify,
}) => {
  const [filterAsesmen, setFilterAsesmen] = useState('all');
  const [filterJenis, setFilterJenis] = useState('all');
  const [localSearch, setLocalSearch] = useState('');

  const [rows, setRows] = useState([]);
  const [assessmentOptions, setAssessmentOptions] = useState([]);
  const [summary, setSummary] = useState({
    rata_rata: null,
    nilai_tertinggi: null,
    nilai_terendah: null,
    belum_dinilai: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [essayRow, setEssayRow] = useState(null);
  const [quizRefreshKey, setQuizRefreshKey] = useState(0);
  const [publishingQuizIds, setPublishingQuizIds] = useState(() => new Set());
  const [publishError, setPublishError] = useState('');
  const publishingQuizIdsRef = useRef(new Set());
  const lastRequestContextRef = useRef(null);

  const effectiveSearch = (localSearch || searchTerm || '').trim();

  useEffect(() => {
    if (!courseId) {
      return undefined;
    }

    const controller = new AbortController();
    const requestContext = JSON.stringify([courseId, filterAsesmen, filterJenis, effectiveSearch, refreshKey]);
    const isBackgroundRefresh = lastRequestContextRef.current === requestContext;
    lastRequestContextRef.current = requestContext;

    const fetchGrades = async () => {
      try {
        if (!isBackgroundRefresh) setLoading(true);
        setError('');

        const params = new URLSearchParams();
        if (filterAsesmen && filterAsesmen !== 'all') {
          params.set('assignmentId', filterAsesmen);
        }
        if (filterJenis && filterJenis !== 'all') {
          params.set('jenis', filterJenis);
        }
        if (effectiveSearch) {
          params.set('search', effectiveSearch);
        }

        const qs = params.toString();
        const url = `${API_BASE_URL}/api/v1/b5/courses/${courseId}/grades${qs ? `?${qs}` : ''}`;
        const response = await fetch(url, { signal: controller.signal });

        if (!response.ok) {
          throw new Error('Gagal mengambil data rekap nilai.');
        }

        const json = await response.json();
        const data = json?.data || {};

        setRows(Array.isArray(data.rows) ? data.rows : []);
        setAssessmentOptions(Array.isArray(data.assessment_options) ? data.assessment_options : []);
        setSummary(
          data.summary || {
            rata_rata: null,
            nilai_tertinggi: null,
            nilai_terendah: null,
            belum_dinilai: 0,
          }
        );
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.error('Error fetching course grades:', err);
        setError(err.message || 'Terjadi kesalahan saat memuat rekap nilai.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    fetchGrades();

    return () => controller.abort();
  }, [courseId, filterAsesmen, filterJenis, effectiveSearch, refreshKey, quizRefreshKey]);

  const mapToStudentData = (item) => ({
    id: item.submission_id || item.id,
    submission_id: item.submission_id,
    assignment_id: item.assignment_id,
    student_id: item.student_id,
    nama: item.student_name,
    name: item.student_name,
    nis: item.student_nis,
    asesmen: item.assessment_title,
    jenis: item.jenis_asesmen,
    dikumpulkan: item.submitted_at_formatted,
    status: item.status,
    score: item.score,
    nilai: item.score ?? '--',
    feedback: item.feedback || '',
    fileUrl: item.file_url || '',
    fileName: item.file_name || '',
    fileSize: item.file_size || '',
  });

  const formattedRataRata =
    summary.rata_rata !== null && summary.rata_rata !== undefined
      ? String(summary.rata_rata).replace('.', ',')
      : '--';

  const filteredAssessmentOptions = assessmentOptions.filter((opt) => {
    if (!filterJenis || filterJenis === 'all') return true;
    return String(opt.jenis || 'TUGAS').toUpperCase() === filterJenis.toUpperCase();
  });

  const handlePublishResults = async (quizId) => {
    if (publishingQuizIdsRef.current.has(quizId)) return;
    publishingQuizIdsRef.current.add(quizId);
    setPublishingQuizIds(new Set(publishingQuizIdsRef.current));
    setPublishError('');
    try {
      const quiz = await b6ApiFetch(`/quizzes/${encodeURIComponent(quizId)}/publish-results`, { method: 'PATCH' });
      if (!quiz?.results_published_at) throw new Error('Server belum mengonfirmasi publikasi nilai.');
      setRows((current) => current.map((row) => (
        row.quiz_id === quizId ? { ...row, can_publish_results: false } : row
      )));
      onNotify?.('Nilai kuis berhasil dipublikasikan untuk seluruh siswa yang telah menyelesaikan kuis.');
    } catch (err) {
      setPublishError(err.message || 'Gagal mempublikasikan nilai kuis.');
    } finally {
      setQuizRefreshKey((value) => value + 1);
      publishingQuizIdsRef.current.delete(quizId);
      setPublishingQuizIds(new Set(publishingQuizIdsRef.current));
    }
  };

  return (
    <div
      className="space-y-6 w-full text-[15px] font-bold text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >

      {/* BAR FILTER 3 KOLOM */}
      <div className="bg-white p-5 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
        <div>
          <label className="block text-[13px] font-bold text-[#000080] uppercase tracking-wider mb-1.5">
            JENIS ASESMEN
          </label>
          <div className="relative flex items-center">
            <select
              value={filterJenis}
              style={{ fontSize: 14 }}
              onChange={(e) => {
                setFilterJenis(e.target.value);
                setFilterAsesmen('all');
              }}
              className="w-full appearance-none pl-3.5 pr-10 py-2.5 rounded-xl border border-[#000080]/15 bg-b8-light/30 text-[14px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080]"
            >
              <option value="all">Semua Jenis</option>
              <option value="TUGAS">Tugas</option>
              <option value="KUIS">Kuis</option>
            </select>
            <ChevronDown size={16} aria-hidden="true" className="absolute right-3.5 text-[#000080] pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-[#000080] uppercase tracking-wider mb-1.5">
            ASESMEN
          </label>
          <div className="relative flex items-center">
            <select
              value={filterAsesmen}
              style={{ fontSize: 14 }}
              onChange={(e) => setFilterAsesmen(e.target.value)}
              className="w-full appearance-none pl-3.5 pr-10 py-2.5 rounded-xl border border-[#000080]/15 bg-b8-light/30 text-[14px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080]"
            >
              <option value="all">Semua Asesmen</option>
              {filteredAssessmentOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.title}
                </option>
              ))}
            </select>
            <ChevronDown size={16} aria-hidden="true" className="absolute right-3.5 text-[#000080] pointer-events-none" />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-bold text-[#000080] uppercase tracking-wider mb-1.5">
            CARI SISWA
          </label>
          <div className="relative flex items-center">
            <User size={16} className="absolute left-3.5 text-[#000080] pointer-events-none" />
            <input
              type="text"
              value={localSearch}
              style={{ fontSize: 14 }}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Cari nama / NIS siswa..."
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#000080]/15 bg-b8-light/30 text-[14px] font-bold text-[#17242E] focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
            />
            <Search size={16} className="absolute right-3.5 text-[#71808D] pointer-events-none" />
          </div>
        </div>
      </div>

      {/* 4 KARTU RINGKASAN STATISTIK */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 w-full">
        <div className="bg-b8-light/60 p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider mb-1">RATA-RATA NILAI</p>
            <h3 className="text-[28px] font-bold text-[#17242E]">{formattedRataRata}</h3>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white text-[#000080] flex items-center justify-center shadow-2xs shrink-0">
            <TrendingUp size={20} />
          </div>
        </div>

        <div className="bg-b8-light/60 p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider mb-1">NILAI TERTINGGI</p>
            <h3 className="text-[28px] font-bold text-[#17242E]">{summary.nilai_tertinggi ?? '--'}</h3>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white text-[#000080] flex items-center justify-center shadow-2xs shrink-0">
            <Award size={20} />
          </div>
        </div>

        <div className="bg-b8-light/60 p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider mb-1">NILAI TERENDAH</p>
            <h3 className="text-[28px] font-bold text-[#17242E]">{summary.nilai_terendah ?? '--'}</h3>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white text-[#000080] flex items-center justify-center shadow-2xs shrink-0">
            <TrendingDown size={20} />
          </div>
        </div>

        <div className="bg-b8-light/60 p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-bold text-[#71808D] uppercase tracking-wider mb-1">BELUM DINILAI</p>
            <h3 className="text-[28px] font-bold text-[#17242E]">{summary.belum_dinilai ?? 0}</h3>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-white text-[#000080] flex items-center justify-center shadow-2xs shrink-0">
            <Clock size={20} />
          </div>
        </div>
      </div>

      {/* TABEL REKAP NILAI SISWA */}
      <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] w-full">
        {(error || publishError) && (
          <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-[15px] font-bold text-red-600">
            {error || publishError}
          </div>
        )}

        <div className="overflow-x-auto bg-white rounded-2xl border border-[#000080]/15 shadow-2xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-b8-light text-[15px] font-bold text-[#000080] uppercase border-b border-[#000080]/15">
                <th className="py-4 px-5">SISWA</th>
                <th className="py-4 px-5">ASESMEN</th>
                <th className="py-4 px-5">JENIS ASESMEN</th>
                <th className="py-4 px-5">DIKUMPULKAN</th>
                <th className="py-4 px-5 text-center">STATUS</th>
                <th className="py-4 px-5">NILAI</th>
                <th className="py-4 px-5 text-center">DETAIL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-[15px] font-bold">
              {loading && courseId ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-[#71808D] font-bold">
                    Memuat data rekap nilai...
                  </td>
                </tr>
              ) : rows.length > 0 ? (
                rows.map((item) => {
                  const hasScore = item.score !== null && item.score !== undefined;
                  const studentData = mapToStudentData(item);

                  return (
                    <tr key={item.id} className="hover:bg-b8-light/25 transition">
                      <td className="py-4 px-5">
                        <p className="font-bold text-[#17242E]">{item.student_name}</p>
                        <p className="text-[15px] font-bold text-[#71808D] mt-0.5">NIS: {item.student_nis}</p>
                      </td>
                      <td className="py-4 px-5 text-[#17242E] font-bold">{item.assessment_title}</td>
                      <td className="py-4 px-5">
                        <span className="inline-flex items-center whitespace-nowrap px-3 py-1 rounded-full bg-b8-light text-[#000080] text-[15px] font-bold border border-[#000080]/15">
                          {item.jenis_asesmen}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-[#71808D] font-bold">{item.submitted_at_formatted}</td>
                      <td className="py-4 px-5 text-center">
                        {item.status === 'SUDAH DINILAI' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[15px] font-bold">
                            Sudah Dinilai
                          </span>
                        )}
                        {item.status === 'BELUM DINILAI' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-sky-100 text-sky-700 text-[15px] font-bold">
                            Belum Dinilai
                          </span>
                        )}
                        {item.status === 'TERLAMBAT' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-amber-100 text-amber-700 text-[15px] font-bold">
                            Terlambat
                          </span>
                        )}
                        {item.status === 'TERLEWAT' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-rose-100 text-rose-700 text-[15px] font-bold">
                            Terlewat
                          </span>
                        )}
                        {item.status === 'BELUM MENGUMPULKAN' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[15px] font-bold">
                            Belum Mengumpulkan
                          </span>
                        )}
                        {item.status === 'SEDANG DIKERJAKAN' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-sky-100 text-sky-700 text-[15px] font-bold">Sedang Dikerjakan</span>
                        )}
                        {item.status === 'DRAF' && (
                          <span className="inline-flex items-center whitespace-nowrap px-3.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[15px] font-bold">Draf</span>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`inline-block font-bold text-[16px] px-3 py-1 rounded-xl ${
                            hasScore
                              ? 'bg-b8-light text-[#000080] border border-[#000080]/15'
                              : 'text-[#71808D] border border-dashed border-gray-300'
                          }`}
                        >
                          {hasScore ? item.score : '--'}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {item.jenis_asesmen === 'KUIS' ? (
                            item.attempt_id && ['BELUM DINILAI', 'SUDAH DINILAI'].includes(item.status) ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onKeDetailNilaiKuis?.(item)}
                                  style={{ fontSize: 15 }}
                                  className="px-3.5 py-1.5 rounded-xl bg-gray-100 text-[#17242E] hover:bg-gray-200 transition font-bold cursor-pointer"
                                >
                                  Lihat Nilai
                                </button>
                                {item.can_grade_essay && (
                                  <button
                                    type="button"
                                    onClick={() => setEssayRow(item)}
                                    style={{ fontSize: 15 }}
                                    className="px-3.5 py-1.5 rounded-xl bg-[#000080] text-white hover:bg-[#000060] transition font-bold cursor-pointer shadow-xs"
                                  >
                                    Nilai Esai
                                  </button>
                                )}
                                {item.can_publish_results && (
                                  <button
                                    type="button"
                                    onClick={() => handlePublishResults(item.quiz_id)}
                                    disabled={publishingQuizIds.has(item.quiz_id)}
                                    title="Publikasikan nilai untuk semua siswa yang telah menyelesaikan kuis ini."
                                    style={{ fontSize: 15 }}
                                    className="px-3.5 py-1.5 rounded-xl bg-[#000080] text-white hover:bg-[#000060] transition font-bold cursor-pointer shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {publishingQuizIds.has(item.quiz_id) ? 'Memublikasikan...' : 'Publikasikan Nilai'}
                                  </button>
                                )}
                              </>
                            ) : <span className="text-[#71808D] font-bold">--</span>
                          ) : item.status === 'SUDAH DINILAI' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onKeDetailNilai && onKeDetailNilai(studentData)}
                                style={{ fontSize: 15 }}
                                className="px-3.5 py-1.5 rounded-xl bg-gray-100 text-[#17242E] hover:bg-gray-200 transition font-bold text-[15px] cursor-pointer"
                              >
                                Lihat Nilai
                              </button>
                              <button
                                type="button"
                                onClick={() => onKeEditNilai && onKeEditNilai(studentData)}
                                style={{ fontSize: 15 }}
                                className="px-3.5 py-1.5 rounded-xl bg-[#000080] text-white hover:bg-[#000060] transition font-bold text-[15px] cursor-pointer shadow-xs"
                              >
                                Edit Nilai
                              </button>
                            </>
                          ) : item.submission_id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onKeTinjauNilai && onKeTinjauNilai(studentData)}
                                style={{ fontSize: 15 }}
                                className="px-3.5 py-1.5 rounded-xl bg-b8-light text-[#000080] hover:bg-b8-border transition font-bold text-[15px] cursor-pointer"
                              >
                                Lihat
                              </button>
                              <button
                                type="button"
                                onClick={() => onKeTinjauNilai && onKeTinjauNilai(studentData)}
                                style={{ fontSize: 15 }}
                                className="px-3.5 py-1.5 rounded-xl bg-[#000080] text-white hover:bg-[#000060] transition font-bold text-[15px] cursor-pointer shadow-xs"
                              >
                                Nilai
                              </button>
                            </>
                          ) : (
                            <span className="text-[#71808D] font-bold">--</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-[#71808D] font-bold">
                    Data rekap nilai tidak ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {essayRow && (
        <NilaiEsaiKuis
          row={essayRow}
          onClose={() => setEssayRow(null)}
          onSaved={() => {
            setEssayRow(null);
            setQuizRefreshKey((value) => value + 1);
            onNotify?.('Nilai esai berhasil disimpan.');
          }}
        />
      )}

    </div>
  );
};

export default TabNilaiGuru;
