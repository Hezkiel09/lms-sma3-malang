import { Activity } from 'lucide-react';

export default function RecentActivities() {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <Activity className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-800">Aktivitas Terkini</h2>
          <p className="text-xs text-slate-500">Belum tersedia; event aktivitas dari modul terkait belum terintegrasi.</p>
        </div>
      </div>
    </section>
  );
}
