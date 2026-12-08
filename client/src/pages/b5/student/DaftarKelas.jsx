import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FileText, 
  Image as ImageIcon,
  ArrowLeft
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';
import { getStudentCourses } from './studentApi';

const DaftarKelas = ({ onKembali, onPilihKelas, onKeProfil }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadCourses = async () => {
      try {
        setLoading(true);
        setError('');
        const data = await getStudentCourses();
        setDaftarKelas(data || []);
      } catch (err) {
        console.warn('Gagal memuat kelas siswa:', err);
        setError(err.message || 'Gagal memuat daftar kelas. Silakan coba lagi.');
      } finally {
        setLoading(false);
      }
    };
    loadCourses();
  }, []);

  // Logika Pencarian
  const normalizedSearch = searchTerm.toLowerCase();
  const filteredKelas = daftarKelas.filter(k =>
    [k.nama, k.desc, k.mapel, k.guru]
      .some((value) => String(value || '').toLowerCase().includes(normalizedSearch))
  );

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      
      {/* SIDEBAR SISWA */}
      <SidebarSiswa 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda' && onKembali) {
            onKembali();
          }
        }} 
      />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
        
        {/* TOPBAR SISWA */}
        <TopbarSiswa 
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari kelas..."
          onKeProfil={onKeProfil}
        />

        {/* BREADCRUMB INTERAKTIF */}
        <BreadcrumbB5
          backTo="/dashboard-siswa"
          onBack={onKembali}
          items={[
            { label: 'Beranda', to: '/dashboard-siswa' },
            { label: 'Kelas Saya' },
          ]}
        />

        {/* HEADER TITLE */}
        <div className="mb-6">
          <h2 className="text-[28px] font-bold text-[#17242E]">Kelas Saya</h2>
        </div>

        {/* GRID KELAS SISWA */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {loading ? (
            <div className="col-span-full py-12 text-center text-[#71808D] font-medium text-[15px]">
              Memuat daftar kelas...
            </div>
          ) : error ? (
            <div className="col-span-full py-12 text-center text-red-600 font-medium text-[15px]" role="alert">
              {error}
            </div>
          ) : filteredKelas.length > 0 ? (
            filteredKelas.map((kelas) => (
              <div key={kelas.id} className="bg-white rounded-3xl overflow-hidden shadow-[0_8px_20px_rgba(0,0,128,0.12)] border border-[#000080]/20 flex flex-col justify-between p-2 w-full hover:shadow-lg transition-all duration-300">
                <div>
                  {/* Header Cover Kartu */}
                  <div className="h-28 bg-gradient-to-br from-[#000080] via-[#1D2B9C] to-[#E6E6FA] rounded-2xl flex flex-col items-center justify-center text-white p-4 relative overflow-hidden">
                    <ImageIcon size={24} className="text-white mb-1 opacity-90" />
                    <span className="text-[15px] font-semibold tracking-widest text-white uppercase">{kelas.mapel}</span>
                  </div>

                  <div className="p-4">
                    <span className="inline-block text-[15px] bg-[#E6E6FA] text-[#000080] px-3 py-1 rounded-lg font-semibold uppercase tracking-wider">
                      {kelas.kelasBadge}
                    </span>
                    <h4 className="font-bold text-[18px] mt-2.5 mb-1 text-[#17242E]">{kelas.nama}</h4>
                    <p className="text-[15px] font-medium text-[#71808D] leading-relaxed mb-4 line-clamp-2">{kelas.desc}</p>

                    {/* Info Materi & Tugas */}
                    <div className="flex flex-wrap gap-3 text-[15px] text-[#000080] font-medium mb-4">
                      <span className="flex items-center gap-1.5 bg-[#E6E6FA] px-2.5 py-1 rounded-lg">
                        <BookOpen size={16} /> {kelas.materi} Materi
                      </span>
                      <span className="flex items-center gap-1.5 bg-[#E6E6FA] px-2.5 py-1 rounded-lg">
                        <FileText size={16} /> {kelas.tugas} Tugas
                      </span>
                    </div>

                    {/* Informasi Tahun & Pengajar */}
                    <div className="text-[15px] font-medium text-[#71808D] pt-3 border-t border-gray-100 space-y-1">
                      <p>{kelas.tahun}</p>
                      <p className="font-semibold text-[#17242E]">Guru pengajar: {kelas.guru}</p>
                    </div>

                    {/* Progress Bar Belajar */}
                    <div className="mt-4 mb-2">
                      <div className="flex justify-between text-[15px] font-semibold text-[#71808D] mb-1">
                        <span>Progress</span>
                        <span>{kelas.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#000080] h-full rounded-full transition-all duration-500"
                          style={{ width: `${kelas.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* TOMBOL LIHAT KELAS */}
                <div className="px-4 pb-3">
                  <button
                    onClick={() => onPilihKelas(kelas)}
                    className="w-full py-2.5 bg-[#000080] text-white rounded-2xl text-[15px] font-semibold hover:bg-[#000060] transition cursor-pointer shadow-xs"
                  >
                    Lihat Kelas
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-12 text-center text-[#71808D] font-medium text-[15px]">
              {daftarKelas.length === 0 ? 'Belum ada kelas yang terhubung dengan akun ini.' : 'Kelas tidak ditemukan.'}
            </div>
          )}
        </div>

      </main>
    </div>
  );
};

export default DaftarKelas;
