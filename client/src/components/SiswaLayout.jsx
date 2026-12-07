
import { useEffect, useState } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate
} from 'react-router-dom';

import {
  LayoutDashboard,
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
import { todayMock } from '../mocks/todayMock';

// ==========================================
// NAVIGASI SISWA
// ==========================================

const nav = [
  {
    to: '/siswa/beranda',
    label: 'Beranda',
    icon: LayoutDashboard,
    soon: true
  },
  {
    to: '/siswa/presensi',
    label: 'Presensi',
    icon: CalendarDays
  },
  {
    to: '/siswa/pesan',
    label: 'Pesan',
    icon: MessageSquare,
    soon: true
  }
];

// ==========================================
// CSS SISWA
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

.sl-app {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --light: #EAF1FF;
  --muted: #52627A;
  --border: #DFE5F1;

  display: grid;
  grid-template-columns: 255px minmax(0, 1fr);
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  background: #F8FAFF;
  color: var(--dark);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.sl-app,
.sl-app * {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.sl-app button,
.sl-app input {
  font-size: 18px;
}

/* SIDEBAR */

.sl-sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  width: 255px;
  height: 100vh;
  height: 100dvh;
  overflow-y: auto;
  background: #FFFFFF;
  border-right: 1px solid var(--border);
  z-index: 110;
}

.sl-sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 112px;
  padding: 25px 24px;
}

.sl-logo {
  display: block;
  width: 150px;
  max-width: 100%;
  height: auto;
}

.sl-sidebar-close {
  display: none;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--navy);
  cursor: pointer;
}

/* NAVIGASI */

.sl-nav {
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex: 1;
  padding: 8px 15px;
}

.sl-nav-link {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 53px;
  padding: 12px 15px;
  border-radius: 12px;
  color: var(--dark);
  font-size: 18px;
  font-weight: 500;
  text-decoration: none;
  transition: background .2s, color .2s;
}

.sl-nav-link svg {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}

.sl-nav-link:hover {
  background: var(--light);
  color: var(--navy);
}

.sl-nav-link.active {
  background: var(--navy);
  color: #FFFFFF;
  font-weight: 700;
}

.sl-nav-link.disabled {
  cursor: default;
  opacity: .65;
}

.sl-nav-link.disabled:hover {
  background: transparent;
  color: var(--dark);
}

/* LOGOUT */

.sl-sidebar-bottom {
  margin-top: auto;
  padding: 15px 15px 25px;
}

.sl-logout {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 53px;
  padding: 12px 17px;
  border: none;
  border-radius: 12px;
  background: #FFF0F0;
  color: #B42318;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.sl-logout:hover {
  background: #FEE2E2;
}

/* MAIN */

.sl-main {
  width: 100%;
  min-width: 0;
  background: #F8FAFF;
}

.sl-content {
  width: 100%;
  min-width: 0;
  max-width: 1600px;
  margin: 0 auto;
  padding: 24px 34px 45px;
}

.sl-content > * {
  min-width: 0;
}

/* TOPBAR */

.sl-topbar {
  position: relative;
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 25px;
  width: 100%;
  min-height: 105px;
  padding: 20px 34px;
  background: #FFFFFF;
  border-bottom: 1px solid var(--border);
}

.sl-mobile-head {
  display: none;
}

.sl-mobile-brand {
  color: var(--navy);
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
}

.sl-menu-button {
  display: none;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 45px;
  height: 45px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: #FFFFFF;
  color: var(--navy);
  cursor: pointer;
}

/* SEARCH */

.sl-search {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
  height: 53px;
  padding: 0 18px;
  border: 1px solid #CBD5E1;
  border-radius: 14px;
  background: #FFFFFF;
  color: var(--navy);
}

.sl-search:focus-within {
  border-color: var(--navy);
  box-shadow: 0 0 0 3px rgba(16,5,143,.08);
}

.sl-search svg {
  flex-shrink: 0;
}

.sl-search input {
  width: 100%;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--dark);
}

.sl-search input::placeholder {
  color: #718096;
  opacity: 1;
}

/* TOPBAR KANAN */

.sl-topbar-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-shrink: 0;
  gap: 16px;
  min-width: 0;
}

.sl-notification,
.sl-profile {
  position: relative;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  min-width: 0;
}

/* JAGA DROPDOWN AGAR TIDAK TERPOTONG */

.sl-topbar,
.sl-topbar-right,
.sl-notification,
.sl-profile {
  overflow: visible;
}

/* OVERLAY MOBILE */

.sl-overlay {
  display: block;
  position: fixed;
  inset: 0;
  z-index: 100;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  background: rgba(15,23,42,.4);
  cursor: pointer;
}

/* TABEL */

.sl-content .tbl,
.sl-content .table-wrap,
.sl-content .table-container {
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

/* ==========================================
   TABLET
========================================== */

@media (max-width: 960px) {
  .sl-app {
    display: block;
  }

  .sl-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(285px, 85vw);
    height: 100dvh;
    transform: translateX(-105%);
    transition: transform .25s ease;
    border-radius: 0 18px 18px 0;
    box-shadow: 4px 0 26px rgba(23,37,84,.12);
    z-index: 110;
  }

  .sl-sidebar.open {
    transform: translateX(0);
  }

  .sl-sidebar-close {
    display: flex;
  }

  .sl-menu-button {
    display: flex;
  }

  .sl-topbar {
    display: grid;
    grid-template-columns: minmax(0,1fr) auto;
    grid-template-rows: auto auto;
    gap: 14px;
    min-height: auto;
    padding: 17px 22px;
  }

  .sl-mobile-head {
    display: flex;
    align-items: center;
    gap: 12px;
    grid-column: 1;
    grid-row: 1;
    min-width: 0;
  }

  .sl-topbar-right {
    grid-column: 2;
    grid-row: 1;
    justify-self: end;
  }

  .sl-search {
    grid-column: 1 / -1;
    grid-row: 2;
    width: 100%;
  }

  .sl-content {
    padding: 23px 22px 40px;
  }

  .sl-content .tbl .tr {
    min-width: 690px;
  }

  .sl-content .panel {
    min-width: 0;
  }
}

/* ==========================================
   MOBILE
========================================== */

@media (max-width: 640px) {
  .sl-topbar {
    padding: 14px 15px;
    column-gap: 10px;
    row-gap: 13px;
  }

  .sl-mobile-head {
    gap: 9px;
  }

  .sl-menu-button {
    width: 42px;
    height: 42px;
  }

  .sl-mobile-brand {
    font-size: 18px;
  }

  .sl-topbar-right {
    gap: 9px;
  }

  .sl-notification {
    justify-content: center;
  }

  .sl-profile {
    justify-content: center;
  }

  .sl-search {
    height: 48px;
    padding: 0 14px;
  }

  .sl-content {
    padding: 19px 15px 32px;
  }

  .sl-content .title {
    font-size: 25px;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .sl-content .panel {
    min-width: 0;
    padding: 15px;
  }

  .sl-content .tbl,
  .sl-content .table-wrap,
  .sl-content .table-container {
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .sl-content .tbl .tr {
    min-width: 690px;
  }

  .sl-content .subj-head {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
  }

  .sl-content .semester {
    max-width: 100%;
  }
}

/* HP KECIL */

@media (max-width: 420px) {
  .sl-topbar {
    padding: 12px;
    column-gap: 8px;
    row-gap: 12px;
  }

  .sl-mobile-head {
    gap: 7px;
  }

  .sl-mobile-brand {
    font-size: 18px;
  }

  .sl-topbar-right {
    gap: 7px;
  }

  .sl-content {
    padding: 18px 13px 30px;
  }
}

/* HP SANGAT KECIL */

@media (max-width: 350px) {
  .sl-mobile-brand {
    display: none;
  }

  .sl-content {
    padding: 16px 12px 28px;
  }
}

/* REDUCED MOTION */

@media (prefers-reduced-motion: reduce) {
  .sl-sidebar,
  .sl-nav-link {
    transition: none;
  }
}
`;

// ==========================================
// KOMPONEN LAYOUT SISWA
// ==========================================

export default function SiswaLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);

  // Identitas siswa dari akun login.
  // Mode mock tetap didukung.

  const user = getUser();

  const student = user
    ? {
        name: user.name ?? user.email,
        class_name: user.class_name,
        nis: user.nis
      }
    : todayMock.student;

  // Tutup sidebar ketika berpindah halaman.

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Tutup sidebar dengan Escape.

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Logout.

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Gagal logout:', error);
    }
  };

  return (
    <div className="sl-app">

      <style>{css}</style>

      {/* OVERLAY MOBILE */}

      {menuOpen && (
        <button
          type="button"
          className="sl-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`sl-sidebar ${menuOpen ? 'open' : ''}`}
        aria-label="Navigasi Siswa"
      >

        <div className="sl-sidebar-head">

          <img
            className="sl-logo"
            src="/logo.svg"
            alt="SMANTI Connect"
          />

          <button
            type="button"
            className="sl-sidebar-close"
            aria-label="Tutup sidebar"
            onClick={() => setMenuOpen(false)}
          >
            <X size={23} />
          </button>

        </div>

        {/* NAVIGASI */}

        <nav className="sl-nav">

          {nav.map((item) => {
            const Icon = item.icon;

            if (item.soon) {
              return (
                <span
                  key={item.to}
                  className="sl-nav-link disabled"
                  title="Fitur belum tersedia"
                  aria-disabled="true"
                >
                  <Icon size={22} />
                  {item.label}
                </span>
              );
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  `sl-nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={22} />
                {item.label}
              </NavLink>
            );
          })}

        </nav>

        {/* LOGOUT */}

        <div className="sl-sidebar-bottom">

          <button
            type="button"
            className="sl-logout"
            onClick={handleLogout}
          >
            <span>Keluar</span>
            <LogOut size={21} />
          </button>

        </div>

      </aside>

      {/* MAIN */}

      <div className="sl-main">

        {/* TOPBAR */}

        <header className="sl-topbar">

          {/* HEADER MOBILE */}

          <div className="sl-mobile-head">

            <button
              type="button"
              className="sl-menu-button"
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={24} />
            </button>

            <span className="sl-mobile-brand">
              SMANTI Connect
            </span>

          </div>

          {/* SEARCH */}

          <label className="sl-search">

            <Search size={22} />

            <input
              type="search"
              placeholder="Cari informasi"
              aria-label="Cari informasi"
            />

          </label>

          {/* TOPBAR KANAN */}

          <div className="sl-topbar-right">

            {/* NOTIFIKASI */}

            <div className="sl-notification">
              <NotifMenu />
            </div>

            {/* PROFIL SISWA */}

            <div className="sl-profile">
              <ProfileMenu student={student} />
            </div>

          </div>

        </header>

        {/* HALAMAN SISWA */}

        <main className="sl-content">
          <Outlet />
        </main>

      </div>

    </div>
  );
}
