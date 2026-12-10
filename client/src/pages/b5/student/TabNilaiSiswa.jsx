import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { returnNavigationState } from '../../../lib/returnNavigation';
import { TrendingUp, Award, BookOpen, ChevronDown, AlertCircle } from 'lucide-react';
import { getStudentCourseGrades } from './studentApi';

const TabNilaiSiswa = ({ courseId, onPilihNilai }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const [sortBy, setSortBy] = useState('terbaru');
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [gradesData, setGradesData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchGrades = async () => {
            if (!courseId) {
                setLoading(false);
                return;
            }
            try {
                setLoading(true);
                setError(null);
                const data = await getStudentCourseGrades(courseId);
                setGradesData(data);
            } catch (err) {
                console.error('[TabNilaiSiswa] Error fetching grades:', err);
                setError(err.message || 'Gagal memuat data nilai.');
            } finally {
                setLoading(false);
            }
        };
        fetchGrades();
    }, [courseId]);

    const stats = gradesData?.stats || {};
    const dataNilai = gradesData?.items || [];

    // Fungsi Logika Pengurutan (Sorting) Data Nilai
    const sortedDataNilai = [...dataNilai].sort((a, b) => {
        if (sortBy === 'tertinggi') {
            return b.nilaiAngka - a.nilaiAngka;
        } else if (sortBy === 'terendah') {
            return a.nilaiAngka - b.nilaiAngka;
        } else {
            // Default: Terbaru (berdasarkan deadline descending, lalu id)
            return 0; // sudah diurutkan dari backend
        }
    });

    if (loading) {
        return (
            <div
                className="flex justify-center items-center py-16 text-[14px] font-medium text-[#71808D]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                Memuat data nilai...
            </div>
        );
    }

    if (error) {
        return (
            <div
                className="flex flex-col items-center justify-center py-16 gap-3 text-[14px]"
                style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
            >
                <AlertCircle size={22} className="text-red-500" />
                <p className="text-red-500 font-semibold">{error}</p>
            </div>
        );
    }

    return (
        <div
            className="space-y-6 w-full text-[14px] font-medium text-[#17242E]"
            style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >
            {/* 3 KOTAK STATISTIK */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
                <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex justify-between items-start gap-3">
                    <div>
                        <p className="text-[13px] font-semibold text-[#71808D] uppercase tracking-wider mb-1">RATA-RATA NILAI</p>
                        <h3 className="text-[28px] font-bold text-[#17242E] tracking-tight leading-tight">{stats.rata_rata || '0'}</h3>
                        <p className="text-[14px] font-medium text-[#71808D] mt-2">
                            Rata-rata {stats.sudah_dinilai || 0} asesmen<br />
                            <span className="text-[#71808D]">{stats.terlambat || 0} telat • {stats.terlewat || 0} terlewat</span>
                        </p>
                    </div>
                    <div className="p-3 bg-b8-light text-[#000080] rounded-2xl shrink-0"><TrendingUp size={20} /></div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex flex-col justify-between">
                    <div className="flex justify-between items-start gap-3">
                        <div>
                            <p className="text-[13px] font-semibold text-[#71808D] uppercase tracking-wider mb-1">PENYELESAIAN</p>
                            <h3 className="text-[28px] font-bold text-[#17242E] tracking-tight leading-tight">{stats.penyelesaian || '0%'}</h3>
                        </div>
                        <div className="p-3 bg-b8-light text-[#000080] rounded-2xl shrink-0"><Award size={20} /></div>
                    </div>
                    <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden mt-4">
                        <div className="bg-[#000080] h-full rounded-full" style={{ width: `${stats.penyelesaian_num || 0}%` }}></div>
                    </div>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] flex justify-between items-start gap-3">
                    <div>
                        <p className="text-[13px] font-semibold text-[#71808D] uppercase tracking-wider mb-1">JUMLAH ASESMEN</p>
                        <h3 className="text-[28px] font-bold text-[#17242E] tracking-tight leading-tight">{stats.total_asesmen || 0}</h3>
                        <p className="text-[14px] font-medium text-[#71808D] mt-2">
                            {stats.sudah_dinilai || 0} asesmen dinilai<br />
                            <span className="text-[#71808D]">{stats.terlambat || 0} telat • {stats.terlewat || 0} terlewat</span>
                        </p>
                    </div>
                    <div className="p-3 bg-b8-light text-[#000080] rounded-2xl shrink-0"><BookOpen size={20} /></div>
                </div>
            </div>

            {/* TABEL RINCIAN NILAI */}
            <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-3 relative">
                    <h3 className="text-[18px] font-bold text-[#17242E]">Rincian Nilai</h3>
                    
                    {/* TOMBOL & DROPDOWN SORT BY */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setDropdownOpen(!dropdownOpen)}
                            aria-expanded={dropdownOpen}
                            style={{ fontSize: 18 }}
                            className="px-4 py-2 bg-white border border-[#000080]/20 hover:bg-b8-light/50 hover:border-[#000080] rounded-xl font-semibold text-[#17242E] flex items-center gap-2 shadow-2xs cursor-pointer transition"
                        >
                            Sort By: <span className="text-[#000080] capitalize">{sortBy}</span> <ChevronDown size={15} />
                        </button>

                        {dropdownOpen && (
                            <div className="absolute right-0 mt-2 w-48 bg-white border border-[#000080]/20 rounded-2xl shadow-lg py-2 z-20 text-[14px] font-medium">
                                <button
                                    type="button"
                                    onClick={() => { setSortBy('terbaru'); setDropdownOpen(false); }}
                                    style={{ fontSize: 18 }}
                                    className={`w-full text-left px-4 py-2 hover:bg-b8-light/60 hover:text-[#000080] transition cursor-pointer ${sortBy === 'terbaru' ? 'font-semibold text-[#000080] bg-b8-light/40' : 'text-[#17242E]'}`}
                                >
                                    Terbaru
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setSortBy('tertinggi'); setDropdownOpen(false); }}
                                    style={{ fontSize: 18 }}
                                    className={`w-full text-left px-4 py-2 hover:bg-b8-light/60 hover:text-[#000080] transition cursor-pointer ${sortBy === 'tertinggi' ? 'font-semibold text-[#000080] bg-b8-light/40' : 'text-[#17242E]'}`}
                                >
                                    Nilai Tertinggi
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setSortBy('terendah'); setDropdownOpen(false); }}
                                    style={{ fontSize: 18 }}
                                    className={`w-full text-left px-4 py-2 hover:bg-b8-light/60 hover:text-[#000080] transition cursor-pointer ${sortBy === 'terendah' ? 'font-semibold text-[#000080] bg-b8-light/40' : 'text-[#17242E]'}`}
                                >
                                    Nilai Terendah
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {dataNilai.length === 0 ? (
                    <div className="py-10 text-center text-[#71808D] font-medium text-[14px]">
                        Belum ada data asesmen untuk course ini.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[14px]">
                            <thead>
                                <tr className="bg-b8-light/60 text-[13px] font-semibold text-[#000080] uppercase tracking-wider border-b border-[#000080]/15">
                                    <th className="py-3 px-4">Asesmen</th>
                                    <th className="py-3 px-4">Jenis Asesmen</th>
                                    <th className="py-3 px-4">Dikumpulkan</th>
                                    <th className="py-3 px-4 text-center">Status</th>
                                    <th className="py-3 px-4">Nilai</th>
                                    <th className="py-3 px-4 text-center">Detail</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {sortedDataNilai.map((item) => {
                                    const rawType = item.assessment_type || item.jenis_asesmen || item.jenis || 'Tugas';
                                    const isKuis = String(rawType).toLowerCase() === 'kuis';
                                    const labelAsesmen = isKuis ? 'Kuis' : 'Tugas';

                                    return (
                                    <tr key={item.id} className="hover:bg-b8-light/20 transition">
                                        <td className="py-3 px-4 font-semibold text-[#17242E]">{item.asesmen}</td>
                                        <td className="py-3 px-4">
                                            <span className={`px-2.5 py-1 rounded-lg font-semibold text-[13px] border inline-block ${
                                                isKuis
                                                    ? 'bg-b8-light text-[#000080] border-b8-border'
                                                    : 'bg-b8-light text-[#000080] border-[#000080]/15'
                                            }`}>
                                                {labelAsesmen}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 font-medium text-[#71808D]">{item.dikumpulkan}</td>
                                        <td className="py-3 px-4 text-center">
                                            <span className={`px-2.5 py-1 rounded-lg font-semibold text-[13px] inline-block text-center ${item.badgeColor}`}>
                                                {item.status}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-[#17242E]">{item.nilai}</td>
                                        <td className="py-3 px-4 text-center">
                                            {isKuis ? (
                                                item.action_status === 'view' && item.attempt_id ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => navigate(`/siswa/hasil-akhir?attemptId=${encodeURIComponent(item.attempt_id)}`, {
                                                            state: { quizCourseId: courseId, quizReturnTab: 'nilai', ...returnNavigationState(location) },
                                                        })}
                                                        style={{ fontSize: 13 }}
                                                        className="inline-flex items-center justify-center whitespace-nowrap px-3.5 py-1.5 bg-white border border-[#000080]/20 hover:bg-b8-light/50 hover:border-[#000080] text-[#17242E] font-semibold rounded-xl transition cursor-pointer shadow-2xs"
                                                    >
                                                        Lihat Penilaian
                                                    </button>
                                                ) : (
                                                    <span className="text-[13px] font-medium text-[#71808D] italic">
                                                        {item.action_status === 'ungraded' ? 'Belum Dinilai' : item.action_status === 'unpublished' ? 'Belum Dipublikasikan' : 'Belum Tuntas'}
                                                    </span>
                                                )
                                            ) : item.submission_id ? (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (onPilihNilai) {
                                                            onPilihNilai(item.submission_id);
                                                        }
                                                    }}
                                                    style={{ fontSize: 13 }}
                                                    className="inline-flex items-center justify-center whitespace-nowrap px-3.5 py-1.5 bg-white border border-[#000080]/20 hover:bg-b8-light/50 hover:border-[#000080] text-[#17242E] font-semibold rounded-xl transition cursor-pointer shadow-2xs"
                                                >
                                                    Lihat Penilaian
                                                </button>
                                            ) : (
                                                <span className="text-[13px] font-medium text-[#71808D] italic">Belum dikumpulkan</span>
                                            )}
                                        </td>
                                    </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

export default TabNilaiSiswa;
