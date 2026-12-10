import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, Clock, Loader2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../../../lib/api';
import { useAuth } from '../../../context/AuthContext';
import { isQuizAvailableNow } from '../../../lib/quizAvailability';
import { getNextSelectedOptionIds, normalizeSelectedOptionIds } from './quiz-answer-selection';
import { navigateToReturn } from '../../../lib/returnNavigation';
import { getClientDeadline, getRemainingQuizSeconds } from './quizTimer';
import QuizDescription from '../shared/QuizDescription';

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
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const quizCourseId = location.state?.quizCourseId;
  const quizReturnTo = location.state?.returnTo;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [quizInfo, setQuizInfo] = useState({
    id: null,
    title: '',
    subjectName: '',
    description: '',
    durationMinutes: 0,
  });
  const [questions, setQuestions] = useState([]);
  const [attemptId, setAttemptId] = useState(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});        // { [questionId]: { optionIds: ['...'], textAnswer: '' } }
  const [doubted, setDoubted] = useState({});         // { [questionId]: true }
  const [timeLeft, setTimeLeft] = useState(0);
  const [deadlineAt, setDeadlineAt] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiNotice, setApiNotice] = useState(null);
  const [showFinishConfirmation, setShowFinishConfirmation] = useState(false);
  const [autoSubmitFailed, setAutoSubmitFailed] = useState(false);

  const attemptStartPromises = useRef(new Map());
  const objectiveSaveQueues = useRef(new Map());
  const essaySaveTimers = useRef(new Map());
  const essaySaveQueues = useRef(new Map());
  const essayDrafts = useRef(new Map());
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
        const [quizList, courseList, attemptsResponse] = await Promise.all([
          apiFetch('/quizzes'),
          apiFetch('/master/student/courses'),
          apiFetch('/attempts'),
        ]);
        const allAttempts = Array.isArray(attemptsResponse) ? attemptsResponse : [];
        const finishedRequested = requestedQuizId && allAttempts.find((item) => (
          String(item.quiz_id) === String(requestedQuizId) && item.status === 'SELESAI'
        ));
        if (finishedRequested) {
          if (active) navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(finishedRequested.id)}`, {
            replace: true, state: { quizCourseId, returnTo: quizReturnTo },
          });
          return;
        }

        const enrolledCourses = Array.isArray(courseList) ? courseList : [];
        const courseSubjectMap = new Map(
          enrolledCourses
            .filter((course) => course.subject_id)
            .map((course) => [String(course.subject_id), course.subjects?.name || course.subject?.name || '']),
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
              allowMultipleAnswers: q.allow_multiple_answers === true,
              points: item.points,
              options: opts,
            };
          });

        if (formattedQuestions.some((q) => !q.id || q.questionType === 'UNKNOWN')) {
          throw new Error('Ada tipe soal yang belum didukung pada kuis ini. Hubungi guru pengampu.');
        }

        const attemptList = allAttempts.filter((item) => String(item.quiz_id) === String(selectedQuiz.id));
        let attempt = attemptList.find((item) => item.status === 'SEDANG_MENGERJAKAN');

        if (!attempt) {
          const finishedAttempt = attemptList.find((item) => item.status === 'SELESAI');
          if (finishedAttempt) {
            if (active) {
              navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(finishedAttempt.id)}`, {
                replace: true,
                state: { quizCourseId, returnTo: quizReturnTo },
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

        attempt = await apiFetch(`/attempts/${encodeURIComponent(attempt.id)}`);
        if (attempt.status === 'SELESAI') {
          if (active) navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(attempt.id)}`, {
            replace: true, state: { quizCourseId, returnTo: quizReturnTo },
          });
          return;
        }

        const savedAnswers = await apiFetch(
          `/academic/answers/attempt/${encodeURIComponent(attempt.id)}`,
        );
        const restored = {};
        (Array.isArray(savedAnswers) ? savedAnswers : []).forEach((ans) => {
          const savedOptionIds = (ans.student_answer_options || []).map((row) => row.option_id);
          const matchedQuestion = formattedQuestions.find(
            (q) => String(q.id) === String(ans.question_id),
          );
          const optionIds = normalizeSelectedOptionIds(matchedQuestion, savedOptionIds);
          const matchedKeys = matchedQuestion?.options
            .filter((opt) => optionIds.some((id) => String(id) === String(opt.id)))
            .map((opt) => opt.key) || [];
          restored[ans.question_id] = {
            optionIds,
            keys: matchedKeys,
            textAnswer: ans.text_answer || '',
          };
        });

        const subjectName = courseSubjectMap.get(String(selectedQuiz.subject_id)) || '';
        const clientDeadline = getClientDeadline(attempt);
        const remainingSeconds = getRemainingQuizSeconds(clientDeadline);

        if (active) {
          setQuizInfo({
            id: selectedQuiz.id,
            title: selectedQuiz.title || 'Kuis',
            subjectName,
            description: selectedQuiz.description || '',
            durationMinutes,
          });
          setQuestions(formattedQuestions);
          setAttemptId(attempt.id);
          setAnswers(restored);
          setCurrentIndex(0);
          setTimeLeft(remainingSeconds);
          setDeadlineAt(clientDeadline);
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
  }, [navigate, quizCourseId, quizReturnTo, searchParams, user?.profile?.class_id]);

  // ── 2. Countdown Timer ───────────────────────────────────────────────────
  useEffect(() => {
    if (loading || loadError || !attemptId || deadlineAt === null) return undefined;
    const syncTimer = () => setTimeLeft(getRemainingQuizSeconds(deadlineAt));
    const interval = window.setInterval(syncTimer, 500);
    document.addEventListener('visibilitychange', syncTimer);
    window.addEventListener('focus', syncTimer);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncTimer);
      window.removeEventListener('focus', syncTimer);
    };
  }, [loading, loadError, attemptId, deadlineAt]);

  useEffect(() => {
    if (loading || loadError || !attemptId) return undefined;
    let active = true;
    let checking = false;
    const syncAttempt = async () => {
      if (checking || submittingRef.current) return;
      checking = true;
      try {
        const latest = await apiFetch(`/attempts/${encodeURIComponent(attemptId)}`);
        if (!active || submittingRef.current) return;
        if (latest?.status === 'SELESAI') {
          navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(attemptId)}`, {
            replace: true,
            state: { quizCourseId, returnTo: quizReturnTo, gradingNotice: 'Waktu habis. Jawaban yang berhasil tersimpan telah dikumpulkan.' },
          });
        } else if (latest?.status === 'SEDANG_MENGERJAKAN') {
          setDeadlineAt(getClientDeadline(latest));
        }
      } catch {
        // Timer tetap berjalan; submit akan dicoba ulang saat koneksi kembali.
      } finally {
        checking = false;
      }
    };
    const interval = window.setInterval(syncAttempt, 15000);
    const syncWhenVisible = () => { if (document.visibilityState === 'visible') syncAttempt(); };
    window.addEventListener('focus', syncAttempt);
    window.addEventListener('online', syncAttempt);
    document.addEventListener('visibilitychange', syncWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', syncAttempt);
      window.removeEventListener('online', syncAttempt);
      document.removeEventListener('visibilitychange', syncWhenVisible);
    };
  }, [loading, loadError, attemptId, navigate, quizCourseId, quizReturnTo]);

  const saveObjectiveAnswer = useCallback((question, answer) => {
    if (!attemptId || !question || question.questionType === 'ESAI') return Promise.resolve();

    const questionId = String(question.id);
    const previousSave = objectiveSaveQueues.current.get(questionId) || Promise.resolve();
    const save = previousSave.catch(() => undefined).then(() => apiFetch('/academic/answers/save', {
      method: 'POST',
      body: JSON.stringify({
        attempt_id: attemptId,
        question_id: question.id,
        option_ids: Array.isArray(answer?.optionIds) ? answer.optionIds : [],
      }),
    }));
    objectiveSaveQueues.current.set(questionId, save);
    const clearQueue = () => {
      if (objectiveSaveQueues.current.get(questionId) === save) {
        objectiveSaveQueues.current.delete(questionId);
      }
    };
    save.then(clearQueue, clearQueue);
    return save;
  }, [attemptId]);

  const saveEssayAnswer = useCallback((question, textAnswer) => {
    if (!attemptId || !question) {
      return Promise.reject(new Error('Sesi kuis belum tersedia untuk menyimpan jawaban esai.'));
    }

    const questionId = String(question.id);
    const previousSave = essaySaveQueues.current.get(questionId) || Promise.resolve();
    const save = previousSave.catch(() => undefined).then(() => apiFetch('/academic/answers/save', {
      method: 'POST',
      body: JSON.stringify({
        attempt_id: attemptId,
        question_id: question.id,
        text_answer: textAnswer,
        option_ids: [],
      }),
    }));
    essaySaveQueues.current.set(questionId, save);
    const clearQueue = () => {
      if (essaySaveQueues.current.get(questionId) === save) {
        essaySaveQueues.current.delete(questionId);
      }
    };
    save.then(clearQueue, clearQueue);
    return save;
  }, [attemptId]);

  const saveEssayAnswerNow = (question, textAnswer) => {
    const questionId = String(question.id);
    const timer = essaySaveTimers.current.get(questionId);
    if (timer) {
      window.clearTimeout(timer);
      essaySaveTimers.current.delete(questionId);
    }
    if (timeLeft <= 0 || isSubmitting) return;
    saveEssayAnswer(question, textAnswer)
      .then(() => {
        if (essayDrafts.current.get(questionId) === textAnswer) setApiNotice(null);
      })
      .catch((err) => setApiNotice(`Jawaban esai belum tersimpan di server: ${err.message}`));
  };

  useEffect(() => () => {
    essaySaveTimers.current.forEach((timer) => window.clearTimeout(timer));
    essaySaveTimers.current.clear();
  }, []);

  // ── 3. Pemilihan Jawaban (Menyimpan secara Realtime via API) ─────────────
  const selectAnswer = async (opt) => {
    if (!currentQuestion || isSubmitting || timeLeft <= 0) return;
    const previousIds = answers[currentQuestion.id]?.optionIds || [];
    const optionIds = getNextSelectedOptionIds(currentQuestion, previousIds, opt.id);
    const nextAnswer = {
      optionIds,
      keys: (currentQuestion.options || [])
        .filter((item) => optionIds.some((id) => String(id) === String(item.id)))
        .map((item) => item.key),
      textAnswer: '',
    };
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
    if (!currentQuestion || isSubmitting || timeLeft <= 0) return;
    const questionId = String(currentQuestion.id);
    essayDrafts.current.set(questionId, value);
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: { ...prev[currentQuestion.id], textAnswer: value },
    }));
    const existingTimer = essaySaveTimers.current.get(questionId);
    if (existingTimer) window.clearTimeout(existingTimer);
    essaySaveTimers.current.set(questionId, window.setTimeout(() => {
      essaySaveTimers.current.delete(questionId);
      saveEssayAnswer(currentQuestion, value)
        .then(() => {
          if (essayDrafts.current.get(questionId) === value) setApiNotice(null);
        })
        .catch((err) => setApiNotice(`Jawaban esai belum tersimpan di server: ${err.message}`));
    }, 500));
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
  const handleFinish = useCallback(async () => {
    if (submittingRef.current || !attemptId) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    const durationUsed = Math.max(0, (quizInfo.durationMinutes * 60) - timeLeft);

    try {
      let expired = deadlineAt !== null && getRemainingQuizSeconds(deadlineAt) === 0;
      const saveResults = expired ? [] : await Promise.allSettled(
        questions.map((q) => {
          const ans = answers[q.id];
          if (q.questionType === 'ESAI') {
            const questionId = String(q.id);
            const timer = essaySaveTimers.current.get(questionId);
            if (timer) {
              window.clearTimeout(timer);
              essaySaveTimers.current.delete(questionId);
            }
            return saveEssayAnswer(q, ans?.textAnswer || '');
          }
          return ans ? saveObjectiveAnswer(q, ans) : Promise.resolve();
        }),
      );
      const failedSave = saveResults.find((result) => result.status === 'rejected');
      if (failedSave) {
        expired = deadlineAt !== null && getRemainingQuizSeconds(deadlineAt) === 0;
        if (!expired) throw failedSave.reason;
      }

      await apiFetch(`/attempts/${encodeURIComponent(attemptId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'SELESAI' }),
      });

      const gradingNotice = expired ? 'Waktu habis. Jawaban yang berhasil tersimpan telah dikumpulkan.' : '';

      navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(attemptId)}`, {
        replace: true,
        state: {
          attemptId,
          quizId: quizInfo.id,
          quizTitle: quizInfo.title,
          quizCourseId,
          returnTo: quizReturnTo,
          answers,
          totalQuestions,
          durationUsed,
          gradingNotice,
        },
      });
    } catch (err) {
      const expired = deadlineAt !== null && getRemainingQuizSeconds(deadlineAt) === 0;
      setApiNotice(expired
        ? 'Waktu habis. Menunggu koneksi untuk memastikan hasil kuis; jawaban yang sudah tersimpan diproses oleh server.'
        : `Kuis gagal dikirim ke server: ${err.message}`);
      if (expired) setAutoSubmitFailed(true);
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [answers, attemptId, deadlineAt, navigate, questions, quizCourseId, quizReturnTo, quizInfo.durationMinutes, quizInfo.id, quizInfo.title, saveEssayAnswer, saveObjectiveAnswer, timeLeft, totalQuestions]);

  // Selesai otomatis saat waktu habis
  useEffect(() => {
    if (!loading && !loadError && attemptId && timeLeft === 0 && !isSubmitting && !autoSubmitFailed) {
      const timeoutId = window.setTimeout(handleFinish, 0);
      return () => window.clearTimeout(timeoutId);
    }
    return undefined;
  }, [timeLeft, loading, loadError, attemptId, isSubmitting, autoSubmitFailed, handleFinish]);

  useEffect(() => {
    if (!autoSubmitFailed) return undefined;
    const retry = () => setAutoSubmitFailed(false);
    const timer = window.setTimeout(retry, 10000);
    window.addEventListener('online', retry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', retry);
    };
  }, [autoSubmitFailed]);

  // ── 5. Status Warna Badge Nomor Soal ─────────────────────────────────────
  const getBadgeStyle = (qId, idx) => {
    if (doubted[qId])
      return idx === currentIndex
        ? 'bg-amber-100 text-amber-700 border border-amber-300 ring-2 ring-amber-300'
        : 'bg-amber-100 text-amber-700 border border-amber-300';
    if (idx === currentIndex)
      return 'bg-[#004d57] text-white ring-2 ring-[#8080c0]';
    const ans = answers[qId];
    if ((Array.isArray(ans?.optionIds) && ans.optionIds.length > 0) || ans?.textAnswer?.trim())
      return 'bg-[#004d57] text-white';
    return 'bg-white text-slate-600 border border-slate-200';
  };

  if (loading) {
    return (
      <div className="bank-soal-page min-h-[60vh] flex flex-col items-center justify-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#000080]" />
        <p className="text-sm font-semibold text-slate-600">Memuat soal kuis...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bank-soal-page max-w-3xl mx-auto rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-bold text-amber-950">Kuis Tidak Dapat Dibuka</h2>
            <p>{loadError}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateToReturn(navigate, location.state, quizCourseId ? `/kelas/detail/${encodeURIComponent(quizCourseId)}?tab=kuis` : '/dashboard-siswa', ['/siswa/mengerjakan-kuis', '/siswa/hasil-akhir'])}
          className="rounded-xl bg-[#004d57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#003c44] transition-colors"
        >
          Kembali
        </button>
      </div>
    );
  }

  if (!currentQuestion) return null;

  // ═════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ═════════════════════════════════════════════════════════════════════════
  return (
    <div className="bank-soal-page flex flex-col lg:flex-row gap-6 max-w-7xl mx-auto">
      {/* ───────── KOLOM KIRI: Area Soal ───────── */}
      <div className="flex-1 space-y-6">
        {/* Notifikasi API jika terjadi kendala sinkronisasi */}
        {apiNotice && (
          <div role="status" className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{apiNotice}</span>
          </div>
        )}

        {/* Mata pelajaran, deskripsi kuis, dan timer */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-800">
              Mata Pelajaran: {quizInfo.subjectName || 'Belum tersedia'}
            </h1>
            <QuizDescription description={quizInfo.description} className="mt-1 text-xs sm:text-sm text-slate-500" />
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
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
                onBlur={(e) => saveEssayAnswerNow(currentQuestion, e.target.value)}
                disabled={isSubmitting || timeLeft <= 0}
                className="w-full rounded-xl border border-slate-200 p-4 text-sm text-slate-800 focus:border-[#000080] focus:outline-none"
                placeholder="Tulis jawaban esai di sini..."
              />
            </div>
          ) : (
            <div className="space-y-3">
              {currentQuestion.options.map((opt) => {
                const optionIds = answers[currentQuestion.id]?.optionIds || [];
                const isSelected = optionIds.some((id) => String(id) === String(opt.id));
                return (
                  <button
                    key={opt.id || opt.key}
                    type="button"
                    disabled={isSubmitting || timeLeft <= 0}
                    onClick={() => selectAnswer(opt)}
                    className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-all ${
                      isSelected
                        ? 'border-[#000080] bg-[#004d57] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#8080c0] hover:bg-[#eaeaf3]'
                    }`}
                  >
                    <span
                      className={`quiz-option-label flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                        isSelected
                          ? 'quiz-option-label-selected bg-white text-[#000080]'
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
        <div className="flex items-center gap-3">
          <div className="flex-1">
            {currentIndex > 0 && (
              <button
                type="button"
                onClick={() => goTo(currentIndex - 1)}
                className="flex items-center gap-2 rounded-xl border border-[#8080c0] px-5 py-2.5 text-sm font-semibold text-[#000080] hover:bg-[#eaeaf3] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
            )}
          </div>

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

          <div className="flex flex-1 justify-end">
            {currentIndex < totalQuestions - 1 && (
              <button
                type="button"
                onClick={() => goTo(currentIndex + 1)}
                className="flex items-center gap-2 rounded-xl bg-[#004d57] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003c44] transition-colors"
              >
                Selanjutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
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
            onClick={() => setShowFinishConfirmation(true)}
            className="w-full rounded-xl border border-[#8080c0] px-4 py-2.5 text-sm font-semibold text-[#000080] hover:bg-[#eaeaf3] transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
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
              <span className="flex h-4 w-4 rounded bg-[#000080]" />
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

      {showFinishConfirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-5"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) {
              setShowFinishConfirmation(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="finish-quiz-title"
            className="w-full max-w-[420px] rounded-2xl bg-white p-7 text-center shadow-xl"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-600">
              !
            </div>
            <h2 id="finish-quiz-title" className="mb-3 text-lg font-bold text-slate-800">
              Selesaikan kuis?
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-slate-500">
              Yakin ingin menyelesaikan kuis? Jawaban tidak dapat diubah lagi setelah ini.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowFinishConfirmation(false)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setShowFinishConfirmation(false);
                  handleFinish();
                }}
                className="rounded-xl bg-[#004d57] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#003c44] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Mengirim...' : 'Ya, Selesaikan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
