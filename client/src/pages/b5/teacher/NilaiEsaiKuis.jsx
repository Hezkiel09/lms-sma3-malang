import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { b6ApiFetch } from '../../b6/shared/b6-api';
import { getQuestionTypeLabel } from '../../b6/shared/b6-utils';
import { prepareEssayGrades } from './essay-grading';

export default function NilaiEsaiKuis({ row, onClose, onSaved }) {
  const [questions, setQuestions] = useState([]);
  const [scores, setScores] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    b6ApiFetch(`/attempts/${encodeURIComponent(row.attempt_id)}/recap`, { signal: controller.signal })
      .then((detail) => {
        if (controller.signal.aborted) return;
        const essayQuestions = (Array.isArray(detail?.questions) ? detail.questions : [])
          .filter((question) => getQuestionTypeLabel(question.question_type) === 'Esai');
        setQuestions(essayQuestions);
        setScores(Object.fromEntries(essayQuestions.map((question) => [
          String(question.question_id), question.answer?.score == null ? '' : String(question.answer.score),
        ])));
      })
      .catch((err) => { if (!controller.signal.aborted) setError(err.message || 'Gagal memuat jawaban siswa.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [row.attempt_id]);

  const save = async () => {
    let grades;
    try {
      grades = prepareEssayGrades(questions, scores);
    } catch (err) {
      setError(err.message);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await b6ApiFetch(`/attempts/${encodeURIComponent(row.attempt_id)}/grade-manual`, {
        method: 'POST',
        body: JSON.stringify({ grades }),
      });
      onSaved();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan nilai esai.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="nilai-esai-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <h3 id="nilai-esai-title" className="text-[20px] font-bold text-[#17242E]">Penilaian Esai</h3>
            <p className="mt-1 text-[15px] text-[#71808D]">{row.student_name} · {row.assessment_title}</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Tutup penilaian esai" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"><X size={20} /></button>
        </div>

        {loading ? (
          <p className="py-6 text-[15px] text-[#71808D]">Memuat soal dan jawaban siswa...</p>
        ) : !questions.length && !error ? (
          <p className="py-6 text-[15px] text-[#71808D]">Tidak ada soal esai pada kuis ini.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {questions.map((question, index) => {
              const rubric = Array.isArray(question.grading_rubric) ? question.grading_rubric : question.grading_rubric ? [question.grading_rubric] : [];
              return (
                <article key={question.question_id} className="rounded-xl border border-[#DFE5F1] p-4 text-[15px] text-[#17242E]">
                  <p style={{ fontWeight: 700 }}>Soal {question.question_order || index + 1}</p>
                  <p className="mt-2 whitespace-pre-wrap">{question.question_text || 'Teks soal tidak tersedia.'}</p>
                  {question.image_url && <img src={question.image_url} alt={`Gambar soal ${question.question_order || index + 1}`} className="mt-3 max-h-80 w-full object-contain" />}
                  <div className="mt-3 rounded-lg bg-slate-50 p-3">
                    <p style={{ fontWeight: 700 }}>Jawaban siswa</p>
                    <p className="mt-1 whitespace-pre-wrap">{String(question.answer?.text_answer || '').trim() || 'Belum dijawab'}</p>
                  </div>
                  <div className="mt-2 rounded-lg bg-emerald-50 p-3">
                    <p style={{ fontWeight: 700 }}>Jawaban acuan</p>
                    <p className="mt-1 whitespace-pre-wrap">{question.reference_answer || 'Jawaban acuan belum tersedia.'}</p>
                  </div>
                  {rubric.length > 0 && (
                    <div className="mt-2 rounded-lg bg-[#EAF1FF] p-3">
                      <p style={{ fontWeight: 700 }}>Pedoman penilaian</p>
                      <ul className="mt-1 list-inside list-disc">{rubric.map((item, idx) => <li key={idx}>{typeof item === 'object' && item !== null ? (item.text || item.criterion || JSON.stringify(item)) : String(item)}</li>)}</ul>
                    </div>
                  )}
                  <label className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <span>Nilai esai (maks. {question.points})</span>
                    <input type="number" min="0" max={question.points} step="0.01" value={scores[String(question.question_id)] ?? ''} onChange={(event) => setScores((current) => ({ ...current, [String(question.question_id)]: event.target.value }))} aria-label={`Nilai esai soal ${question.question_order || index + 1}`} style={{ fontSize: 16 }} className="w-24 rounded-lg border border-[#CDD9ED] px-3 py-2 text-right" />
                  </label>
                </article>
              );
            })}
          </div>
        )}
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-[15px] text-red-700">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} style={{ fontSize: 15 }} className="rounded-xl border border-[#CDD9ED] px-4 py-2 text-[#17242E] hover:bg-slate-50 disabled:opacity-50">Batal</button>
          <button type="button" disabled={loading || saving || !questions.length} onClick={save} style={{ fontSize: 15 }} className="rounded-xl bg-[#000080] px-4 py-2 text-white hover:bg-[#000060] disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan Nilai Esai'}</button>
        </div>
      </div>
    </div>
  );
}
