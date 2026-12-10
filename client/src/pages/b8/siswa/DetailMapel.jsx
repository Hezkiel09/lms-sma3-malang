
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BookOpen,
  Clock,
  CheckCircle2,
  TriangleAlert,
  ChevronRight,
  CalendarDays,
  User,
  ArrowLeft,
  ClipboardList,
  GraduationCap,
  Info
} from 'lucide-react';

import { presensiSiswaApi } from '../../../services/presensiSiswaApi';

// ==========================================
// KONFIGURASI STATUS
// ==========================================

const STATUS_LABELS = {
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
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_')
    .replace('alpha', 'alfa');

  if (
    [
      'bolos',
      'tidak_mengikuti',
      'tidak_mengikuti_mapel',
      'tidak_hadir_mapel',
      'tidak_masuk_mapel',
      'mangkir_mapel'
    ].includes(status)
  ) {
    return 'tidak_mengikuti_mapel';
  }

  return status;
}

function formatNumber(value) {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toLocaleString('id-ID', {
        maximumFractionDigits: 1
      })
    : '-';
}

function formatPercent(value) {
  if (value === null || value === undefined || value === '') {
    return '-';
  }

  return `${formatNumber(value)}%`;
}

// ==========================================
// KOMPONEN BREADCRUMB
// ==========================================

function Breadcrumb({ subjectName }) {
  return (
    <nav className="dm-breadcrumb" aria-label="Breadcrumb">
      <Link to="/siswa/presensi/riwayat">
        Riwayat Presensi
      </Link>

      <ChevronRight size={20} />

      <span>{subjectName || 'Detail Mata Pelajaran'}</span>
    </nav>
  );
}

// ==========================================
// KOMPONEN STATUS
// ==========================================

function StatusBadge({ status, label }) {
  const normalized = normalizeStatus(status);

  return (
    <span className={`dm-status dm-status-${normalized || 'empty'}`}>
      <span className="dm-status-dot" />
      {label || STATUS_LABELS[normalized] || status || '-'}
    </span>
  );
}

// ==========================================
// KOMPONEN RINGKASAN
// ==========================================

function SummaryCard({ icon: Icon, label, value, description }) {
  return (
    <article className="dm-summary-card">
      <div className="dm-summary-icon">
        <Icon size={25} />
      </div>

      <span className="dm-summary-label">{label}</span>

      <strong className="dm-summary-value">{value}</strong>

      <small>{description}</small>
    </article>
  );
}

// ==========================================
// CSS
// ==========================================

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');

.detail-mapel-page {
  --navy: #10058F;
  --dark: #172554;
  --muted: #52627A;
  --light: #EAF1FF;
  --border: #DFE5F1;
  --danger: #B42318;

  width: 100%;
  min-width: 0;
  padding: 16px 0 35px;
  color: var(--dark);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  line-height: 1.5;
}

.detail-mapel-page *,
.detail-mapel-page *::before,
.detail-mapel-page *::after {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.detail-mapel-page p,
.detail-mapel-page span,
.detail-mapel-page a,
.detail-mapel-page small,
.detail-mapel-page th,
.detail-mapel-page td,
.detail-mapel-page button,
.detail-mapel-page input,
.detail-mapel-page textarea,
.detail-mapel-page select {
  font-size: 18px;
}

.detail-mapel-page h1,
.detail-mapel-page h2,
.detail-mapel-page h3,
.detail-mapel-page strong,
.detail-mapel-page b {
  font-weight: 700;
}

.detail-mapel-page a {
  text-decoration: none;
}

/* BREADCRUMB */

.detail-mapel-page .dm-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 9px;
  margin-bottom: 22px;
  color: var(--muted);
}

.detail-mapel-page .dm-breadcrumb a {
  color: var(--navy);
  font-weight: 700;
}

.detail-mapel-page .dm-breadcrumb svg {
  flex-shrink: 0;
}

.detail-mapel-page .dm-breadcrumb span {
  color: var(--muted);
}

/* HEADER */

.detail-mapel-page .dm-heading {
  margin-bottom: 24px;
}

.detail-mapel-page .dm-heading h1 {
  margin: 0 0 8px;
  color: var(--dark);
  font-size: 28px;
  line-height: 1.3;
}

.detail-mapel-page .dm-heading p {
  margin: 0;
  color: var(--muted);
}

/* HERO */

.detail-mapel-page .dm-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(280px, .7fr);
  align-items: center;
  gap: 25px;
  padding: 25px;
  margin-bottom: 24px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.detail-mapel-page .dm-hero-info {
  display: flex;
  align-items: flex-start;
  gap: 18px;
  min-width: 0;
}

.detail-mapel-page .dm-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 62px;
  height: 62px;
  flex-shrink: 0;
  border-radius: 16px;
  background: var(--light);
  color: var(--navy);
}

.detail-mapel-page .dm-hero-content {
  min-width: 0;
}

.detail-mapel-page .dm-label {
  display: block;
  margin-bottom: 5px;
  color: var(--muted);
  font-weight: 600;
}

.detail-mapel-page .dm-hero-content h2 {
  margin: 0 0 9px;
  color: var(--dark);
  font-size: 24px;
  overflow-wrap: anywhere;
}

.detail-mapel-page .dm-teacher,
.detail-mapel-page .dm-student {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 5px 0;
  color: var(--muted);
}

.detail-mapel-page .dm-teacher svg {
  color: var(--navy);
  flex-shrink: 0;
}

.detail-mapel-page .dm-student {
  padding-left: 27px;
}

/* KEHADIRAN */

.detail-mapel-page .dm-attendance {
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 15px;
  background: #F8FAFF;
}

.detail-mapel-page .dm-attendance-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 13px;
}

.detail-mapel-page .dm-attendance-top span {
  color: var(--muted);
}

.detail-mapel-page .dm-attendance-top strong {
  color: var(--navy);
  font-size: 24px;
}

.detail-mapel-page .dm-progress {
  width: 100%;
  height: 12px;
  overflow: hidden;
  border-radius: 999px;
  background: #E1E7F3;
}

.detail-mapel-page .dm-progress-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--navy);
  transition: width .3s ease;
}

.detail-mapel-page .dm-progress-fill.low {
  background: #C2414E;
}

.detail-mapel-page .dm-status-good,
.detail-mapel-page .dm-status-warning {
  display: block;
  margin-top: 12px;
  font-weight: 600;
}

.detail-mapel-page .dm-status-good {
  color: #166534;
}

.detail-mapel-page .dm-status-warning {
  color: var(--danger);
}

/* SUMMARY */

.detail-mapel-page .dm-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.detail-mapel-page .dm-summary-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  min-height: 175px;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: #FFFFFF;
  box-shadow: 0 4px 16px rgba(16,5,143,.04);
}

.detail-mapel-page .dm-summary-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  margin-bottom: 12px;
  border-radius: 13px;
  background: var(--light);
  color: var(--navy);
}

.detail-mapel-page .dm-summary-label {
  margin-bottom: 5px;
  color: var(--muted);
}

.detail-mapel-page .dm-summary-value {
  margin-bottom: 5px;
  color: var(--navy);
  font-size: 20px;
  overflow-wrap: anywhere;
}

.detail-mapel-page .dm-summary-card small {
  color: var(--muted);
}

/* PANEL */

.detail-mapel-page .dm-panel {
  width: 100%;
  min-width: 0;
  padding: 25px;
  margin-bottom: 24px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 4px 18px rgba(16,5,143,.045);
}

.detail-mapel-page .dm-panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 22px;
}

.detail-mapel-page .dm-panel-heading h3 {
  margin: 0 0 7px;
  font-size: 22px;
}

.detail-mapel-page .dm-panel-heading p {
  margin: 0;
  color: var(--muted);
}

.detail-mapel-page .dm-panel-heading > svg {
  flex-shrink: 0;
  color: var(--navy);
}

/* TABLE */

.detail-mapel-page .dm-table-wrapper {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: 15px;
}

.detail-mapel-page .dm-table {
  width: 100%;
  min-width: 950px;
  border-collapse: separate;
  border-spacing: 0;
}

.detail-mapel-page .dm-table th {
  padding: 17px 15px;
  border-bottom: 1px solid var(--border);
  background: var(--light);
  color: var(--dark);
  text-align: left;
}

.detail-mapel-page .dm-table td {
  padding: 18px 15px;
  border-bottom: 1px solid #E9EDF4;
  vertical-align: middle;
}

.detail-mapel-page .dm-table tbody tr:nth-child(even) td {
  background: #F8FAFF;
}

.detail-mapel-page .dm-table tbody tr:last-child td {
  border-bottom: none;
}

.detail-mapel-page .dm-table td strong {
  color: var(--dark);
}

.detail-mapel-page .dm-time {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 7px;
  color: var(--muted);
}

.detail-mapel-page .dm-time svg {
  flex-shrink: 0;
}

/* STATUS BADGE */

.detail-mapel-page .dm-status {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  max-width: 100%;
  padding: 8px 11px;
  border-radius: 9px;
  font-weight: 700;
  overflow-wrap: anywhere;
}

.detail-mapel-page .dm-status-dot {
  width: 9px;
  height: 9px;
  flex-shrink: 0;
  border-radius: 50%;
  background: currentColor;
}

.detail-mapel-page .dm-status-hadir {
  background: #E8EDFF;
  color: var(--navy);
}

.detail-mapel-page .dm-status-izin {
  background: #FFF3D9;
  color: #925400;
}

.detail-mapel-page .dm-status-sakit {
  background: #E3EDFF;
  color: #1E40AF;
}

.detail-mapel-page .dm-status-alfa {
  background: #FEEBEC;
  color: var(--danger);
}

.detail-mapel-page .dm-status-dispensasi {
  background: #EBEDFF;
  color: #3730A3;
}

.detail-mapel-page .dm-status-tidak_mengikuti_mapel {
  background: #FFF3DF;
  color: #925400;
  border: 1px solid #F3D7A8;
}

.detail-mapel-page .dm-status-empty {
  background: #F1F5F9;
  color: var(--muted);
}

/* EMPTY */

.detail-mapel-page .dm-no-meetings {
  padding: 30px 20px;
  border: 1px dashed #CBD5E1;
  border-radius: 14px;
  color: var(--muted);
  text-align: center;
}

/* NOTICE */

.detail-mapel-page .dm-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 22px;
  padding: 16px 18px;
  border: 1px solid #D5DFFA;
  border-radius: 13px;
  background: #EAF1FF;
  color: #1E3A8A;
}

.detail-mapel-page .dm-notice.warning {
  border-color: #FECDD3;
  background: #FFF1F2;
  color: var(--danger);
}

.detail-mapel-page .dm-notice svg {
  flex-shrink: 0;
}

.detail-mapel-page .dm-notice p {
  margin: 0;
}

/* FOOTER */

.detail-mapel-page .dm-footer {
  display: flex;
  justify-content: flex-start;
}

.detail-mapel-page .dm-footer a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  padding: 11px 18px;
  border: 1px solid var(--navy);
  border-radius: 11px;
  background: #FFFFFF;
  color: var(--navy);
  font-weight: 700;
  transition: background .2s ease;
}

.detail-mapel-page .dm-footer a:hover {
  background: var(--light);
}

/* LOADING & ERROR */

.detail-mapel-page .dm-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 13px;
  min-height: 230px;
  padding: 25px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: #FFFFFF;
  text-align: center;
}

.detail-mapel-page .dm-state h2 {
  margin: 0;
  font-size: 22px;
}

.detail-mapel-page .dm-state p {
  margin: 0;
  color: var(--muted);
}

.detail-mapel-page .dm-error-text {
  color: var(--danger) !important;
}

/* RESPONSIVE */

@media (max-width: 900px) {
  .detail-mapel-page .dm-hero {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 700px) {
  .detail-mapel-page .dm-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 540px) {
  .detail-mapel-page {
    padding: 12px 0 28px;
  }

  .detail-mapel-page .dm-heading h1 {
    font-size: 26px;
  }

  .detail-mapel-page .dm-hero {
    padding: 17px;
    gap: 17px;
  }

  .detail-mapel-page .dm-hero-info {
    gap: 12px;
  }

  .detail-mapel-page .dm-icon {
    width: 50px;
    height: 50px;
  }

  .detail-mapel-page .dm-hero-content h2 {
    font-size: 20px;
  }

  .detail-mapel-page .dm-summary {
    gap: 10px;
  }

  .detail-mapel-page .dm-summary-card {
    min-height: 160px;
    padding: 13px;
  }

  .detail-mapel-page .dm-summary-value {
    font-size: 18px;
  }

  .detail-mapel-page .dm-panel {
    padding: 17px 13px;
  }

  .detail-mapel-page .dm-panel-heading h3 {
    font-size: 20px;
  }

  .detail-mapel-page .dm-attendance {
    padding: 16px;
  }
}

@media (max-width: 360px) {
  .detail-mapel-page .dm-summary {
    grid-template-columns: 1fr;
  }
}
`;

// ==========================================
// HALAMAN UTAMA
// ==========================================

export default function DetailMapel() {
  const { subjectId } = useParams();

  const [data, setData] = useState(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    setData(undefined);
    setError('');

    presensiSiswaApi
      .getSubject(subjectId)
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((err) => {
        if (!active) return;

        if (err.status === 404) {
          setData(null);
        } else {
          setError(
            err.message || 'Gagal memuat detail presensi.'
          );
        }
      });

    return () => {
      active = false;
    };
  }, [subjectId]);

  // LOADING

  if (data === undefined && !error) {
    return (
      <div className="detail-mapel-page">
        <style>{styles}</style>

        <div className="dm-state">
          <BookOpen size={36} color="#10058F" />
          <h2>Memuat Detail Presensi</h2>
          <p>Mohon tunggu, data sedang diproses.</p>
        </div>
      </div>
    );
  }

  // ERROR

  if (error) {
    return (
      <div className="detail-mapel-page">
        <style>{styles}</style>

        <div className="dm-state">
          <TriangleAlert size={38} color="#B42318" />
          <h2>Gagal Memuat Data</h2>
          <p className="dm-error-text">{error}</p>

          <Link to="/siswa/presensi/riwayat" className="dm-footer">
            <ArrowLeft size={20} />
            Kembali ke Riwayat Presensi
          </Link>
        </div>
      </div>
    );
  }

  // DATA TIDAK DITEMUKAN

  if (!data) {
    return (
      <div className="detail-mapel-page">
        <style>{styles}</style>

        <div className="dm-state">
          <BookOpen size={40} color="#10058F" />
          <h2>Mata Pelajaran Tidak Ditemukan</h2>

          <p>
            Data mata pelajaran tidak tersedia.
            Silakan kembali ke halaman riwayat presensi.
          </p>

          <Link to="/siswa/presensi/riwayat">
            <ArrowLeft size={20} />
            Kembali ke Riwayat
          </Link>
        </div>
      </div>
    );
  }

  const {
    subject,
    teacher,
    summary = {},
    meetings = [],
    student,
    notice
  } = data;

  const attendancePercent = Number(summary.percent);

  const progress = Number.isFinite(attendancePercent)
    ? Math.min(100, Math.max(0, attendancePercent))
    : 0;

  const aboveThreshold =
    data.above_threshold ?? false;

  return (
    <div className="detail-mapel-page">

      <style>{styles}</style>

      {/* BREADCRUMB */}

      <Breadcrumb subjectName={subject?.name} />

      {/* JUDUL */}

      <header className="dm-heading">
        <h1>
          Detail Presensi {subject?.name || 'Mata Pelajaran'}
        </h1>

        <p>
          Pantau riwayat kehadiran dan materi setiap pertemuan
          mata pelajaran.
        </p>
      </header>

      {/* INFORMASI MATA PELAJARAN */}

      <section className="dm-hero">

        <div className="dm-hero-info">

          <div className="dm-icon">
            <BookOpen size={30} />
          </div>

          <div className="dm-hero-content">

            <span className="dm-label">
              MATA PELAJARAN
            </span>

            <h2>{subject?.name || '-'}</h2>

            <p className="dm-teacher">
              <User size={20} />
              {teacher?.name || '-'}
            </p>

            <p className="dm-student">
              Siswa: {student?.name || '-'}
            </p>

          </div>
        </div>

        {/* PERSENTASE KEHADIRAN */}

        <div className="dm-attendance">

          <div className="dm-attendance-top">
            <span>Persentase Kehadiran</span>

            <strong>
              {formatPercent(summary.percent)}
            </strong>
          </div>

          <div className="dm-progress">
            <div
              className={`dm-progress-fill ${
                aboveThreshold ? '' : 'low'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>

          <span
            className={
              aboveThreshold
                ? 'dm-status-good'
                : 'dm-status-warning'
            }
          >
            {summary.level ||
              (aboveThreshold
                ? 'Kehadiran memenuhi batas'
                : 'Perlu perhatian')}
          </span>

        </div>

      </section>

      {/* RINGKASAN */}

      <section className="dm-summary">

        <SummaryCard
          icon={ClipboardList}
          label="Total Pertemuan"
          value={meetings.length}
          description="Pertemuan tercatat"
        />

        <SummaryCard
          icon={BookOpen}
          label="Mata Pelajaran"
          value={subject?.name || '-'}
          description="Mata pelajaran aktif"
        />

        <SummaryCard
          icon={GraduationCap}
          label="Nama Guru"
          value={teacher?.name || '-'}
          description="Guru pengampu"
        />

      </section>

      {/* RIWAYAT PERTEMUAN */}

      <section className="dm-panel">

        <div className="dm-panel-heading">

          <div>
            <h3>Riwayat Pertemuan</h3>

            <p>
              Rincian materi dan kehadiran{' '}
              {student?.name || 'siswa'} pada setiap pertemuan.
            </p>
          </div>

          <CalendarDays size={27} />

        </div>

        {meetings.length > 0 ? (

          <div className="dm-table-wrapper">

            <table className="dm-table">

              <thead>
                <tr>
                  <th>Pertemuan</th>
                  <th>Tanggal &amp; Waktu</th>
                  <th>Materi</th>
                  <th>Sub Capaian Pembelajaran</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>

                {meetings.map((meeting, index) => (

                  <tr key={meeting.session_id ?? index}>

                    <td>
                      <strong>
                        #{meeting.number ?? index + 1}
                      </strong>
                    </td>

                    <td>
                      <strong>
                        {meeting.date_label || '-'}
                      </strong>

                      <small className="dm-time">
                        <Clock size={19} />
                        {meeting.time || '-'}
                      </small>
                    </td>

                    <td>
                      {meeting.topic || '-'}
                    </td>

                    <td>
                      {meeting.learning_outcome || '-'}
                    </td>

                    <td>
                      <StatusBadge
                        status={meeting.status}
                        label={meeting.label}
                      />
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        ) : (

          <div className="dm-no-meetings">
            <CalendarDays
              size={35}
              color="#10058F"
            />

            <p>
              Belum ada pertemuan yang tercatat
              untuk mata pelajaran ini.
            </p>
          </div>

        )}

        {/* INFORMASI STATUS */}

        {notice && (
          <div
            className={`dm-notice ${
              aboveThreshold ? '' : 'warning'
            }`}
          >
            {aboveThreshold
              ? <CheckCircle2 size={23} />
              : <TriangleAlert size={23} />
            }

            <p>{notice}</p>
          </div>
        )}

        {!notice && meetings.some(
          (meeting) =>
            normalizeStatus(meeting.status) ===
            'tidak_mengikuti_mapel'
        ) && (
          <div className="dm-notice warning">
            <Info size={23} />

            <p>
              Terdapat catatan mata pelajaran yang tidak diikuti.
              Perhatikan riwayat pertemuan untuk mengetahui
              tanggal dan materi terkait.
            </p>
          </div>
        )}

      </section>

      {/* KEMBALI */}

      <div className="dm-footer">
        <Link to="/siswa/presensi/riwayat">
          <ArrowLeft size={21} />
          Kembali ke Riwayat Presensi
        </Link>
      </div>

    </div>
  );
}
