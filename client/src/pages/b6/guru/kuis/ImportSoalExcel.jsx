import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Upload,
  ChevronRight,
  FileSpreadsheet,
} from 'lucide-react';
import '../../shared/BankSoal.css';
import { apiFetch } from '../../../../lib/api';
import { b6ApiFetch } from '../../shared/b6-api';
import { getClassLabel, getClassLevel } from '../../shared/b6-utils';
import { useFeedback } from '../../../../components/ui/feedback';

const getImportTypeLabel = (type) => {
  if (type === 'BENAR_SALAH') return 'True / False';
  if (type === 'ESAI') return 'Essay';
  return 'Pilihan Ganda';
};

export default function ImportSoalExcelPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const showFeedback = useFeedback();

  const fromSource = location.state?.from || 'bank-soal';
  const quizId = location.state?.quizId || null;
  const quizContext = location.state?.quizContext || null;
  const quizClassId = quizContext?.classId;
  const quizSubjectId = quizContext?.subjectId;
  const customKelas = location.state?.kelas;
  const customMapel = location.state?.mapel;
  const returnKelas = location.state?.returnKelas;
  const returnMapel = location.state?.returnMapel;

  const [isImporting, setIsImporting] = useState(false);
  const [file, setFile] = useState(null);
  const [bankId, setBankId] = useState(location.state?.bankId || '');
  const [banks, setBanks] = useState([]);
  const [validationResult, setValidationResult] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);
  const [importResult, setImportResult] = useState(null);
  const [quizAttachmentComplete, setQuizAttachmentComplete] = useState(false);
  const importInFlightRef = useRef(false);

  const navigateToBankStep = (step, importNotice = null) => {
    let kelas = returnKelas;
    let mapel = returnMapel;
    if ((!kelas || !mapel) && bankId) {
      const bank = banks.find((item) => String(item.id) === String(bankId));
      const course = bank?.courses?.[0];
      if (bank && course?.classes) {
        kelas = {
          id: course.class_id,
          classId: course.class_id,
          romawi: getClassLevel(course.classes.level || course.classes.name),
          nama: getClassLabel(course.classes.name),
          jumlahMapel: 0,
          materiPreview: '',
          totalSoal: 0,
          mapelList: [],
        };
        mapel = {
          id: bank.id,
          bankId: bank.id,
          courseId: course.id,
          course,
          subjectId: course.subject_id,
          nama: course.subjects?.name || bank.subject_name || bank.name,
          materi: bank.topic_name || bank.name || 'Materi belum ditentukan',
          tipeSoal: 'Lihat jenis soal yang tersedia',
          totalSoal: 0,
        };
      }
    }

    const restoreState = kelas && mapel
      ? {
          bankSoalNavigation: {
            step,
            selectedKelas: kelas,
            selectedMapel: mapel,
            maxUnlockedStep: Math.max(
              step,
              location.state?.hasReachedStepFour ? 4 : 3,
            ),
          },
          restoreStep: step,
          restoreKelas: kelas,
          restoreMapel: mapel,
          hasReachedStepFour: Boolean(location.state?.hasReachedStepFour),
          refreshBankId: bankId,
        }
      : { refreshBankId: bankId, returnToStep: step };
    navigate('/b6/bank-soal', {
      state: { ...restoreState, ...(importNotice ? { importSuccess: importNotice } : {}) },
    });
  };

  const getImportSuccessMessage = (count) => {
    const bank = banks.find((item) => String(item.id) === String(bankId));
    const course = bank?.courses?.[0];
    const subjectName = returnMapel?.nama || course?.subjects?.name || bank?.subject_name;
    const className = returnKelas?.romawi || getClassLevel(course?.classes?.level || course?.classes?.name);
    const bankName = bank?.name || (subjectName && className
      ? `${subjectName} Kelas ${className}`
      : subjectName || 'Bank Soal');
    return `Berhasil mengimpor ${count} soal ke Bank Soal ${bankName}.`;
  };

  const navigateToQuiz = (count) => {
    navigate('/b6/buat-kuis', {
      state: {
        ...quizContext,
        quizId,
        bankId: bankId || quizContext?.bankId,
        returnKelas,
        addedFromImport: true,
        addedQuestionCount: count,
      },
    });
  };

  const attachImportedQuestionsToQuiz = async (result) => {
    if (!quizId) {
      throw new Error('ID kuis tidak ditemukan. Simpan draft kuis sebelum mengimpor soal.');
    }
    if (!Array.isArray(result?.questions) || !result.questions.length) {
      throw new Error('Data ID soal hasil impor tidak tersedia untuk ditambahkan ke kuis.');
    }

    await b6ApiFetch(`/quizzes/${encodeURIComponent(quizId)}/questions`, {
      method: 'POST',
      body: JSON.stringify({ questions: result.questions }),
    });
    setQuizAttachmentComplete(true);
    navigateToQuiz(result.total_imported);
  };

  useEffect(() => {
    if (fromSource !== 'buat-kuis') return undefined;
    let active = true;
    apiFetch('/banks').then((list) => {
      if (!active) return;
      const allBanks = Array.isArray(list) ? list : [];
      const availableBanks = quizClassId && quizSubjectId
        ? allBanks.filter((bank) => (bank.courses || []).some((course) => (
            String(course.class_id) === String(quizClassId)
              && String(course.subject_id) === String(quizSubjectId)
          )))
        : allBanks;
      setBanks(availableBanks);
      setBankId((current) => (
        availableBanks.some((bank) => String(bank.id) === String(current))
          ? current
          : String(availableBanks[0]?.id || '')
      ));
    }).catch((error) => {
      if (active) showFeedback(`Gagal memuat bank soal: ${error.message}`, 'error');
    });
    return () => { active = false; };
  }, [fromSource, quizClassId, quizSubjectId, showFeedback]);

  const handleDownloadTemplate = () => {
    const anchor = document.createElement('a');
    anchor.href = `${import.meta.env.BASE_URL}template_import_soal.xlsx`;
    anchor.download = 'template_import_soal.xlsx';
    anchor.click();
  };

  const handleFileChange = (selectedFile) => {
    if (!selectedFile) return;
    if (!/\.(xlsx|xls)$/i.test(selectedFile.name)) {
      showFeedback('Pilih file dengan format .xlsx atau .xls.', 'error');
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      showFeedback('Ukuran file maksimal 5 MB.', 'error');
      return;
    }
    setFile(selectedFile);
    setValidationResult(null);
    setValidationErrors([]);
    setImportResult(null);
    setQuizAttachmentComplete(false);
  };

  const handleImporSubmit = async () => {
    if (importInFlightRef.current) return;
    importInFlightRef.current = true;
    setIsImporting(true);
    setValidationErrors([]);
    let importConfirmedCount = importResult?.total_imported ?? null;
    try {
      if (importResult) {
        if (fromSource === 'buat-kuis' && !quizAttachmentComplete) {
          await attachImportedQuestionsToQuiz(importResult);
        } else if (fromSource === 'buat-kuis') {
          navigateToQuiz(importResult.total_imported);
        } else {
          navigateToBankStep(3, getImportSuccessMessage(importResult.total_imported));
        }
        return;
      }
      if (fromSource === 'buat-kuis' && !quizId) {
        throw new Error('ID kuis tidak ditemukan. Buka impor dari halaman Buat Kuis setelah draft tersimpan.');
      }
      if (!file) throw new Error('Pilih file Excel terlebih dahulu.');
      if (!bankId) throw new Error('Pilih bank soal tujuan terlebih dahulu.');

      const body = new FormData();
      body.append('excel_file', file);
      if (!validationResult) {
        const result = await apiFetch(`/banks/${encodeURIComponent(bankId)}/questions/import?validateOnly=true`, { method: 'POST', body });
        if (result?.validated !== true || !Array.isArray(result.preview)) {
          throw new Error('Respons pemeriksaan format dari server tidak sesuai; soal belum diimpor.');
        }
        setValidationResult(result);
        showFeedback(`Pemeriksaan format berhasil: ${result.total_valid} soal lolos pemeriksaan dan siap diimpor.`, 'success');
      } else {
        const result = await apiFetch(`/banks/${encodeURIComponent(bankId)}/questions/import`, { method: 'POST', body });
        if (result?.imported !== true || !Number.isInteger(result.total_imported)) {
          throw new Error('Respons impor server tidak sesuai format. Periksa bank soal sebelum mencoba lagi.');
        }
        importConfirmedCount = result.total_imported;
        setImportResult(result);
        if (fromSource === 'buat-kuis') {
          await attachImportedQuestionsToQuiz(result);
        } else {
          const successMessage = getImportSuccessMessage(result.total_imported);
          navigateToBankStep(3, successMessage);
        }
      }
    } catch (error) {
      setValidationErrors(error.errors || []);
      showFeedback(
        importConfirmedCount !== null && fromSource !== 'buat-kuis'
          ? `Impor berhasil, tetapi halaman daftar soal tidak dapat dibuka. ${error.message}`
          : importConfirmedCount !== null && fromSource === 'buat-kuis'
          ? `Soal berhasil disimpan di Bank Soal, tetapi belum ditambahkan ke kuis. ${error.message} Klik tombol lagi untuk mencoba menautkan soal.`
          : `${validationResult ? 'Impor' : 'Pemeriksaan format'} belum berhasil: ${error.message}`,
        importConfirmedCount !== null && fromSource !== 'buat-kuis' ? 'success' : 'error',
      );
    } finally {
      importInFlightRef.current = false;
      setIsImporting(false);
    }
  };

  return (
    <div className="bank-soal-page space-y-6 max-w-7xl mx-auto">
      {/* 1. Breadcrumbs */}
      <nav className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <Link to="/b6/beranda" className="hover:text-slate-600 transition-colors">
          Beranda
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        {fromSource === 'bank-soal' ? (
          <>
            <button type="button" onClick={() => navigateToBankStep(1)} className="hover:text-slate-600 transition-colors">
              Bank Soal
            </button>
            {returnKelas && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <button type="button" onClick={() => navigateToBankStep(2)} className="hover:text-slate-600 transition-colors">
                  Kelas {returnKelas.romawi}
                </button>
              </>
            )}
            {returnMapel && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                <button type="button" onClick={() => navigateToBankStep(3)} className="hover:text-slate-600 transition-colors">
                  {returnMapel.nama}
                </button>
              </>
            )}
          </>
        ) : (
          <button type="button" onClick={() => navigate('/b6/buat-kuis', { state: { quizId: location.state?.quizId, returnKelas: location.state?.returnKelas } })} className="hover:text-slate-600 transition-colors">
            Buat Kuis
          </button>
        )}
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span className="text-[#005b64] font-semibold">Import Soal dari Excel</span>
      </nav>

      {/* 2. Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
          Import Soal dari Excel
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-400">
          {fromSource === 'bank-soal'
            ? `Bank Soal Kelas ${customKelas || 'XI'} • ${customMapel || 'Matematika'}`
            : 'Ulangan Harian Matematika Kelas XI'}
        </p>
      </div>

      {fromSource === 'buat-kuis' && (
        <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <label htmlFor="import-bank" className="block text-xs font-semibold text-slate-700">Bank Soal tujuan</label>
          <select id="import-bank" value={bankId} onChange={(event) => {
            setBankId(event.target.value);
            setValidationResult(null);
            setValidationErrors([]);
            setImportResult(null);
            setQuizAttachmentComplete(false);
          }} className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm">
            {!banks.length && <option value="">Belum ada bank soal</option>}
            {banks.map((bank) => <option key={bank.id} value={bank.id}>{bank.name}</option>)}
          </select>
        </div>
      )}
      {validationErrors.length > 0 && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <h3 className="font-semibold">Perbaiki data pada baris berikut:</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5">{validationErrors.map((item, index) => (
          <li key={`${item.row}-${item.field}-${index}`}>
            <span className="mr-2 inline-flex rounded-md bg-red-50 px-2 py-1 font-semibold text-red-700">
              Perlu perbaikan
            </span>
            Baris {item.row} · {item.field}: {item.message}
          </li>
        ))}</ul>
      </div>}

      {/* 3. Horizontal Stepper (1 Siapkan berkas -> 2 Periksa soal -> 3 Impor) */}
      <div className="excel-import-stepper flex items-center gap-4 text-xs font-semibold text-slate-400">
        <div className="flex items-center gap-2 text-[#005b64]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#008994] text-white text-xs font-bold">
            1
          </span>
          <span>Siapkan berkas</span>
        </div>
        <div className="h-0.5 w-16 bg-cyan-200" />

        <div className="flex items-center gap-2 text-[#005b64]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#008994] text-white text-xs font-bold">
            2
          </span>
          <span>Periksa soal</span>
        </div>
        <div className="h-0.5 w-16 bg-slate-200" />

        <div className="flex items-center gap-2 text-slate-400">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 text-xs font-bold">
            3
          </span>
          <span>{fromSource === 'bank-soal' ? 'Impor ke bank soal' : 'Impor ke kuis'}</span>
        </div>
      </div>

      {/* 4. Dropzone Box & Petunjuk Format Card */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-50 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">Unggah Berkas Excel</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Gunakan template agar format soal sesuai.
            </p>
          </div>
          <button
            onClick={handleDownloadTemplate}
            className="rounded-xl border border-cyan-200 bg-[#e0f7fa] px-4 py-2 text-xs font-semibold text-[#006064] hover:bg-[#b2ebf2] transition-colors"
          >
            Unduh Template Excel
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Petunjuk Format */}
          <div className="space-y-3 rounded-xl bg-slate-50/60 p-4 border border-slate-100 text-xs text-slate-600">
            <h4 className="font-bold text-slate-800">Petunjuk Format</h4>
            <ul className="list-disc list-inside space-y-1.5 text-slate-500">
              <li>Pilih tab Pilihan Ganda, Benar Salah, atau Esai sesuai jenis soal yang ingin dibuat.</li>
              <li>Guru dapat mengisi satu tab saja atau beberapa tab sekaligus.</li>
              <li>PG wajib memiliki pilihan A–E dan kunci A–E; gunakan koma untuk beberapa jawaban benar, misalnya A,C,E.</li>
              <li>True/False memakai kunci TRUE/FALSE; pilihan A–E dikosongkan.</li>
              <li>Essay memakai Jawaban Acuan opsional; pilihan A–E dikosongkan.</li>
              <li>Bobot wajib lebih dari 0; bobot Essay maksimal 10.</li>
              <li>Jangan mengubah nama kolom template.</li>
            </ul>

            <div className="pt-2 border-t border-slate-200/60">
              <span className="font-bold text-slate-700 block mb-1">Kolom wajib</span>
              <p className="text-slate-500">
                Pertanyaan, Pilihan A-E, Kunci, Bobot, Tipe Soal, Jawaban Acuan (kolom Tipe Soal otomatis mengikuti tab pada template)
              </p>
            </div>
          </div>

          {/* Drag & Drop Card */}
          <div className="space-y-3">
            <label className="excel-import-dropzone flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-cyan-300 bg-cyan-50/20 p-8 text-center transition-colors hover:bg-cyan-50/40 cursor-pointer">
              <div className="excel-upload-icon flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-100 text-[#008994] mb-3">
                <Upload className="h-6 w-6 stroke-[2.2]" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                Seret berkas Excel ke sini
              </h3>
              <p className="text-xs font-semibold text-[#005b64] mt-1 hover:underline">
                {file ? file.name : 'atau pilih berkas dari komputer'}
              </p>
              <p className="text-[11px] text-slate-400 mt-2">
                Format .xlsx atau .xls • Maksimal 5 MB
              </p>
              <input type="file" accept=".xlsx,.xls" className="sr-only" onChange={(event) => handleFileChange(event.target.files?.[0])} />
            </label>

            {/* File Info Card (Uploaded State) */}
            {file && <div className="excel-selected-file flex items-center justify-between rounded-xl border border-cyan-200/80 bg-cyan-50/50 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-cyan-200 text-[#000080]">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <div>
                    <h4 className="text-xs font-bold text-slate-800">{file.name}</h4>
                  <p className="text-[11px] text-slate-500">
                    {(file.size / 1024).toFixed(1)} KB • Menunggu pemeriksaan format
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#005b64]">Dipilih</span>
            </div>}
          </div>
        </div>
      </div>

      {/* 5. Pratinjau Soal Card */}
      <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-50 pb-4">
          <h2 className="text-base font-bold text-slate-800">
            Pratinjau Soal
          </h2>
          <span className="rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {importResult ? 'Selesai' : validationResult ? 'Pemeriksaan selesai' : 'Menunggu pemeriksaan'}
          </span>
        </div>

        {/* 4 Mini Stat Badges */}
        <div className="excel-import-stats grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="excel-import-stat rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
            <span className="text-2xl font-bold text-[#005b64]">{validationResult?.total_valid ?? 0}</span>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Total soal</p>
          </div>
          <div className="excel-import-stat rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
            <span className="text-2xl font-bold text-[#008994]">{validationResult?.total_valid ?? 0}</span>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Sesuai Format</p>
          </div>
          <div className="excel-import-stat rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
            <span className="text-2xl font-bold text-slate-800">{validationErrors.length}</span>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Perlu perbaikan</p>
          </div>
          <div className="excel-import-stat rounded-xl border border-slate-100 bg-slate-50/50 p-3.5">
            <span className="text-2xl font-bold text-[#005b64]">{validationResult?.total_points ?? 0}</span>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Total poin</p>
          </div>
        </div>

        {/* Validation Table */}
        <div className="overflow-x-auto">
          <table className="excel-preview-table w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/60 font-semibold text-slate-500">
              <tr>
                <th className="py-2.5 px-3 w-12">No.</th>
                <th className="py-2.5 px-3">Pertanyaan</th>
                <th className="py-2.5 px-3">Jenis Soal</th>
                <th className="py-2.5 px-3">Kunci / Acuan</th>
                <th className="py-2.5 px-3">Bobot</th>
                <th className="py-2.5 px-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {!file && <tr><td colSpan="6" className="py-8 text-center text-slate-400">Pilih file untuk memeriksa format soal.</td></tr>}
              {file && !validationResult && <tr><td colSpan="6" className="py-8 text-center text-slate-400">File siap diperiksa oleh server.</td></tr>}
              {validationResult?.preview?.map((question) => <tr key={question.row}>
                <td className="py-2.5 px-3">{question.row}</td>
                <td className="py-2.5 px-3">
                  <div>{question.question_text}</div>
                  {question.question_type === 'PILIHAN_GANDA' && <div className="mt-1 text-[11px] text-slate-500">
                    {(question.options || []).map((option) => `${option.option_label}. ${option.option_text}`).join(' · ')}
                  </div>}
                </td>
                <td className="py-2.5 px-3">{getImportTypeLabel(question.question_type)}</td>
                <td className="py-2.5 px-3">{question.question_type === 'ESAI'
                  ? (question.reference_answer || '—')
                  : question.question_type === 'BENAR_SALAH'
                    ? (question.options?.find((option) => option.is_correct)?.option_text || '—')
                    : ((question.options || []).filter((option) => option.is_correct)
                        .map((option) => option.option_label)
                        .filter(Boolean)
                        .join(', ') || '—')}</td>
                <td className="py-2.5 px-3">{question.default_points}</td>
                <td className="py-2.5 px-3 text-right text-emerald-700">Format sesuai</td>
              </tr>)}
              {validationResult && validationResult.total_valid > validationResult.preview.length && <tr><td colSpan="6" className="py-2 text-center text-slate-400">Pratinjau menampilkan {validationResult.preview.length} dari {validationResult.total_valid} soal yang sesuai format.</td></tr>}
              {importResult && <tr><td colSpan="6" className="py-2 text-center font-semibold text-emerald-700">{importResult.total_imported} soal berhasil disimpan.</td></tr>}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-slate-400 pt-2 border-t border-slate-50">
          {importResult
            ? fromSource === 'buat-kuis'
              ? quizAttachmentComplete
                ? 'Soal sudah tersimpan di Bank Soal dan ditambahkan ke kuis ini.'
                : 'Soal sudah tersimpan di Bank Soal, tetapi belum ditambahkan ke kuis.'
              : 'Data soal sudah disimpan ke bank soal yang dipilih.'
            : validationResult
              ? 'Periksa pratinjau, lalu lanjutkan untuk menyimpan soal ke bank soal.'
              : 'Belum ada soal yang disimpan sebelum pemeriksaan format dari server berhasil.'}
        </p>
      </div>

      {/* 6. Bottom Action Buttons: Kembali & Impor 3 Soal */}
      <div className="flex items-center justify-between pt-2">
        <button
          onClick={() => {
            if (fromSource === 'bank-soal') {
              navigateToBankStep(4);
            } else {
              navigate('/b6/buat-kuis', {
                state: {
                  ...quizContext,
                  quizId,
                  bankId,
                  returnKelas,
                },
              });
            }
          }}
          className="rounded-xl bg-[#e6f7f8] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#005b64] hover:bg-[#d5f0f2] transition-colors"
        >
          Kembali
        </button>

        <button
          onClick={handleImporSubmit}
          disabled={isImporting || (!file && !importResult)}
          className="rounded-xl bg-[#004d57] px-6 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#003c44] shadow-xs transition-colors disabled:opacity-60"
        >
          {isImporting
            ? (importResult
              ? 'Menambahkan ke kuis...'
              : validationResult ? 'Menyimpan...' : 'Memeriksa format...')
            : importResult
              ? fromSource === 'buat-kuis'
                ? quizAttachmentComplete ? 'Kembali ke Buat Kuis' : 'Coba tambahkan ke kuis lagi'
                : 'Lihat Soal di Bank Soal'
              : validationResult
                ? `Import ${validationResult.total_valid} Soal`
                : 'Unggah untuk diperiksa'}
        </button>
      </div>
    </div>
  );
}
