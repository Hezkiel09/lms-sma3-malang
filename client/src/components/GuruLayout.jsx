
import { useEffect, useRef, useState } from 'react';
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate
} from 'react-router-dom';

import { getUser, logout } from '../services/auth';

import {
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  CalendarDays,
  MessageSquare,
  LogOut,
  Search,
  Bell,
  Menu,
  X,
  ChevronDown,
  ChevronLeft,
  UserRound,
  LockKeyhole,
  CircleHelp
} from 'lucide-react';

// ==========================================
// NAVIGASI GURU
// ==========================================

const nav = [
  { to: '/guru/beranda', label: 'Beranda', icon: LayoutDashboard, soon: true },
  { to: '/guru/bank-soal', label: 'Bank Soal', icon: BookOpen, soon: true },
  { to: '/guru/rekap-nilai', label: 'Rekap Nilai', icon: ClipboardList, soon: true },
  { to: '/guru/presensi', label: 'Presensi Siswa', icon: CalendarDays },
  { to: '/guru/pesan', label: 'Pesan', icon: MessageSquare, soon: true }
];

const profileMenus = [
  { id: 'profil', label: 'Profil Saya', icon: UserRound },
  { id: 'password', label: 'Ubah Kata Sandi', icon: LockKeyhole },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'bantuan', label: 'Bantuan', icon: CircleHelp }
];

// ==========================================
// CSS
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

.gl-app {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --light: #EAF1FF;
  --muted: #52627A;
  --border: #DFE5F1;
  --danger: #B42318;

  display: grid;
  grid-template-columns: 255px minmax(0, 1fr);
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  background: #F8FAFF;
  color: var(--dark);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.gl-app,
.gl-app * {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.gl-app button,
.gl-app input {
  font-size: 18px;
}

.gl-app button {
  cursor: pointer;
}

.gl-app a {
  text-decoration: none;
}

/* SIDEBAR */

.gl-sidebar {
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

.gl-sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 112px;
  padding: 25px 24px;
}

.gl-logo {
  display: block;
  width: 150px;
  max-width: 100%;
  height: auto;
}

.gl-sidebar-close {
  display: none;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--navy);
}

/* NAVIGASI */

.gl-nav {
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex: 1;
  padding: 8px 15px;
}

.gl-nav-link {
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
  transition: background .2s, color .2s;
}

.gl-nav-link svg {
  width: 22px;
  height: 22px;
  flex-shrink: 0;
}

.gl-nav-link:hover {
  background: var(--light);
  color: var(--navy);
}

.gl-nav-link.active {
  background: var(--navy);
  color: #FFFFFF;
  font-weight: 700;
}

.gl-nav-link.disabled {
  cursor: default;
  opacity: .65;
}

.gl-nav-link.disabled:hover {
  background: transparent;
  color: var(--dark);
}

/* LOGOUT SIDEBAR */

.gl-sidebar-bottom {
  margin-top: auto;
  padding: 15px 15px 25px;
}

.gl-logout {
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
}

.gl-logout:hover {
  background: #FEE2E2;
}

/* MAIN */

.gl-main {
  width: 100%;
  min-width: 0;
  background: #F8FAFF;
}

.gl-content {
  width: 100%;
  min-width: 0;
  max-width: 1600px;
  margin: 0 auto;
  padding: 24px 34px 45px;
}

.gl-content > * {
  min-width: 0;
}

/* TOPBAR */

.gl-topbar {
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

.gl-mobile-head {
  display: none;
}

/* SEARCH */

.gl-search {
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

.gl-search:focus-within {
  border-color: var(--navy);
  box-shadow: 0 0 0 3px rgba(16,5,143,.08);
}

.gl-search svg {
  flex-shrink: 0;
}

.gl-search input {
  width: 100%;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--dark);
}

.gl-search input::placeholder {
  color: #718096;
  opacity: 1;
}

/* TOPBAR RIGHT */

.gl-topbar-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 16px;
}

/* NOTIFIKASI */

.gl-bell {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--light);
  color: var(--navy);
}

/* PROFILE */

.gl-profile {
  position: relative;
  min-width: 0;
}

.gl-profile-trigger {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 5px 8px;
  border: none;
  border-radius: 13px;
  background: transparent;
  text-align: left;
}

.gl-profile-trigger:hover,
.gl-profile-trigger[aria-expanded="true"] {
  background: var(--light);
}

/* AVATAR */

.gl-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--light);
  color: var(--navy);
  font-size: 21px;
  font-weight: 700;
}

/* PROFILE INFO */

.gl-profile-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  max-width: 190px;
}

.gl-profile-info b {
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gl-profile-info small {
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gl-profile-chevron {
  flex-shrink: 0;
  color: var(--navy);
  transition: transform .2s;
}

.gl-profile-chevron.open {
  transform: rotate(180deg);
}

/* DROPDOWN */

.gl-dropdown {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  z-index: 160;
  width: 360px;
  max-width: calc(100vw - 24px);
  max-height: calc(100dvh - 110px);
  overflow-y: auto;
  border: 1px solid var(--border);
  border-radius: 19px;
  background: #FFFFFF;
  box-shadow: 0 14px 40px rgba(23,37,84,.14);
}

/* DROPDOWN HEADER */

.gl-dropdown-head {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 21px;
  background: var(--light);
  border-bottom: 1px solid var(--border);
}

.gl-dropdown-head .gl-avatar {
  width: 57px;
  height: 57px;
  font-size: 24px;
}

.gl-dropdown-identity {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.gl-dropdown-identity b {
  color: var(--dark);
  font-size: 19px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.gl-dropdown-identity small {
  color: var(--muted);
  font-size: 18px;
}

/* DROPDOWN MENU */

.gl-dropdown-menu {
  padding: 12px;
}

.gl-dropdown-item {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  min-height: 59px;
  padding: 9px 11px;
  border: none;
  border-radius: 12px;
  background: transparent;
  color: var(--dark);
  font-size: 18px;
  font-weight: 500;
  text-align: left;
}

.gl-dropdown-item:hover {
  background: var(--light);
}

.gl-dropdown-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 43px;
  height: 43px;
  border-radius: 11px;
  background: var(--light);
  color: var(--navy);
}

.gl-dropdown-divider {
  height: 1px;
  margin: 12px 7px;
  background: var(--border);
}

/* LOGOUT DROPDOWN */

.gl-dropdown-item.danger {
  color: #B42318;
}

.gl-dropdown-item.danger .gl-dropdown-icon {
  background: #FFF0F0;
  color: #B42318;
}

.gl-dropdown-item.danger:hover {
  background: #FFF0F0;
}

/* DROPDOWN DETAIL */

.gl-dropdown-back {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 51px;
  padding: 12px 19px;
  border: none;
  background: transparent;
  color: var(--navy);
  font-size: 18px;
  font-weight: 700;
}

.gl-dropdown-detail {
  padding: 15px 22px 24px;
}

.gl-dropdown-detail h3 {
  margin: 0 0 15px;
  color: var(--dark);
  font-size: 21px;
}

.gl-dropdown-detail p {
  margin: 12px 0;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.gl-dropdown-detail p b {
  color: var(--dark);
}

/* MOBILE MENU */

.gl-menu-button {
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
}

.gl-mobile-brand {
  color: var(--navy);
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
}

/* OVERLAY */

.gl-overlay {
  display: none;
}

/* RESPONSIVE TABLET */

@media (max-width: 960px) {
  .gl-app {
    display: block;
  }

  .gl-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    width: min(285px, 85vw);
    height: 100dvh;
    transform: translateX(-105%);
    transition: transform .25s ease;
    box-shadow: 4px 0 26px rgba(23,37,84,.12);
    z-index: 110;
  }

  .gl-sidebar.open {
    transform: translateX(0);
  }

  .gl-overlay {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 100;
    width: 100%;
    height: 100%;
    padding: 0;
    border: none;
    background: rgba(15,23,42,.4);
  }

  .gl-sidebar-close {
    display: flex;
  }

  .gl-menu-button {
    display: flex;
  }

  .gl-topbar {
    display: grid;
    grid-template-columns: minmax(0,1fr) auto;
    gap: 14px;
    min-height: auto;
    padding: 17px 22px;
  }

  .gl-mobile-head {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .gl-topbar-right {
    justify-self: end;
  }

  .gl-search {
    grid-column: 1 / -1;
    width: 100%;
  }

  .gl-content {
    padding: 23px 22px 40px;
  }
}

/* RESPONSIVE HP */

@media (max-width: 560px) {
  .gl-topbar {
    padding: 13px 15px;
    gap: 12px;
  }

  .gl-mobile-head {
    gap: 9px;
  }

  .gl-menu-button {
    width: 42px;
    height: 42px;
  }

  .gl-mobile-brand {
    font-size: 18px;
  }

  .gl-topbar-right {
    gap: 9px;
  }

  .gl-bell {
    width: 42px;
    height: 42px;
  }

  .gl-bell svg {
    width: 21px;
    height: 21px;
  }

  .gl-avatar {
    width: 42px;
    height: 42px;
    font-size: 19px;
  }

  .gl-profile-info,
  .gl-profile-chevron {
    display: none;
  }

  .gl-profile-trigger {
    padding: 2px;
  }

  .gl-dropdown {
    position: fixed;
    top: 75px;
    right: 12px;
    width: min(360px, calc(100vw - 24px));
    max-height: calc(100dvh - 90px);
  }

  .gl-dropdown-head {
    padding: 17px;
  }

  .gl-dropdown-menu {
    padding: 10px;
  }

  .gl-search {
    height: 48px;
    padding: 0 14px;
  }

  .gl-content {
    padding: 19px 15px 32px;
  }

  .gl-content .panel {
    min-width: 0;
    padding: 15px;
  }

  .gl-content .title {
    font-size: 25px;
    overflow-wrap: anywhere;
  }

  .gl-content .tbl,
  .gl-content .table-wrap,
  .gl-content .table-container {
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
}

@media (max-width: 360px) {
  .gl-topbar {
    padding: 12px;
  }

  .gl-topbar-right {
    gap: 6px;
  }

  .gl-mobile-brand {
    font-size: 18px;
  }

  .gl-content {
    padding: 16px 12px 28px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gl-app *,
  .gl-app *::before,
  .gl-app *::after {
    transition: none !important;
  }
}
`;

// ==========================================
// KOMPONEN UTAMA
// ==========================================

export default function GuruLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profilePanel, setProfilePanel] = useState('');

  const user = getUser();

  const teacher = {
    name: user?.name || user?.email || 'Guru',
    subject: user?.subject_label || 'Guru',
    email: user?.email || '-'
  };

  const teacherInitial =
    String(teacher.name).trim().charAt(0).toUpperCase() || 'G';

  // Tutup menu ketika berpindah halaman

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
    setProfilePanel('');
  }, [location.pathname]);

  // Klik di luar dropdown dan Escape

  useEffect(() => {
    function handleOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
        setProfilePanel('');
      }
    }

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setProfileOpen(false);
        setProfilePanel('');
        setMenuOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Logout

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Gagal logout:', error);
    }
  };

  // Avatar

  const avatar = (
    <span className="gl-avatar">
      {teacherInitial}
    </span>
  );

  return (
    <div className="gl-app">

      <style>{css}</style>

      {/* OVERLAY MOBILE */}

      {menuOpen && (
        <button
          type="button"
          className="gl-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* SIDEBAR */}

      <aside
        className={`gl-sidebar ${menuOpen ? 'open' : ''}`}
        aria-label="Navigasi Guru"
      >

        <div className="gl-sidebar-head">

          <img
            className="gl-logo"
            src="/logo.svg"
            alt="SMANTI Connect"
          />

          <button
            type="button"
            className="gl-sidebar-close"
            aria-label="Tutup sidebar"
            onClick={() => setMenuOpen(false)}
          >
            <X size={23} />
          </button>

        </div>

        {/* MENU */}

        <nav className="gl-nav">

          {nav.map((item) => {
            const Icon = item.icon;

            if (item.soon) {
              return (
                <span
                  key={item.to}
                  className="gl-nav-link disabled"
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
                  `gl-nav-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={22} />
                {item.label}
              </NavLink>
            );
          })}

        </nav>

        {/* LOGOUT SIDEBAR */}

        <div className="gl-sidebar-bottom">

          <button
            type="button"
            className="gl-logout"
            onClick={handleLogout}
          >
            <span>Keluar</span>
            <LogOut size={21} />
          </button>

        </div>

      </aside>

      {/* MAIN */}

      <div className="gl-main">

        {/* TOPBAR */}

        <header className="gl-topbar">

          {/* MOBILE HEADER */}

          <div className="gl-mobile-head">

            <button
              type="button"
              className="gl-menu-button"
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu size={24} />
            </button>

            <span className="gl-mobile-brand">
              SMANTI Connect
            </span>

          </div>

          {/* SEARCH */}

          <label className="gl-search">

            <Search size={22} />

            <input
              type="search"
              placeholder="Cari siswa"
              aria-label="Cari siswa"
            />

          </label>

          {/* TOPBAR RIGHT */}

          <div className="gl-topbar-right">

            {/* NOTIFIKASI */}

            <div
              className="gl-bell"
              title="Notifikasi"
              aria-label="Notifikasi"
            >
              <Bell size={23} />
            </div>

            {/* PROFIL */}

            <div
              className="gl-profile"
              ref={profileRef}
            >

              <button
                type="button"
                className="gl-profile-trigger"
                aria-label={`Profil ${teacher.name}`}
                aria-expanded={profileOpen}
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setProfilePanel('');
                }}
              >

                {avatar}

                <div className="gl-profile-info">

                  <b title={teacher.name}>
                    {teacher.name}
                  </b>

                  <small title={teacher.subject}>
                    {teacher.subject}
                  </small>

                </div>

                <ChevronDown
                  size={20}
                  className={`gl-profile-chevron ${
                    profileOpen ? 'open' : ''
                  }`}
                />

              </button>

              {/* DROPDOWN PROFIL */}

              {profileOpen && (

                <div className="gl-dropdown">

                  {!profilePanel ? (

                    <>

                      <div className="gl-dropdown-head">

                        {avatar}

                        <div className="gl-dropdown-identity">

                          <b>{teacher.name}</b>

                          <small>{teacher.subject}</small>

                        </div>

                      </div>

                      <div className="gl-dropdown-menu">

                        {profileMenus.map((item) => {
                          const Icon = item.icon;

                          return (
                            <button
                              key={item.id}
                              type="button"
                              className="gl-dropdown-item"
                              onClick={() =>
                                setProfilePanel(item.id)
                              }
                            >

                              <span className="gl-dropdown-icon">
                                <Icon size={22} />
                              </span>

                              {item.label}

                            </button>
                          );
                        })}

                        <div className="gl-dropdown-divider" />

                        <button
                          type="button"
                          className="gl-dropdown-item danger"
                          onClick={handleLogout}
                        >

                          <span className="gl-dropdown-icon">
                            <LogOut size={22} />
                          </span>

                          Keluar

                        </button>

                      </div>

                    </>

                  ) : (

                    <>

                      <button
                        type="button"
                        className="gl-dropdown-back"
                        onClick={() => setProfilePanel('')}
                      >
                        <ChevronLeft size={21} />
                        Kembali
                      </button>

                      <div className="gl-dropdown-detail">

                        {profilePanel === 'profil' && (
                          <>
                            <h3>Profil Saya</h3>

                            <p>
                              <b>Nama:</b> {teacher.name}
                            </p>

                            <p>
                              <b>Email:</b> {teacher.email}
                            </p>

                            <p>
                              <b>Role:</b> Guru
                            </p>

                            <p>
                              <b>Mata Pelajaran:</b> {teacher.subject}
                            </p>
                          </>
                        )}

                        {profilePanel === 'password' && (
                          <>
                            <h3>Ubah Kata Sandi</h3>

                            <p>
                              Fitur penggantian kata sandi
                              belum terhubung pada halaman ini.
                            </p>
                          </>
                        )}

                        {profilePanel === 'notifikasi' && (
                          <>
                            <h3>Notifikasi</h3>

                            <p>
                              Notifikasi guru belum terhubung
                              ke dropdown profil ini.
                            </p>
                          </>
                        )}

                        {profilePanel === 'bantuan' && (
                          <>
                            <h3>Bantuan</h3>

                            <p>
                              Jika mengalami kendala pada sistem,
                              silakan hubungi administrator sekolah.
                            </p>
                          </>
                        )}

                      </div>

                    </>

                  )}

                </div>

              )}

            </div>

          </div>

        </header>

        {/* HALAMAN GURU */}

        <main className="gl-content">
          <Outlet />
        </main>

      </div>

    </div>
  );
}
