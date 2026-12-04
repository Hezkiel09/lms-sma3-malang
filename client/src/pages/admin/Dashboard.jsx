import { Activity, GraduationCap, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import StatCards from '../../components/dashboard/StatCards';

const shortcuts = [
  { label: 'Kelola pengguna', description: 'Akun Guru, Siswa, dan Orang Tua', to: '/admin/pengguna', icon: Users },
  { label: 'Data akademik', description: 'Kelas, mata pelajaran, periode, dan course', to: '/admin/akademik', icon: GraduationCap },
  { label: 'Monitoring', description: 'Activity log dan kelengkapan data akademik', to: '/admin/monitoring', icon: Activity },
];

export default function AdminDashboard() {
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#008994]">Administrasi sekolah</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">Dashboard Admin</h1>
        <p className="mt-1 text-sm text-slate-500">Ringkasan data master dan akses cepat untuk pengelolaan LMS.</p>
      </header>

      <StatCards />

      <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-slate-800">Pengelolaan utama</h2>
        <p className="mt-1 text-xs text-slate-500">Pilih area administrasi yang ingin dibuka.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {shortcuts.map(({ label, description, to, icon: Icon }) => (
            <Link key={to} to={to} className="rounded-xl border border-slate-200 p-4 transition hover:border-[#008994] hover:bg-cyan-50/30">
              <Icon className="h-5 w-5 text-[#008994]" />
              <p className="mt-3 text-sm font-semibold text-slate-800">{label}</p>
              <p className="mt-1 text-xs text-slate-500">{description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
