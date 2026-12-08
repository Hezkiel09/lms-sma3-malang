import React, { useState, useEffect } from 'react';
import { b5Fetch as fetch } from '../../../lib/api.js';
import { 
  ArrowLeft, Trash2, FileText, Download, 
  Calendar, BookOpen, CheckCircle, Layers, ExternalLink, Paperclip 
} from 'lucide-react';
import SidebarGuru from './SidebarGuru'; // <--- Komponen Sidebar Terpisah
import TopbarGuru from './TopbarGuru';     // <--- Komponen Topbar Terpisah
import BreadcrumbB5, { getTeacherGradeLevel } from '../../../components/B5/BreadcrumbB5';
import ConfirmDeleteModal from '../../../components/B5/ConfirmDeleteModal';
import ToastB5 from '../../../components/B5/ToastB5';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const getFileExtension = (fileName = '') => {
  const parts = String(fileName || '').toLowerCase().split('.');
  return parts.length > 1 ? parts.pop() : '';
};

const isPdfFile = (file) => {
  const fType = String(file?.file_type || '').toLowerCase();
  const ext = getFileExtension(file?.file_name);
  return fType === 'application/pdf' || ext === 'pdf';
};

const isImageFile = (file) => {
  const fType = String(file?.file_type || '').toLowerCase();
  const ext = getFileExtension(file?.file_name);
  return fType.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext);
};

const getFileTypeLabel = (fileName = '', fileType = '') => {
  const fType = String(fileType || '').toLowerCase();
  const ext = getFileExtension(fileName);
  if (fType === 'link') return 'Tautan URL';
  if (ext === 'pdf' || fType === 'application/pdf') return 'PDF File';
  if (['doc', 'docx'].includes(ext) || fType.includes('wordprocessingml') || fType === 'application/msword') return 'Word Document';
  if (['ppt', 'pptx'].includes(ext) || fType.includes('presentationml') || fType.includes('powerpoint')) return 'PowerPoint';
  if (['xls', 'xlsx'].includes(ext) || fType.includes('spreadsheetml') || fType.includes('excel')) return 'Excel Spreadsheet';
  if (['zip', 'rar'].includes(ext) || fType.includes('zip')) return 'Arsip ZIP';
  if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || fType.startsWith('image/')) return 'Gambar';
  return ext ? `File ${ext.toUpperCase()}` : 'Dokumen';
};

const extractYouTubeVideoId = (url = '') => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v') || null;
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (['shorts', 'embed', 'live'].includes(parts[0])) {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
};

const terjemahkanStatusMateri = (status) => {
  const statusTerjemahan = {
    published: 'Diterbitkan',
    draft: 'Draf',
    active: 'Aktif',
    inactive: 'Nonaktif',
  };
  const statusNormal = String(status || 'published').toLowerCase();

  return statusTerjemahan[statusNormal] || status;
};

const DetailFileGuru = ({ materialId, courseId, onKembali, onDelete, onKeProfil, onPilihNotif }) => {
  const [material, setMaterial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchMaterialDetail = async () => {
    if (!materialId) return;
    
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/api/v1/b5/materials/${materialId}`);
      
      if (!response.ok) {
        throw new Error('Gagal memuat detail materi dari server');
      }
      
      const result = await response.json();
      console.log("DATA DETAIL MATERI:", result.data);
      setMaterial(result.data);
    } catch (err) {
      console.error('Error fetching detail materi:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorToast, setErrorToast] = useState('');

  const handleDelete = () => {
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setIsDeleting(true);
      const res = await fetch(`${API_BASE_URL}/api/v1/b5/materials/${materialId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Gagal menghapus materi.');
      }
      setIsDeleteModalOpen(false);
      if (onDelete) onDelete(material);
      else if (onKembali) onKembali(material);
    } catch (err) {
      setErrorToast('Gagal menghapus materi: ' + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    fetchMaterialDetail();
  }, [materialId]);

  if (loading) {
    return (
      <div
        className="flex justify-center items-center h-screen bg-white text-[15px] font-bold text-[#71808D]"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        Memuat detail materi...
      </div>
    );
  }

  if (error && !material) {
    return (
      <div
        className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        <SidebarGuru 
          menuAktif="beranda" 
          onPilihMenu={(menu) => {
            if (menu === 'beranda' && onKembali) onKembali();
          }} 
        />
        <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
          <button onClick={() => onKembali?.(material)} className="p-2.5 hover:bg-[#E6E6FA] hover:text-[#000080] rounded-xl transition text-[#71808D] mb-4 flex items-center gap-2 cursor-pointer font-bold">
            <ArrowLeft size={18} /> Kembali
          </button>
          <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-[15px] font-bold">
            {error}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={errorToast}
        type="error"
        onClose={() => setErrorToast('')}
      />
      
      {/* SIDEBAR TERPISAH */}
      <SidebarGuru 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda' && onKembali) onKembali();
        }} 
      />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
        
        {/* TOPBAR GURU */}
        <TopbarGuru 
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari informasi..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB */}
        {(() => {
          const activeCourseId = material?.course_id || material?.section?.course_id || courseId || localStorage.getItem('teacher_active_course_id');
          let savedCourseName = '';
          try {
            const saved = JSON.parse(localStorage.getItem('teacher_active_course_data') || 'null');
            if (saved && (!activeCourseId || saved.id === activeCourseId)) {
              savedCourseName = saved.nama || saved.title || '';
            }
          } catch { /* ignore */ }
          const courseLabel =
            material?.course_name ||
            material?.course_title ||
            (material?.subject_name && material?.class_name ? `${material.subject_name} ${material.class_name}` : material?.subject_name) ||
            savedCourseName ||
            'Mata Pelajaran';
          const tingkat = getTeacherGradeLevel(courseLabel || material?.class_name);
          const kelasListUrl = `/kelas/${tingkat}`;
          const courseUrl = activeCourseId ? `/kelas/detail/${activeCourseId}` : kelasListUrl;
          const materiTabUrl = activeCourseId ? `/kelas/detail/${activeCourseId}?tab=materi` : kelasListUrl;

          return (
            <BreadcrumbB5
              backTo={materiTabUrl}
              onBack={() => onKembali?.(material)}
              items={[
                { label: 'Beranda', to: '/dashboard' },
                { label: `Kelas ${tingkat}`, to: kelasListUrl },
                { label: courseLabel, to: courseUrl },
                { label: 'Materi', to: materiTabUrl },
                { label: material?.title || 'Detail Materi' },
              ]}
            />
          );
        })()}

        {/* HEADER JUDUL & TOMBOL HAPUS */}
        <div className="flex flex-wrap justify-between items-start gap-4 mb-6 w-full">
          <div>
            <h1 className="text-[28px] font-bold text-[#17242E]">{material?.title || 'Tanpa Judul'}</h1>
            
            {/* SUB-INFO META */}
            <div className="flex flex-wrap items-center gap-3 mt-2 text-[15px] font-bold text-[#71808D]">
              <span className="flex items-center gap-1.5">
                <Calendar size={16} className="text-[#000080]" /> 
                {material?.created_at ? new Date(material.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <Layers size={16} className="text-[#000080]" /> 
                {material?.section?.title || 'Kelas 10'}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1.5">
                <BookOpen size={16} className="text-[#000080]" /> 
                {material?.course_title || (material?.subject_name && material?.class_name ? `${material.subject_name} ${material.class_name}` : material?.subject_name || '-')}
              </span>
            </div>
          </div>

          <button 
            onClick={handleDelete}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#FFF0F0] hover:bg-red-100 text-[#E53935] rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs shrink-0"
          >
            <Trash2 size={16} /> Hapus
          </button>
        </div>

        {/* MAIN LAYOUT GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* KOLOM KIRI */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* CARD DESKRIPSI MATERI */}
            <div className="bg-white p-7 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
              <h2 className="text-[18px] font-bold text-[#17242E]">Deskripsi Materi</h2>
              <div
                className="b5-rich-html text-[#71808D] text-[15px] font-bold leading-relaxed space-y-2 [&_i]:italic [&_em]:italic [&_b]:font-semibold [&_strong]:font-semibold [&_u]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                dangerouslySetInnerHTML={{
                  __html: sanitizeRichHtml(material?.description || 'Tidak ada deskripsi materi.'),
                }}
              />
            </div>

            {/* CARD PRATINJAU FILE MURNI DINAMIS */}
            <div className="bg-white p-7 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
              <h2 className="text-[18px] font-bold text-[#17242E]">
                {material?.material_files?.length > 0 && material.material_files.every((f) => f.file_type === 'link')
                  ? 'Pratinjau'
                  : 'Pratinjau File'}
              </h2>
              
              {material?.material_files && material.material_files.length > 0 ? (
                <div className="space-y-4">
                  {material.material_files.map((file) => {
                    const fileLink = file.file_url.startsWith('http') 
                      ? file.file_url 
                      : `${API_BASE_URL}/${file.file_url}`;

                    return (
                      <div key={file.id} className="space-y-3">
                        <p className="text-[16px] font-bold text-[#000080]">{file.file_name}</p>
                        {file.file_type === 'link' ? (
                          (() => {
                            const youtubeId = extractYouTubeVideoId(fileLink);
                            if (youtubeId) {
                              return (
                                <div className="space-y-2.5">
                                  <div className="aspect-video w-full rounded-xl overflow-hidden border border-[#000080]/15 bg-black">
                                    <iframe
                                      src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                                      title={file.file_name || 'Video YouTube'}
                                      className="w-full h-full border-0"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                    />
                                  </div>
                                  <div className="flex items-center justify-between gap-2 px-1">
                                    <span className="text-[15px] font-bold text-[#71808D] truncate">{fileLink}</span>
                                    <button
                                      type="button"
                                      onClick={() => window.open(fileLink, '_blank', 'noopener,noreferrer')}
                                      className="text-[15px] font-bold text-[#000080] hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
                                    >
                                      <ExternalLink size={15} /> Buka di YouTube
                                    </button>
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div className="p-6 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
                                <div className="p-3 bg-white text-[#000080] rounded-2xl shadow-xs">
                                  <ExternalLink size={26} />
                                </div>
                                <span className="text-[15px] font-bold uppercase tracking-wider bg-[#E6E6FA] text-[#000080] px-3 py-0.5 rounded border border-[#000080]/15 inline-block">
                                  TAUTAN (URL)
                                </span>
                                <p className="text-[15px] font-bold text-[#000080] break-all max-w-lg">{fileLink}</p>
                                <button
                                  type="button"
                                  onClick={() => window.open(fileLink, '_blank', 'noopener,noreferrer')}
                                  className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white text-[15px] font-bold rounded-xl transition flex items-center gap-2 shadow-xs cursor-pointer"
                                >
                                  <ExternalLink size={16} /> Buka Tautan
                                </button>
                              </div>
                            );
                          })()
                        ) : isPdfFile(file) ? (
                          <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-gray-50">
                            <iframe 
                              src={fileLink} 
                              title={file.file_name}
                              className="w-full h-[500px] border-0"
                            />
                          </div>
                        ) : isImageFile(file) ? (
                          <div className="border border-[#000080]/15 rounded-2xl overflow-hidden bg-gray-50 p-3 flex justify-center">
                            <img
                              src={fileLink}
                              alt={file.file_name}
                              className="max-h-[500px] object-contain rounded-xl"
                            />
                          </div>
                        ) : (
                          <div className="p-6 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl flex flex-col items-center justify-center text-center space-y-3">
                            <div className="p-3 bg-white text-[#000080] rounded-2xl shadow-xs">
                              <FileText size={30} />
                            </div>
                            <div>
                              <p className="text-[16px] font-bold text-[#17242E]">{getFileTypeLabel(file.file_name, file.file_type)}</p>
                              <p className="text-[15px] font-bold text-[#71808D] mt-0.5">Pratinjau langsung tidak tersedia untuk format ini. Silakan buka atau unduh file untuk melihat isinya.</p>
                            </div>
                            <a
                              href={fileLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-5 py-2.5 bg-[#000080] hover:bg-[#000060] text-white text-[15px] font-bold rounded-xl transition flex items-center gap-2 shadow-xs cursor-pointer"
                            >
                              <ExternalLink size={16} /> Buka / Unduh File
                            </a>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 border border-dashed border-[#000080]/20 rounded-2xl text-center bg-gray-50/50">
                  <p className="text-[15px] font-bold text-[#71808D]">Tidak ada file lampiran pada materi ini.</p>
                </div>
              )}
            </div>
          </div>

          {/* KOLOM KANAN - SIDEBAR INFORMASI */}
          <div className="space-y-6">
            
            {/* CARD LAMPIRAN MURNI DINAMIS */}
            <div className="bg-white p-5 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3">
              <h3 className="flex items-center gap-2 text-[15px] font-bold uppercase tracking-wider text-[#000080]">
                <Paperclip size={16} />
                LAMPIRAN
              </h3>
              {material?.material_files && material.material_files.length > 0 ? (
                material.material_files.map((file) => {
                  const fileLink = file.file_url.startsWith('http') 
                    ? file.file_url 
                    : `${API_BASE_URL}/${file.file_url}`;

                  const isLink = file.file_type === 'link';

                  return (
                    <div key={file.id} className="flex items-center justify-between p-3.5 bg-[#E6E6FA]/50 border border-[#000080]/15 rounded-2xl">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2.5 bg-white text-[#000080] rounded-xl shrink-0">
                          {isLink ? <ExternalLink size={18} /> : <FileText size={18} />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[15px] font-bold text-[#17242E] truncate">{file.file_name}</p>
                          <p className="text-[15px] font-bold text-[#71808D]">
                            {isLink ? 'Tautan URL' : `${file.file_size ? `${Math.round(file.file_size / 1024)} KB • ` : ''}${getFileTypeLabel(file.file_name, file.file_type)}`}
                          </p>
                        </div>
                      </div>
                      <a 
                        href={fileLink} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="p-2.5 bg-[#000080] hover:bg-[#000060] text-white rounded-xl transition cursor-pointer shadow-xs shrink-0 ml-2"
                        title="Buka di tab baru"
                        aria-label="Buka di tab baru"
                      >
                        <ExternalLink size={16} />
                      </a>
                    </div>
                  );
                })
              ) : (
                <p className="text-[15px] font-bold text-[#71808D] italic">Tidak ada file terlampir.</p>
              )}
            </div>

            {/* CARD INFORMASI TAMBAHAN */}
            <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
              <h3 className="text-[15px] font-bold uppercase tracking-wider text-[#000080]">Informasi Tambahan</h3>
              
              <div className="space-y-3 text-[15px] font-bold">
                <div>
                  <p className="text-[15px] font-bold text-[#71808D] tracking-wide">MATA PELAJARAN</p>
                  <p className="font-bold text-[#17242E] mt-0.5">{material?.course?.subject_name || material?.subject_name || '-'}</p>
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#71808D] tracking-wide">KELAS TARGET</p>
                  <p className="font-bold text-[#17242E] mt-0.5">{material?.course?.class_name || material?.class_name || '-'}</p>
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#71808D] tracking-wide">TANGGAL UNGGAH</p>
                  <p className="font-bold text-[#17242E] mt-0.5">
                    {material?.created_at ? new Date(material.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-[15px] font-bold text-[#71808D] tracking-wide">STATUS</p>
                  <div className="flex items-center gap-1.5 text-[#2E7D32] font-bold mt-0.5">
                    <CheckCircle size={16} className="text-[#2E7D32]" /> {terjemahkanStatusMateri(material?.status)}
                  </div>
                </div>
              </div>
            </div>

            {/* CARD DIUNGGAH OLEH */}
            <div className="bg-gradient-to-br from-[#000080] via-[#1D2B9C] to-[#3B4CCA] p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.15)] space-y-3 text-white">
              <h3 className="text-[15px] font-bold uppercase tracking-wider text-[#E6E6FA]">Diunggah Oleh</h3>
              <div className="flex items-center gap-3 pt-1">
                <div className="w-11 h-11 rounded-full bg-white text-[#000080] flex items-center justify-center font-bold text-[16px] shadow-xs shrink-0">
                  {(material?.course?.teacher_name || material?.teacher_name || 'G').charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="text-[16px] font-bold text-white">{material?.course?.teacher_name || material?.teacher_name || '-'}</p>
                  <p className="text-[15px] text-[#E6E6FA] font-bold">
                    {(material?.course?.subject_name || material?.subject_name) ? `Guru ${material?.course?.subject_name || material?.subject_name}` : 'Guru Mata Pelajaran'}
                  </p>
                </div>
              </div>
            </div>

          </div>

        </div>
      </main>

      <ConfirmDeleteModal
        isOpen={isDeleteModalOpen}
        title="Hapus Materi?"
        itemName={material?.title}
        isLoading={isDeleting}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDelete}
      />
    </div>
  );
};

export default DetailFileGuru;
