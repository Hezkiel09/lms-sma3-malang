import React, { useState, useEffect } from 'react';
import {
    ArrowLeft, FileText, Download, Calendar, Clock, CheckCircle,
    Upload, Trash2, AlertCircle, Bold, Italic, Underline,
    List, Loader2, ExternalLink, Save, CheckCircle2
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import ToastB5 from '../../../components/B5/ToastB5';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';
import { getStudentAssignmentDetail, submitStudentAssignment } from './studentApi';

const KirimTugasSiswa = ({
    tugasId,
    onKembali,
    onKeDashboard,
    onKirimSukses,
    onKeProfil,
    onPilihNotif
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [catatan, setCatatan] = useState('');
    const [tugas, setTugas] = useState(null);
    const [existingSubmission, setExistingSubmission] = useState(null);
    const [isEditingMode, setIsEditingMode] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(true);
    const [selectedFile, setSelectedFile] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState(null);

    const fetchDetail = async () => {
        if (!tugasId) {
            setLoadingDetail(false);
            return;
        }
        try {
            setLoadingDetail(true);
            const data = await getStudentAssignmentDetail(tugasId);
            setTugas(data);

            if (data?.submission || data?.existing_submission) {
                const sub = data.submission || data.existing_submission;
                setExistingSubmission(sub);
                setCatatan(sub.notes || '');
            }
        } catch (err) {
            console.error('Error fetching detail tugas in KirimTugas:', err);
        } finally {
            setLoadingDetail(false);
        }
    };

    const [isDragging, setIsDragging] = useState(false);
    const [toast, setToast] = useState({ message: '', type: 'success' });

    useEffect(() => {
        fetchDetail();
    }, [tugasId]);

    useEffect(() => {
        const preventWindowDrop = (e) => {
            e.preventDefault();
        };
        window.addEventListener('dragover', preventWindowDrop);
        window.addEventListener('drop', preventWindowDrop);
        return () => {
            window.removeEventListener('dragover', preventWindowDrop);
            window.removeEventListener('drop', preventWindowDrop);
        };
    }, []);

    const allowedFormats = String(tugas?.submission_type || 'PDF')
        .split(',')
        .map((f) => f.trim().toUpperCase())
        .filter(Boolean);

    const FORMAT_EXT_MAP = {
        PDF: ['.pdf'],
        DOC: ['.doc', '.docx'],
        ZIP: ['.zip', '.rar'],
        PPTX: ['.ppt', '.pptx'],
        VIDEO: ['.mp4', '.mov', '.avi', '.mkv', '.webm'],
        JPG: ['.jpg', '.jpeg'],
        PNG: ['.png'],
        CATATAN: [],
    };

    const allowedExtensions = Array.from(
        new Set(
            allowedFormats.flatMap((fmt) => FORMAT_EXT_MAP[fmt] || [])
        )
    );
    const acceptAttr = allowedExtensions.length > 0 ? allowedExtensions.join(',') : '.pdf';

    const processSelectedFile = (file) => {
        setErrorMessage(null);
        if (!file) return;

        const fileNameLower = String(file.name || '').toLowerCase();
        const ext = fileNameLower.includes('.') ? `.${fileNameLower.split('.').pop()}` : '';
        if (allowedExtensions.length > 0 && !allowedExtensions.includes(ext)) {
            setErrorMessage(`Format file tidak didukung. Format yang diizinkan: ${allowedFormats.join(', ')}.`);
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setErrorMessage('Ukuran file melebihi batas maksimal 5 MB.');
            return;
        }

        setSelectedFile(file);
    };

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            processSelectedFile(e.target.files[0]);
            e.target.value = '';
        }
    };

    const handleDragEnter = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragging) setIsDragging(true);
    };

    const handleDragLeave = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsDragging(false);
        }
    };

    const handleDrop = (e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const droppedFile = e.dataTransfer?.files?.[0];
        if (droppedFile) {
            processSelectedFile(droppedFile);
        }
    };

    const handleHapusFile = () => {
        setSelectedFile(null);
        setErrorMessage(null);
        const fileInput = document.getElementById('upload-file-tugas');
        if (fileInput) fileInput.value = '';
    };

    const handleSubmit = async (e) => {
        e?.preventDefault();
        setErrorMessage(null);

        if (!selectedFile && !existingSubmission) {
            setErrorMessage('Harap pilih berkas tugas (PDF) terlebih dahulu sebelum mengirim.');
            return;
        }

        try {
            setIsSubmitting(true);
            const formData = new FormData();
            if (selectedFile) {
                formData.append('file', selectedFile);
            }
            if (catatan.trim()) {
                formData.append('notes', catatan.trim());
            }

            await submitStudentAssignment(tugasId || tugas?.id, formData);

            const successMsg = existingSubmission
                ? 'Tugas berhasil diperbarui (diunggah ulang)!'
                : 'Tugas berhasil dikumpulkan!';
            sessionStorage.setItem('b5_student_toast', successMsg);
            setToast({ message: successMsg, type: 'success' });
            setIsEditingMode(false);
            if (onKirimSukses) {
                onKirimSukses(successMsg);
            } else {
                fetchDetail();
            }
        } catch (err) {
            console.error('Error submitting assignment:', err);
            setErrorMessage(err.message || 'Gagal mengumpulkan tugas. Silakan coba lagi.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >
            <ToastB5
                message={toast.message}
                type={toast.type}
                onClose={() => setToast({ message: '', type: 'success' })}
            />
            <SidebarSiswa
                menuAktif="beranda"
                onPilihMenu={(menu) => {
                    if (menu === 'beranda' && onKembali) onKembali();
                }}
            />

            <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,136,168,0.12)] border-l border-[#E6E6FA]">
                <TopbarSiswa
                    searchTerm={searchTerm}
                    onSearchChange={(val) => setSearchTerm(val)}
                    placeholder="Cari informasi..."
                    onKeProfil={onKeProfil}
                    onPilihNotif={onPilihNotif}
                />

                {/* BREADCRUMB */}
                {(() => {
                    const activeCourseId = tugas?.course_id || localStorage.getItem('student_active_course_id');
                    let savedCourseName = '';
                    try {
                        const saved = JSON.parse(localStorage.getItem('student_active_course_data') || 'null');
                        if (saved && (!activeCourseId || saved.id === activeCourseId)) {
                            savedCourseName = saved.nama || saved.title || '';
                        }
                    } catch { /* ignore */ }
                    const courseLabel =
                        tugas?.course_name ||
                        tugas?.kelas_nama ||
                        savedCourseName ||
                        'Mata Pelajaran';
                    const tugasTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=tugas` : '/kelas-saya';
                    const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : '/kelas-saya';

                    return (
                        <BreadcrumbB5
                            backTo={tugasId ? `/kelas/detail/tugas/${tugasId}` : tugasTabUrl}
                            onBack={onKembali}
                            items={[
                                { label: 'Beranda', to: '/dashboard-siswa' },
                                { label: 'Kelas Saya', to: '/kelas-saya' },
                                { label: courseLabel, to: courseUrl },
                                { label: 'Tugas', to: tugasTabUrl },
                                {
                                    label: tugas?.title || 'Detail Tugas',
                                    to: tugasId ? `/kelas/detail/tugas/${tugasId}` : undefined,
                                    onClick: !tugasId ? onKembali : undefined,
                                },
                                { label: 'Kirim Tugas' },
                            ]}
                        />
                    );
                })()}

                {/* ALERT ERROR JIKA ADA */}
                {errorMessage && (
                    <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-2.5 text-[15px]">
                        <AlertCircle size={18} className="shrink-0" />
                        <span className="font-medium">{errorMessage}</span>
                    </div>
                )}

                {/* KARTU 1: DETAIL TUGAS */}
                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full mb-6">
                    <div>
                        <h1 className="text-[28px] font-bold text-[#17242E]">
                            {tugas?.title || 'Latihan Mandiri: Grafik Parabola'}
                        </h1>
                        <p className="text-[15px] font-medium text-[#71808D] mt-1">
                            Kelas: {tugas?.kelas_nama || 'Matematika Kelas X-A'}
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#E6E6FA] text-[#000080] flex items-center justify-center font-bold text-[16px] shadow-2xs shrink-0">
                            {tugas?.guru_nama ? tugas.guru_nama.charAt(0).toUpperCase() : 'G'}
                        </div>
                        <div>
                            <p className="text-[15px] font-semibold text-[#17242E]">
                                {tugas?.guru_nama || 'Guru Pengampu'}
                            </p>
                            <p className="text-[15px] font-medium text-[#71808D]">
                                {tugas?.guru_role || 'Guru Mata Pelajaran'}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Tanggal Mulai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Calendar size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.start_date || '20 Jan 2026'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Waktu Mulai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Clock size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.start_time || '10:00 AM'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Tanggal Selesai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Calendar size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.due_date || '27 Jan 2026'}</span>
                            </div>
                        </div>
                        <div className="p-4 rounded-2xl border border-[#000080]/15 bg-[#F8FAFC] space-y-1">
                            <p className="text-[12px] font-semibold uppercase tracking-wider text-[#000080]">Waktu Selesai</p>
                            <div className="flex items-center gap-2 text-[14px] font-medium text-[#17242E]">
                                <Clock size={15} className="text-[#000080] shrink-0" />
                                <span>{tugas?.due_time || '23:59'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Instruksi</h2>
                        <div className="p-5 rounded-2xl bg-[#E6E6FA]/40 border border-[#000080]/15 space-y-3 text-[15px] font-medium text-[#17242E] leading-relaxed">
                            <div
                                className="[&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-1.5"
                                dangerouslySetInnerHTML={{
                                    __html: sanitizeRichHtml(tugas?.instructions || 'Selesaikan soal sesuai petunjuk guru.'),
                                }}
                            />
                        </div>
                    </div>

                    {tugas?.assignment_files && tugas.assignment_files.length > 0 && (
                        <div className="space-y-3">
                            <h2 className="text-[18px] font-bold text-[#17242E]">Lampiran Tugas</h2>
                            {tugas.assignment_files.map((file, idx) => (
                                <div key={file.id || idx} className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-50 border border-[#000080]/15 rounded-2xl">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl shrink-0">
                                            <FileText size={20} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[15px] font-semibold text-[#17242E] truncate">{file.file_name || 'Lampiran Tugas'}</p>
                                            <p className="text-[15px] font-medium text-[#71808D]">
                                                {file.file_type || 'PDF'} • {file.file_size_formatted || `${Math.round((file.file_size || 0) / 1024)} KB`}
                                            </p>
                                        </div>
                                    </div>
                                    {file.signed_url || file.file_url ? (
                                        <a
                                            href={file.signed_url || file.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs inline-flex items-center justify-center shrink-0"
                                            title="Unduh lampiran"
                                        >
                                            <Download size={18} />
                                        </a>
                                    ) : null}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="space-y-3 pt-2 border-t border-gray-100">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Jenis Pengumpulan</h2>
                        <div className="flex flex-wrap gap-2">
                            {allowedFormats.map((fmt) => (
                                <span
                                    key={fmt}
                                    className="px-4 py-2 rounded-xl bg-[#E6E6FA] border border-[#000080]/20 text-[#000080] font-semibold text-[15px] inline-flex items-center gap-2"
                                >
                                    <CheckCircle size={16} className="text-[#000080]" /> {fmt}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>

                {/* KARTU 2: FORM PENGUMPULAN & STATUS EDIT */}
                <div className="bg-white p-8 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-6 w-full">
                    <div className="flex flex-wrap justify-between items-center gap-3 border-b border-gray-100 pb-4">
                        <h2 className="text-[18px] font-bold text-[#17242E]">Pengumpulan Tugas</h2>
                        {existingSubmission && !isEditingMode && (
                            <button
                                type="button"
                                onClick={() => setIsEditingMode(true)}
                                className="px-4 py-2 bg-[#E6E6FA] text-[#000080] hover:bg-[#000080] hover:text-white rounded-xl text-[15px] font-semibold transition cursor-pointer"
                            >
                                Edit / Unggah Ulang Tugas
                            </button>
                        )}
                    </div>

                    {existingSubmission && !isEditingMode ? (
                        <div className="space-y-4">
                            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-3">
                                <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
                                <div>
                                    <p className="text-[15px] font-semibold text-emerald-800">Tugas Telah Dikumpulkan</p>
                                    <p className="text-[15px] font-medium text-emerald-700">Terakhir dikirim: {existingSubmission.updated_at || 'Baru saja'}</p>
                                </div>
                            </div>

                            {existingSubmission.file_url && (
                                <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gray-50 border border-[#000080]/15 rounded-2xl text-[15px]">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <FileText size={18} className="text-[#000080] shrink-0" />
                                        <span className="font-semibold truncate">{existingSubmission.file_name || 'Berkas Tugas Terkirim.pdf'}</span>
                                    </div>
                                    <a href={existingSubmission.file_url} target="_blank" rel="noreferrer" className="text-[#000080] hover:underline font-semibold flex items-center gap-1 shrink-0">
                                        Lihat Berkas <ExternalLink size={15} />
                                    </a>
                                </div>
                            )}

                            {existingSubmission.notes && (
                                <div className="p-4 bg-gray-50 rounded-2xl text-[15px] font-medium text-[#17242E] space-y-1 border border-[#000080]/10">
                                    <span className="font-semibold block text-[#17242E]">Catatan Siswa:</span>
                                    <p>{existingSubmission.notes}</p>
                                </div>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-6">
                            {existingSubmission && (
                                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-[15px] font-medium text-amber-800 flex flex-wrap items-center justify-between gap-2">
                                    <span>Anda sedang dalam mode <strong className="font-semibold">Edit Pengumpulan</strong>. Mengunggah file baru akan menggantikan file sebelumnya.</span>
                                    <button type="button" onClick={() => setIsEditingMode(false)} className="underline font-semibold cursor-pointer">Batal</button>
                                </div>
                            )}

                            <div className="space-y-2">
                                <label className="text-[15px] font-semibold text-[#17242E] block">Catatan Tambahan (Opsional):</label>
                                <div className="border border-[#000080]/20 rounded-2xl overflow-hidden bg-white">
                                    <div className="bg-[#F8FAFC] border-b border-gray-200 px-3 py-2 flex flex-wrap items-center gap-2 text-[#17242E] text-[15px]">
                                        <button type="button" onClick={() => document.execCommand('bold', false, null)} className="p-1.5 hover:bg-[#E6E6FA] rounded"><Bold size={15} /></button>
                                        <button type="button" onClick={() => document.execCommand('italic', false, null)} className="p-1.5 hover:bg-[#E6E6FA] rounded"><Italic size={15} /></button>
                                        <button type="button" onClick={() => document.execCommand('underline', false, null)} className="p-1.5 hover:bg-[#E6E6FA] rounded"><Underline size={15} /></button>
                                        <button type="button" onClick={() => document.execCommand('insertUnorderedList', false, null)} className="p-1.5 hover:bg-[#E6E6FA] rounded"><List size={15} /></button>
                                    </div>

                                    <div
                                        contentEditable="true"
                                        dir="ltr"
                                        style={{ direction: 'ltr', unicodeBidi: 'bidi-override', textAlign: 'left' }}
                                        onInput={(e) => setCatatan(e.currentTarget.textContent || '')}
                                        className="w-full p-4 text-[15px] font-medium text-[#17242E] focus:outline-none min-h-[120px] text-left"
                                        placeholder="Tulis catatan atau keterangan untuk guru di sini..."
                                    ></div>
                                    <div className="px-4 py-2 border-t border-gray-100 text-[15px] font-medium text-[#71808D] text-right">
                                        {catatan.trim().length > 0 ? `${catatan.trim().split(/\s+/).length} kata` : '0 kata'}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h3 className="text-[15px] font-semibold text-[#17242E] uppercase tracking-wider">BERKAS TUGAS *</h3>
                                <div
                                    onDragEnter={handleDragEnter}
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={handleDrop}
                                    className={`border-2 border-dashed rounded-2xl p-8 text-center transition ${
                                        isDragging
                                            ? 'border-[#000080] bg-[#E6E6FA]/60'
                                            : 'border-[#000080]/25 bg-[#E6E6FA]/20 hover:bg-[#E6E6FA]/35'
                                    }`}
                                >
                                    <input
                                        type="file"
                                        id="upload-file-tugas"
                                        className="hidden"
                                        onChange={handleFileChange}
                                        accept={acceptAttr}
                                    />
                                    <label htmlFor="upload-file-tugas" className="cursor-pointer flex flex-col items-center space-y-2">
                                        <div className="p-3 bg-white text-[#000080] rounded-2xl shadow-xs">
                                            <Upload size={24} />
                                        </div>
                                        <p className="text-[15px] font-semibold text-[#17242E]">
                                            {isDragging ? 'Lepaskan berkas di sini' : 'Klik untuk mengunggah atau seret & lepaskan berkas'}
                                        </p>
                                        <p className="text-[15px] font-medium text-[#71808D]">
                                            {allowedFormats.join(', ')} (Maksimal 5 MB)
                                        </p>
                                    </label>
                                </div>

                                {selectedFile ? (
                                    <div className="space-y-2 pt-2">
                                        <div className="flex items-center justify-between p-3.5 bg-[#E6E6FA]/40 border border-[#000080]/15 rounded-2xl">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="p-2 bg-white text-[#000080] rounded-xl shadow-2xs shrink-0">
                                                    <FileText size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[15px] font-semibold text-[#17242E] truncate">{selectedFile.name}</p>
                                                    <p className="text-[15px] font-medium text-[#71808D]">
                                                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Siap dikirim
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleHapusFile}
                                                className="p-2 text-red-500 hover:bg-red-50 rounded-xl cursor-pointer shrink-0"
                                                title="Hapus berkas"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-2 text-amber-700 text-[15px] font-medium pt-1">
                                        <AlertCircle size={16} className="shrink-0" />
                                        <span>{existingSubmission ? 'Pilih file baru jika ingin mengganti file sebelumnya' : 'Belum ada berkas tugas yang dipilih'}</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-gray-100">
                                {existingSubmission && (
                                    <button
                                        type="button"
                                        onClick={() => setIsEditingMode(false)}
                                        disabled={isSubmitting}
                                        className="px-6 py-3 rounded-2xl text-[15px] font-semibold text-[#71808D] hover:bg-gray-100 transition cursor-pointer"
                                    >
                                        Batal
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={isSubmitting || (!selectedFile && !existingSubmission)}
                                    className={`px-8 py-3 rounded-2xl text-[15px] font-semibold text-white transition flex items-center gap-2 shadow-sm ${isSubmitting || (!selectedFile && !existingSubmission)
                                            ? 'bg-gray-300 cursor-not-allowed shadow-none'
                                            : 'bg-[#000080] hover:bg-[#000060] cursor-pointer'
                                        }`}
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" />
                                            <span>MENYIMPAN...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Save size={16} />
                                            <span>{existingSubmission ? 'SIMPAN PERUBAHAN' : 'KIRIM TUGAS'}</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    )}
                </div>

            </main>
        </div>
    );
};

export default KirimTugasSiswa;