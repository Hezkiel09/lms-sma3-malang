import { LogOut } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const actionVariants = {
  portal: 'bg-[#EAF1FF] text-[#10058F] hover:bg-[#DDE8FF]',
  subtle: 'bg-slate-100 text-slate-600 hover:bg-slate-200',
};

export default function SidebarFooter({
  actions = [],
  onClose,
  logoutLabel = 'Keluar',
  logoutClassName = 'bg-[#FFF0F0] text-[#CE3333] hover:bg-[#FFE4E4]',
  logoutFontSize,
  className = 'space-y-2 border-t border-[#DFE5F1] px-[15px] pb-[25px] pt-[15px]',
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    onClose?.();
    navigate('/login', { replace: true });
  };

  return (
    <footer className={className} style={{ fontFamily: "'Roboto', Arial, sans-serif" }}>
      {actions.map((action) => {
        const Icon = action.icon;
        const variantClass = actionVariants[action.variant] || actionVariants.portal;
        return (
          <NavLink
            key={action.to}
            to={action.to}
            onClick={() => onClose?.()}
            className={`flex min-h-[53px] items-center justify-center gap-2 rounded-[12px] px-[17px] py-3 text-[18px] font-semibold transition-colors ${variantClass} ${action.className || ''}`}
          >
            {Icon && <Icon className="h-[22px] w-[22px]" />}
            <span>{action.label}</span>
          </NavLink>
        );
      })}

      <button
        type="button"
        onClick={handleLogout}
        style={logoutFontSize ? { fontSize: logoutFontSize } : undefined}
        className={`flex min-h-[53px] w-full items-center justify-between rounded-[12px] px-[17px] py-3 text-[18px] font-bold transition-colors ${logoutClassName}`}
      >
        <span>{logoutLabel}</span>
        <LogOut className="h-[21px] w-[21px]" />
      </button>
    </footer>
  );
}
