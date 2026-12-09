import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import { b6ApiFetch } from '../../b6/shared/b6-api';
import { getQuestionTypeLabel } from '../../b6/shared/b6-utils';

const formatSubmittedAt = (value) => {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
};

export default function DetailNilaiKuisGuru({ row, courseId, courseName, className, tingkatKelas, onKembali }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    if (!row?.attempt_id) return () => controller.abort();
    b6ApiFetch(`/attempts/${encodeURIComponent(row.attempt_id)}/recap`, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDetail(data); })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message || 'Gagal memuat detail kuis.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [row?.attempt_id]);

  const student = detail?.attempt?.student;
  const detailError = row?.attempt_id ? error : 'Data pengerjaan kuis tidak tersedia.';
  const isLoading = Boolean(row?.attempt_id) && loading;
  const name = student?.name || row?.student_name || 'Siswa';
  const nis = student?.nis || row?.student_nis || '--';
  const score = row?.score ?? '--';
  const kkm = detail?.quiz?.passing_grade ?? '--';
  const questions = Array.isArray(detail?.questions) ? detail.questions : [];
  const kelasListUrl = `/kelas/${tingkatKelas}`;
  const courseUrl = courseId ? `/kelas/detail/${courseId}` : kelasListUrl;
  const nilaiTabUrl = courseId ? `${courseUrl}?tab=nilai` : kelasListUrl;

  return (
    <div className="w-full text-[15px] font-bold text-[#17242E]" style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}>
      <BreadcrumbB5
        backTo={nilaiTabUrl}
        onBack={onKembali}
        items={[
          { label: 'Beranda', to: '/dashboard' },
          { label: `Kelas ${tingkatKelas}`, to: kelasListUrl },
          { label: courseName || 'Mata Pelajaran', to: courseUrl },
          { label: 'Nilai', onClick: onKembali },
          { label: 'Detail Nilai' },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] relative flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-5">
              <div className="w-14 h-14 rounded-full bg-b8-light border border-[#000080]/20 text-[#000080] flex items-center justify-center shrink-0 mt-0.5 font-bold text-[18px]">
                {name.charAt(0).toUpperCase()}
              </div>
              <div className="space-y-4">
                <div>
                  <h2 className="text-[18px] font-bold text-[#000080]">{name}</h2>
                  <p className="text-[15px] font-bold text-[#71808D] mt-0.5">NIS: {nis}</p>
                </div>
                <div className="flex flex-wrap items-start gap-8 text-[15px] font-bold">
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">KELAS</p>
                    <p className="font-bold text-[#17242E]">{className || '--'}</p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">KUIS</p>
                    <p className="font-bold text-[#17242E]">{detail?.quiz?.title || row?.assessment_title || '--'}</p>
                  </div>
                  <div>
                    <p className="text-[15px] font-bold text-[#000080] tracking-wider uppercase mb-0.5">WAKTU PENGUMPULAN</p>
                    <p className="font-bold text-[#17242E]">{formatSubmittedAt(detail?.attempt?.submitted_at || row?.submitted_at)}</p>
                  </div>
                </div>
              </div>
            </div>
            <div>
              <span className="px-4 py-1.5 rounded-full bg-b8-light text-[#000080] text-[15px] font-bold tracking-wider inline-block">
                {row?.status || 'BELUM DINILAI'}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-[#000080] via-[#1D2B9C] to-[#3B4CCA] text-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.16)] flex flex-col items-center justify-center text-center">
          <p className="text-[15px] font-bold tracking-widest uppercase text-b8-light mb-3">NILAI</p>
          <div className="w-24 h-24 rounded-full border-4 border-b8-light flex items-center justify-center mb-2 shadow-inner bg-white/10">
            <span className="text-[32px] font-bold text-white">{score}</span>
          </div>
          <p className="text-[15px] font-bold text-b8-light">KKM: {kkm}</p>
        </div>
      </div>

      <section className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4 mb-6">
        <div className="flex justify-between items-center gap-2">
          <h3 className="text-[15px] font-bold text-[#000080] uppercase tracking-wider">Jawaban Siswa</h3>
          {!isLoading && !detailError && <span className="text-[15px] font-bold text-[#71808D]">{questions.length} soal</span>}
        </div>
        {isLoading ? (
          <p className="text-[#71808D]">Memuat soal dan jawaban siswa...</p>
        ) : detailError ? (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">Gagal memuat detail kuis: {detailError}</p>
        ) : questions.length === 0 ? (
          <p className="text-[#71808D]">Belum ada soal yang dapat ditampilkan untuk pengerjaan ini.</p>
        ) : questions.map((question, index) => {
          const isEssay = getQuestionTypeLabel(question.question_type) === 'Esai';
          const selectedOptions = question.answer?.options || [];
          const correctOptions = question.correct_answer?.options || [];
          const answerText = String(question.answer?.text_answer || '').trim();
          const referenceAnswer = String(question.reference_answer || '').trim();
          const rubric = Array.isArray(question.grading_rubric) ? question.grading_rubric : question.grading_rubric ? [question.grading_rubric] : [];
          const hasCorrectness = !isEssay && selectedOptions.length > 0 && typeof question.answer?.is_correct === 'boolean';
          return (
            <article key={`${question.question_id}-${question.question_order}`} className="rounded-2xl border border-[#000080]/15 p-4 text-[15px] text-[#17242E]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#000080]">Soal {question.question_order || index + 1}</span>
                <span className="rounded-md bg-b8-light px-2 py-1 text-[13px] font-bold text-[#000080]">{getQuestionTypeLabel(question.question_type)}</span>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">{question.question_text || 'Teks soal tidak tersedia.'}</p>
              {question.image_url && <img src={question.image_url} alt={`Gambar soal ${question.question_order || index + 1}`} className="mt-3 max-h-80 w-full rounded-lg object-contain" />}
              <div className="mt-3 rounded-xl bg-b8-light/50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="mb-1 font-bold text-[#000080]">Jawaban siswa</p>
                    {answerText ? <p className="whitespace-pre-wrap leading-relaxed">{answerText}</p> : selectedOptions.length ? (
                      <ul className="space-y-1">{selectedOptions.map((option) => <li key={option.id}>{option.option_label ? `${option.option_label}. ` : ''}{option.option_text}</li>)}</ul>
                    ) : <p className="italic text-[#71808D]">Belum dijawab</p>}
                  </div>
                  {hasCorrectness && (
                    <span role="img" aria-label={question.answer.is_correct ? 'Jawaban benar' : 'Jawaban salah'} className={question.answer.is_correct ? 'text-emerald-600' : 'text-red-600'}>
                      {question.answer.is_correct ? <Check size={20} /> : <X size={20} />}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-2 rounded-xl bg-emerald-50 p-3">
                <p className="mb-1 font-bold text-emerald-800">{isEssay ? 'Jawaban acuan' : 'Jawaban benar'}</p>
                {correctOptions.length ? (
                  <ul className="space-y-1 text-emerald-900">{correctOptions.map((option) => <li key={option.id}>{option.option_label ? `${option.option_label}. ` : ''}{option.option_text}</li>)}</ul>
                ) : <p className="whitespace-pre-wrap text-emerald-900">{referenceAnswer || 'Jawaban acuan belum tersedia.'}</p>}
              </div>
              {isEssay && rubric.length > 0 && (
                <div className="mt-2 rounded-xl bg-[#EAF1FF] p-3">
                  <p className="mb-1 font-bold text-[#000080]">Pedoman penilaian</p>
                  <ul className="list-inside list-disc space-y-1">{rubric.map((item, idx) => <li key={idx}>{typeof item === 'object' && item !== null ? (item.text || item.criterion || JSON.stringify(item)) : String(item)}</li>)}</ul>
                </div>
              )}
              <p className="mt-3 text-right text-[#71808D]">
                {question.answer?.score != null ? `Nilai: ${question.answer.score} / ${question.points ?? '--'}` : 'Belum dinilai'}
              </p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
