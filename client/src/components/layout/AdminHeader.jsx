import { Menu, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function AdminHeader({ onToggleSidebar }) {
  const { user } = useAuth();
  const displayName = user?.name || 'Administrator';
  const displayRole = user?.role === 'admin' ? 'Administrator' : user?.role || 'Admin';

  return (
    <header className="admin-header sticky top-0 z-30 flex min-h-[95px] w-full items-center justify-between border-b border-[#DFE5F1] bg-white px-4 sm:px-[30px]" style={{ fontFamily: "'Roboto', Arial, sans-serif" }}>
      {/* Left: Mobile hamburger & Wide Pill Search Bar */}
      <div className="flex flex-1 items-center gap-4 max-w-2xl">
        <button
          onClick={onToggleSidebar}
          className="rounded-lg p-2 text-[#172554] hover:bg-[#EAF1FF] lg:hidden"
          aria-label="Buka menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Pill Search Input matching Figma */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 h-[22px] w-[22px] -translate-y-1/2 text-[#10058F]" />
          <input
            type="text"
            placeholder="Cari informasi"
            className="w-full h-[51px] rounded-full border border-[#CDD9ED] bg-white pl-12 pr-5 text-[18px] text-[#172554] placeholder-[#52627A] transition-all focus:border-[#10058F] focus:outline-none focus:ring-2 focus:ring-[#10058F]/20"
          />
        </div>
      </div>

      {/* Right: Profile */}
      <div className="flex items-center gap-5 ml-4">
        {/* User profile */}
        <div className="flex items-center gap-3 cursor-pointer select-none">
          <div className="flex h-[47px] w-[47px] items-center justify-center rounded-full bg-[#EAF1FF] text-[21px] font-extrabold text-[#10058F]">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-[18px] font-bold text-[#172554] leading-tight">{displayName}</p>
            <p className="text-[18px] text-[#52627A]">{displayRole}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
