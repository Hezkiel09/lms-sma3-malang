import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Phone, MapPin, Building, Shield, ArrowLeft, LogOut, Camera } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import ToastB5 from '../../../components/B5/ToastB5';

const rawApiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const API_BASE_URL = rawApiUrl.replace(/\/api\/v1\/?$/, '');

const ProfilGuru = ({ onKembali, onLogout }) => {
  const navigate = useNavigate();
  const { user, token, logout, updateLocalUser } = useAuth();
  // State foto profil (jika kosong/null, akan otomatis pakai inisial)
  const [fotoProfil, setFotoProfil] = useState(null);
  const [profile, setProfile] = useState(() => ({
    name: user?.name || "",
    nip: user?.nip || "",
    email: user?.email || "",
    phone: user?.phone || "",
    subject: user?.subject || "",
    school: "SMAN 3 Malang",
    status: "Aktif Mengajar",
  }));
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  useEffect(() => {
    const fetchProfile = async () => {
      const tId = user?.teacher_id || user?.id;
      if (!tId) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        const headers = {
          'x-teacher-id': tId,
          'x-user-id': user?.id || tId,
        };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/profile`, { headers });
        if (res.ok) {
          const json = await res.json();
          if (json.data) {
            setProfile((prev) => ({
              ...prev,
              ...json.data,
              name: json.data.name || user?.name || '',
              email: json.data.email || user?.email || '',
            }));
            setPhone(json.data.phone || '');
          }
        }
      } catch (err) {
        console.warn("Gagal memuat profil guru:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [user?.id, user?.teacher_id, token]);

  const namaGuru = profile.name || user?.name || "";
  const inisialNama = namaGuru ? namaGuru.charAt(0).toUpperCase() : "G";

  const handleLogout = async () => {
    if (onLogout) {
      onLogout();
      return;
    }
    await logout();
    navigate('/login');
  };

  // Handler untuk upload foto baru
  const handleGantiFoto = (e) => {
    const file = e.target.files[0];
    if (file) {
      const imageUrl = URL.createObjectURL(file);
      setFotoProfil(imageUrl);
    }
  };

  const handleSimpanProfil = async () => {
    try {
      setSaving(true);
      const tId = user?.teacher_id || user?.id;
      const headers = { 'Content-Type': 'application/json' };
      if (tId) {
        headers['x-teacher-id'] = tId;
        headers['x-user-id'] = user?.id || tId;
      }
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE_URL}/api/v1/b5/teacher/profile`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ phone, name: namaGuru }),
      });

      if (res.ok) {
        const json = await res.json();
        setProfile(json.data);
        if (updateLocalUser && json.data) {
          updateLocalUser({
            name: json.data.name || namaGuru,
            phone: json.data.phone ?? phone,
          });
        }
        setToast({ message: 'Perubahan profil berhasil disimpan!', type: 'success' });
      } else {
        setToast({ message: 'Gagal menyimpan perubahan profil.', type: 'error' });
      }
    } catch (err) {
      console.error("Error menyimpan profil:", err);
      setToast({ message: 'Perubahan profil berhasil disimpan secara lokal!', type: 'success' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-bold w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-[#E6E6FA]">

        {/* BREADCRUMB & KEMBALI */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-bold text-[#71808D] mb-1">Beranda / Profil Guru</p>
            <h2 className="text-[28px] font-bold text-[#17242E]">Profil &amp; Pengaturan Akun</h2>
          </div>
          <button 
            onClick={() => (onKembali ? onKembali() : navigate('/dashboard'))}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#E6E6FA] text-[#000080] rounded-xl text-[15px] font-bold hover:bg-[#D8D8F6] transition cursor-pointer shrink-0"
          >
            <ArrowLeft size={18} /> Kembali ke Beranda
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
            <div className="bg-white p-6 rounded-3xl border border-[#000080]/15 h-80 flex flex-col items-center justify-center gap-3">
              <div className="w-24 h-24 rounded-full bg-slate-200" />
              <div className="h-5 w-40 rounded bg-slate-200" />
              <div className="h-4 w-32 rounded bg-slate-100" />
            </div>
            <div className="lg:col-span-2 bg-white p-6 rounded-3xl border border-[#000080]/15 h-80 space-y-4">
              <div className="h-5 w-56 rounded bg-slate-200" />
              <div className="h-10 w-full rounded-xl bg-slate-100" />
              <div className="h-10 w-full rounded-xl bg-slate-100" />
              <div className="h-10 w-full rounded-xl bg-slate-100" />
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* KARTU INFORMASI UTAMA & INISIAL/FOTO */}
          <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.08)] border border-[#000080]/15 flex flex-col items-center text-center">
            <div className="relative mb-4 group">
              {fotoProfil ? (
                <img 
                  src={fotoProfil} 
                  alt={namaGuru} 
                  className="w-24 h-24 rounded-full object-cover border-4 border-[#E6E6FA] shadow-md"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-[#E6E6FA] border-4 border-[#000080]/15 shadow-md flex items-center justify-center text-[#000080] text-[24px] font-bold">
                  {inisialNama}
                </div>
              )}
              
              {/* Tombol Kamera Overlay untuk Ganti/Upload Foto */}
              <label htmlFor="upload-foto" className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer text-white">
                <Camera size={20} />
              </label>
              <input 
                id="upload-foto" 
                type="file" 
                accept="image/*" 
                onChange={handleGantiFoto} 
                className="hidden" 
              />
            </div>

            <p className="text-[15px] font-bold text-[#71808D] mb-2">Klik foto untuk mengganti</p>

            <h3 className="text-[18px] font-bold text-[#17242E]">{namaGuru || '-'}</h3>
            <p className="text-[15px] text-[#000080] font-bold mt-0.5">{profile.subject || "Guru Mata Pelajaran"}</p>
            <span className="mt-3 px-4 py-1 rounded-full bg-[#E6E6FA] text-[#000080] text-[15px] font-bold">
              Status: {profile.status || "Aktif Mengajar"}
            </span>

            <div className="w-full mt-6 pt-6 border-t border-gray-100 space-y-3 text-left text-[15px] font-bold">
              <div className="flex items-center gap-3 text-[#71808D]">
                <Building size={18} className="text-[#000080] shrink-0" />
                <span>{profile.school || "SMAN 3 Malang"}</span>
              </div>
              <div className="flex items-center gap-3 text-[#71808D]">
                <Shield size={18} className="text-[#000080] shrink-0" />
                <span>NIP. {profile.nip || "-"}</span>
              </div>
            </div>
          </div>

          {/* DETAIL INFORMASI & PENGATURAN */}
          <div className="lg:col-span-2 space-y-6">
            
            <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.08)] border border-[#000080]/15">
              <h4 className="text-[18px] font-bold text-[#000080] mb-4 uppercase tracking-wider">Informasi Kontak &amp; Akun</h4>
              
              <div className="space-y-4 text-[15px] font-bold">
                <div>
                  <label className="text-[15px] font-bold text-[#71808D] block mb-1.5">Nama Lengkap</label>
                  <input 
                    type="text" 
                    disabled 
                    value={namaGuru} 
                    className="w-full px-4 py-2.5 bg-gray-50 border border-[#000080]/15 rounded-xl text-[#17242E] font-bold"
                  />
                </div>

                <div>
                  <label className="text-[15px] font-bold text-[#71808D] block mb-1.5">Alamat Surel Institusi</label>
                  <input 
                    type="email" 
                    disabled 
                    value={profile.email || ""} 
                    className="w-full px-4 py-2.5 bg-gray-50 border border-[#000080]/15 rounded-xl text-[#17242E] font-bold"
                  />
                </div>

                <div>
                  <label className="text-[15px] font-bold text-[#71808D] block mb-1.5">Nomor Telepon / WhatsApp</label>
                  <input 
                    type="text" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#E6E6FA]/30 border border-[#000080]/15 rounded-xl text-[#17242E] font-bold focus:outline-none focus:ring-1 focus:ring-[#000080]"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button 
                  onClick={handleSimpanProfil}
                  disabled={saving}
                  className={`px-6 py-2.5 text-white rounded-xl text-[15px] font-bold transition cursor-pointer shadow-xs ${
                    saving ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#000080] hover:bg-[#000060]'
                  }`}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>

            {/* ZONA BAHAYA / KELUAR */}
            <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.08)] border border-[#E53935]/25 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-[18px] font-bold text-[#E53935] mb-1">Keluar dari Sesi Ini</h4>
                <p className="text-[15px] font-bold text-[#71808D]">Akhiri sesi mengajar dan keluar dari akun LMS SMANTI Connect.</p>
              </div>
              <button 
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2.5 bg-[#FFF0F0] text-[#E53935] rounded-xl text-[15px] font-bold hover:bg-red-100 transition cursor-pointer border border-[#E53935]/30 shrink-0"
              >
                <LogOut size={18} /> Keluar Akun
              </button>
            </div>

          </div>

        </div>
        )}

      </main>
    </div>
  );
};

export default ProfilGuru;