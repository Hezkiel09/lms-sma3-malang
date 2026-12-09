
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Check,
  Save,
  Users,
  AlertCircle,
  ClipboardList,
  Clock3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  UserCheck,
} from "lucide-react";

import {
  presensiGuruApi,
  PRESENSI_SOURCE,
} from "../../../services/presensiGuruApi";

/* =========================================
   TEMA
========================================= */

const C = {
  navy: "#172338",
  navyLight: "#243b5a",
  blue: "#253b91",
  blueLight: "#eef2ff",
  muted: "#64748b",
  line: "#e2e8f0",
  background: "#f7f8fc",
  white: "#ffffff",
  success: "#15803d",
  successBg: "#ecfdf3",
  danger: "#dc2626",
  dangerBg: "#fef2f2",
};

const statusOptions = [
  {
    value: "hadir",
    label: "Hadir",
    color: "#15803d",
    bg: "#ecfdf3",
  },
  {
    value: "izin",
    label: "Izin",
    color: "#c2410c",
    bg: "#fff7ed",
  },
  {
    value: "sakit",
    label: "Sakit",
    color: "#be123c",
    bg: "#fff1f2",
  },
  {
    value: "alpha",
    label: "Alfa",
    color: "#475569",
    bg: "#f1f5f9",
  },
  {
    value: "bolos",
    label: "Tidak Mengikuti Mapel",
    color: "#991b1b",
    bg: "#fee2e2",
  },
  {
    value: "dispensasi",
    label: "Dispensasi",
    color: "#6d28d9",
    bg: "#f3e8ff",
  },
];

const primaryButton = {
  border: `1px solid ${C.navy}`,
  borderRadius: 10,
  background: C.navy,
  color: "#fff",
  padding: "13px 18px",
  fontSize: 18,
  fontWeight: 700,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 9,
  fontFamily: "inherit",
};

const outlineButton = {
  ...primaryButton,
  background: "#fff",
  color: C.navy,
  border: `1px solid ${C.line}`,
};

function getToken() {
  return PRESENSI_SOURCE === "mock"
    ? null
    : sessionStorage.getItem("b8-teacher-token");
}

/* =========================================
   KOMPONEN STATUS
========================================= */

function StatusBadge({ status }) {
  const option = statusOptions.find(
    (item) => item.value === status
  );

  return (
    <span
      className="pm-status-badge"
      style={{
        background: option?.bg || "#f1f5f9",
        color: option?.color || C.muted,
      }}
    >
      <span className="pm-status-dot" />
      {option?.label || "-"}
    </span>
  );
}

/* =========================================
   KARTU RINGKASAN
========================================= */

function SummaryCard({ title, value, color, icon: Icon }) {
  return (
    <div className="pm-summary-card">
      <div className="pm-summary-top">
        <span>{title}</span>

        <span className="pm-summary-icon">
          <Icon size={21} />
        </span>
      </div>

      <strong style={{ color: color || C.navy }}>
        {value}
      </strong>
    </div>
  );
}

/* =========================================
   KOMPONEN INFORMASI
========================================= */

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="pm-info-item">
      <span className="pm-info-icon">
        <Icon size={20} />
      </span>

      <div>
        <small>{label}</small>
        <b>{value || "-"}</b>
      </div>
    </div>
  );
}

/* =========================================
   HALAMAN PRESENSI MANUAL
========================================= */

export default function PresensiManual() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [students, setStudents] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [called, setCalled] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");

  /* =====================================
     LOAD DATA
  ===================================== */

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await presensiGuruApi.getSesi(
        getToken(),
        sessionId
      );

      if (data.method !== "manual") {
        navigate(`/guru/presensi/sesi/${sessionId}`, {
          replace: true,
        });
        return;
      }

      setSession(data);

      setStudents(
        (data.attendances || []).map((item) => ({
          ...item,
          status: item.recorded_at
            ? item.status
            : "hadir",
          notes: item.notes || "",
        }))
      );

      setActiveIndex(0);
      setCalled([]);
      setDirty(false);
    } catch (err) {
      setError(
        err.message || "Gagal memuat data presensi."
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* =====================================
     DATA AKTIF
  ===================================== */

  const active = students[activeIndex];

  const summary = {
    total: students.length,

    hadir: students.filter(
      (s) => s.status === "hadir"
    ).length,

    izin: students.filter(
      (s) => s.status === "izin"
    ).length,

    sakit: students.filter(
      (s) => s.status === "sakit"
    ).length,

    alpha: students.filter(
      (s) => s.status === "alpha"
    ).length,

    bolos: students.filter(
      (s) => s.status === "bolos"
    ).length,

    dispensasi: students.filter(
      (s) => s.status === "dispensasi"
    ).length,
  };

  const isClosed = session?.state !== "open";

  const completion = students.length
    ? Math.round(
        (called.length / students.length) * 100
      )
    : 0;

  /* =====================================
     UPDATE DATA SISWA
  ===================================== */

  function updateStudent(id, field, value) {
    if (isClosed) return;

    setStudents((current) =>
      current.map((student) =>
        student.id === id
          ? { ...student, [field]: value }
          : student
      )
    );

    setDirty(true);
    setError("");
  }

  /* =====================================
     NAVIGASI SISWA
  ===================================== */

  function callStudent(index) {
    if (index < 0 || index >= students.length) return;

    setActiveIndex(index);

    setCalled((current) =>
      current.includes(index)
        ? current
        : [...current, index]
    );
  }

  function nextStudent() {
    callStudent(activeIndex + 1);
  }

  function previousStudent() {
    callStudent(activeIndex - 1);
  }

  /* =====================================
     SIMPAN PRESENSI
  ===================================== */

  async function handleSave() {
    if (isClosed || saving) return;

    setError("");

    if (students.length === 0) {
      setError("Daftar siswa masih kosong.");
      return;
    }

    setSaving(true);

    try {
      const changes = students.map((student) => ({
        attendanceId: student.id,
        status: student.status,
        notes: student.notes?.trim() || "",
      }));

      await presensiGuruApi.simpanPresensiManual(
        getToken(),
        sessionId,
        changes
      );

      setDirty(false);

      navigate("/guru/presensi", {
        replace: true,
        state: {
          successMessage:
            "Presensi manual berhasil disimpan.",
        },
      });
    } catch (err) {
      setError(
        err.message || "Gagal menyimpan presensi."
      );
    } finally {
      setSaving(false);
    }
  }

  /* =====================================
     KEMBALI KE DASHBOARD
  ===================================== */

  function backToDashboard() {
    if (
      dirty &&
      !window.confirm(
        "Ada perubahan yang belum disimpan. Yakin ingin kembali?"
      )
    ) {
      return;
    }

    navigate("/guru/presensi");
  }

  /* =====================================
     LOADING
  ===================================== */

  if (loading) {
    return (
      <div className="pm-page">
        <style>{`
          .pm-page {
            font-family: var(--font-sans, 'Roboto', Arial, sans-serif);
            color: #172338;
            padding: 30px;
          }
          .pm-loading {
            text-align: center;
            padding: 70px 20px;
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 17px;
          }
          .pm-loading h2 {
            font-size: 20px;
          }
          .pm-loading p {
            font-size: 18px;
            color: #64748b;
          }
        `}</style>

        <div className="pm-loading">
          <ClipboardList
            size={42}
            color={C.blue}
          />

          <h2>Memuat Presensi</h2>

          <p>
            Mohon tunggu, daftar siswa sedang disiapkan.
          </p>
        </div>
      </div>
    );
  }

  /* =====================================
     SESSION TIDAK DITEMUKAN
  ===================================== */

  if (!session) {
    return (
      <div className="pm-page">
        <style>{`
          .pm-page {
            font-family: var(--font-sans, 'Roboto', Arial, sans-serif);
            color: #172338;
          }
          .pm-error-page {
            background: white;
            border: 1px solid #e2e8f0;
            padding: 35px;
            border-radius: 17px;
            text-align: center;
          }
          .pm-error-page p {
            font-size: 18px;
            color: #64748b;
          }
        `}</style>

        <div className="pm-error-page">
          <AlertCircle
            size={42}
            color={C.danger}
          />

          <h2>Sesi Presensi Tidak Ditemukan</h2>

          <p>
            {error || "Data sesi tidak tersedia."}
          </p>

          <button
            type="button"
            style={outlineButton}
            onClick={() => navigate("/guru/presensi")}
          >
            <ArrowLeft size={19} />
            Kembali ke Presensi
          </button>
        </div>
      </div>
    );
  }

  /* =====================================
     RENDER UTAMA
  ===================================== */

  return (
    <div className="pm-page">

      <style>{`

        .pm-page {
          color: ${C.navy};
          font-family: var(--font-sans, 'Roboto', Arial, sans-serif);
          font-size: 18px;
          padding-bottom: 45px;
          width: 100%;
        }

        .pm-page * {
          box-sizing: border-box;
        }

        .pm-page button,
        .pm-page textarea {
          font-family: var(--font-sans, 'Roboto', Arial, sans-serif);
          font-size: 18px;
        }

        .pm-page button:focus-visible,
        .pm-page textarea:focus-visible {
          outline: 3px solid #a5b4fc;
          outline-offset: 3px;
        }

        .pm-page button:disabled {
          cursor: not-allowed;
          opacity: .5;
        }

        /* BREADCRUMB */

        .pm-breadcrumb {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 22px;
          font-size: 18px;
          color: ${C.muted};
        }

        .pm-breadcrumb button {
          border: 0;
          padding: 0;
          background: transparent;
          color: ${C.blue};
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .pm-breadcrumb strong {
          color: ${C.navy};
        }

        /* HEADER */

        .pm-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 23px;
        }

        .pm-heading h1 {
          font-size: 28px;
          font-weight: 800;
          margin: 0 0 9px;
          color: ${C.navy};
        }

        .pm-heading p {
          font-size: 18px;
          line-height: 1.6;
          color: ${C.muted};
          margin: 0;
        }

        .pm-session-status {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 11px 16px;
          border-radius: 10px;
          font-size: 18px;
          font-weight: 700;
        }

        .pm-session-status.open {
          background: ${C.successBg};
          color: ${C.success};
        }

        .pm-session-status.closed {
          background: ${C.dangerBg};
          color: ${C.danger};
        }

        .pm-session-status.pending {
          background: ${C.blueLight};
          color: ${C.blue};
        }

        /* PANEL */

        .pm-panel {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
          padding: 24px;
          min-width: 0;
        }

        /* SESSION INFO */

        .pm-session-info {
          margin-bottom: 22px;
        }

        .pm-info-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 17px;
          margin-top: 22px;
        }

        .pm-info-item {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }

        .pm-info-icon {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 11px;
          background: ${C.blueLight};
          color: ${C.blue};
        }

        .pm-info-item small {
          display: block;
          color: ${C.muted};
          font-size: 18px;
          margin-bottom: 5px;
        }

        .pm-info-item b {
          display: block;
          font-size: 18px;
          color: ${C.navy};
          overflow-wrap: anywhere;
        }

        .pm-session-topic {
          padding-bottom: 19px;
          border-bottom: 1px solid ${C.line};
        }

        .pm-session-topic h3 {
          font-size: 18px;
          margin: 0 0 9px;
        }

        .pm-session-topic p {
          font-size: 18px;
          line-height: 1.6;
          color: ${C.muted};
          margin: 0;
        }

        .pm-instruction {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          margin-top: 20px;
          background: ${C.blueLight};
          border: 1px solid #d9def7;
          border-radius: 12px;
          color: ${C.navy};
          font-size: 18px;
          line-height: 1.6;
        }

        .pm-instruction svg {
          color: ${C.blue};
          flex-shrink: 0;
          margin-top: 2px;
        }

        /* ALERT */

        .pm-alert {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          margin-bottom: 19px;
          border-radius: 12px;
          background: ${C.dangerBg};
          border: 1px solid #fecaca;
          color: ${C.danger};
          font-size: 18px;
          line-height: 1.5;
        }

        .pm-alert svg {
          flex-shrink: 0;
        }

        /* SUMMARY */

        .pm-summary-heading {
          font-size: 20px;
          font-weight: 800;
          margin: 0 0 16px;
        }

        .pm-summary {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 23px;
        }

        .pm-summary-card {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 14px;
          padding: 19px;
          min-width: 0;
          transition: .2s;
        }

        .pm-summary-card:hover {
          border-color: #a5b4fc;
          transform: translateY(-2px);
        }

        .pm-summary-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }

        .pm-summary-top > span:first-child {
          color: ${C.muted};
          font-size: 18px;
        }

        .pm-summary-icon {
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          background: ${C.blueLight};
          color: ${C.blue};
          border-radius: 10px;
          flex-shrink: 0;
        }

        .pm-summary-card strong {
          display: block;
          font-size: 28px;
          font-weight: 800;
          margin-top: 13px;
        }

        /* PROGRESS */

        .pm-progress-panel {
          padding: 19px 22px;
          margin-bottom: 23px;
          background: white;
          border: 1px solid ${C.line};
          border-radius: 14px;
        }

        .pm-progress-top {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          align-items: center;
          margin-bottom: 12px;
        }

        .pm-progress-top b {
          font-size: 18px;
        }

        .pm-progress-top span {
          color: ${C.blue};
          font-weight: 800;
          font-size: 18px;
        }

        .pm-progress-track {
          height: 10px;
          background: #e9edf5;
          border-radius: 20px;
          overflow: hidden;
        }

        .pm-progress-fill {
          height: 100%;
          background: ${C.navy};
          border-radius: 20px;
          transition: width .25s;
        }

        /* MAIN LAYOUT */

        .pm-layout {
          display: grid;
          grid-template-columns:
            minmax(0, 1.2fr)
            minmax(330px, .8fr);
          gap: 20px;
          align-items: start;
        }

        .pm-student-list {
          padding: 0;
          overflow: hidden;
        }

        .pm-list-header {
          padding: 21px;
          border-bottom: 1px solid ${C.line};
        }

        .pm-list-header h2 {
          font-size: 18px;
          margin: 0;
          font-weight: 800;
        }

        .pm-list-header p {
          color: ${C.muted};
          font-size: 18px;
          line-height: 1.5;
          margin: 8px 0 0;
        }

        .pm-list-body {
          max-height: 590px;
          overflow-y: auto;
        }

        /* STUDENT ROW */

        .pm-student-row {
          display: grid;
          grid-template-columns: 34px minmax(0, 1fr) auto;
          align-items: center;
          gap: 13px;
          padding: 15px 19px;
          border-bottom: 1px solid #edf0f5;
          cursor: pointer;
          transition: background .15s;
        }

        .pm-student-row:hover {
          background: ${C.background};
        }

        .pm-student-row.active {
          background: ${C.blueLight};
          border-left: 4px solid ${C.blue};
          padding-left: 15px;
        }

        .pm-student-number {
          width: 33px;
          height: 33px;
          display: grid;
          place-items: center;
          border-radius: 9px;
          background: ${C.background};
          color: ${C.muted};
          font-size: 18px;
          font-weight: 700;
        }

        .pm-student-row.active .pm-student-number {
          background: ${C.blue};
          color: white;
        }

        .pm-student-name {
          min-width: 0;
        }

        .pm-student-name b {
          display: block;
          color: ${C.navy};
          font-size: 18px;
          overflow-wrap: anywhere;
        }

        .pm-student-name small {
          display: block;
          margin-top: 5px;
          color: ${C.muted};
          font-size: 18px;
        }

        .pm-student-extra {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 9px;
        }

        .pm-called {
          color: ${C.success};
          font-size: 18px;
          font-weight: 700;
        }

        .pm-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 12px;
          border-radius: 9px;
          font-size: 18px;
          font-weight: 700;
          white-space: nowrap;
        }

        .pm-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: currentColor;
        }

        /* ACTIVE STUDENT */

        .pm-active-panel {
          position: sticky;
          top: 20px;
        }

        .pm-active-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-bottom: 19px;
          border-bottom: 1px solid ${C.line};
        }

        .pm-active-icon {
          width: 47px;
          height: 47px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: ${C.blueLight};
          color: ${C.blue};
        }

        .pm-active-heading h2 {
          font-size: 18px;
          font-weight: 800;
          margin: 0;
        }

        .pm-active-heading p {
          color: ${C.muted};
          font-size: 18px;
          margin: 5px 0 0;
        }

        .pm-active-name {
          margin: 21px 0;
        }

        .pm-active-name h3 {
          font-size: 22px;
          font-weight: 800;
          margin: 0 0 7px;
          overflow-wrap: anywhere;
        }

        .pm-active-name p {
          font-size: 18px;
          color: ${C.muted};
          margin: 0;
        }

        .pm-field-label {
          display: block;
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 13px;
        }

        /* STATUS BUTTON */

        .pm-status-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 11px;
        }

        .pm-status-button {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          min-height: 49px;
          border: 1px solid ${C.line};
          border-radius: 10px;
          background: white;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .pm-status-button:hover:not(:disabled) {
          filter: brightness(.97);
        }

        .pm-status-button.selected {
          border-width: 2px;
        }

        /* NOTES */

        .pm-notes {
          margin-top: 23px;
        }

        .pm-notes label {
          display: block;
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 10px;
        }

        .pm-form-input {
          width: 100%;
          min-height: 105px;
          border: 1px solid ${C.line};
          border-radius: 10px;
          padding: 13px;
          font-size: 18px;
          color: ${C.navy};
          background: white;
          resize: vertical;
          line-height: 1.6;
        }

        .pm-form-input:focus {
          border-color: ${C.blue};
        }

        .pm-form-input:disabled {
          background: ${C.background};
          cursor: not-allowed;
        }

        .pm-notes-info {
          color: ${C.muted};
          font-size: 18px;
          margin-top: 7px;
        }

        /* NAVIGATION */

        .pm-bottom {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-top: 22px;
        }

        .pm-bottom button {
          flex: 1;
        }

        /* EMPTY */

        .pm-empty {
          text-align: center;
          padding: 40px 20px;
          color: ${C.muted};
        }

        .pm-empty h3 {
          color: ${C.navy};
          font-size: 18px;
        }

        .pm-empty p {
          font-size: 18px;
        }

        /* SAVE PANEL */

        .pm-save-panel {
          margin-top: 23px;
          padding: 24px;
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
        }

        .pm-save-content {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 18px;
        }

        .pm-save-content h3 {
          font-size: 18px;
          margin: 0 0 8px;
        }

        .pm-save-content p {
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.6;
          margin: 0;
        }

        .pm-save-actions {
          display: flex;
          gap: 11px;
          flex-wrap: wrap;
        }

        .pm-save-actions button {
          min-height: 49px;
        }

        /* FOOTNOTE */

        .pm-footer-note {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 14px;
          margin-top: 16px;
          border-radius: 10px;
          background: ${C.background};
          color: ${C.muted};
          font-size: 18px;
          line-height: 1.5;
        }

        .pm-footer-note svg {
          flex-shrink: 0;
          margin-top: 2px;
        }

        /* BUTTON */

        .pm-primary,
        .pm-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 13px 18px;
          border-radius: 10px;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .pm-primary {
          border: 1px solid ${C.navy};
          background: ${C.navy};
          color: white;
        }

        .pm-primary:hover:not(:disabled) {
          background: ${C.navyLight};
        }

        .pm-secondary {
          border: 1px solid ${C.line};
          background: white;
          color: ${C.navy};
        }

        .pm-secondary:hover:not(:disabled) {
          background: ${C.background};
        }

        /* RESPONSIVE */

        @media(max-width: 1100px) {
          .pm-layout {
            grid-template-columns: 1fr;
          }

          .pm-active-panel {
            position: static;
          }

          .pm-info-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media(max-width: 750px) {
          .pm-summary {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .pm-info-grid {
            grid-template-columns: 1fr;
          }

          .pm-heading h1 {
            font-size: 24px;
          }

          .pm-panel {
            padding: 19px;
          }

          .pm-student-list {
            padding: 0;
          }

          .pm-student-row {
            padding: 13px;
            gap: 9px;
          }

          .pm-student-row.active {
            padding-left: 9px;
          }

          .pm-student-extra {
            flex-direction: column;
            align-items: flex-end;
          }

          .pm-called {
            display: none;
          }
        }

        @media(max-width: 480px) {
          .pm-summary {
            gap: 9px;
          }

          .pm-summary-card {
            padding: 13px;
          }

          .pm-summary-card strong {
            font-size: 22px;
          }

          .pm-summary-top > span:first-child {
            font-size: 18px;
          }

          .pm-status-badge {
            font-size: 18px;
            padding: 7px 9px;
          }

          .pm-student-name b {
            font-size: 18px;
          }

          .pm-bottom {
            flex-direction: column;
          }

          .pm-bottom button {
            width: 100%;
          }

          .pm-save-actions {
            width: 100%;
          }

          .pm-save-actions button {
            flex: 1;
          }

          .pm-session-status {
            width: 100%;
            justify-content: center;
          }
        }

      `}</style>

      {/* =================================
          BREADCRUMB
      ================================= */}

      <div className="pm-breadcrumb">
        <button
          type="button"
          onClick={backToDashboard}
        >
          Presensi
        </button>

        <span>/</span>

        <strong>Presensi Manual</strong>
      </div>

      {/* =================================
          HEADER
      ================================= */}

      <div className="pm-header">
        <div className="pm-heading">
          <h1>Presensi Manual</h1>

          <p>
            Kelola dan catat kehadiran siswa secara langsung.
          </p>
        </div>

        <span
          className={`pm-session-status ${
            isClosed
              ? "closed"
              : dirty
                ? "pending"
                : session.manual_saved_at
                  ? "open"
                  : "pending"
          }`}
        >
          {isClosed ? (
            <>
              <AlertCircle size={20} />
              Presensi Ditutup
            </>
          ) : dirty ? (
            <>
              <AlertCircle size={20} />
              Belum Disimpan
            </>
          ) : session.manual_saved_at ? (
            <>
              <CheckCircle2 size={20} />
              Tersimpan
            </>
          ) : (
            <>
              <Clock3 size={20} />
              Belum Disimpan
            </>
          )}
        </span>
      </div>

      {/* =================================
          INFORMASI SESI
      ================================= */}

      <section className="pm-panel pm-session-info">

        <div className="pm-session-topic">
          <h3>
            {session.topic || "Materi Pembelajaran"}
          </h3>

          <p>
            {session.learning_outcome ||
              "Tidak ada sub capaian pembelajaran."}
          </p>
        </div>

        <div className="pm-info-grid">
          <InfoItem
            icon={Users}
            label="Kelas"
            value={
              `Kelas ${session.schedule?.class?.name || "-"}`
            }
          />

          <InfoItem
            icon={BookOpen}
            label="Mata Pelajaran"
            value={session.schedule?.subject?.name}
          />

          <InfoItem
            icon={CalendarDays}
            label="Pertemuan"
            value={`#${session.meeting_number}`}
          />

          <InfoItem
            icon={Clock3}
            label="Waktu"
            value={
              `${session.time?.start || "-"} - ${
                session.time?.end || "-"
              } WIB`
            }
          />
        </div>

        <div className="pm-instruction">
          <Users size={22} />

          <span>
            Semua siswa memiliki pilihan awal <b>Hadir</b>.
            Panggil siswa satu per satu dan ubah status
            kehadirannya jika diperlukan. Catatan bersifat
            <b> opsional </b> untuk semua status.
          </span>
        </div>
      </section>

      {/* =================================
          ERROR
      ================================= */}

      {error && (
        <div className="pm-alert" role="alert">
          <AlertCircle size={22} />
          <span>{error}</span>
        </div>
      )}

      {/* =================================
          RINGKASAN KEHADIRAN
      ================================= */}

      <h2 className="pm-summary-heading">
        Ringkasan Kehadiran
      </h2>

      <div className="pm-summary">

        <SummaryCard
          title="Total Siswa"
          value={summary.total}
          icon={Users}
        />

        <SummaryCard
          title="Hadir"
          value={summary.hadir}
          color="#15803d"
          icon={CheckCircle2}
        />

        <SummaryCard
          title="Izin"
          value={summary.izin}
          color="#c2410c"
          icon={ClipboardList}
        />

        <SummaryCard
          title="Sakit"
          value={summary.sakit}
          color="#be123c"
          icon={AlertCircle}
        />

        <SummaryCard
          title="Alfa"
          value={summary.alpha}
          color="#475569"
          icon={Users}
        />

        <SummaryCard
          title="Tidak Mengikuti Mapel"
          value={summary.bolos}
          color="#991b1b"
          icon={AlertCircle}
        />

        <SummaryCard
          title="Dispensasi"
          value={summary.dispensasi}
          color="#6d28d9"
          icon={ClipboardList}
        />

      </div>

      {/* =================================
          PROGRESS
      ================================= */}

      <section className="pm-progress-panel">
        <div className="pm-progress-top">
          <b>Progres Pemanggilan Siswa</b>
          <span>
            {called.length} / {students.length} Siswa
          </span>
        </div>

        <div
          className="pm-progress-track"
          role="progressbar"
          aria-valuenow={completion}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="pm-progress-fill"
            style={{
              width: `${completion}%`,
            }}
          />
        </div>
      </section>

      {/* =================================
          DAFTAR & ABSENSI
      ================================= */}

      <div className="pm-layout">

        {/* DAFTAR SISWA */}

        <section className="pm-panel pm-student-list">

          <div className="pm-list-header">
            <h2>Daftar Siswa</h2>

            <p>
              Pilih nama siswa untuk mengatur status
              kehadirannya.
              {" "}
              {called.length} dari {students.length}
              {" "}siswa sudah dipanggil.
            </p>
          </div>

          <div className="pm-list-body">

            {students.length > 0 ? (
              students.map((item, index) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-current={
                    index === activeIndex
                      ? "true"
                      : undefined
                  }
                  className={`pm-student-row ${
                    index === activeIndex
                      ? "active"
                      : ""
                  }`}
                  onClick={() => callStudent(index)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" ||
                      event.key === " "
                    ) {
                      event.preventDefault();
                      callStudent(index);
                    }
                  }}
                >
                  <span className="pm-student-number">
                    {index + 1}
                  </span>

                  <div className="pm-student-name">
                    <b>
                      {item.student?.name || "Nama siswa"}
                    </b>

                    <small>
                      NIS {item.student?.nis || "-"}
                    </small>
                  </div>

                  <div className="pm-student-extra">
                    <StatusBadge status={item.status} />

                    {called.includes(index) && (
                      <span className="pm-called">
                        <Check size={16} />
                        Dipanggil
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="pm-empty">
                <Users size={40} />

                <h3>Belum Ada Siswa</h3>

                <p>
                  Daftar siswa untuk kelas ini belum tersedia.
                </p>
              </div>
            )}

          </div>
        </section>

        {/* ABSENSI SISWA AKTIF */}

        <aside className="pm-panel pm-active-panel">

          {active ? (
            <>
              <div className="pm-active-heading">
                <span className="pm-active-icon">
                  <UserCheck size={25} />
                </span>

                <div>
                  <h2>Absensi Siswa</h2>

                  <p>
                    Siswa {activeIndex + 1} dari {students.length}
                  </p>
                </div>
              </div>

              <div className="pm-active-name">
                <h3>
                  {active.student?.name || "Nama siswa"}
                </h3>

                <p>
                  NIS {active.student?.nis || "-"}
                </p>
              </div>

              {/* STATUS */}

              <label className="pm-field-label">
                Status Kehadiran
              </label>

              <div className="pm-status-grid">

                {statusOptions.map((option) => {
                  const selected =
                    active.status === option.value;

                  return (
                    <button
                      type="button"
                      key={option.value}
                      disabled={isClosed}
                      aria-pressed={selected}
                      className={`pm-status-button ${
                        selected ? "selected" : ""
                      }`}
                      onClick={() => {
                        updateStudent(
                          active.id,
                          "status",
                          option.value
                        );

                        setCalled((current) =>
                          current.includes(activeIndex)
                            ? current
                            : [...current, activeIndex]
                        );
                      }}
                      style={{
                        background: selected
                          ? option.bg
                          : "#fff",
                        borderColor: selected
                          ? option.color
                          : C.line,
                        color: option.color,
                      }}
                    >
                      {selected && (
                        <Check size={18} />
                      )}

                      {option.label}
                    </button>
                  );
                })}

              </div>

              {/* CATATAN */}

              <div className="pm-notes">
                <label htmlFor="pm-note">
                  Catatan (Opsional)
                </label>

                <textarea
                  id="pm-note"
                  className="pm-form-input"
                  rows={4}
                  disabled={isClosed}
                  placeholder="Tambahkan catatan jika diperlukan..."
                  value={active.notes || ""}
                  onChange={(event) =>
                    updateStudent(
                      active.id,
                      "notes",
                      event.target.value
                    )
                  }
                />

                <p className="pm-notes-info">
                  Catatan tidak wajib diisi untuk semua
                  status kehadiran.
                </p>
              </div>

              {/* NAVIGASI */}

              <div className="pm-bottom">

                <button
                  type="button"
                  disabled={activeIndex === 0}
                  className="pm-secondary"
                  onClick={previousStudent}
                >
                  <ChevronLeft size={20} />
                  Sebelumnya
                </button>

                <button
                  type="button"
                  disabled={
                    activeIndex === students.length - 1
                  }
                  className="pm-primary"
                  onClick={nextStudent}
                >
                  Selanjutnya
                  <ArrowRight size={20} />
                </button>

              </div>

            </>
          ) : (
            <div className="pm-empty">
              <Users size={42} />
              <h3>Tidak Ada Siswa</h3>
              <p>Daftar siswa masih kosong.</p>
            </div>
          )}

        </aside>

      </div>

      {/* =================================
          SIMPAN PRESENSI
      ================================= */}

      <section className="pm-save-panel">

        <div className="pm-save-content">

          <div>
            <h3>Simpan Hasil Presensi</h3>

            <p>
              Periksa kembali status kehadiran seluruh
              siswa sebelum menyimpan data presensi.
            </p>
          </div>

          <div className="pm-save-actions">

            <button
              type="button"
              className="pm-secondary"
              onClick={backToDashboard}
            >
              <ArrowLeft size={19} />
              Batal
            </button>

            <button
              type="button"
              className="pm-primary"
              disabled={saving || isClosed || students.length === 0}
              onClick={handleSave}
            >
              <Save size={19} />

              {saving
                ? "Menyimpan..."
                : "Simpan Presensi"}
            </button>

          </div>

        </div>

        <div className="pm-footer-note">
          <AlertCircle size={20} />

          <span>
            Setelah berhasil disimpan, Anda akan diarahkan
            kembali ke Dashboard Presensi Guru.
            Pastikan semua data sudah benar sebelum menyimpan.
          </span>
        </div>

        {PRESENSI_SOURCE === "mock" && (
          <div className="pm-footer-note">
            <CheckCircle2 size={20} />

            <span>
              Mode demo aktif. Data presensi menggunakan
              penyimpanan simulasi.
            </span>
          </div>
        )}

      </section>

    </div>
  );
}
