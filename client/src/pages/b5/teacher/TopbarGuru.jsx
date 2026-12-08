import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const formatTopbarName = (fullName = '', fallback = 'Guru') => {
  const words = String(fullName || '').split(',')[0].trim().split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  return words || fallback;
};

const TopbarGuru = ({ searchTerm, onSearchChange, placeholder = "Cari informasi...", onKeProfil, onPilihNotif }) => {
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [isOpenNotif, setIsOpenNotif] = useState(false);
  const [teacherName, setTeacherName] = useState(() => formatTopbarName(user?.name, 'Guru'));
  const seenStorageKey = `b5_seen_notifs_teacher_${user?.id || 'default'}`;
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`b5_seen_notifs_teacher_${user?.id || 'default'}`) || '[]');
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user?.name) {
      setTeacherName(formatTopbarName(user.name, 'Guru'));
    }
  }, [user?.name]);

  // Data notifikasi pengumpulan tugas siswa
  const [notifikasiList, setNotifikasiList] = useState([
    { id: 1, text: "Dedi Kurniawan mengumpulkan tugas Grafik Parabola", time: "10 menit lalu", assignmentId: "5b889cf4-a272-4095-b5b9-053b76e4d7e9" },
    { id: 2, text: "Siti Nurhaliza mengumpulkan tugas Trigonometri", time: "1 jam lalu", assignmentId: "01d765c1-eea2-44c9-95f2-64e703a63a39" },
  ]);

  useEffect(() => {
    // 1. Ambil notifikasi terbaru dari API
    const fetchNotif = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/notifications`);
        if (res.ok) {
          const json = await res.json();
          if (json.data && json.data.length > 0) {
            setNotifikasiList(json.data);
          }
        }
      } catch (err) {
        console.warn('Gagal memuat notifikasi dari API:', err);
      }
    };

    // 2. Ambil profil guru dari API (hanya jika belum ada user.name atau untuk sinkronisasi)
    const fetchProfile = async () => {
      const tId = user?.teacher_id || user?.id;
      if (!tId) return;
      try {
        const headers = {
          'x-teacher-id': tId,
          'x-user-id': user?.id || tId,
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/profile`, { headers });
        if (res.ok) {
          const json = await res.json();
          const resolvedName = user?.name || json.data?.name;
          if (resolvedName) {
            setTeacherName(formatTopbarName(resolvedName, 'Guru'));
          }
        }
      } catch (err) {
        console.warn('Gagal memuat profil guru dari API:', err);
      }
    };

    fetchNotif();
    fetchProfile();
  }, [user?.id, user?.teacher_id, user?.name, token]);

  const fotoProfil = null; 
  const inisial = teacherName.charAt(0).toUpperCase();
  const unreadCount = notifikasiList.filter((n) => !seenNotifIds.includes(String(n.id))).length;

  const markAllAsRead = () => {
    const nextIds = Array.from(new Set([
      ...seenNotifIds,
      ...notifikasiList.map((n) => String(n.id)),
    ]));
    setSeenNotifIds(nextIds);
    try {
      localStorage.setItem(seenStorageKey, JSON.stringify(nextIds));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleToggleNotif = () => {
    const nextOpen = !isOpenNotif;
    setIsOpenNotif(nextOpen);
    if (nextOpen && notifikasiList.length > 0) {
      markAllAsRead();
    }
  };

  return (
    <header
      className="relative -mx-4 -mt-4 mb-[26px] flex flex-wrap items-center gap-3 border-b border-[#DFE5F1] bg-white py-4 pl-14 pr-4 text-[18px] font-medium text-[#172554] sm:-mx-6 sm:-mt-6 sm:pr-6 lg:-mx-[28px] lg:-mt-[26px] lg:min-h-[95px] lg:flex-nowrap lg:gap-[22px] lg:px-[30px] lg:py-[18px]"
      style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
    >
      {/* SEARCH BAR */}
      <div className="flex h-[53px] w-full min-w-0 flex-1 items-center gap-3 rounded-full border border-[#CDD9ED] bg-white px-[17px] focus-within:border-[#10058F] focus-within:ring-2 focus-within:ring-[#10058F]/15">
        <Search className="shrink-0 text-[#10058F]" size={22} />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="h-full w-full min-w-0 border-none bg-transparent text-[18px] font-medium text-[#172554] outline-none placeholder-[#52627A]"
        />
      </div>

      {/* RIGHT SECTION: NOTIFIKASI & PROFIL */}
      <div className="flex shrink-0 items-center gap-4 lg:gap-[14px]">
        
        {/* DROPDOWN NOTIFIKASI */}
        <div className="relative">
          <button 
            onClick={handleToggleNotif}
            className="relative grid h-[47px] w-[47px] place-items-center rounded-full border border-[#DFE5F1] bg-[#EAF1FF] text-[#10058F] cursor-pointer transition hover:border-[#10058F]"
            title="Lihat notifikasi"
          >
            <Bell size={23} />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-[#D92D20] px-[5px] text-[11px] font-bold leading-none text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {isOpenNotif && (
            <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white border border-[#DFE5F1] rounded-[17px] shadow-[0_14px_40px_rgba(23,43,77,0.14)] p-3 z-50 text-[18px]">
              <div className="flex items-center justify-between px-2 mb-2 gap-2">
                <p className="font-bold text-[#172554]">Notifikasi</p>
                <span className="text-[18px] bg-[#EAF1FF] text-[#10058F] px-2.5 py-0.5 rounded-full font-bold shrink-0">
                  {unreadCount > 0 ? `${unreadCount} Baru` : 'Sudah dibaca'}
                </span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notifikasiList.map((notif) => (
                  <div 
                    key={notif.id} 
                    onClick={() => {
                      setIsOpenNotif(false);
                      if (onPilihNotif && notif.assignmentId) {
                        onPilihNotif(notif.assignmentId);
                      }
                    }}
                    className="p-2.5 hover:bg-[#EAF1FF] rounded-xl transition cursor-pointer border-b border-[#DFE5F1] last:border-0"
                  >
                    <p className="font-bold text-[#172554] leading-snug">{notif.text}</p>
                    <p className="text-[18px] font-medium text-[#52627A] mt-1">{notif.time}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* PROFIL */}
        <div 
          onClick={() => {
            if (onKeProfil) {
              onKeProfil();
            } else {
              navigate('/profil');
            }
          }}
          className="flex cursor-pointer select-none items-center gap-[11px] rounded-[12px] p-1.5 transition"
          title="Buka profil guru"
        >
          {fotoProfil ? (
            <img 
              src={fotoProfil} 
              alt={teacherName} 
              className="h-[47px] w-[47px] rounded-full object-cover border border-[#DFE5F1]"
            />
          ) : (
            <div className="h-[47px] w-[47px] rounded-full bg-[#EAF1FF] flex items-center justify-center text-[#10058F] font-extrabold text-[21px] pointer-events-none shrink-0">
              {inisial}
            </div>
          )}
          <div className="pointer-events-none hidden min-w-0 flex-col items-start md:flex">
            <p className="max-w-[190px] truncate text-[18px] font-bold leading-tight text-[#172554]">{teacherName}</p>
            <p className="text-[18px] font-medium text-[#52627A]">Guru</p>
          </div>
          <ChevronDown size={19} className="text-[#10058F] pointer-events-none" />
        </div>

      </div>
    </header>
  );
};

export default TopbarGuru;
