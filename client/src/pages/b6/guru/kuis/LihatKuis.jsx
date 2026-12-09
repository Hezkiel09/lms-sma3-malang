import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronRight,
  Clock3,
  FileText,
  Search,
} from 'lucide-react';
import '../../shared/BankSoal.css';
import { b6ApiFetch } from '../../shared/b6-api';
import { getClassLabel, getClassLevel } from '../../shared/b6-utils';
import QuizDescription from '../../shared/QuizDescription';
import { getReturnTarget, navigateToReturn } from '../../../../lib/returnNavigation';

const statusTabs = [
  { id: 'all', label: 'Semua' },
  { id: 'published', label: 'Dipublikasikan' },
  { id: 'draft', label: 'Draf' },
];

const formatDate = (value) => {
  if (!value) return 'Tanggal tidak tersedia';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Tanggal tidak tersedia';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

const isPublished = (quiz) => String(quiz.status || '').toUpperCase() === 'PUBLISHED';

export default function LihatKuisPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const quizContext = location.state?.quizContext;
  const [quizzes, setQuizzes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [metadataWarning, setMetadataWarning] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      b6ApiFetch('/quizzes'),
      b6ApiFetch('/master/classes'),
      b6ApiFetch('/master/academic/subjects'),
    ])
      .then(([quizResult, classResult, subjectResult]) => {
        if (!active) return;
        if (quizResult.status === 'rejected') throw quizResult.reason;
        setQuizzes(Array.isArray(quizResult.value) ? quizResult.value : []);
        setClasses(classResult.status === 'fulfilled' && Array.isArray(classResult.value)
          ? classResult.value
          : []);
        setSubjects(subjectResult.status === 'fulfilled' && Array.isArray(subjectResult.value)
          ? subjectResult.value
          : []);
        const metadataErrors = [
          classResult.status === 'rejected' && `data kelas: ${classResult.reason.message}`,
          subjectResult.status === 'rejected' && `mata pelajaran: ${subjectResult.reason.message}`,
        ].filter(Boolean);
        if (metadataErrors.length) {
          setMetadataWarning(`Kuis berhasil dimuat, tetapi ${metadataErrors.join(' dan ')} gagal dimuat.`);
        }
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const retryLoad = () => {
    setIsLoading(true);
    setErrorMessage('');
    setMetadataWarning('');
    setLoadAttempt((attempt) => attempt + 1);
  };

  const quizCards = useMemo(() => {
    const classNames = new Map(classes.map((item) => [String(item.id), item.name]));
    const subjectNames = new Map(subjects.map((item) => [String(item.id), item.name]));

    return quizzes
      .filter((quiz) => (
        (!quizContext?.classId || String(quiz.class_id) === String(quizContext.classId))
        && (!quizContext?.subjectId || String(quiz.subject_id) === String(quizContext.subjectId))
      ))
      .map((quiz) => ({
      ...quiz,
      published: isPublished(quiz),
      className: classNames.get(String(quiz.class_id)) || quiz.class_name || '',
      subjectName: subjectNames.get(String(quiz.subject_id)) || quiz.subject_name || '',
      questionCount: Number(quiz.question_count ?? quiz.quiz_questions?.length ?? 0),
      }));
  }, [quizzes, classes, subjects, quizContext]);

  const selectedClass = classes.find(
    (item) => String(item.id) === String(quizContext?.classId),
  );
  const selectedClassName = selectedClass?.name || quizContext?.className;
  const selectedClassLevel = selectedClass?.level
    || quizContext?.classLevel
    || (selectedClassName ? getClassLevel(selectedClassName) : '—');
  const selectedSubjectName = subjects.find(
    (item) => String(item.id) === String(quizContext?.subjectId),
  )?.name || quizContext?.subjectName;
  const pageTitle = quizContext?.classId && quizContext?.subjectId
    ? `Kuis ${getClassLabel(selectedClassName || 'Kelas belum ditentukan')} / ${selectedSubjectName || 'Mata Pelajaran'}`
    : 'Kuis Saya';

  const publishedCount = quizCards.filter((quiz) => quiz.published).length;
  const draftCount = quizCards.length - publishedCount;
  const filteredQuizzes = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('id-ID');
    return quizCards.filter((quiz) => {
      const matchesTab = activeTab === 'all'
        || (activeTab === 'published' && quiz.published)
        || (activeTab === 'draft' && !quiz.published);
      const searchableText = [
        quiz.title,
        quiz.description,
        quiz.subjectName,
        quiz.className,
      ].filter(Boolean).join(' ').toLocaleLowerCase('id-ID');
      return matchesTab && searchableText.includes(query);
    });
  }, [quizCards, activeTab, searchQuery]);

  const openQuizEditor = (quiz) => {
    navigate('/b6/buat-kuis', {
      state: {
        quizId: quiz.id,
        classId: quiz.class_id || quizContext?.classId,
        className: quiz.className || selectedClassName,
        classLevel: selectedClassLevel,
        subjectId: quiz.subject_id || quizContext?.subjectId,
        subjectName: quiz.subjectName || selectedSubjectName,
        teacherId: quiz.teacher_id || quizContext?.teacherId,
        bankId: quizContext?.bankId || null,
        materi: quizContext?.materi || null,
        returnKelas: quizContext?.returnKelas || null,
      },
    });
  };

  const createQuiz = () => {
    if (!quizContext?.classId || !quizContext.subjectId || !quizContext.teacherId) {
      navigate('/b6/bank-soal');
      return;
    }

    sessionStorage.removeItem('b6.currentQuizId');
    if (quizContext.bankId) {
      sessionStorage.setItem('b6.currentQuizBankId', String(quizContext.bankId));
    } else {
      sessionStorage.removeItem('b6.currentQuizBankId');
    }
    navigate('/b6/buat-kuis', {
      state: {
        startNewQuiz: true,
        ...quizContext,
      },
    });
  };

  const handleBack = () => {
    if (getReturnTarget(location.state, [location.pathname])) {
      navigateToReturn(navigate, location.state, '/b6/bank-soal', [location.pathname]);
      return;
    }
    if (!quizContext?.classId) {
      navigate('/b6/bank-soal');
      return;
    }

    const restoredClassName = selectedClassName || quizContext.className;
    const restoredKelas = quizContext.returnKelas || {
      id: quizContext.classId,
      classId: quizContext.classId,
      romawi: selectedClassLevel,
      nama: restoredClassName || 'Kelas belum ditentukan',
      jumlahMapel: 1,
      materiPreview: quizContext.materi || '',
      totalSoal: 0,
      mapelList: [],
    };

    navigate('/b6/bank-soal', {
      state: {
        restoreStep: 2,
        restoreKelas: restoredKelas,
      },
    });
  };

  return (
    <div className="bank-soal-page mx-auto max-w-6xl space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-2 text-xs text-slate-500">
            <button type="button" onClick={() => navigate('/b6/beranda')} className="hover:text-[#005b64]">
              Beranda
            </button>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
            <span className="font-semibold text-[#005b64]" aria-current="page">Lihat Kuis</span>
          </nav>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">{pageTitle}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola kuis dan lihat hasil pengerjaan siswa.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleBack}
            className="rounded-xl bg-[#e6f7f8] px-5 py-2.5 text-xs font-semibold text-[#005b64] transition-colors hover:bg-[#d5f0f2] sm:text-sm"
          >
            Kembali
          </button>
          <button
            type="button"
            onClick={createQuiz}
            className="inline-flex items-center justify-center rounded-xl bg-[#005b64] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#004750] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005b64]"
          >
            Buat Kuis
          </button>
        </div>
      </header>

      <section aria-label="Cari dan filter kuis" className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <span className="sr-only">Cari kuis atau materi</span>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari judul kuis atau materi..."
              className="w-full rounded-full border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-[#008994] focus:ring-2 focus:ring-[#008994]/15"
            />
          </label>
        </div>
        <div className="flex gap-2 border-b border-slate-200" role="tablist" aria-label="Status kuis">
          {statusTabs.map((tab) => {
            const count = tab.id === 'all'
              ? quizCards.length
              : tab.id === 'published' ? publishedCount : draftCount;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-t-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-[#e6f7f8] text-[#005b64]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Gagal memuat data kuis: {errorMessage}
          <button
            type="button"
            onClick={retryLoad}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Coba lagi
          </button>
        </div>
      )}
      {metadataWarning && (
        <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {metadataWarning}
        </div>
      )}

      {isLoading ? (
        <div role="status" className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Memuat kuis...
        </div>
      ) : !errorMessage && filteredQuizzes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
          <BookOpen aria-hidden="true" className="mx-auto h-8 w-8 text-slate-300" />
          <h2 className="mt-3 text-sm font-semibold text-slate-700">
            {quizCards.length ? 'Kuis tidak ditemukan' : 'Belum ada kuis'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {quizCards.length
              ? 'Ubah kata pencarian atau filter untuk melihat kuis lainnya.'
              : 'Kuis yang Anda buat akan muncul di halaman ini.'}
          </p>
        </div>
      ) : !isLoading && !errorMessage ? (
        <>
          <section aria-label="Daftar kuis" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredQuizzes.map((quiz) => (
              <article key={quiz.id} className="flex min-h-52 flex-col rounded-xl border border-[#b8e4e9] bg-white p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className={`quiz-status-badge rounded px-2 py-1 text-[10px] font-semibold ${
                    quiz.published ? 'bg-[#e6f7f8] text-[#00788a]' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {quiz.published ? 'Dipublikasikan' : 'Draf'}
                  </span>
                  <span className="truncate text-[11px] font-semibold text-slate-600">
                    {quiz.className
                      ? getClassLabel(quiz.className)
                      : 'Kelas belum ditentukan'}
                  </span>
                </div>

                <h2 className="line-clamp-2 min-h-10 text-sm font-bold leading-5 text-slate-800">
                  {quiz.title || 'Kuis tanpa judul'}
                </h2>
                <p className="mt-1 truncate text-xs text-slate-600">
                  {quiz.subjectName || 'Mata pelajaran belum ditentukan'}
                </p>
                <QuizDescription description={quiz.description} className="mt-1 text-xs text-slate-600" />

                <div className="mt-3 flex items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                    {quiz.questionCount} soal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
                    {Number(quiz.duration_minutes) > 0 ? `${quiz.duration_minutes} menit` : 'Durasi —'}
                  </span>
                </div>

                <p className="mt-4 text-[11px] text-slate-600">
                  {quiz.published ? 'Dipublikasikan' : 'Diperbarui'} {formatDate(quiz.updated_at || quiz.created_at)}
                </p>

                <div className="mt-auto flex gap-2 pt-5">
                  {quiz.published && (
                    <button
                      type="button"
                      onClick={() => openQuizEditor(quiz)}
                      className="flex-1 rounded-xl bg-[#005b64] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#004750] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005b64]"
                    >
                      Edit Kuis
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (quiz.published
                      ? navigate(`/b6/rekap-nilai?quizId=${encodeURIComponent(quiz.id)}`, { state: { quizId: quiz.id } })
                      : openQuizEditor(quiz))}
                    className={`flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#005b64] ${
                      quiz.published
                        ? 'quiz-results-button border border-[#b8e4e9] bg-[#e8f7f9] text-[#005b64] hover:bg-[#d7f0f3]'
                        : 'bg-[#005b64] text-white hover:bg-[#004750]'
                    }`}
                  >
                    {quiz.published ? 'Lihat Hasil' : 'Lanjutkan Edit'}
                  </button>
                </div>
              </article>
            ))}
          </section>
          <p className="text-xs text-slate-500">
            Menampilkan {filteredQuizzes.length} dari {quizCards.length} kuis
          </p>
        </>
      ) : null}
    </div>
  );
}
