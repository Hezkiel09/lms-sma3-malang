
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  Info,
  LockKeyhole,
  Users,
  BookOpen,
  X,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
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

const panel = {
  padding: 25,
  background: C.white,
  border: `1px solid ${C.line}`,
  borderRadius: 17,
};

const inputStyle = {
  width: "100%",
  minHeight: 49,
  border: `1px solid ${C.line}`,
  borderRadius: 10,
  padding: "12px 14px",
  fontFamily: "inherit",
  fontSize: 18,
  background: C.white,
  color: C.navy,
};

const outlineButton = {
  border: `1px solid ${C.line}`,
  borderRadius: 10,
  background: C.white,
  color: C.navy,
  padding: "13px 18px",
  fontSize: 18,
  fontWeight: 600,
  fontFamily: "inherit",
  cursor: "pointer",
};

const primaryButton = {
  ...outlineButton,
  borderColor: C.navy,
  background: C.navy,
  color: C.white,
  display: "inline-flex",
  justifyContent: "center",
  alignItems: "center",
  gap: 9,
  fontWeight: 700,
};

function getToken() {
  if (PRESENSI_SOURCE === "mock") return null;
  return sessionStorage.getItem("b8-teacher-token");
}

function getToday() {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date());
}

function formatDate(date) {
  if (!date) return "-";

  const parsed = new Date(`${date}T12:00:00+07:00`);

  if (Number.isNaN(parsed.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(parsed);
}

/* =========================================
   KOMPONEN UMUM
========================================= */

function Label({ children, required = false }) {
  return (
    <label className="bp-label">
      {children}
      {required && (
        <span style={{ color: C.danger }}> *</span>
      )}
    </label>
  );
}

function Section({ number, title, description, children }) {
  return (
    <section className="bp-section">
      <div className="bp-section-heading">
        <span className="bp-section-number">
          {number}
        </span>

        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>

      {children}
    </section>
  );
}

function Toggle({ value, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={`bp-toggle ${value ? "active" : ""}`}
    >
      <span />
    </button>
  );
}

function Setting({
  title,
  description,
  value,
  onChange,
  disabled,
}) {
  return (
    <div className="bp-setting">
      <div className="bp-setting-info">
        <b>{title}</b>
        <p>{description}</p>
      </div>

      <Toggle
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </div>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="bp-summary-row">
      <span>{label}</span>
      <b>{value || "-"}</b>
    </div>
  );
}

function AlertMessage({ type = "error", children }) {
  return (
    <div
      className={`bp-alert ${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      {type === "error" ? (
        <AlertCircle size={21} />
      ) : (
        <CheckCircle2 size={21} />
      )}
      <span>{children}</span>
    </div>
  );
}

/* =========================================
   MODAL SUKSES
========================================= */

function SuccessModal({
  session,
  jadwal,
  onDashboard,
  onView,
}) {
  const manual = session.method === "manual";

  return (
    <div className="bp-overlay">
      <div
        className="bp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bp-success-title"
      >
        <div className="bp-success-icon">
          <Check size={35} strokeWidth={3} />
        </div>

        <h2 id="bp-success-title">
          Presensi Berhasil Dibuat!
        </h2>

        <p className="bp-modal-description">
          {manual
            ? "Daftar siswa sudah siap untuk diabsen secara manual oleh guru."
            : "Sesi presensi berhasil dibuat. Siswa dapat mulai mengisi melalui aplikasi sesuai pengaturan sesi."}
        </p>

        <div className="bp-modal-details">
          <SummaryRow
            label="Kelas"
            value={`Kelas ${jadwal?.class?.name || "-"} · ${
              jadwal?.subject?.name || "-"
            }`}
          />

          <SummaryRow
            label="Jadwal"
            value={`Sesi ${session.session_number ?? "-"} · ${
              jadwal?.time?.start || "-"
            } - ${jadwal?.time?.end || "-"}`}
          />

          <SummaryRow
            label="Tanggal"
            value={formatDate(session.date)}
          />

          <SummaryRow
            label="Pertemuan"
            value={`#${session.meeting_number ?? "-"}`}
          />

          <SummaryRow
            label="Materi"
            value={session.topic}
          />

          <SummaryRow
            label="Metode"
            value={
              manual ? "Manual oleh Guru" : "Diisi Siswa"
            }
          />
        </div>

        <div className="bp-modal-notes">
          <div>
            <Check size={19} />
            <span>
              {manual
                ? "Semua siswa memiliki pilihan awal Hadir."
                : "Siswa yang belum mengisi akan tampil sebagai Belum Mengisi."}
            </span>
          </div>

          <div>
            <Clock3 size={19} />
            <span>
              {manual
                ? "Guru perlu menekan Simpan Presensi setelah melakukan absensi."
                : "Guru dapat memantau status siswa melalui halaman Sesi Berlangsung."}
            </span>
          </div>

          {PRESENSI_SOURCE === "mock" && (
            <div>
              <Info size={19} />
              <span>
                Mode demo: data tersimpan di browser.
              </span>
            </div>
          )}
        </div>

        <div className="bp-modal-actions">
          <button
            type="button"
            className="bp-secondary"
            onClick={onDashboard}
          >
            Kembali ke Presensi
          </button>

          <button
            type="button"
            className="bp-primary"
            onClick={onView}
          >
            {manual
              ? "Mulai Absensi Manual"
              : "Lihat Presensi"}
            <ArrowRight size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   HALAMAN UTAMA
========================================= */

export default function BuatPresensi() {
  const navigate = useNavigate();
  const location = useLocation();

  const incomingId = location.state?.scheduleId;

  const [schedules, setSchedules] = useState([]);
  const [scheduleId, setScheduleId] = useState(
    incomingId || ""
  );

  const [date, setDate] = useState(getToday());
  const [preview, setPreview] = useState(null);

  const [topic, setTopic] = useState("");
  const [learningOutcome, setLearningOutcome] =
    useState("");

  const [method, setMethod] = useState("siswa");
  const [openMode, setOpenMode] = useState("now");

  const [notifyOnOpen, setNotifyOnOpen] = useState(true);
  const [remindUnfilled, setRemindUnfilled] =
    useState(true);
  const [notifyOnClose, setNotifyOnClose] =
    useState(true);

  const [remindAfterMinutes, setRemindAfterMinutes] =
    useState(15);

  const [loading, setLoading] = useState(true);
  const [previewLoading, setPreviewLoading] =
    useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [successSession, setSuccessSession] =
    useState(null);

  /* =====================================
     LOAD JADWAL
  ===================================== */

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const today =
          await presensiGuruApi.getJadwalHariIni(
            getToken()
          );

        if (!active) return;

        const list = Array.isArray(today?.schedules)
          ? today.schedules
          : [];

        const unique = [
          ...new Map(
            list.map((item) => [
              String(item.schedule_id),
              item,
            ])
          ).values(),
        ];

        setSchedules(unique);

        setScheduleId((old) => {
          const target = incomingId || old;

          const exists = unique.find(
            (item) =>
              String(item.schedule_id) === String(target)
          );

          return exists?.schedule_id ??
            unique[0]?.schedule_id ??
            "";
        });

        setDate(today?.date || getToday());
      } catch (err) {
        if (active) {
          setError(
            err.message || "Gagal memuat jadwal mengajar."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [incomingId]);

  /* =====================================
     PREVIEW PERTEMUAN
  ===================================== */

  useEffect(() => {
    if (!scheduleId || !date) {
      setPreview(null);
      return;
    }

    let active = true;

    async function loadPreview() {
      setPreview(null);
      setPreviewLoading(true);

      try {
        const result =
          await presensiGuruApi.getPreview(
            getToken(),
            scheduleId,
            date
          );

        if (active) {
          setPreview(result);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err.message || "Gagal memuat preview presensi."
          );
        }
      } finally {
        if (active) setPreviewLoading(false);
      }
    }

    loadPreview();

    return () => {
      active = false;
    };
  }, [scheduleId, date]);

  /* =====================================
     DATA TERPILIH
  ===================================== */

  const selected = schedules.find(
    (item) =>
      String(item.schedule_id) === String(scheduleId)
  );

  const classes = [
    ...new Map(
      schedules
        .filter((item) => item.class?.id)
        .map((item) => [
          String(item.class.id),
          item.class,
        ])
    ).values(),
  ];

  const classSchedules = schedules.filter(
    (item) =>
      String(item.class?.id) ===
      String(selected?.class?.id)
  );

  const formattedDate = formatDate(date);

  /* =====================================
     VALIDASI
  ===================================== */

  const canSubmit =
    !saving &&
    !loading &&
    !previewLoading &&
    Boolean(selected) &&
    Boolean(preview) &&
    Boolean(date) &&
    !preview?.existing_session_id &&
    topic.trim().length > 0 &&
    topic.length <= 200 &&
    learningOutcome.trim().length > 0 &&
    learningOutcome.length <= 1000;

  function chooseClass(id) {
    const next = schedules.find(
      (item) =>
        String(item.class?.id) === String(id)
    );

    if (next) {
      setScheduleId(next.schedule_id);
    }
  }

  /* =====================================
     SUBMIT
  ===================================== */

  async function handleSubmit(e) {
    e.preventDefault();

    if (!canSubmit) return;

    setSaving(true);
    setError("");

    try {
      const result =
        await presensiGuruApi.buatPresensi(
          getToken(),
          {
            scheduleId,
            date,
            topic: topic.trim(),
            learningOutcome: learningOutcome.trim(),
            method,
            openMode,
            notifyOnOpen,
            remindUnfilled:
              method === "siswa"
                ? remindUnfilled
                : false,
            remindAfterMinutes,
            notifyOnClose,
          }
        );

      setSuccessSession(result);
    } catch (err) {
      setError(
        err.message || "Gagal membuat presensi."
      );
    } finally {
      setSaving(false);
    }
  }

  function viewSuccess() {
    if (!successSession) return;

    navigate(
      successSession.method === "manual"
        ? `/guru/presensi/manual/${successSession.id}`
        : `/guru/presensi/sesi/${successSession.id}`
    );
  }

  /* =====================================
     RENDER
  ===================================== */

  return (
    <div className="bp-page">

      <style>{`

        @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700;800&display=swap');

        .bp-page {
          color: ${C.navy};
          font-family: 'Roboto', sans-serif;
          font-size: 18px;
          padding-bottom: 45px;
          width: 100%;
        }

        .bp-page * {
          box-sizing: border-box;
        }

        .bp-page button,
        .bp-page input,
        .bp-page select,
        .bp-page textarea {
          font-family: 'Roboto', sans-serif;
        }

        .bp-page button:focus-visible,
        .bp-page input:focus-visible,
        .bp-page select:focus-visible,
        .bp-page textarea:focus-visible {
          outline: 3px solid #a5b4fc;
          outline-offset: 3px;
        }

        .bp-page button:disabled {
          cursor: not-allowed;
          opacity: .55;
        }

        /* HEADER */

        .bp-breadcrumb {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 22px;
          color: ${C.muted};
          font-size: 18px;
        }

        .bp-breadcrumb button {
          border: none;
          background: none;
          color: ${C.blue};
          padding: 0;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .bp-breadcrumb strong {
          color: ${C.navy};
        }

        .bp-heading {
          margin-bottom: 25px;
        }

        .bp-heading h1 {
          font-size: 30px;
          font-weight: 800;
          margin: 0 0 9px;
          color: ${C.navy};
        }

        .bp-heading p {
          font-size: 18px;
          line-height: 1.6;
          color: ${C.muted};
          margin: 0;
        }

        /* LAYOUT */

        .bp-layout {
          display: grid;
          grid-template-columns:
            minmax(0, 1.6fr)
            minmax(300px, .85fr);
          gap: 22px;
          align-items: start;
          margin-top: 24px;
        }

        .bp-main,
        .bp-side {
          display: flex;
          flex-direction: column;
          gap: 20px;
          min-width: 0;
        }

        /* SECTION */

        .bp-section {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
          padding: 25px;
        }

        .bp-section-heading {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 22px;
        }

        .bp-section-number {
          width: 43px;
          height: 43px;
          flex-shrink: 0;
          display: grid;
          place-items: center;
          background: ${C.blueLight};
          color: ${C.blue};
          border-radius: 12px;
          font-size: 20px;
          font-weight: 800;
        }

        .bp-section-heading h2 {
          font-size: 21px;
          font-weight: 800;
          margin: 0;
          color: ${C.navy};
        }

        .bp-section-heading p {
          margin: 5px 0 0;
          font-size: 18px;
          line-height: 1.5;
          color: ${C.muted};
        }

        /* LABEL & INPUT */

        .bp-label {
          display: block;
          font-size: 18px;
          font-weight: 700;
          margin: 18px 0 10px;
          color: ${C.navy};
        }

        .bp-input {
          width: 100%;
          min-height: 49px;
          border: 1px solid ${C.line};
          border-radius: 10px;
          padding: 12px 14px;
          background: white;
          color: ${C.navy};
          font-size: 18px;
        }

        .bp-input:focus {
          border-color: ${C.blue};
        }

        .bp-input:disabled {
          background: ${C.background};
          cursor: not-allowed;
        }

        .bp-textarea {
          min-height: 115px;
          resize: vertical;
          line-height: 1.6;
        }

        .bp-input-info {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-top: 7px;
          color: ${C.muted};
          font-size: 18px;
        }

        /* GRID FORM */

        .bp-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px 18px;
          margin-top: 6px;
        }

        .bp-grid-item {
          min-width: 0;
        }

        /* CLASS CHIPS */

        .bp-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .bp-chip {
          border: 1px solid ${C.line};
          background: white;
          border-radius: 10px;
          padding: 11px 17px;
          color: ${C.navy};
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
          transition: .2s;
        }

        .bp-chip:hover:not(:disabled) {
          border-color: ${C.blue};
          background: ${C.blueLight};
        }

        .bp-chip.selected {
          background: ${C.navy};
          color: white;
          border-color: ${C.navy};
          font-weight: 700;
        }

        /* METHOD */

        .bp-methods {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 13px;
        }

        .bp-method {
          display: flex;
          flex-direction: column;
          gap: 12px;
          text-align: left;
          border: 1px solid ${C.line};
          border-radius: 13px;
          padding: 19px;
          background: white;
          cursor: pointer;
          transition: .2s;
        }

        .bp-method:hover {
          border-color: ${C.blue};
        }

        .bp-method.selected {
          border: 2px solid ${C.blue};
          background: ${C.blueLight};
        }

        .bp-method-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .bp-method-icon {
          width: 39px;
          height: 39px;
          display: grid;
          place-items: center;
          border-radius: 10px;
          background: #f1f3f9;
          color: ${C.navy};
        }

        .bp-method.selected .bp-method-icon {
          background: white;
          color: ${C.blue};
        }

        .bp-method-check {
          width: 23px;
          height: 23px;
          border: 1px solid ${C.line};
          border-radius: 50%;
          display: grid;
          place-items: center;
          color: white;
        }

        .bp-method.selected .bp-method-check {
          background: ${C.blue};
          border-color: ${C.blue};
        }

        .bp-method b {
          font-size: 19px;
          color: ${C.navy};
        }

        .bp-method p {
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.6;
          margin: 0;
        }

        /* SETTINGS */

        .bp-setting {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 18px;
          padding: 17px 0;
          border-bottom: 1px solid ${C.line};
        }

        .bp-setting:last-child {
          border-bottom: none;
        }

        .bp-setting-info {
          flex: 1;
        }

        .bp-setting-info b {
          display: block;
          font-size: 18px;
          color: ${C.navy};
        }

        .bp-setting-info p {
          font-size: 18px;
          line-height: 1.5;
          color: ${C.muted};
          margin: 6px 0 0;
        }

        .bp-toggle {
          width: 49px;
          height: 27px;
          border: 0;
          border-radius: 30px;
          padding: 3px;
          background: #cbd5e1;
          cursor: pointer;
          flex-shrink: 0;
          transition: background .2s;
        }

        .bp-toggle.active {
          background: ${C.navy};
        }

        .bp-toggle span {
          display: block;
          width: 21px;
          height: 21px;
          border-radius: 50%;
          background: white;
          transition: transform .2s;
        }

        .bp-toggle.active span {
          transform: translateX(22px);
        }

        /* SUMMARY */

        .bp-summary {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
          padding: 24px;
        }

        .bp-summary-heading {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-bottom: 18px;
          border-bottom: 1px solid ${C.line};
        }

        .bp-summary-heading svg {
          color: ${C.blue};
        }

        .bp-summary-heading h2 {
          font-size: 21px;
          font-weight: 800;
          margin: 0;
        }

        .bp-summary-row {
          display: grid;
          grid-template-columns: 105px 1fr;
          gap: 12px;
          padding: 14px 0;
          border-bottom: 1px solid ${C.line};
          font-size: 18px;
          line-height: 1.5;
        }

        .bp-summary-row:last-child {
          border-bottom: none;
        }

        .bp-summary-row span {
          color: ${C.muted};
        }

        .bp-summary-row b {
          color: ${C.navy};
          overflow-wrap: anywhere;
          font-weight: 700;
        }

        /* NOTIFICATION PREVIEW */

        .bp-notification {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
          padding: 23px;
        }

        .bp-notification h3 {
          font-size: 20px;
          font-weight: 800;
          margin: 0 0 17px;
        }

        .bp-notification-card {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 17px;
          background: ${C.blueLight};
          border: 1px solid #d9def7;
          border-radius: 12px;
        }

        .bp-notification-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          background: white;
          border-radius: 11px;
          color: ${C.blue};
          flex-shrink: 0;
        }

        .bp-notification-card b {
          font-size: 18px;
          color: ${C.navy};
        }

        .bp-notification-card p {
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.5;
          margin: 7px 0 0;
        }

        .bp-muted {
          color: ${C.muted};
          font-size: 18px;
          line-height: 1.6;
          margin: 10px 0 0;
        }

        /* BUTTONS */

        .bp-primary,
        .bp-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 14px 18px;
          border-radius: 10px;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .bp-primary {
          border: 1px solid ${C.navy};
          background: ${C.navy};
          color: white;
        }

        .bp-primary:hover:not(:disabled) {
          background: ${C.navyLight};
        }

        .bp-secondary {
          border: 1px solid ${C.line};
          background: white;
          color: ${C.navy};
        }

        .bp-secondary:hover:not(:disabled) {
          background: ${C.background};
        }

        .bp-submit {
          width: 100%;
          min-height: 55px;
          font-size: 18px;
        }

        .bp-cancel {
          width: 100%;
          min-height: 51px;
        }

        /* ALERT */

        .bp-alert {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          margin: 18px 0;
          border-radius: 12px;
          font-size: 18px;
          line-height: 1.5;
        }

        .bp-alert.error {
          background: ${C.dangerBg};
          border: 1px solid #fecaca;
          color: ${C.danger};
        }

        .bp-alert.success {
          background: ${C.successBg};
          border: 1px solid #bbf7d0;
          color: ${C.success};
        }

        /* PREVIEW EXISTING */

        .bp-existing {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 15px;
          margin-top: 17px;
          border: 1px solid #fed7aa;
          background: #fff7ed;
          color: #9a3412;
          border-radius: 11px;
          font-size: 18px;
          line-height: 1.5;
        }

        /* EMPTY */

        .bp-empty {
          text-align: center;
          padding: 35px 15px;
          color: ${C.muted};
        }

        .bp-empty h3 {
          color: ${C.navy};
          font-size: 20px;
        }

        .bp-empty p {
          font-size: 18px;
          line-height: 1.5;
        }

        /* MODAL */

        .bp-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(15,23,42,.60);
          padding: 20px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .bp-modal {
          background: white;
          width: min(100%, 620px);
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 21px;
          padding: 30px;
          box-shadow: 0 22px 70px rgba(0,0,0,.2);
        }

        .bp-success-icon {
          width: 70px;
          height: 70px;
          display: grid;
          place-items: center;
          margin: 0 auto 22px;
          border-radius: 50%;
          background: ${C.successBg};
          color: ${C.success};
        }

        .bp-modal h2 {
          color: ${C.navy};
          font-size: 25px;
          font-weight: 800;
          text-align: center;
          margin: 0 0 12px;
        }

        .bp-modal-description {
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.6;
          text-align: center;
          margin: 0 auto 22px;
        }

        .bp-modal-details {
          border: 1px solid ${C.line};
          border-radius: 13px;
          padding: 12px 18px;
        }

        .bp-modal-notes {
          display: flex;
          flex-direction: column;
          gap: 13px;
          margin: 20px 0 25px;
        }

        .bp-modal-notes div {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          color: ${C.muted};
          font-size: 18px;
          line-height: 1.5;
        }

        .bp-modal-notes svg {
          flex-shrink: 0;
          color: ${C.blue};
        }

        .bp-modal-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 11px;
        }

        /* RESPONSIVE */

        @media(max-width: 1050px) {
          .bp-layout {
            grid-template-columns: 1fr;
          }

          .bp-side {
            display: grid;
            grid-template-columns: 1fr 1fr;
            align-items: start;
          }

          .bp-side > button {
            grid-column: 1 / -1;
          }
        }

        @media(max-width: 650px) {
          .bp-page {
            padding-bottom: 25px;
          }

          .bp-heading h1 {
            font-size: 26px;
          }

          .bp-section {
            padding: 19px;
          }

          .bp-grid,
          .bp-methods {
            grid-template-columns: 1fr;
          }

          .bp-side {
            display: flex;
          }

          .bp-summary {
            padding: 19px;
          }

          .bp-modal {
            padding: 22px;
          }

          .bp-modal-actions {
            flex-direction: column-reverse;
          }

          .bp-modal-actions button {
            width: 100%;
          }
        }

      `}</style>

      {/* =================================
          BREADCRUMB
      ================================= */}

      <div className="bp-breadcrumb">
        <button
          type="button"
          onClick={() => navigate("/guru/presensi")}
        >
          Presensi
        </button>

        <ChevronRight size={18} />

        <strong>Buat Presensi</strong>
      </div>

      {/* =================================
          HEADER
      ================================= */}

      <div className="bp-heading">
        <h1>Buat Presensi</h1>

        <p>
          Atur sesi presensi berdasarkan jadwal mengajar,
          materi pembelajaran, dan metode absensi.
        </p>
      </div>

      {/* =================================
          ERROR
      ================================= */}

      {error && (
        <AlertMessage type="error">
          {error}
        </AlertMessage>
      )}

      {/* =================================
          LOADING
      ================================= */}

      {loading ? (
        <div className="bp-empty">
          <CalendarDays size={38} />
          <h3>Memuat Jadwal</h3>
          <p>Mohon tunggu, data jadwal sedang disiapkan.</p>
        </div>
      ) : schedules.length === 0 ? (
        <div className="bp-section bp-empty">
          <CalendarDays size={42} />
          <h3>Jadwal Tidak Tersedia</h3>
          <p>
            Belum terdapat jadwal mengajar yang tersedia.
            Silakan periksa kembali jadwal mengajar Anda.
          </p>

          <button
            type="button"
            className="bp-primary"
            onClick={() => navigate("/guru/presensi")}
          >
            Kembali ke Presensi
          </button>
        </div>
      ) : (

        /* =================================
           FORM UTAMA
        ================================= */

        <form
          className="bp-layout"
          onSubmit={handleSubmit}
        >

          <div className="bp-main">

            {/* SECTION 1 */}

            <Section
              number="1"
              title="Kelas dan Jadwal"
              description="Pilih kelas, jadwal, dan tanggal presensi."
            >
              <Label>Kelas</Label>

              <div className="bp-chips">
                {classes.map((kelas) => (
                  <button
                    key={kelas.id}
                    type="button"
                    className={`bp-chip ${
                      String(kelas.id) ===
                      String(selected?.class?.id)
                        ? "selected"
                        : ""
                    }`}
                    onClick={() => chooseClass(kelas.id)}
                  >
                    Kelas {kelas.name}
                  </button>
                ))}
              </div>

              <div className="bp-grid">

                <div className="bp-grid-item">
                  <Label>Mata Pelajaran</Label>

                  <div
                    className="bp-input"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      background: C.background,
                    }}
                  >
                    <b>
                      {selected?.subject?.name || "-"}
                    </b>

                    <LockKeyhole
                      size={19}
                      color={C.muted}
                    />
                  </div>
                </div>

                <div className="bp-grid-item">
                  <Label>Jadwal Mengajar</Label>

                  <select
                    className="bp-input"
                    value={scheduleId}
                    onChange={(e) =>
                      setScheduleId(e.target.value)
                    }
                    required
                  >
                    {classSchedules.map((item) => (
                      <option
                        key={item.schedule_id}
                        value={item.schedule_id}
                      >
                        Sesi {item.session_number} ·{" "}
                        {item.time?.start || "-"} -{" "}
                        {item.time?.end || "-"}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bp-grid-item">
                  <Label>Tanggal Presensi</Label>

                  <input
                    type="date"
                    className="bp-input"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="bp-grid-item">
                  <Label>Pertemuan Ke</Label>

                  <div
                    className="bp-input"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      background: C.background,
                      fontWeight: 700,
                    }}
                  >
                    {previewLoading
                      ? "Memuat..."
                      : preview
                        ? `#${preview.meeting_number} (Otomatis)`
                        : "-"}
                  </div>
                </div>
              </div>

              {preview?.existing_session_id && (
                <div className="bp-existing">
                  <AlertCircle size={21} />

                  <span>
                    Presensi untuk jadwal dan tanggal ini
                    sudah tersedia. Silakan buka sesi tersebut
                    melalui halaman Dashboard Presensi.
                  </span>
                </div>
              )}
            </Section>

            {/* SECTION 2 */}

            <Section
              number="2"
              title="Materi Pembelajaran"
              description="Isi materi dan sub capaian pembelajaran."
            >
              <Label required>Materi Pembelajaran</Label>

              <input
                type="text"
                className="bp-input"
                placeholder="Contoh: Persamaan Linear Dua Variabel"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={200}
                required
              />

              <div className="bp-input-info">
                <span>Nama materi yang akan dipelajari siswa.</span>
                <span>{topic.length}/200</span>
              </div>

              <Label required>
                Sub Capaian Pembelajaran
              </Label>

              <textarea
                className="bp-input bp-textarea"
                placeholder="Tuliskan sub capaian pembelajaran yang ingin dicapai..."
                value={learningOutcome}
                onChange={(e) =>
                  setLearningOutcome(e.target.value)
                }
                maxLength={1000}
                required
              />

              <div className="bp-input-info">
                <span>
                  Jelaskan kompetensi yang diharapkan.
                </span>
                <span>{learningOutcome.length}/1000</span>
              </div>
            </Section>

            {/* SECTION 3 */}

            <Section
              number="3"
              title="Metode Presensi"
              description="Tentukan cara siswa melakukan absensi."
            >
              <div className="bp-methods">
                <button
                  type="button"
                  className={`bp-method ${
                    method === "siswa" ? "selected" : ""
                  }`}
                  onClick={() => setMethod("siswa")}
                  aria-pressed={method === "siswa"}
                >
                  <div className="bp-method-top">
                    <span className="bp-method-icon">
                      <Users size={22} />
                    </span>

                    <span className="bp-method-check">
                      {method === "siswa" && (
                        <Check size={16} />
                      )}
                    </span>
                  </div>

                  <b>Diisi Siswa</b>

                  <p>
                    Siswa mengisi status Hadir, Izin,
                    atau Sakit melalui aplikasi.
                    Guru dapat mengoreksi hasilnya.
                  </p>
                </button>

                <button
                  type="button"
                  className={`bp-method ${
                    method === "manual" ? "selected" : ""
                  }`}
                  onClick={() => setMethod("manual")}
                  aria-pressed={method === "manual"}
                >
                  <div className="bp-method-top">
                    <span className="bp-method-icon">
                      <ClipboardList size={22} />
                    </span>

                    <span className="bp-method-check">
                      {method === "manual" && (
                        <Check size={16} />
                      )}
                    </span>
                  </div>

                  <b>Manual oleh Guru</b>

                  <p>
                    Guru memanggil siswa satu per satu,
                    menentukan status kehadiran,
                    lalu menyimpan hasil absensi.
                  </p>
                </button>
              </div>
            </Section>

            {/* SECTION 4 */}

            <Section
              number="4"
              title="Pembukaan dan Pengingat"
              description="Atur waktu pembukaan dan notifikasi presensi."
            >
              <Label>Waktu Pembukaan Presensi</Label>

              <div className="bp-methods">
                <button
                  type="button"
                  className={`bp-method ${
                    openMode === "now" ? "selected" : ""
                  }`}
                  onClick={() => setOpenMode("now")}
                  aria-pressed={openMode === "now"}
                >
                  <div className="bp-method-top">
                    <span className="bp-method-icon">
                      <Clock3 size={22} />
                    </span>

                    <span className="bp-method-check">
                      {openMode === "now" && (
                        <Check size={16} />
                      )}
                    </span>
                  </div>

                  <b>Buka Sekarang</b>

                  <p>
                    Sesi presensi langsung dibuka
                    setelah berhasil dibuat.
                  </p>
                </button>

                <button
                  type="button"
                  className={`bp-method ${
                    openMode === "scheduled"
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => setOpenMode("scheduled")}
                  aria-pressed={openMode === "scheduled"}
                >
                  <div className="bp-method-top">
                    <span className="bp-method-icon">
                      <CalendarDays size={22} />
                    </span>

                    <span className="bp-method-check">
                      {openMode === "scheduled" && (
                        <Check size={16} />
                      )}
                    </span>
                  </div>

                  <b>Buka Sesuai Jadwal</b>

                  <p>
                    Sesi dijadwalkan terbuka pada pukul{" "}
                    {selected?.time?.start || "-"}.
                  </p>
                </button>
              </div>

              <p className="bp-muted">
                {openMode === "scheduled"
                  ? "Presensi akan mengikuti waktu mulai jadwal mengajar."
                  : "Siswa dapat mulai mengisi presensi setelah sesi dibuat."}
              </p>

              <div style={{ marginTop: 20 }}>
                <Setting
                  title="Notifikasi saat presensi dibuka"
                  description="Memberi tahu siswa ketika sesi presensi dimulai."
                  value={notifyOnOpen}
                  onChange={setNotifyOnOpen}
                />

                <Setting
                  title="Pengingat siswa yang belum mengisi"
                  description={
                    method === "manual"
                      ? "Tidak berlaku untuk metode manual."
                      : "Pengingat untuk siswa yang belum mengisi presensi."
                  }
                  value={
                    method === "siswa" && remindUnfilled
                  }
                  onChange={setRemindUnfilled}
                  disabled={method === "manual"}
                />

                <Setting
                  title="Notifikasi saat presensi ditutup"
                  description="Memberi tahu siswa ketika sesi presensi berakhir."
                  value={notifyOnClose}
                  onChange={setNotifyOnClose}
                />
              </div>

              <Label>Pengingat Pertama Setelah</Label>

              <div className="bp-chips">
                {[10, 15, 30].map((minute) => (
                  <button
                    key={minute}
                    type="button"
                    disabled={
                      method === "manual" ||
                      !remindUnfilled
                    }
                    onClick={() =>
                      setRemindAfterMinutes(minute)
                    }
                    className={`bp-chip ${
                      remindAfterMinutes === minute
                        ? "selected"
                        : ""
                    }`}
                  >
                    {minute} Menit
                  </button>
                ))}
              </div>
            </Section>
          </div>

          {/* =================================
              SIDEBAR RINGKASAN
          ================================= */}

          <aside className="bp-side">

            {/* RINGKASAN */}

            <section className="bp-summary">
              <div className="bp-summary-heading">
                <ClipboardList size={25} />
                <h2>Ringkasan Presensi</h2>
              </div>

              <div style={{ paddingTop: 10 }}>
                <SummaryRow
                  label="Kelas"
                  value={
                    selected
                      ? `Kelas ${selected.class?.name || "-"} · ${
                          selected.subject?.name || "-"
                        }`
                      : "-"
                  }
                />

                <SummaryRow
                  label="Jadwal"
                  value={
                    selected
                      ? `Sesi ${selected.session_number ?? "-"} · ${
                          selected.time?.start || "-"
                        } - ${selected.time?.end || "-"}`
                      : "-"
                  }
                />

                <SummaryRow
                  label="Tanggal"
                  value={formattedDate}
                />

                <SummaryRow
                  label="Pertemuan"
                  value={
                    preview
                      ? `#${preview.meeting_number}`
                      : "-"
                  }
                />

                <SummaryRow
                  label="Materi"
                  value={topic}
                />

                <SummaryRow
                  label="Metode"
                  value={
                    method === "manual"
                      ? "Manual oleh Guru"
                      : "Diisi Siswa"
                  }
                />

                <SummaryRow
                  label="Pembukaan"
                  value={
                    openMode === "now"
                      ? "Buka Sekarang"
                      : `Sesuai Jadwal (${selected?.time?.start || "-"})`
                  }
                />

                <SummaryRow
                  label="Pengingat"
                  value={
                    method === "manual" || !remindUnfilled
                      ? "Nonaktif"
                      : `${remindAfterMinutes} Menit`
                  }
                />
              </div>
            </section>

            {/* NOTIFIKASI */}

            <section className="bp-notification">
              <h3>Notifikasi Siswa</h3>

              <div className="bp-notification-card">
                <div className="bp-notification-icon">
                  <Bell size={22} />
                </div>

                <div>
                  <b>
                    Presensi {selected?.subject?.name || "-"} Dibuka
                  </b>

                  <p>
                    Kelas {selected?.class?.name || "-"} ·
                    Sesi {selected?.session_number || "-"}.
                  </p>
                </div>
              </div>

              <p className="bp-muted">
                {notifyOnOpen
                  ? "Notifikasi pembukaan diaktifkan."
                  : "Notifikasi pembukaan dinonaktifkan."}
              </p>

              {PRESENSI_SOURCE === "mock" && (
                <p className="bp-muted">
                  <Info
                    size={18}
                    style={{
                      verticalAlign: "middle",
                      marginRight: 7,
                    }}
                  />
                  Mode demo: notifikasi hanya berupa simulasi.
                </p>
              )}
            </section>

            {/* TOMBOL SUBMIT */}

            <button
              type="submit"
              disabled={!canSubmit}
              className="bp-primary bp-submit"
            >
              {saving
                ? "Menyimpan Presensi..."
                : "Buat dan Buka Presensi"}

              {!saving && <ArrowRight size={20} />}
            </button>

            <button
              type="button"
              className="bp-secondary bp-cancel"
              onClick={() => navigate("/guru/presensi")}
            >
              Batal
            </button>
          </aside>
        </form>
      )}

      {/* =================================
          MODAL SUKSES
      ================================= */}

      {successSession && (
        <SuccessModal
          session={successSession}
          jadwal={selected}
          onDashboard={() =>
            navigate("/guru/presensi")
          }
          onView={viewSuccess}
        />
      )}
    </div>
  );
}
