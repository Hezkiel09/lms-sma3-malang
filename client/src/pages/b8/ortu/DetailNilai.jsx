
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  ChevronRight,
  BarChart3,
  Trophy,
  ClipboardList,
  CircleCheck
} from 'lucide-react';

import { presensiSiswaApi as api } from '../../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';

// ==========================================
// HELPER
// ==========================================

const STATUS_LABEL = {
  tuntas: 'Tuntas',
  remedial: 'Remedial'
};

function toNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}

function roundOne(value) {
  const number = toNumber(value);

  return number === null
    ? null
    : Math.round(number * 10) / 10;
}

function formatNumber(value) {
  const number = toNumber(value);

  if (number === null) return '-';

  return number.toLocaleString('id-ID', {
    maximumFractionDigits: 1
  });
}

function formatDate(value) {
  if (!value) return '-';

  const parsed = new Date(
    `${String(value).slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(parsed.getTime())) {
    return '-';
  }

  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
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
// TRANSFORMASI DATA API
// ==========================================

function toDetail(res) {
  const rawItems = Array.isArray(res?.items)
    ? res.items
    : [];

  const subject = Array.isArray(res?.subjects)
    ? res.subjects[0]
    : null;

  if (!subject) return null;

  const kkm =
    toNumber(subject.kkm) ??
    toNumber(res?.summary?.kkm) ??
    75;

  const validItems = rawItems.filter(
    (item) => toNumber(item.score) !== null
  );

  const scores = validItems.map(
    (item) => Number(item.score)
  );

  const total = scores.length;

  const average =
    toNumber(res?.summary?.average) ??
    (
      total > 0
        ? scores.reduce(
            (sum, score) => sum + score,
            0
          ) / total
        : null
    );

  const highest = total > 0
    ? Math.max(...scores)
    : null;

  const delta = total > 1
    ? roundOne(scores[0] - scores[1])
    : null;

  const statusPercent = total > 0
    ? Math.round(
        (
          scores.filter((score) => score >= kkm).length /
          total
        ) * 100
      )
    : null;

  const subjectName =
    subject.subject_name ??
    subject.subject?.name ??
    'Mata Pelajaran';

  return {
    student: res?.student ?? {},

    subject: {
      id:
        subject.subject_id ??
        subject.subject?.id,

      name: subjectName
    },

    kkm,

    summary: {
      average,
      delta,
      highest,
      highest_subject: subjectName,
      total,
      status_percent: statusPercent,
      subject_count: 1
    },

    trend: validItems
      .slice(0, 5)
      .reverse()
      .map((item, index) => ({
        label: `Nilai ${index + 1}`,
        value: Number(item.score)
      })),

    above_kkm:
      total > 0
        ? scores[0] >= kkm
        : null,

    items: validItems.map((item) => {
      const score = Number(item.score);

      return {
        id: item.id,

        date_label: formatDate(item.date),

        type:
          item.type ?? 'penilaian',

        type_label:
          item.type_label ??
          item.type ??
          'Penilaian',

        topic:
          item.topic ??
          item.material ??
          item.materi ??
          item.type_label ??
          item.type ??
          'Penilaian',

        score,

        class_average:
          item.class_average ?? null,

        status:
          score >= kkm
            ? 'tuntas'
            : 'remedial'
      };
    })
  };
}

// ==========================================
// BREADCRUMB
// ==========================================

function Breadcrumb() {
  return (
    <nav
      className="dn-crumb"
      aria-label="Breadcrumb"
    >
      <Link to="/ortu/nilai">
        Rekap Nilai
      </Link>

      <ChevronRight
        size={21}
        strokeWidth={2.2}
      />

      <span>Detail Nilai</span>
    </nav>
  );
}

// ==========================================
// STATISTIK
// ==========================================

function StatCard({
  icon: Icon,
  title,
  value,
  description,
  variant
}) {
  return (
    <article className="dn-stat-card">

      <div className="dn-stat-icon">
        <Icon
          size={25}
          strokeWidth={2.2}
        />
      </div>

      <p className="dn-stat-label">
        {title}
      </p>

      <h3 className="dn-stat-value">
        {value}
      </h3>

      <p
        className={`dn-stat-description ${
          variant ? `dn-${variant}` : ''
        }`}
      >
        {description}
      </p>

    </article>
  );
}

function NilaiStats({ summary }) {
  const delta = summary.delta;

  const deltaDescription =
    delta === null
      ? 'Belum ada perbandingan'
      : delta > 0
        ? `Naik ${formatNumber(delta)} poin`
        : delta < 0
          ? `Turun ${formatNumber(Math.abs(delta))} poin`
          : 'Nilai tetap';

  return (
    <section
      className="dn-stats"
      aria-label="Ringkasan nilai"
    >

      <StatCard
        icon={BarChart3}
        title="Rata-rata Nilai"
        value={formatNumber(summary.average)}
        description={deltaDescription}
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
        value={formatNumber(summary.highest)}
        description={summary.highest_subject}
      />

      <StatCard
        icon={ClipboardList}
        title="Total Penilaian"
        value={summary.total}
        description="Penilaian semester ini"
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
// GRAFIK PERKEMBANGAN NILAI
// ==========================================

function TrendChart({ points, kkm }) {
  const width = 900;
  const height = 340;

  const left = 65;
  const right = 35;
  const top = 38;
  const bottom = 75;

  const chartWidth =
    width - left - right;

  const chartHeight =
    height - top - bottom;

  const getX = (index) => {
    if (points.length <= 1) {
      return left + chartWidth / 2;
    }

    return (
      left +
      (index / (points.length - 1)) *
        chartWidth
    );
  };

  const getY = (value) => {
    const safeValue = Math.min(
      100,
      Math.max(0, Number(value) || 0)
    );

    return (
      top +
      chartHeight -
      (safeValue / 100) * chartHeight
    );
  };

  const coordinates = points.map(
    (point, index) => ({
      x: getX(index),
      y: getY(point.value),
      value: point.value,
      label: point.label
    })
  );

  const linePoints = coordinates
    .map((point) => `${point.x},${point.y}`)
    .join(' ');

  const ticks = [0, 25, 50, 75, 100];

  return (
    <div className="dn-chart-container">

      <svg
        className="dn-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Grafik perkembangan nilai siswa"
      >

        {/* GARIS DAN LABEL SUMBU Y */}

        {ticks.map((tick) => (
          <g key={tick}>

            <line
              x1={left}
              y1={getY(tick)}
              x2={width - right}
              y2={getY(tick)}
              stroke="#E3E9F5"
              strokeWidth="2"
            />

            <text
              x={left - 12}
              y={getY(tick) + 6}
              textAnchor="end"
              fill="#52627A"
              fontSize="18"
              fontWeight="500"
            >
              {tick}
            </text>

          </g>
        ))}

        {/* GARIS KKM */}

        <line
          x1={left}
          y1={getY(kkm)}
          x2={width - right}
          y2={getY(kkm)}
          stroke="#6477BB"
          strokeWidth="3"
          strokeDasharray="9 7"
        />

        {/* GARIS NILAI */}

        {coordinates.length > 1 && (
          <polyline
            points={linePoints}
            fill="none"
            stroke="#10058F"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* TITIK DAN LABEL NILAI */}

        {coordinates.map((point, index) => (
          <g key={index}>

            <circle
              cx={point.x}
              cy={point.y}
              r="8"
              fill="#10058F"
              stroke="#FFFFFF"
              strokeWidth="3"
            />

            <text
              x={point.x}
              y={point.y - 18}
              textAnchor="middle"
              fill="#10058F"
              fontSize="20"
              fontWeight="700"
            >
              {formatNumber(point.value)}
            </text>

            <text
              x={point.x}
              y={height - 28}
              textAnchor="middle"
              fill="#52627A"
              fontSize="18"
              fontWeight="500"
            >
              {point.label}
            </text>

          </g>
        ))}

      </svg>

      {/* LEGENDA */}

      <div className="dn-chart-legend">

        <span>
          <i className="dn-legend-line" />
          Perkembangan Nilai
        </span>

        <span>
          <i className="dn-legend-dash" />
          KKM ({formatNumber(kkm)})
        </span>

      </div>

    </div>
  );
}

// ==========================================
// TABEL RIWAYAT PENILAIAN
// ==========================================

function AssessmentTable({ items, kkm }) {
  return (
    <div className="dn-table-scroll">

      <table className="dn-table">

        <colgroup>
          <col style={{ width: '16%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '21%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '8%' }} />
          <col style={{ width: '16%' }} />
          <col style={{ width: '15%' }} />
        </colgroup>

        <thead>
          <tr>
            <th scope="col">Tanggal</th>
            <th scope="col">Jenis</th>
            <th scope="col">Materi</th>
            <th scope="col">Nilai</th>
            <th scope="col">KKM</th>
            <th scope="col">Rata-rata Kelas</th>
            <th scope="col">Status</th>
          </tr>
        </thead>

        <tbody>

          {items.map((item, index) => (
            <tr
              key={
                item.id ??
                `${item.date_label}-${index}`
              }
            >

              {/* TANGGAL */}

              <td className="dn-date">
                {item.date_label}
              </td>

              {/* JENIS */}

              <td>
                <span className="dn-type">
                  {item.type_label}
                </span>
              </td>

              {/* MATERI */}

              <td className="dn-topic">
                {item.topic}
              </td>

              {/* NILAI */}

              <td>
                <span
                  className={`dn-score ${
                    item.score < kkm
                      ? 'dn-score-low'
                      : ''
                  }`}
                >
                  {formatNumber(item.score)}
                </span>
              </td>

              {/* KKM */}

              <td className="dn-muted">
                {formatNumber(kkm)}
              </td>

              {/* RATA-RATA KELAS */}

              <td className="dn-muted">
                {formatNumber(
                  item.class_average
                )}
              </td>

              {/* STATUS */}

              <td>
                <span
                  className={`dn-status ${
                    item.status === 'tuntas'
                      ? 'dn-status-ok'
                      : 'dn-status-warning'
                  }`}
                >
                  {STATUS_LABEL[item.status] ??
                    item.status}
                </span>
              </td>

            </tr>
          ))}

        </tbody>

      </table>

    </div>
  );
}

// ==========================================
// CSS DETAIL NILAI
// ==========================================

const detailNilaiCss = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@500;700&display=swap');

/* ==========================================
   GLOBAL
========================================== */

.dn-page {
  --dn-navy: #10058F;
  --dn-dark: #172554;
  --dn-blue: #1E3A8A;
  --dn-light: #EAF1FF;
  --dn-muted: #52627A;
  --dn-border: #DFE5F1;
  --dn-bg: #F4F5FC;

  width: 100%;
  min-width: 0;

  padding: 18px 0 36px;

  color: var(--dn-dark);

  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.dn-page,
.dn-page *,
.dn-page *::before,
.dn-page *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.dn-page :is(
  p, span, a, td, th, button, small
) {
  font-weight: 500;
}

.dn-page :is(
  h1, h2, h3, b, strong
) {
  font-weight: 700;
}

.dn-page a {
  text-decoration: none;
}

/* ==========================================
   BREADCRUMB
========================================== */

.dn-page .dn-crumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;

  gap: 10px;
  margin-bottom: 22px;
}

.dn-page .dn-crumb a {
  color: var(--dn-navy);

  font-size: 18px;
  font-weight: 700;
}

.dn-page .dn-crumb a:hover {
  text-decoration: underline;
}

.dn-page .dn-crumb span {
  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
}

.dn-page .dn-crumb svg {
  color: var(--dn-muted);
  flex-shrink: 0;
}

/* ==========================================
   JUDUL HALAMAN
========================================== */

.dn-page .dn-header {
  margin-bottom: 24px;
}

.dn-page .dn-title {
  margin: 0;

  color: var(--dn-dark);

  font-size: 32px;
  font-weight: 700;
  line-height: 1.25;
}

.dn-page .dn-subtitle {
  margin: 10px 0 0;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

/* ==========================================
   KARTU STATISTIK
========================================== */

.dn-page .dn-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));

  width: 100%;
  gap: 16px;

  margin-bottom: 24px;
}

.dn-page .dn-stat-card {
  display: flex;
  flex-direction: column;

  min-width: 0;
  min-height: 190px;

  padding: 21px;

  background: #FFFFFF;
  border: 1px solid var(--dn-border);
  border-radius: 19px;

  box-shadow: 0 4px 16px rgba(16,5,143,.045);

  transition:
    transform .2s ease,
    box-shadow .2s ease;
}

.dn-page .dn-stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(16,5,143,.08);
}

.dn-page .dn-stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 47px;
  height: 47px;
  flex-shrink: 0;

  margin-bottom: 14px;

  border-radius: 13px;

  background: var(--dn-light);
  color: var(--dn-navy);
}

.dn-page .dn-stat-label {
  margin: 0 0 8px;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.4;
}

.dn-page .dn-stat-value {
  margin: 0 0 7px;

  color: var(--dn-navy);

  font-size: 31px;
  font-weight: 700;
  line-height: 1.2;
}

.dn-page .dn-stat-description {
  margin: 0;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.4;

  overflow-wrap: anywhere;
}

.dn-page .dn-stat-description.dn-up {
  color: var(--dn-blue);
}

.dn-page .dn-stat-description.dn-down {
  color: #B42318;
}

/* ==========================================
   PANEL
========================================== */

.dn-page .dn-panel {
  width: 100%;
  min-width: 0;

  margin-top: 24px;
  padding: 25px;

  background: #FFFFFF;

  border: 1px solid var(--dn-border);
  border-radius: 21px;

  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.dn-page .dn-panel-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;

  gap: 16px;
  margin-bottom: 23px;
}

.dn-page .dn-panel-heading h2 {
  margin: 0;

  color: var(--dn-dark);

  font-size: 25px;
  font-weight: 700;
  line-height: 1.35;
}

.dn-page .dn-panel-heading p {
  margin: 8px 0 0;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

/* ==========================================
   BADGE KKM
========================================== */

.dn-page .dn-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  padding: 10px 15px;

  border-radius: 999px;

  font-size: 18px;
  font-weight: 700;

  white-space: nowrap;
}

.dn-page .dn-badge-ok {
  background: #E9EFFF;
  color: var(--dn-dark);

  border: 1px solid #CBD6F5;
}

.dn-page .dn-badge-warning {
  background: #FFF1F2;
  color: #B42318;

  border: 1px solid #FECDD3;
}

/* ==========================================
   GRAFIK NILAI
========================================== */

.dn-page .dn-chart-container {
  width: 100%;
  min-width: 0;

  overflow-x: auto;
  overflow-y: hidden;

  -webkit-overflow-scrolling: touch;
}

.dn-page .dn-chart {
  display: block;

  width: 100%;
  min-width: 650px;

  height: auto;
  overflow: visible;
}

.dn-page .dn-chart text {
  font-family: 'Roboto', Arial, sans-serif;
}

.dn-page .dn-chart-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;

  gap: 22px;
  margin-top: 14px;
}

.dn-page .dn-chart-legend span {
  display: inline-flex;
  align-items: center;

  gap: 10px;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
}

.dn-page .dn-legend-line {
  width: 30px;
  height: 4px;

  border-radius: 999px;

  background: var(--dn-navy);
}

.dn-page .dn-legend-dash {
  width: 30px;
  height: 4px;

  background: repeating-linear-gradient(
    to right,
    #6477BB 0 8px,
    transparent 8px 13px
  );
}

/* ==========================================
   TABEL RIWAYAT PENILAIAN
========================================== */

.dn-page .dn-table-scroll {
  width: 100%;
  max-width: 100%;
  min-width: 0;

  overflow-x: auto;
  overflow-y: hidden;

  border: 1px solid var(--dn-border);
  border-radius: 16px;

  background: #FFFFFF;

  -webkit-overflow-scrolling: touch;
}

.dn-page .dn-table {
  width: 100%;
  min-width: 1220px;

  table-layout: fixed;

  border-collapse: separate;
  border-spacing: 0;

  background: #FFFFFF;
}

/* HEADER TABEL */

.dn-page .dn-table thead th {
  padding: 19px 16px;

  background: var(--dn-light);
  border-bottom: 1px solid #DCE4F5;

  color: var(--dn-dark);

  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;

  text-align: left;
  vertical-align: middle;

  white-space: normal;
}

.dn-page .dn-table thead th:first-child {
  border-top-left-radius: 15px;
}

.dn-page .dn-table thead th:last-child {
  border-top-right-radius: 15px;
}

/* BARIS TABEL */

.dn-page .dn-table tbody td {
  min-width: 0;
  padding: 19px 16px;

  color: var(--dn-dark);
  background: #FFFFFF;

  border-bottom: 1px solid #E9EDF4;

  font-size: 18px;
  font-weight: 500;
  line-height: 1.45;

  text-align: left;
  vertical-align: middle;
}

.dn-page .dn-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.dn-page .dn-table tbody tr:hover td {
  background: #F0F4FF;
}

.dn-page .dn-table tbody tr:last-child td {
  border-bottom: none;
}

/* TANGGAL */

.dn-page .dn-date {
  color: var(--dn-muted) !important;

  font-size: 18px;
  font-weight: 500;

  white-space: nowrap;
}

/* JENIS PENILAIAN */

.dn-page .dn-type {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  max-width: 100%;
  padding: 9px 12px;

  border-radius: 11px;

  background: var(--dn-light);
  color: var(--dn-blue);

  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;

  overflow-wrap: anywhere;
}

/* MATERI */

.dn-page .dn-topic {
  color: var(--dn-dark) !important;

  font-size: 18px;
  font-weight: 700;

  overflow-wrap: anywhere;
}

/* NILAI */

.dn-page .dn-score {
  color: var(--dn-navy);

  font-size: 22px;
  font-weight: 700;

  white-space: nowrap;
}

.dn-page .dn-score-low {
  color: #B42318;
}

/* KKM DAN RATA-RATA */

.dn-page .dn-muted {
  color: var(--dn-muted) !important;

  font-size: 18px;
  font-weight: 500;

  white-space: nowrap;
}

/* STATUS */

.dn-page .dn-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  min-height: 44px;
  max-width: 100%;

  padding: 9px 13px;

  border-radius: 999px;

  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;

  white-space: nowrap;
}

.dn-page .dn-status-ok {
  color: var(--dn-dark);
  background: #E9EFFF;
}

.dn-page .dn-status-warning {
  color: #B42318;
  background: #FFF1F2;
}

/* ==========================================
   LOADING, EMPTY, ERROR
========================================== */

.dn-page .dn-empty,
.dn-page .dn-message {
  margin: 18px 0;

  color: var(--dn-muted);

  font-size: 18px;
  font-weight: 500;
  line-height: 1.5;
}

.dn-page .dn-error {
  color: #B42318;
}

.dn-page .dn-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;

  margin-top: 19px;
  padding: 12px 20px;

  border-radius: 12px;

  background: var(--dn-navy);
  color: #FFFFFF;

  font-size: 18px;
  font-weight: 700;
}

.dn-page .dn-back:hover {
  background: var(--dn-blue);
}

/* ==========================================
   TABLET
========================================== */

@media (max-width: 1280px) {
  .dn-page .dn-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 1100px) {
  .dn-page .dn-title {
    font-size: 29px;
  }

  .dn-page .dn-panel {
    padding: 22px;
  }
}

/* ==========================================
   MOBILE
========================================== */

@media (max-width: 640px) {
  .dn-page {
    padding: 12px 0 28px;
  }

  .dn-page .dn-title {
    font-size: 27px;
  }

  .dn-page .dn-header {
    margin-bottom: 21px;
  }

  .dn-page .dn-stats {
    grid-template-columns: 1fr;

    gap: 13px;
    margin-bottom: 22px;
  }

  .dn-page .dn-stat-card {
    min-height: 0;
    padding: 19px;
  }

  .dn-page .dn-stat-icon {
    margin-bottom: 12px;
  }

  .dn-page .dn-stat-value {
    font-size: 29px;
  }

  .dn-page .dn-panel {
    padding: 18px 14px;
    margin-top: 21px;

    border-radius: 18px;
  }

  .dn-page .dn-panel-heading {
    align-items: flex-start;
    margin-bottom: 19px;
  }

  .dn-page .dn-panel-heading h2 {
    font-size: 23px;
  }

  .dn-page .dn-table {
    min-width: 1220px;
  }

  .dn-page .dn-chart {
    min-width: 650px;
  }

  .dn-page .dn-chart-legend {
    gap: 13px;
  }
}

/* ==========================================
   IPHONE SE
========================================== */

@media (max-width: 375px) {
  .dn-page .dn-title {
    font-size: 25px;
  }

  .dn-page .dn-stat-card {
    padding: 17px;
  }

  .dn-page .dn-panel {
    padding: 16px 12px;
  }

  .dn-page .dn-badge {
    white-space: normal;
    text-align: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dn-page .dn-stat-card {
    transition: none;
  }
}
`;

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function DetailNilai() {
  const { subjectId } = useParams();

  const [state, setState] = useState({
    loading: true,
    data: null,
    error: ''
  });

  // ========================================
  // AMBIL DATA BACKEND
  // ========================================

  useEffect(() => {
    let alive = true;

    async function fetchDetail() {
      try {
        setState({
          loading: true,
          data: null,
          error: ''
        });

        let studentId = getStudentId(getChildId());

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

        const result = await api.getGrades({
          studentId,
          subjectId
        });

        if (alive) {
          setState({
            loading: false,
            data: toDetail(result),
            error: ''
          });
        }
      } catch (error) {
        if (alive) {
          setState({
            loading: false,
            data: null,
            error:
              error.message ||
              'Gagal mengambil data nilai.'
          });
        }
      }
    }

    fetchDetail();

    return () => {
      alive = false;
    };
  }, [subjectId]);

  // ========================================
  // LOADING
  // ========================================

  if (state.loading) {
    return (
      <div className="dn-page">
        <style>{detailNilaiCss}</style>

        <p className="dn-message">
          Memuat detail nilai...
        </p>
      </div>
    );
  }

  // ========================================
  // ERROR
  // ========================================

  if (state.error) {
    return (
      <div className="dn-page">
        <style>{detailNilaiCss}</style>

        <Breadcrumb />

        <p className="dn-message dn-error">
          {state.error}
        </p>
      </div>
    );
  }

  const data = state.data;

  // ========================================
  // DATA KOSONG
  // ========================================

  if (!data) {
    return (
      <div className="dn-page">
        <style>{detailNilaiCss}</style>

        <Breadcrumb />

        <h1 className="dn-title">
          Mata Pelajaran Tidak Ditemukan
        </h1>

        <p className="dn-subtitle">
          Data detail nilai untuk mata pelajaran
          ini belum tersedia.
        </p>

        <Link
          to="/ortu/nilai"
          className="dn-back"
        >
          Kembali ke Rekap Nilai
        </Link>
      </div>
    );
  }

  const {
    student,
    subject,
    summary,
    trend,
    items,
    above_kkm
  } = data;

  // ========================================
  // RENDER HALAMAN
  // ========================================

  return (
    <div className="dn-page">
      <style>{detailNilaiCss}</style>

      {/* BREADCRUMB */}

      <Breadcrumb />

      {/* HEADER */}

      <header className="dn-header">

        <h1 className="dn-title">
          Detail Nilai {subject.name}
        </h1>

        <p className="dn-subtitle">
          Pantau perkembangan dan hasil setiap
          penilaian{' '}
          {student?.name || 'siswa'}.
        </p>

      </header>

      {/* STATISTIK */}

      <NilaiStats summary={summary} />

      {/* GRAFIK NILAI */}

      <section className="dn-panel">

        <div className="dn-panel-heading">

          <div>
            <h2>Perkembangan Nilai</h2>

            <p>
              Tren lima penilaian terakhir
              pada mata pelajaran {subject.name}.
            </p>
          </div>

          {above_kkm !== null && (
            <span
              className={`dn-badge ${
                above_kkm
                  ? 'dn-badge-ok'
                  : 'dn-badge-warning'
              }`}
            >
              {above_kkm
                ? 'Di atas KKM'
                : 'Di bawah KKM'}
            </span>
          )}

        </div>

        {trend.length > 0 ? (
          <TrendChart
            points={trend}
            kkm={data.kkm}
          />
        ) : (
          <p className="dn-empty">
            Belum ada data perkembangan nilai.
          </p>
        )}

      </section>

      {/* RIWAYAT PENILAIAN */}

      <section className="dn-panel">

        <div className="dn-panel-heading">

          <div>
            <h2>Riwayat Penilaian</h2>

            <p>
              Daftar tugas, kuis, dan ulangan
              yang telah dinilai.
            </p>
          </div>

        </div>

        {items.length === 0 ? (
          <p className="dn-empty">
            Belum ada penilaian untuk mata
            pelajaran ini.
          </p>
        ) : (
          <AssessmentTable
            items={items}
            kkm={data.kkm}
          />
        )}

      </section>

    </div>
  );
}
