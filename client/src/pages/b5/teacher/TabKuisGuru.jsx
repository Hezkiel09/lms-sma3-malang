import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, Clock3, FileText } from 'lucide-react';
import { b5Fetch } from '../../../lib/api';
import { b6ApiFetch } from '../../b6/shared/b6-api';
import QuizDescription from '../../b6/shared/QuizDescription';
import { getPublishedCourseQuizzes } from './courseQuizzes';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const formatDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
    : 'Tanggal tidak tersedia';
};

export default function TabKuisGuru({ courseId, searchTerm = '' }) {
  const navigate = useNavigate();
  const [data, setData] = useState({ loading: true, course: null, quizzes: [], error: '' });
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        if (!courseId) throw new Error('Course tidak ditemukan.');
        const [courseResponse, quizzes] = await Promise.all([
          b5Fetch(`${API_BASE_URL}/api/v1/b5/teacher/courses`, { signal: controller.signal }),
          b6ApiFetch('/quizzes', { signal: controller.signal }),
        ]);
        const courseResult = await courseResponse.json();
        if (!courseResponse.ok || !courseResult.success || !Array.isArray(courseResult.data)) {
          throw new Error(courseResult.message || 'Gagal memuat data course.');
        }
        const course = courseResult.data.find((item) => String(item.id) === String(courseId));
        if (!course) throw new Error('Course tidak ditemukan atau tidak tersedia untuk akun ini.');
        if (!course.class_id || !course.subject_id || !course.teacher_id) {
          throw new Error('Data kelas, mata pelajaran, atau guru pada course belum lengkap.');
        }
        if (!Array.isArray(quizzes)) throw new Error('Format data kuis tidak valid.');
        if (!controller.signal.aborted) {
          setData({ loading: false, course, quizzes: getPublishedCourseQuizzes(quizzes, course), error: '' });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setData({ loading: false, course: null, quizzes: [], error: error.message || 'Gagal memuat kuis.' });
        }
      }
    };
    load();
    return () => controller.abort();
  }, [courseId, loadAttempt]);

  const retry = () => {
    setData({ loading: true, course: null, quizzes: [], error: '' });
    setLoadAttempt((previous) => previous + 1);
  };

  if (data.loading) return <p className="text-[18px] text-[#52627A]">Memuat daftar kuis...</p>;
  if (data.error) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-[18px] text-red-700">
        <p>Gagal memuat kuis: {data.error}</p>
        <button type="button" onClick={retry} style={{ fontSize: 18 }} className="mt-3 rounded-lg border border-red-300 px-3 py-2 hover:bg-red-100">
          Coba lagi
        </button>
      </div>
    );
  }

  const query = searchTerm.trim().toLocaleLowerCase('id-ID');
  const visibleQuizzes = data.quizzes.filter((quiz) =>
    [quiz.title, quiz.description].filter(Boolean).join(' ').toLocaleLowerCase('id-ID').includes(query)
  );

  if (visibleQuizzes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-[18px] text-slate-500">
        {data.quizzes.length ? 'Kuis tidak ditemukan. Coba kata pencarian lain.' : 'Belum ada kuis yang dipublikasikan untuk kelas dan mata pelajaran ini.'}
      </div>
    );
  }

  return (
    <section aria-label="Daftar kuis yang dipublikasikan" className="flex w-full flex-col gap-4">
      {visibleQuizzes.map((quiz) => (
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
              onClick={() => navigate(`/b6/rekap-nilai?quizId=${encodeURIComponent(quiz.id)}`, { state: { quizId: quiz.id } })}
              style={{ fontSize: 18 }}
              className="ml-[52px] shrink-0 self-start rounded-xl bg-[#000080] px-4 py-2 text-white transition hover:bg-[#000060] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000080] sm:ml-0 sm:self-center"
            >
              Lihat Hasil
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
