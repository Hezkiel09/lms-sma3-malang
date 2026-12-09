import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import SiswaSidebar from '../components/layout/SiswaSidebar';
import SidebarSiswa from '../pages/b5/student/SidebarSiswa';
import TopbarSiswa from '../pages/b5/student/TopbarSiswa';

export default function SiswaLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const hasQuizTheme = ['/siswa/mengerjakan-kuis', '/siswa/hasil-akhir'].includes(pathname);

  if (hasQuizTheme) {
    return (
      <div className="flex min-h-screen w-full bg-[#f8fafc]">
        <SidebarSiswa menuAktif="beranda" />
        <div className="bank-soal-theme flex min-w-0 flex-1 flex-col">
          <TopbarSiswa standalone showSearch={false} />
          <main className="flex-1 p-5 sm:p-8 lg:p-10"><Outlet /></main>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex min-h-screen bg-[#f8fafc] ${hasQuizTheme ? 'bank-soal-theme' : ''}`}>
      <SiswaSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <TopbarSiswa
          standalone
          showSearch={false}
          leadingContent={(
            <button type="button" onClick={() => setSidebarOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFE5F1] bg-white text-[#10058F] shadow-md hover:bg-[#EAF1FF] lg:hidden" aria-label="Buka menu" aria-expanded={sidebarOpen}>
              <Menu className="h-6 w-6" />
            </button>
          )}
        />
        <main className="flex-1 p-5 sm:p-8 lg:p-10"><Outlet /></main>
      </div>
    </div>
  );
}
