import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  AlertCircle,
  CalendarDays,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  TriangleAlert,
  Info,
  X
} from 'lucide-react';

import { presensiSiswaApi } from '../../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';

// ==========================================
// HELPERS
// ==========================================

const DAYS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];

const STATUS = {
  hadir: 'Hadir',
  izin: 'Izin',
  sakit: 'Sakit',
  alpha: 'Alfa',
  alfa: 'Alfa',
  dispensasi: 'Dispensasi',
  tidak_mengikuti_mapel: 'Tidak Mengikuti Mapel',
  bolos: 'Tidak Mengikuti Mapel',
  tidak_hadir_mapel: 'Tidak Mengikuti Mapel'
};

function getStudentId(value) {
  if (value == null) return null;

  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim() || null;
  }

  const id =
    value.student_id ??
    value.studentId ??
    value.student?.id ??
    value.id;

  return id == null ? null : String(id);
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

function getPeriod(month, type) {
  const [year, number] = month.split('-').map(Number);

  if (type === 'bulan') {
    const lastDay = new Date(year, number, 0).getDate();

    return {
      from: `${month}-01`,
      to: `${month}-${String(lastDay).padStart(2, '0')}`,
      label: `Bulan ${monthLabel(month)}`
    };
  }

  const academicStart = number >= 7 ? year : year - 1;

  if (type === 'ganjil') {
    return {
      from: `${academicStart}-07-01`,
      to: `${academicStart}-12-31`,
      label: `Semester Ganjil ${academicStart}/${academicStart + 1}`
    };
  }

  return {
    from: `${academicStart + 1}-01-01`,
    to: `${academicStart + 1}-06-30`,
    label: `Semester Genap ${academicStart}/${academicStart + 1}`
  };
}

function formatDate(value) {
  if (!value) return '-';

  const date = new Date(
    `${String(value).slice(0, 10)}T00:00:00Z`
  );

  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

function normalizeStatus(value) {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace('alpha', 'alfa');

  const skippedAliases = [
    'bolos',
    'tidak_mengikuti',
    'tidak_mengikuti_mapel',
    'tidak_hadir_mapel',
    'tidak_masuk_mapel',
    'mangkir_mapel'
  ];

  return skippedAliases.includes(normalized)
    ? 'tidak_mengikuti_mapel'
    : normalized;
}

function isSkippedClass(status) {
  return normalizeStatus(status) === 'tidak_mengikuti_mapel';
}

// ==========================================
// STATISTIK
// ==========================================

function StatCard({
  icon: Icon,
  title,
  value,
  description,
  warning = false
}) {
  return (
    <article className="pap-stat">
      <span className="pap-stat-icon">
        <Icon size={25} strokeWidth={2.2} />
      </span>

      <p className="pap-stat-label">{title}</p>

      <strong className="pap-stat-value">{value}</strong>

      <p className={`pap-stat-desc ${warning ? 'warning' : ''}`}>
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

  return (
    <section className="pap-stats" aria-label="Ringkasan kehadiran">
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
    <span className={`pap-status pap-status-${key || 'empty'}`}>
      {label || STATUS[key] || status || '-'}
    </span>
  );
}

// ==========================================
// KALENDER PRESENSI
// ==========================================

function AttendanceCalendar({
  data,
  month,
  onPrevious,
  onNext
}) {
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

  const hasSkippedClass = (day) =>
    Array.isArray(day?.items) &&
    day.items.some((item) => isSkippedClass(item.status));

  return (
    <section className="pap-panel">
      <div className="pap-panel-header">
        <div>
          <h2>Kalender Presensi</h2>
          <p>
            Pantau kehadiran sekolah dan mata pelajaran yang tidak diikuti.
          </p>
        </div>

        <div className="pap-month-nav">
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
      </div>

      <div className="pap-calendar-scroll">
        <div className="pap-weekdays">
          {DAYS.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>

        <div className="pap-calendar-grid">
          {Array.from({ length: blanks }, (_, index) => (
            <div
              key={`blank-${index}`}
              className="pap-calendar-day blank"
            />
          ))}

          {Array.from({ length: totalDays }, (_, index) => {
            const dayNumber = index + 1;

            const date = `${month}-${String(
              dayNumber
            ).padStart(2, '0')}`;

            const day = dayMap.get(date);

            const weekday = new Date(
              year,
              monthNumber - 1,
              dayNumber
            ).getDay();

            const isWeekend =
              day?.is_weekend ??
              (weekday === 0 || weekday === 6);

            const isSelected = selectedDate === date;
            const status = normalizeStatus(day?.status);
            const skipped = hasSkippedClass(day);

            const className = [
              'pap-calendar-day',
              isWeekend ? 'weekend' : '',
              isSelected ? 'selected' : ''
            ].filter(Boolean).join(' ');

            const content = (
              <>
                <span
                  className={`pap-day-number ${
                    day?.is_today ? 'today' : ''
                  }`}
                >
                  {dayNumber}
                </span>

                {day?.status && !(skipped && ['bolos', 'tidak_mengikuti_mapel'].includes(day.status)) && (
                  <StatusTag
                    status={status}
                    label={day.label}
                  />
                )}

                {skipped && (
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
                  aria-pressed={isSelected}
                  aria-label={`${formatDate(date)}: ${
                    day.label || STATUS[status] || status
                  }${skipped ? ', ada kelas terlewat' : ''}`}
                  onClick={() =>
                    setSelectedDate(isSelected ? null : date)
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
      </div>

      {days.length === 0 && (
        <p className="pap-muted">
          Belum ada catatan presensi pada bulan ini.
        </p>
      )}

      <div className="pap-legend">
        {[
          ['hadir', 'Hadir di sekolah'],
          ['tidak_mengikuti_mapel', 'Tidak mengikuti mapel'],
          ['izin', 'Izin'],
          ['sakit', 'Sakit'],
          ['alfa', 'Alfa'],
          ['weekend', 'Akhir pekan']
        ].map(([key, label]) => (
          <span key={key}>
            <i className={`pap-legend-dot ${key}`} />
            {label}
          </span>
        ))}
      </div>

      {selectedDay && (
        <div className="pap-day-detail">
          <div className="pap-day-detail-heading">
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

          {hasSkippedClass(selectedDay) && (
            <div className="pap-day-attention">
              <Info size={21} />
              <span>
                Siswa tercatat hadir di sekolah, tetapi terdapat
                mata pelajaran yang tidak diikuti pada tanggal ini.
              </span>
            </div>
          )}

          {Array.isArray(selectedDay.items) &&
            selectedDay.items.map((item, index) => (
              <div
                className="pap-day-item"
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

function SubjectTable({
  subjects,
  studentId,
  month,
  periodType,
  period
}) {
  return (
    <div
      className="pap-table-wrap"
      role="region"
      aria-label="Presensi per mata pelajaran"
    >
      <table className="pap-table">
        <colgroup>
          <col style={{ width: '25%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '7%' }} />
          <col style={{ width: '15%' }} />
          <col style={{ width: '32%' }} />
        </colgroup>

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
            const subjectId =
              item.subject?.id ?? item.subject_id;

            const percentNumber = Number(item.percent);

            const progress = Number.isFinite(percentNumber)
              ? Math.min(100, Math.max(0, percentNumber))
              : 0;

            const warning = item.below_threshold === true;

            const query = new URLSearchParams({
              month,
              period: periodType,
              from: period.from,
              to: period.to
            });

            const detailPath =
              `/ortu/presensi/riwayat/${encodeURIComponent(
                String(subjectId)
              )}?${query.toString()}`;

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
                  <div className="pap-subject">
                    <span className="pap-subject-icon">
                      <BookOpen size={24} />
                    </span>

                    <div className="pap-subject-details">
                      <strong>
                        {item.subject?.name ??
                          item.subject_name ??
                          'Mata Pelajaran'}
                      </strong>

                      <span>
                        {item.teacher?.name ??
                          item.teacher_name ??
                          '-'}
                      </span>

                      {subjectId != null && (
                        <Link
                          to={detailPath}
                          state={{
                            studentId,
                            periodLabel: period.label
                          }}
                        >
                          Lihat detail
                          <ChevronRight size={20} />
                        </Link>
                      )}
                    </div>
                  </div>
                </td>

                <td className="pap-count">
                  {fmt(item.hadir)}
                </td>

                <td className="pap-count">
                  {fmt(item.izin)}
                </td>

                <td className="pap-count">
                  {fmt(item.sakit)}
                </td>

                <td className="pap-count">
                  {fmt(item.alpha)}
                </td>

                <td className="pap-count pap-skipped-count">
                  {fmt(skippedCount)}
                </td>

                <td>
                  <div className="pap-attendance">
                    <div className="pap-attendance-top">
                      <strong className={warning ? 'low' : ''}>
                        {pct(item.percent)}
                      </strong>

                      <span className={warning ? 'low' : ''}>
                        {item.level || ''}
                      </span>
                    </div>

                    <div className="pap-progress">
                      <div
                        className={warning ? 'low' : ''}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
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
// CSS
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

.pap {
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
  font-weight: 500;
  line-height: 1.5;
}

.pap,
.pap *,
.pap *::before,
.pap *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.pap p,
.pap span,
.pap a,
.pap button,
.pap select,
.pap th,
.pap td {
  font-size: 18px;
}

.pap p,
.pap span,
.pap td,
.pap select {
  font-weight: 500;
}

.pap h1,
.pap h2,
.pap h3,
.pap strong,
.pap b,
.pap th {
  font-weight: 700;
}

.pap a {
  text-decoration: none;
}

.pap-title {
  margin: 0 0 8px;
  font-size: 32px;
  line-height: 1.25;
}

.pap-subtitle {
  margin: 0 0 24px;
  color: var(--muted);
}

.pap-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.pap-stat {
  min-width: 0;
  min-height: 185px;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 19px;
  background: #FFFFFF;
  box-shadow: 0 4px 16px rgba(16,5,143,.045);
}

.pap-stat-icon,
.pap-subject-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 47px;
  height: 47px;
  flex-shrink: 0;
  border-radius: 13px;
  background: var(--light);
  color: var(--navy);
}

.pap-stat-icon {
  margin-bottom: 13px;
}

.pap-stat-label {
  margin: 0 0 8px;
  color: var(--muted);
}

.pap-stat-value {
  display: block;
  margin-bottom: 7px;
  color: var(--navy);
  font-size: 30px;
  line-height: 1.2;
}

.pap-stat-desc {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.pap-stat-desc.warning {
  color: var(--danger);
}

.pap-panel {
  width: 100%;
  min-width: 0;
  padding: 24px;
  margin-bottom: 24px;
  background: #FFFFFF;
  border: 1px solid var(--border);
  border-radius: 21px;
  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.pap-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 18px;
  margin-bottom: 22px;
}

.pap-panel-header h2 {
  margin: 0 0 7px;
  font-size: 25px;
  line-height: 1.3;
}

.pap-panel-header p {
  margin: 0;
  color: var(--muted);
}

.pap-month-nav {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 4px 7px;
  border: 1px solid var(--border);
  border-radius: 999px;
}

.pap-month-nav button,
.pap-day-detail-heading button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--navy);
  cursor: pointer;
}

.pap-month-nav button:hover,
.pap-day-detail-heading button:hover {
  background: var(--light);
}

.pap-month-nav strong {
  min-width: 155px;
  text-align: center;
}

.pap-calendar-scroll,
.pap-table-wrap {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 16px;
  -webkit-overflow-scrolling: touch;
}

.pap-weekdays,
.pap-calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  min-width: 770px;
}

.pap-weekdays {
  background: var(--light);
}

.pap-weekdays > div {
  padding: 14px 8px;
  text-align: center;
  font-weight: 700;
}

.pap-calendar-grid {
  gap: 1px;
  background: #E9EDF5;
}

.pap-calendar-day {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 11px;
  min-height: 115px;
  min-width: 0;
  padding: 12px;
  border: 0;
  border-radius: 0;
  background: #FFFFFF;
  color: var(--dark);
  text-align: left;
}

button.pap-calendar-day {
  width: 100%;
  cursor: pointer;
}

button.pap-calendar-day:hover {
  background: #F0F4FF;
}

.pap-calendar-day.blank {
  background: #FAFBFE;
}

.pap-calendar-day.weekend {
  background: #F5F7FC;
}

.pap-calendar-day.selected {
  outline: 2px solid var(--navy);
  outline-offset: -2px;
  background: #EEF1FF;
}

.pap-day-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 33px;
  height: 33px;
  font-weight: 700 !important;
}

.pap-day-number.today {
  border-radius: 50%;
  background: var(--navy);
  color: #FFFFFF;
}

.pap-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 7px;
  max-width: 100%;
  min-height: 35px;
  padding: 6px 10px;
  border-radius: 9px;
  font-weight: 700 !important;
  line-height: 1.3;
}

.pap-calendar-day .pap-status {
  width: 100%;
}

.pap-status-hadir {
  background: #E8EDFF;
  color: var(--navy);
}

.pap-status-izin {
  background: #EDF2FF;
  color: #3154A5;
}

.pap-status-sakit {
  background: #FFF0F2;
  color: #A52D39;
}

.pap-status-alfa,
.pap-status-empty {
  background: #FEEBEC;
  color: var(--danger);
}

.pap-status-dispensasi {
  background: #EBEDFF;
  color: #3730A3;
}

.pap-status-tidak_mengikuti_mapel {
  background: #FFF3DF;
  color: #925400;
  border: 1px solid #F3D7A8;
}

.pap-skipped-count {
  color: #925400;
}

.pap-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 13px 22px;
  margin-top: 20px;
}

.pap-legend > span {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--muted);
}

.pap-legend-dot {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
  border-radius: 5px;
}

.pap-legend-dot.hadir {
  background: #DCE5FF;
}

.pap-legend-dot.izin {
  background: #BFCFF8;
}

.pap-legend-dot.sakit {
  background: #F9CCD1;
}

.pap-legend-dot.alfa {
  background: #ECA9B0;
}

.pap-legend-dot.tidak_mengikuti_mapel {
  background: #F3D7A8;
}

.pap-legend-dot.weekend {
  background: #E5E9F3;
}

.pap-day-detail {
  margin-top: 20px;
  padding: 19px;
  border: 1px solid #D9E1F7;
  border-radius: 15px;
  background: #F6F8FF;
}

.pap-day-detail-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.pap-day-detail-heading h3 {
  margin: 0;
  font-size: 21px;
}

.pap-day-detail > p {
  margin: 12px 0;
  color: var(--muted);
}

.pap-day-attention {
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

.pap-day-attention svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.pap-day-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid #DDE4F5;
}

.pap-semester {
  min-height: 49px;
  max-width: 100%;
  padding: 10px 15px;
  border: 1px solid #CBD6EE;
  border-radius: 12px;
  background: #FFFFFF;
  color: var(--dark);
  font-weight: 700 !important;
  cursor: pointer;
}

.pap-period {
  margin: -5px 0 18px;
  color: var(--muted);
}

.pap-table {
  width: 100%;
  min-width: 1380px;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.pap-table thead th {
  padding: 18px 16px;
  background: var(--light);
  border-bottom: 1px solid #DCE4F5;
  color: var(--dark);
  text-align: left;
}

.pap-table tbody td {
  padding: 20px 16px;
  border-bottom: 1px solid #E9EDF4;
  vertical-align: middle;
}

.pap-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.pap-table tbody tr:last-child td {
  border-bottom: none;
}

.pap-subject {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.pap-subject-icon {
  width: 44px;
  height: 44px;
}

.pap-subject-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.pap-subject-details strong {
  overflow-wrap: anywhere;
}

.pap-subject-details > span {
  color: var(--muted);
}

.pap-subject-details a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 4px;
  color: var(--navy);
  font-weight: 700;
}

.pap-subject-details a:hover {
  text-decoration: underline;
}

.pap-count {
  font-size: 19px !important;
  font-weight: 700 !important;
}

.pap-attendance-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.pap-attendance-top strong {
  font-size: 22px;
  color: var(--navy);
}

.pap-attendance-top span {
  color: var(--muted);
}

.pap-attendance-top .low {
  color: var(--danger);
}

.pap-progress {
  width: 100%;
  height: 11px;
  overflow: hidden;
  border-radius: 999px;
  background: #E7ECF7;
}

.pap-progress > div {
  height: 100%;
  border-radius: inherit;
  background: var(--navy);
}

.pap-progress > div.low {
  background: #C2414E;
}

.pap-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 22px;
  padding: 17px 19px;
  border: 1px solid #D5DFFA;
  border-radius: 14px;
  background: #EAF1FF;
  color: #1E3A8A;
}

.pap-notice.warning {
  border-color: #FECDD3;
  background: #FFF1F2;
  color: var(--danger);
}

.pap-notice svg {
  flex-shrink: 0;
}

.pap-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 260px;
  padding: 28px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: #FFFFFF;
  text-align: center;
}

.pap-state h2 {
  margin: 0;
  font-size: 25px;
}

.pap-state p,
.pap-muted {
  margin: 0;
  color: var(--muted);
}

.pap-state .error {
  color: var(--danger);
}

.pap-retry {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 52px;
  padding: 11px 20px;
  border: none;
  border-radius: 12px;
  background: var(--navy);
  color: #FFFFFF;
  font-weight: 700 !important;
  cursor: pointer;
}

.pap-spinner {
  width: 45px;
  height: 45px;
  border: 5px solid var(--light);
  border-top-color: var(--navy);
  border-radius: 50%;
  animation: pap-spin .8s linear infinite;
}

@keyframes pap-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1350px) {
  .pap-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1000px) {
  .pap-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .pap {
    padding: 12px 0 28px;
  }

  .pap-title {
    font-size: 28px;
  }

  .pap-stats {
    grid-template-columns: 1fr;
    gap: 13px;
  }

  .pap-stat {
    min-height: 0;
    padding: 19px;
  }

  .pap-stat-value {
    font-size: 28px;
  }

  .pap-panel {
    padding: 18px 14px;
  }

  .pap-panel-header h2 {
    font-size: 23px;
  }

  .pap-month-nav {
    width: 100%;
    justify-content: space-between;
  }

  .pap-semester {
    width: 100%;
  }

  .pap-day-item {
    flex-wrap: wrap;
  }
}

@media (max-width: 375px) {
  .pap-title {
    font-size: 26px;
  }

  .pap-stat {
    padding: 17px;
  }

  .pap-panel {
    padding: 16px 12px;
  }

  .pap-month-nav strong {
    min-width: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pap-spinner {
    animation: none;
  }
}
`;

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function PresensiAnak() {
  const location = useLocation();

  const initialQuery = new URLSearchParams(location.search);

  const [month, setMonth] = useState(() => {
    const fromQuery = initialQuery.get('month');

    return validMonth(fromQuery)
      ? fromQuery
      : currentMonth();
  });

  const [periodType, setPeriodType] = useState(() => {
    const fromQuery = initialQuery.get('period');

    return ['bulan', 'ganjil', 'genap'].includes(fromQuery)
      ? fromQuery
      : 'bulan';
  });

  const [studentId, setStudentId] = useState(null);
  const [studentLoading, setStudentLoading] = useState(true);
  const [studentError, setStudentError] = useState('');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  const period = getPeriod(month, periodType);

  const [year, monthNumber] = month.split('-').map(Number);

  const academicStart = monthNumber >= 7
    ? year
    : year - 1;

  const academicYear =
    `${academicStart}/${academicStart + 1}`;

  // AMBIL ID ANAK

  useEffect(() => {
    let active = true;

    async function loadStudent() {
      setStudentLoading(true);
      setStudentError('');

      try {
        const savedId = getStudentId(getChildId());

        const dashboard =
          await presensiSiswaApi.getParentDashboard({
            studentId: savedId || undefined
          });

        if (!active) return;

        const children = Array.isArray(dashboard?.children)
          ? dashboard.children
          : [];

        const selectedId = getStudentId(
          dashboard?.selected
        );

        const childIds = children
          .map(getStudentId)
          .filter(Boolean);

        const resolvedId =
          selectedId ??
          (savedId && childIds.includes(savedId)
            ? savedId
            : null) ??
          childIds[0] ??
          savedId;

        if (!resolvedId) {
          throw new Error(
            'Belum ada anak yang terhubung dengan akun orang tua.'
          );
        }

        setStudentId(resolvedId);
      } catch (err) {
        if (active) {
          setStudentId(null);
          setStudentError(
            err.message || 'Gagal mengambil data anak.'
          );
        }
      } finally {
        if (active) {
          setStudentLoading(false);
        }
      }
    }

    loadStudent();

    return () => {
      active = false;
    };
  }, [reload]);

  // AMBIL DATA PRESENSI

  useEffect(() => {
    if (!studentId) return;

    let active = true;

    async function loadOverview() {
      setLoading(true);
      setError('');

      try {
        const params = {
          studentId,
          month
        };

        if (periodType !== 'bulan') {
          params.from = period.from;
          params.to = period.to;
        }

        const result =
          await presensiSiswaApi.getOverview(params);

        if (active) {
          setData(result);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setData(null);
          setError(
            err.message || 'Gagal mengambil rekap presensi.'
          );
          setLoading(false);
        }
      }
    }

    loadOverview();

    return () => {
      active = false;
    };
  }, [
    studentId,
    month,
    periodType,
    period.from,
    period.to,
    reload
  ]);

  const retry = () => {
    setReload((value) => value + 1);
  };

  const changeMonth = (difference) => {
    setMonth((previous) =>
      shiftMonth(previous, difference)
    );

    setPeriodType('bulan');
  };

  const waiting =
    studentLoading ||
    Boolean(studentId && loading);

  return (
    <div className="pap">
      <style>{css}</style>

      <h1 className="pap-title">
        Presensi Anak
      </h1>

      <p className="pap-subtitle">
        Pantau kehadiran anak di sekolah secara berkala.
      </p>

      {waiting ? (
        <div className="pap-state">
          <div
            className="pap-spinner"
            aria-hidden="true"
          />

          <h2>Memuat Data Presensi</h2>

          <p>
            Mengambil informasi kehadiran anak...
          </p>
        </div>
      ) : studentError || error ? (
        <div className="pap-state">
          <TriangleAlert
            size={35}
            color="#B42318"
          />

          <h2>Gagal Memuat Presensi</h2>

          <p className="error">
            {studentError || error}
          </p>

          <button
            type="button"
            className="pap-retry"
            onClick={retry}
          >
            <RefreshCw size={21} />
            Coba Lagi
          </button>
        </div>
      ) : data ? (
        <>
          <AttendanceSummary
            summary={data.summary}
          />

          <AttendanceCalendar
            data={data}
            month={month}
            onPrevious={() => changeMonth(-1)}
            onNext={() => changeMonth(1)}
          />

          <section className="pap-panel">
            <div className="pap-panel-header">
              <div>
                <h2>
                  Presensi per Mata Pelajaran
                </h2>

                <p>
                  Rekap kehadiran setiap mata pelajaran.
                  Pilih mata pelajaran untuk melihat
                  rincian tiap pertemuan.
                </p>
              </div>

              <select
                className="pap-semester"
                aria-label="Pilih periode presensi"
                value={periodType}
                onChange={(event) =>
                  setPeriodType(event.target.value)
                }
              >
                <option value="bulan">
                  Bulan {monthLabel(month)}
                </option>

                <option value="ganjil">
                  Semester Ganjil {academicYear}
                </option>

                <option value="genap">
                  Semester Genap {academicYear}
                </option>
              </select>
            </div>

            <p className="pap-period">
              Periode data:{' '}
              <strong>{period.label}</strong>
            </p>

            {Array.isArray(data.subjects) &&
            data.subjects.length > 0 ? (
              <SubjectTable
                subjects={data.subjects}
                studentId={studentId}
                month={month}
                periodType={periodType}
                period={period}
              />
            ) : (
              <div className="pap-state">
                <BookOpen
                  size={30}
                  color="#10058F"
                />

                <p>
                  Belum ada presensi pada periode ini.
                </p>
              </div>
            )}

            {data.subjects_notice?.message && (
              <div
                className={`pap-notice ${
                  data.subjects_notice.ok === false
                    ? 'warning'
                    : ''
                }`}
              >
                {data.subjects_notice.ok === false ? (
                  <TriangleAlert size={24} />
                ) : (
                  <Info size={24} />
                )}

                <span>
                  {data.subjects_notice.message}
                </span>
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="pap-state">
          <CalendarDays
            size={35}
            color="#10058F"
          />

          <p>
            Belum ada data presensi yang tersed.
          </p>
        </div>
      )}
    </div>
  );
}