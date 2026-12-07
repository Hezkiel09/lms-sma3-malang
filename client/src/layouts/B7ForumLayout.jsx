import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, MessageCircle, MessageSquare, School } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AdminLayout from './AdminLayout';
import GuruLayout from './GuruLayout';

export default function B7ForumLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (user?.role === 'teacher') return <GuruLayout />;
  if (user?.role === 'admin') return <AdminLayout />;

  const dashboardPath = user?.role === 'parent' ? '/ortu' : '/siswa';
  const roleSubtitle = user?.role === 'parent'
    ? 'Portal Orang Tua & Wali Siswa'
    : 'Portal Akademik Siswa';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to={dashboardPath}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8] text-white"
          >
            <School className="h-5 w-5" />
          </Link>
          <div>
            <p className="text-sm font-bold text-slate-800 leading-tight">SMANTI CONNECT</p>
            <p className="text-[11px] text-slate-400">{roleSubtitle}</p>
          </div>
        </div>

        <nav className="flex items-center gap-2">
          <Link
            to={dashboardPath}
            className="hidden sm:inline-flex rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Dashboard
          </Link>

          {user?.role === 'student' && (
            <NavLink
              to="/b7/forum"
              className={({ isActive }) => `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? 'bg-[#1D4ED8] text-white'
                  : 'border border-indigo-200 text-indigo-800 hover:bg-indigo-50'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Forum</span>
            </NavLink>
          )}

          <NavLink
            to="/b7/chat"
            className={({ isActive }) => `inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-[#1D4ED8] text-white'
                : 'border border-indigo-200 text-indigo-800 hover:bg-indigo-50'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Pesan</span>
          </NavLink>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </nav>
      </header>

      <div className="flex-1">
        <Outlet />
      </div>
    </div>
  );
}
