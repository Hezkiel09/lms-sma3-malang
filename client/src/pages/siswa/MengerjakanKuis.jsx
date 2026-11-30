import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, Clock, Loader2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { isQuizAvailableNow } from '../../lib/quizAvailability';

// ── Helper: format detik → HH:MM:SS ────────────────────────────────────────
function formatTime(totalSeconds) {
  const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function resolveQuestionType(question) {
  const value = String(question?.question_type || question?.type || '').toUpperCase();
  if (value === 'PILIHAN_GANDA') return 'PILIHAN_GANDA';
  if (value === 'BENAR_SALAH') return 'BENAR_SALAH';
  if (value === 'ESAI' || value === 'ESSAY') return 'ESAI';
  return 'UNKNOWN';
}

function isImageUrl(value) {
  return /^(https?:\/\/|\/|data:image\/)/i.test(String(value || '').trim());
}

// ═════════════════════════════════════════════════════════════════════════════
//  KOMPONEN UTAMA: MengerjakanKuis (Terintegrasi API B6)
// ═════════════════════════════════════════════════════════════════════════════
export default function MengerjakanKuis() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [quizInfo, setQuizInfo] = useState({
    id: null,
    title: '',
    topic: '',
    durationMinutes: 0,
  });
  const [questions, setQuestions] = useState([]);
  const [attemptId, setAttemptId] = useState(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});        // { [questionId]: { key: 'A', optionId: '...', textAnswer: '' } }
  const [doubted, setDoubted] = useState({});         // { [questionId]: true }
  const [timeLeft, setTimeLeft] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiNotice, setApiNotice] = useState(null);

  const attemptStartPromises = useRef(new Map());
  const submittingRef = useRef(false);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] || null;

  // ── 1. Inisialisasi Kuis, Soal, & Sesi Attempt ─────────────────────────────
  useEffect(() => {
    let active = true;

    async function initQuizSession() {
      setLoading(true);
      setLoadError('');
      try {
        const classId = user?.profile?.class_id;
        if (!classId) {
          throw new Error('Data kelas akun siswa belum tersedia. Hubungi administrator untuk melengkapi profil kelas.');
        }

        const requestedQuizId = searchParams.get('quizId');
        const [quizList, courseList] = await Promise.all([
          apiFetch('/quizzes'),
          apiFetch('/master/student/courses'),
        ]);

        const enrolledCourses = Array.isArray(courseList) ? courseList : [];
        const courseSubjectMap = new Map(
          enrolledCourses
            .filter((course) => course.subject_id)
            .map((course) => [String(course.subject_id), course.subjects?.name || 'Mata Pelajaran']),
        );

        const classQuizzes = (Array.isArray(quizList) ? quizList : []).filter((quiz) => (
          String(quiz.class_id) === String(classId)
          && quiz.subject_id
          && courseSubjectMap.has(String(quiz.subject_id))
          && isQuizAvailableNow(quiz)
        ));

        let selectedQuiz = null;
        if (requestedQuizId) {
          selectedQuiz = classQuizzes.find((item) => String(item.id) === String(requestedQuizId));
          if (!selectedQuiz) {
            throw new Error('Kuis tidak ditemukan, belum dipublikasikan, atau bukan untuk kelas dan mata pelajaranmu.');
          }
        } else {
          if (!classQuizzes.length) {
            throw new Error('Belum ada kuis yang tersedia untuk kelas dan mata pelajaranmu.');
          }
          const allAttempts = await apiFetch('/attempts');
          const attemptByQuiz = new Map();
          (Array.isArray(allAttempts) ? allAttempts : []).forEach((item) => {
            if (!attemptByQuiz.has(String(item.quiz_id))) {
              attemptByQuiz.set(String(item.quiz_id), item);
            }
          });
          selectedQuiz =
            classQuizzes.find((q) => attemptByQuiz.get(String(q.id))?.status === 'SEDANG_MENGERJAKAN')
            || classQuizzes.find((q) => !attemptByQuiz.has(String(q.id)))
            || classQuizzes[0];
        }

        const durationMinutes = Number(selectedQuiz.duration_minutes);
        if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
          throw new Error('Durasi kuis belum diatur dengan benar.');
        }

        const rawQuestions = await apiFetch(
          `/academic/quizzes/${encodeURIComponent(selectedQuiz.id)}/questions`,
        );
        if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
          throw new Error('Kuis ini belum memiliki soal.');
        }

        const formattedQuestions = [...rawQuestions]
          .sort((a, b) => (Number(a.question_order) || 0) - (Number(b.question_order) || 0))
          .map((item, idx) => {
            const q = item.questions || item;
            const opts = (q.options || q.question_options || []).map((o, optIdx) => ({
              id: o.id,
              key: o.option_label || String.fromCharCode(65 + optIdx),
              text: o.option_text || '',
            }));

            return {
              id: q.id || `q-${idx + 1}`,
              questionText: q.question_text || 'Pertanyaan tidak memiliki teks.',
              questionImage: q.image_url || null,
              questionType: resolveQuestionType(q),
              points: item.points,
              options: opts,
            };
          });

        if (formattedQuestions.some((q) => !q.id || q.questionType === 'UNKNOWN')) {
          throw new Error('Ada tipe soal yang belum didukung pada kuis ini. Hubungi guru pengampu.');
        }

        const quizAttempts = await apiFetch(`/attempts?quiz_id=${encodeURIComponent(selectedQuiz.id)}`);
        const attemptList = Array.isArray(quizAttempts) ? quizAttempts : [];
        let attempt = attemptList.find((item) => item.status === 'SEDANG_MENGERJAKAN');

        if (!attempt) {
          const finishedAttempt = attemptList.find((item) => item.status === 'SELESAI');
          if (finishedAttempt) {
            if (active) {
              navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(finishedAttempt.id)}`, {
                replace: true,
              });
            }
            return;
          }

          let startPromise = attemptStartPromises.current.get(String(selectedQuiz.id));
          if (!startPromise) {
            startPromise = apiFetch('/attempts', {
              method: 'POST',
              body: JSON.stringify({ quiz_id: selectedQuiz.id }),
            });
            attemptStartPromises.current.set(String(selectedQuiz.id), startPromise);
          }
          try {
            attempt = await startPromise;
          } finally {
            attemptStartPromises.current.delete(String(selectedQuiz.id));
          }
        }

        if (!attempt?.id) {
          throw new Error('Server tidak mengembalikan ID sesi pengerjaan kuis.');
        }

        const savedAnswers = await apiFetch(
          `/academic/answers/attempt/${encodeURIComponent(attempt.id)}`,
        );
        const restored = {};
        (Array.isArray(savedAnswers) ? savedAnswers : []).forEach((ans) => {
          const optionIds = (ans.student_answer_options || []).map((row) => row.option_id);
          const firstOptionId = optionIds[0] || '';
          const matchedQuestion = formattedQuestions.find(
            (q) => String(q.id) === String(ans.question_id),
          );
          const matchedOption = matchedQuestion?.options.find(
            (opt) => String(opt.id) === String(firstOptionId),
          );
          restored[ans.question_id] = {
            optionId: firstOptionId,
            key: matchedOption?.key || '',
            textAnswer: ans.text_answer || '',
          };
        });

        const subjectName = courseSubjectMap.get(String(selectedQuiz.subject_id)) || '';
        const startedAt = attempt.started_at ? new Date(attempt.started_at).getTime() : Date.now();
        const elapsedSeconds = Number.isFinite(startedAt)
          ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
          : 0;
        const remainingSeconds = Math.max(0, durationMinutes * 60 - elapsedSeconds);

        if (active) {
          setQuizInfo({
            id: selectedQuiz.id,
            title: selectedQuiz.title || 'Kuis',
            topic: selectedQuiz.description || subjectName || selectedQuiz.title || 'Asesmen',
            durationMinutes,
          });
          setQuestions(formattedQuestions);
          setAttemptId(attempt.id);
          setAnswers(restored);
          setCurrentIndex(0);
          setTimeLeft(remainingSeconds);
        }
      } catch (err) {
        if (active) setLoadError(err.message || 'Gagal memuat sesi kuis.');
      } finally {
        if (active) setLoading(false);
      }
    }

    initQuizSession();

    return () => {
      active = false;
    };
  }, [navigate, searchParams, user?.profile?.class_id]);

  // ── 2. Countdown Timer ───────────────────────────────────────────────────
  useEffect(() => {
    if (loading || loadError || !attemptId || timeLeft <= 0) return undefined;
    const interval = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(interval);
  }, [loading, loadError, attemptId, timeLeft]);

  const saveObjectiveAnswer = useCallback(async (question, answer) => {
    if (!attemptId || !question || question.questionType === 'ESAI') return;
    await apiFetch('/academic/answers/save', {
      method: 'POST',
      body: JSON.stringify({
        attempt_id: attemptId,
        question_id: question.id,
        option_ids: answer?.optionId ? [answer.optionId] : [],
      }),
    });
  }, [attemptId]);

  // ── 3. Pemilihan Jawaban (Menyimpan secara Realtime via API) ─────────────
  const selectAnswer = async (opt) => {
    if (!currentQuestion || isSubmitting) return;

    const nextAnswer = { key: opt.key, optionId: opt.id, textAnswer: '' };
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: nextAnswer,
    }));

    if (attemptId) {
      try {
        await saveObjectiveAnswer(currentQuestion, nextAnswer);
        setApiNotice(null);
      } catch (err) {
        setApiNotice(`Jawaban belum tersimpan di server: ${err.message}`);
      }
    }
  };

  const updateEssayAnswer = (value) => {
    if (!currentQuestion || isSubmitting) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...prev[currentQuestion.id], textAnswer: value },
    }));
    setApiNotice('Jawaban esai belum didukung penyimpanan server; jangan tutup halaman sebelum mengirim.');
  };

  const toggleDoubt = () => {
    if (!currentQuestion) return;
    setDoubted((prev) => ({
      ...prev,
      [currentQuestion.id]: !prev[currentQuestion.id],
    }));
  };

  const goTo = useCallback(
    (idx) => {
      if (idx >= 0 && idx < totalQuestions) setCurrentIndex(idx);
    },
    [totalQuestions],
  );

  // ── 4. Selesai / Submit Kuis ─────────────────────────────────────────────
  const handleFinish = useCallback(async (forceTimeout = false) => {
    if (submittingRef.current || !attemptId) return;
    if (!forceTimeout) {
      const confirmSubmit = window.confirm(
        'Yakin ingin menyelesaikan kuis? Jawaban tidak dapat diubah lagi setelah ini.',
      );
      if (!confirmSubmit) return;
    }

    const hasEssayAnswer = questions.some(
      (q) => q.questionType === 'ESAI' && answers[q.id]?.textAnswer?.trim(),
    );
    if (hasEssayAnswer && !forceTimeout) {
      const proceedEssay = window.confirm(
        'Backend belum menyimpan jawaban esai. Jika lanjut, jawaban esai tidak masuk ke hasil server. Tetap submit?',
      );
      if (!proceedEssay) return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    const durationUsed = Math.max(0, (quizInfo.durationMinutes * 60) - timeLeft);

    try {
      await Promise.all(
        questions.map((q) => {
          const ans = answers[q.id];
          return ans ? saveObjectiveAnswer(q, ans) : Promise.resolve();
        }),
      );

      await apiFetch(`/attempts/${encodeURIComponent(attemptId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SELESAI' }),
      });

      let gradingNotice = '';
      try {
        await apiFetch(`/attempts/${encodeURIComponent(attemptId)}/grade`, { method: 'POST' });
      } catch (gradeErr) {
        gradingNotice = `Kuis berhasil dikirim. Nilai otomatis belum tersedia: ${gradeErr.message}`;
      }

      navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(attemptId)}${hasEssayAnswer ? '&essayNotPersisted=1' : ''}`, {
        replace: true,
        state: {
          attemptId,
          quizId: quizInfo.id,
          quizTitle: quizInfo.title,
          answers,
          totalQuestions,
          durationUsed,
          essayNotPersisted: hasEssayAnswer,
          gradingNotice,
        },
      });
    } catch (err) {
      setApiNotice(`Kuis gagal dikirim ke server: ${err.message}`);
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [answers, attemptId, navigate, questions, quizInfo.durationMinutes, quizInfo.id, quizInfo.title, saveObjectiveAnswer, timeLeft, totalQuestions]);

  // Selesai otomatis saat waktu habis
  useEffect(() => {
    if (!loading && !loadError && attemptId && timeLeft === 0 && !isSubmitting) {
      handleFinish(true);
    }
  }, [timeLeft, loading, loadError, attemptId, isSubmitting, handleFinish]);

  // ── 5. Status Warna Badge Nomor Soal ─────────────────────────────────────
  const getBadgeStyle = (qId, idx) => {
    if (idx === currentIndex)
      return 'bg-[#004d57] text-white ring-2 ring-[#008994]';
    if (doubted[qId])
      return 'bg-amber-100 text-amber-700 border border-amber-300';
    const ans = answers[qId];
    if (ans?.optionId || ans?.textAnswer?.trim())
      return 'bg-[#008994] text-white';
    return 'bg-white text-slate-600 border border-slate-200';
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#008994]" />
        <p className="text-sm font-semibold text-slate-600">Memuat soal kuis...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-bold text-amber-950">Kuis Tidak Dapat Dibuka</h2>
            <p>{loadError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/siswa/beranda')}
          className="rounded-xl bg-[#004d57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#003c44] transition-colors"
        >
          Kembali ke Beranda
        </button>
      </div>
    );
  }

  if (!currentQuestion) return null;

  // ═════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ═════════════════════════════════════════════════════════════════════════
  return (
    <div className="flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto">
      {/* ───────── KOLOM KIRI: Area Soal ───────── */}
      <div className="flex-1 space-y-6">
        {/* Notifikasi API jika terjadi kendala sinkronisasi */}
        {apiNotice && (
          <div role="status" className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{apiNotice}</span>
          </div>
        )}

        {/* Header Materi & Timer */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-lg sm:text-xl font-bold text-slate-800">
            Materi: {quizInfo.topic}
          </h1>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
            <Clock className="h-4 w-4 text-slate-400" />
            <span className="text-xs text-slate-400">Sisa Waktu</span>
            <span className={`font-mono ${timeLeft < 300 ? 'text-red-600' : 'text-slate-800'}`}>
              {formatTime(timeLeft)}
            </span>
          </div>
        </div>

        {/* Card Soal */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
          {/* Nomor Soal */}
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800">
              Soal {currentIndex + 1}
            </h2>
            {currentQuestion.points != null && (
              <span className="text-xs font-medium text-slate-400">
                {currentQuestion.points} poin
              </span>
            )}
          </div>

          {/* Gambar / Rumus (jika ada) */}
          {currentQuestion.questionImage && (
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-5 text-center">
              {isImageUrl(currentQuestion.questionImage) ? (
                <img
                  src={currentQuestion.questionImage}
                  alt={`Ilustrasi soal ${currentIndex + 1}`}
                  className="mx-auto max-h-64 rounded-lg object-contain"
                />
              ) : (
                <span className="text-lg font-mono text-slate-700">
                  {currentQuestion.questionImage}
                </span>
              )}
            </div>
          )}

          {/* Teks Pertanyaan */}
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {currentQuestion.questionText}
          </p>

          {/* Pilihan Jawaban / Input Esai */}
          {currentQuestion.questionType === 'ESAI' ? (
            <div className="space-y-3">
              <textarea
                rows={6}
                value={answers[currentQuestion.id]?.textAnswer || ''}
                onChange={(e) => updateEssayAnswer(e.target.value)}
                disabled={isSubmitting}
                className="w-full rounded-xl border border-slate-200 p-4 text-sm text-slate-800 focus:border-[#008994] focus:outline-none"
                placeholder="Tulis jawaban esai di sini..."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {currentQuestion.options.map((opt) => {
                const isSelected = String(answers[currentQuestion.id]?.optionId) === String(opt.id);
                return (
                  <button
                    key={opt.id || opt.key}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => selectAnswer(opt)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all ${
                      isSelected
                        ? 'border-[#008994] bg-[#008994] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#008994]/40 hover:bg-[#e6f7f8]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {opt.key}
                    </span>
                    <span className="pt-0.5">{opt.text}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Navigasi Bawah: Sebelumnya / Ragu-ragu / Selanjutnya */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goTo(currentIndex - 1)}
            disabled={currentIndex === 0}
            className="flex items-center gap-2 rounded-xl border border-[#008994] px-5 py-2.5 text-sm font-semibold text-[#008994] hover:bg-[#e6f7f8] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Sebelumnya
          </button>

          <button
            type="button"
            onClick={toggleDoubt}
            className={`flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-colors ${
              doubted[currentQuestion.id]
                ? 'border-amber-400 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Flag className={`h-4 w-4 ${doubted[currentQuestion.id] ? 'text-amber-500' : 'text-slate-400'}`} />
            Ragu-ragu
          </button>

          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            disabled={currentIndex === totalQuestions - 1}
            className="flex items-center gap-2 rounded-xl bg-[#008994] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#007a84] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Selanjutnya
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ───────── KOLOM KANAN: Panel Nomor Soal ───────── */}
      <div className="w-full lg:w-72 shrink-0">
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs space-y-5 sticky top-6">
          <h3 className="text-base font-bold text-center text-slate-800">
            Nomor Soal
          </h3>

          {/* Info Mapel */}
          <div className="text-center space-y-1">
            <p className="text-sm font-bold text-slate-800">{quizInfo.title}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <span>📋</span> Jumlah Soal : {totalQuestions}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> Durasi: {quizInfo.durationMinutes} Menit
              </span>
            </div>
          </div>

          {/* Grid Nomor */}
          <div className="grid grid-cols-7 gap-2 max-h-72 overflow-y-auto p-1">
            {questions.map((q, idx) => (
              <button
                key={q.id || idx + 1}
                type="button"
                onClick={() => goTo(idx)}
                className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold transition-all ${getBadgeStyle(q.id, idx)}`}
                title={`Soal ${idx + 1}`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {/* Tombol Selesai */}
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => handleFinish(false)}
            className="w-full rounded-xl border border-[#008994] px-4 py-2.5 text-sm font-semibold text-[#008994] hover:bg-[#e6f7f8] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mengirim...</span>
              </>
            ) : (
              'Selesai'
            )}
          </button>

          {/* Legenda */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="flex h-4 w-4 rounded bg-[#008994]" />
              Sudah dijawab
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="flex h-4 w-4 rounded border border-slate-200 bg-white" />
              Belum dijawab
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="flex h-4 w-4 rounded bg-amber-100 border border-amber-300" />
              Ragu-ragu
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
