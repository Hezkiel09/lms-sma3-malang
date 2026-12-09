import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import SidebarSiswa from '../pages/b5/student/SidebarSiswa';
import SidebarGuru from '../pages/b5/teacher/SidebarGuru';
import TopbarGuru from '../pages/b5/teacher/TopbarGuru';
import TopbarSiswa from '../pages/b5/student/TopbarSiswa';
import AdminSidebar from '../components/layout/AdminSidebar';
import './b7-typography.css';

export default function B7ForumLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [adminSidebarOpen, setAdminSidebarOpen] = useState(false);

  const isChatPage = location.pathname.startsWith('/b7/chat');
  const activeMenu = isChatPage ? 'pesan' : 'forum';

  if (user?.role === 'student') {
    return (
      <div className="flex min-h-screen w-full bg-white font-sans text-[#17242E]">
        <SidebarSiswa
          menuAktif={activeMenu}
          onPilihMenu={(menu) => {
            if (menu === 'beranda') navigate('/dashboard-siswa');
            if (menu === 'forum') navigate('/b7/forum');
            if (menu === 'pesan') navigate('/b7/chat');
          }}
        />
        <div className="flex min-w-0 flex-1 flex-col bg-white">
          <TopbarSiswa standalone showSearch={false} />
          <main className="b7-academic-content min-w-0 flex-1 overflow-y-auto bg-white lg:rounded-bl-[32px] lg:border-l lg:border-[#DDF6F9] lg:shadow-[0_0_30px_rgba(0,136,168,0.12)]">
            <Outlet />
          </main>
        </div>
      </div>
    );
  }

  if (user?.role === 'teacher') {
    return (
      <div className="flex min-h-screen w-full bg-white font-sans text-[#17242E]">
        <SidebarGuru
          menuAktif={isChatPage ? 'chat' : 'forum'}
          onPilihMenu={(menu) => {
            if (menu === 'beranda') navigate('/dashboard');
            if (menu === 'forum') navigate('/b7/forum');
            if (menu === 'pesan') navigate('/b7/chat');
          }}
        />
        <div className="flex min-w-0 flex-1 flex-col bg-white">
          <TopbarGuru standalone showSearch={false} showNotifications={false} />
          <main className="b7-academic-content min-w-0 flex-1 overflow-y-auto bg-white lg:rounded-bl-[32px] lg:border-l lg:border-indigo-50 lg:shadow-[0_0_30px_rgba(19,27,156,0.08)]">
            <Outlet />
          </main>
        </div>
      </div>
    );
  }

  if (user?.role === 'admin') {
    return (
      <div className="flex min-h-screen w-full bg-[#F8FAFC] font-sans text-[#17242E]">
        <AdminSidebar isOpen={adminSidebarOpen} onClose={() => setAdminSidebarOpen(false)} />
        <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
          <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
            <button
              type="button"
              onClick={() => setAdminSidebarOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-[18px] font-bold text-slate-800">
              {isChatPage ? 'Pesan' : 'Forum Diskusi'}
            </span>
          </div>
          <main className="b7-academic-content flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    );
  }

  // Parent fallback (hanya memiliki akses /b7/chat dan /ortu)
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto flex max-w-7xl items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('/ortu')}
          className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Kembali ke Dashboard Orang Tua
        </button>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/login', { replace: true });
          }}
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
        >
          Keluar
        </button>
      </div>
      <Outlet />
    </div>
  );
}
