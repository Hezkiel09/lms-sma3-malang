import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Hash,
  Shield,
  User,
  KeyRound,
  Pencil,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { presensiSiswaApi as api } from '../../../services/presensiSiswaApi';
import { returnFromProfile } from '../../../lib/profileNavigation';

// Warna utama ada di :root-nya .pfo (ubah di sini jika perlu)
const css = `
.pfo {
  --pfo-primary: #14008f;
  --pfo-primary-2: #11659c;
  --pfo-soft: #e8eefb;
  --pfo-text: #172b38;
  --pfo-muted: #6b7a8c;
  --pfo-line: #e5e8f5;
  color: var(--pfo-text);
  font-family: inherit;
}
.pfo, .pfo * { box-sizing: border-box; }

.pfo-hero {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 34px 40px;
  margin-bottom: 24px;
  border-radius: 24px;
  color: #fff;
  background: linear-gradient(110deg, var(--pfo-primary) 0%, var(--pfo-primary-2) 100%);
}
.pfo-avatar {
  display: grid;
  place-items: center;
  width: 84px;
  height: 84px;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgba(255,255,255,.2);
  border: 3px solid rgba(255,255,255,.55);
  font-size: 34px;
  font-weight: 700;
}
.pfo-hero small { display: block; font-size: 15px; opacity: .85; }
.pfo-hero h1 { margin: 4px 0 10px; font-size: 30px; font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; }
.pfo-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(255,255,255,.2);
  font-size: 13px;
  font-weight: 600;
}

.pfo-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 24px; }

.pfo-card {
  background: #fff;
  border-radius: 20px;
  padding: 28px 32px;
  box-shadow: 0 2px 14px rgba(20, 0, 143, .08);
}
.pfo-card h2 {
  display: flex; align-items: center; gap: 10px;
  margin: 0 0 18px;
  font-size: 20px; font-weight: 700;
}
.pfo-card h2 svg { color: var(--pfo-primary); }

.pfo-row { display: flex; align-items: flex-start; gap: 14px; padding: 14px 0; border-top: 1px solid var(--pfo-line); }
.pfo-row:first-of-type { border-top: 0; }
.pfo-ico {
  display: grid; place-items: center;
  width: 42px; height: 42px; flex-shrink: 0;
  border-radius: 50%;
  background: var(--pfo-soft);
  color: var(--pfo-primary);
}
.pfo-row small { display: block; color: var(--pfo-muted); font-size: 13px; }
.pfo-row b { display: block; margin-top: 3px; font-size: 16px; font-weight: 600; overflow-wrap: anywhere; }

.pfo-actions { display: flex; justify-content: flex-end; margin-top: 18px; padding-top: 18px; border-top: 1px solid var(--pfo-line); }
.pfo-btn {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 11px 20px;
  border: 0; border-radius: 12px;
  background: var(--pfo-primary);
  color: #fff;
  font-size: 14px; font-weight: 600;
  cursor: pointer;
}
.pfo-btn:hover { filter: brightness(1.12); }
.pfo-btn:disabled { opacity: .6; cursor: default; }
.pfo-btn.ghost { background: var(--pfo-soft); color: var(--pfo-primary); }

.pfo-alert {
  display: flex; align-items: center; gap: 12px;
  margin-bottom: 20px; padding: 14px 18px;
  border-radius: 14px;
  font-size: 14px; font-weight: 600;
}
.pfo-alert.success { background: #eefaf5; color: #0f766e; }
.pfo-alert.error { background: #fff0f0; color: #c62828; }
.pfo-alert span { flex: 1; }
.pfo-alert button { border: 0; background: transparent; color: inherit; cursor: pointer; display: flex; }

.pfo-overlay {
  position: fixed; inset: 0; z-index: 200;
  display: grid; place-items: center;
  padding: 16px;
  background: rgba(13, 32, 45, .4);
}
.pfo-modal { width: 100%; max-width: 440px; padding: 26px; border-radius: 20px; background: #fff; box-shadow: 0 20px 50px rgba(0,0,0,.2); }
.pfo-modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; }
.pfo-modal-head h3 { margin: 0; font-size: 18px; }
.pfo-modal-head button { border: 0; background: transparent; color: var(--pfo-muted); cursor: pointer; display: flex; }
.pfo-field { margin-bottom: 16px; }
.pfo-field label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 600; color: var(--pfo-muted); }
.pfo-field input {
  width: 100%; height: 46px; padding: 0 14px;
  border: 1px solid #cfd6ee; border-radius: 12px;
  font-size: 15px; color: var(--pfo-text); outline: 0;
}
.pfo-field input:focus { border-color: var(--pfo-primary); box-shadow: 0 0 0 3px rgba(20,0,143,.12); }
.pfo-modal-foot { display: flex; justify-content: flex-end; gap: 10px; margin-top: 8px; }

@media (max-width: 900px) {
  .pfo-grid { grid-template-columns: 1fr; }
  .pfo-hero { padding: 26px 22px; gap: 16px; }
  .pfo-hero h1 { font-size: 24px; }
  .pfo-card { padding: 22px; }
}
@media (max-width: 560px) {
  .pfo-avatar { width: 64px; height: 64px; font-size: 26px; }
}
`;

function Row({ icon: Icon, label, value }) {
  return (
    <div className="pfo-row">
      <span className="pfo-ico"><Icon size={18} /></span>
      <div>
        <small>{label}</small>
        <b>{value}</b>
      </div>
    </div>
  );
}

export default function ProfilOrtu() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, updateProfile, updatePassword } = useAuth();
  const [children, setChildren] = useState([]);

  const [showName, setShowName] = useState(false);
  const [nameForm, setNameForm] = useState(user?.name || '');
  const [savingName, setSavingName] = useState(false);

  const [showPass, setShowPass] = useState(false);
  const [pass, setPass] = useState({ newPassword: '', confirmPassword: '' });
  const [savingPass, setSavingPass] = useState(false);

  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .getParentDashboard()
      .then((d) => alive && setChildren(d?.children ?? []))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const notify = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const saveName = async (e) => {
    e.preventDefault();
    const clean = nameForm.trim();
    if (!clean) return notify('error', 'Nama lengkap tidak boleh kosong');
    try {
      setSavingName(true);
      await updateProfile({ name: clean });
      setShowName(false);
      notify('success', 'Nama profil berhasil diperbarui');
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui profil');
    } finally {
      setSavingName(false);
    }
  };

  const savePass = async (e) => {
    e.preventDefault();
    if (!pass.newPassword || pass.newPassword.length < 6) return notify('error', 'Kata sandi minimal 6 karakter');
    if (pass.newPassword !== pass.confirmPassword) return notify('error', 'Konfirmasi kata sandi tidak cocok');
    try {
      setSavingPass(true);
      await updatePassword(pass.newPassword);
      setShowPass(false);
      notify('success', 'Kata sandi berhasil diperbarui');
    } catch (err) {
      notify('error', err.message || 'Gagal memperbarui kata sandi');
    } finally {
      setSavingPass(false);
    }
  };

  const name = user?.name || 'Orang Tua';
  const nisText = children.map((c) => c.nis).filter(Boolean).join(', ') || '-';
  const childText = children.length
    ? children.map((c) => (c.class_name ? `${c.name} (${c.class_name})` : c.name)).join(', ')
    : 'Belum ada siswa yang terhubung';

  return (
    <div className="pfo">
      <style>{css}</style>

      <button
        type="button"
        className="pfo-btn ghost"
        style={{ marginBottom: 18 }}
        onClick={() => returnFromProfile(navigate, location.state, '/ortu')}
      >
        <ArrowLeft size={18} /> Kembali
      </button>

      {feedback && (
        <div className={`pfo-alert ${feedback.type}`}>
          {feedback.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Tutup">
            <X size={16} />
          </button>
        </div>
      )}

      <section className="pfo-hero">
        <div className="pfo-avatar">{name.trim().charAt(0).toUpperCase()}</div>
        <div>
          <small>Profil Saya</small>
          <h1>{name}</h1>
          <span className="pfo-badge">
            <Shield size={14} /> Orang Tua/Wali
          </span>
        </div>
      </section>

      <div className="pfo-grid">
        <section className="pfo-card">
          <h2><User size={20} /> Informasi Akun</h2>
          <Row icon={User} label="Nama Lengkap" value={name} />
          <Row icon={Hash} label="ID Login (NIS Siswa)" value={nisText} />
          <Row icon={Users} label="Wali Murid dari" value={childText} />
          <div className="pfo-actions">
            <button
              type="button"
              className="pfo-btn ghost"
              onClick={() => {
                setNameForm(user?.name || '');
                setShowName(true);
              }}
            >
              <Pencil size={15} /> Edit Nama
            </button>
          </div>
        </section>

        <section className="pfo-card">
          <h2><Shield size={20} /> Keamanan Akun</h2>
          <Row icon={KeyRound} label="Kata Sandi" value="••••••••••••" />
          <div className="pfo-actions">
            <button
              type="button"
              className="pfo-btn"
              onClick={() => {
                setPass({ newPassword: '', confirmPassword: '' });
                setShowPass(true);
              }}
            >
              <KeyRound size={15} /> Ubah Kata Sandi
            </button>
          </div>
        </section>
      </div>

      {showName && (
        <div className="pfo-overlay" onClick={() => setShowName(false)}>
          <div className="pfo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pfo-modal-head">
              <h3>Edit Nama</h3>
              <button type="button" onClick={() => setShowName(false)} aria-label="Tutup"><X size={18} /></button>
            </div>
            <form onSubmit={saveName}>
              <div className="pfo-field">
                <label>Nama Lengkap</label>
                <input type="text" required value={nameForm} onChange={(e) => setNameForm(e.target.value)} />
              </div>
              <div className="pfo-modal-foot">
                <button type="button" className="pfo-btn ghost" onClick={() => setShowName(false)}>Batal</button>
                <button type="submit" className="pfo-btn" disabled={savingName}>
                  {savingName && <Loader2 size={15} className="animate-spin" />} Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPass && (
        <div className="pfo-overlay" onClick={() => setShowPass(false)}>
          <div className="pfo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pfo-modal-head">
              <h3>Ubah Kata Sandi</h3>
              <button type="button" onClick={() => setShowPass(false)} aria-label="Tutup"><X size={18} /></button>
            </div>
            <form onSubmit={savePass}>
              <div className="pfo-field">
                <label>Kata Sandi Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Minimal 6 karakter"
                  value={pass.newPassword}
                  onChange={(e) => setPass((p) => ({ ...p, newPassword: e.target.value }))}
                />
              </div>
              <div className="pfo-field">
                <label>Konfirmasi Kata Sandi Baru</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Ulangi kata sandi baru"
                  value={pass.confirmPassword}
                  onChange={(e) => setPass((p) => ({ ...p, confirmPassword: e.target.value }))}
                />
              </div>
              <div className="pfo-modal-foot">
                <button type="button" className="pfo-btn ghost" onClick={() => setShowPass(false)}>Batal</button>
                <button type="submit" className="pfo-btn" disabled={savingPass}>
                  {savingPass && <Loader2 size={15} className="animate-spin" />} Perbarui
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
