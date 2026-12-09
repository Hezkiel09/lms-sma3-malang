
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  AlertCircle,
  CalendarDays,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  TriangleAlert,
  Info,
  X
} from 'lucide-react';

import PresensiTabs from '../../../components/PresensiTabs';
import { presensiSiswaApi } from '../../../services/presensiSiswaApi';

// ==========================================
// KONFIGURASI
// ==========================================

const DAYS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];

const STATUS = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alpha: 'Alfa',
  alfa: 'Alfa',
  dispensasi: 'Dispensasi',
  bolos: 'Tidak Mengikuti Mapel',
  tidak_mengikuti_mapel: 'Tidak Mengikuti Mapel',
  tidak_hadir_mapel: 'Tidak Mengikuti Mapel'
};

function normalizeStatus(value) {
  const status = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace('alpha', 'alfa');

  return [
    'bolos',
    'tidak_mengikuti',
    'tidak_mengikuti_mapel',
    'tidak_hadir_mapel',
    'tidak_masuk_mapel',
    'mangkir_mapel'
  ].includes(status)
    ? 'tidak_mengikuti_mapel'
    : status;
}

function isSkipped(status) {
  return normalizeStatus(status) === 'tidak_mengikuti_mapel';
}

function fmt(value) {
  if (value == null || value === '') return '-';

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString('id-ID', {
        maximumFractionDigits: 1
      })
    : '-';
}

function pct(value) {
  const result = fmt(value);
  return result === '-' ? '-' : `${result}%`;
}

function currentMonth() {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`;
}

function validMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value || '');
}

function monthLabel(month) {
  if (!validMonth(month)) return '-';

  const [year, number] = month.split('-').map(Number);

  return new Date(year, number - 1, 1).toLocaleDateString(
    'id-ID',
    {
      month: 'long',
      year: 'numeric'
    }
  );
}

function shiftMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  const date = new Date(year, number - 1 + delta, 1);

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, '0')}`;
}

function formatDate(value) {
  if (!value) return '-';

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00Z`);

  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

// ==========================================
// CSS
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');

.siswa-presensi {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --muted: #52627A;
  --light: #EAF1FF;
  --border: #DFE5F1;
  --danger: #B42318;

  width: 100%;
  min-width: 0;
  padding: 16px 0 34px;
  color: var(--dark);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  line-height: 1.5;
}

.siswa-presensi *,
.siswa-presensi *::before,
.siswa-presensi *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.siswa-presensi p,
.siswa-presensi span,
.siswa-presensi a,
.siswa-presensi button,
.siswa-presensi th,
.siswa-presensi td,
.siswa-presensi input,
.siswa-presensi textarea,
.siswa-presensi select {
  font-size: 18px;
}

.siswa-presensi h1,
.siswa-presensi h2,
.siswa-presensi h3,
.siswa-presensi strong,
.siswa-presensi b,
.siswa-presensi th {
  font-weight: 700;
}

.siswa-presensi button {
  cursor: pointer;
}

.siswa-presensi .tabs .tab {
  font-size: 18px;
}

.siswa-presensi a {
  text-decoration: none;
}

/* HEADER */

.siswa-presensi .page-title {
  margin: 0 0 8px;
  color: var(--dark);
  font-size: 28px;
  line-height: 1.3;
}

.siswa-presensi .page-subtitle {
  margin: 0 0 24px;
  color: var(--muted);
}

/* SUMMARY */

.siswa-presensi .stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.siswa-presensi .stat {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 175px;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: #FFFFFF;
  box-shadow: 0 4px 16px rgba(16,5,143,.045);
}

.siswa-presensi .stat-icon,
.siswa-presensi .subject-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 47px;
  height: 47px;
  flex-shrink: 0;
  margin-bottom: 13px;
  border-radius: 13px;
  background: var(--light);
  color: var(--navy);
}

.siswa-presensi .stat-label {
  margin: 0 0 8px;
  color: var(--muted);
}

.siswa-presensi .stat-value {
  display: block;
  margin-bottom: 7px;
  color: var(--navy);
  font-size: 28px;
  line-height: 1.3;
}

.siswa-presensi .stat-desc {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.siswa-presensi .stat-desc.warning {
  color: var(--danger);
}

/* PANEL */

.siswa-presensi .panel {
  width: 100%;
  min-width: 0;
  padding: 24px;
  margin-bottom: 24px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.siswa-presensi .panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: 22px;
}

.siswa-presensi .panel-header h2 {
  margin: 0 0 7px;
  color: var(--dark);
  font-size: 22px;
}

.siswa-presensi .panel-header p {
  margin: 0;
  color: var(--muted);
}

/* MONTH */

.siswa-presensi .month-nav {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 4px 7px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: #FFFFFF;
}

.siswa-presensi .month-nav button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--navy);
}

.siswa-presensi .month-nav button:hover {
  background: var(--light);
}

.siswa-presensi .month-nav strong {
  min-width: 155px;
  color: var(--dark);
  text-align: center;
}

/* CALENDAR */

.siswa-presensi .weekdays,
.siswa-presensi .calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
}

.siswa-presensi .weekdays {
  margin-bottom: 8px;
  border-radius: 10px;
  background: var(--light);
}

.siswa-presensi .weekdays div {
  padding: 13px 5px;
  color: var(--dark);
  font-weight: 700;
  text-align: center;
}

.siswa-presensi .calendar-grid {
  gap: 7px;
}

.siswa-presensi .calendar-day {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
  min-height: 105px;
  padding: 11px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #FFFFFF;
  color: var(--dark);
  text-align: left;
}

.siswa-presensi button.calendar-day {
  width: 100%;
}

.siswa-presensi .calendar-day.blank {
  border: none;
  background: transparent;
}

.siswa-presensi .calendar-day.weekend {
  background: #F5F7FC;
}

.siswa-presensi .calendar-day.selected {
  border: 2px solid var(--navy);
  background: #EEF1FF;
}

.siswa-presensi button.calendar-day:hover {
  border-color: #A5B4FC;
  background: #F0F4FF;
}

.siswa-presensi .day-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  color: var(--dark);
  font-weight: 700;
}

.siswa-presensi .day-number.today {
  border-radius: 50%;
  background: var(--navy);
  color: #FFFFFF;
}

/* STATUS */

.siswa-presensi .status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  min-height: 35px;
  padding: 6px 10px;
  border-radius: 9px;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.siswa-presensi .calendar-day .status {
  width: 100%;
}

.siswa-presensi .status-hadir {
  background: #E8EDFF;
  color: var(--navy);
}

.siswa-presensi .status-izin {
  background: #FFF3D9;
  color: #925400;
}

.siswa-presensi .status-sakit {
  background: #E3EDFF;
  color: #1E40AF;
}

.siswa-presensi .status-alfa,
.siswa-presensi .status-alpha {
  background: #FEEBEC;
  color: var(--danger);
}

.siswa-presensi .status-dispensasi {
  background: #EBEDFF;
  color: #3730A3;
}

.siswa-presensi .status-tidak_mengikuti_mapel {
  background: #FFF3DF;
  color: #925400;
  border: 1px solid #F3D7A8;
}

.siswa-presensi .status-empty {
  background: #F1F5F9;
  color: var(--muted);
}

/* LEGEND */

.siswa-presensi .legend {
  display: flex;
  flex-wrap: wrap;
  gap: 13px 22px;
  margin-top: 20px;
  padding-top: 17px;
  border-top: 1px solid var(--border);
}

.siswa-presensi .legend span {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--muted);
}

.siswa-presensi .legend i {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  border-radius: 5px;
}

.siswa-presensi .legend .hadir {
  background: #DCE5FF;
}

.siswa-presensi .legend .izin {
  background: #FDE5B7;
}

.siswa-presensi .legend .sakit {
  background: #C9DBFF;
}

.siswa-presensi .legend .alfa {
  background: #ECA9B0;
}

.siswa-presensi .legend .dispensasi {
  background: #DCD9FF;
}

.siswa-presensi .legend .bolos {
  background: #F3D7A8;
}

.siswa-presensi .legend .weekend {
  background: #E5E9F3;
}

/* DETAIL TANGGAL */

.siswa-presensi .day-detail {
  margin-top: 20px;
  padding: 19px;
  border: 1px solid #D9E1F7;
  border-radius: 15px;
  background: #F6F8FF;
}

.siswa-presensi .detail-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.siswa-presensi .detail-heading h3 {
  margin: 0;
  font-size: 18px;
}

.siswa-presensi .detail-heading button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: none;
  border-radius: 50%;
  background: var(--light);
  color: var(--navy);
}

.siswa-presensi .day-detail > p {
  margin: 12px 0;
  color: var(--muted);
}

.siswa-presensi .attention {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 12px 0 16px;
  padding: 13px 15px;
  border: 1px solid #F3D7A8;
  border-radius: 11px;
  background: #FFF8EC;
  color: #805000;
}

.siswa-presensi .attention svg {
  flex-shrink: 0;
}

.siswa-presensi .detail-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 13px 0;
  border-top: 1px solid #DDE4F5;
}

/* TABLE */

.siswa-presensi .table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 15px;
}

.siswa-presensi .subject-table {
  width: 100%;
  min-width: 950px;
  border-collapse: separate;
  border-spacing: 0;
}

.siswa-presensi .subject-table th {
  padding: 17px 14px;
  background: var(--light);
  border-bottom: 1px solid var(--border);
  color: var(--dark);
  text-align: left;
}

.siswa-presensi .subject-table td {
  padding: 18px 14px;
  border-bottom: 1px solid #E9EDF4;
  vertical-align: middle;
}

.siswa-presensi .subject-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.siswa-presensi .subject-table tbody tr:last-child td {
  border-bottom: none;
}

.siswa-presensi .subject-info {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.siswa-presensi .subject-icon {
  width: 44px;
  height: 44px;
  margin: 0;
}

.siswa-presensi .subject-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  min-width: 0;
}

.siswa-presensi .subject-details strong {
  color: var(--dark);
  overflow-wrap: anywhere;
}

.siswa-presensi .subject-details small {
  color: var(--muted);
  font-size: 18px;
}

.siswa-presensi .subject-details a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  color: var(--navy);
  font-weight: 700;
}

.siswa-presensi .subject-details a:hover {
  text-decoration: underline;
}

.siswa-presensi .count {
  font-weight: 700;
  text-align: center;
}

.siswa-presensi .count.hadir {
  color: #15803D;
}

.siswa-presensi .count.izin {
  color: #A16207;
}

.siswa-presensi .count.sakit {
  color: #1D4ED8;
}

.siswa-presensi .count.alfa {
  color: #B91C1C;
}

.siswa-presensi .count.bolos {
  color: #925400;
}

/* PROGRESS */

.siswa-presensi .attendance-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 9px;
}

.siswa-presensi .attendance-top strong {
  color: var(--navy);
  font-size: 18px;
}

.siswa-presensi .attendance-top span {
  color: var(--muted);
}

.siswa-presensi .attendance-top .low {
  color: var(--danger);
}

.siswa-presensi .progress {
  width: 100%;
  height: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: #E7ECF7;
}

.siswa-presensi .progress > div {
  height: 100%;
  border-radius: inherit;
  background: var(--navy);
}

.siswa-presensi .progress > div.low {
  background: #C2414E;
}

/* NOTICE */

.siswa-presensi .notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 20px;
  padding: 16px 18px;
  border: 1px solid #D5DFFA;
  border-radius: 13px;
  background: #EAF1FF;
  color: #1E3A8A;
}

.siswa-presensi .notice.warning {
  border-color: #FECDD3;
  background: #FFF1F2;
  color: var(--danger);
}

.siswa-presensi .notice svg {
  flex-shrink: 0;
}

/* EMPTY STATE */

.siswa-presensi .empty {
  padding: 25px;
  border: 1px dashed #CBD5E1;
  border-radius: 13px;
  color: var(--muted);
  text-align: center;
}

.siswa-presensi .state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  min-height: 220px;
  padding: 25px;
  border: 1px solid var(--border);
  border-radius: 17px;
  background: #FFFFFF;
  text-align: center;
}

.siswa-presensi .state h2 {
  margin: 0;
  font-size: 22px;
}

.siswa-presensi .state p {
  margin: 0;
  color: var(--muted);
}

.siswa-presensi .error {
  color: var(--danger) !important;
}

.siswa-presensi .retry {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 48px;
  padding: 10px 18px;
  border: none;
  border-radius: 11px;
  background: var(--navy);
  color: #FFFFFF;
  font-weight: 700;
}

/* RESPONSIVE */

@media (max-width: 1200px) {
  .siswa-presensi .stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 850px) {
  .siswa-presensi .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .siswa-presensi {
    padding: 12px 0 28px;
  }

  .siswa-presensi .page-title {
    font-size: 26px;
  }

  .siswa-presensi .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
  }

  .siswa-presensi .stat {
    min-height: 155px;
    padding: 14px;
  }

  .siswa-presensi .stat-value {
    font-size: 24px;
  }

  .siswa-presensi .panel {
    padding: 17px 13px;
  }

  .siswa-presensi .panel-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .siswa-presensi .month-nav {
    width: 100%;
    justify-content: space-between;
  }

  .siswa-presensi .calendar-grid {
    gap: 4px;
  }

  .siswa-presensi .calendar-day {
    min-height: 76px;
    padding: 5px 3px;
    gap: 5px;
  }

  .siswa-presensi .day-number {
    width: 28px;
    height: 28px;
  }

  .siswa-presensi .calendar-day .status {
    padding: 4px 2px;
    font-size: 18px;
  }

  .siswa-presensi .weekdays div {
    padding: 9px 1px;
  }

  .siswa-presensi .detail-item {
    align-items: flex-start;
  }
}

@media (max-width: 375px) {
  .siswa-presensi .stats {
    gap: 8px;
  }

  .siswa-presensi .stat {
    padding: 11px;
  }

  .siswa-presensi .panel {
    padding: 14px 10px;
  }

  .siswa-presensi .calendar-day {
    min-height: 68px;
  }
}
`;

// ==========================================
// NAVIGASI BULAN
// ==========================================

function MonthNav({ month, onPrevious, onNext }) {
  return (
    <div className="month-nav">
      <button
        type="button"
        aria-label="Bulan sebelumnya"
        onClick={onPrevious}
      >
        <ChevronLeft size={23} />
      </button>

      <strong>{monthLabel(month)}</strong>

      <button
        type="button"
        aria-label="Bulan berikutnya"
        onClick={onNext}
      >
        <ChevronRight size={23} />
      </button>
    </div>
  );
}

// ==========================================
// KARTU STATISTIK
// ==========================================

function StatCard({ icon: Icon, title, value, description, warning }) {
  return (
    <article className="stat">
      <span className="stat-icon">
        <Icon size={25} />
      </span>

      <p className="stat-label">{title}</p>

      <strong className="stat-value">{value}</strong>

      <p className={`stat-desc ${warning ? 'warning' : ''}`}>
        {description}
      </p>
    </article>
  );
}

function AttendanceSummary({ summary = {} }) {
  const cards = [
    {
      icon: BarChart3,
      title: 'Persentase Hadir',
      value: pct(summary.percent),
      description: summary.level || 'Kehadiran tercatat',
      warning: /perlu|kurang|rendah/i.test(
        String(summary.level || '')
      )
    },
    {
      icon: CheckCircle2,
      title: 'Hadir',
      value: fmt(summary.hadir_days),
      description: 'Hari'
    },
    {
      icon: ClipboardList,
      title: 'Izin & Sakit',
      value: fmt(summary.izin_sakit_days),
      description: 'Hari'
    },
    {
      icon: AlertCircle,
      title: 'Alfa',
      value: fmt(summary.alpha_days),
      description: 'Hari'
    }
  ];

  const dispensasi =
    summary.dispensasi_days ??
    summary.dispensation_days ??
    summary.dispensasi;

  if (dispensasi != null) {
    cards.push({
      icon: CalendarDays,
      title: 'Dispensasi',
      value: fmt(dispensasi),
      description: 'Hari'
    });
  }

  if ((summary.bolos_days ?? 0) > 0) {
    cards.push({
      icon: BookOpen,
      title: 'Tidak Mengikuti Mapel',
      value: fmt(summary.bolos_days),
      description: 'Catatan'
    });
  }

  return (
    <section className="stats">
      {cards.map((card) => (
        <StatCard key={card.title} {...card} />
      ))}
    </section>
  );
}

// ==========================================
// BADGE STATUS
// ==========================================

function StatusTag({ status, label }) {
  const key = normalizeStatus(status);

  return (
    <span className={`status status-${key || 'empty'}`}>
      {label || STATUS[key] || status || '-'}
    </span>
  );
}

// ==========================================
// KALENDER PRESENSI
// ==========================================

function AttendanceCalendar({ data, month, monthNav }) {
  const [selectedDate, setSelectedDate] = useState(null);

  useEffect(() => {
    setSelectedDate(null);
  }, [month]);

  const days = Array.isArray(data?.days) ? data.days : [];

  const [year, monthNumber] = month.split('-').map(Number);

  const totalDays = new Date(year, monthNumber, 0).getDate();

  const firstWeekday = new Date(
    year,
    monthNumber - 1,
    1
  ).getDay();

  const blanks = (firstWeekday + 6) % 7;

  const dayMap = new Map(
    days.map((day) => [
      String(day.date).slice(0, 10),
      day
    ])
  );

  const selectedDay = days.find(
    (day) => String(day.date).slice(0, 10) === selectedDate
  );

  const hasSkipped = (day) =>
    Array.isArray(day?.items) &&
    day.items.some((item) => isSkipped(item.status));

  return (
    <section className="panel">

      <div className="panel-header">
        <div>
          <h2>Kalender Presensi</h2>
          <p>
            Pantau kehadiran sekolah dan mata pelajaran yang tidak diikuti.
          </p>
        </div>

        {monthNav}
      </div>

      <div className="weekdays">
        {DAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="calendar-grid">

        {Array.from({ length: blanks }, (_, index) => (
          <div
            key={`blank-${index}`}
            className="calendar-day blank"
          />
        ))}

        {Array.from({ length: totalDays }, (_, index) => {
          const dayNumber = index + 1;

          const date = `${month}-${String(dayNumber).padStart(2, '0')}`;

          const day = dayMap.get(date);

          const weekday = new Date(
            year,
            monthNumber - 1,
            dayNumber
          ).getDay();

          const isWeekend =
            day?.is_weekend ?? (weekday === 0 || weekday === 6);

          const selected = selectedDate === date;
          const status = normalizeStatus(day?.status);
          const skipped = hasSkipped(day);

          const className = [
            'calendar-day',
            isWeekend ? 'weekend' : '',
            selected ? 'selected' : ''
          ].filter(Boolean).join(' ');

          const content = (
            <>
              <span className={`day-number ${day?.is_today ? 'today' : ''}`}>
                {dayNumber}
              </span>

              {day?.status && (
                <StatusTag
                  status={status}
                  label={day.label}
                />
              )}

              {skipped && status !== 'tidak_mengikuti_mapel' && (
                <StatusTag
                  status="tidak_mengikuti_mapel"
                  label="Ada kelas terlewat"
                />
              )}
            </>
          );

          if ((day?.status || skipped) && !isWeekend) {
            return (
              <button
                type="button"
                key={date}
                className={className}
                aria-pressed={selected}
                aria-label={`${formatDate(date)}: ${
                  day.label || STATUS[status] || status
                }`}
                onClick={() =>
                  setSelectedDate(selected ? null : date)
                }
              >
                {content}
              </button>
            );
          }

          return (
            <div key={date} className={className}>
              {content}
            </div>
          );
        })}

      </div>

      {days.length === 0 && (
        <p className="empty">
          Belum ada catatan presensi pada bulan ini.
        </p>
      )}

      {/* LEGENDA */}

      <div className="legend">
        {[
          ['hadir', 'Hadir'],
          ['izin', 'Izin'],
          ['sakit', 'Sakit'],
          ['alfa', 'Alfa'],
          ['dispensasi', 'Dispensasi'],
          ['bolos', 'Tidak Mengikuti Mapel'],
          ['weekend', 'Akhir pekan']
        ].map(([key, label]) => (
          <span key={key}>
            <i className={key} />
            {label}
          </span>
        ))}
      </div>

      {/* DETAIL TANGGAL */}

      {selectedDay && (
        <div className="day-detail">

          <div className="detail-heading">
            <h3>{formatDate(selectedDay.date)}</h3>

            <button
              type="button"
              aria-label="Tutup detail tanggal"
              onClick={() => setSelectedDate(null)}
            >
              <X size={22} />
            </button>
          </div>

          <p>
            Status kehadiran sekolah:{' '}
            <strong>
              {selectedDay.label ||
                STATUS[normalizeStatus(selectedDay.status)] ||
                '-'}
            </strong>
          </p>

          {hasSkipped(selectedDay) && (
            <div className="attention">
              <Info size={21} />
              <span>
                Kamu tercatat hadir di sekolah, tetapi terdapat
                mata pelajaran yang tidak diikuti pada tanggal ini.
              </span>
            </div>
          )}

          {Array.isArray(selectedDay.items) &&
            selectedDay.items.map((item, index) => (
              <div
                className="detail-item"
                key={`${item.subject}-${index}`}
              >
                <span>{item.subject}</span>
                <StatusTag status={item.status} />
              </div>
            ))}

        </div>
      )}

    </section>
  );
}

// ==========================================
// TABEL PRESENSI MATA PELAJARAN
// ==========================================

function SubjectTable({ subjects, basePath }) {
  return (
    <div className="table-wrap">

      <table className="subject-table">

        <thead>
          <tr>
            <th>Mata Pelajaran</th>
            <th>Hadir</th>
            <th>Izin</th>
            <th>Sakit</th>
            <th>Alfa</th>
            <th>Tidak Mengikuti Mapel</th>
            <th>Kehadiran</th>
          </tr>
        </thead>

        <tbody>
          {subjects.map((item, index) => {
            const subject = item.subject ?? {};

            const subjectId = subject.id ?? item.subject_id;

            const percentNumber = Number(item.percent);

            const progress = Number.isFinite(percentNumber)
              ? Math.min(100, Math.max(0, percentNumber))
              : 0;

            const warning = item.below_threshold === true;

            const skippedCount =
              item.tidak_mengikuti_mapel ??
              item.tidak_mengikuti ??
              item.tidak_hadir_mapel ??
              item.bolos ??
              item.bolos_count ??
              0;

            return (
              <tr key={subjectId ?? index}>

                <td>
                  <div className="subject-info">

                    <span className="subject-icon">
                      <BookOpen size={24} />
                    </span>

                    <div className="subject-details">

                      <strong>
                        {subject.name ??
                          item.subject_name ??
                          'Mata Pelajaran'}
                      </strong>

                      <small>
                        {item.teacher?.name ??
                          item.teacher_name ??
                          '-'}
                      </small>

                      {subjectId != null && (
                        <Link to={`${basePath}/riwayat/${subjectId}`}>
                          Lihat detail
                          <ChevronRight size={19} />
                        </Link>
                      )}

                    </div>
                  </div>
                </td>

                <td className="count hadir">
                  {fmt(item.hadir)}
                </td>

                <td className="count izin">
                  {fmt(item.izin)}
                </td>

                <td className="count sakit">
                  {fmt(item.sakit)}
                </td>

                <td className="count alfa">
                  {fmt(item.alpha)}
                </td>

                <td className="count bolos">
                  {fmt(skippedCount)}
                </td>

                <td>
                  <div className="attendance-top">
                    <strong className={warning ? 'low' : ''}>
                      {pct(item.percent)}
                    </strong>

                    <span className={warning ? 'low' : ''}>
                      {item.level || ''}
                    </span>
                  </div>

                  <div className="progress">
                    <div
                      className={warning ? 'low' : ''}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </td>

              </tr>
            );
          })}
        </tbody>

      </table>

    </div>
  );
}

// ==========================================
// HALAMAN UTAMA SISWA
// ==========================================

export default function Riwayat({
  basePath = '/siswa/presensi'
}) {
  const [month, setMonth] = useState(currentMonth);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // ==========================================
  // AMBIL DATA PRESENSI
  // ==========================================

  useEffect(() => {
    let active = true;

    async function loadPresensi() {
      setLoading(true);
      setError('');

      try {
        const result = await presensiSiswaApi.getOverview({
          month
        });

        if (active) {
          setData(result);
        }

      } catch (err) {
        if (active) {
          setData(null);
          setError(
            err.message || 'Gagal mengambil data presensi.'
          );
        }

      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPresensi();

    return () => {
      active = false;
    };
  }, [month, reload]);

  // ==========================================
  // NAVIGASI BULAN
  // ==========================================

  const changeMonth = (difference) => {
    setMonth((previous) => shiftMonth(previous, difference));
  };

  const monthNav = (
    <MonthNav
      month={month}
      onPrevious={() => changeMonth(-1)}
      onNext={() => changeMonth(1)}
    />
  );

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <div className="siswa-presensi">
        <style>{css}</style>

        <div className="state">
          <CalendarDays size={35} color="#10058F" />
          <h2>Memuat Data Presensi</h2>
          <p>Mengambil informasi kehadiranmu...</p>
        </div>
      </div>
    );
  }

  // ==========================================
  // ERROR
  // ==========================================

  if (error) {
    return (
      <div className="siswa-presensi">
        <style>{css}</style>

        <div className="state">
          <TriangleAlert size={35} color="#B42318" />

          <h2>Gagal Memuat Presensi</h2>

          <p className="error">{error}</p>

          <button
            type="button"
            className="retry"
            onClick={() => setReload((value) => value + 1)}
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  // ==========================================
  // DATA KOSONG
  // ==========================================

  if (!data) {
    return (
      <div className="siswa-presensi">
        <style>{css}</style>

        <div className="state">
          <CalendarDays size={35} color="#10058F" />
          <p>Belum ada data presensi yang tersedia.</p>
        </div>
      </div>
    );
  }

  const subjects = Array.isArray(data.subjects)
    ? data.subjects
    : [];

  // ==========================================
  // RENDER HALAMAN
  // ==========================================

  return (
    <div className="siswa-presensi">

      <style>{css}</style>

      {/* HEADER */}

      <h1 className="page-title">
        Riwayat Presensi
      </h1>

      <p className="page-subtitle">
        Pantau kehadiranmu di sekolah dan setiap mata pelajaran
        secara berkala.
      </p>

      {/* TAB PRESENSI SISWA */}

      <PresensiTabs right={monthNav} />

      {/* RINGKASAN */}

      <AttendanceSummary summary={data.summary ?? {}} />

      {/* KALENDER */}

      <AttendanceCalendar
        data={data}
        month={month}
        monthNav={monthNav}
      />

      {/* REKAP MATA PELAJARAN */}

      <section className="panel">

        <div className="panel-header">
          <div>
            <h2>Presensi per Mata Pelajaran</h2>

            <p>
              Rekap kehadiran pada setiap mata pelajaran.
              Pilih mata pelajaran untuk melihat rincian setiap pertemuan.
            </p>
          </div>
        </div>

        {subjects.length > 0 ? (
          <SubjectTable
            subjects={subjects}
            basePath={basePath}
          />
        ) : (
          <div className="empty">
            <BookOpen
              size={30}
              color="#10058F"
              style={{ marginBottom: 10 }}
            />

            <p>
              Belum ada data presensi mata pelajaran pada bulan ini.
            </p>
          </div>
        )}

        {data.subjects_notice?.message && (
          <div
            className={`notice ${
              data.subjects_notice.ok === false ? 'warning' : ''
            }`}
          >
            {data.subjects_notice.ok === false
              ? <TriangleAlert size={23} />
              : <Info size={23} />
            }

            <span>{data.subjects_notice.message}</span>
          </div>
        )}

      </section>

    </div>
  );
}
