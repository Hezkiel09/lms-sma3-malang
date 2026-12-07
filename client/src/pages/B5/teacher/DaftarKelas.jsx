import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  FileText, 
  ArrowLeft, 
  Image as ImageIcon,
  AlertCircle
} from 'lucide-react';
import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru'; 

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const DaftarKelas = ({ tingkat = '10', onKembali, onPilihKelas, onKeProfil, onPilihNotif }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/courses`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal memuat daftar course.');
        }

        const allCourses = Array.isArray(json.data) ? json.data : [];
        // Filter berdasarkan tingkat kelas (10, 11, 12)
        const byTingkat = allCourses.filter(
          (c) => String(c.tingkat) === String(tingkat)
        );
        setDaftarKelas(byTingkat);
      } catch (err) {
        console.error('[DaftarKelas] Error fetching courses:', err);
        setError(err.message || 'Gagal mengambil daftar kelas dari server.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, [tingkat]);

  const filteredKelas = daftarKelas.filter(k =>
    (k.nama && k.nama.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (k.desc && k.desc.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (k.subject_name && k.subject_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (k.class_name && k.class_name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      
      {/* SIDEBAR TERPISAH */}
      <SidebarGuru 
        menuAktif="beranda" 
        onPilihMenu={(menu) => {
          if (menu === 'beranda' && onKembali) {
            onKembali();
          }
        }} 
      />

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">
        
        {/* TOPBAR GURU */}
        <TopbarGuru 
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari kelas..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* HEADER TITLE & TOMBOL KEMBALI */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onKembali}
              className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#000080]/15 text-[#71808D] hover:bg-[#E6E6FA] hover:text-[#000080] transition cursor-pointer shadow-2xs shrink-0"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <p className="text-[15px] font-bold text-[#71808D] mb-0.5">
                <button
                  type="button"
                  onClick={onKembali}
                  className="hover:text-[#000080] hover:underline transition cursor-pointer font-bold"
                >
                  Beranda
                </button>{' '}
                / Kelas {tingkat}
              </p>
              <h2 className="text-[28px] font-bold text-[#17242E]">Kelas {tingkat}</h2>
            </div>
          </div>
        </div>

        {/* STATUS LOADING / ERROR */}
        {loading ? (
          <div className="py-16 text-center text-[15px] font-bold text-[#71808D]">
            Memuat daftar kelas...
          </div>
        ) : error ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-[15px] font-bold text-red-500">
            <AlertCircle size={22} />
            <p className="font-bold">{error}</p>
          </div>
        ) : (
          /* GRID KELAS */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {filteredKelas.length > 0 ? (
              filteredKelas.map((kelas) => (
                <div key={kelas.id} className="bg-white rounded-3xl overflow-hidden shadow-[0_8px_20px_rgba(0,0,128,0.10)] border border-[#000080]/15 flex flex-col justify-between p-2 w-full hover:shadow-[0_12px_25px_rgba(0,0,128,0.18)] transition-all duration-300">
                  <div>
                    <div className="h-28 bg-gradient-to-br from-[#000080] via-[#1D2B9C] to-[#E6E6FA] rounded-2xl flex flex-col items-center justify-center text-white p-4 relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#000080]/20 to-transparent"></div>
                      <ImageIcon size={24} className="text-white mb-1 opacity-90 z-10" />
                      <span className="text-[15px] font-bold tracking-wider text-white uppercase z-10 text-center">
                        {kelas.subject_name || 'MATA PELAJARAN'}
                      </span>
                    </div>

                    <div className="p-4">
                      <span className="inline-block text-[15px] bg-[#E6E6FA] text-[#000080] px-3 py-0.5 rounded font-bold uppercase tracking-wider">
                        KELAS {kelas.class_name || kelas.id}
                      </span>
                      <h4 className="font-bold text-[18px] mt-2 mb-1 text-[#17242E]">{kelas.nama}</h4>
                      <p className="text-[15px] font-bold text-[#71808D] leading-relaxed mb-3">{kelas.desc}</p>

                      <div className="flex flex-wrap gap-4 text-[15px] font-bold text-[#000080] mb-3">
                        <span className="flex items-center gap-1.5"><BookOpen size={16} className="text-[#000080]" /> {kelas.materi} Materi</span>
                        <span className="flex items-center gap-1.5"><FileText size={16} className="text-[#000080]" /> {kelas.tugas} Tugas</span>
                      </div>

                      <div className="text-[15px] font-bold text-[#71808D] pt-2 border-t border-gray-100">
                        <p className="font-bold text-[#17242E]">{kelas.tahun} • {kelas.semester}</p>
                      </div>
                    </div>
                  </div>

                  {/* TOMBOL LIHAT KELAS */}
                  <div className="px-4 pb-2">
                    <button
                      onClick={() => onPilihKelas(kelas)}
                      className="w-full py-2.5 bg-[#000080] text-white rounded-xl text-[15px] font-bold hover:bg-[#000060] transition cursor-pointer shadow-xs"
                    >
                      Lihat Kelas
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-12 text-center text-[#71808D] font-bold text-[15px]">
                Belum ada course pada Kelas {tingkat}.
              </div>
            )}
          </div>
        )}

      </main>
    </div>
  );
};

export default DaftarKelas;