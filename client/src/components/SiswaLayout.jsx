
import { useEffect, useRef, useState } from "react";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { getUser, logout } from "../services/auth";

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
  CircleHelp,
  CheckCheck,
} from "lucide-react";

// ==========================================
// TEMA
// ==========================================

const C = {
  navy: "#10058F",
  navyDark: "#172554",
  background: "#F4F5FC",
  white: "#FFFFFF",
  light: "#EAF1FF",
  muted: "#52627A",
  border: "#DFE5F1",
  danger: "#CE3333",
};

const FONT = "Roboto, Arial, sans-serif";

// ==========================================
// NAVBAR
// ==========================================

const nav = [
  {
    to: "/guru/beranda",
    label: "Beranda",
    icon: LayoutDashboard,
  },
  {
    to: "/b6/bank-soal",
    label: "Bank Soal",
    icon: BookOpen,
  },
  {
    to: "/b6/rekap-nilai",
    label: "Rekap Nilai",
    icon: ClipboardList,
  },
  {
    to: "/guru/presensi",
    label: "Presensi Siswa",
    icon: CalendarDays,
  },
  {
    to: "/guru/pesan",
    label: "Pesan",
    icon: MessageSquare,
  },
];

const profileMenus = [
  { id: "profil", label: "Profil Saya", icon: UserRound },
  { id: "password", label: "Ubah Kata Sandi", icon: LockKeyhole },
  { id: "notifikasi", label: "Notifikasi", icon: Bell },
  { id: "bantuan", label: "Bantuan", icon: CircleHelp },
];

// ==========================================
// STYLE
// ==========================================

const appStyle = {
  display: "grid",
  gridTemplateColumns: "255px minmax(0, 1fr)",
  minHeight: "100vh",
  width: "100%",
  background: C.background,
  color: C.navyDark,
  fontFamily: FONT,
  fontSize: 16,
};

const sidebarStyle = {
  position: "sticky",
  top: 0,
  display: "flex",
  flexDirection: "column",
  width: 255,
  height: "100vh",
  background: C.white,
  borderRight: `1px solid ${C.border}`,
  zIndex: 110,
  overflowY: "auto",
};

const navLinkStyle = {
  display: "flex",
  alignItems: "center",
  gap: 14,
  width: "100%",
  minHeight: 53,
  padding: "12px 15px",
  borderRadius: 12,
  color: C.navyDark,
  fontSize: 16,
  fontWeight: 500,
  textDecoration: "none",
  boxSizing: "border-box",
  transition: "all .2s ease",
};

const dropdownStyle = {
  position: "absolute",
  top: "calc(100% + 12px)",
  right: 0,
  zIndex: 160,
  width: 330,
  maxWidth: "calc(100vw - 24px)",
  background: C.white,
  border: `1px solid ${C.border}`,
  borderRadius: 16,
  boxShadow: "0 14px 40px rgba(23,43,77,.14)",
  overflow: "hidden",
};

const dropdownItemStyle = {
  display: "flex",
  alignItems: "center",
  gap: 13,
  width: "100%",
  minHeight: 48,
  padding: "10px 12px",
  border: "none",
  borderRadius: 10,
  background: "transparent",
  color: C.navyDark,
  fontSize: 15,
  textAlign: "left",
  cursor: "pointer",
  fontFamily: FONT,
};

const iconBoxStyle = {
  width: 40,
  height: 40,
  flexShrink: 0,
  borderRadius: 10,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: C.light,
  color: C.navy,
};

// ==========================================
// AVATAR
// ==========================================

function Avatar({ user, large = false }) {
  const [broken, setBroken] = useState(false);

  const name =
    user?.name ||
    user?.full_name ||
    user?.email ||
    "Guru";

  const initial = String(name).trim().charAt(0).toUpperCase();

  const photo =
    user?.avatar_url ||
    user?.photo_url ||
    user?.profile_picture ||
    user?.photo ||
    null;

  useEffect(() => {
    setBroken(false);
  }, [photo]);

  return (
    <span
      style={{
        width: large ? 60 : 47,
        height: large ? 60 : 47,
        minWidth: large ? 60 : 47,
        borderRadius: "50%",
        background: C.light,
        color: C.navy,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: large ? 25 : 21,
        fontWeight: 800,
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {photo && !broken ? (
        <img
          src={photo}
          alt={`Foto ${name}`}
          onError={() => setBroken(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      ) : (
        initial
      )}
    </span>
  );
}

// ==========================================
// GURU LAYOUT
// ==========================================

export default function GuruLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const profileRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profilePanel, setProfilePanel] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" &&
      window.innerWidth <= 960
  );

  const [loggingOut, setLoggingOut] = useState(false);

  const user = getUser() || {};

  const teacher = {
    name:
      user.name ||
      user.full_name ||
      user.email ||
      "Guru",

    email: user.email || "-",

    subject:
      user.subject_label ||
      user.subject?.name ||
      user.mapel ||
      "Guru",

    nip: user.nip || "-",

    phone:
      user.phone ||
      user.phone_number ||
      "-",

    address: user.address || "-",
  };

  // ==========================================
  // RESPONSIVE
  // ==========================================

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 960;

      setIsMobile(mobile);

      if (!mobile) setMenuOpen(false);
    };

    handleResize();

    window.addEventListener("resize", handleResize);

    return () =>
      window.removeEventListener("resize", handleResize);
  }, []);

  // ==========================================
  // TUTUP MENU SAAT PINDAH HALAMAN
  // ==========================================

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
    setProfilePanel("");
    setNotificationOpen(false);
  }, [location.pathname]);

  // ==========================================
  // KLIK DI LUAR DROPDOWN
  // ==========================================

  useEffect(() => {
    const handleOutside = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
        setProfilePanel("");
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setProfilePanel("");
        setNotificationOpen(false);
        setMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // ==========================================
  // LOGOUT
  // ==========================================

  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);

      await logout();

      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Gagal logout:", error);
      setLoggingOut(false);
    }
  };

  // ==========================================
  // NAVIGASI
  // ==========================================

  const handleSearch = (event) => {
    if (event.key !== "Enter") return;

    const keyword = search.trim().toLowerCase();

    if (!keyword) return;

    const found = nav.find((item) =>
      item.label.toLowerCase().includes(keyword)
    );

    if (found) {
      navigate(found.to);
      setSearch("");
    }
  };

  const getNavStyle = (isActive) => ({
    ...navLinkStyle,
    background: isActive ? C.navy : "transparent",
    color: isActive ? C.white : C.navyDark,
    fontWeight: isActive ? 700 : 500,
  });

  // ==========================================
  // MENU PROFIL
  // ==========================================

  const renderProfilePanel = () => {
    if (profilePanel === "profil") {
      return (
        <div style={{ display: "flex", flexDirection: "column", gap: 13 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Avatar user={user} large />
            <div>
              <b>{teacher.name}</b>
              <div style={{ color: C.muted, fontSize: 13 }}>
                {teacher.subject}
              </div>
            </div>
          </div>

          {[
            ["Nama", teacher.name],
            ["Email", teacher.email],
            ["Mata Pelajaran", teacher.subject],
            ["NIP", teacher.nip],
            ["Nomor HP", teacher.phone],
            ["Alamat", teacher.address],
          ].map(([label, value]) => (
            <div key={label}>
              <small style={{ color: C.muted }}>{label}</small>
              <b style={{ display: "block", overflowWrap: "anywhere" }}>
                {value}
              </b>
            </div>
          ))}
        </div>
      );
    }

    if (profilePanel === "password") {
      return (
        <p style={{ color: C.muted }}>
          Fitur ubah kata sandi belum tersedia.
          Silakan hubungi administrator sekolah.
        </p>
      );
    }

    if (profilePanel === "notifikasi") {
      return (
        <p style={{ color: C.muted }}>
          Notifikasi akun guru akan ditampilkan di sini.
        </p>
      );
    }

    if (profilePanel === "bantuan") {
      return (
        <p style={{ color: C.muted }}>
          Silakan hubungi administrator sekolah
          jika membutuhkan bantuan teknis.
        </p>
      );
    }

    return null;
  };

  // ==========================================
  // TAMPILAN
  // ==========================================

  return (
    <div
      style={{
        ...appStyle,
        display: isMobile ? "block" : "grid",
      }}
    >
      {/* OVERLAY MOBILE */}

      {menuOpen && isMobile && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          onClick={() => setMenuOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            border: "none",
            background: "rgba(15,23,42,.45)",
          }}
        />
      )}

      {/* SIDEBAR */}

      <aside
        style={{
          ...sidebarStyle,
          position: isMobile ? "fixed" : "sticky",
          top: 0,
          left: 0,
          bottom: 0,
          width: isMobile ? "min(285px, 85vw)" : 255,
          height: "100dvh",
          transform:
            isMobile && !menuOpen
              ? "translateX(-110%)"
              : "translateX(0)",
          transition: "transform .25s ease",
          boxShadow:
            isMobile && menuOpen
              ? "4px 0 26px rgba(23,43,77,.15)"
              : "none",
        }}
      >
        {/* LOGO */}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            minHeight: 105,
            padding: "22px 20px",
          }}
        >
          <img
            src="/logo.svg"
            alt="SMANTI Connect"
            style={{
              width: 155,
              maxWidth: "100%",
              height: "auto",
              objectFit: "contain",
            }}
          />

          {isMobile && (
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Tutup sidebar"
              style={{ border: "none", background: "transparent", cursor: "pointer" }}
            >
              <X size={24} />
            </button>
          )}
        </div>

        {/* NAVIGASI SEMUA AKTIF */}

        <nav
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 9,
            flex: 1,
            padding: "10px 15px",
          }}
        >
          {nav.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end
                onClick={() => setMenuOpen(false)}
                style={({ isActive }) => getNavStyle(isActive)}
              >
                <Icon size={22} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* LOGOUT */}

        <div style={{ marginTop: "auto", padding: "15px 15px 25px" }}>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              width: "100%",
              minHeight: 53,
              padding: "12px 17px",
              border: "none",
              borderRadius: 12,
              background: "#FFF0F0",
              color: C.danger,
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: FONT,
            }}
          >
            <span>{loggingOut ? "Memproses..." : "Keluar"}</span>
            <LogOut size={21} />
          </button>
        </div>
      </aside>

      {/* KONTEN UTAMA */}

      <div
        style={{
          width: "100%",
          minWidth: 0,
          background: C.background,
        }}
      >
        {/* TOPBAR */}

        <header
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            width: "100%",
            minHeight: 95,
            padding: isMobile ? "14px 16px" : "18px 30px",
            background: C.white,
            borderBottom: `1px solid ${C.border}`,
            boxSizing: "border-box",
            flexWrap: "wrap",
            position: "relative",
            zIndex: 40,
          }}
        >
          {/* MENU MOBILE */}

          {isMobile && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka navigasi"
              style={{
                width: 43,
                height: 43,
                display: "grid",
                placeItems: "center",
                border: `1px solid ${C.border}`,
                borderRadius: 11,
                background: C.white,
                color: C.navy,
                cursor: "pointer",
              }}
            >
              <Menu size={24} />
            </button>
          )}

          {/* SEARCH */}

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              flex: 1,
              minWidth: 150,
              height: 51,
              padding: "0 17px",
              border: `1px solid ${C.border}`,
              borderRadius: 999,
              background: C.white,
            }}
          >
            <Search size={22} color={C.navy} />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearch}
              placeholder="Cari halaman, tekan Enter..."
              style={{
                width: "100%",
                height: "100%",
                border: "none",
                outline: "none",
                background: "transparent",
                color: C.navyDark,
                fontSize: 15,
                fontFamily: FONT,
              }}
            />
          </label>

          {/* NOTIFIKASI DAN PROFIL */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginLeft: "auto",
            }}
          >
            {/* TOMBOL NOTIFIKASI */}

            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => {
                  setNotificationOpen((v) => !v);
                  setProfileOpen(false);
                }}
                title="Notifikasi"
                aria-label="Buka notifikasi"
                aria-expanded={notificationOpen}
                style={{
                  width: 47,
                  height: 47,
                  display: "grid",
                  placeItems: "center",
                  border: `1px solid ${C.border}`,
                  borderRadius: "50%",
                  background: C.light,
                  color: C.navy,
                  cursor: "pointer",
                }}
              >
                <Bell size={23} />
              </button>

              {notificationOpen && (
                <div
                  style={{
                    ...dropdownStyle,
                    width: 320,
                  }}
                >
                  <div
                    style={{
                      padding: 17,
                      borderBottom: `1px solid ${C.border}`,
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Bell size={20} color={C.navy} />
                    <b>Notifikasi</b>
                  </div>

                  <div
                    style={{
                      padding: 24,
                      textAlign: "center",
                      color: C.muted,
                    }}
                  >
                    <CheckCheck size={30} color={C.navy} />
                    <p>Belum ada notifikasi baru.</p>
                  </div>
                </div>
              )}
            </div>

            {/* PROFIL */}

            <div ref={profileRef} style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setProfilePanel("");
                  setNotificationOpen(false);
                }}
                aria-label="Menu profil"
                aria-expanded={profileOpen}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 11,
                  padding: 6,
                  border: "none",
                  borderRadius: 12,
                  background: "transparent",
                  cursor: "pointer",
                  textAlign: "left",
                  fontFamily: FONT,
                }}
              >
                <Avatar user={user} />

                {!isMobile && (
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <b style={{ color: C.navyDark, fontSize: 16 }}>
                      {teacher.name}
                    </b>

                    <small style={{ color: C.muted, fontSize: 14 }}>
                      {teacher.subject}
                    </small>
                  </div>
                )}

                <ChevronDown
                  size={19}
                  color={C.navy}
                  style={{
                    transform: profileOpen
                      ? "rotate(180deg)"
                      : "rotate(0deg)",
                    transition: ".2s",
                  }}
                />
              </button>

              {/* DROPDOWN PROFIL */}

              {profileOpen && (
                <div style={dropdownStyle}>
                  {!profilePanel ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          padding: 16,
                          background: C.light,
                          borderBottom: `1px solid ${C.border}`,
                        }}
                      >
                        <Avatar user={user} large />

                        <div style={{ minWidth: 0 }}>
                          <b style={{ display: "block" }}>
                            {teacher.name}
                          </b>

                          <small style={{ color: C.muted }}>
                            {teacher.email}
                          </small>
                        </div>
                      </div>

                      <div style={{ padding: 9 }}>
                        {profileMenus.map((item) => {
                          const Icon = item.icon;

                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setProfilePanel(item.id)}
                              style={dropdownItemStyle}
                              onMouseEnter={(e) =>
                                e.currentTarget.style.background = C.light
                              }
                              onMouseLeave={(e) =>
                                e.currentTarget.style.background = "transparent"
                              }
                            >
                              <span style={iconBoxStyle}>
                                <Icon size={20} />
                              </span>
                              {item.label}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={handleLogout}
                          disabled={loggingOut}
                          style={{
                            ...dropdownItemStyle,
                            color: C.danger,
                          }}
                        >
                          <span
                            style={{
                              ...iconBoxStyle,
                              background: "#FFF0F0",
                              color: C.danger,
                            }}
                          >
                            <LogOut size={20} />
                          </span>
                          {loggingOut ? "Memproses..." : "Keluar"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: 15,
                          background: C.light,
                          borderBottom: `1px solid ${C.border}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setProfilePanel("")}
                          aria-label="Kembali"
                          style={{
                            border: "none",
                            background: C.white,
                            borderRadius: 9,
                            width: 35,
                            height: 35,
                            cursor: "pointer",
                          }}
                        >
                          <ChevronLeft size={21} />
                        </button>

                        <b>
                          {profileMenus.find(
                            (item) => item.id === profilePanel
                          )?.label}
                        </b>
                      </div>

                      <div style={{ padding: 16 }}>
                        {renderProfilePanel()}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* HALAMAN */}

        <main
          style={{
            width: "100%",
            maxWidth: 1600,
            minWidth: 0,
            margin: "0 auto",
            padding: isMobile ? "20px 15px 35px" : "26px 30px 45px",
            boxSizing: "border-box",
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
