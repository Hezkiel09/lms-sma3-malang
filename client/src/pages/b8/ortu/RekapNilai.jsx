
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  BookOpen,
  ChevronRight,
  BarChart3,
  Trophy,
  ClipboardList,
  CircleCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw
} from 'lucide-react';

import { presensiSiswaApi as api } from '../../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';

// ==========================================
// HELPER FORMAT DATA
// ==========================================

function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function roundOne(value) {
  const number = toNumber(value);

  return number === null
    ? null
    : Math.round(number * 10) / 10;
}

function mean(values) {
  const valid = values.filter(
    (value) =>
      value !== null &&
      Number.isFinite(value)
  );

  if (!valid.length) return null;

  return (
    valid.reduce((sum, value) => sum + value, 0) /
    valid.length
  );
}

function fmt(value) {
  const number = toNumber(value);

  if (number === null) return '-';

  return number.toLocaleString('id-ID', {
    maximumFractionDigits: 1
  });
}

function deltaText(value) {
  const delta = toNumber(value);

  if (delta === null) {
    return 'Belum ada perbandingan';
  }

  if (delta > 0) {
    return `Naik ${fmt(delta)} poin`;
  }

  if (delta < 0) {
    return `Turun ${fmt(Math.abs(delta))} poin`;
  }

  return 'Nilai tetap';
}

function getStudentId(value) {
  if (!value) return null;

  if (
    typeof value === 'string' ||
    typeof value === 'number'
  ) {
    return value;
  }

  return (
    value.student_id ??
    value.studentId ??
    value.student?.id ??
    value.id ??
    null
  );
}

// ==========================================
// TRANSFORMASI DATA BACKEND
// ==========================================

function toOverview(res) {
  const rawSubjects = Array.isArray(res?.subjects)
    ? res.subjects
    : [];

  const subjects = rawSubjects.map((subject) => {
    const items = Array.isArray(subject.items)
      ? subject.items
      : [];

    // Data backend: penilaian terbaru dahulu
    const scores = items
      .map((item) => toNumber(item.score))
      .filter((score) => score !== null);

    const average =
      toNumber(subject.average) ??
      mean(scores);

    const latest = scores[0] ?? null;

    const delta =
      scores.length > 1
        ? roundOne(scores[0] - scores[1])
        : null;

    const kkm =
      toNumber(subject.kkm) ??
      toNumber(res?.summary?.kkm) ??
      75;

    return {
      subject: {
        id:
          subject.subject_id ??
          subject.subject?.id,

        name:
          subject.subject_name ??
          subject.subject?.name ??
          'Mata Pelajaran'
      },

      teacher: {
        name:
          subject.teacher_name ??
          subject.teacher?.name ??
          '-'
      },

      average,
      delta,

      total:
        toNumber(subject.count) ??
        items.length,

      latest,
      kkm,

      above_kkm:
        average === null
          ? null
          : average >= kkm
    };
  });

  // Semua nilai dari seluruh mata pelajaran
  const allScores = rawSubjects.flatMap((subject) => {
    const items = Array.isArray(subject.items)
      ? subject.items
      : [];

    return items
      .map((item) => ({
        score: toNumber(item.score),

        subject:
          subject.subject_name ??
          subject.subject?.name ??
          '-'
      }))
      .filter((item) => item.score !== null);
  });

  const highestItem = allScores.length
    ? allScores.reduce((best, item) =>
        item.score > best.score ? item : best
      )
    : null;

  const deltas = subjects
    .map((subject) => subject.delta)
    .filter((delta) => delta !== null);

  const gradedSubjects = subjects.filter(
    (subject) => subject.above_kkm !== null
  );

  const passedCount = gradedSubjects.filter(
    (subject) => subject.above_kkm
  ).length;

  const statusPercent = gradedSubjects.length
    ? Math.round(
        (passedCount / gradedSubjects.length) * 100
      )
    : null;

  return {
    student: res?.student ?? {},

    subjects,

    summary: {
      average:
        toNumber(res?.summary?.average) ??
        mean(allScores.map((item) => item.score)),

      delta: roundOne(mean(deltas)),

      highest:
        highestItem?.score ?? null,

      highest_subject:
        highestItem?.subject ?? '-',

      total:
        toNumber(res?.summary?.count) ??
        allScores.length,

      status_percent: statusPercent,
      subject_count: subjects.length
    }
  };
}

// ==========================================
// KARTU STATISTIK
// ==========================================

function StatCard({
  icon: Icon,
  title,
  value,
  description,
  variant
}) {
  return (
    <article className="rn-stat">

      <div className="rn-stat-top">
        <span className="rn-stat-icon">
          <Icon
            size={25}
            strokeWidth={2.2}
          />
        </span>
      </div>

      <p className="rn-stat-label">
        {title}
      </p>

      <span className="rn-stat-value">
        {value}
      </span>

      <p
        className={`rn-stat-description ${
          variant ? `rn-${variant}` : ''
        }`}
      >
        {description}
      </p>

    </article>
  );
}

// ==========================================
// RINGKASAN NILAI
// ==========================================

function NilaiSummary({ summary }) {
  const delta = summary.delta;

  return (
    <section
      className="rn-stats"
      aria-label="Ringkasan nilai"
    >

      <StatCard
        icon={BarChart3}
        title="Rata-rata Nilai"
        value={fmt(summary.average)}
        description={deltaText(delta)}
        variant={
          delta > 0
            ? 'up'
            : delta < 0
              ? 'down'
              : ''
        }
      />

      <StatCard
        icon={Trophy}
        title="Nilai Tertinggi"
        value={fmt(summary.highest)}
        description={summary.highest_subject}
      />

      <StatCard
        icon={ClipboardList}
        title="Total Penilaian"
        value={summary.total}
        description="Penilaian yang tercatat"
      />

      <StatCard
        icon={CircleCheck}
        title="Status"
        value={
          summary.status_percent === null
            ? '-'
            : `${summary.status_percent}%`
        }
        description={`${summary.subject_count} mata pelajaran`}
      />

    </section>
  );
}

// ==========================================
// TABEL NILAI MATA PELAJARAN
// ==========================================

function SubjectTable({ subjects }) {
  return (
    <div className="rn-table-wrap">

      <table className="rn-table">

        {/* LEBAR KOLOM */}

        <colgroup>
          <col style={{ width: '28%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '20%' }} />
        </colgroup>

        {/* HEADER */}

        <thead>
          <tr>
            <th scope="col">Mata Pelajaran</th>
            <th scope="col">Rata-rata</th>
            <th scope="col">Penilaian</th>
            <th scope="col">Terakhir</th>
            <th scope="col">Tren</th>
            <th scope="col">Status</th>
          </tr>
        </thead>

        {/* ISI */}

        <tbody>

          {subjects.map((subject, index) => {
            const delta = subject.delta;

            const trendType =
              delta === null
                ? 'neutral'
                : delta > 0
                  ? 'up'
                  : delta < 0
                    ? 'down'
                    : 'neutral';

            const TrendIcon =
              delta > 0
                ? TrendingUp
                : delta < 0
                  ? TrendingDown
                  : Minus;

            const status =
              subject.above_kkm === null
                ? 'empty'
                : subject.above_kkm
                  ? 'passed'
                  : 'failed';

            const statusLabel =
              subject.above_kkm === null
                ? 'Belum dinilai'
                : subject.above_kkm
                  ? 'Di atas KKM'
                  : 'Di bawah KKM';

            return (
              <tr
                key={
                  subject.subject.id ??
                  index
                }
              >

                {/* MATA PELAJARAN */}

                <td>
                  <div className="rn-subject">

                    <span className="rn-subject-icon">
                      <BookOpen
                        size={23}
                        strokeWidth={2.2}
                      />
                    </span>

                    <div className="rn-subject-detail">

                      <span className="rn-subject-name">
                        {subject.subject.name}
                      </span>

                      <span className="rn-teacher">
                        {subject.teacher.name}
                      </span>

                      {subject.subject.id != null && (
                        <Link
                          to={`/ortu/nilai/${encodeURIComponent(
                            String(subject.subject.id)
                          )}`}
                          className="rn-detail-link"
                        >
                          Lihat detail
                          <ChevronRight size={20} />
                        </Link>
                      )}

                    </div>

                  </div>
                </td>

                {/* RATA-RATA */}

                <td>
                  <span
                    className={`rn-average ${
                      subject.above_kkm === false
                        ? 'low'
                        : ''
                    }`}
                  >
                    {fmt(subject.average)}
                  </span>
                </td>

                {/* TOTAL PENILAIAN */}

                <td>
                  <span className="rn-cell-muted">
                    {subject.total}
                  </span>
                </td>

                {/* NILAI TERAKHIR */}

                <td>
                  <span className="rn-latest">
                    {fmt(subject.latest)}
                  </span>
                </td>

                {/* TREN */}

                <td>
                  <span className={`rn-trend ${trendType}`}>

                    {delta !== null && (
                      <TrendIcon size={21} />
                    )}

                    {delta === null
                      ? '-'
                      : delta > 0
                        ? `+${fmt(delta)}`
                        : fmt(delta)}

                  </span>
                </td>

                {/* STATUS */}

                <td>
                  <div className="rn-status-wrap">

                    <span className={`rn-status ${status}`}>
                      {statusLabel}
                    </span>

                    <span className="rn-kkm">
                      KKM {fmt(subject.kkm)}
                    </span>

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
// CSS REKAP NILAI
// ==========================================

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

/* ==========================================
   GLOBAL HALAMAN
========================================== */

.rn-page {
  --rn-navy: #10058F;
  --rn-dark: #172554;
  --rn-blue: #1E3A8A;
  --rn-light: #EAF1FF;
  --rn-background: #F4F5FC;
  --rn-border: #DFE5F0;
  --rn-muted: #52627A;

  width: 100%;
  min-width: 0;
  padding: 16px 0 34px;

  color: var(--rn-dark);

  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.rn-page,
.rn-page *,
.rn-page *::before,
.rn-page *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

/* Font biasa: Medium 500 */

.rn-page :is(
  p, span, a, small, button,
  td, th, label
) {
  font-weight: 500;
}

/* Font penting: Bold 700 */

.rn-page :is(
  h1, h2, h3, b, strong
) {
  font-weight: 700;
}

.rn-page a {
  text-decoration: none;
}

/* ==========================================
   HEADER
========================================== */

.rn-page .rn-header {
  margin-bottom: 24px;
}

.rn-page .rn-title {
  margin: 0 0 8px;

  color: var(--rn-dark);

  font-size: 32px;
  font-weight: 700;
  line-height: 1.25;
}

.rn-page .rn-subtitle {
  margin: 0;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

/* ==========================================
   KARTU STATISTIK
========================================== */

.rn-page .rn-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));

  gap: 16px;
  margin-bottom: 24px;
}

.rn-page .rn-stat {
  display: flex;
  flex-direction: column;

  min-width: 0;
  min-height: 190px;
  padding: 20px;

  background: #FFFFFF;
  border: 1px solid var(--rn-border);
  border-radius: 19px;

  box-shadow: 0 4px 16px rgba(16,5,143,.045);

  transition:
    transform .2s ease,
    box-shadow .2s ease;
}

.rn-page .rn-stat:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(16,5,143,.08);
}

.rn-page .rn-stat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;

  margin-bottom: 13px;
}

.rn-page .rn-stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 47px;
  height: 47px;
  flex-shrink: 0;

  border-radius: 13px;

  background: var(--rn-light);
  color: var(--rn-navy);
}

.rn-page .rn-stat-label {
  margin: 0 0 8px;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.35;
}

.rn-page .rn-stat-value {
  display: block;
  margin-bottom: 7px;

  color: var(--rn-navy);

  font-size: 30px;
  font-weight: 700;
  line-height: 1.2;

  overflow-wrap: anywhere;
}

.rn-page .rn-stat-description {
  margin: 0;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.4;

  overflow-wrap: anywhere;
}

.rn-page .rn-stat-description.rn-up {
  color: var(--rn-blue);
}

.rn-page .rn-stat-description.rn-down {
  color: #B42318;
}

/* ==========================================
   PANEL NILAI
========================================== */

.rn-page .rn-panel {
  width: 100%;
  min-width: 0;

  padding: 24px;

  background: #FFFFFF;
  border: 1px solid var(--rn-border);
  border-radius: 21px;

  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.rn-page .rn-panel-header {
  margin-bottom: 21px;
}

.rn-page .rn-panel-header h2 {
  margin: 0 0 7px;

  color: var(--rn-dark);

  font-size: 25px;
  font-weight: 700;
  line-height: 1.3;
}

.rn-page .rn-panel-header p {
  margin: 0;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

/* ==========================================
   TABEL
========================================== */

.rn-page .rn-table-wrap {
  width: 100%;
  max-width: 100%;
  min-width: 0;

  overflow-x: auto;
  overflow-y: hidden;

  border: 1px solid var(--rn-border);
  border-radius: 16px;

  background: #FFFFFF;

  -webkit-overflow-scrolling: touch;
}

.rn-page .rn-table {
  width: 100%;
  min-width: 1240px;

  table-layout: fixed;

  border-collapse: separate;
  border-spacing: 0;
}

/* HEADER TABEL */

.rn-page .rn-table thead th {
  padding: 18px 16px;

  background: var(--rn-light);
  border-bottom: 1px solid #DCE4F5;

  color: var(--rn-dark);

  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;

  text-align: left;
  vertical-align: middle;
  white-space: normal;
}

/* BARIS TABEL */

.rn-page .rn-table tbody td {
  min-width: 0;
  padding: 19px 16px;

  color: var(--rn-dark);
  background: #FFFFFF;

  border-bottom: 1px solid #E9EDF4;

  font-size: 18px;
  font-weight: 500;
  line-height: 1.45;

  text-align: left;
  vertical-align: middle;
}

.rn-page .rn-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.rn-page .rn-table tbody tr:hover td {
  background: #F0F4FF;
}

.rn-page .rn-table tbody tr:last-child td {
  border-bottom: none;
}

/* ==========================================
   MATA PELAJARAN
========================================== */

.rn-page .rn-subject {
  display: flex;
  align-items: flex-start;
  gap: 12px;

  min-width: 0;
}

.rn-page .rn-subject-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 44px;
  height: 44px;
  flex-shrink: 0;

  border-radius: 12px;

  background: var(--rn-light);
  color: var(--rn-navy);
}

.rn-page .rn-subject-detail {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;

  min-width: 0;
}

.rn-page .rn-subject-name {
  color: var(--rn-dark);

  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;

  overflow-wrap: anywhere;
}

.rn-page .rn-teacher {
  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.4;

  overflow-wrap: anywhere;
}

.rn-page .rn-detail-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;

  margin-top: 5px;

  color: var(--rn-navy);

  font-size: 18px;
  font-weight: 700;
  text-decoration: none;
}

.rn-page .rn-detail-link:hover {
  text-decoration: underline;
}

.rn-page .rn-detail-link svg {
  flex-shrink: 0;
}

/* ==========================================
   NILAI
========================================== */

.rn-page .rn-average {
  color: var(--rn-navy);

  font-size: 23px;
  font-weight: 700;

  white-space: nowrap;
}

.rn-page .rn-average.low {
  color: #B42318;
}

.rn-page .rn-cell-muted {
  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
}

.rn-page .rn-latest {
  color: var(--rn-dark);

  font-size: 20px;
  font-weight: 700;
}

/* ==========================================
   TREN
========================================== */

.rn-page .rn-trend {
  display: inline-flex;
  align-items: center;
  gap: 7px;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 700;

  white-space: nowrap;
}

.rn-page .rn-trend.up {
  color: var(--rn-navy);
}

.rn-page .rn-trend.down {
  color: #B42318;
}

.rn-page .rn-trend.neutral {
  color: var(--rn-muted);
}

/* ==========================================
   STATUS
========================================== */

.rn-page .rn-status-wrap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.rn-page .rn-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  max-width: 100%;
  min-height: 43px;
  padding: 8px 13px;

  border-radius: 999px;

  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;

  white-space: nowrap;
}

.rn-page .rn-status.passed {
  background: #E9EFFF;
  color: var(--rn-dark);
}

.rn-page .rn-status.failed {
  background: #FFF1F2;
  color: #B42318;
}

.rn-page .rn-status.empty {
  background: #F1F5F9;
  color: var(--rn-muted);
}

.rn-page .rn-kkm {
  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
}

/* ==========================================
   LOADING, ERROR, EMPTY
========================================== */

.rn-page .rn-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 17px;

  min-height: 250px;
  padding: 28px 20px;

  border: 1px solid var(--rn-border);
  border-radius: 20px;

  background: #FFFFFF;

  text-align: center;
}

.rn-page .rn-state h2 {
  margin: 0;

  color: var(--rn-dark);

  font-size: 25px;
  font-weight: 700;
}

.rn-page .rn-state p {
  margin: 0;

  color: var(--rn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.rn-page .rn-error {
  color: #B42318 !important;
}

.rn-page .rn-spinner {
  width: 45px;
  height: 45px;

  border: 5px solid var(--rn-light);
  border-top-color: var(--rn-navy);

  border-radius: 50%;
  animation: rn-spin .8s linear infinite;
}

@keyframes rn-spin {
  to {
    transform: rotate(360deg);
  }
}

.rn-page .rn-retry {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;

  min-height: 52px;
  padding: 11px 20px;

  border: none;
  border-radius: 12px;

  background: var(--rn-navy);
  color: #FFFFFF;

  font-size: 18px;
  font-weight: 700;

  cursor: pointer;
}

.rn-page .rn-retry:hover {
  background: var(--rn-blue);
}

.rn-page .rn-empty {
  display: flex;
  align-items: center;
  gap: 12px;

  padding: 20px;

  background: var(--rn-background);
  border-radius: 14px;

  color: var(--rn-muted);
}

.rn-page .rn-empty p {
  margin: 0;

  font-size: 18px;
  font-weight: 500;
}

.rn-page .rn-empty svg {
  flex-shrink: 0;
  color: var(--rn-navy);
}

/* ==========================================
   RESPONSIVE TABLET
========================================== */

@media (max-width: 1280px) {
  .rn-page .rn-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1100px) {
  .rn-page .rn-panel {
    padding: 21px;
  }
}

/* ==========================================
   RESPONSIVE MOBILE
========================================== */

@media (max-width: 640px) {
  .rn-page {
    padding: 12px 0 28px;
  }

  .rn-page .rn-header {
    margin-bottom: 21px;
  }

  .rn-page .rn-title {
    font-size: 28px;
  }

  .rn-page .rn-stats {
    grid-template-columns: 1fr;
    gap: 13px;
    margin-bottom: 21px;
  }

  .rn-page .rn-stat {
    min-height: 0;
    padding: 19px;
  }

  .rn-page .rn-stat-top {
    margin-bottom: 12px;
  }

  .rn-page .rn-stat-value {
    font-size: 28px;
  }

  .rn-page .rn-panel {
    padding: 18px 14px;
    border-radius: 18px;
  }

  .rn-page .rn-panel-header h2 {
    font-size: 23px;
  }

  .rn-page .rn-table {
    min-width: 1240px;
  }

  .rn-page .rn-state {
    padding: 24px 17px;
  }

  .rn-page .rn-empty {
    align-items: flex-start;
  }
}

/* ==========================================
   IPHONE SE
========================================== */

@media (max-width: 375px) {
  .rn-page .rn-title {
    font-size: 26px;
  }

  .rn-page .rn-stat {
    padding: 17px;
  }

  .rn-page .rn-panel {
    padding: 16px 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .rn-page .rn-spinner {
    animation: none;
  }

  .rn-page .rn-stat {
    transition: none;
  }
}
`;

// ==========================================
// WRAPPER HALAMAN
// ==========================================

function PageShell({ children }) {
  return (
    <>
      <style>{styles}</style>

      <div className="rn-page">
        {children}
      </div>
    </>
  );
}

// ==========================================
// HALAMAN REKAP NILAI
// ==========================================

export default function RekapNilai() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // ========================================
  // AMBIL DATA BACKEND
  // ========================================

  useEffect(() => {
    let alive = true;

    async function fetchGrades() {
      setLoading(true);
      setError('');

      try {
        let studentId = getStudentId(
          getChildId()
        );

        if (!studentId) {
          const dashboard =
            await api.getParentDashboard();

          studentId = getStudentId(
            dashboard?.selected
          );
        }

        if (!studentId) {
          throw new Error(
            'Belum ada anak yang terhubung dengan akun ini.'
          );
        }

        const response = await api.getGrades({
          studentId
        });

        if (alive) {
          setData(toOverview(response));
          setLoading(false);
        }
      } catch (err) {
        if (alive) {
          setData(null);
          setError(
            err.message ||
            'Gagal mengambil data nilai.'
          );
          setLoading(false);
        }
      }
    }

    fetchGrades();

    return () => {
      alive = false;
    };
  }, [reloadKey]);

  // ========================================
  // LOADING
  // ========================================

  if (loading) {
    return (
      <PageShell>
        <div className="rn-state">

          <span
            className="rn-spinner"
            aria-hidden="true"
          />

          <p>
            Memuat data rekap nilai...
          </p>

        </div>
      </PageShell>
    );
  }

  // ========================================
  // ERROR
  // ========================================

  if (error) {
    return (
      <PageShell>
        <div className="rn-state">

          <h2>
            Gagal Memuat Rekap Nilai
          </h2>

          <p className="rn-error">
            {error}
          </p>

          <button
            type="button"
            className="rn-retry"
            onClick={() => {
              setReloadKey(
                (value) => value + 1
              );
            }}
          >
            <RefreshCw size={22} />
            Coba Lagi
          </button>

        </div>
      </PageShell>
    );
  }

  // ========================================
  // DATA TIDAK TERSEDIA
  // ========================================

  if (!data) {
    return (
      <PageShell>
        <div className="rn-state">

          <p>
            Data rekap nilai belum tersedia.
          </p>

        </div>
      </PageShell>
    );
  }

  const {
    student,
    subjects,
    summary
  } = data;

  // ========================================
  // TAMPILAN UTAMA
  // ========================================

  return (
    <PageShell>

      {/* HEADER */}

      <header className="rn-header">

        <h1 className="rn-title">
          Rekap Nilai
        </h1>

        <p className="rn-subtitle">
          Pantau perkembangan nilai{' '}
          {student?.name || 'anak Anda'} di
          setiap mata pelajaran.
        </p>

      </header>

      {/* STATISTIK */}

      <NilaiSummary summary={summary} />

      {/* NILAI PER MATA PELAJARAN */}

      <section className="rn-panel">

        <div className="rn-panel-header">

          <h2>
            Nilai per Mata Pelajaran
          </h2>

          <p>
            Pilih mata pelajaran untuk melihat
            rincian setiap penilaian.
          </p>

        </div>

        {subjects.length === 0 ? (
          <div className="rn-empty">

            <BookOpen size={27} />

            <p>
              Belum ada nilai yang tercatat.
            </p>

          </div>
        ) : (
          <SubjectTable
            subjects={subjects}
          />
        )}

      </section>

    </PageShell>
  );
}
