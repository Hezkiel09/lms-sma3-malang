import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { getStudentNotifications, getStudentProfile } from './studentApi';

const formatTopbarName = (fullName = '', fallback = 'Siswa') => {
  const words = String(fullName || '').split(',')[0].trim().split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  return words || fallback;
};

const TopbarSiswa = ({ searchTerm, onSearchChange, placeholder = "Cari informasi...", onKeProfil, onPilihNotif }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isOpenNotif, setIsOpenNotif] = useState(false);
  const [studentName, setStudentName] = useState(() => formatTopbarName(user?.name, 'Siswa'));
  const seenStorageKey = `b5_seen_notifs_student_${user?.id || 'default'}`;
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`b5_seen_notifs_student_${user?.id || 'default'}`) || '[]');
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (user?.name) {
      setStudentName(formatTopbarName(user.name, 'Siswa'));
    }
  }, [user?.name]);

  // Notifikasi siswa
  const [notifikasiList, setNotifikasiList] = useState([]);

  useEffect(() => {
    // 1. Ambil notifikasi siswa dari API
    const fetchNotif = async () => {
      try {
        const notifs = await getStudentNotifications();
        if (Array.isArray(notifs) && notifs.length > 0) {
          setNotifikasiList(notifs);
        }
      } catch (err) {
        console.warn('Gagal memuat notifikasi siswa dari API:', err);
      }
    };

    // 2. Ambil profil siswa dari API
    const fetchProfile = async () => {
      try {
        const profile = await getStudentProfile();
        const resolvedName = user?.name || profile?.name;
        if (resolvedName) {
          setStudentName(formatTopbarName(resolvedName, 'Siswa'));
        }
      } catch (err) {
        console.warn('Gagal memuat profil siswa dari API:', err);
      }
    };

    fetchNotif();
    fetchProfile();
  }, []);

  const fotoProfil = null; 
  const inisial = studentName.charAt(0).toUpperCase();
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
      className="flex flex-wrap justify-between items-center gap-4 mb-6 w-full relative px-2 pl-12 lg:pl-2 text-[15px] font-medium text-[#17242E]"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      {/* SEARCH BAR */}
      <div className="relative w-full max-w-md"> 
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#000080]" size={18} />
        <input 
          type="text" 
          value={searchTerm}
          onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
          placeholder={placeholder} 
          className="w-full pl-11 pr-4 py-2.5 bg-white rounded-full text-[15px] font-medium text-[#17242E] border border-[#000080]/25 shadow-xs focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
        />
      </div>

      {/* RIGHT SECTION: NOTIFIKASI & PROFIL */}
      <div className="flex items-center gap-4 shrink-0">
        
        {/* DROPDOWN NOTIFIKASI */}
        <div className="relative">
          <button 
            onClick={handleToggleNotif}
            className="p-3 bg-[#E6E6FA] rounded-full text-[#000080] relative shadow-xs hover:bg-[#D8D8F6] transition cursor-pointer flex items-center justify-center"
            title="Lihat notifikasi"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-3 h-3 bg-[#000080] rounded-full"></span>
            )}
          </button>

          {isOpenNotif && (
            <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white border border-[#000080]/20 rounded-2xl shadow-lg p-3 z-50 text-[15px] font-medium">
              <div className="flex items-center justify-between px-2 mb-2 gap-2">
                <p className="text-[16px] font-bold text-[#17242E]">Notifikasi</p>
                <span className="text-[15px] bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded-full font-semibold shrink-0">
                  {unreadCount > 0 ? `${unreadCount} Baru` : 'Sudah dibaca'}
                </span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notifikasiList.map((notif) => (
                  <div 
                    key={notif.id} 
                    onClick={() => {
                      setIsOpenNotif(false);
                      if (onPilihNotif) {
                        onPilihNotif(notif);
                      }
                    }}
                    className="p-2.5 hover:bg-[#E6E6FA]/50 rounded-xl transition cursor-pointer border-b border-gray-100 last:border-0"
                  >
                    <p className="text-[15px] font-semibold text-[#17242E] leading-snug">{notif.text}</p>
                    <p className="text-[15px] font-medium text-[#71808D] mt-1">{notif.time}</p>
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
              navigate('/profil-siswa');
            }
          }}
          className="flex items-center gap-3 cursor-pointer select-none hover:opacity-80 transition"
          title="Buka profil siswa"
        >
          {fotoProfil ? (
            <img 
              src={fotoProfil} 
              alt={studentName} 
              className="w-12 h-12 rounded-full object-cover border border-[#000080]/30"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#E6E6FA] border border-[#000080]/30 flex items-center justify-center text-[#000080] font-bold text-[18px] pointer-events-none shrink-0">
              {inisial}
            </div>
          )}
          <div className="pointer-events-none">
            <p className="text-[16px] font-bold text-[#17242E] leading-tight">{studentName}</p>
            <p className="text-[15px] text-[#71808D] font-medium">Siswa</p>
          </div>
        </div>

      </div>
    </header>
  );
};

export default TopbarSiswa;