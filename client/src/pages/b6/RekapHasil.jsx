import { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Check,
  ChevronRight,
  Download,
  FileText,
  Clock,
  Search,
  ChevronDown,
  X,
} from 'lucide-react';
import { b6ApiFetch } from './b6-api';
import { useFeedback } from '../../components/ui/feedback';
import { getQuestionTypeLabel } from './b6-utils';

const toCsvCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
const getCourseClass = (course) => {
  const value = course.class || course.classes;
  return Array.isArray(value) ? value[0] : value;
};
const getCourseSubject = (course) => {
  const value = course.subject || course.subjects;
  return Array.isArray(value) ? value[0] : value;
};

export default function RekapHasilPage() {
  const location = useLocation();
  const showFeedback = useFeedback();
  // Filters & Search
  const [selectedAsesmen, setSelectedAsesmen] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('all');
  const [selectedSubject, setSelectedSubject] = useState('all');
  const [selectedSemester, setSelectedSemester] = useState('Ganjil 2026/2027');
  const [quizzes, setQuizzes] = useState([]);
  const [quizDetail, setQuizDetail] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [attemptsQuizId, setAttemptsQuizId] = useState('');
  const [students, setStudents] = useState([]);
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [filterPengerjaan, setFilterPengerjaan] = useState('Semua status');
  const [filterStatusPenilaian, setFilterStatusPenilaian] = useState('Semua status');
  const [isPublishingResults, setIsPublishingResults] = useState(false);

  // Selected student for detail modal
  const [selectedSiswa, setSelectedSiswa] = useState(null);
  const [studentQuestionDetails, setStudentQuestionDetails] = useState([]);
  const [isLoadingStudentDetails, setIsLoadingStudentDetails] = useState(false);
  const [studentDetailsError, setStudentDetailsError] = useState('');
  const [isEssayGrading, setIsEssayGrading] = useState(false);
  const [essayScores, setEssayScores] = useState({});
  const [isSavingEssayGrades, setIsSavingEssayGrades] = useState(false);
  const [essayGradeError, setEssayGradeError] = useState('');
  const studentDetailsRequestId = useRef(0);
  const requestedQuizId = useMemo(() => String(
    location.state?.quizId || new URLSearchParams(location.search).get('quizId') || '',
  ), [location.search, location.state]);

  const authorizedClasses = useMemo(() => {
    const classById = new Map();
    courses.forEach((course) => {
      const classItem = getCourseClass(course);
      if (classItem?.id) classById.set(String(classItem.id), classItem);
    });
    return [...classById.values()].sort((first, second) => String(first.name || '').localeCompare(second.name || '', 'id-ID'));
  }, [courses]);

  const availableSubjects = useMemo(() => {
    const subjectById = new Map();
    courses.forEach((course) => {
      if (selectedKelas !== 'all' && String(course.class_id) !== selectedKelas) return;
      const subject = getCourseSubject(course);
      if (subject?.id) subjectById.set(String(subject.id), subject);
    });
    return [...subjectById.values()].sort((first, second) => String(first.name || '').localeCompare(second.name || '', 'id-ID'));
  }, [courses, selectedKelas]);

  const visibleQuizzes = useMemo(() => quizzes.filter((quiz) => (
    (selectedKelas === 'all' || String(quiz.class_id) === selectedKelas)
    && (selectedSubject === 'all' || String(quiz.subject_id) === selectedSubject)
  )), [quizzes, selectedKelas, selectedSubject]);

  const selectedQuiz = (String(quizDetail?.id) === selectedAsesmen ? quizDetail : null)
    || visibleQuizzes.find((quiz) => String(quiz.id) === selectedAsesmen)
    || null;

  useEffect(() => {
    let active = true;
    Promise.all([
      b6ApiFetch('/attempts/recap/quizzes'),
      b6ApiFetch('/master/courses'),
    ])
      .then(([quizData, courseData]) => {
        if (!active) return;
        const quizList = Array.isArray(quizData) ? quizData : [];
        setQuizzes(quizList);
        setCourses(Array.isArray(courseData) ? courseData : []);
        const requestedQuiz = quizList.find((quiz) => String(quiz.id) === requestedQuizId);
        if (requestedQuiz) {
          setSelectedAsesmen(String(requestedQuiz.id));
          setSelectedKelas(String(requestedQuiz.class_id));
          setSelectedSubject(String(requestedQuiz.subject_id));
        } else {
          setSelectedAsesmen('');
          setSelectedKelas('all');
          setSelectedSubject('all');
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
  }, [requestedQuizId]);

  useEffect(() => {
    if (!selectedAsesmen) {
      return undefined;
    }

    let active = true;
    Promise.all([
      b6ApiFetch(`/quizzes/${encodeURIComponent(selectedAsesmen)}`),
      b6ApiFetch(`/attempts/recap?quiz_id=${encodeURIComponent(selectedAsesmen)}`),
    ])
      .then(([quizData, attemptData]) => {
        if (!active) return;
        setQuizDetail(quizData);
        setAttempts(Array.isArray(attemptData?.attempts) ? attemptData.attempts : []);
        setStudents(Array.isArray(attemptData?.students) ? attemptData.students : []);
        setAttemptsQuizId(selectedAsesmen);
        setSelectedSemester(quizData.academic_term || 'Ganjil 2026/2027');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });

    return () => {
      active = false;
    };
  }, [selectedAsesmen]);

  useEffect(() => {
    if (!selectedAsesmen) return undefined;
    let active = true;
    let isRefreshing = false;

    const refreshRecap = async () => {
      if (isRefreshing) return;
      isRefreshing = true;
      try {
        const attemptData = await b6ApiFetch(
          `/attempts/recap?quiz_id=${encodeURIComponent(selectedAsesmen)}`,
        );
        if (!active) return;
        setAttempts(Array.isArray(attemptData?.attempts) ? attemptData.attempts : []);
        setStudents(Array.isArray(attemptData?.students) ? attemptData.students : []);
        setAttemptsQuizId(selectedAsesmen);
      } catch (error) {
        if (active) setErrorMessage(error.message);
      } finally {
        isRefreshing = false;
      }
    };

    const intervalId = window.setInterval(refreshRecap, 15000);
    window.addEventListener('focus', refreshRecap);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refreshRecap);
    };
  }, [selectedAsesmen]);

  const classFilter = selectedKelas;
  const selectedAttempts = useMemo(
    () => String(attemptsQuizId) === selectedAsesmen ? attempts : [],
    [attempts, attemptsQuizId, selectedAsesmen],
  );

  const studentRows = useMemo(() => {
    if (!selectedQuiz) return [];
    const attemptsByStudent = new Map();
    selectedAttempts.forEach((attempt) => {
      if (!attemptsByStudent.has(String(attempt.student_id))) {
        attemptsByStudent.set(String(attempt.student_id), attempt);
      }
    });
    const studentsById = new Map();
    students.forEach((student) => {
      const studentId = String(student.id);
      const hasAttempt = attemptsByStudent.has(studentId);
      const classId = student.class_id || student.classes?.id;
      if (!hasAttempt && classFilter !== 'all' && String(classId) !== classFilter) return;
      if (!hasAttempt && selectedQuiz.class_id && String(classId) !== String(selectedQuiz.class_id)) return;
      studentsById.set(studentId, student);
    });
    selectedAttempts.forEach((attempt) => {
      const studentId = String(attempt.student_id);
      if (studentsById.has(studentId)) return;
      studentsById.set(studentId, {
        ...(attempt.student || {}),
        id: attempt.student?.id || attempt.student_id,
        name: attempt.student?.name || 'Siswa',
      });
    });

    return [...studentsById.values()].map((student, index) => {
      const attempt = attemptsByStudent.get(String(student.id));
      const normalizedStatus = String(attempt?.status || '').toUpperCase();
      const isComplete = ['SELESAI', 'COMPLETED', 'SUBMITTED'].includes(normalizedStatus);
      const rawScore = attempt?.total_score;
      const score = rawScore === null || rawScore === undefined || rawScore === ''
        ? null
        : Number(rawScore);
      const validScore = Number.isFinite(score) ? score : null;
      const pengerjaan = isComplete ? 'Selesai'
        : attempt ? 'Mengerjakan' : 'Belum mulai';
      const startedAt = attempt?.started_at ? new Date(attempt.started_at).getTime() : null;
      const finishedAt = attempt?.submitted_at ? new Date(attempt.submitted_at).getTime() : null;
      const elapsedMinutes = startedAt && finishedAt && finishedAt >= startedAt
        ? Math.round((finishedAt - startedAt) / 60000)
        : null;
      const className = student.classes?.name
        || authorizedClasses.find((item) => String(item.id) === String(student.class_id || student.classes?.id))?.name;
      const nis = student.nis || student.id;
      const passingGrade = Number(selectedQuiz?.passing_grade ?? 75);
      const pencapaianKkm = validScore === null
        ? ''
        : validScore >= passingGrade ? 'Mencapai KKM' : 'Belum mencapai KKM';
      const publishedAt = Date.parse(selectedQuiz?.results_published_at || '');
      const submittedAt = Date.parse(attempt?.submitted_at || '');
      const isResultPublished = validScore !== null
        && Number.isFinite(publishedAt)
        && Number.isFinite(submittedAt)
        && submittedAt <= publishedAt;
      const statusPenilaian = validScore === null
        ? isComplete && attempt?.has_manual_questions ? 'Menunggu penilaian' : 'Belum dinilai'
        : isResultPublished ? 'Telah dipublikasikan' : 'Telah ternilai';

      return {
        no: String(index + 1).padStart(2, '0'),
        studentId: student.id,
        attemptId: attempt?.id,
        nama: student.name || 'Siswa',
        kode: `${nis}${className ? ` • ${className}` : ''}`,
        nilai: validScore ?? '—',
        benar: isComplete && validScore !== null ? attempt?.correct_count ?? 0 : '—',
        salah: isComplete && validScore !== null ? attempt?.incorrect_count ?? 0 : '—',
        submittedAt: attempt?.submitted_at || null,
        waktu: elapsedMinutes === null ? '—' : `${elapsedMinutes} mnt`,
        pengerjaan,
        pendingEssayCount: attempt?.pending_essay_count || 0,
        pencapaianKkm,
        statusPenilaian,
      };
    });
  }, [students, authorizedClasses, selectedAttempts, selectedQuiz, classFilter]);

  const filteredStudents = useMemo(() => studentRows.filter((item) => {
    const matchSearch = item.nama.toLowerCase().includes(searchQuery.toLowerCase())
      || item.kode.toLowerCase().includes(searchQuery.toLowerCase());
    const matchPengerjaan = filterPengerjaan === 'Semua status'
      || item.pengerjaan === filterPengerjaan;
    const matchStatusPenilaian = filterStatusPenilaian === 'Semua status'
      || item.statusPenilaian === filterStatusPenilaian;
    return matchSearch && matchPengerjaan && matchStatusPenilaian;
  }), [studentRows, searchQuery, filterPengerjaan, filterStatusPenilaian]);

  const handleOpenStudentDetails = async (student, gradeEssays = false) => {
    const requestId = studentDetailsRequestId.current + 1;
    studentDetailsRequestId.current = requestId;
    setSelectedSiswa(student);
    setStudentQuestionDetails([]);
    setStudentDetailsError('');
    setEssayGradeError('');
    setIsEssayGrading(gradeEssays);
    setEssayScores({});
    setIsLoadingStudentDetails(Boolean(student.attemptId));
    if (!student.attemptId) return;

    try {
      const detail = await b6ApiFetch(
        `/attempts/${encodeURIComponent(student.attemptId)}/recap`,
      );
      if (studentDetailsRequestId.current !== requestId) return;
      const questions = Array.isArray(detail?.questions) ? detail.questions : [];
      setStudentQuestionDetails(questions);
      setEssayScores(Object.fromEntries(
        questions
          .filter((question) => getQuestionTypeLabel(question.question_type) === 'Esai')
          .map((question) => [
            String(question.question_id),
            question.answer?.score == null ? '' : String(question.answer.score),
          ]),
      ));
    } catch (error) {
      if (studentDetailsRequestId.current === requestId) {
        setStudentDetailsError(error.message);
      }
    } finally {
      if (studentDetailsRequestId.current === requestId) {
        setIsLoadingStudentDetails(false);
      }
    }
  };

  const closeStudentDetails = () => {
    studentDetailsRequestId.current += 1;
    setSelectedSiswa(null);
    setIsLoadingStudentDetails(false);
    setIsEssayGrading(false);
    setEssayGradeError('');
  };

  const essayQuestionsInDetails = studentQuestionDetails.filter(
    (question) => getQuestionTypeLabel(question.question_type) === 'Esai',
  );
  const questionsShownInModal = isEssayGrading
    ? essayQuestionsInDetails
    : studentQuestionDetails;

  const saveManualEssayGrades = async () => {
    if (!selectedSiswa?.attemptId || isSavingEssayGrades) return;
    const essayQuestions = studentQuestionDetails.filter(
      (question) => getQuestionTypeLabel(question.question_type) === 'Esai',
    );
    const grades = essayQuestions.map((question) => ({
      question_id: question.question_id,
      score: essayScores[String(question.question_id)],
    }));
    const invalidQuestion = essayQuestions.find((question) => {
      const rawScore = essayScores[String(question.question_id)];
      const score = Number(rawScore);
      return rawScore === '' || !Number.isFinite(score) || score < 0 || score > Number(question.points);
    });
    if (invalidQuestion) {
      setEssayGradeError(
        `Isi nilai soal esai ${invalidQuestion.question_order} antara 0 sampai ${invalidQuestion.points}.`,
      );
      return;
    }

    setIsSavingEssayGrades(true);
    setEssayGradeError('');
    try {
      await b6ApiFetch(
        `/attempts/${encodeURIComponent(selectedSiswa.attemptId)}/grade-manual`,
        {
          method: 'POST',
          body: JSON.stringify({ grades }),
        },
      );
      closeStudentDetails();
      try {
        const recap = await b6ApiFetch(
          `/attempts/recap?quiz_id=${encodeURIComponent(selectedAsesmen)}`,
        );
        setAttempts(Array.isArray(recap?.attempts) ? recap.attempts : []);
        setStudents(Array.isArray(recap?.students) ? recap.students : []);
        setAttemptsQuizId(selectedAsesmen);
        showFeedback('Nilai esai berhasil disimpan dan rekap siswa diperbarui.', 'success');
      } catch (error) {
        setErrorMessage(
          `Nilai esai berhasil disimpan, tetapi rekap gagal diperbarui: ${error.message}`,
        );
      }
    } catch (error) {
      setEssayGradeError(error.message);
    } finally {
      setIsSavingEssayGrades(false);
    }
  };

  const scoredStudents = studentRows.filter((student) => typeof student.nilai === 'number');
  const completedStudents = studentRows.filter((student) => student.pengerjaan === 'Selesai');
  const passingStudents = scoredStudents.filter((student) => student.pencapaianKkm === 'Mencapai KKM');
  const canPublishResults = completedStudents.length > 0
    && completedStudents.every((student) => typeof student.nilai === 'number');
  const resultsPublishedAt = Date.parse(selectedQuiz?.results_published_at || '');
  const resultsPublished = Number.isFinite(resultsPublishedAt)
    && completedStudents.length > 0
    && completedStudents.every((student) => (
      typeof student.nilai === 'number'
      && Number.isFinite(Date.parse(student.submittedAt || ''))
      && Date.parse(student.submittedAt) <= resultsPublishedAt
    ));
  const averageScore = scoredStudents.length
    ? (scoredStudents.reduce((total, student) => total + student.nilai, 0) / scoredStudents.length).toFixed(1)
    : '—';
  const passRate = scoredStudents.length
    ? Math.round((passingStudents.length / scoredStudents.length) * 100)
    : null;
  const scoreDistribution = [
    { rentang: '0–59', min: 0, max: 59 },
    { rentang: '60–74', min: 60, max: 74 },
    { rentang: '75–89', min: 75, max: 89 },
    { rentang: '90–100', min: 90, max: 100 },
  ].map((range) => ({
    ...range,
    jumlah: scoredStudents.filter((student) => student.nilai >= range.min && student.nilai <= range.max).length,
  }));
  const maxDistribution = Math.max(...scoreDistribution.map((item) => item.jumlah));
  const chartScaleMaximum = Math.max(5, Math.ceil(maxDistribution / 5) * 5);
  const chartGridLines = Array.from({ length: 6 }, (_, index) => (
    Math.round(chartScaleMaximum * (5 - index) / 5)
  ));
  const distribution = scoreDistribution.map((item) => ({
    ...item,
    height: `${(item.jumlah / chartScaleMaximum) * 100}%`,
  }));
  const scoreValues = scoredStudents.map((student) => student.nilai);
  const passingGrade = Number(selectedQuiz?.passing_grade ?? 75);
  const startDate = selectedQuiz?.start_at
    ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(selectedQuiz.start_at))
    : '—';
  const startTime = selectedQuiz?.start_at
    ? new Intl.DateTimeFormat('id-ID', { timeStyle: 'short' }).format(new Date(selectedQuiz.start_at))
    : '—';
  const quizStatus = selectedQuiz?.status || '—';

  const handleExport = () => {
    const exportRows = [
      ['Nama Kuis', selectedQuiz?.title || 'Rekap Hasil'],
      ['Semester', selectedQuiz?.academic_term || selectedSemester],
      [],
      ['No.', 'Nama Siswa', 'NIS / Kelas', 'Nilai', 'Benar', 'Salah', 'Waktu', 'Pengerjaan', 'Status Penilaian', 'Pencapaian KKM'],
      ...filteredStudents.map((student) => [
        student.no,
        student.nama,
        student.kode,
        typeof student.nilai === 'number' ? student.nilai : '',
        typeof student.benar === 'number' ? student.benar : '',
        typeof student.salah === 'number' ? student.salah : '',
        student.waktu === '—' ? '' : student.waktu,
        student.pengerjaan,
        student.statusPenilaian,
        student.pencapaianKkm,
      ]),
    ];
    const csv = `\uFEFF${exportRows.map((row) => row.map(toCsvCell).join(',')).join('\r\n')}`;
    const downloadUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    const fileName = String(selectedQuiz?.title || 'rekap-hasil')
      .trim()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '') || 'rekap-hasil';

    link.href = downloadUrl;
    link.download = `${fileName}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);
    showFeedback('Rekap hasil berhasil diekspor dalam format CSV.', 'success');
  };

  const handlePublishResults = async () => {
    if (!selectedQuiz || !canPublishResults || resultsPublished || isPublishingResults) return;
    setIsPublishingResults(true);
    setErrorMessage('');
    try {
      const publishedQuiz = await b6ApiFetch(
        `/quizzes/${encodeURIComponent(selectedQuiz.id)}/publish-results`,
        { method: 'PATCH' },
      );
      if (!publishedQuiz?.results_published_at) {
        throw new Error('Server belum mengonfirmasi publikasi nilai.');
      }
      setQuizDetail((current) => {
        const currentQuiz = current && String(current.id) === String(publishedQuiz.id)
          ? current
          : selectedQuiz;
        return {
          ...currentQuiz,
          ...publishedQuiz,
          quiz_questions: currentQuiz?.quiz_questions || [],
        };
      });
      setQuizzes((current) => current.map((quiz) => (
        String(quiz.id) === String(publishedQuiz.id) ? { ...quiz, ...publishedQuiz } : quiz
      )));
      showFeedback('Nilai kuis berhasil dipublikasikan untuk seluruh siswa.', 'success');
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setIsPublishingResults(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link to="/b6/beranda" className="hover:text-slate-600 transition-colors">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <Link to="/b6/lihat-kuis" className="hover:text-slate-600 transition-colors">
          Kuis
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="text-[#005b64] font-semibold">Rekap Hasil</span>
      </nav>

      {/* 2. Page Header & Action */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            Rekap Hasil
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Pantau capaian belajar dan tentukan tindak lanjut untuk siswa.
          </p>
        </div>

        <div>
          <button
            type="button"
            onClick={handleExport}
            disabled={!selectedQuiz}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#004d57] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#003c44] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Rekap</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {errorMessage}
        </div>
      )}
      {/* 3. Filter Card & Metadata Kuis */}
      <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        {/* Dropdowns Row */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Nama Kuis */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Nama Kuis
            </label>
            <div className="relative">
              <select
                value={selectedAsesmen}
                onChange={(e) => {
                  const quiz = quizzes.find((item) => String(item.id) === e.target.value);
                  setSelectedAsesmen(e.target.value);
                  if (quiz) {
                    setSelectedKelas(String(quiz.class_id));
                    setSelectedSubject(String(quiz.subject_id));
                  }
                  setErrorMessage('');
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-8 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#004d57] focus:outline-none"
              >
                <option value="">Pilih Nama Kuis</option>
                {visibleQuizzes.map((quiz) => (
                  <option key={quiz.id} value={quiz.id}>{quiz.title}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Kelas */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Kelas
            </label>
            <div className="relative">
              <select
                value={selectedKelas}
                onChange={(e) => {
                  setSelectedKelas(e.target.value);
                  setSelectedSubject('all');
                  setSelectedAsesmen('');
                  setErrorMessage('');
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-8 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#004d57] focus:outline-none"
              >
                <option value="all">Semua kelas</option>
                {authorizedClasses.map((classItem) => (
                  <option key={classItem.id} value={classItem.id}>{classItem.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Mata Pelajaran */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Mata Pelajaran
            </label>
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setSelectedAsesmen('');
                  setErrorMessage('');
                }}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-8 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#004d57] focus:outline-none"
              >
                <option value="all">Semua mata pelajaran</option>
                {availableSubjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>{subject.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Semester */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Semester
            </label>
            <div className="relative">
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-8 text-xs sm:text-sm font-semibold text-slate-800 focus:border-[#004d57] focus:outline-none"
              >
                {selectedQuiz?.academic_term && !['Ganjil 2026/2027', 'Genap 2026/2027'].includes(selectedQuiz.academic_term)
                  && <option value={selectedQuiz.academic_term}>{selectedQuiz.academic_term}</option>}
                <option value="Ganjil 2026/2027">Ganjil 2026/2027</option>
                <option value="Genap 2026/2027">Genap 2026/2027</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Info Kuis */}
        <div className="flex flex-col gap-3 pt-3 border-t border-slate-100 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              {selectedQuiz?.title || (isLoading ? 'Memuat kuis...' : 'Pilih Nama Kuis untuk melihat rekap')}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                {selectedQuiz?.quiz_questions?.length || 0} soal
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {selectedQuiz?.duration_minutes ? `${selectedQuiz.duration_minutes} menit` : 'Durasi belum ditentukan'}
              </span>
              <span>•</span>
              <span className="font-semibold text-slate-700">
                KKM {selectedQuiz?.passing_grade ?? 75}
              </span>
              <span>•</span>
              <span>
                {startDate} • {startTime}
              </span>
            </div>
          </div>

          <div>
            <span className="inline-flex items-center rounded-md bg-[#e0f7fa] px-3 py-1 text-xs font-semibold text-[#006064]">
              {quizStatus}
            </span>
          </div>
        </div>
      </div>

      {/* 4. KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1 */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-400">Jumlah siswa</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800">
              {studentRows.length}
            </span>
            <span className="text-xs font-semibold text-slate-500">siswa</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Terdaftar pada kelas yang dipilih</p>
        </div>

        {/* KPI 2 */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-400">Rata-rata nilai</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#005b64]">
              {averageScore}
            </span>
            <span className="text-xs font-semibold text-slate-400">/ 100</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Dari {scoredStudents.length} siswa yang memiliki nilai</p>
        </div>

        {/* KPI 3 */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-400">Pencapaian KKM</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#008994]">
              {passRate === null ? '—' : `${passRate}%`}
            </span>
            <span className="text-xs font-semibold text-slate-500">mencapai KKM</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {scoredStudents.length
              ? `${passingStudents.length} dari ${scoredStudents.length} siswa mencapai KKM`
              : 'Belum ada nilai akhir'}
          </p>
        </div>

        {/* KPI 4 */}
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium text-slate-400">Pengerjaan selesai</p>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800">
              {completedStudents.length} / {studentRows.length}
            </span>
            <span className="text-xs font-semibold text-slate-500">siswa</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">{studentRows.length - completedStudents.length} belum selesai</p>
        </div>
      </div>

      {/* 5. Middle Section: Distribusi Nilai & Pencapaian KKM */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Distribusi Nilai */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-base font-bold text-slate-800">Distribusi Nilai</h2>
              <span className="text-xs text-slate-400">{scoredStudents.length} siswa memiliki nilai</span>
            </div>

            {/* Bar Chart Container */}
            <div className="mt-4 relative h-48 w-full flex items-end justify-between px-6 pb-6 pt-6 border-b border-slate-100">
              {/* Horizontal grid lines */}
              <div className="absolute inset-x-0 top-6 bottom-6 flex flex-col justify-between pointer-events-none opacity-40">
                {chartGridLines.map((value, index) => (
                  <div
                    key={`grid-${index}`}
                    className={`w-full relative ${index === chartGridLines.length - 1
                      ? 'border-b border-slate-200'
                      : 'border-b border-dashed border-slate-200'}`}
                  >
                    <span className="absolute -left-5 -top-2 text-[10px] text-slate-400">
                      {value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Bars */}
              {distribution.map((item, idx) => {
                // Color variation as in mockup:
                // 0-59: light cyan #b2ebf2
                // 60-74: medium soft cyan #80deea
                // 75-89: strong cyan #008994
                // 90-100: strong cyan #008994
                const barColor =
                  idx === 0
                    ? 'bg-[#a5e3e8]'
                    : idx === 1
                    ? 'bg-[#80deea]'
                    : 'bg-[#008994]';

                return (
                  <div
                    key={item.rentang}
                    className="relative z-10 flex h-full flex-1 items-end justify-center"
                  >
                    <span
                      className="absolute text-xs font-bold text-slate-700"
                      style={{ bottom: `calc(${item.height} + 0.25rem)` }}
                    >
                      {item.jumlah}
                    </span>
                    <div
                      className={`w-14 sm:w-16 rounded-t-lg transition-all duration-500 ${barColor}`}
                      style={{ height: item.height }}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-axis labels */}
            <div className="flex items-center justify-between px-6 pt-2 text-xs font-semibold text-slate-500">
              {distribution.map((item) => (
                <div key={item.rentang} className="flex-1 text-center">
                  {item.rentang}
                </div>
              ))}
            </div>
          </div>

          {/* Subnote */}
          <p className="mt-6 text-[11px] text-slate-400">
            {scoreValues.length
              ? `Nilai tertinggi ${Math.max(...scoreValues)} • Nilai terendah ${Math.min(...scoreValues)}`
              : 'Belum ada nilai tersimpan untuk asesmen ini.'}
          </p>
        </div>

        {/* Right: Pencapaian KKM */}
        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">Pencapaian KKM</h2>

            <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-8">
              {/* Donut Gauge SVG */}
              <div className="relative flex items-center justify-center">
                <svg className="h-36 w-36 transform -rotate-90">
                  {/* Background Circle */}
                  <circle
                    cx="72"
                    cy="72"
                    r="52"
                    stroke="#e6f4f5"
                    strokeWidth="14"
                    fill="transparent"
                  />
                  {/* Progress Circle (70%) */}
                  {/* 2 * Math.PI * 52 = 326.72 */}
                  <circle
                    cx="72"
                    cy="72"
                    r="52"
                    stroke="#008994"
                    strokeWidth="14"
                    fill="transparent"
                    strokeDasharray={326.72}
                    strokeDashoffset={326.72 * (1 - passRate / 100)}
                    strokeLinecap="round"
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>
                {/* Center text */}
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-bold tracking-tight text-slate-800">
                    {passRate === null ? '—' : `${passRate}%`}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">mencapai KKM</span>
                </div>
              </div>

              {/* Legend */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full bg-[#008994]" />
                  <div>
                    <span className="text-xs text-slate-500">Mencapai KKM</span>
                    <p className="text-xs font-bold text-slate-800">{passingStudents.length} siswa</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-full bg-[#a5e3e8]" />
                  <div>
                    <span className="text-xs text-slate-500">Belum mencapai KKM</span>
                    <p className="text-xs font-bold text-slate-800">{scoredStudents.length - passingStudents.length} siswa</p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 pt-1">KKM ≥ {passingGrade}</p>
              </div>
            </div>
          </div>

          {/* Remedial Recommendation Box */}
          <div className="mt-6 rounded-xl bg-slate-50/80 border border-slate-100 p-3.5">
            <h4 className="text-xs font-bold text-slate-800">
              {scoredStudents.length - passingStudents.length} siswa belum mencapai KKM
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {studentRows.length - scoredStudents.length} siswa belum memiliki nilai akhir.
            </p>
          </div>
        </div>
      </div>

      {/* 6. Hasil per Siswa (Table Card) */}
      <div className="rounded-2xl border border-slate-100 bg-white shadow-xs overflow-hidden">
        {/* Table Header & Search */}
        <div className="p-5 sm:p-6 border-b border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800">Hasil per Siswa</h2>
            </div>
            <span className="rounded-md bg-[#e0f7fa] px-3 py-1 text-xs font-semibold text-[#006064]">
              {studentRows.length} siswa
            </span>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama atau kode siswa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-4 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#004d57] focus:outline-none"
              />
            </div>

            {/* Filter Pengerjaan */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap hidden md:inline">
                Pengerjaan
              </span>
              <div className="relative min-w-[140px]">
                <select
                  value={filterPengerjaan}
                  onChange={(e) => setFilterPengerjaan(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-semibold text-slate-700 focus:border-[#004d57] focus:outline-none"
                >
                  <option value="Semua status">Semua status</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Mengerjakan">Mengerjakan</option>
                  <option value="Belum mulai">Belum mulai</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* Filter Status Penilaian */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap hidden md:inline">
                Status Penilaian
              </span>
              <div className="relative min-w-[140px]">
                <select
                  value={filterStatusPenilaian}
                  onChange={(e) => setFilterStatusPenilaian(e.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 py-2 pr-8 text-xs font-semibold text-slate-700 focus:border-[#004d57] focus:outline-none"
                >
                  <option value="Semua status">Semua status penilaian</option>
                  <option value="Belum dinilai">Belum dinilai</option>
                  <option value="Menunggu penilaian">Menunggu penilaian</option>
                  <option value="Telah ternilai">Telah ternilai</option>
                  <option value="Telah dipublikasikan">Telah dipublikasikan</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="py-3 px-4 w-12 text-center">No.</th>
                <th className="py-3 px-4 min-w-[180px]">Siswa</th>
                <th className="py-3 px-3 text-center">Nilai</th>
                <th className="py-3 px-3 text-center">Benar</th>
                <th className="py-3 px-3 text-center">Salah</th>
                <th className="py-3 px-3 text-center">Waktu</th>
                <th className="py-3 px-4">Pengerjaan</th>
                <th className="py-3 px-4">Status Penilaian</th>
                <th className="py-3 px-4 text-center">Informasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-400">
                    Tidak ada siswa yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((siswa) => (
                  <tr
                    key={siswa.no}
                    className="hover:bg-cyan-50/20 transition-colors"
                  >
                    <td className="py-3.5 px-4 text-center font-medium text-slate-400">
                      {siswa.no}
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-800">{siswa.nama}</div>
                      <div className="text-[11px] text-slate-400">{siswa.kode}</div>
                    </td>

                    <td className="py-3.5 px-3 text-center">
                      <span
                        className={`font-bold ${
                          typeof siswa.nilai === 'number'
                            ? siswa.nilai >= passingGrade
                              ? 'text-slate-800'
                              : 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {siswa.nilai}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 text-center text-slate-600 font-medium">
                      {siswa.benar}
                    </td>

                    <td className="py-3.5 px-3 text-center text-slate-600 font-medium">
                      {siswa.salah}
                    </td>

                    <td className="py-3.5 px-3 text-center text-slate-600 font-medium">
                      {siswa.waktu}
                    </td>

                    {/* Status Pengerjaan */}
                    <td className="py-3.5 px-4">
                      {siswa.pengerjaan === 'Selesai' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#008994]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#008994]" />
                          Selesai
                        </span>
                      )}
                      {siswa.pengerjaan === 'Mengerjakan' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                          Mengerjakan
                        </span>
                      )}
                      {siswa.pengerjaan === 'Belum mulai' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Belum mulai
                        </span>
                      )}
                    </td>

                    {/* Status Penilaian */}
                    <td className="py-3.5 px-4">
                      {siswa.statusPenilaian === 'Belum dinilai' && (
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                          Belum dinilai
                        </span>
                      )}
                      {siswa.statusPenilaian === 'Menunggu penilaian' && (
                        <span className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                          Menunggu penilaian
                        </span>
                      )}
                      {siswa.statusPenilaian === 'Telah ternilai' && (
                        <span className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          Telah ternilai
                        </span>
                      )}
                      {siswa.statusPenilaian === 'Telah dipublikasikan' && (
                        <span className="inline-flex items-center rounded-md bg-[#e0f7fa] px-2.5 py-1 text-xs font-semibold text-[#006064]">
                          Telah dipublikasikan
                        </span>
                      )}
                    </td>

                    {/* Aksi */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenStudentDetails(siswa)}
                          className="inline-flex items-center text-xs font-semibold text-[#005b64] hover:text-[#003c44] hover:underline"
                        >
                          Detail &gt;
                        </button>
                        {siswa.attemptId
                          && siswa.pendingEssayCount > 0
                          && (
                            <button
                              type="button"
                              onClick={() => handleOpenStudentDetails(siswa, true)}
                              disabled={isSavingEssayGrades}
                              className="inline-flex items-center text-[11px] font-semibold text-amber-700 hover:text-amber-900 hover:underline disabled:opacity-50"
                            >
                              Nilai Esai ({siswa.pendingEssayCount})
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="flex flex-col gap-2 p-4 border-t border-slate-100 sm:flex-row sm:items-center sm:justify-between text-xs text-slate-400">
          <span>Menampilkan {filteredStudents.length} dari {studentRows.length} siswa</span>
          {selectedQuiz && !resultsPublished && (
            <button
              type="button"
              onClick={handlePublishResults}
              disabled={!canPublishResults || isPublishingResults}
              title={!canPublishResults
                ? 'Selesaikan penilaian semua siswa yang telah mengerjakan kuis sebelum memublikasikan nilai.'
                : undefined}
              className="inline-flex items-center justify-center gap-2 self-end rounded-xl bg-[#008994] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#007680] disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
            >
              <Check className="h-4 w-4" />
              <span>{isPublishingResults ? 'Memublikasikan...' : 'Publikasikan Nilai'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Modal Detail Siswa */}
      {selectedSiswa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-2xs">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-800">
                  {isEssayGrading ? 'Penilaian Esai' : 'Rincian Hasil Siswa'}
                </h3>
                <p className="text-xs text-slate-400">{selectedSiswa.nama} ({selectedSiswa.kode})</p>
              </div>
              <button
                type="button"
                onClick={closeStudentDetails}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!isEssayGrading && (
              <div className="grid grid-cols-2 gap-3 text-xs sm:text-sm">
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block text-xs">Nilai Akhir</span>
                  <span className="text-xl font-bold text-slate-800 mt-1 block">
                    {selectedSiswa.nilai} / 100
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block text-xs">Pencapaian KKM</span>
                  <span className="text-sm font-bold text-[#005b64] mt-1.5 block">
                    {selectedSiswa.pencapaianKkm || 'Belum ada nilai akhir'}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block text-xs">Jawaban Benar</span>
                  <span className="text-base font-bold text-emerald-600 mt-1 block">
                    {selectedSiswa.benar} soal
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <span className="text-slate-400 block text-xs">Jawaban Salah</span>
                  <span className="text-base font-bold text-rose-500 mt-1 block">
                    {selectedSiswa.salah} soal
                  </span>
                </div>
              </div>
            )}

            {!isEssayGrading && (
              <div className="rounded-xl border border-slate-100 p-3.5 text-xs text-slate-600 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Durasi Pengerjaan:</span>
                  <span className="font-semibold text-slate-700">{selectedSiswa.waktu}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Status Pengerjaan:</span>
                  <span className="font-semibold text-slate-700">{selectedSiswa.pengerjaan}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Batas KKM:</span>
                  <span className="font-semibold text-slate-700">{passingGrade} poin</span>
                </div>
              </div>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-800">Soal dan Jawaban</h4>
                {questionsShownInModal.length > 0 && (
                  <span className="text-[11px] text-slate-400">
                    {questionsShownInModal.length} soal
                  </span>
                )}
              </div>

              {isLoadingStudentDetails ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  Memuat soal dan jawaban siswa...
                </p>
              ) : studentDetailsError ? (
                <p role="alert" className="rounded-xl bg-rose-50 p-4 text-xs text-rose-700">
                  Gagal memuat detail soal: {studentDetailsError}
                </p>
              ) : !selectedSiswa.attemptId ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  Siswa belum memulai kuis.
                </p>
              ) : questionsShownInModal.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  {isEssayGrading
                    ? 'Tidak ada soal esai yang perlu dinilai.'
                    : 'Belum ada soal yang dapat ditampilkan untuk pengerjaan ini.'}
                </p>
              ) : (
                <div className="max-h-[42vh] space-y-3 overflow-y-auto pr-1">
                  {questionsShownInModal.map((question, index) => {
                    const selectedOptions = question.answer?.options || [];
                    const correctOptions = question.correct_answer?.options || [];
                    const studentTextAnswer = String(question.answer?.text_answer || '').trim();
                    const referenceAnswer = String(question.reference_answer || '').trim();
                    const isEssay = getQuestionTypeLabel(question.question_type) === 'Esai';
                    const rubricItems = Array.isArray(question.grading_rubric)
                      ? question.grading_rubric.map((item) => item?.text || item).filter(Boolean)
                      : question.grading_rubric ? [String(question.grading_rubric)] : [];
                    const hasCorrectness = !isEssay
                      && selectedOptions.length > 0
                      && typeof question.answer?.is_correct === 'boolean';
                    const isAnswerCorrect = question.answer?.is_correct === true;

                    return (
                      <article
                        key={`${question.question_id}-${question.question_order}`}
                        className="rounded-xl border border-slate-200 p-4 text-xs text-slate-600"
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-700">
                            Soal {question.question_order || index + 1}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">
                            {getQuestionTypeLabel(question.question_type)}
                          </span>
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

                        <div className="mt-3 rounded-lg bg-slate-50 p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <p className="mb-1 font-semibold text-slate-500">Jawaban siswa</p>
                              {studentTextAnswer ? (
                                <p className="whitespace-pre-wrap leading-relaxed text-slate-700">
                                  {studentTextAnswer}
                                </p>
                              ) : selectedOptions.length > 0 ? (
                                <ul className="space-y-1">
                                  {selectedOptions.map((option) => (
                                    <li key={option.id}>
                                      {option.option_label ? `${option.option_label}. ` : ''}
                                      {option.option_text}
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="italic text-slate-400">Belum dijawab</p>
                              )}
                            </div>
                            {hasCorrectness && (
                              <span
                                role="img"
                                aria-label={isAnswerCorrect ? 'Jawaban benar' : 'Jawaban salah'}
                                className={`mt-1 shrink-0 ${
                                  isAnswerCorrect ? 'text-emerald-600' : 'text-red-600'
                                }`}
                              >
                                {isAnswerCorrect
                                  ? <Check className="h-5 w-5 stroke-[3]" />
                                  : <X className="h-5 w-5 stroke-[3]" />}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-2 rounded-lg bg-emerald-50 p-3">
                          <p className="mb-1 font-semibold text-emerald-800">
                            {isEssay ? 'Jawaban acuan' : 'Jawaban benar'}
                          </p>
                          {correctOptions.length > 0 ? (
                            <ul className="space-y-1 text-emerald-900">
                              {correctOptions.map((option) => (
                                <li key={option.id}>
                                  {option.option_label ? `${option.option_label}. ` : ''}
                                  {option.option_text}
                                </li>
                              ))}
                            </ul>
                          ) : referenceAnswer ? (
                            <p className="whitespace-pre-wrap leading-relaxed text-emerald-900">
                              {referenceAnswer}
                            </p>
                          ) : (
                            <p className="text-emerald-800">
                              Jawaban acuan belum tersedia; soal dinilai secara manual.
                            </p>
                          )}
                        </div>
                        {isEssay && rubricItems.length > 0 && (
                          <div className="mt-2 rounded-lg border border-cyan-100 bg-cyan-50/60 p-3">
                            <p className="mb-1 font-semibold text-cyan-800">Pedoman penilaian</p>
                            <ul className="list-inside list-disc space-y-1 text-cyan-900">
                              {rubricItems.map((item, rubricIndex) => (
                                <li key={`${question.question_id}-rubric-${rubricIndex}`}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {isEssay && isEssayGrading ? (
                          <label className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3">
                            <span className="text-xs font-semibold text-slate-700">
                              Nilai esai <span className="font-normal text-slate-400">(maks. {question.points})</span>
                            </span>
                            <input
                              type="number"
                              min="0"
                              max={question.points}
                              step="0.01"
                              value={essayScores[String(question.question_id)] ?? ''}
                              onChange={(event) => {
                                const { value } = event.target;
                                setEssayScores((current) => ({
                                  ...current,
                                  [String(question.question_id)]: value,
                                }));
                              }}
                              aria-label={`Nilai esai soal ${question.question_order}`}
                              className="w-24 rounded-lg border border-slate-200 px-3 py-2 text-right text-sm font-semibold text-slate-800 focus:border-[#004d57] focus:outline-none"
                            />
                          </label>
                        ) : isEssay && question.answer?.score != null ? (
                          <p className="mt-2 text-right text-xs font-semibold text-slate-600">
                            Nilai esai: {question.answer.score} / {question.points}
                          </p>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {essayGradeError && (
              <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">
                {essayGradeError}
              </p>
            )}

            <div className="pt-2 flex justify-end gap-2">
              {isEssayGrading && (
                <button
                  type="button"
                  disabled={isSavingEssayGrades}
                  onClick={closeStudentDetails}
                  className="rounded-xl border border-slate-200 px-5 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
                >
                  Batal
                </button>
              )}
              <button
                type="button"
                disabled={isSavingEssayGrades}
                onClick={isEssayGrading ? saveManualEssayGrades : closeStudentDetails}
                className="rounded-xl bg-[#004d57] px-5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#003c44] transition-colors disabled:opacity-60"
              >
                {isSavingEssayGrades ? 'Menyimpan...' : isEssayGrading ? 'Simpan Nilai Esai' : 'Tutup'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
