import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { 
  Home, 
  Calendar as CalendarIcon, 
  MessageCircle,
  MessageSquare, 
  LogOut, 
  Menu,
  X
} from 'lucide-react';
import logoSmanti from '../../../assets/Logo.png';

const SidebarSiswa = ({ menuAktif = 'beranda', onPilihMenu }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  useEffect(() => {
    if (!isMobileOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsMobileOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen]);

  const pilihMenu = (menu) => {
    if (onPilihMenu) {
      onPilihMenu(menu);
    } else if (menu === 'beranda') {
      navigate('/dashboard-siswa');
    }
    setIsMobileOpen(false);
  };

  return (
    <>
      {!isMobileOpen && (
        <button
          type="button"
          onClick={() => setIsMobileOpen(true)}
          aria-label="Buka navigasi"
          aria-controls="sidebar-siswa"
          aria-expanded={false}
          className="fixed left-4 top-4 z-[60] flex h-11 w-11 items-center justify-center rounded-xl border border-[#000080]/20 bg-white text-[#000080] shadow-md transition hover:bg-[#E6E6FA] lg:hidden"
        >
          <Menu size={20} />
        </button>
      )}

      {isMobileOpen && (
        <button
          type="button"
          onClick={() => setIsMobileOpen(false)}
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 bg-black/30 lg:hidden"
        />
      )}

      <aside
        id="sidebar-siswa"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-80 max-w-[85vw] flex-col justify-between border-r border-gray-100 bg-white p-6 text-[15px] font-medium transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:min-h-screen lg:max-w-none lg:shrink-0 lg:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {isMobileOpen && (
          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Tutup navigasi"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl text-[#71808D] transition hover:bg-gray-100 lg:hidden"
          >
            <X size={20} />
          </button>
        )}

        <div>
          {/* Logo Brand */}
          <div className="mt-4 mb-8 pl-0">
            <img src={logoSmanti} alt="SMANTI Connect" className="h-12 object-contain" />
          </div>

          {/* Navigation Items (Beranda, Presensi, Pesan) */}
          <nav className="space-y-1">
            <button
              onClick={() => pilihMenu('beranda')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] w-full text-left transition cursor-pointer ${
                menuAktif === 'beranda'
                  ? 'bg-[#E6E6FA] text-[#000080] font-semibold'
                  : 'text-[#71808D] hover:bg-gray-50 font-medium'
              }`}
            >
              <Home size={20} className={menuAktif === 'beranda' ? 'text-[#000080]' : 'text-[#71808D]'} />
              <span>Beranda</span>
            </button>

            <button
              onClick={() => pilihMenu('presensi')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] w-full text-left transition cursor-pointer ${
                menuAktif === 'presensi'
                  ? 'bg-[#E6E6FA] text-[#000080] font-semibold'
                  : 'text-[#71808D] hover:bg-gray-50 font-medium'
              }`}
            >
              <CalendarIcon size={20} className={menuAktif === 'presensi' ? 'text-[#000080]' : 'text-[#71808D]'} />
              <span>Presensi</span>
            </button>

            <button
              onClick={() => pilihMenu('forum')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm w-full text-left transition cursor-pointer ${
                menuAktif === 'forum'
                  ? 'bg-[#E0F7FA] text-[#007A99] font-bold'
                  : 'text-[#71808D] hover:bg-gray-50 font-normal'
              }`}
            >
              <MessageSquare size={22} className={menuAktif === 'forum' ? 'text-[#0088A8]' : 'text-[#71808D]'} />
              <span>Forum Diskusi</span>
            </button>

            <button
              onClick={() => pilihMenu('pesan')}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl text-[15px] w-full text-left transition cursor-pointer ${
                menuAktif === 'pesan'
                  ? 'bg-[#E6E6FA] text-[#000080] font-semibold'
                  : 'text-[#71808D] hover:bg-gray-50 font-medium'
              }`}
            >
              <MessageCircle size={22} className={menuAktif === 'pesan' ? 'text-[#000080]' : 'text-[#71808D]'} />
              <span>Pesan</span>
            </button>
          </nav>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-between w-full px-4 py-3 rounded-xl bg-[#FFF0F0] text-[#E53935] font-semibold text-[15px] hover:bg-red-100 transition cursor-pointer"
        >
          <span>Keluar</span>
          <LogOut size={20} />
        </button>
      </aside>
    </>
  );
};

export default SidebarSiswa;