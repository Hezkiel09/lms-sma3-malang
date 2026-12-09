import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import GuruSidebar from '../components/layout/GuruSidebar';
import { Menu } from 'lucide-react';
import TopbarGuru from '../pages/b5/teacher/TopbarGuru';

export default function GuruLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const hasBankSoalTheme = pathname.startsWith('/b6/bank-soal')
    || pathname === '/b6/buat-soal'
    || pathname === '/b6/lihat-kuis'
    || pathname === '/b6/buat-kuis'
    || pathname === '/b6/buat-kuis/ambil-bank-soal'
    || pathname === '/b6/buat-kuis/tambah-soal'
    || pathname === '/b6/buat-kuis/import'
    || pathname === '/b6/rekap-nilai'
    || pathname === '/b6/asesmen/rekap-hasil';

  return (
    <div className={`min-h-screen bg-[#f8fafc] flex ${hasBankSoalTheme ? 'bank-soal-theme' : ''}`}>
      {/* Sidebar Guru */}
      <GuruSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[255px]">
        <TopbarGuru
          standalone
          showSearch={false}
          showNotifications={false}
          leadingContent={(
            <button
              onClick={() => setSidebarOpen(true)}
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFE5F1] bg-white text-[#10058F] shadow-md hover:bg-[#EAF1FF] lg:hidden"
              aria-label="Buka menu"
              aria-controls="b6-sidebar-guru"
              aria-expanded={sidebarOpen}
            >
              <Menu className="h-6 w-6" />
            </button>
          )}
        />

        {/* Dynamic Content */}
        <main className="flex-1 p-5 sm:p-8 lg:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

