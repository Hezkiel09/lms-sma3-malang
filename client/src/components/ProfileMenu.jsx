
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { logout, getUser } from '../services/auth';
import { profileReturnState } from '../lib/profileNavigation';

import {
  ChevronDown,
  User,
  Lock,
  Bell,
  CircleHelp,
  LogOut
} from 'lucide-react';

const ITEMS = [
  { key: 'profil', label: 'Profil saya', icon: User },
  { key: 'sandi', label: 'Ubah kata sandi', icon: Lock },
  { key: 'notif', label: 'Notifikasi', icon: Bell },
  { key: 'bantuan', label: 'Bantuan', icon: CircleHelp },
];

// DETEKSI ROLE
function getRoleInfo(user) {
  const role = String(user?.role || '').toLowerCase().trim();

  if ([
    'parent',
    'ortu',
    'orang_tua',
    'orangtua',
    'wali',
    'wali_murid'
  ].includes(role)) {
    return {
      label: 'Orang Tua/Wali',
      type: 'parent',
      showClass: false
    };
  }

  if (['teacher', 'guru'].includes(role)) {
    return {
      label: 'Guru',
      type: 'teacher',
      showClass: false
    };
  }

  if (['student', 'siswa'].includes(role)) {
    return {
      label: 'Siswa',
      type: 'student',
      showClass: true
    };
  }

  return {
    label: 'Pengguna',
    type: 'unknown',
    showClass: false
  };
}

// AMBIL FOTO PROFIL SESUAI AKUN
function getProfilePhoto(profile, user) {
  const metadata = user?.user_metadata || {};

  return (
    profile?.avatar_url ||
    profile?.photo_url ||
    profile?.profile_picture ||
    profile?.image_url ||
    profile?.picture ||
    profile?.avatar ||
    metadata.avatar_url ||
    metadata.picture ||
    metadata.avatar ||
    metadata.photo_url ||
    null
  );
}

// AVATAR DENGAN INLINE STYLE
function Avatar({ src, initial, large }) {
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [src]);

  const avatarStyle = {
    width: large ? '58px' : '48px',
    height: large ? '58px' : '48px',
    minWidth: large ? '58px' : '48px',
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EAF0FA',
    color: '#172F52',
    fontFamily: 'Roboto, sans-serif',
    fontSize: large ? '23px' : '20px',
    fontWeight: 700,
    flexShrink: 0,
  };

  return (
    <span
      className={`pf-av ${large ? 'lg' : ''}`}
      style={avatarStyle}
    >
      {src && !broken ? (
        <img
          src={src}
          alt="Foto profil"
          onError={() => setBroken(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <span>{initial}</span>
      )}
    </span>
  );
}

export default function ProfileMenu({ student }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const ref = useRef(null);

  // DATA AKUN LOGIN
  const user = getUser() || {};

  // DETEKSI ROLE
  const roleInfo = getRoleInfo(user);

  // Ortu: hanya Profil saya & Bantuan (sandi ada di halaman profil, notif ada di ikon lonceng)
  const items = roleInfo.type === 'parent'
    ? ITEMS.filter((i) => i.key === 'profil' || i.key === 'bantuan')
    : ITEMS;

  // GABUNGKAN DATA SESUAI ROLE
  const profile = roleInfo.type === 'student'
    ? { ...user, ...(student || {}) }
    : user;

  // INFORMASI PENGGUNA
  const fullName =
    profile.name ||
    profile.full_name ||
    profile.nama ||
    'Pengguna';

  const firstName = fullName.trim().split(/\s+/)[0];
  const initial = fullName.charAt(0).toUpperCase();

  const kelas =
    profile.class_name ||
    profile.className ||
    '';

  const nis = profile.nis || '';

  // FOTO PROFIL MASING-MASING AKUN
  const avatarSrc = getProfilePhoto(profile, user);

  // KETERANGAN ROLE
  const description =
    roleInfo.showClass && kelas
      ? `${roleInfo.label} · Kelas ${kelas}`
      : roleInfo.label;

  // TUTUP DROPDOWN SAAT KLIK DI LUAR
  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };

    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // LOGOUT
  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);
      setOpen(false);

      await logout();

      navigate('/login', { replace: true });
    } catch (error) {
      console.error('Gagal logout:', error);
      setLoggingOut(false);
    }
  };

  return (
    <div className="pf-wrap" ref={ref}>

      {/* TOMBOL PROFIL */}
      <button
        type="button"
        className={`pf-btn ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Menu profil pengguna"
      >
        <Avatar
          src={avatarSrc}
          initial={initial}
        />

        <span className="pf-info">
          <b>{firstName}</b>
          <small>{description}</small>
        </span>

        <ChevronDown
          size={18}
          className={`pf-chev ${open ? 'up' : ''}`}
        />
      </button>

      {/* DROPDOWN PROFIL */}
      {open && (
        <div className="pf-menu" role="menu">

          {/* INFORMASI PENGGUNA */}
          <div className="pf-head">
            <Avatar
              src={avatarSrc}
              initial={initial}
              large
            />

            <div>
              <b>{fullName}</b>
              <small>{description}</small>

              {roleInfo.showClass && nis && (
                <small>NIS {nis}</small>
              )}
            </div>
          </div>

          {/* MENU PROFIL */}
          <div className="pf-list">
            {items.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="menuitem"
                className="pf-item"
                onClick={() => {
                  setOpen(false);
                  if (key === 'profil') {
                    const path = { parent: '/ortu/akun', student: '/profil-siswa', teacher: '/profil' }[roleInfo.type];
                    if (path) navigate(path, { state: profileReturnState(location) });
                  }
                }}
              >
                <span className="pf-ico">
                  <Icon size={18} />
                </span>

                {label}
              </button>
            ))}
          </div>

          <div className="pf-sep" />

          {/* KELUAR */}
          <div className="pf-list">
            <button
              type="button"
              role="menuitem"
              className="pf-item danger"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <span className="pf-ico">
                <LogOut size={18} />
              </span>

              {loggingOut ? 'Memproses...' : 'Keluar'}
            </button>
          </div>

        </div>
      )}
    </div>
  );
}
