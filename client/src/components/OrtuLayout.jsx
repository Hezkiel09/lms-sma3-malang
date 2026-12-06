
import { useEffect, useState } from 'react';

import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate
} from 'react-router-dom';

import {
  LayoutDashboard,
  FileText,
  CalendarDays,
  MessageSquare,
  LogOut,
  Search,
  Menu,
  X
} from 'lucide-react';

import ProfileMenu from './ProfileMenu';
import NotifMenu from './NotifMenu';

import { getUser, logout } from '../services/auth';

// ==========================================
// NAVIGASI ORANG TUA
// ==========================================

const nav = [
  {
    to: '/ortu',
    label: 'Beranda',
    icon: LayoutDashboard,
    end: true
  },
  {
    to: '/ortu/nilai',
    label: 'Rekap Nilai',
    icon: FileText
  },
  {
    to: '/ortu/presensi',
    label: 'Presensi Anak',
    icon: CalendarDays
  },
  {
    to: '/ortu/pesan',
    label: 'Pesan dengan Guru',
    icon: MessageSquare
  }
];

// ==========================================
// CSS ORTU LAYOUT
// ==========================================

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

/* ==========================================
   DASAR LAYOUT
========================================== */

.orl {
  --orl-navy: #10058F;
  --orl-dark: #172554;
  --orl-blue: #1E3A8A;
  --orl-light: #EAF1FF;
  --orl-bg: #F4F5FC;
  --orl-border: #DFE5F1;
  --orl-muted: #52627A;

  display: flex;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;

  background: var(--orl-bg);
  color: var(--orl-dark);

  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.orl,
.orl *,
.orl *::before,
.orl *::after {
  box-sizing: border-box;
}

.orl button,
.orl input {
  font-family: 'Roboto', Arial, sans-serif;
}

.orl button {
  cursor: pointer;
}

.orl a {
  text-decoration: none;
}

/* ==========================================
   SIDEBAR
========================================== */

.orl-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 100;

  display: flex;
  flex-direction: column;

  width: 260px;
  height: 100vh;
  height: 100dvh;

  padding: 24px 15px 20px;

  background: #FFFFFF;
  border-right: 1px solid var(--orl-border);
  border-radius: 0 18px 18px 0;

  overflow-y: auto;
  transition: transform .25s ease;
}

.orl-sidebar-top {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: min-content;
}

/* ==========================================
   LOGO
========================================== */

.orl-brand {
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;

  min-height: 105px;
  padding: 8px 10px 24px;
}

.orl-brand img {
  display: block;
  width: 155px;
  max-width: 100%;
  height: auto;
  object-fit: contain;
}

/* ==========================================
   NAVIGASI
========================================== */

.orl-nav {
  display: flex;
  flex-direction: column;

  width: 100%;
  gap: 9px;
}

.orl-link {
  display: flex;
  align-items: center;
  gap: 12px;

  width: 100%;
  min-height: 57px;
  padding: 11px 13px;

  border-radius: 13px;

  color: #4B5565;
  background: transparent;

  font-size: 18px !important;
  font-weight: 700 !important;
  line-height: 1.35;

  text-decoration: none;

  transition:
    background .2s ease,
    color .2s ease;
}

.orl-link span {
  color: inherit;

  font-size: 18px !important;
  font-weight: 700 !important;
  line-height: 1.35;
}

.orl-link svg {
  width: 23px;
  height: 23px;
  min-width: 23px;

  flex-shrink: 0;
  stroke-width: 2.4;
}

.orl-link:hover {
  background: #F0F2FF;
  color: var(--orl-navy);
}

/* MENU AKTIF */

.orl-link.active {
  background: var(--orl-navy);
  color: #FFFFFF;

  box-shadow: 0 4px 11px rgba(16, 5, 143, .12);
}

.orl-link.active span,
.orl-link.active svg {
  color: #FFFFFF;
}

/* ==========================================
   LOGOUT
========================================== */

.orl-logout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 11px;

  width: 100%;
  min-height: 55px;
  margin-top: auto;
  padding: 11px 15px;

  border: none;
  border-radius: 13px;

  background: #FFF0F0;
  color: #CE3333;

  font-size: 18px !important;
  font-weight: 700 !important;

  text-align: left;
  transition: background .2s ease;
}

.orl-logout:hover {
  background: #FFE4E4;
}

.orl-logout span {
  font-size: 18px !important;
  font-weight: 700 !important;
}

.orl-logout svg {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  stroke-width: 2.4;
}

/* ==========================================
   AREA UTAMA
========================================== */

.orl-main {
  display: flex;
  flex-direction: column;

  width: calc(100% - 260px);
  min-width: 0;
  min-height: 100vh;
  min-height: 100dvh;

  margin-left: 260px;
}

/* ==========================================
   TOPBAR
========================================== */

.orl-header {
  position: sticky;
  top: 0;
  z-index: 40;

  width: 100%;
  min-height: 82px;
  padding: 13px 24px;

  background: #FFFFFF;
  border-bottom: 1px solid #E8EDF5;
}

.orl-header-inner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 20px;

  width: 100%;
  min-height: 54px;
}

/* ==========================================
   SEARCH BAR
========================================== */

.orl-search {
  display: flex;
  align-items: center;
  gap: 12px;

  width: 100%;
  min-width: 0;
  height: 50px;
  padding: 0 16px;

  border: 1px solid #CDD9ED;
  border-radius: 999px;

  background: #FFFFFF;
  color: var(--orl-navy);

  transition:
    border-color .2s ease,
    box-shadow .2s ease;
}

.orl-search:focus-within {
  border-color: var(--orl-navy);
  box-shadow: 0 0 0 3px rgba(16, 5, 143, .08);
}

.orl-search > svg {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  stroke-width: 2.2;
}

.orl-search input {
  width: 100%;
  min-width: 0;
  height: 100%;

  padding: 0;
  border: none;
  outline: none;

  background: transparent;
  color: var(--orl-dark);

  font-size: 18px !important;
  font-weight: 500 !important;
}

.orl-search input::placeholder {
  color: #596A82;
  opacity: 1;
}

/* ==========================================
   HEADER KANAN
========================================== */

.orl-header-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;

  min-width: 0;
  flex-shrink: 0;
}

/* ==========================================
   NOTIFIKASI
========================================== */

.orl-notif {
  display: flex;
  align-items: center;
  justify-content: center;

  flex-shrink: 0;
}

.orl-notif .tb-bell {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 46px;
  height: 46px;

  border: 1px solid #D5DEEE;
  border-radius: 50%;

  background: var(--orl-light);
  color: var(--orl-navy);
}

.orl-notif .tb-bell:hover {
  background: #DFE8FF;
  border-color: #A9B8E5;
}

.orl-notif .tb-bell svg {
  width: 22px;
  height: 22px;
  stroke-width: 2.2;
}

.orl-notif .tb-badge {
  display: grid;
  place-items: center;

  min-width: 23px;
  min-height: 23px;
  padding: 2px 5px;

  border-radius: 999px;
  border: 2px solid #FFFFFF;

  background: #BE3333;
  color: #FFFFFF;

  font-size: 18px !important;
  font-weight: 700 !important;
}

/* ==========================================
   DROPDOWN NOTIFIKASI
========================================== */

.orl-notif .nf-menu {
  width: min(430px, calc(100vw - 24px));
  max-height: min(620px, calc(100dvh - 100px));

  overflow-y: auto;
  border: 1px solid #D9E2F2;
  border-radius: 17px;

  background: #FFFFFF;
  box-shadow: 0 16px 38px rgba(23, 37, 84, .13);
}

.orl-notif .nf-menu :is(
  p, b, strong, small, span,
  button, a, label
) {
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px !important;
  font-weight: 500 !important;
}

.orl-notif .nf-menu :is(
  h2, h3, b, strong
) {
  font-weight: 700 !important;
}

.orl-notif .nf-all,
.orl-notif .nf-act {
  color: var(--orl-navy) !important;
  font-weight: 700 !important;
}

.orl-notif .nf-tabs button.on {
  background: var(--orl-navy) !important;
  border-color: var(--orl-navy) !important;
  color: #FFFFFF !important;
  font-weight: 700 !important;
}

.orl-notif .nf-group.today {
  background: #F3F6FF;
}

.orl-notif .nf-ico.open {
  background: var(--orl-light);
  color: var(--orl-navy);
}

.orl-notif .nf-item:hover {
  background: #F0F4FF;
}

.orl-notif .nf-dot {
  background: var(--orl-navy);
}

/* ==========================================
   PROFILE MENU
========================================== */

.orl-profile {
  display: flex;
  align-items: center;
  justify-content: flex-end;

  min-width: 0;
  max-width: 305px;

  overflow: visible;
}

.orl-profile .pf-wrap {
  position: relative;

  min-width: 0;
  max-width: 100%;
}

/* TOMBOL PROFIL */

.orl-profile .pf-btn {
  display: flex;
  align-items: center;
  gap: 10px;

  max-width: 100%;
  min-height: 54px;
  padding: 5px 9px 5px 5px;

  border: 1px solid transparent;
  border-radius: 999px;

  background: transparent;
  color: var(--orl-dark);

  text-align: left;
}

.orl-profile .pf-btn:hover,
.orl-profile .pf-btn.open {
  background: #F0F4FF;
  border-color: #D9E2F2;
}

/* AVATAR */

.orl-profile .pf-av {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 45px;
  height: 45px;
  min-width: 45px;

  overflow: hidden;
  border-radius: 50%;

  background: var(--orl-light);
  color: var(--orl-navy);
}

.orl-profile .pf-av img {
  display: block;

  width: 100%;
  height: 100%;

  object-fit: cover;
}

.orl-profile .pf-av.lg {
  width: 50px;
  height: 50px;
  min-width: 50px;
}

/* INFO PROFIL */

.orl-profile .pf-info {
  display: flex;
  flex-direction: column;
  gap: 3px;

  min-width: 0;
  max-width: 190px;
}

.orl-profile .pf-info b {
  display: block;

  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  color: var(--orl-dark);

  font-size: 18px !important;
  font-weight: 700 !important;
  line-height: 1.25;
}

.orl-profile .pf-info small {
  display: block;

  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  color: var(--orl-muted);

  font-size: 18px !important;
  font-weight: 500 !important;
  line-height: 1.25;
}

.orl-profile .pf-chev {
  width: 19px;
  height: 19px;
  min-width: 19px;

  color: var(--orl-navy);
  stroke-width: 2.3;
}

/* ==========================================
   DROPDOWN PROFIL
========================================== */

.orl-profile .pf-menu {
  position: absolute;
  top: calc(100% + 9px);
  right: 0;
  z-index: 160;

  width: 340px;
  max-width: calc(100vw - 24px);
  max-height: calc(100dvh - 100px);

  overflow-y: auto;

  background: #FFFFFF;
  border: 1px solid #D9E2F2;
  border-radius: 17px;

  box-shadow: 0 16px 38px rgba(23, 37, 84, .13);
}

.orl-profile .pf-head {
  display: flex;
  align-items: center;
  gap: 12px;

  padding: 16px;

  background: var(--orl-light);
  border-bottom: 1px solid #D9E2F2;
}

.orl-profile .pf-head b {
  display: block;

  color: var(--orl-dark);

  font-size: 18px !important;
  font-weight: 700 !important;
  line-height: 1.3;
}

.orl-profile .pf-head small {
  display: block;

  margin-top: 3px;
  color: var(--orl-muted);

  font-size: 18px !important;
  font-weight: 500 !important;
  line-height: 1.3;
}

.orl-profile .pf-list {
  padding: 8px;
}

.orl-profile .pf-item {
  display: flex;
  align-items: center;
  gap: 11px;

  width: 100%;
  min-height: 52px;
  padding: 9px;

  border: none;
  border-radius: 11px;

  color: var(--orl-dark);
  background: transparent;

  text-align: left;

  font-size: 18px !important;
  font-weight: 500 !important;
}

.orl-profile .pf-item:hover {
  background: #F0F4FF;
}

.orl-profile .pf-ico {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 38px;
  height: 38px;
  flex: 0 0 auto;

  border-radius: 10px;

  background: var(--orl-light);
  color: var(--orl-navy);
}

.orl-profile .pf-ico svg {
  width: 21px;
  height: 21px;
}

.orl-profile .pf-item.danger {
  color: #CE3333;
}

.orl-profile .pf-item.danger .pf-ico {
  background: #FFF0F0;
  color: #CE3333;
}

.orl-profile .pf-item.danger:hover {
  background: #FFF0F0;
}

/* ==========================================
   HAMBURGER
========================================== */

.orl-menu-btn {
  display: none;

  align-items: center;
  justify-content: center;

  width: 46px;
  height: 46px;

  border: 1px solid #D5DEEE;
  border-radius: 11px;

  color: var(--orl-navy);
  background: #FFFFFF;
}

.orl-menu-btn svg {
  width: 24px;
  height: 24px;
  stroke-width: 2.4;
}

.orl-overlay {
  display: none;
}

/* ==========================================
   AREA HALAMAN
========================================== */

.orl-content {
  flex: 1;

  width: 100%;
  min-width: 0;

  padding: 20px 22px 36px;
}

.orl-content > * {
  min-width: 0;
  max-width: 100%;
}

/* TABEL PADA HALAMAN ANAK */

.orl-content .tbl,
.orl-content .nl-tbl-wrap,
.orl-content .rn-table-wrap,
.orl-content .dn-table-scroll {
  max-width: 100%;
  overflow-x: auto;

  -webkit-overflow-scrolling: touch;
}

/* ==========================================
   RESPONSIVE TABLET
========================================== */

@media (max-width: 1100px) {
  .orl-sidebar {
    width: 235px;
  }

  .orl-main {
    width: calc(100% - 235px);
    margin-left: 235px;
  }

  .orl-header {
    padding: 12px 18px;
  }

  .orl-header-inner {
    gap: 14px;
  }

  .orl-header-right {
    gap: 9px;
  }

  .orl-content {
    padding: 18px;
  }

  .orl-profile .pf-info {
    max-width: 145px;
  }
}

/* ==========================================
   TABLET KECIL DAN MOBILE
========================================== */

@media (max-width: 850px) {
  .orl-sidebar {
    width: min(290px, 88vw);
    height: 100vh;
    height: 100dvh;

    transform: translateX(-105%);
    border-radius: 0 17px 17px 0;

    box-shadow: none;
  }

  .orl-sidebar.open {
    transform: translateX(0);
    box-shadow: 14px 0 40px rgba(15, 23, 42, .15);
  }

  .orl-overlay {
    position: fixed;
    inset: 0;
    z-index: 90;

    display: block;

    width: 100%;
    height: 100%;

    border: none;
    background: rgba(15, 23, 42, .43);
  }

  .orl-main {
    width: 100%;
    margin-left: 0;
  }

  .orl-menu-btn {
    display: flex;
    grid-area: menu;
  }

  .orl-header {
    padding: 12px 16px;
  }

  .orl-header-inner {
    grid-template-columns: auto minmax(0, 1fr);
    grid-template-areas:
      "menu actions"
      "search search";

    gap: 12px;
  }

  .orl-search {
    grid-area: search;
    height: 48px;
  }

  .orl-header-right {
    grid-area: actions;
    justify-self: end;
    gap: 9px;
  }

  .orl-content {
    padding: 16px;
  }
}

/* ==========================================
   MOBILE
========================================== */

@media (max-width: 600px) {
  .orl-header {
    padding: 11px 13px;
  }

  .orl-header-inner {
    gap: 10px;
  }

  .orl-menu-btn {
    width: 44px;
    height: 44px;
  }

  .orl-notif .tb-bell {
    width: 44px;
    height: 44px;
  }

  .orl-header-right {
    gap: 7px;
  }

  .orl-profile .pf-btn > .pf-info,
  .orl-profile .pf-btn > .pf-chev {
    display: none;
  }

  .orl-profile .pf-btn {
    min-height: 46px;
    padding: 2px;
  }

  .orl-profile .pf-av {
    width: 44px;
    height: 44px;
    min-width: 44px;
  }

  .orl-profile .pf-menu {
    position: fixed;

    top: 75px;
    right: 12px;

    width: min(340px, calc(100vw - 24px));
    max-height: calc(100dvh - 85px);
  }

  .orl-search {
    height: 48px;
    padding: 0 14px;
  }

  .orl-search input {
    font-size: 18px !important;
    font-weight: 500 !important;
  }

  .orl-content {
    padding: 13px 11px 30px;
  }

  .orl-link {
    min-height: 55px;
    padding: 10px 13px;
  }

  .orl-link,
  .orl-link span {
    font-size: 18px !important;
    font-weight: 700 !important;
  }

  .orl-brand {
    min-height: 96px;
  }

  .orl-brand img {
    width: 148px;
  }

  .orl-logout {
    min-height: 52px;
  }
}

/* ==========================================
   IPHONE SE
========================================== */

@media (max-width: 375px) {
  .orl-header {
    padding: 9px 11px;
  }

  .orl-header-inner {
    gap: 8px;
  }

  .orl-menu-btn,
  .orl-notif .tb-bell {
    width: 42px;
    height: 42px;
  }

  .orl-profile .pf-av {
    width: 42px;
    height: 42px;
    min-width: 42px;
  }

  .orl-profile .pf-menu {
    right: 8px;
    width: calc(100vw - 16px);
  }

  .orl-content {
    padding: 11px 9px 26px;
  }

  .orl-sidebar {
    padding: 20px 13px 18px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .orl-sidebar,
  .orl-link,
  .orl-logout {
    transition: none;
  }
}
`;

// ==========================================
// KOMPONEN UTAMA
// ==========================================

export default function OrtuLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);

  const user = getUser();

  const parent = {
    name: user?.name || user?.email || 'Orang Tua',
    class_name: user?.class_name,
    nis: user?.nis
  };

  // Tutup sidebar setelah pindah halaman.
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Escape menutup sidebar.
  useEffect(() => {
    if (!menuOpen) return;

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener(
      'keydown',
      handleEscape
    );

    return () => {
      document.removeEventListener(
        'keydown',
        handleEscape
      );
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    try {
      await logout();

      navigate('/login', {
        replace: true
      });
    } catch (error) {
      console.error(
        'Gagal logout:',
        error
      );
    }
  };

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <div className="orl">

      <style>{styles}</style>

      {/* SIDEBAR */}

      <aside
        className={`orl-sidebar ${
          menuOpen ? 'open' : ''
        }`}
        aria-label="Navigasi orang tua"
      >
        <div className="orl-sidebar-top">

          {/* LOGO */}

          <div className="orl-brand">
            <img
              src="/logo.svg"
              alt="SMANTI Connect"
            />
          </div>

          {/* NAVIGASI */}

          <nav className="orl-nav">
            {nav.map(({
              to,
              label,
              icon: Icon,
              end
            }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={closeMenu}
                className={({ isActive }) =>
                  `orl-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon
                  size={23}
                  strokeWidth={2.4}
                />

                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

        </div>

        {/* LOGOUT */}

        <button
          type="button"
          className="orl-logout"
          onClick={handleLogout}
        >
          <span>Keluar</span>

          <LogOut
            size={22}
            strokeWidth={2.4}
          />
        </button>

      </aside>

      {/* OVERLAY MOBILE */}

      {menuOpen && (
        <button
          type="button"
          className="orl-overlay"
          aria-label="Tutup menu navigasi"
          onClick={closeMenu}
        />
      )}

      {/* AREA UTAMA */}

      <div className="orl-main">

        {/* TOPBAR */}

        <header className="orl-header">

          <div className="orl-header-inner">

            {/* HAMBURGER */}

            <button
              type="button"
              className="orl-menu-btn"
              aria-label={
                menuOpen
                  ? 'Tutup menu'
                  : 'Buka menu'
              }
              aria-expanded={menuOpen}
              onClick={() => {
                setMenuOpen((open) => !open);
              }}
            >
              {menuOpen ? (
                <X size={24} />
              ) : (
                <Menu size={24} />
              )}
            </button>

            {/* SEARCH */}

            <label className="orl-search">

              <Search
                size={22}
                strokeWidth={2.2}
              />

              <input
                type="search"
                placeholder="Cari informasi"
                aria-label="Cari informasi"
              />

            </label>

            {/* NOTIFIKASI DAN PROFIL */}

            <div className="orl-header-right">

              <div className="orl-notif">
                <NotifMenu />
              </div>

              <div className="orl-profile">
                <ProfileMenu
                  student={parent}
                />
              </div>

            </div>

          </div>

        </header>

        {/* KONTEN HALAMAN */}

        <main className="orl-content">
          <Outlet />
        </main>

      </div>

    </div>
  );
}
