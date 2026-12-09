import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { b5Fetch } from '../../../lib/api.js';
import { profileReturnState } from '../../../lib/profileNavigation';
import { getQuizNotificationDestination } from '../quizNotificationNavigation';
import { returnNavigationState } from '../../../lib/returnNavigation';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const formatTopbarName = (fullName = '', fallback = 'Guru') => {
  const words = String(fullName || '').split(',')[0].trim().split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  return words || fallback;
};

const TopbarGuru = ({ searchTerm, onSearchChange, placeholder = "Cari informasi...", showSearch = true, showNotifications = false, standalone = false, leadingContent, onPilihNotif }) => {
  const navigate = useNavigate();
  const location = useLocation();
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
    if (!showNotifications) return undefined;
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
  }, [user?.id, token, showNotifications]);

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
      className={`relative flex min-h-[79px] flex-wrap items-center gap-3 border-b border-[#DFE5F1] bg-white py-4 pr-4 text-[18px] font-medium text-[#172554] sm:pr-6 lg:min-h-[95px] lg:flex-nowrap lg:gap-[22px] lg:px-[30px] lg:py-[18px] ${standalone ? `${leadingContent ? 'pl-4' : 'pl-14'} lg:pl-[30px]` : '-mx-4 -mt-4 mb-[26px] pl-14 sm:-mx-6 sm:-mt-6 lg:-mx-[28px] lg:-mt-[26px]'}`}
      style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
    >
      {leadingContent}
      {showSearch && (
        <div className="flex h-[53px] w-full min-w-0 flex-1 items-center gap-3 rounded-full border border-[#CDD9ED] bg-white px-[17px] focus-within:border-[#10058F] focus-within:ring-2 focus-within:ring-[#10058F]/15">
          <Search className="shrink-0 text-[#10058F]" size={22} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
            placeholder={placeholder}
            style={{ fontSize: 18 }}
            className="h-full w-full min-w-0 border-none bg-transparent text-[18px] font-medium text-[#172554] outline-none placeholder-[#52627A]"
          />
        </div>
      )}

      {/* RIGHT SECTION: NOTIFIKASI & PROFIL */}
      <div className="ml-auto flex shrink-0 items-center gap-4 lg:gap-[14px]">
        
        {/* DROPDOWN NOTIFIKASI */}
        {showNotifications && <div className="relative">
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
                {notificationError ? (
                  <p className="px-2 py-4 text-sm font-medium text-red-600">{notificationError}</p>
                ) : notifikasiList.length === 0 ? (
                  <p className="px-2 py-4 text-sm font-medium text-[#71808D]">Belum ada notifikasi.</p>
                ) : notifikasiList.map((notif) => (
                  <div 
                    key={notif.id} 
                    onClick={() => {
                      setIsOpenNotif(false);
                      const quizDestination = getQuizNotificationDestination(notif);
                      if (quizDestination) {
                        navigate(quizDestination.pathname, { state: { ...quizDestination.state, ...returnNavigationState(location) } });
                      } else if (onPilihNotif && notif.assignmentId) {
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
        </div>}

        {/* PROFIL */}
        <button
          type="button"
          onClick={() => navigate('/profil', { state: profileReturnState(location) })}
          className="flex cursor-pointer select-none items-center gap-[11px] rounded-[12px] border-0 bg-transparent p-1.5 text-left transition hover:bg-[#EAF1FF] focus-visible:outline-2 focus-visible:outline-[#10058F]"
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
        </button>

      </div>
    </header>
  );
};

export default TopbarGuru;
