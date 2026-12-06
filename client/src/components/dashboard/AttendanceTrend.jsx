import { CalendarDays } from 'lucide-react';

export default function AttendanceTrend() {
  return (
    <section className="flex min-h-64 flex-col justify-center rounded-2xl border border-slate-100 bg-white p-6 shadow-xs">
      <div className="mx-auto flex max-w-sm flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <CalendarDays className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base font-bold text-slate-800">Data Presensi</h2>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Belum tersedia. Data presensi akan muncul setelah integrasi modul B8.
        </p>
      </div>
    </section>
  );
}
