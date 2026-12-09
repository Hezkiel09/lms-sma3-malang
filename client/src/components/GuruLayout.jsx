
import { useEffect, useState } from "react";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { logout } from "../services/auth";
import TopbarGuru from "../pages/b5/teacher/TopbarGuru";

import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  MessageSquare,
  MessageCircle,
  LogOut,
  Menu,
  X,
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

const contentStyle = {
  width: "100%",
  maxWidth: 1600,
  minWidth: 0,
  margin: "0 auto",
  padding: "26px 30px 45px",
  boxSizing: "border-box",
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
// LAYOUT GURU
// ==========================================

export default function GuruLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" &&
      window.innerWidth <= 960
  );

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
  }, [location.pathname]);

  // ========================================
  // KLIK LUAR DAN ESCAPE
  // ========================================

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // ========================================
  // LOGOUT
  // ========================================

  const handleLogout = async () => {
    try {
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

        <TopbarGuru
          standalone
          showSearch={false}
          showNotifications={false}
          leadingContent={isMobile && (
            <button
              type="button"
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFE5F1] bg-white text-[#10058F] shadow-md hover:bg-[#EAF1FF]"
            >
              <Menu size={24} />
            </button>
          )}
        />

        {/* ISI HALAMAN */}

        <main style={contentStyle}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
