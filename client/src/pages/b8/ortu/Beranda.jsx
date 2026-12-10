import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  BarChart3,
  MessageSquare,
  ChevronRight,
  Check,
  RefreshCw
} from 'lucide-react';

import { presensiSiswaApi as api } from '../../../services/presensiSiswaApi';

// ==========================================
// KONFIGURASI
// ==========================================

const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April',
  'Mei', 'Juni', 'Juli', 'Agustus',
  'September', 'Oktober', 'November', 'Desember'
];

const BAR_COLORS = [
  '#10058F',
  '#1E3A8A',
  '#3154A5',
  '#5273BC',
  '#7792CE'
];

// ==========================================
// HELPER FORMAT DATA
// ==========================================

function parseDate(value) {
  if (!value) return null;

  const parts = String(value).slice(0, 10).split('-').map(Number);

  if (parts.length === 3 && parts.every(Number.isFinite) && parts[0] > 0) {
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatRange(from, to) {
  if (!from && !to) return 'Periode belum tersedia';

  const f = parseDate(from);
  const t = parseDate(to);

  if (!f || !t) return `${from ?? '-'} – ${to ?? '-'}`;

  if (
    f.getMonth() === t.getMonth() &&
    f.getFullYear() === t.getFullYear()
  ) {
    return `${f.getDate()}–${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
  }

  return `${f.getDate()} ${BULAN[f.getMonth()]} ${f.getFullYear()} – ${t.getDate()} ${BULAN[t.getMonth()]} ${t.getFullYear()}`;
}

function formatDecimal(value) {
  if (value === null || value === undefined || value === '') return '-';

  const number = Number(value);
  if (!Number.isFinite(number)) return '-';

  return number.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
}

// ==========================================
// KOMPONEN KARTU STATISTIK
// ==========================================

function StatCard({ icon: Icon, title, value, sub, to }) {
  return (
    <article className="ortu-stat">
      <div className="ortu-stat-top">
        <div className="ortu-stat-icon">
          <Icon size={25} strokeWidth={2.2} />
        </div>

        {to && (
          <Link
            to={to}
            className="ortu-stat-arrow"
            aria-label={`Lihat ${title}`}
          >
            <ChevronRight size={24} />
          </Link>
        )}
      </div>

      <p className="ortu-stat-title">{title}</p>

      <div className="ortu-stat-value-wrap">
        <span className="ortu-stat-value">{value}</span>
        {sub && <span className="ortu-stat-sub">{sub}</span>}
      </div>
    </article>
  );
}

// ==========================================
// CSS LANGSUNG DI JSX
// ==========================================

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;700&display=swap');

.ortu-dashboard {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --light: #EAF1FF;
  --bg: #F4F5FC;
  --text: #17243A;
  --muted: #64748B;
  --border: #DDE5F1;

  width: 100%;
  max-width: 1600px;
  min-width: 0;
  margin: 0 auto;
  padding: 22px;

  color: var(--text);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  line-height: 1.5;
}

.ortu-dashboard,
.ortu-dashboard * {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.ortu-dashboard :is(p, span, a, button, small, label, li, td, th) {
  font-size: max(18px, 1em);
}

.ortu-dashboard input,
.ortu-dashboard select,
.ortu-dashboard textarea {
  font-size: 18px;
  min-height: 46px;
}

.ortu-dashboard a {
  color: inherit;
  text-decoration: none;
}

.ortu-dashboard button {
  font-size: 18px;
  cursor: pointer;
}

.ortu-dashboard h1,
.ortu-dashboard h2,
.ortu-dashboard p {
  margin-top: 0;
}

/* HERO */

.ortu-hero {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 225px;
  padding: 32px 38px;
  margin-bottom: 22px;
  overflow: hidden;
  border-radius: 22px;
  background: linear-gradient(115deg, #10058F, #172C91 58%, #1765A2);
  color: white;
}

.ortu-hero-content {
  position: relative;
  z-index: 2;
  width: 67%;
  max-width: 740px;
}

.ortu-hero-label {
  display: block;
  margin-bottom: 8px;
  color: #E8EDFF;
  font-size: 20px;
}

.ortu-hero h1 {
  margin: 0 0 10px;
  color: white;
  font-size: 34px;
  font-weight: 700;
  line-height: 1.2;
}

.ortu-hero-content > p {
  max-width: 680px;
  margin-bottom: 17px;
  color: #EFF3FF;
  font-size: 18px;
}

.ortu-hero-img {
  position: absolute;
  right: 18px;
  bottom: 0;
  width: 31%;
  max-width: 300px;
  max-height: 96%;
  object-fit: contain;
  object-position: bottom;
}

.ortu-hero-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 17px;
  border: 1px solid rgba(255,255,255,.5);
  border-radius: 11px;
  background: rgba(255,255,255,.12);
  color: white !important;
  font-weight: 700;
}

.ortu-hero-link:hover {
  background: rgba(255,255,255,.25);
}

/* STATISTIK */

.ortu-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 24px;
}

.ortu-stat {
  min-width: 0;
  min-height: 180px;
  padding: 22px;
  background: white;
  border: 1px solid var(--border);
  border-radius: 19px;
  box-shadow: 0 5px 18px rgba(16,5,143,.045);
  transition: transform .2s, box-shadow .2s;
}

.ortu-stat:hover {
  transform: translateY(-2px);
  box-shadow: 0 9px 22px rgba(16,5,143,.08);
}

.ortu-stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 17px;
}

.ortu-stat-icon,
.ortu-stat-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  border-radius: 50%;
  color: var(--navy);
  background: var(--light);
}

.ortu-stat-arrow {
  border: 1px solid #D5DEFB;
}

.ortu-stat-arrow:hover {
  background: var(--navy);
  color: white;
}

.ortu-stat-title {
  margin-bottom: 9px;
  color: var(--muted);
  font-size: 18px;
}

.ortu-stat-value-wrap {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 7px 11px;
}

.ortu-stat-value {
  color: var(--navy);
  font-size: 31px;
  font-weight: 700;
}

.ortu-stat-sub {
  color: var(--muted);
  font-size: 18px;
}

/* CARD */

.ortu-card {
  width: 100%;
  min-width: 0;
  padding: 25px;
  margin-bottom: 24px;
  background: white;
  border: 1px solid var(--border);
  border-radius: 21px;
  box-shadow: 0 5px 20px rgba(16,5,143,.045);
}

.ortu-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 17px;
  margin-bottom: 22px;
}

.ortu-card-head h2 {
  margin: 0 0 6px;
  color: var(--dark);
  font-size: 25px;
  font-weight: 700;
}

.ortu-card-head p {
  margin: 0;
  color: var(--muted);
  font-size: 18px;
}

.ortu-more {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  color: var(--navy) !important;
  font-weight: 700;
}

.ortu-more:hover {
  color: #5273BC !important;
}

/* PRESENSI MINGGUAN */

.ortu-week {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px;
}

.ortu-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 0;
  min-height: 135px;
  padding: 16px 9px;
  background: white;
  border: 1px solid #E3EAF4;
  border-radius: 17px;
  box-shadow: 0 3px 12px rgba(16,5,143,.04);
  text-align: center;
}

.ortu-day-name {
  color: var(--muted);
  font-size: 18px;
}

.ortu-day-number {
  color: var(--dark);
  font-size: 27px;
  font-weight: 700;
}

.ortu-day-label {
  max-width: 100%;
  padding: 5px 9px;
  border-radius: 999px;
  color: var(--blue);
  background: var(--light);
  font-size: 18px;
  overflow-wrap: anywhere;
}

.ortu-day-label.empty {
  color: var(--muted);
  background: #F1F5F9;
}

.ortu-day.is-today {
  background: var(--navy);
  border-color: var(--navy);
  box-shadow: 0 6px 18px rgba(16,5,143,.18);
}

.ortu-day.is-today .ortu-day-name,
.ortu-day.is-today .ortu-day-number {
  color: white;
}

.ortu-day.is-today .ortu-day-label {
  color: white;
  background: rgba(255,255,255,.20);
}

/* CATATAN */

.ortu-note {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin-top: 20px;
  padding: 15px 18px;
  border-radius: 13px;
  background: var(--light);
  color: var(--blue);
}

.ortu-note svg {
  flex-shrink: 0;
  margin-top: 3px;
}

.ortu-note p {
  margin: 0;
  font-size: 18px;
}

.ortu-notice {
  margin-top: 15px;
  padding: 15px 18px;
  border: 1px solid #D2DEFA;
  border-radius: 13px;
  color: var(--blue);
  background: #F0F5FF;
  font-size: 18px;
}

.ortu-notice.warning {
  color: #9F3030;
  background: #FFF1F2;
  border-color: #FBD1D5;
}

/* NILAI */

.ortu-grades {
  display: flex;
  flex-direction: column;
  gap: 21px;
}

.ortu-grade-row {
  width: 100%;
  min-width: 0;
}

.ortu-grade-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 9px;
}

.ortu-grade-info span {
  color: var(--text);
  font-size: 18px;
}

.ortu-grade-info strong {
  flex-shrink: 0;
  color: var(--navy);
  font-size: 20px;
}

.ortu-bar-track {
  width: 100%;
  height: 13px;
  overflow: hidden;
  border-radius: 999px;
  background: #E8EDF7;
}

.ortu-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width .5s ease;
}

/* EMPTY STATE */

.ortu-empty {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 22px;
  border-radius: 14px;
  background: var(--bg);
  color: var(--muted);
}

.ortu-empty svg {
  flex-shrink: 0;
  color: var(--navy);
}

.ortu-empty p {
  margin: 0;
  font-size: 18px;
}

/* LOADING */

.ortu-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  min-height: 300px;
  padding: 22px;
  background: white;
  border: 1px solid var(--border);
  border-radius: 21px;
}

.ortu-loading p {
  margin: 0;
  color: var(--muted);
  font-size: 18px;
}

.ortu-loading-spinner {
  width: 46px;
  height: 46px;
  border: 5px solid var(--light);
  border-top-color: var(--navy);
  border-radius: 50%;
  animation: ortu-spin .8s linear infinite;
}

@keyframes ortu-spin {
  to { transform: rotate(360deg); }
}

/* ERROR */

.ortu-state-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 17px;
  min-height: 310px;
  padding: 29px;
  background: white;
  border: 1px solid var(--border);
  border-radius: 21px;
  text-align: center;
}

.ortu-state-card h2 {
  margin: 0;
  color: var(--dark);
  font-size: 25px;
}

.ortu-state-card p {
  max-width: 650px;
  margin: 0;
  color: var(--muted);
  font-size: 18px;
}

.ortu-state-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 66px;
  height: 66px;
  border-radius: 50%;
  background: var(--light);
  color: var(--navy);
}

.ortu-state-icon.error-icon {
  color: #B42318;
  background: #FFF1F2;
}

.ortu-primary-btn,
.ortu-retry-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 52px;
  padding: 11px 22px;
  border: none;
  border-radius: 12px;
  background: var(--navy);
  color: white !important;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.ortu-primary-btn:hover,
.ortu-retry-btn:hover {
  background: var(--blue);
}

/* TABLET */

@media (max-width: 1100px) {
  .ortu-dashboard {
    padding: 18px;
  }

  .ortu-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ortu-hero {
    min-height: 210px;
    padding: 28px;
  }

  .ortu-week {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

/* MOBILE */

@media (max-width: 640px) {
  .ortu-dashboard {
    padding: 12px 8px 27px;
  }

  .ortu-hero {
    flex-direction: column;
    align-items: flex-start;
    min-height: 0;
    padding: 23px 20px 0;
    margin-bottom: 18px;
    border-radius: 19px;
  }

  .ortu-hero-content {
    width: 100%;
    max-width: 100%;
    padding-bottom: 16px;
  }

  .ortu-hero-label {
    font-size: 18px;
  }

  .ortu-hero h1 {
    font-size: 29px;
  }

  .ortu-hero-content > p {
    font-size: 18px;
  }

  .ortu-hero-img {
    position: relative;
    right: auto;
    bottom: auto;
    align-self: flex-end;
    width: 150px;
    max-width: 60%;
    max-height: 165px;
    margin-top: -9px;
  }

  .ortu-stats {
    grid-template-columns: 1fr;
    gap: 13px;
    margin-bottom: 18px;
  }

  .ortu-stat {
    min-height: 0;
    padding: 20px;
  }

  .ortu-stat-top {
    margin-bottom: 13px;
  }

  .ortu-stat-value {
    font-size: 29px;
  }

  .ortu-card {
    padding: 18px 15px;
    margin-bottom: 18px;
    border-radius: 18px;
  }

  .ortu-card-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
    margin-bottom: 18px;
  }

  .ortu-card-head h2 {
    font-size: 23px;
  }

  .ortu-week {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
  }

  .ortu-day {
    min-height: 115px;
    padding: 13px 8px;
  }

  .ortu-day-number {
    font-size: 25px;
  }

  .ortu-note,
  .ortu-empty {
    align-items: flex-start;
    padding: 15px;
  }

  .ortu-state-card {
    padding: 23px 16px;
  }
}

/* MOBILE KECIL */

@media (max-width: 375px) {
  .ortu-dashboard {
    padding: 11px 5px 24px;
  }

  .ortu-hero {
    padding: 20px 15px 0;
  }

  .ortu-hero h1 {
    font-size: 27px;
  }

  .ortu-stat {
    padding: 17px;
  }

  .ortu-card {
    padding: 17px 12px;
  }

  .ortu-week {
    gap: 8px;
  }

  .ortu-day {
    padding: 12px 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ortu-loading-spinner {
    animation: none;
  }

  .ortu-stat,
  .ortu-bar-fill {
    transition: none;
  }
}
`;

// ==========================================
// WRAPPER DASHBOARD
// ==========================================

function DashboardShell({ children }) {
  return (
    <>
      <style>{styles}</style>
      <main className="ortu-dashboard">
        {children}
      </main>
    </>
  );
}

// ==========================================
// KOMPONEN LOADING
// ==========================================

function LoadingDashboard() {
  return (
    <DashboardShell>
      <div className="ortu-loading">
        <div className="ortu-loading-spinner" />
        <p>Memuat informasi dashboard...</p>
      </div>
    </DashboardShell>
  );
}

// ==========================================
// KOMPONEN ERROR
// ==========================================

function ErrorDashboard({ message, onRetry }) {
  return (
    <DashboardShell>
      <section className="ortu-state-card">
        <div className="ortu-state-icon error-icon">!</div>

        <h2>Gagal Memuat Dashboard</h2>

        <p>{message}</p>

        <button
          type="button"
          className="ortu-retry-btn"
          onClick={onRetry}
        >
          <RefreshCw size={22} />
          Coba Lagi
        </button>
      </section>
    </DashboardShell>
  );
}

// ==========================================
// HALAMAN BERANDA ORANG TUA
// ==========================================

export default function Beranda() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    setData(null);
    setError('');

    api.getParentDashboard()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) {
          setError(
            err.message || 'Gagal mengambil data dashboard.'
          );
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setReloadKey((previous) => previous + 1);
  };

  if (error) {
    return (
      <ErrorDashboard
        message={error}
        onRetry={handleRetry}
      />
    );
  }

  if (!data) {
    return <LoadingDashboard />;
  }

  // ========================================
  // BELUM ADA ANAK DIPILIH
  // ========================================

  if (!data.selected) {
    return (
      <DashboardShell>
        <section className="ortu-state-card">
          <div className="ortu-state-icon">
            <CalendarDays size={32} />
          </div>

          <h2>Belum Ada Anak Dipilih</h2>

          <p>
            {data.message ||
              'Silakan pilih anak terlebih dahulu untuk melihat perkembangan akademiknya.'}
          </p>

          <Link
            to="/ortu/anak"
            className="ortu-primary-btn"
          >
            Pilih Anak
            <ChevronRight size={22} />
          </Link>
        </section>
      </DashboardShell>
    );
  }

  // ========================================
  // DATA BACKEND
  // ========================================

  const {
    attendance,
    children: linkedChildren,
    grades,
    notifications,
    parent
  } = data;

  const children = Array.isArray(linkedChildren)
    ? linkedChildren
    : [];

  const summary = attendance?.summary;

  const hasAttendance =
    !attendance?.message && !!summary;

  const week = Array.isArray(attendance?.week)
    ? attendance.week
    : [];

  const gradeItems =
    grades?.available && Array.isArray(grades?.items)
      ? grades.items
      : [];

  const gradeAverage =
    grades?.average != null
      ? Number(grades.average)
      : gradeItems.length > 0
        ? gradeItems.reduce(
            (total, grade) =>
              total + (Number(grade.score) || 0),
            0
          ) / gradeItems.length
        : null;

  const gradeDelta = grades?.delta;

  const attendanceUrl = '/ortu/presensi';
  const gradesUrl = '/ortu/nilai';
  const messagesUrl = '/ortu/pesan';

  // ========================================
  // TAMPILAN
  // ========================================

  return (
    <DashboardShell>

      {/* BANNER SELAMAT DATANG */}

      <section className="ortu-hero">
        <div className="ortu-hero-content">

          <span className="ortu-hero-label">
            Selamat Datang
          </span>

          <h1>
            {parent?.name || 'Orang Tua'}
          </h1>

          <p>
            Pantau perkembangan anak Anda secara real-time
            dengan mudah dan cepat.
          </p>

          {children.length > 1 && (
            <Link
              to="/ortu/anak"
              className="ortu-hero-link"
            >
              Ganti Anak
              <ChevronRight size={22} />
            </Link>
          )}
        </div>

        <img
          className="ortu-hero-img"
          src="/images/ortu-hero.png"
          alt=""
          aria-hidden="true"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      </section>

      {/* RINGKASAN STATISTIK */}

      <section className="ortu-stats">

        <StatCard
          icon={CalendarDays}
          title="Kehadiran Bulan Ini"
          value={
            hasAttendance
              ? `${summary.percent}%`
              : '-'
          }
          sub={
            hasAttendance
              ? `${summary.hadir_days} dari ${summary.recorded_days} hari`
              : 'Belum ada data'
          }
          to={attendanceUrl}
        />

        <StatCard
          icon={BarChart3}
          title="Rata-rata Nilai"
          value={
            gradeAverage !== null &&
            Number.isFinite(gradeAverage)
              ? formatDecimal(gradeAverage)
              : '-'
          }
          sub={
            gradeDelta !== undefined &&
            gradeDelta !== null
              ? `${Number(gradeDelta) >= 0 ? 'Naik' : 'Turun'} ${formatDecimal(Math.abs(Number(gradeDelta)))} poin`
              : 'Belum ada data'
          }
          to={gradesUrl}
        />

        <StatCard
          icon={MessageSquare}
          title="Pesan Belum Dibaca"
          value={notifications?.unreadCount ?? 0}
          sub={`dari ${notifications?.teacherCount ?? 0} guru`}
          to={messagesUrl}
        />

      </section>

      {/* PRESENSI MINGGU INI */}

      <section className="ortu-card">

        <div className="ortu-card-head">
          <div>
            <h2>Presensi Minggu Ini</h2>

            <p>
              {formatRange(
                attendance?.week_period?.from,
                attendance?.week_period?.to
              )}
            </p>
          </div>

          <Link
            to={attendanceUrl}
            className="ortu-more"
          >
            Selengkapnya
            <ChevronRight size={22} />
          </Link>
        </div>

        {week.length > 0 ? (
          <div className="ortu-week">

            {week.map((day, index) => {
              const parsed = parseDate(day.date);

              const weekday =
                day.weekday != null
                  ? Number(day.weekday)
                  : parsed?.getDay();

              const dayNumber =
                day.day ?? parsed?.getDate() ?? '-';

              return (
                <article
                  key={day.date ?? index}
                  className={`ortu-day ${
                    day.is_today ? 'is-today' : ''
                  }`}
                >
                  <span className="ortu-day-name">
                    {HARI[weekday] ?? '-'}
                  </span>

                  <strong className="ortu-day-number">
                    {dayNumber}
                  </strong>

                  <span
                    className={`ortu-day-label ${
                      day.label ? '' : 'empty'
                    }`}
                  >
                    {day.label ?? '-'}
                  </span>
                </article>
              );
            })}

          </div>
        ) : (
          <div className="ortu-empty">
            <CalendarDays size={28} />
            <p>Belum ada data presensi minggu ini.</p>
          </div>
        )}

        {attendance?.today_note && (
          <div className="ortu-note">
            <Check size={23} />
            <p>{attendance.today_note}</p>
          </div>
        )}

        {attendance?.subjects_notice?.message && (
          <div
            className={`ortu-notice ${
              attendance.subjects_notice.ok
                ? 'success'
                : 'warning'
            }`}
          >
            {attendance.subjects_notice.message}
          </div>
        )}

      </section>

      {/* NILAI TERBARU */}

      <section className="ortu-card">

        <div className="ortu-card-head">
          <div>
            <h2>Nilai Terbaru</h2>
            <p>Rata-rata penilaian bulan ini</p>
          </div>

          <Link
            to={gradesUrl}
            className="ortu-more"
          >
            Selengkapnya
            <ChevronRight size={22} />
          </Link>
        </div>

        {gradeItems.length === 0 ? (
          <div className="ortu-empty">
            <BarChart3 size={28} />
            <p>
              {grades?.message ?? 'Belum ada data nilai.'}
            </p>
          </div>
        ) : (
          <div className="ortu-grades">

            {gradeItems.map((grade, index) => {
              const score = Number(grade.score) || 0;

              const progress = Math.min(
                100,
                Math.max(0, score)
              );

              return (
                <div
                  key={`${grade.subject ?? 'subject'}-${index}`}
                  className="ortu-grade-row"
                >
                  <div className="ortu-grade-info">
                    <span>
                      {grade.subject ||
                        `Mata Pelajaran ${index + 1}`}
                    </span>

                    <strong>
                      {grade.score ?? '-'}
                    </strong>
                  </div>

                  <div className="ortu-bar-track">
                    <div
                      className="ortu-bar-fill"
                      style={{
                        width: `${progress}%`,
                        backgroundColor:
                          BAR_COLORS[index % BAR_COLORS.length]
                      }}
                    />
                  </div>
                </div>
              );
            })}

          </div>
        )}

      </section>

    </DashboardShell>
  );
}