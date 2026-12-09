
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';

import {
  LayoutDashboard,
  CalendarDays,
  MessageCircle,
  MessageSquare,
  LogOut,
  Menu,
  X,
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
    if (menu === 'beranda') {
      if (onPilihMenu) {
        onPilihMenu(menu);
      } else {
        navigate('/dashboard-siswa');
      }
    } else if (menu === 'presensi') {
      navigate('/siswa/presensi');
    } else if (menu === 'forum') {
      navigate('/b7/forum');
    } else if (menu === 'pesan') {
      navigate('/b7/chat');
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
          className="fixed left-4 top-4 z-[60] flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFE5F1] bg-white text-[#10058F] shadow-md transition hover:bg-[#EAF1FF] lg:hidden"
        >
          <Menu size={24} />
        </button>
      )}

      {isMobileOpen && (
        <button
          type="button"
          onClick={() => setIsMobileOpen(false)}
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 bg-[rgba(15,23,42,0.4)] lg:hidden"
        />
      )}

      <aside
        id="sidebar-siswa"
        aria-label="Navigasi Siswa"
        style={{
          fontFamily: "'Roboto', Arial, sans-serif",
          fontSize: 18,
          color: '#172554',
        }}
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-[min(285px,85vw)] flex-col overflow-y-auto border-r border-[#DFE5F1] bg-white shadow-[4px_0_26px_rgba(23,43,77,0.15)] transition-transform duration-300 lg:sticky lg:top-0 lg:z-auto lg:min-h-screen lg:w-[255px] lg:shrink-0 lg:translate-x-0 lg:rounded-none lg:shadow-none ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="flex min-h-[112px] items-center justify-between px-6 py-[25px]">
          <img
            src={logoSmanti}
            alt="SMANTI Connect"
            className="block h-auto w-[150px] max-w-full object-contain"
          />

          {isMobileOpen && (
            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              aria-label="Tutup sidebar"
              className="flex items-center justify-center text-[#10058F] lg:hidden"
            >
              <X size={23} />
            </button>
          )}
        </div>

        {/* Navigasi */}
        <nav className="flex flex-1 flex-col gap-[9px] px-[15px] py-2">

          {/* Beranda */}
          <button
            type="button"
            onClick={() => pilihMenu('beranda')}
            style={{ fontSize: 18 }}
            aria-current={menuAktif === 'beranda' ? 'page' : undefined}
            className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-left text-[18px] transition cursor-pointer ${
              menuAktif === 'beranda'
                ? 'bg-[#10058F] font-bold text-white'
                : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
            }`}
          >
            <LayoutDashboard
              size={22}
              className={menuAktif === 'beranda' ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'}
            />
            <span>Beranda</span>
          </button>

          {/* Presensi */}
          <button
            type="button"
            onClick={() => pilihMenu('presensi')}
            style={{ fontSize: 18 }}
            aria-current={menuAktif === 'presensi' ? 'page' : undefined}
            className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-left text-[18px] transition cursor-pointer ${
              menuAktif === 'presensi'
                ? 'bg-[#10058F] font-bold text-white'
                : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
            }`}
          >
            <CalendarDays
              size={22}
              className={menuAktif === 'presensi' ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'}
            />
            <span>Presensi</span>
          </button>

          {/* Forum Diskusi */}
          <button
            type="button"
            onClick={() => pilihMenu('forum')}
            style={{ fontSize: 18 }}
            aria-current={menuAktif === 'forum' ? 'page' : undefined}
            className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-left text-[18px] transition cursor-pointer ${
              menuAktif === 'forum'
                ? 'bg-[#10058F] font-bold text-white'
                : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
            }`}
          >
            <MessageSquare
              size={22}
              className={menuAktif === 'forum' ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'}
            />
            <span>Forum Diskusi</span>
          </button>

          {/* Pesan */}
          <button
            type="button"
            onClick={() => pilihMenu('pesan')}
            style={{ fontSize: 18 }}
            aria-current={menuAktif === 'pesan' ? 'page' : undefined}
            className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-left text-[18px] transition cursor-pointer ${
              menuAktif === 'pesan'
                ? 'bg-[#10058F] font-bold text-white'
                : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
            }`}
          >
            <MessageCircle
              size={22}
              className={menuAktif === 'pesan' ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'}
            />
            <span>Pesan</span>
          </button>

        </nav>

        {/* Logout */}
        <div className="mt-auto px-[15px] pb-[25px] pt-[15px]">
          <button
            type="button"
            onClick={handleLogout}
            style={{ fontSize: 18 }}
            className="flex min-h-[53px] w-full items-center justify-between rounded-[12px] bg-[#FFF0F0] px-[17px] py-3 text-[18px] font-bold text-[#CE3333] transition hover:bg-[#FFE4E4] cursor-pointer"
          >
            <span>Keluar</span>
            <LogOut size={21} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default SidebarSiswa;
