import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FileText, 
  ClipboardList,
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
      className="flex min-h-screen bg-[#F4F5FC] text-[#17243A] text-[18px] font-medium w-full"
      style={{ fontFamily: "'Roboto', 'Inter', system-ui, sans-serif" }}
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
      <main className="flex-1 w-full overflow-y-auto bg-[#F4F5FC] p-4 sm:p-6 lg:px-[30px] lg:py-[26px]">
        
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
          <h2 className="text-[28px] font-bold text-[#17243A]">Kelas Saya</h2>
        </div>

        {/* GRID KELAS SISWA */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {filteredKelas.length > 0 ? (
            filteredKelas.map((kelas) => (
              <div key={kelas.id} className="bg-white rounded-[20px] overflow-hidden shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex flex-col justify-between p-2 w-full hover:shadow-lg transition-all duration-300">
                <div>
                  {/* Header Cover Kartu */}
                  <div className="h-28 bg-gradient-to-br from-[#10058F] via-[#172C91] to-b8-light rounded-2xl flex flex-col items-center justify-center text-white p-4 relative overflow-hidden">
                    <ImageIcon size={24} className="text-white mb-1 opacity-90" />
                    <span className="text-[18px] font-semibold tracking-widest text-white uppercase">{kelas.mapel}</span>
                  </div>

                  <div className="p-4">
                    <span className="inline-block text-[18px] bg-b8-light text-[#10058F] px-3 py-1 rounded-lg font-semibold uppercase tracking-wider">
                      {kelas.kelasBadge}
                    </span>
                    <h4 className="font-bold text-[18px] mt-2.5 mb-1 text-[#17243A]">{kelas.nama}</h4>
                    <p className="text-[18px] font-medium text-[#52627A] leading-relaxed mb-4 line-clamp-2">{kelas.desc}</p>

                    {/* Info Materi & Tugas */}
                    <div className="flex flex-wrap gap-3 text-[18px] text-[#10058F] font-medium mb-4">
                      <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                        <BookOpen size={18} /> {kelas.materi} Materi
                      </span>
                      <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                        <FileText size={18} /> {kelas.tugas} Tugas
                      </span>
                      <span className="flex items-center gap-1.5 bg-b8-light px-2.5 py-1 rounded-lg">
                        <ClipboardList size={18} /> {kelas.kuis ?? '—'} Kuis
                      </span>
                    </div>

                    {/* Informasi Tahun & Pengajar */}
                    <div className="text-[18px] font-medium text-[#52627A] pt-3 border-t border-[#DFE5F1] space-y-1">
                      <p>{kelas.tahun}</p>
                      <p className="font-semibold text-[#17243A]">Guru pengajar: {kelas.guru}</p>
                    </div>

                    {/* Progress Bar Belajar */}
                    <div className="mt-4 mb-2">
                      <div className="flex justify-between text-[18px] font-semibold text-[#52627A] mb-1">
                        <span>Progress</span>
                        <span>{kelas.progress == null ? '—' : `${kelas.progress}%`}</span>
                      </div>
                      <div className="w-full bg-[#E8EDF7] h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#10058F] h-full rounded-full transition-all duration-500"
                          style={{ width: `${kelas.progress ?? 0}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* TOMBOL LIHAT KELAS */}
                <div className="px-4 pb-3">
                  <button
                    onClick={() => onPilihKelas(kelas)}
                    className="w-full py-2.5 bg-[#10058F] text-white rounded-2xl text-[18px] font-semibold hover:bg-[#172554] transition cursor-pointer shadow-xs"
                  >
                    Lihat Kelas
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-12 text-center text-[#52627A] font-medium text-[18px]">
              {loading ? 'Memuat daftar kelas...' : 'Kelas tidak ditemukan.'}
            </div>
          )}
        </div>

      </main>
    </div>
  );
};

export default DaftarKelas;
