import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Activity,
  FileText,
  User,
  MessageCircle,
  MessageSquare,
  X,
} from 'lucide-react';
import logosmanti from '../../assets/Logo.png';
import SidebarFooter from './SidebarFooter';

const menuItems = [
  { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'Data Pengguna', path: '/admin/pengguna', icon: Users },
  { name: 'Akademik', path: '/admin/akademik', icon: GraduationCap },
  { name: 'Monitoring', path: '/admin/monitoring', icon: Activity },
  { name: 'Forum Diskusi', path: '/admin/forum', icon: MessageSquare },
  { name: 'Pesan', path: '/admin/chat', icon: MessageCircle },
  { name: 'Laporan', path: '/admin/laporan', icon: FileText },
  { name: 'Profil', path: '/admin/profil', icon: User },
];

export default function AdminSidebar({ isOpen, onClose }) {
  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex w-[255px] flex-col border-r border-[#DFE5F1] bg-white transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
      >
        {/* Logo / Brand SMANTI Connect */}
        <div className="flex min-h-[105px] items-center justify-between px-5 py-[22px]">
          <div className="flex items-center">
            <img
              src={logosmanti}
              alt="SMANTI Connect"
              className="h-auto w-[155px] max-w-full object-contain"
            />
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#172554] hover:bg-[#EAF1FF] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Menu Navigation */}
        <div className="flex-1 overflow-y-auto px-[15px] py-[10px]">
          <div className="mb-2 px-[15px] text-[15px] font-bold tracking-wider text-[#52627A] uppercase">
            Menu Admin
          </div>
          <nav className="flex flex-col gap-[9px]">
            {menuItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => onClose?.()}
                  className={({ isActive }) =>
                    `group flex min-h-[53px] w-full items-center rounded-[12px] px-[15px] py-3 text-[18px] transition-all ${
                      isActive
                        ? 'bg-[#10058F] font-bold text-white'
                        : 'font-medium text-[#172554] hover:bg-[#EAF1FF] hover:text-[#10058F]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-[14px]">
                        <Icon
                          className={`h-[22px] w-[22px] ${
                            isActive ? 'text-white' : 'text-[#172554] group-hover:text-[#10058F]'
                          }`}
                        />
                        <span>{item.name}</span>
                      </div>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <SidebarFooter onClose={onClose} logoutFontSize={18} />
      </aside>
    </>
  );
}
