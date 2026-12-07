import { useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Download, FileText, School } from 'lucide-react';
import { apiFetch } from '../../lib/api';

const reports = [
  { type: 'data_akademik', title: 'Data Akademik', description: 'Kelas, mata pelajaran, dan akun Guru yang tersedia di Master.', icon: School },
  { type: 'aktivitas_sistem', title: 'Activity Log', description: 'Histori login berhasil dan perubahan Master yang telah tercatat.', icon: Activity },
];

const escapeCsvValue = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

function downloadCsvFile(filenamePrefix, rows) {
  const csv = rows.map((row) => row.map(escapeCsvValue).join(',')).join('\r\n');
  const filename = `${filenamePrefix}-${Date.now()}.csv`;
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function LaporanPage() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [notif, setNotif] = useState(null);

  const handleDownload = async (type, title) => {
    setIsProcessing(true);
    setNotif(null);
    try {
      if (type === 'data_akademik') {
        const [classes, subjects, teachers] = await Promise.all([
          apiFetch('/master/classes'),
          apiFetch('/master/subjects'),
          apiFetch('/master/users/teachers'),
        ]);
        const rows = [
          ['Kategori', 'Nama', 'Keterangan', 'Detail'],
          ...(Array.isArray(classes) ? classes : []).map((item) => ['Kelas', item.name, `Tingkat ${item.level || '-'}`, item.major || '-']),
          ...(Array.isArray(subjects) ? subjects : []).map((item) => ['Mata Pelajaran', item.name, item.code || '-', item.credit_hours ?? '-']),
          ...(Array.isArray(teachers) ? teachers : []).map((item) => ['Guru', item.name, item.nip || '-', item.phone || '-']),
        ];
        downloadCsvFile('laporan-data-akademik', rows);
      } else {
        const allEvents = [];
        let page = 1;
        let totalPages = 1;
        do {
          const params = new URLSearchParams({ page: String(page), pageSize: '100', sort: 'desc' });
          const result = await apiFetch(`/master/monitoring/activities?${params.toString()}`);
          allEvents.push(...(result?.items || []));
          totalPages = Number(result?.totalPages || 0);
          page += 1;
        } while (page <= totalPages);
        const rows = [
          ['Waktu', 'Pengguna', 'Role', 'Aktivitas', 'Modul', 'Target', 'Status'],
          ...allEvents.map((item) => [
            item.timestamp ? new Date(item.timestamp).toLocaleString('id-ID') : '',
            item.userName,
            item.roleLabel,
            item.description,
            item.module,
            item.targetType,
            item.status,
          ]),
        ];
        downloadCsvFile('laporan-activity-log', rows);
      }
      setNotif({ type: 'success', message: `${title} berhasil diunduh.` });
    } catch (error) {
      console.error(`Gagal mengunduh ${title}:`, error);
      setNotif({ type: 'error', message: `Gagal mengunduh ${title}. Pastikan data dan koneksi tersedia, lalu coba lagi.` });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">Laporan</h1>
        <p className="mt-1 text-sm text-slate-500">Unduh laporan dari sumber data Admin yang tersedia.</p>
      </header>

      {notif && <div role={notif.type === 'error' ? 'alert' : 'status'} className={`flex items-center gap-3 rounded-xl border p-4 text-sm font-medium ${notif.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-red-200 bg-red-50 text-red-800'}`}>
        {notif.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
        <span>{notif.message}</span>
      </div>}

      <section className="grid gap-4 md:grid-cols-2">
        {reports.map(({ type, title, description, icon: Icon }) => (
          <article key={type} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><Icon className="h-5 w-5" /></span>
              <div><h2 className="text-base font-bold text-slate-800">{title}</h2><p className="mt-1 text-sm text-slate-500">{description}</p></div>
            </div>
            <button type="button" onClick={() => handleDownload(type, title)} disabled={isProcessing} className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-[#008994] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#007682] disabled:cursor-wait disabled:opacity-60">
              <Download className="h-4 w-4" />{isProcessing ? 'Memproses...' : 'Unduh CSV'}
            </button>
          </article>
        ))}
      </section>

      <p className="flex items-start gap-2 rounded-xl bg-slate-100 p-4 text-xs text-slate-600"><FileText className="mt-0.5 h-4 w-4 shrink-0" />Laporan Presensi dan Nilai belum tersedia di branch Admin ini. Halaman tidak membuat atau mengunduh data contoh.</p>
    </div>
  );
}
