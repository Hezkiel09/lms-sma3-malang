import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { b5Fetch } from '../../../lib/api.js';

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
  const [profileTeacherName, setProfileTeacherName] = useState('');
  const seenStorageKey = `b5_seen_notifs_teacher_${user?.id || 'default'}`;
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`b5_seen_notifs_teacher_${user?.id || 'default'}`) || '[]');
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });

  const [notifikasiList, setNotifikasiList] = useState([]);
  const [notificationError, setNotificationError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const fetchNotifications = async () => {
      try {
        const response = await b5Fetch(`${API_BASE_URL}/api/v1/b5/notifications`, {
          signal: controller.signal,
        });
        const json = await response.json();
        if (!response.ok || json.success === false) {
          throw new Error(json.message || `Gagal mengambil notifikasi (HTTP ${response.status}).`);
        }
        if (!Array.isArray(json.data)) throw new Error('Format respons notifikasi tidak valid.');
        setNotifikasiList(json.data);
        setNotificationError('');
      } catch (err) {
        if (controller.signal.aborted) return;
        setNotifikasiList([]);
        setNotificationError(err.message || 'Notifikasi gagal dimuat.');
        console.warn('Gagal memuat notifikasi:', err.message);
      }
    };

    fetchNotifications();
    return () => controller.abort();
  }, [user?.id, token]);

  useEffect(() => {
    if (user?.name) return undefined;
    const controller = new AbortController();
    b5Fetch(`${API_BASE_URL}/api/v1/b5/teacher/profile`, { signal: controller.signal })
      .then(async (response) => {
        const json = await response.json();
        if (response.ok && json.data?.name) {
          setProfileTeacherName(formatTopbarName(json.data.name, 'Guru'));
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.warn('Gagal memuat profil guru:', error.message);
      });
    return () => controller.abort();
  }, [user?.id, user?.name, token]);

  const teacherName = formatTopbarName(user?.name || profileTeacherName, 'Guru');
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
      className="flex flex-wrap justify-between items-center gap-4 mb-6 w-full relative px-2 pl-12 lg:pl-2 text-[15px] font-bold text-[#17242E]"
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
          className="w-full pl-11 pr-4 py-2.5 bg-white rounded-full text-[15px] font-bold text-[#17242E] border border-[#000080]/20 shadow-xs focus:outline-none focus:ring-1 focus:ring-[#000080] placeholder-[#71808D]"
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
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#000080] rounded-full"></span>
            )}
          </button>

          {isOpenNotif && (
            <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white border border-[#000080]/15 rounded-2xl shadow-lg p-3 z-50 text-[15px] font-bold">
              <div className="flex items-center justify-between px-2 mb-2 gap-2">
                <p className="font-bold text-[#17242E]">Notifikasi</p>
                <span className="text-[15px] bg-[#E6E6FA] text-[#000080] px-2.5 py-0.5 rounded-full font-bold shrink-0">
                  {unreadCount > 0 ? `${unreadCount} Baru` : 'Sudah dibaca'}
                </span>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notificationError ? (
                  <p className="px-2 py-4 text-sm font-medium text-red-600">{notificationError}</p>
                ) : notifikasiList.length === 0 ? (
                  <p className="px-2 py-4 text-sm font-medium text-[#71808D]">Belum ada notifikasi.</p>
                ) : notifikasiList.map((notif) => (
                  <div 
                    key={notif.id} 
                    onClick={() => {
                      setIsOpenNotif(false);
                      if (onPilihNotif && notif.assignmentId) {
                        onPilihNotif(notif.assignmentId);
                      }
                    }}
                    className="p-2.5 hover:bg-[#E6E6FA]/50 rounded-xl transition cursor-pointer border-b border-gray-100 last:border-0"
                  >
                    <p className="font-bold text-[#17242E] leading-snug">{notif.text}</p>
                    <p className="text-[15px] font-bold text-[#71808D] mt-1">{notif.time}</p>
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
          className="flex items-center gap-3 cursor-pointer select-none hover:opacity-80 transition"
          title="Buka profil guru"
        >
          {fotoProfil ? (
            <img 
              src={fotoProfil} 
              alt={teacherName} 
              className="w-12 h-12 rounded-full object-cover border border-[#000080]/25"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#E6E6FA] border border-[#000080]/25 flex items-center justify-center text-[#000080] font-bold text-[16px] pointer-events-none shrink-0">
              {inisial}
            </div>
          )}
          <div className="text-[15px] pointer-events-none">
            <p className="font-bold text-[#17242E] leading-tight text-[16px]">{teacherName}</p>
            <p className="text-[#71808D] font-bold">Guru</p>
          </div>
        </div>

      </div>
    </header>
  );
};

export default TopbarGuru;