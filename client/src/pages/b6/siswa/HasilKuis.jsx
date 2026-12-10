import { useState, useEffect } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Clock, Loader2, XCircle } from 'lucide-react';
import { apiFetch } from '../../../lib/api';
import { countUnansweredQuestions, formatDuration, getSubjectAttempts, isQuestionAnswered } from './hasil-akhir-utils';
import { navigateToReturn } from '../../../lib/returnNavigation';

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
          stroke="#eaeaf3"
          fill="transparent"
          strokeWidth={stroke}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        {/* Filled arc */}
        <circle
          stroke="#000080"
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
        <span className="text-2xl font-bold text-[#000080]">{safePercentage}%</span>
        <span className="text-xs text-slate-400 mt-0.5">Skor akhir</span>
      </div>
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
//  KOMPONEN UTAMA: HasilKuis (Terintegrasi API B6)
// ═════════════════════════════════════════════════════════════════════════════
export default function HasilKuis() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedAttemptId = location.state?.attemptId || searchParams.get('attemptId');
  const gradingNotice = location.state?.gradingNotice || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [finishedAttempts, setFinishedAttempts] = useState([]);
  const [activeAttemptId, setActiveAttemptId] = useState(requestedAttemptId || '');
  const [reviewQuestions, setReviewQuestions] = useState([]);
  const [stats, setStats] = useState({
    score: null,
    totalSoal: location.state?.totalQuestions ?? null,
    durasi: location.state?.durationUsed ?? null,
    benar: null,
    salah: null,
    tidakDijawab: null,
    percentage: null,
    mapel: location.state?.quizTitle || 'Kuis',
    subjectName: '',
    passingGrade: null,
    gradingStatus: '',
    resultsPublished: false,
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
        const targetAttemptId = requestedAttemptId || completedAttempts[0]?.id || '';
        if (active) setFinishedAttempts(getSubjectAttempts(completedAttempts, targetAttemptId));
        if (!targetAttemptId) {
          if (active) {
            setActiveAttemptId('');
            setError('Belum ada hasil kuis yang diselesaikan.');
          }
          return;
        }

        if (active) setActiveAttemptId(String(targetAttemptId));

        const attemptDetail = await apiFetch(
          `/attempts/${encodeURIComponent(targetAttemptId)}/recap`,
        );
        const attempt = attemptDetail?.attempt;
        if (!attempt) throw new Error('Data hasil kuis tidak ditemukan.');
        const quiz = attemptDetail.quiz || {};

        const questions = Array.isArray(attemptDetail.questions) ? attemptDetail.questions : [];
        const totalSoal = questions.length || location.state?.totalQuestions || null;
        const resultsPublished = attemptDetail.results_published === true;

        let calculatedDuration = location.state?.durationUsed ?? null;
        if (attempt.started_at && attempt.submitted_at) {
          const start = new Date(attempt.started_at).getTime();
          const end = new Date(attempt.submitted_at).getTime();
          if (Number.isFinite(start) && Number.isFinite(end)) {
            calculatedDuration = Math.max(0, Math.round((end - start) / 1000));
          }
        }

        const hasScore = resultsPublished
          && attempt.total_score !== null
          && attempt.total_score !== undefined;
        const score = hasScore ? Number(attempt.total_score) : null;
        const percentage = score !== null && Number.isFinite(score)
          ? Math.max(0, Math.min(100, Math.round(score)))
          : null;
        const benar = resultsPublished && attempt.correct_count != null
          ? Number(attempt.correct_count)
          : null;
        const salah = resultsPublished && attempt.incorrect_count != null
          ? Number(attempt.incorrect_count)
          : null;
        const tidakDijawab = totalSoal !== null
          ? countUnansweredQuestions(questions, totalSoal)
          : null;

        if (active) {
          setReviewQuestions(questions);
          setStats({
            score,
            totalSoal,
            durasi: calculatedDuration,
            benar,
            salah,
            tidakDijawab,
            percentage,
            mapel: quiz.title || location.state?.quizTitle || 'Kuis',
            subjectName: quiz.subject_name || '',
            passingGrade: quiz.passing_grade ?? null,
            gradingStatus: attempt.grading_status || '',
            resultsPublished,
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
    setSearchParams({ attemptId: nextAttemptId }, {
      state: location.state,
    });
  };

  const handleBack = () => {
    const courseId = location.state?.quizCourseId;
    const returnTab = location.state?.quizReturnTab === 'nilai' ? 'nilai' : 'kuis';
    const fallback = typeof courseId === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(courseId)
      ? `/kelas/detail/${courseId}?tab=${returnTab}` : '/dashboard-siswa';
    navigateToReturn(navigate, location.state, fallback, ['/siswa/hasil-akhir', '/siswa/mengerjakan-kuis']);
  };

  const noteText = (() => {
    if (stats.score === null) {
      return 'Nilai akhir dan keterangan benar atau salah akan tersedia setelah guru mempublikasikan hasil kuis.';
    }
    if (stats.passingGrade != null) {
      return stats.score >= Number(stats.passingGrade)
        ? `Selamat! Nilai akhir kamu (${stats.score}) telah memenuhi KKM (${stats.passingGrade}). Pertahankan pemahamanmu.`
        : `Nilai akhir kamu (${stats.score}) belum memenuhi KKM (${stats.passingGrade}). Tinjau kembali materi untuk memperbaiki pemahamanmu.`;
    }
    return 'Kamu sudah menyelesaikan seluruh soal. Tinjau jawaban yang salah untuk memperbaiki pemahamanmu.';
  })();

  return (
    <div className="bank-soal-page max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            Hasil Kuis
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Lihat ringkasan hasil kuis dan tinjau kembali jawabanmu.
          </p>
        </div>
        {finishedAttempts.length > 1 ? (
          <div className="relative inline-flex max-w-full self-start">
            <select
              aria-label="Pilih riwayat hasil kuis"
              value={activeAttemptId}
              onChange={(e) => handleSelectAttempt(e.target.value)}
              className="max-w-full appearance-none rounded-full border border-[#8080c0] bg-[#eaeaf3] py-1.5 pl-4 pr-9 text-xs font-semibold text-[#000080] focus:outline-none"
            >
              {finishedAttempts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.quiz?.title || 'Kuis'}
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#000080]"
            />
          </div>
        ) : (
          <span className="inline-flex items-center self-start rounded-full border border-[#8080c0] bg-[#eaeaf3] px-4 py-1.5 text-xs font-semibold text-[#000080]">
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
                  {stats.subjectName ? `${stats.subjectName} · Hasil akhir kuis` : 'Hasil akhir kuis'}
                </p>
              </div>
              {stats.percentage !== null && (
                <span className="rounded-full bg-[#eaeaf3] px-3 py-1 text-xs font-bold text-[#000080]">
                  {stats.percentage}%
                </span>
              )}
            </div>

            {/* Grid: Poin + Durasi + Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Poin & Durasi */}
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Poin */}
                <div className="rounded-xl border border-[#8080c0] bg-[#eaeaf3] p-5">
                  <span className="text-xs font-semibold text-[#000080]">Nilai</span>
                  <p className="mt-1 text-2xl font-bold text-[#000080]">
                    {loading
                      ? '...'
                      : stats.score === null
                        ? 'Menunggu Dinilai'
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
              <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-[#eaeaf3] p-5">
                {loading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-[#000080]" />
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

            <section className="space-y-3">
              <div>
                <h3 className="text-base font-bold text-slate-800">Jawaban Anda</h3>
                <p className="mt-1 text-xs text-slate-400">
                  {stats.resultsPublished
                    ? 'Berikut jawaban dan hasil penilaian kuis.'
                    : 'Jawabanmu ditampilkan di sini. Hasil benar, salah, dan nilai akan tersedia setelah guru memublikasikan nilai.'}
                </p>
              </div>

              {reviewQuestions.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  Belum ada daftar soal untuk ditampilkan.
                </p>
              ) : (
                <div className="space-y-3">
                  {reviewQuestions.map((question, index) => {
                    const isEssay = ['ESSAY', 'ESAI'].includes(
                      String(question.question_type || '').toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    );
                    const isAnswered = isQuestionAnswered(question);
                    const studentTextAnswer = String(question.answer?.text_answer || '').trim();
                    const selectedOptions = question.answer?.options || [];
                    const correctOptions = question.correct_answer?.options || [];
                    const isCorrect = question.answer?.is_correct === true;
                    const isIncorrect = question.answer?.is_correct === false;

                    return (
                      <article
                        key={`${question.question_id}-${question.question_order}`}
                        className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600"
                      >
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <span className="font-bold text-slate-700">
                            Soal {question.question_order || index + 1}
                          </span>
                          {!isAnswered ? (
                            <span className="text-xs font-semibold text-slate-500">Tidak dijawab</span>
                          ) : stats.resultsPublished && isEssay ? (
                            question.answer?.score != null ? (
                              <span className="text-xs font-semibold text-emerald-700">
                                Nilai: {question.answer.score} / {question.points}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-amber-700">
                                Menunggu penilaian
                              </span>
                            )
                          ) : stats.resultsPublished && isCorrect ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" />
                              Benar
                            </span>
                          ) : stats.resultsPublished && !isEssay && question.answer?.score != null
                            && Number(question.answer.score) > 0
                            && Number(question.answer.score) < Number(question.points) ? (
                            <span className="text-xs font-semibold text-amber-700">
                              Sebagian benar · Nilai: {question.answer.score} / {question.points}
                            </span>
                          ) : stats.resultsPublished && isIncorrect ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                              <XCircle className="h-4 w-4" />
                              Salah
                            </span>
                          ) : null}
                        </div>

                        <p className="whitespace-pre-wrap font-medium leading-relaxed text-slate-800">
                          {question.question_text || 'Teks soal tidak tersedia.'}
                        </p>

                        {question.image_url && (
                          <div className="mt-3 overflow-hidden rounded-lg border border-slate-100 bg-slate-50 p-2">
                            <img
                              src={question.image_url}
                              alt={`Gambar Soal ${question.question_order || index + 1}`}
                              className="max-h-80 w-full object-contain"
                            />
                          </div>
                        )}

                        {isAnswered ? (
                          <div className="mt-3 rounded-lg bg-slate-50 p-3">
                            <p className="mb-1 font-semibold text-slate-500">Jawaban kamu</p>
                            {studentTextAnswer ? (
                              <p className="whitespace-pre-wrap leading-relaxed text-slate-700">
                                {studentTextAnswer}
                              </p>
                            ) : (
                              <ul className="space-y-1">
                                {selectedOptions.map((option) => (
                                  <li key={option.id}>
                                    {option.option_label ? `${option.option_label}. ` : ''}
                                    {option.option_text}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ) : (
                          <p className="mt-3 rounded-lg bg-slate-50 p-3 text-slate-500">
                            Kamu tidak mengisi jawaban untuk soal ini.
                          </p>
                        )}

                        {stats.resultsPublished && correctOptions.length > 0 && (
                          <div className="mt-2 rounded-lg bg-emerald-50 p-3">
                            <p className="mb-1 font-semibold text-emerald-800">Jawaban benar</p>
                            <ul className="space-y-1 text-emerald-900">
                              {correctOptions.map((option) => (
                                <li key={option.id}>
                                  {option.option_label ? `${option.option_label}. ` : ''}
                                  {option.option_text}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {stats.resultsPublished && isEssay && question.reference_answer && (
                          <div className="mt-2 rounded-lg bg-emerald-50 p-3">
                            <p className="mb-1 font-semibold text-emerald-800">Jawaban acuan</p>
                            <p className="whitespace-pre-wrap leading-relaxed text-emerald-900">
                              {question.reference_answer}
                            </p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* Footer & Kembali */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={handleBack}
            className="rounded-xl bg-[#004d57] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#003c44] transition-colors"
          >
            Kembali
          </button>
        </div>
      </div>
    </div>
  );
}
