import { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, School, Users } from 'lucide-react';
import { apiFetch } from '../../lib/api';

const cards = [
  { key: 'total_students', title: 'Total Siswa', subtitle: 'Akun siswa terdaftar', icon: Users, iconBg: 'bg-b8-light text-b8-navy' },
  { key: 'total_teachers', title: 'Guru Terdaftar', subtitle: 'Akun guru terdaftar', icon: GraduationCap, iconBg: 'bg-blue-50 text-blue-600' },
  { key: 'total_classes', title: 'Total Kelas', subtitle: 'Rombongan belajar', icon: School, iconBg: 'bg-amber-50 text-amber-600' },
  { key: 'total_courses', title: 'Course', subtitle: 'Penugasan kelas dan mapel', icon: BookOpen, iconBg: 'bg-purple-50 text-purple-600' },
];

export default function StatCards() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch('/master/analytics/dashboard')
      .then((data) => {
        if (active) setSummary(data || null);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ key, title, subtitle, icon: Icon, iconBg }) => {
        const value = summary?.[key];
        return (
          <div key={key} className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div className="mt-4">
              <div className="text-2xl font-bold tracking-tight text-slate-800">
                {loading ? '—' : error || value == null ? 'Tidak tersedia' : Number(value).toLocaleString('id-ID')}
              </div>
              <div className="mt-1 text-xs font-semibold text-slate-700">{title}</div>
              <div className="text-[11px] text-slate-400">{error ? 'Data master gagal dimuat' : subtitle}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
