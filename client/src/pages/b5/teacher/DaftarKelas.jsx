import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { 
  BookOpen, 
  FileText, 
  ArrowLeft, 
  Image as ImageIcon,
  AlertCircle
} from 'lucide-react';
import SidebarGuru from './SidebarGuru';
import TopbarGuru from './TopbarGuru';
import BreadcrumbB5 from '../../../components/B5/BreadcrumbB5';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const DaftarKelas = ({ tingkat = '10', onKembali, onPilihKelas, onKeProfil, onPilihNotif }) => {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [daftarKelas, setDaftarKelas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    localStorage.setItem('teacher_active_tingkat', String(tingkat));
  }, [tingkat]);

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setLoading(true);
        setError('');
        const headers = {};
        const tId = user?.teacher_id || user?.id;
        if (tId) headers['x-teacher-id'] = tId;
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/courses`, { headers });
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
      className="flex min-h-screen bg-[#F4F5FC] text-[#17243A] text-[18px] font-bold w-full"
      style={{ fontFamily: "'Roboto', 'Inter', system-ui, sans-serif" }}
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
      <main className="flex-1 w-full overflow-y-auto bg-[#F4F5FC] p-4 sm:p-6 lg:px-[30px] lg:py-[26px]">
        
        {/* TOPBAR GURU */}
        <TopbarGuru 
          searchTerm={searchTerm}
          onSearchChange={(val) => setSearchTerm(val)}
          placeholder="Cari kelas..."
          onKeProfil={onKeProfil}
          onPilihNotif={onPilihNotif}
        />

        {/* BREADCRUMB & HEADER TITLE */}
        <BreadcrumbB5
          backTo="/dashboard"
          onBack={onKembali}
          items={[
            { label: 'Beranda', to: '/dashboard' },
            { label: `Kelas ${tingkat}` },
          ]}
        />
        <div className="mb-6">
          <h1 className="text-[28px] font-bold text-[#17243A]">Kelas {tingkat}</h1>
        </div>

        {/* STATUS LOADING / ERROR */}
        {loading ? (
          <div className="py-16 text-center text-[18px] font-bold text-[#52627A]">
            Memuat daftar kelas...
          </div>
        ) : error ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-[18px] font-bold text-red-500">
            <AlertCircle size={22} />
            <p className="font-bold">{error}</p>
          </div>
        ) : (
          /* GRID KELAS */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {filteredKelas.length > 0 ? (
              filteredKelas.map((kelas) => (
                <div key={kelas.id} className="bg-white rounded-[20px] overflow-hidden shadow-[0_5px_18px_rgba(16,5,143,0.045)] border border-[#DFE5F1] flex flex-col justify-between p-2 w-full hover:shadow-[0_10px_24px_rgba(16,5,143,0.12)] transition-all duration-300">
                  <div>
                    <div className="h-28 bg-gradient-to-br from-[#10058F] via-[#172C91] to-b8-light rounded-2xl flex flex-col items-center justify-center text-white p-4 relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-t from-[#10058F]/20 to-transparent"></div>
                      <ImageIcon size={24} className="text-white mb-1 opacity-90 z-10" />
                      <span className="text-[18px] font-bold tracking-wider text-white uppercase z-10 text-center">
                        {kelas.subject_name || 'MATA PELAJARAN'}
                      </span>
                    </div>

                    <div className="p-4">
                      <span className="inline-block text-[18px] bg-b8-light text-[#10058F] px-3 py-0.5 rounded font-bold uppercase tracking-wider">
                        KELAS {kelas.class_name || kelas.id}
                      </span>
                      <h4 className="font-bold text-[18px] mt-2 mb-1 text-[#17243A]">{kelas.nama}</h4>
                      <p className="text-[18px] font-bold text-[#52627A] leading-relaxed mb-3">{kelas.desc}</p>

                      <div className="flex flex-wrap gap-4 text-[18px] font-bold text-[#10058F] mb-3">
                        <span className="flex items-center gap-1.5"><BookOpen size={18} className="text-[#10058F]" /> {kelas.materi} Materi</span>
                        <span className="flex items-center gap-1.5"><FileText size={18} className="text-[#10058F]" /> {kelas.tugas} Tugas</span>
                      </div>

                      <div className="text-[18px] font-bold text-[#52627A] pt-2 border-t border-[#DFE5F1]">
                        <p className="font-bold text-[#17243A]">{kelas.tahun} • {kelas.semester}</p>
                      </div>
                    </div>
                  </div>

                  {/* TOMBOL LIHAT KELAS */}
                  <div className="px-4 pb-2">
                    <button
                      onClick={() => onPilihKelas(kelas)}
                      className="w-full py-2.5 bg-[#10058F] text-white rounded-xl text-[18px] font-bold hover:bg-[#172554] transition cursor-pointer shadow-xs"
                    >
                      Lihat Kelas
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-12 text-center text-[#52627A] font-bold text-[18px]">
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