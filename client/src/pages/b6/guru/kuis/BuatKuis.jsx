import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Upload,
  Clock,
  FileText,
  Info,
  Eye,
  Trash2,
} from 'lucide-react';
import '../../shared/BankSoal.css';
import { b6ApiFetch } from '../../shared/b6-api';
import { getQuestionTypeLabel } from '../../shared/b6-utils';
import { useFeedback } from '../../../../components/ui/feedback';

const toDateTimeInputValue = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const toIsoDateTime = (value, label) => {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error(`${label} tidak valid.`);
  }
  return date.toISOString();
};

export default function BuatKuisPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const showFeedback = useFeedback();
  const [quiz, setQuiz] = useState(null);
  const [attachedQuestions, setAttachedQuestions] = useState([]);
  const [questionToRemove, setQuestionToRemove] = useState(null);
  const [isRemovingQuestion, setIsRemovingQuestion] = useState(false);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [showBulkRemoveModal, setShowBulkRemoveModal] = useState(false);
  const [isRemovingSelectedQuestions, setIsRemovingSelectedQuestions] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(Boolean(
    location.state?.quizId || (!location.state?.startNewQuiz && sessionStorage.getItem('b6.currentQuizId')),
  ));
  const [quizId] = useState(() => (
    location.state?.startNewQuiz
      ? null
      : location.state?.quizId || sessionStorage.getItem('b6.currentQuizId')
  ));
  const [quizContext, setQuizContext] = useState(() => ({
    classId: location.state?.classId || null,
    className: location.state?.className || null,
    classLevel: location.state?.classLevel || null,
    subjectId: location.state?.subjectId || null,
    subjectName: location.state?.subjectName || null,
    teacherId: location.state?.teacherId || null,
    bankId: location.state?.bankId || sessionStorage.getItem('b6.currentQuizBankId') || null,
    materi: location.state?.materi || null,
    returnKelas: location.state?.returnKelas || null,
  }));
  // Form details
  const [formData, setFormData] = useState({
    judul: '',
    kkm: '',
    durasi: '',
    deskripsi: '',
    mulai: '',
    selesai: '',
  });
  const hasQuizContext = Boolean(quizContext.classId && quizContext.subjectId && quizContext.teacherId);

  useEffect(() => {
    if (!location.state) return;

    if (location.state.addedFromImport) {
      showFeedback(
        `${location.state.addedQuestionCount || 0} soal hasil impor berhasil ditambahkan ke kuis.`,
        'success',
      );
    } else if (location.state.addedFromBank) {
      showFeedback(
        `${location.state.addedQuestionCount || 0} soal berhasil ditambahkan dari Bank Soal.`,
        'success',
      );
    }

    if (location.state.startNewQuiz) {
      sessionStorage.removeItem('b6.currentQuizId');
    } else if (location.state.quizId) {
      sessionStorage.setItem('b6.currentQuizId', location.state.quizId);
    }

    if (location.state.bankId) {
      sessionStorage.setItem('b6.currentQuizBankId', location.state.bankId);
    }

    navigate(location.pathname, { replace: true, state: null });
  }, [location.key, location.pathname, location.state, navigate, showFeedback]);

  useEffect(() => {
    if (!quizId) return undefined;
    let active = true;

    b6ApiFetch(`/quizzes/${encodeURIComponent(quizId)}`)
      .then((data) => {
        if (!active) return;
        const questions = [...(data.quiz_questions || [])].sort(
          (left, right) => (left.question_order || 0) - (right.question_order || 0),
        );
        setQuiz(data);
        setAttachedQuestions(questions);
        setSelectedQuestionIds([]);
        setFormData({
          judul: data.title || '',
          kkm: data.passing_grade ?? '',
          durasi: data.duration_minutes ? `${data.duration_minutes} menit` : '',
          deskripsi: data.description || '',
          mulai: toDateTimeInputValue(data.start_at),
          selesai: toDateTimeInputValue(data.end_at),
        });
        setQuizContext((current) => ({
          ...current,
          classId: data.class_id || current.classId,
          subjectId: data.subject_id || current.subjectId,
          teacherId: data.teacher_id || current.teacherId,
        }));
        sessionStorage.setItem('b6.currentQuizId', data.id);
      })
      .catch((error) => showFeedback(error.message, 'error'))
      .finally(() => {
        if (active) setIsLoadingQuiz(false);
      });

    return () => {
      active = false;
    };
  }, [quizId, showFeedback]);

  const saveDraft = async () => {
    if (isLoadingQuiz) {
      throw new Error('Data kuis masih dimuat. Coba lagi sebentar.');
    }
    if (!hasQuizContext) {
      throw new Error('Pilih kelas dan mata pelajaran melalui Bank Soal sebelum menyimpan kuis.');
    }
    if (!formData.judul.trim()) {
      throw new Error('Judul kuis wajib diisi sebelum menyimpan draft.');
    }

    const duration = Number.parseInt(formData.durasi, 10);
    const passingGrade = Number(formData.kkm);
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error('Durasi kuis harus berupa jumlah menit lebih dari 0.');
    }
    if (
      String(formData.kkm).trim() === ''
      || !Number.isFinite(passingGrade)
      || passingGrade < 0
      || passingGrade > 100
    ) {
      throw new Error('KKM harus berada di antara 0 sampai 100.');
    }
    const startAt = toIsoDateTime(formData.mulai, 'Waktu mulai');
    const endAt = toIsoDateTime(formData.selesai, 'Waktu selesai');
    if (startAt && endAt && Date.parse(endAt) <= Date.parse(startAt)) {
      throw new Error('Waktu selesai harus setelah waktu mulai.');
    }

    const payload = {
      title: formData.judul.trim(),
      description: formData.deskripsi.trim(),
      duration_minutes: duration,
      passing_grade: passingGrade,
      status: quiz?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT',
      start_at: startAt,
      end_at: endAt,
      ...(quizContext.classId ? { class_id: quizContext.classId } : {}),
      ...(quizContext.subjectId ? { subject_id: quizContext.subjectId } : {}),
      ...(quizContext.teacherId ? { teacher_id: quizContext.teacherId } : {}),
    };

    setIsSaving(true);
    try {
      const existingQuizId = quiz?.id || quizId;
      const savedQuiz = await b6ApiFetch(
        existingQuizId ? `/quizzes/${encodeURIComponent(existingQuizId)}` : '/quizzes',
        {
          method: existingQuizId ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      setQuiz(savedQuiz);
      sessionStorage.setItem('b6.currentQuizId', savedQuiz.id);
      if (quizContext.bankId) {
        sessionStorage.setItem('b6.currentQuizBankId', quizContext.bankId);
      }
      return savedQuiz;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDraft = async () => {
    try {
      const savedQuiz = await saveDraft();
      showFeedback(savedQuiz.status === 'PUBLISHED'
        ? 'Perubahan kuis berhasil disimpan.'
        : 'Draft kuis berhasil disimpan.', 'success');
    } catch (error) {
      showFeedback(error.message, 'error');
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      const savedQuiz = await saveDraft();
      const startAt = toIsoDateTime(formData.mulai, 'Waktu mulai');
      const endAt = toIsoDateTime(formData.selesai, 'Waktu selesai');
      const publishedQuiz = await b6ApiFetch(
        `/quizzes/${encodeURIComponent(savedQuiz.id)}/publish`,
        {
          method: 'PATCH',
          body: JSON.stringify({ start_at: startAt, end_at: endAt }),
        },
      );
      setQuiz(publishedQuiz);
      setFormData((current) => ({
        ...current,
        mulai: toDateTimeInputValue(publishedQuiz.start_at),
        selesai: toDateTimeInputValue(publishedQuiz.end_at),
      }));
      showFeedback(Date.parse(publishedQuiz.start_at) > Date.now()
        ? 'Kuis berhasil dijadwalkan.'
        : 'Kuis berhasil dipublikasikan.', 'success');
    } catch (error) {
      showFeedback(error.message, 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const openQuizSubpage = async (path) => {
    try {
      const savedQuiz = await saveDraft();
      navigate(path, {
        state: {
          quizId: savedQuiz.id,
          bankId: quizContext.bankId,
          returnKelas: quizContext.returnKelas,
          ...(path === '/b6/buat-kuis/import'
            ? { from: 'buat-kuis', quizContext }
            : {}),
        },
      });
    } catch (error) {
      showFeedback(error.message, 'error');
    }
  };

  const openQuestionDetails = (item) => {
    const question = item.questions || {};
    const bankId = question.question_bank_id || quizContext.bankId;
    const activeQuizId = quiz?.id || quizId;
    if (!bankId || !question.id || !activeQuizId) {
      showFeedback('Data kuis, bank, atau soal tidak tersedia untuk membuka detail.', 'error');
      return;
    }

    const query = new URLSearchParams({
      bankId: String(bankId),
      questionId: String(question.id),
      from: 'buat-kuis',
      quizId: String(activeQuizId),
    });
    navigate(`/b6/bank-soal/lihat-soal?${query.toString()}`, {
      state: {
        from: 'buat-kuis',
        quizId: activeQuizId,
        quizContext: { ...quizContext, bankId },
        bankId,
        questionId: question.id,
        question,
      },
    });
  };

  const confirmRemoveQuestion = async () => {
    if (isRemovingQuestion) return;
    if (!quiz?.id || !questionToRemove?.question_id) {
      showFeedback('Data kuis atau soal tidak tersedia untuk dihapus dari daftar.', 'error');
      return;
    }
    setIsRemovingQuestion(true);
    try {
      await b6ApiFetch(
        `/quizzes/${encodeURIComponent(quiz.id)}/questions/${encodeURIComponent(questionToRemove.question_id)}`,
        { method: 'DELETE' },
      );
      setAttachedQuestions((current) => current.filter(
        (item) => String(item.id) !== String(questionToRemove.id),
      ));
      setSelectedQuestionIds((current) => current.filter(
        (id) => id !== String(questionToRemove.question_id),
      ));
      setQuestionToRemove(null);
      showFeedback('Soal dihapus dari daftar kuis.', 'success');
    } catch (error) {
      showFeedback(error.message, 'error');
    } finally {
      setIsRemovingQuestion(false);
    }
  };

  const updateSelectedQuestionIds = (update) => {
    setSelectedQuestionIds((current) => (
      typeof update === 'function' ? update(current) : update
    ));
  };

  const confirmRemoveSelectedQuestions = async () => {
    if (!quiz?.id || !selectedQuestionIds.length || isRemovingSelectedQuestions) return;
    const questionsToRemove = [...new Set(selectedQuestionIds)]
      .map((questionId) => attachedQuestions.find(
        (item) => String(item.question_id) === questionId,
      ))
      .filter(Boolean);
    if (!questionsToRemove.length) {
      setSelectedQuestionIds([]);
      setShowBulkRemoveModal(false);
      return;
    }

    setIsRemovingSelectedQuestions(true);
    const removedQuestionIds = [];
    const failures = [];
    try {
      for (const item of questionsToRemove) {
        try {
          await b6ApiFetch(
            `/quizzes/${encodeURIComponent(quiz.id)}/questions/${encodeURIComponent(item.question_id)}`,
            { method: 'DELETE' },
          );
          removedQuestionIds.push(String(item.question_id));
        } catch (error) {
          failures.push({
            questionId: String(item.question_id),
            message: error.message,
          });
        }
      }

      setAttachedQuestions((current) => current.filter(
        (item) => !removedQuestionIds.includes(String(item.question_id)),
      ));
      setSelectedQuestionIds((current) => current.filter(
        (questionId) => failures.some((failure) => failure.questionId === questionId),
      ));
      setShowBulkRemoveModal(false);

      if (failures.length) {
        showFeedback(
          `${removedQuestionIds.length} soal berhasil dilepas. ${failures.length} soal gagal dilepas. ${failures[0].message}`,
          'error',
        );
      } else {
        showFeedback(
          `${removedQuestionIds.length} soal berhasil dihapus dari daftar kuis. Soal tetap tersimpan di Bank Soal.`,
          'success',
        );
      }
    } finally {
      setIsRemovingSelectedQuestions(false);
    }
  };

  const totalQuestions = attachedQuestions.length;
  const numbersList = Array.from({ length: totalQuestions }, (_, i) => i + 1);
  const allQuestionsSelected = attachedQuestions.length > 0
    && attachedQuestions.every((item) => selectedQuestionIds.includes(String(item.question_id)));
  const handleBack = () => {
    navigate('/b6/lihat-kuis', { state: { quizContext } });
  };

  return (
    <div className="bank-soal-page space-y-6 max-w-6xl mx-auto">
      {/* 1. Header Title (Persis di Foto: Langsung "Buat Kuis" Tanpa Breadcrumb di Atasnya) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
          Buat Kuis
        </h1>
        <button
          type="button"
          onClick={handleBack}
          className="self-start rounded-xl bg-[#e6f7f8] px-5 py-2.5 text-xs font-semibold text-[#005b64] transition-colors hover:bg-[#d5f0f2] sm:self-auto sm:text-sm"
        >
          Kembali
        </button>
      </div>

      {!hasQuizContext && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Pilih kelas dan mata pelajaran dari Bank Soal sebelum membuat kuis.
          <button
            type="button"
            onClick={() => navigate('/b6/bank-soal')}
            className="ml-1 font-semibold underline underline-offset-2"
          >
            Kembali ke Bank Soal
          </button>
        </div>
      )}

      {/* 3. Card 1: Detail Kuis */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">Detail Kuis</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Atur judul, KKM, dan durasi untuk kuis ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!isLoadingQuiz && quiz?.status !== 'PUBLISHED' && (
              <button
                onClick={handlePublish}
                disabled={isSaving || isPublishing || isLoadingQuiz || !hasQuizContext}
                className="rounded-xl bg-[#004d57] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#003c44] transition-colors disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPublishing ? 'Memublikasikan...' : 'Publikasikan'}
              </button>
            )}
            <button
              onClick={handleSaveDraft}
              disabled={isSaving || isPublishing || isLoadingQuiz || !hasQuizContext}
              className="rounded-xl bg-[#e6f7f8] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#005b64] hover:bg-[#d5f0f2] transition-colors disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingQuiz ? 'Memuat Kuis...' : isSaving ? 'Menyimpan...' : quiz?.status === 'PUBLISHED' ? 'Simpan' : 'Simpan Draft'}
            </button>
          </div>
        </div>

        <div className="space-y-4 pt-1">
          {/* Judul Kuis */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              Judul Kuis
            </label>
            <input
              type="text"
              placeholder="Contoh: Ulangan Harian Matematika XI"
              value={formData.judul}
              onChange={(e) => setFormData({ ...formData, judul: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#004d57] focus:outline-none"
            />
          </div>

          {/* Row: KKM and Durasi */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                KKM
              </label>
              <input
                type="number"
                placeholder="Contoh: 75"
                value={formData.kkm}
                onChange={(e) => setFormData({ ...formData, kkm: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#004d57] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Durasi
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Contoh: 75 menit"
                  value={formData.durasi}
                  onChange={(e) => setFormData({ ...formData, durasi: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 pr-10 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#004d57] focus:outline-none"
                />
                <Clock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Waktu Mulai
              </label>
              <input
                type="datetime-local"
                value={formData.mulai}
                onChange={(e) => setFormData({ ...formData, mulai: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#004d57] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1.5">
                Waktu Selesai
              </label>
              <input
                type="datetime-local"
                value={formData.selesai}
                onChange={(e) => setFormData({ ...formData, selesai: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#004d57] focus:outline-none"
              />
            </div>
          </div>
          <p className="text-xs text-slate-400">
            Kosongkan waktu mulai untuk publikasi langsung. Untuk publikasi terjadwal, isi waktu mulai dan selesai.
          </p>

          {/* Deskripsi */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              Deskripsi
            </label>
            <textarea
              rows={4}
              placeholder="Tuliskan instruksi singkat untuk siswa sebelum memulai kuis."
              value={formData.deskripsi}
              onChange={(e) => setFormData({ ...formData, deskripsi: e.target.value })}
              className="w-full rounded-xl border border-slate-200 p-4 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:border-[#004d57] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* 4. Card 2: Daftar Soal */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-800">Daftar Soal</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Kelola soal yang sudah ditambahkan ke kuis ini.
            </p>
          </div>

          {/* 3 Tombol Aksi: Impor, Ambil dari Bank Soal, Tambah Soal */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => openQuizSubpage('/b6/buat-kuis/import')}
              className="flex items-center gap-2 rounded-xl bg-[#e6f7f8] px-4 py-2 text-xs sm:text-sm font-semibold text-[#005b64] hover:bg-[#d5f0f2] transition-colors"
            >
              <Upload className="h-4 w-4 stroke-[2.2]" />
              <span>Impor</span>
            </button>

            <button
              onClick={() => openQuizSubpage('/b6/buat-kuis/ambil-bank-soal')}
              className="rounded-xl bg-[#004d57] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#003c44] transition-colors"
            >
              Ambil dari Bank Soal
            </button>

            <button
              onClick={() => openQuizSubpage('/b6/buat-kuis/tambah-soal')}
              className="rounded-xl bg-[#004d57] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#003c44] transition-colors"
            >
              Tambah Soal
            </button>
          </div>
        </div>

        {/* Number badges for questions saved to this quiz */}
        <div className="flex flex-wrap gap-2 pt-2">
          {numbersList.map((num) => {
            return (
              <button
                key={num}
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg flex items-center justify-center text-xs font-semibold transition-all bg-[#004d57] text-white hover:bg-[#003c44]"
                title={`Soal nomor ${num}`}
              >
                {num}
              </button>
            );
          })}
        </div>

        {/* Sub-info line below numbers */}
        <div className="flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-slate-50">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-slate-400" />
            <span>
              {totalQuestions} soal tersedia untuk diedit atau ditambahkan.
            </span>
          </div>

        </div>

        {/* =====================================================================
            BAGIAN GAMBAR 4: "Soal yang baru ditambahkan"
           ===================================================================== */}
        {quiz && attachedQuestions.length > 0 && (
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  Soal yang ditambahkan
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Soal kuis yang tersimpan di database
                </p>
              </div>
              <span className="rounded-full bg-[#eaeaf3] px-3 py-1 text-xs font-semibold text-[#005b64]">
                {attachedQuestions.length} soal
              </span>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-white px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={allQuestionsSelected}
                  disabled={isRemovingSelectedQuestions}
                  onChange={(event) => {
                    updateSelectedQuestionIds(event.target.checked
                      ? attachedQuestions.map((item) => String(item.question_id))
                      : []);
                  }}
                  className="h-4 w-4 rounded border-slate-300 accent-[#000080] disabled:cursor-not-allowed"
                />
                <span>Pilih semua soal yang ditambahkan ({attachedQuestions.length})</span>
              </label>

              {selectedQuestionIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500">
                    {selectedQuestionIds.length} soal dipilih
                  </span>
                  <button
                    type="button"
                    disabled={isRemovingSelectedQuestions}
                    onClick={() => setShowBulkRemoveModal(true)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Hapus pilihan
                  </button>
                  <button
                    type="button"
                    disabled={isRemovingSelectedQuestions}
                    onClick={() => updateSelectedQuestionIds([])}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Batal pilih
                  </button>
                </div>
              )}
            </div>

            {attachedQuestions.map((item, index) => {
              const question = item.questions || {};
              const correctOptions = (question.question_options || []).filter((option) => option.is_correct);
              return (
                <div key={item.id || question.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-2xs space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(String(item.question_id))}
                        disabled={isRemovingSelectedQuestions}
                        onChange={(event) => {
                          const questionId = String(item.question_id);
                          updateSelectedQuestionIds((current) => (
                            event.target.checked
                              ? [...new Set([...current, questionId])]
                              : current.filter((id) => id !== questionId)
                          ));
                        }}
                        aria-label={`Pilih soal ${question.question_text || item.question_id}`}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#000080] disabled:cursor-not-allowed"
                      />
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#004d57] text-xs font-bold text-white">
                        {index + 1}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="rounded-md bg-[#e0f7fa] px-2 py-0.5 text-[11px] font-semibold text-[#006064]">
                            {getQuestionTypeLabel(question.question_type)}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Dari Bank Soal
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-800">
                          {question.question_text}
                        </p>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 whitespace-nowrap pl-2">
                      Bobot: <span className="text-[#005b64]">{item.points}</span>
                    </div>
                  </div>
                  {correctOptions.length > 0 && (
                    <p className="pl-10 text-[11px] text-slate-500">
                      Kunci jawaban: {correctOptions
                        .map((option) => option.option_label || option.option_text)
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2 pl-10 pt-1">
                    <button
                      type="button"
                      onClick={() => openQuestionDetails(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Lihat detail
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionToRemove(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-[11px] font-semibold text-red-600 transition-colors hover:bg-red-100/70"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus dari kuis
                    </button>
                  </div>
                </div>
              );
            })}

            <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
              <Info className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span>
                Soal berasal dari bank soal yang telah tersimpan.
              </span>
            </div>
          </div>
        )}

      </div>

      {questionToRemove && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-5"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isRemovingQuestion) {
              setQuestionToRemove(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-question-title"
            className="w-full max-w-[420px] rounded-2xl bg-white p-7 text-center shadow-xl"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-2xl text-amber-600">
              !
            </div>
            <h2 id="remove-question-title" className="mb-3 text-lg font-bold text-slate-800">
              Hapus dari daftar kuis?
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-slate-500">
              Soal ini akan dilepas dari kuis, tetapi tetap tersimpan di Bank Soal.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                disabled={isRemovingQuestion}
                onClick={() => setQuestionToRemove(null)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isRemovingQuestion}
                onClick={confirmRemoveQuestion}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRemovingQuestion ? 'Menghapus...' : 'Hapus dari kuis'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showBulkRemoveModal && selectedQuestionIds.length > 0 && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-5"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isRemovingSelectedQuestions) {
              setShowBulkRemoveModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-remove-quiz-questions-title"
            className="w-full max-w-[420px] rounded-2xl bg-white p-7 text-center shadow-xl"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl text-red-600">
              !
            </div>
            <h2 id="bulk-remove-quiz-questions-title" className="mb-3 text-lg font-bold text-slate-800">
              Hapus {selectedQuestionIds.length} soal dari kuis?
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-slate-500">
              Soal yang dipilih akan dilepas dari daftar kuis ini, tetapi tetap tersimpan di Bank Soal.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                disabled={isRemovingSelectedQuestions}
                onClick={() => setShowBulkRemoveModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isRemovingSelectedQuestions}
                onClick={confirmRemoveSelectedQuestions}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRemovingSelectedQuestions ? 'Menghapus...' : `Hapus ${selectedQuestionIds.length} soal`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
