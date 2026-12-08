
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';

import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  GraduationCap,
  CalendarDays,
  MessageSquare,
  LogOut,
  MessageCircle,
  Menu,
  X,
} from 'lucide-react';

import logoSmanti from '../../../assets/Logo.png';

const menuGuru = [
  { key: 'beranda', label: 'Beranda', icon: LayoutDashboard, to: '/dashboard' },
  { key: 'bank-soal', label: 'Bank Soal', icon: BookOpen, to: '/b6/bank-soal' },
  { key: 'buat-kuis', label: 'Buat Kuis', icon: ClipboardList, to: '/b6/buat-kuis' },
  { key: 'rekap-nilai', label: 'Rekap Nilai', icon: GraduationCap, to: '/b6/rekap-nilai' },
  { key: 'presensi', label: 'Presensi Siswa', icon: CalendarDays, to: '/guru/presensi' },
  { key: 'forum', label: 'Forum Diskusi', icon: MessageSquare, to: '/b7/forum' },
  { key: 'chat', label: 'Chat', icon: MessageCircle, to: '/b7/chat' },
];

const SidebarGuru = ({ menuAktif = 'beranda', onPilihMenu }) => {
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

  const bukaMenu = (item) => {
    if (item.key === 'beranda' && onPilihMenu) {
      onPilihMenu('beranda');
    } else {
      navigate(item.to);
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
          aria-controls="sidebar-guru"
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
          className="fixed inset-0 z-40 bg-[rgba(15,23,42,0.45)] lg:hidden"
        />
      )}

      <aside
        id="sidebar-guru"
        aria-label="Navigasi Guru"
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
        <div className="flex min-h-[105px] items-center justify-between px-5 py-[22px]">
          <img
            src={logoSmanti}
            alt="SMANTI Connect"
            className="block h-auto w-[155px] max-w-full object-contain"
          />

          {isMobileOpen && (
            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              aria-label="Tutup sidebar"
              className="flex items-center justify-center text-[#10058F] lg:hidden"
            >
              <X size={24} />
            </button>
          )}
        </div>

        {/* Navigasi B5 dan B7 */}
        <nav className="flex flex-1 flex-col gap-[9px] px-[15px] py-[10px]">
          {menuGuru.map((item) => {
            const Icon = item.icon;
            const aktif = menuAktif === item.key;

            return (
              <a
                key={item.key}
                href={item.to}
                aria-current={aktif ? 'page' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  bukaMenu(item);
                }}
                className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-[18px] transition ${
                  aktif
                    ? 'bg-[#10058F] font-bold text-white'
                    : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
                }`}
              >
                <Icon
                  size={22}
                  className={
                    aktif
                      ? 'text-white'
                      : 'text-[#172554] group-hover:text-[#10058F]'
                  }
                />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="mt-auto px-[15px] pb-[25px] pt-[15px]">
          <button
            type="button"
            onClick={handleLogout}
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

export default SidebarGuru;
