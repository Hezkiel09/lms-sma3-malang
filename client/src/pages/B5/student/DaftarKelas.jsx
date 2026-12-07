import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FileText, 
  Image as ImageIcon,
  ArrowLeft
} from 'lucide-react';
import SidebarSiswa from './SidebarSiswa';
import TopbarSiswa from './TopbarSiswa'; 
import { getStudentCourses } from './studentApi';

const DaftarKelas = ({ onKembali, onPilihKelas, onKeProfil }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCourses = async () => {
      try {
        setLoading(true);
        const data = await getStudentCourses();
        setDaftarKelas(data || []);
      } catch (err) {
        console.warn('Gagal memuat kelas siswa:', err);
      } finally {
        setLoading(false);
      }
    };
    loadCourses();
  }, []);

  // Logika Pencarian
  const filteredKelas = daftarKelas.filter(k =>
    k.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
    k.desc.toLowerCase().includes(searchTerm.toLowerCase()) ||
    k.mapel.toLowerCase().includes(searchTerm.toLowerCase()) ||
    k.guru.toLowerCase().includes(searchTerm.toLowerCase())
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

        {/* BREADCRUMB DENGAN TOMBOL KEMBALI */}
        <div className="mb-4 flex items-center gap-3 mt-4">
          <button 
            onClick={onKembali}
            className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#000080]/15 text-[#71808D] hover:bg-[#E6E6FA] hover:text-[#000080] transition cursor-pointer shadow-2xs shrink-0"
          >
            <ArrowLeft size={18} />
          </button>
          <p className="text-[15px] font-medium text-[#71808D]">
            <button
              type="button"
              onClick={onKembali}
              className="hover:text-[#000080] hover:underline transition cursor-pointer font-medium"
            >
              BERANDA
            </button>
            &nbsp;/&nbsp; <span className="font-semibold text-[#17242E]">KELAS SAYA</span>
          </p>
        </div>

        {/* HEADER TITLE */}
        <div className="mb-6">
          <h2 className="text-[28px] font-bold text-[#17242E]">Kelas Saya</h2>
        </div>

        {/* GRID KELAS SISWA */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {filteredKelas.length > 0 ? (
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
              {loading ? 'Memuat daftar kelas...' : 'Kelas tidak ditemukan.'}
            </div>
          )}
        </div>

      </main>
    </div>
  );
};

export default DaftarKelas;