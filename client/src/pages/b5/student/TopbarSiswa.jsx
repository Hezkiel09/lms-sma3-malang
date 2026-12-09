import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Search, ChevronDown } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { getStudentNotifications, getStudentProfile } from './studentApi';
import { profileReturnState } from '../../../lib/profileNavigation';

const formatTopbarName = (fullName = '', fallback = 'Siswa') => {
  const words = String(fullName || '').split(',')[0].trim().split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  return words || fallback;
};

const TopbarSiswa = ({ searchTerm, onSearchChange, placeholder = "Cari informasi...", onPilihNotif, showSearch = true, showNotifications = false, standalone = false, leadingContent }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [isOpenNotif, setIsOpenNotif] = useState(false);
  const [profileName, setProfileName] = useState('');
  const seenStorageKey = `b5_seen_notifs_student_${user?.id || 'default'}`;
  const [seenNotifIds, setSeenNotifIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(`b5_seen_notifs_student_${user?.id || 'default'}`) || '[]');
      return Array.isArray(saved) ? saved.map(String) : [];
    } catch {
      return [];
    }
  });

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

    if (showNotifications) fetchNotif();
  }, [showNotifications, user?.id]);

  useEffect(() => {
    if (user?.name) return undefined;
    let active = true;
    const fetchProfile = async () => {
      try {
        const profile = await getStudentProfile();
        if (active && profile?.name) {
          setProfileName(profile.name);
        }
      } catch (err) {
        if (active) console.warn('Gagal memuat profil siswa dari API:', err);
      }
    };
    fetchProfile();
    return () => { active = false; };
  }, [user?.id, user?.name]);

  const studentName = formatTopbarName(user?.name || profileName, 'Siswa');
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
      className={`relative flex min-h-[79px] flex-wrap items-center gap-3 border-b border-[#DFE5F1] bg-white py-4 pr-4 text-[18px] font-medium text-[#172554] sm:pr-6 lg:min-h-[105px] lg:flex-nowrap lg:gap-[25px] lg:px-[34px] lg:py-[20px] ${standalone ? `${leadingContent ? 'pl-4' : 'pl-14'} lg:pl-[34px]` : '-mx-4 -mt-4 mb-[24px] pl-14 sm:-mx-6 sm:-mt-6 lg:-mx-[28px] lg:-mt-[26px]'}`}
      style={{ fontFamily: "'Roboto', Arial, sans-serif" }}
    >
      {/* SEARCH BAR */}
      {leadingContent}
      {showSearch && <div className="flex h-[53px] w-full min-w-0 flex-1 items-center gap-3 rounded-[14px] border border-[#CBD5E1] bg-white px-[18px] focus-within:border-[#10058F] focus-within:ring-2 focus-within:ring-[#10058F]/15">
        <Search className="shrink-0 text-[#10058F]" size={22} />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
          placeholder={placeholder}
          style={{ fontSize: 18 }}
          className="h-full w-full min-w-0 border-none bg-transparent text-[18px] font-medium text-[#172554] outline-none placeholder-[#52627A]"
        />
      </div>}

      {/* RIGHT SECTION: NOTIFIKASI & PROFIL */}
      <div className="ml-auto flex shrink-0 items-center gap-4">
        
        {/* DROPDOWN NOTIFIKASI */}
        {showNotifications && <div className="relative">
          <button 
            onClick={handleToggleNotif}
            className="relative grid h-[48px] w-[48px] place-items-center rounded-full border-[1.5px] border-[#DFE5F1] bg-[#EAF1FF] text-[#10058F] cursor-pointer transition hover:border-[#10058F]"
            title="Lihat notifikasi"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-[#D92D20] px-[5px] text-[11px] font-bold leading-none text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {isOpenNotif && (
            <div className="absolute right-0 mt-2 w-96 max-w-[90vw] bg-white border border-[#DFE5F1] rounded-[17px] shadow-[0_14px_40px_rgba(23,43,77,0.14)] p-3 z-50 text-[18px]">
              <div className="flex items-center justify-between px-2 mb-2 gap-2">
                <p className="text-[18px] font-bold text-[#172554]">Notifikasi</p>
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
                      if (onPilihNotif) {
                        onPilihNotif(notif);
                      }
                    }}
                    className="p-2.5 hover:bg-[#EAF1FF] rounded-xl transition cursor-pointer border-b border-[#DFE5F1] last:border-0"
                  >
                    <p className="text-[18px] font-bold text-[#172554] leading-snug">{notif.text}</p>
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
          onClick={() => navigate('/profil-siswa', { state: profileReturnState(location) })}
          className="flex cursor-pointer select-none items-center gap-3 rounded-full border-0 bg-transparent py-[5px] pl-[5px] pr-4 text-left transition hover:bg-[#EAF1FF] focus-visible:outline-2 focus-visible:outline-[#10058F]"
          title="Buka profil siswa"
        >
          {fotoProfil ? (
            <img 
              src={fotoProfil} 
              alt={studentName} 
              className="h-[48px] w-[48px] rounded-full object-cover border border-[#DFE5F1]"
            />
          ) : (
            <div className="h-[48px] w-[48px] rounded-full bg-[#EAF0FA] flex items-center justify-center text-[#172F52] font-bold text-[20px] pointer-events-none shrink-0">
              {inisial}
            </div>
          )}
          <div className="pointer-events-none hidden min-w-0 flex-col items-start sm:flex">
            <p className="max-w-[190px] truncate text-[18px] font-bold leading-tight text-[#172554]">{studentName}</p>
            <p className="text-[18px] font-medium text-[#64748B]">Siswa</p>
          </div>
          <ChevronDown size={18} className="text-[#10058F] pointer-events-none" />
        </button>

      </div>
    </header>
  );
};

export default TopbarSiswa;
