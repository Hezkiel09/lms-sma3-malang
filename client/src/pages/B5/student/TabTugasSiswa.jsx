import React, { useState } from 'react';
import { FileText, CheckCircle, Search } from 'lucide-react';
import { sanitizeRichHtml } from '../../../utils/sanitizeHtml';

const TabTugasSiswa = ({ daftarTugas = [], courseName = '', onPilihTugas }) => {
  const [keyword, setKeyword] = useState('');
  const [sortBy, setSortBy] = useState('Terbaru');
  const [statusSelesai, setStatusSelesai] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('tugasSelesai_siswa') || '{}');
    } catch {
      return {};
    }
  });

  const toggleSelesai = (e, tugas) => {
    e.stopPropagation();
    const key = tugas.id ?? tugas.title;
    if (!key) return;

    setStatusSelesai((prev) => {
      const sudahDitandai = Boolean(prev[tugas.id] || prev[tugas.title]);
      const nextState = { ...prev };
      if (sudahDitandai) {
        delete nextState[tugas.id];
        delete nextState[tugas.title];
      } else {
        nextState[key] = true;
      }
      try {
        localStorage.setItem('tugasSelesai_siswa', JSON.stringify(nextState));
      } catch {
        // abaikan jika gagal menyimpan ke localStorage
      }
      return nextState;
    });
  };

  // 1. Filter tugas berdasarkan kata kunci pencarian
  const filteredTugas = daftarTugas.filter(tugas =>
    (tugas.title && tugas.title.toLowerCase().includes(keyword.toLowerCase())) ||
    (tugas.instructions && tugas.instructions.toLowerCase().includes(keyword.toLowerCase()))
  );

  // 2. Urutkan (Sort) berdasarkan pilihan Sort by
  const sortedTugas = [...filteredTugas].sort((a, b) => {
    if (sortBy === 'Deadline Terdekat') {
      // Mengurutkan berdasarkan tanggal deadline terdekat
      const dateA = new Date(a.deadline_raw || a.deadline || '2026-12-31');
      const dateB = new Date(b.deadline_raw || b.deadline || '2026-12-31');
      return dateA - dateB;
    } else {
      // Default: Terbaru (berdasarkan ID atau tanggal dibuat, misal ID terbesar di atas)
      return (b.id || 0) - (a.id || 0);
    }
  });

  return (
    <div
      className="space-y-5 w-full text-[14px] font-medium text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      {/* FILTER PENCARIAN & SORTING */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 bg-white p-4 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)]">
        <div className="relative w-full sm:w-80">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#71808D]">
            <Search size={16} />
          </span>
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Cari tugas..."
            className="w-full pl-10 pr-4 py-2 bg-gray-50/60 border border-[#000080]/15 rounded-2xl text-[14px] font-medium text-[#17242E] focus:outline-none focus:border-[#000080]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <span className="text-[14px] text-[#71808D] font-medium">Sort by:</span>
          <select 
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3.5 py-2 bg-white border border-[#000080]/20 rounded-xl text-[14px] font-semibold text-[#17242E] focus:outline-none focus:border-[#000080] cursor-pointer shadow-2xs"
          >
            <option value="Terbaru">Terbaru</option>
            <option value="Deadline Terdekat">Deadline Terdekat</option>
          </select>
        </div>
      </div>

      {/* LIST KARTU TUGAS (Menggunakan data dari sortedTugas) */}
      <div className="space-y-4">
        {sortedTugas.length > 0 ? (
          sortedTugas.map((tugas) => {
            const subStatus = tugas.submission_status || tugas.status_pengumpulan || tugas.status;
            const isSudahDikumpulkan =
              tugas.is_submitted === true ||
              Boolean(tugas.submission) ||
              subStatus === 'SUDAH DINILAI' ||
              subStatus === 'DISERAHKAN' ||
              subStatus === 'TERLAMBAT';
            const isSelesaiManual = !isSudahDikumpulkan && Boolean(statusSelesai[tugas.id] || statusSelesai[tugas.title]);
            const aktifSelesai = isSudahDikumpulkan || isSelesaiManual;
            const nilaiTugas = tugas.grade ?? tugas.score;
            const labelKelas =
              tugas.class_name ||
              tugas.course_title ||
              [tugas.mapel_nama, tugas.kelas_nama].filter(Boolean).join(' ') ||
              courseName ||
              '-';

            return (
              <div 
                key={tugas.id}
                onClick={() => {
                  if (onPilihTugas) onPilihTugas(tugas.id);
                }}
                className="bg-white p-6 rounded-3xl border border-[#000080]/15 shadow-[0_8px_20px_rgba(0,0,128,0.08)] space-y-3.5 cursor-pointer hover:border-[#000080] transition w-full"
              >
                <div className="flex flex-wrap justify-between items-start gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-[12px] font-semibold uppercase tracking-wider bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded-md border border-[#000080]/15">
                        TUGAS
                      </span>
                      <h3 className="text-[17px] font-bold text-[#17242E]">{tugas.title || 'Latihan Mandiri: Grafik Parabola'}</h3>
                    </div>
                    <p className="text-[14px] font-medium text-[#71808D]">Kelas: {labelKelas}</p>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-[12px] font-semibold text-[#71808D] uppercase tracking-wider">DEADLINE</p>
                    <p className="text-[14px] font-bold text-[#17242E] mt-0.5">{tugas.deadline_formatted || '12/10/2026'}</p>
                    {subStatus && (
                      <span className={`inline-block mt-1.5 text-[12px] font-semibold px-2.5 py-0.5 rounded-md uppercase tracking-wider ${
                        subStatus === 'SUDAH DINILAI' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        subStatus === 'DISERAHKAN' ? 'bg-[#E6E6FA] text-[#000080] border border-[#000080]/20' :
                        subStatus === 'TERLAMBAT' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                        subStatus === 'TERLEWAT' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                        'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}>
                        {subStatus} {nilaiTugas !== null && nilaiTugas !== undefined ? `(${nilaiTugas})` : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="b5-rich-html text-[14px] font-medium text-[#17242E] leading-relaxed space-y-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeRichHtml(
                      tugas.instructions || 'Selesaikan soal sesuai petunjuk yang terlampir. Lampirkan langkah-langkah penyelesaian.'
                    ),
                  }}
                />

                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-3.5 border-t border-gray-100 gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-2.5 py-1 bg-[#E6E6FA]/70 text-[#000080] rounded-lg text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 border border-[#000080]/10">
                      <FileText size={13} /> Lampiran
                    </span>
                    {tugas.file_url ? (
                      <a 
                        href={tugas.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[14px] font-semibold text-[#000080] hover:underline flex items-center gap-1"
                      >
                        {tugas.file_name || 'Lampiran Tugas.pdf'}
                      </a>
                    ) : (
                      <span className="text-[14px] font-medium text-[#71808D]">
                        {tugas.file_name || 'Tidak ada lampiran'}
                      </span>
                    )}
                  </div>

                  {isSudahDikumpulkan ? (
                    <span
                      onClick={(e) => e.stopPropagation()}
                      className="px-4 py-2 rounded-xl text-[14px] font-semibold flex items-center gap-1.5 shadow-xs shrink-0 bg-emerald-600 text-white select-none cursor-default"
                    >
                      <CheckCircle size={15} />
                      Selesai
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => toggleSelesai(e, tugas)}
                      className={`px-4 py-2 rounded-xl text-[14px] font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-xs shrink-0 ${
                        isSelesaiManual
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'bg-[#E6E6FA] text-[#000080] hover:bg-[#D8D8F6]'
                      }`}
                    >
                      {isSelesaiManual && <CheckCircle size={15} />}
                      {isSelesaiManual ? 'Selesai' : 'Tandai Selesai'}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="p-10 text-center text-[#71808D] font-medium text-[14px] bg-white rounded-3xl border border-[#000080]/15">
            Belum ada tugas untuk mata pelajaran ini.
          </div>
        )}
      </div>
    </div>
  );
};

export default TabTugasSiswa;