
import { useEffect, useState } from 'react';
import {
  Link,
  useLocation,
  useParams
} from 'react-router-dom';

import {
  BookOpen,
  ChevronRight,
  Clock3,
  CheckCircle2,
  TriangleAlert,
  RefreshCw,
  CalendarDays
} from 'lucide-react';

import { presensiSiswaApi } from '../../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';

// ==========================================
// HELPER
// ==========================================

function getStudentId(value) {
  if (value == null) return null;

  if (
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return String(value).trim() || null;
  }

  const id =
    value.student_id ??
    value.studentId ??
    value.student?.id ??
    value.id;

  return id == null ? null : String(id);
}

async function resolveStudentId(fromLink) {
  const linkedId = getStudentId(fromLink);

  if (linkedId) return linkedId;

  const savedId = getStudentId(getChildId());

  const dashboard =
    await presensiSiswaApi.getParentDashboard({
      studentId: savedId || undefined
    });

  const children = Array.isArray(dashboard?.children)
    ? dashboard.children
    : [];

  const selectedId = getStudentId(
    dashboard?.selected
  );

  const childIds = children
    .map(getStudentId)
    .filter(Boolean);

  return (
    selectedId ??
    (
      savedId && childIds.includes(savedId)
        ? savedId
        : null
    ) ??
    childIds[0] ??
    savedId
  );
}

function fmt(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return '-';
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString('id-ID', {
        maximumFractionDigits: 1
      })
    : '-';
}

function pct(value) {
  const formatted = fmt(value);

  return formatted === '-'
    ? '-'
    : `${formatted}%`;
}

function validMonth(value) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(
    value || ''
  );
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return false;
  }

  const [year, month, day] = value
    .split('-')
    .map(Number);

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function currentMonth() {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}`;
}

function monthLabel(month) {
  if (!validMonth(month)) return '-';

  const [year, number] = month
    .split('-')
    .map(Number);

  return new Date(
    year,
    number - 1,
    1
  ).toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric'
  });
}

function getPeriod(month, type) {
  const [year, number] = month
    .split('-')
    .map(Number);

  if (type === 'bulan') {
    const lastDay = new Date(
      year,
      number,
      0
    ).getDate();

    return {
      from: `${month}-01`,
      to: `${month}-${String(lastDay).padStart(2, '0')}`,
      label: `Bulan ${monthLabel(month)}`
    };
  }

  const academicStart =
    number >= 7 ? year : year - 1;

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

function formatDate(iso) {
  if (!validDate(iso)) {
    return iso || '-';
  }

  return new Date(
    `${iso}T00:00:00Z`
  ).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

// ==========================================
// NORMALISASI STATUS
// ==========================================

function normalizeStatus(value) {
  const status = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace('alpha', 'alfa');

  const notFollowingStatuses = [
    'bolos',
    'tidak_mengikuti',
    'tidak_mengikuti_mapel',
    'tidak_hadir_mapel',
    'tidak_masuk_mapel',
    'mangkir_mapel'
  ];

  return notFollowingStatuses.includes(status)
    ? 'tidak_mengikuti_mapel'
    : status;
}

// ==========================================
// BADGE STATUS
// ==========================================

function StatusBadge({ meeting }) {
  const status = normalizeStatus(
    meeting?.status
  );

  const labels = {
    hadir: 'Hadir',
    izin: 'Izin',
    sakit: 'Sakit',
    alfa: 'Alfa',
    dispensasi: 'Dispensasi',
    tidak_mengikuti_mapel: 'Tidak Mengikuti Mapel'
  };

  return (
    <span
      className={`dpx-status dpx-status-${status || 'default'}`}
    >
      <i aria-hidden="true" />

      {labels[status] ||
        meeting?.label ||
        status ||
        '-'}
    </span>
  );
}

// ==========================================
// INFORMASI MATA PELAJARAN
// ==========================================

function SubjectInfo({
  subject,
  teacher,
  overviewSubject,
  summary,
  warning
}) {
  const percentNumber = Number(
    summary?.percent
  );

  const progress =
    summary?.percent != null &&
    Number.isFinite(percentNumber)
      ? Math.min(
          100,
          Math.max(0, percentNumber)
        )
      : 0;

  const counts = overviewSubject
    ? [
        ['Hadir', overviewSubject.hadir],
        ['Izin', overviewSubject.izin],
        ['Sakit', overviewSubject.sakit],
        ['Alfa', overviewSubject.alpha],
        [
          'Tidak Mengikuti Mapel',
          overviewSubject.tidak_mengikuti_mapel ??
          overviewSubject.tidak_mengikuti ??
          overviewSubject.tidak_hadir_mapel ??
          overviewSubject.bolos ??
          overviewSubject.bolos_count
        ]
      ].filter(([, value]) => value != null)
    : [];

  return (
    <section className="dpx-hero">

      <div className="dpx-subject">

        <div className="dpx-icon">
          <BookOpen
            size={25}
            strokeWidth={2.2}
          />
        </div>

        <div className="dpx-subject-info">

          <span className="dpx-subject-label">
            Mata Pelajaran
          </span>

          <h2 className="dpx-subject-name">
            {subject?.name ||
              overviewSubject?.subject?.name ||
              '-'}
          </h2>

          <p className="dpx-teacher">
            {teacher?.name ||
              overviewSubject?.teacher?.name ||
              '-'}
          </p>

          {counts.length > 0 && (
            <div className="dpx-mini-stats">
              {counts.map(([label, value]) => (
                <span key={label}>
                  {label}:{' '}
                  <strong>{fmt(value)}</strong>
                </span>
              ))}
            </div>
          )}

        </div>
      </div>

      <div className="dpx-percent">

        <div className="dpx-percent-top">
          <span>Kehadiran</span>

          <strong
            className={warning ? 'low' : ''}
          >
            {pct(summary?.percent)}
          </strong>
        </div>

        <div
          className="dpx-progress"
          role="progressbar"
          aria-label="Persentase kehadiran"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={
            summary?.percent != null &&
            Number.isFinite(percentNumber)
              ? progress
              : undefined
          }
        >
          <div
            className={warning ? 'low' : ''}
            style={{
              width: `${progress}%`
            }}
          />
        </div>

        <p
          className={`dpx-level ${
            warning ? 'low' : ''
          }`}
        >
          {summary?.level || '-'}
        </p>

      </div>

    </section>
  );
}

// ==========================================
// TABEL RIWAYAT PERTEMUAN
// ==========================================

function MeetingTable({ meetings }) {
  if (meetings.length === 0) {
    return (
      <div className="dpx-empty">

        <CalendarDays
          size={30}
          strokeWidth={2.2}
        />

        <p>
          Belum ada pertemuan yang tercatat
          pada periode ini.
        </p>

      </div>
    );
  }

  return (
    <div
      className="dpx-table-wrap"
      role="region"
      aria-label="Tabel riwayat pertemuan"
      tabIndex={0}
    >

      <table className="dpx-table">

        <colgroup>
          <col style={{ width: '12%' }} />
          <col style={{ width: '20%' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '29%' }} />
          <col style={{ width: '17%' }} />
        </colgroup>

        <thead>
          <tr>
            <th scope="col">
              Pertemuan
            </th>

            <th scope="col">
              Tanggal &amp; Waktu
            </th>

            <th scope="col">
              Materi
            </th>

            <th scope="col">
              Sub Capaian Pembelajaran
            </th>

            <th scope="col">
              Status
            </th>
          </tr>
        </thead>

        <tbody>

          {meetings.map((meeting, index) => (
            <tr
              key={
                meeting.id ??
                `${meeting.number ?? index}-${index}`
              }
            >

              <td>
                <strong className="dpx-number">
                  #{meeting.number ?? '-'}
                </strong>
              </td>

              <td>
                <strong className="dpx-date">
                  {meeting.date_label ||
                    formatDate(meeting.date)}
                </strong>

                <div className="dpx-time">
                  <Clock3
                    size={20}
                    strokeWidth={2.1}
                  />

                  <span>
                    {meeting.time || '-'}
                  </span>
                </div>
              </td>

              <td>
                <strong className="dpx-topic">
                  {meeting.topic || '-'}
                </strong>
              </td>

              <td>
                <span className="dpx-muted">
                  {meeting.learning_outcome || '-'}
                </span>
              </td>

              <td>
                <StatusBadge meeting={meeting} />
              </td>

            </tr>
          ))}

        </tbody>

      </table>

    </div>
  );
}

// ==========================================
// CSS DETAIL PRESENSI
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

.dpx {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --light: #EAF1FF;
  --muted: #52627A;
  --border: #DFE5F1;
  --danger: #B42318;

  width: 100%;
  min-width: 0;
  padding: 16px 0 32px;

  color: var(--dark);

  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.dpx,
.dpx *,
.dpx *::before,
.dpx *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.dpx p,
.dpx span,
.dpx a,
.dpx button,
.dpx td,
.dpx th {
  font-size: 18px;
}

.dpx p,
.dpx span,
.dpx td {
  font-weight: 500;
}

.dpx h1,
.dpx h2,
.dpx h3,
.dpx b,
.dpx strong {
  font-weight: 700;
}

.dpx a {
  text-decoration: none;
}

/* BREADCRUMB */

.dpx .dpx-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-bottom: 19px;
}

.dpx .dpx-crumb a {
  color: var(--navy);
  font-weight: 700;
}

.dpx .dpx-crumb a:hover {
  text-decoration: underline;
}

.dpx .dpx-crumb span,
.dpx .dpx-crumb svg {
  color: var(--muted);
}

/* JUDUL */

.dpx .dpx-title {
  margin: 0 0 7px;
  color: var(--dark);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.dpx .dpx-subtitle {
  margin: 0 0 17px;
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
}

/* PERIODE */

.dpx .dpx-period {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  max-width: 100%;
  margin-bottom: 18px;
  padding: 8px 13px;
  border: 1px solid #D5DFFA;
  border-radius: 10px;
  background: var(--light);
  color: var(--blue);
}

.dpx .dpx-period strong {
  color: var(--navy);
}

/* HERO MATA PELAJARAN */

.dpx .dpx-hero {
  display: grid;
  grid-template-columns:
    minmax(0, 1fr)
    260px;
  align-items: center;
  gap: 18px;
  width: 100%;
  min-width: 0;
  height: auto;
  min-height: 0;
  max-height: none;
  padding: 17px 20px;
  margin: 0 0 22px;
  background: #F2F5FF;
  border: 1px solid #D5DFFA;
  border-radius: 17px;
  box-shadow: none;
}

/* BAGIAN KIRI */

.dpx .dpx-subject {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
  margin: 0;
  padding: 0;
}

.dpx .dpx-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 49px;
  height: 49px;
  min-width: 49px;
  flex-shrink: 0;
  margin: 0;
  background: #E1E8FF;
  color: var(--navy);
  border-radius: 12px;
}

.dpx .dpx-subject-info {
  min-width: 0;
  flex: 1;
}

.dpx .dpx-subject-label {
  display: block;
  margin: 0 0 2px;
  color: var(--blue);
  font-size: 18px;
  font-weight: 500;
  line-height: 1.35;
}

.dpx .dpx-subject-name {
  margin: 0 0 3px;
  color: var(--navy);
  font-size: 24px;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

.dpx .dpx-teacher {
  margin: 0;
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

/* RINGKASAN STATUS */

.dpx .dpx-mini-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 15px;
  margin-top: 9px;
}

.dpx .dpx-mini-stats span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
  white-space: nowrap;
}

.dpx .dpx-mini-stats strong {
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
}

/* PERSENTASE */

.dpx .dpx-percent {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
  min-width: 0;
  max-width: 260px;
  height: auto;
  min-height: 0;
  margin: 0;
  padding: 13px 15px;
  background: #FFFFFF;
  border: 1px solid #D5DFFA;
  border-radius: 13px;
  box-shadow: none;
}

.dpx .dpx-percent-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.dpx .dpx-percent-top span {
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
}

.dpx .dpx-percent-top strong {
  color: var(--navy);
  font-size: 25px;
  font-weight: 700;
  line-height: 1.2;
}

.dpx .dpx-percent-top strong.low {
  color: var(--danger);
}

/* PROGRESS BAR */

.dpx .dpx-progress {
  width: 100%;
  height: 9px;
  margin: 11px 0 7px;
  overflow: hidden;
  border-radius: 999px;
  background: #DFE6F8;
}

.dpx .dpx-progress > div {
  height: 100%;
  border-radius: inherit;
  background: var(--navy);
}

.dpx .dpx-progress > div.low {
  background: #C2414E;
}

.dpx .dpx-level {
  margin: 0;
  color: var(--blue);
  font-size: 18px;
  font-weight: 500;
  line-height: 1.35;
  text-align: right;
}

.dpx .dpx-level.low {
  color: var(--danger);
}

/* PANEL RIWAYAT */

.dpx .dpx-card {
  width: 100%;
  min-width: 0;
  padding: 23px;
  margin-bottom: 22px;
  background: #FFFFFF;
  border: 1px solid var(--border);
  border-radius: 19px;
  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.dpx .dpx-card h2 {
  margin: 0 0 6px;
  color: var(--dark);
  font-size: 25px;
  font-weight: 700;
  line-height: 1.3;
}

.dpx .dpx-card-desc {
  margin: 0 0 19px;
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
}

/* TABEL */

.dpx .dpx-table-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 14px;
  -webkit-overflow-scrolling: touch;
}

.dpx .dpx-table {
  width: 100%;
  min-width: 1200px;
  table-layout: fixed;
  border-collapse: separate;
  border-spacing: 0;
}

.dpx .dpx-table thead th {
  padding: 17px 16px;
  background: var(--light);
  border-bottom: 1px solid #DCE4F5;
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
  text-align: left;
  vertical-align: middle;
}

.dpx .dpx-table tbody td {
  padding: 18px 16px;
  border-bottom: 1px solid #E9EDF4;
  color: var(--dark);
  font-size: 18px;
  font-weight: 500;
  line-height: 1.45;
  text-align: left;
  vertical-align: middle;
}

.dpx .dpx-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.dpx .dpx-table tbody tr:hover td {
  background: #F0F4FF;
}

.dpx .dpx-table tbody tr:last-child td {
  border-bottom: none;
}

.dpx .dpx-number {
  color: var(--navy);
  font-size: 20px;
  font-weight: 700;
}

.dpx .dpx-date {
  display: block;
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
}

.dpx .dpx-time {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 7px;
  color: var(--muted);
}

.dpx .dpx-time svg {
  flex-shrink: 0;
}

.dpx .dpx-topic {
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.dpx .dpx-muted {
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
  overflow-wrap: anywhere;
}

/* STATUS */

.dpx .dpx-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 8px 13px;
  border-radius: 999px;
  font-size: 18px;
  font-weight: 700;
  white-space: nowrap;
}

.dpx .dpx-status i {
  width: 9px;
  height: 9px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}

.dpx .dpx-status-hadir {
  color: var(--navy);
  background: #E9EFFF;
}

.dpx .dpx-status-izin,
.dpx .dpx-status-dispensasi {
  color: #3154A5;
  background: #EDF2FF;
}

.dpx .dpx-status-sakit {
  color: #A52D39;
  background: #FFF0F2;
}

.dpx .dpx-status-alfa {
  color: var(--danger);
  background: #FEEBEC;
}

/* TIDAK MENGIKUTI MAPEL */

.dpx .dpx-status-tidak_mengikuti_mapel {
  color: #925400;
  background: #FFF3DF;
  border: 1px solid #F3D7A8;
}

.dpx .dpx-status-default {
  color: var(--muted);
  background: #F1F5F9;
}

/* CATATAN BACKEND */

.dpx .dpx-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 20px;
  padding: 15px 17px;
  border: 1px solid #D5DFFA;
  border-radius: 13px;
  background: var(--light);
  color: var(--blue);
}

.dpx .dpx-notice.warning {
  border-color: #FECDD3;
  background: #FFF1F2;
  color: var(--danger);
}

.dpx .dpx-notice svg {
  flex-shrink: 0;
}

/* LOADING, ERROR, EMPTY */

.dpx .dpx-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 15px;
  min-height: 225px;
  padding: 26px 20px;
  text-align: center;
}

.dpx .dpx-state h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
}

.dpx .dpx-state p {
  margin: 0;
  color: var(--muted);
  font-size: 18px;
  font-weight: 500;
}

.dpx .dpx-state p.error {
  color: var(--danger);
}

.dpx .dpx-spinner {
  width: 43px;
  height: 43px;
  border: 5px solid var(--light);
  border-top-color: var(--navy);
  border-radius: 50%;
  animation: dpx-spin .8s linear infinite;
}

@keyframes dpx-spin {
  to {
    transform: rotate(360deg);
  }
}

.dpx .dpx-retry {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 49px;
  padding: 10px 19px;
  border: none;
  border-radius: 11px;
  background: var(--navy);
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.dpx .dpx-retry:hover {
  background: var(--blue);
}

.dpx .dpx-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 30px 18px;
  color: var(--muted);
  background: #F8FAFF;
  text-align: center;
}

.dpx .dpx-empty p {
  margin: 0;
  font-size: 18px;
  font-weight: 500;
}

/* RESPONSIVE TABLET */

@media (max-width: 900px) {
  .dpx .dpx-hero {
    grid-template-columns:
      minmax(0, 1fr)
      235px;
    gap: 14px;
    padding: 16px;
  }

  .dpx .dpx-percent {
    max-width: 235px;
  }

  .dpx .dpx-subject-name {
    font-size: 23px;
  }
}

/* RESPONSIVE MOBILE */

@media (max-width: 700px) {
  .dpx {
    padding: 12px 0 27px;
  }

  .dpx .dpx-title {
    font-size: 27px;
  }

  .dpx .dpx-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding: 16px;
    margin-bottom: 19px;
  }

  .dpx .dpx-subject {
    align-items: flex-start;
    gap: 11px;
  }

  .dpx .dpx-icon {
    width: 46px;
    height: 46px;
    min-width: 46px;
  }

  .dpx .dpx-subject-name {
    font-size: 22px;
  }

  .dpx .dpx-percent {
    width: 100%;
    max-width: 100%;
    padding: 12px 14px;
  }

  .dpx .dpx-mini-stats {
    gap: 4px 11px;
  }

  .dpx .dpx-card {
    padding: 18px 14px;
    border-radius: 17px;
  }

  .dpx .dpx-card h2 {
    font-size: 23px;
  }
}

/* IPHONE SE */

@media (max-width: 375px) {
  .dpx .dpx-title {
    font-size: 25px;
  }

  .dpx .dpx-hero {
    padding: 14px 12px;
  }

  .dpx .dpx-subject-name {
    font-size: 21px;
  }

  .dpx .dpx-card {
    padding: 16px 12px;
  }

  .dpx .dpx-mini-stats {
    gap: 4px 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dpx .dpx-spinner {
    animation: none;
  }
}
`;

// ==========================================
// KOMPONEN UTAMA
// ==========================================

export default function DetailPresensiAnak() {
  const { subjectId } = useParams();
  const location = useLocation();

  // PARAMETER PERIODE

  const query = new URLSearchParams(
    location.search
  );

  const queryMonth = query.get('month');

  const month = validMonth(queryMonth)
    ? queryMonth
    : currentMonth();

  const queryPeriod = query.get('period');

  const periodType =
    ['bulan', 'ganjil', 'genap'].includes(
      queryPeriod
    )
      ? queryPeriod
      : 'bulan';

  const defaultPeriod = getPeriod(
    month,
    periodType
  );

  const queryFrom = query.get('from');
  const queryTo = query.get('to');

  const hasValidRange =
    validDate(queryFrom) &&
    validDate(queryTo) &&
    queryFrom <= queryTo;

  const from = hasValidRange
    ? queryFrom
    : defaultPeriod.from;

  const to = hasValidRange
    ? queryTo
    : defaultPeriod.to;

  const periodLabel =
    location.state?.periodLabel ||
    defaultPeriod.label;

  const studentIdFromLink =
    location.state?.studentId;

  // STATE

  const [data, setData] = useState(null);

  const [
    overviewSubject,
    setOverviewSubject
  ] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // AMBIL DATA BACKEND

  useEffect(() => {
    let active = true;

    async function loadDetail() {
      setLoading(true);
      setError('');
      setData(null);
      setOverviewSubject(null);

      try {
        if (!subjectId) {
          throw new Error(
            'ID mata pelajaran tidak tersedia.'
          );
        }

        const studentId =
          await resolveStudentId(
            studentIdFromLink
          );

        if (!studentId) {
          throw new Error(
            'Data anak tidak ditemukan pada akun orang tua.'
          );
        }

        const overviewParams = {
          studentId,
          month
        };

        if (periodType !== 'bulan') {
          overviewParams.from = from;
          overviewParams.to = to;
        }

        const detailParams = {
          studentId,
          from,
          to
        };

        if (periodType === 'bulan') {
          detailParams.month = month;
        }

        const [
          overviewResult,
          detailResult
        ] = await Promise.all([
          presensiSiswaApi.getOverview(
            overviewParams
          ),
          presensiSiswaApi.getSubject(
            subjectId,
            detailParams
          )
        ]);

        const overviewSubjects = Array.isArray(
          overviewResult?.subjects
        )
          ? overviewResult.subjects
          : [];

        const matchedSubject =
          overviewSubjects.find((item) => {
            const id =
              item.subject?.id ??
              item.subject_id;

            return String(id) === String(
              subjectId
            );
          }) ?? null;

        if (active) {
          setData(detailResult);
          setOverviewSubject(matchedSubject);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setData(null);
          setOverviewSubject(null);

          setError(
            err.message ||
            'Gagal mengambil detail presensi.'
          );

          setLoading(false);
        }
      }
    }

    loadDetail();

    return () => {
      active = false;
    };
  }, [
    subjectId,
    studentIdFromLink,
    month,
    periodType,
    from,
    to,
    reload
  ]);

  // DATA

  const subject = data?.subject ?? {};
  const teacher = data?.teacher ?? {};
  const detailSummary = data?.summary ?? {};

  const summary = {
    ...detailSummary,

    percent:
      overviewSubject?.percent ??
      detailSummary.percent,

    level:
      overviewSubject?.level ??
      detailSummary.level
  };

  const warning =
    overviewSubject?.below_threshold === true ||
    (
      overviewSubject == null &&
      data?.above_threshold === false
    );

  // FILTER PERTEMUAN

  const rawMeetings = Array.isArray(
    data?.meetings
  )
    ? data.meetings
    : [];

  const meetings = rawMeetings.filter((meeting) => {
    const meetingDate =
      meeting.date ??
      meeting.meeting_date ??
      meeting.session_date;

    if (!meetingDate) return true;

    const isoDate = String(
      meetingDate
    ).slice(0, 10);

    if (!validDate(isoDate)) return true;

    return (
      isoDate >= from &&
      isoDate <= to
    );
  });

  const noticeMessage =
    typeof data?.notice === 'string'
      ? data.notice
      : data?.notice?.message;

  const backQuery = new URLSearchParams({
    month,
    period: periodType
  });

  const backUrl =
    `/ortu/presensi?${backQuery.toString()}`;

  // TAMPILAN

  return (
    <div className="dpx">
      <style>{css}</style>

      {/* BREADCRUMB */}

      <nav
        className="dpx-crumb"
        aria-label="Breadcrumb"
      >
        <Link to={backUrl}>
          Presensi Anak
        </Link>

        <ChevronRight size={21} />

        <span>Detail Mata Pelajaran</span>
      </nav>

      {/* HEADER */}

      <h1 className="dpx-title">
        Detail Presensi{' '}
        {!loading && data
          ? subject.name ||
            overviewSubject?.subject?.name ||
            'Mata Pelajaran'
          : 'Mata Pelajaran'}
      </h1>

      <p className="dpx-subtitle">
        Pantau riwayat kehadiran dan materi
        setiap pertemuan.
      </p>

      {/* PERIODE */}

      <div className="dpx-period">
        <strong>Periode:</strong>
        <span>{periodLabel}</span>
      </div>

      {/* LOADING */}

      {loading && (
        <section className="dpx-card">
          <div className="dpx-state">

            <div
              className="dpx-spinner"
              aria-hidden="true"
            />

            <h2>Memuat Detail Presensi</h2>

            <p>
              Mengambil data kehadiran mata pelajaran...
            </p>

          </div>
        </section>
      )}

      {/* ERROR */}

      {!loading && error && (
        <section className="dpx-card">
          <div className="dpx-state">

            <TriangleAlert
              size={32}
              color="#B42318"
            />

            <h2>
              Gagal Memuat Detail Presensi
            </h2>

            <p
              className="error"
              role="alert"
            >
              {error}
            </p>

            <button
              type="button"
              className="dpx-retry"
              onClick={() => {
                setReload((value) => value + 1);
              }}
            >
              <RefreshCw size={21} />
              Coba Lagi
            </button>

          </div>
        </section>
      )}

      {/* DETAIL PRESENSI */}

      {!loading && !error && data && (
        <>

          <SubjectInfo
            subject={subject}
            teacher={teacher}
            overviewSubject={overviewSubject}
            summary={summary}
            warning={warning}
          />

          <section className="dpx-card">

            <h2>Riwayat Pertemuan</h2>

            <p className="dpx-card-desc">
              Rincian materi dan kehadiran anak
              sesuai periode yang dipilih.
            </p>

            <MeetingTable
              meetings={meetings}
            />

            {noticeMessage && (
              <div
                className={`dpx-notice ${
                  warning ? 'warning' : ''
                }`}
              >

                {warning ? (
                  <TriangleAlert
                    size={23}
                    strokeWidth={2.2}
                  />
                ) : (
                  <CheckCircle2
                    size={23}
                    strokeWidth={2.2}
                  />
                )}

                <span>{noticeMessage}</span>

              </div>
            )}

          </section>

        </>
      )}

      {/* DATA KOSONG */}

      {!loading && !error && !data && (
        <section className="dpx-card">
          <div className="dpx-empty">

            <BookOpen
              size={30}
              strokeWidth={2.2}
            />

            <p>
              Data detail presensi belum tersedia
              untuk mata pelajaran ini.
            </p>

          </div>
        </section>
      )}

    </div>
  );
}
