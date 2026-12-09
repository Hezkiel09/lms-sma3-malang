import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  GraduationCap,
  CalendarDays,
  MessageCircle,
  MessageSquare,
  X,
} from 'lucide-react';
import logosmanti from '../../assets/Logo.png';
import SidebarFooter from './SidebarFooter';

const menuItems = [
  { name: 'Beranda', path: '/b6/beranda', icon: LayoutDashboard },
  {
    name: 'Bank Soal',
    path: '/b6/bank-soal',
    icon: BookOpen,
    relatedPaths: ['/b6/bank-soal', '/b6/lihat-kuis', '/b6/buat-kuis'],
  },
  {
    name: 'Rekap Nilai',
    path: '/b6/rekap-nilai',
    icon: GraduationCap,
    relatedPaths: ['/b6/rekap-nilai', '/b6/asesmen/rekap-hasil'],
  },
  { name: 'Presensi Siswa', path: '/b6/presensi', icon: CalendarDays },
  { name: 'Forum Diskusi', path: '/b7/forum', icon: MessageSquare },
  { name: 'Chat', path: '/b7/chat', icon: MessageCircle },
];

export default function GuruSidebar({ isOpen, onClose }) {
  const location = useLocation();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 bg-[rgba(15,23,42,0.45)] lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        id="b6-sidebar-guru"
        aria-label="Navigasi Guru"
        style={{ fontFamily: "'Roboto', Arial, sans-serif", fontSize: 18, color: '#172554' }}
        className={`b6-guru-sidebar fixed inset-y-0 left-0 z-50 flex h-screen w-[min(285px,85vw)] flex-col overflow-y-auto border-r border-[#DFE5F1] bg-white shadow-[4px_0_26px_rgba(23,43,77,0.15)] transition-transform duration-300 ease-in-out lg:w-[255px] lg:translate-x-0 lg:shadow-none ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo / Brand SMANTI Connect */}
        <div className="flex min-h-[105px] items-center justify-between px-5 py-[22px]">
          <img
            src={logosmanti}
            alt="SMANTI Connect"
            className="block h-auto w-[155px] max-w-full object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup sidebar"
            className="flex items-center justify-center text-[#10058F] lg:hidden"
          >
            <X size={24} />
          </button>
        </div>

        {/* Menu Navigation */}
        <div className="flex-1 px-[15px] py-[10px]">
          <nav className="flex flex-col gap-[9px]">
            {menuItems.map((item) => {
              const Icon = item.icon;
              // Check active status
              const isItemActive = item.relatedPaths
                ? item.relatedPaths.some((p) => location.pathname.startsWith(p))
                : location.pathname === item.path ||
                  location.pathname.startsWith(item.path + '/');

              return (
                <NavLink
                  key={item.name}
                  to={item.path}
                  onClick={() => onClose?.()}
                  aria-current={isItemActive ? 'page' : undefined}
                  className={`group flex min-h-[53px] w-full items-center gap-[14px] rounded-[12px] px-[15px] py-3 text-[18px] transition ${
                    isItemActive
                      ? 'bg-[#10058F] font-bold text-white'
                      : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
                  }`}
                >
                  <Icon
                    size={22}
                    className={`${
                      isItemActive ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'
                    }`}
                  />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <SidebarFooter onClose={onClose} logoutFontSize={18} className="mt-auto px-[15px] pb-[25px] pt-[15px]" />
      </aside>
    </>
  );
}
