import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, Clock3, FileText } from 'lucide-react';
import { apiFetch } from '../../../lib/api';
import QuizDescription from '../../b6/shared/QuizDescription';
import { getCourseQuizAction } from './courseQuizActions';
import { returnNavigationState } from '../../../lib/returnNavigation';

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
    : 'Tanggal tidak tersedia';
};

export default function TabKuisSiswa({ courseId, searchTerm = '' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState({ loading: true, quizzes: [], attempts: [], error: '' });
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [quizzes, attempts] = await Promise.all([
          apiFetch(`/quizzes/course/${encodeURIComponent(courseId)}`, { signal: controller.signal }),
          apiFetch('/attempts', { signal: controller.signal }),
        ]);
        if (!Array.isArray(quizzes) || !Array.isArray(attempts)) throw new Error('Format data kuis tidak valid.');
        if (!controller.signal.aborted) setData({ loading: false, quizzes, attempts, error: '' });
      } catch (error) {
        if (!controller.signal.aborted) {
          setData({ loading: false, quizzes: [], attempts: [], error: error.message || 'Gagal memuat kuis.' });
        }
      }
    };
    load();
    return () => controller.abort();
  }, [courseId, loadAttempt]);

  const retry = () => {
    setData({ loading: true, quizzes: [], attempts: [], error: '' });
    setLoadAttempt((previous) => previous + 1);
  };

  if (data.loading) return <p className="text-[18px] text-[#52627A]">Memuat daftar kuis...</p>;
  if (data.error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-[18px] text-red-700">
        <p>Gagal memuat kuis: {data.error}</p>
        <button type="button" onClick={retry} style={{ fontSize: 18 }} className="mt-3 rounded-lg border border-red-300 px-3 py-2 hover:bg-red-100">Coba lagi</button>
      </div>
    );
  }

  const query = searchTerm.trim().toLocaleLowerCase('id-ID');
  const visibleQuizzes = data.quizzes.filter((quiz) =>
    [quiz.title, quiz.description].filter(Boolean).join(' ').toLocaleLowerCase('id-ID').includes(query)
  );
  if (!visibleQuizzes.length) {
    return <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-[18px] text-slate-500">{data.quizzes.length ? 'Kuis tidak ditemukan. Coba kata pencarian lain.' : 'Belum ada kuis yang dipublikasikan untuk mata pelajaran ini.'}</div>;
  }

  return (
    <section aria-label="Daftar kuis yang dipublikasikan" className="flex w-full flex-col gap-4">
      {visibleQuizzes.map((quiz) => {
        const action = getCourseQuizAction(quiz, data.attempts, now);
        return (
          <article key={quiz.id} style={{ border: '1px solid rgba(0, 0, 128, 0.15)' }} className="rounded-2xl bg-white p-4 shadow-2xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF1FF] text-[#000080]">
                  <ClipboardList aria-hidden="true" size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 style={{ fontSize: 18, fontWeight: 700 }} className="min-w-0 break-words text-[#17242E]">{quiz.title || 'Kuis tanpa judul'}</h2>
                  <QuizDescription description={quiz.description} className="mt-1 text-left text-[18px] text-[#71808D]" />
                  <div style={{ columnGap: 32, rowGap: 8 }} className="mt-2 flex flex-wrap items-center text-[18px] text-[#71808D]">
                    <span style={{ gap: 8 }} className="inline-flex items-center"><FileText aria-hidden="true" size={18} />{Number(quiz.question_count ?? 0)} soal</span>
                    <span style={{ gap: 8 }} className="inline-flex items-center"><Clock3 aria-hidden="true" size={18} />{Number(quiz.duration_minutes) > 0 ? `${quiz.duration_minutes} menit` : 'Durasi —'}</span>
                    <span>Dibuat {formatDate(quiz.created_at)}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={action.type === 'unavailable'}
                onClick={() => {
                  if (action.type === 'result') {
                    navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(action.attemptId)}`, {
                      state: { quizCourseId: courseId, ...returnNavigationState(location) },
                    });
                  }
                  else if (action.type === 'start') {
                    navigate(`/siswa/mengerjakan-kuis?quizId=${encodeURIComponent(quiz.id)}`, {
                      state: { quizCourseId: courseId, ...returnNavigationState(location) },
                    });
                  }
                }}
                style={{ fontSize: 18 }}
                className="ml-[52px] shrink-0 self-start rounded-xl bg-[#000080] px-4 py-2 text-white transition hover:bg-[#000060] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000080] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 sm:ml-0 sm:self-center"
              >
                {action.label}
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
}
