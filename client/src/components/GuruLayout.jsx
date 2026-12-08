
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
  MessageCircle,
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
  GraduationCap,
} from "lucide-react";

// ==========================================
// THEME - SAMA DENGAN ORANG TUA
// ==========================================

const C = {
  navy: "#10058F",
  navyDark: "#172554",
  blue: "#1E3A8A",
  light: "#EAF1FF",
  background: "#F4F5FC",
  white: "#FFFFFF",
  muted: "#52627A",
  border: "#DFE5F1",
  danger: "#CE3333",
  success: "#16845B",
};

const FONT = "Roboto, Arial, sans-serif";

// ==========================================
// NAVIGASI GURU
// ==========================================

const nav = [
  {
    to: "/b6/beranda",
    label: "Beranda",
    icon: LayoutDashboard,
  },
  {
    to: "/b6/bank-soal",
    label: "Bank Soal",
    icon: BookOpen,
  },
  {
    to: "/b6/buat-kuis",
    label: "Buat Kuis",
    icon: ClipboardList,
  },
  {
    to: "/b6/rekap-nilai",
    label: "Rekap Nilai",
    icon: GraduationCap,
  },
  {
    to: "/guru/presensi",
    label: "Presensi Siswa",
    icon: CalendarDays,
  },
  {
    to: "/b7/forum",
    label: "Forum Diskusi",
    icon: MessageSquare,
  },
  {
    to: "/b7/chat",
    label: "Chat",
    icon: MessageCircle,
  },
];

const profileMenus = [
  { id: "profil", label: "Profil Saya", icon: UserRound },
  { id: "password", label: "Ubah Kata Sandi", icon: LockKeyhole },
  { id: "notifikasi", label: "Notifikasi", icon: Bell },
  { id: "bantuan", label: "Bantuan", icon: CircleHelp },
];

// ==========================================
// INLINE STYLE
// ==========================================

const appStyle = {
  display: "grid",
  gridTemplateColumns: "255px minmax(0, 1fr)",
  minHeight: "100vh",
  width: "100%",
  background: C.background,
  color: C.navyDark,
  fontFamily: FONT,
  fontSize: 18,
  lineHeight: 1.5,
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
  boxSizing: "border-box",
};

const sidebarHeadStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  minHeight: 105,
  padding: "22px 20px",
};

const logoStyle = {
  display: "block",
  width: 155,
  maxWidth: "100%",
  height: "auto",
  objectFit: "contain",
};

const navStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 9,
  flex: 1,
  padding: "10px 15px",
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
  fontSize: 18,
  fontWeight: 500,
  textDecoration: "none",
  boxSizing: "border-box",
  transition: "all .2s ease",
};

const topbarStyle = {
  display: "flex",
  alignItems: "center",
  gap: 22,
  width: "100%",
  minHeight: 95,
  padding: "18px 30px",
  background: C.white,
  borderBottom: `1px solid ${C.border}`,
  boxSizing: "border-box",
  position: "relative",
  zIndex: 40,
};

const searchStyle = {
  display: "flex",
  alignItems: "center",
  gap: 12,
  flex: 1,
  minWidth: 0,
  height: 53,
  padding: "0 17px",
  border: `1px solid #CDD9ED`,
  borderRadius: 999,
  background: C.white,
  color: C.navy,
  boxSizing: "border-box",
};

const searchInputStyle = {
  width: "100%",
  minWidth: 0,
  height: "100%",
  border: "none",
  outline: "none",
  background: "transparent",
  color: C.navyDark,
  fontSize: 18,
  fontFamily: FONT,
};

const contentStyle = {
  width: "100%",
  maxWidth: 1600,
  minWidth: 0,
  margin: "0 auto",
  padding: "26px 30px 45px",
  boxSizing: "border-box",
};

const profileTriggerStyle = {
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
};

const avatarStyle = {
  width: 47,
  height: 47,
  flexShrink: 0,
  borderRadius: "50%",
  background: C.light,
  color: C.navy,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 21,
  fontWeight: 800,
  overflow: "hidden",
};

const dropdownStyle = {
  position: "absolute",
  top: "calc(100% + 12px)",
  right: 0,
  zIndex: 160,
  width: 350,
  maxWidth: "calc(100vw - 24px)",
  maxHeight: "calc(100vh - 110px)",
  overflowY: "auto",
  border: `1px solid ${C.border}`,
  borderRadius: 17,
  background: C.white,
  boxShadow: "0 14px 40px rgba(23,43,77,.14)",
};

const dropdownItemStyle = {
  display: "flex",
  alignItems: "center",
  gap: 13,
  width: "100%",
  minHeight: 57,
  padding: "9px 11px",
  border: "none",
  borderRadius: 11,
  background: "transparent",
  color: C.navyDark,
  fontSize: 18,
  fontWeight: 500,
  textAlign: "left",
  cursor: "pointer",
  fontFamily: FONT,
};

const iconBoxStyle = {
  width: 43,
  height: 43,
  flexShrink: 0,
  borderRadius: 11,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: C.light,
  color: C.navy,
};

const logoutStyle = {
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
  fontSize: 18,
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: FONT,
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

  const initial =
    String(name).trim().charAt(0).toUpperCase() || "G";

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
        ...avatarStyle,
        width: large ? 60 : 47,
        height: large ? 60 : 47,
        fontSize: large ? 26 : 21,
      }}
    >
      {photo && !broken ? (
        <img
          src={photo}
          alt={`Foto profil ${name}`}
          onError={() => setBroken(true)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            borderRadius: "50%",
          }}
        />
      ) : (
        initial
      )}
    </span>
  );
}

// ==========================================
// DETAIL PROFIL
// ==========================================

function DetailRow({ label, value }) {
  return (
    <div
      style={{
        padding: "11px 0",
        borderBottom: `1px solid ${C.border}`,
      }}
    >
      <small
        style={{
          display: "block",
          color: C.muted,
          fontSize: 18,
          marginBottom: 4,
        }}
      >
        {label}
      </small>

      <b
        style={{
          display: "block",
          color: C.navyDark,
          fontSize: 18,
          fontWeight: 600,
          overflowWrap: "anywhere",
        }}
      >
        {value || "-"}
      </b>
    </div>
  );
}

// ==========================================
// LAYOUT GURU
// ==========================================

export default function GuruLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const profileRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profilePanel, setProfilePanel] = useState("");
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" &&
      window.innerWidth <= 960
  );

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
    phone: user.phone || user.phone_number || "-",
    address: user.address || "-",
  };

  // ========================================
  // RESPONSIVE
  // ========================================

  useEffect(() => {
    function handleResize() {
      const mobile = window.innerWidth <= 960;

      setIsMobile(mobile);

      if (!mobile) {
        setMenuOpen(false);
      }
    }

    handleResize();

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // ========================================
  // TUTUP MENU SAAT PINDAH HALAMAN
  // ========================================

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
    setProfilePanel("");
  }, [location.pathname]);

  // ========================================
  // KLIK LUAR DAN ESCAPE
  // ========================================

  useEffect(() => {
    function handleOutside(event) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
        setProfilePanel("");
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setProfilePanel("");
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = async () => {
    try {
      setProfileOpen(false);
      setMenuOpen(false);

      await logout();

      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  };

  // ========================================
  // NAVIGASI
  // ========================================

  function getNavStyle(isActive) {
    return {
      ...navLinkStyle,
      background: isActive ? C.navy : "transparent",
      color: isActive ? C.white : C.navyDark,
      fontWeight: isActive ? 700 : 500,
    };
  }

  // ========================================
  // MENU PROFIL
  // ========================================

  function ProfileMenuItem({ item }) {
    const Icon = item.icon;

    return (
      <button
        type="button"
        onClick={() => setProfilePanel(item.id)}
        style={dropdownItemStyle}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = C.light;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = "transparent";
        }}
      >
        <span style={iconBoxStyle}>
          <Icon size={22} />
        </span>

        {item.label}
      </button>
    );
  }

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
            width: "100%",
            height: "100%",
            border: "none",
            background: "rgba(15,23,42,.45)",
          }}
        />
      )}

      {/* SIDEBAR */}

      <aside
        aria-label="Navigasi Guru"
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

        <div style={sidebarHeadStyle}>
          <img
            src="/logo.svg"
            alt="SMANTI Connect"
            style={logoStyle}
          />

          {isMobile && (
            <button
              type="button"
              aria-label="Tutup sidebar"
              onClick={() => setMenuOpen(false)}
              style={{
                border: "none",
                background: "transparent",
                color: C.navy,
                cursor: "pointer",
              }}
            >
              <X size={24} />
            </button>
          )}
        </div>

        {/* NAVBAR */}

        <nav style={navStyle}>
          {nav.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                style={({ isActive }) =>
                  getNavStyle(isActive)
                }
                onMouseEnter={(e) => {
                  if (
                    !e.currentTarget.getAttribute("aria-current")
                  ) {
                    e.currentTarget.style.background = C.light;
                    e.currentTarget.style.color = C.navy;
                  }
                }}
                onMouseLeave={(e) => {
                  if (
                    !e.currentTarget.getAttribute("aria-current")
                  ) {
                    e.currentTarget.style.background = "transparent";
                    e.currentTarget.style.color = C.navyDark;
                  }
                }}
              >
                <Icon size={22} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* LOGOUT */}

        <div
          style={{
            marginTop: "auto",
            padding: "15px 15px 25px",
          }}
        >
          <button
            type="button"
            onClick={handleLogout}
            style={logoutStyle}
          >
            <span>Keluar</span>
            <LogOut size={21} />
          </button>
        </div>
      </aside>

      {/* MAIN */}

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
            ...topbarStyle,
            display: "flex",
            flexWrap: "wrap",
            gap: isMobile ? 12 : 22,
            padding: isMobile ? "14px 16px" : "18px 30px",
          }}
        >
          {/* MOBILE MENU */}

          {isMobile && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 11,
                width: "100%",
              }}
            >
              <button
                type="button"
                aria-label="Buka menu navigasi"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(true)}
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
                  flexShrink: 0,
                }}
              >
                <Menu size={24} />
              </button>

              <b
                style={{
                  fontSize: 19,
                  color: C.navyDark,
                }}
              >
                SMANTI Connect
              </b>
            </div>
          )}

          {/* SEARCH */}

          <label
            style={{
              ...searchStyle,
              flex: isMobile ? "1 1 100%" : 1,
              height: 51,
            }}
          >
            <Search size={22} />

            <input
              type="search"
              placeholder="Cari siswa"
              aria-label="Cari siswa"
              style={searchInputStyle}
            />
          </label>

          {/* RIGHT TOPBAR */}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isMobile ? "space-between" : "flex-end",
              gap: 14,
              flex: isMobile ? "1 1 100%" : "none",
            }}
          >
            {/* NOTIFIKASI */}

            <button
              type="button"
              title="Notifikasi"
              aria-label="Notifikasi"
              style={{
                width: 47,
                height: 47,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
                border: `1px solid ${C.border}`,
                borderRadius: "50%",
                background: C.light,
                color: C.navy,
                cursor: "pointer",
              }}
            >
              <Bell size={23} />
            </button>

            {/* PROFIL */}

            <div
              ref={profileRef}
              style={{
                position: "relative",
                minWidth: 0,
              }}
            >
              <button
                type="button"
                aria-label={`Profil ${teacher.name}`}
                aria-expanded={profileOpen}
                onClick={() => {
                  setProfileOpen((value) => !value);
                  setProfilePanel("");
                }}
                style={profileTriggerStyle}
              >
                <Avatar user={user} />

                {!isMobile && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "flex-start",
                      minWidth: 0,
                    }}
                  >
                    <b
                      style={{
                        color: C.navyDark,
                        fontSize: 18,
                        fontWeight: 700,
                        maxWidth: 190,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {teacher.name}
                    </b>

                    <small
                      style={{
                        color: C.muted,
                        fontSize: 18,
                      }}
                    >
                      Guru · {teacher.subject}
                    </small>
                  </div>
                )}

                <ChevronDown
                  size={19}
                  color={C.navy}
                  style={{
                    transition: "transform .2s ease",
                    transform: profileOpen
                      ? "rotate(180deg)"
                      : "rotate(0deg)",
                  }}
                />
              </button>

              {/* DROPDOWN PROFIL */}

              {profileOpen && (
                <div
                  style={{
                    ...dropdownStyle,
                    position: isMobile ? "fixed" : "absolute",
                    top: isMobile ? 75 : "calc(100% + 12px)",
                    right: 12,
                  }}
                >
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
                          <b
                            style={{
                              display: "block",
                              color: C.navyDark,
                              fontSize: 18,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {teacher.name}
                          </b>

                          <small
                            style={{
                              display: "block",
                              color: C.muted,
                              fontSize: 18,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {teacher.email}
                          </small>
                        </div>
                      </div>

                      <div style={{ padding: 8 }}>
                        {profileMenus.map((item) => (
                          <ProfileMenuItem
                            key={item.id}
                            item={item}
                          />
                        ))}

                        <button
                          type="button"
                          onClick={handleLogout}
                          style={{
                            ...dropdownItemStyle,
                            color: C.danger,
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = "#FFF0F0";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = "transparent";
                          }}
                        >
                          <span
                            style={{
                              ...iconBoxStyle,
                              background: "#FFF0F0",
                              color: C.danger,
                            }}
                          >
                            <LogOut size={22} />
                          </span>

                          Keluar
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
                            width: 35,
                            height: 35,
                            display: "grid",
                            placeItems: "center",
                            border: "none",
                            borderRadius: 9,
                            background: C.white,
                            color: C.navy,
                            cursor: "pointer",
                          }}
                        >
                          <ChevronLeft size={21} />
                        </button>

                        <b
                          style={{
                            color: C.navyDark,
                            fontSize: 18,
                          }}
                        >
                          {
                            profileMenus.find(
                              (item) => item.id === profilePanel
                            )?.label
                          }
                        </b>
                      </div>

                      <div style={{ padding: 16 }}>
                        {profilePanel === "profil" && (
                          <>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 12,
                                marginBottom: 15,
                              }}
                            >
                              <Avatar user={user} large />

                              <div>
                                <b
                                  style={{
                                    display: "block",
                                    color: C.navyDark,
                                    fontSize: 18,
                                  }}
                                >
                                  {teacher.name}
                                </b>

                                <small
                                  style={{
                                    color: C.muted,
                                    fontSize: 18,
                                  }}
                                >
                                  Guru
                                </small>
                              </div>
                            </div>

                            <DetailRow label="Nama" value={teacher.name} />
                            <DetailRow label="Email" value={teacher.email} />
                            <DetailRow label="NIP" value={teacher.nip} />
                            <DetailRow label="Mata Pelajaran" value={teacher.subject} />
                            <DetailRow label="Nomor HP" value={teacher.phone} />
                            <DetailRow label="Alamat" value={teacher.address} />
                          </>
                        )}

                        {profilePanel === "password" && (
                          <p style={detailText}>
                            Fitur ubah kata sandi belum tersedia.
                          </p>
                        )}

                        {profilePanel === "notifikasi" && (
                          <p style={detailText}>
                            Fitur notifikasi belum tersedia.
                          </p>
                        )}

                        {profilePanel === "bantuan" && (
                          <p style={detailText}>
                            Silakan hubungi administrator sekolah
                            jika membutuhkan bantuan.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ISI HALAMAN */}

        <main style={contentStyle}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const detailText = {
  margin: 0,
  color: C.muted,
  fontSize: 18,
  lineHeight: 1.6,
};
