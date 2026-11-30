import { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Loader2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';

// ── Helper: format detik → teks "X jam Y menit" ────────────────────────────
function formatDuration(totalSeconds) {
  if (totalSeconds == null || !Number.isFinite(totalSeconds)) return '—';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours} jam ${minutes} menit`;
  if (hours > 0) return `${hours} jam`;
  return `${minutes} menit`;
}

// ── Donut Chart (SVG) ───────────────────────────────────────────────────────
function ScoreDonut({ percentage }) {
  const radius = 70;
  const stroke = 12;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const safePercentage = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (safePercentage / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center">
      <svg height={radius * 2} width={radius * 2} className="-rotate-90">
        {/* Background track */}
        <circle
          stroke="#e2e8f0"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        {/* Filled arc */}
        <circle
          stroke="#008994"
          fill="transparent"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      {/* Center label */}
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold text-[#008994]">{safePercentage}%</span>
        <span className="text-xs text-slate-400 mt-0.5">Skor akhir</span>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  KOMPONEN UTAMA: HasilAkhir (Terintegrasi API B6)
// ═════════════════════════════════════════════════════════════════════════════
export default function HasilAkhir() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedAttemptId = location.state?.attemptId || searchParams.get('attemptId');
  const essayNotPersisted = Boolean(
    location.state?.essayNotPersisted || searchParams.get('essayNotPersisted') === '1',
  );
  const gradingNotice = location.state?.gradingNotice || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [finishedAttempts, setFinishedAttempts] = useState([]);
  const [activeAttemptId, setActiveAttemptId] = useState(requestedAttemptId || '');
  const [stats, setStats] = useState({
    score: null,
    totalSoal: location.state?.totalQuestions ?? null,
    durasi: location.state?.durationUsed ?? null,
    benar: null,
    salah: null,
    tidakDijawab: null,
    percentage: null,
    mapel: location.state?.quizTitle || 'Asesmen',
    subjectName: '',
    passingGrade: null,
    gradingStatus: '',
  });

  // ── Ambil Data Attempt Resmi dari Server ──────────────────────────────────
  useEffect(() => {
    let active = true;

    async function fetchAttemptDetails() {
      setLoading(true);
      setError('');

      try {
        const allAttemptsRaw = await apiFetch('/attempts');
        const allAttempts = Array.isArray(allAttemptsRaw) ? allAttemptsRaw : [];
        const completedAttempts = allAttempts.filter((item) => item.status === 'SELESAI');
        if (active) setFinishedAttempts(completedAttempts);

        const targetAttemptId = requestedAttemptId || completedAttempts[0]?.id || '';
        if (!targetAttemptId) {
          if (active) {
            setActiveAttemptId('');
            setError('Belum ada hasil kuis yang diselesaikan.');
          }
          return;
        }

        if (active) setActiveAttemptId(String(targetAttemptId));

        const attempt = await apiFetch(`/attempts/${encodeURIComponent(targetAttemptId)}`);
        if (!attempt) throw new Error('Data hasil kuis tidak ditemukan.');

        let totalSoal = attempt.quiz?.question_count ?? location.state?.totalQuestions ?? null;
        if (totalSoal == null && attempt.quiz_id) {
          try {
            const quizQuestions = await apiFetch(
              `/academic/quizzes/${encodeURIComponent(attempt.quiz_id)}/questions`,
            );
            if (Array.isArray(quizQuestions)) {
              totalSoal = quizQuestions.length;
            }
          } catch {
            // Gunakan fallback null jika daftar soal tidak dapat dimuat
          }
        }

        let calculatedDuration = location.state?.durationUsed ?? null;
        if (attempt.started_at && attempt.submitted_at) {
          const start = new Date(attempt.started_at).getTime();
          const end = new Date(attempt.submitted_at).getTime();
          if (Number.isFinite(start) && Number.isFinite(end)) {
            calculatedDuration = Math.max(0, Math.round((end - start) / 1000));
          }
        }

        const hasScore = attempt.total_score !== null && attempt.total_score !== undefined;
        const score = hasScore ? Number(attempt.total_score) : null;
        const percentage = score !== null && Number.isFinite(score)
          ? Math.max(0, Math.min(100, Math.round(score)))
          : null;
        const benar = attempt.correct_count == null ? null : Number(attempt.correct_count);
        const salah = attempt.incorrect_count == null ? null : Number(attempt.incorrect_count);
        const tidakDijawab =
          benar !== null && salah !== null && totalSoal !== null
            ? Math.max(0, Number(totalSoal) - benar - salah)
            : null;

        if (active) {
          setStats({
            score,
            totalSoal,
            durasi: calculatedDuration,
            benar,
            salah,
            tidakDijawab,
            percentage,
            mapel: attempt.quiz?.title || location.state?.quizTitle || 'Asesmen',
            subjectName: attempt.quiz?.subject_name || '',
            passingGrade: attempt.quiz?.passing_grade ?? null,
            gradingStatus: attempt.grading_status || '',
          });
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Gagal memuat hasil asesmen dari server.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAttemptDetails();

    return () => {
      active = false;
    };
  }, [requestedAttemptId, location.state]);

  const handleSelectAttempt = (nextAttemptId) => {
    if (!nextAttemptId) return;
    setSearchParams({ attemptId: nextAttemptId });
  };

  const noteText = (() => {
    if (essayNotPersisted) {
      return 'Jawaban esai tidak tersimpan karena backend saat ini belum mendukung penyimpanan jawaban esai.';
    }
    if (stats.score === null) {
      return 'Penilaian masih menunggu pemeriksaan guru, atau kuis belum memiliki soal objektif yang dapat dinilai otomatis.';
    }
    if (stats.passingGrade != null) {
      return stats.score >= Number(stats.passingGrade)
        ? `Selamat! Nilai akhir kamu (${stats.score}) telah memenuhi KKM (${stats.passingGrade}). Pertahankan pemahamanmu.`
        : `Nilai akhir kamu (${stats.score}) belum memenuhi KKM (${stats.passingGrade}). Tinjau kembali materi untuk memperbaiki pemahamanmu.`;
    }
    return 'Kamu sudah menyelesaikan seluruh soal. Tinjau jawaban yang salah untuk memperbaiki pemahamanmu.';
  })();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            Hasil Akhir
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lihat ringkasan hasil asesmen {stats.mapel} dan tinjau kembali jawabanmu.
          </p>
        </div>
        {finishedAttempts.length > 1 ? (
          <select
            aria-label="Pilih riwayat hasil kuis"
            value={activeAttemptId}
            onChange={(e) => handleSelectAttempt(e.target.value)}
            className="inline-flex items-center self-start rounded-full border border-[#008994]/20 bg-[#e6f7f8] px-4 py-1.5 text-xs font-semibold text-[#005b64] focus:outline-none"
          >
            {finishedAttempts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.quiz?.title || 'Asesmen'}
              </option>
            ))}
          </select>
        ) : (
          <span className="inline-flex items-center self-start rounded-full border border-[#008994]/20 bg-[#e6f7f8] px-4 py-1.5 text-xs font-semibold text-[#005b64]">
            {stats.subjectName || stats.mapel}
          </span>
        )}
      </div>

      {/* Main Result Card */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        {error && (
          <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}
        {gradingNotice && (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            {gradingNotice}
          </div>
        )}

        {!error && (
          <>
            {/* Title Row + Percentage Badge */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-800">{stats.mapel}</h2>
                <p className="text-sm text-slate-400 mt-0.5">
                  {stats.subjectName ? `${stats.subjectName} · Hasil akhir asesmen` : 'Hasil akhir asesmen'}
                </p>
              </div>
              {stats.percentage !== null && (
                <span className="rounded-full bg-[#e6f7f8] px-3 py-1 text-xs font-bold text-[#008994]">
                  {stats.percentage}%
                </span>
              )}
            </div>

            {/* Grid: Poin + Durasi + Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Poin & Durasi */}
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Poin */}
                <div className="rounded-xl border border-[#008994]/15 bg-[#f0fafb] p-5">
                  <span className="text-xs font-semibold text-[#008994]">Nilai</span>
                  <p className="mt-1 text-2xl font-bold text-[#008994]">
                    {loading
                      ? '...'
                      : stats.score === null
                        ? 'Menunggu penilaian'
                        : `${stats.score} / 100`}
                  </p>
                </div>

                {/* Durasi */}
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Clock className="h-3.5 w-3.5" />
                    Durasi
                  </div>
                  <p className="mt-1 text-2xl font-bold text-slate-800">
                    {loading ? '...' : formatDuration(stats.durasi)}
                  </p>
                </div>
              </div>

              {/* Donut Chart */}
              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-5">
                {loading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-[#008994]" />
                ) : stats.percentage === null ? (
                  <span className="text-center text-sm text-slate-500">Nilai belum tersedia</span>
                ) : (
                  <ScoreDonut percentage={stats.percentage} />
                )}
              </div>
            </div>

            {/* Jawaban Breakdown */}
            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-800">Jawaban</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-xs font-semibold text-slate-500">Benar</span>
                  <p className="mt-1 text-2xl font-bold text-slate-800">
                    {loading ? '...' : (stats.benar ?? '—')}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-xs font-semibold text-slate-500">Salah</span>
                  <p className="mt-1 text-2xl font-bold text-slate-800">
                    {loading ? '...' : (stats.salah ?? '—')}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <span className="text-xs font-semibold text-slate-500">Tidak dijawab</span>
                  <p className="mt-1 text-2xl font-bold text-slate-800">
                    {loading ? '...' : (stats.tidakDijawab ?? '—')}
                  </p>
                </div>
              </div>
            </div>

            {/* Catatan */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-5">
              <h4 className="text-sm font-bold text-slate-700">Catatan</h4>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                {noteText}
              </p>
            </div>
          </>
        )}

        {/* Footer & Kembali */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pt-4 border-t border-slate-100">
          <p className="text-xs text-slate-400">
            Hasil ini dapat dilihat kembali dari halaman Beranda.
          </p>
          <button
            type="button"
            onClick={() => navigate('/siswa/beranda')}
            className="rounded-xl bg-[#004d57] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#003c44] transition-colors"
          >
            Kembali ke Beranda
          </button>
        </div>
      </div>
    </div>
  );
}
