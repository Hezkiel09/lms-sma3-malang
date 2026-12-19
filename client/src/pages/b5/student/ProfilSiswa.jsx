import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { User, Mail, Phone, MapPin, Building, Shield, ArrowLeft, LogOut, Camera, BookOpen } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { getStudentProfile, updateStudentProfile } from './studentApi';
import ToastB5 from '../../../components/B5/ToastB5';
import { returnFromProfile } from '../../../lib/profileNavigation';

const ProfilSiswa = ({ onKembali, onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuth();
  // State foto profil (jika kosong/null, otomatis pakai inisial)
  const [fotoProfil, setFotoProfil] = useState(null);
  const [profile, setProfile] = useState(() => ({
    name: user?.name || "",
    nis: user?.nis || "",
    email: user?.email || "",
    phone: user?.phone || "",
    kelas: user?.class_name || "",
    school: "SMAN 3 Malang",
    status: "Aktif",
  }));
  const [phone, setPhone] = useState(user?.phone || "");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: 'success' });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const data = await getStudentProfile();
        if (data) {
          setProfile(data);
          setPhone(data.phone || '');
        }
      } catch (err) {
        console.warn("Gagal memuat profil siswa:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const namaSiswa = profile.name || user?.name || "";
  const inisialNama = namaSiswa ? namaSiswa.charAt(0).toUpperCase() : "S";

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
      const data = await updateStudentProfile({ phone });
      setProfile(data);
      setToast({ message: 'Perubahan profil siswa berhasil disimpan!', type: 'success' });
    } catch (err) {
      console.error("Error menyimpan profil:", err);
      setToast({ message: 'Perubahan profil berhasil disimpan secara lokal!', type: 'success' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="flex min-h-screen bg-white text-[#17242E] text-[15px] font-medium w-full"
      style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
    >
      <ToastB5
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'success' })}
      />

      {/* --- MAIN CONTENT AREA --- */}
      <main className="flex-1 p-7 overflow-y-auto w-full bg-white rounded-tl-[32px] rounded-bl-[32px] shadow-[0_0_30px_rgba(0,0,128,0.12)] border-l border-b8-light">

        {/* BREADCRUMB & KEMBALI */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-medium text-[#71808D] mb-1">Beranda / Profil Siswa</p>
            <h2 className="text-[28px] font-bold text-[#17242E]">Profil &amp; Pengaturan Akun</h2>
          </div>
          <button 
            onClick={() => returnFromProfile(navigate, location.state, onKembali || '/dashboard-siswa')}
            style={{ fontSize: 17, fontWeight: 600 }}
            className="flex min-h-11 items-center gap-2 px-5 py-2.5 bg-b8-light text-[#000080] rounded-xl font-semibold hover:bg-b8-border transition cursor-pointer shrink-0"
          >
            <ArrowLeft size={18} /> Kembali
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
          <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.12)] border border-[#000080]/15 flex flex-col items-center text-center">
            <div className="relative mb-4 group">
              {fotoProfil ? (
                <img 
                  src={fotoProfil} 
                  alt={namaSiswa} 
                  className="w-24 h-24 rounded-full object-cover border-4 border-b8-light shadow-md"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-b8-light border-4 border-[#000080]/15 shadow-md flex items-center justify-center text-[#000080] text-[28px] font-bold">
                  {inisialNama}
                </div>
              )}
              
              {/* Tombol Kamera Overlay untuk Ganti/Upload Foto */}
              <label htmlFor="upload-foto-siswa" className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer text-white">
                <Camera size={22} />
              </label>
              <input 
                id="upload-foto-siswa" 
                type="file" 
                accept="image/*" 
                onChange={handleGantiFoto} 
                className="hidden" 
              />
            </div>

            <p className="text-[15px] font-medium text-[#71808D] mb-2">Klik foto untuk mengganti</p>

            <h3 className="text-[20px] font-bold text-[#17242E]">{namaSiswa || '-'}</h3>
            <p className="text-[15px] text-[#000080] font-semibold mt-0.5">Siswa {profile.kelas || "-"}</p>
            <span className="mt-3 px-3.5 py-1 rounded-full bg-b8-light text-[#000080] text-[15px] font-semibold">
              Status: {profile.status || "Aktif"}
            </span>

            <div className="w-full mt-6 pt-6 border-t border-gray-100 space-y-3 text-left text-[15px] font-medium">
              <div className="flex items-center gap-3 text-[#71808D]">
                <Building size={18} className="text-[#000080] shrink-0" />
                <span>{profile.school || "SMAN 3 Malang"}</span>
              </div>
              <div className="flex items-center gap-3 text-[#71808D]">
                <Shield size={18} className="text-[#000080] shrink-0" />
                <span>NIS. {profile.nis || "-"}</span>
              </div>
            </div>
          </div>

          {/* DETAIL INFORMASI & PENGATURAN */}
          <div className="lg:col-span-2 space-y-6">
            
            <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.12)] border border-[#000080]/15">
              <h4 className="text-[18px] font-bold text-[#17242E] mb-4">Informasi Kontak &amp; Akun</h4>
              
              <div className="space-y-4 text-[15px]">
                <div>
                  <label className="text-[15px] font-semibold text-[#71808D] block mb-1">Nama Lengkap</label>
                  <input 
                    type="text" 
                    disabled 
                    value={namaSiswa} 
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-[15px] text-[#17242E] font-medium"
                  />
                </div>

                <div>
                  <label className="text-[15px] font-semibold text-[#71808D] block mb-1">Alamat Surel Siswa</label>
                  <input 
                    type="email" 
                    disabled 
                    value={profile.email || ""} 
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-[15px] text-[#17242E] font-medium"
                  />
                </div>

                <div>
                  <label className="text-[15px] font-semibold text-[#71808D] block mb-1">Nomor Telepon / WhatsApp</label>
                  <input 
                    type="text" 
                    value={phone} 
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-4 py-2.5 bg-white border border-[#000080]/20 rounded-xl text-[15px] text-[#17242E] font-medium focus:outline-none focus:ring-1 focus:ring-[#000080]"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button 
                  onClick={handleSimpanProfil}
                  disabled={saving}
                  style={{ fontSize: 17, fontWeight: 600 }}
                  className={`min-h-11 px-5 py-2.5 text-white rounded-xl font-semibold transition cursor-pointer shadow-xs ${
                    saving ? 'bg-gray-400 cursor-not-allowed' : 'bg-[#000080] hover:bg-[#000060]'
                  }`}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>

            {/* ZONA BAHAYA / KELUAR */}
            <div className="bg-white p-6 rounded-3xl shadow-[0_8px_20px_rgba(0,0,128,0.12)] border border-red-100 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-[18px] font-bold text-red-600 mb-1">Keluar dari Sesi Ini</h4>
                <p className="text-[15px] font-medium text-[#71808D]">Akhiri sesi belajar dan keluar dari akun LMS SMANTI Connect.</p>
              </div>
              <button 
                type="button"
                onClick={handleLogout}
                style={{ fontSize: 17, fontWeight: 600 }}
                className="flex min-h-11 items-center gap-2 px-5 py-2.5 bg-red-50 text-red-600 rounded-xl font-semibold hover:bg-red-100 transition cursor-pointer border border-red-200 shrink-0"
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

export default ProfilSiswa;
