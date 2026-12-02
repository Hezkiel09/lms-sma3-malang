import { useAuth } from '../../context/AuthContext';

export default function HeroBanner() {
  const { user } = useAuth();
  const now = new Date();
  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(now);
  const greeting = now.getHours() < 11 ? 'pagi' : now.getHours() < 15 ? 'siang' : now.getHours() < 18 ? 'sore' : 'malam';

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#008994] to-[#007682] p-6 sm:p-8 text-white shadow-sm">
      {/* Abstract decorative watermarks matching Figma */}
      <div className="pointer-events-none absolute -right-10 -bottom-24 h-72 w-72 rounded-full border-[28px] border-white/10" />
      <div className="pointer-events-none absolute right-32 -top-16 h-56 w-56 rounded-full border-[24px] border-white/10" />

      <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-cyan-100 tracking-wide">{formattedDate}</p>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Selamat {greeting}, {user?.name || 'Administrator'}!
          </h1>
          <p className="text-xs sm:text-sm text-cyan-50/90 leading-relaxed">
            Ringkasan dashboard menggunakan data Master yang tersedia. Data presensi dan aktivitas lintas modul belum tersedia.
          </p>
        </div>
      </div>
    </div>
  );
}
