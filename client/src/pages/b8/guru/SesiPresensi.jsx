
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  Lock,
  X,
  AlertCircle,
  CalendarDays,
  BookOpen,
  Users,
  ClipboardCheck,
  AlertTriangle,
} from "lucide-react";

import {
  presensiGuruApi,
  PRESENSI_SOURCE,
} from "../../../services/presensiGuruApi";

// =====================================
// TEMA UI
// =====================================

const C = {
  navy: "#172338",
  blue: "#253b91",
  blueDark: "#1d3078",
  blueSoft: "#eef2ff",
  muted: "#64748b",
  line: "#e2e8f0",
  background: "#f8fafc",
  red: "#b91c1c",
  redSoft: "#fef2f2",
  green: "#15803d",
  greenSoft: "#f0fdf4",
  amber: "#b45309",
  amberSoft: "#fff7ed",
};

const statusOptions = [
  {
    value: "hadir",
    label: "Hadir",
    description: "Hadir di kelas",
    color: "#253b91",
    background: "#eef2ff",
  },
  {
    value: "izin",
    label: "Izin",
    description: "Izin dengan pemberitahuan",
    color: "#c26116",
    background: "#fff4e8",
  },
  {
    value: "sakit",
    label: "Sakit",
    description: "Sakit, ada surat atau kabar",
    color: "#be3455",
    background: "#fff0f3",
  },
  {
    value: "alpha",
    label: "Alfa",
    description: "Tidak hadir tanpa keterangan",
    color: "#475569",
    background: "#f1f5f9",
  },
  {
    value: "bolos",
    label: "Tidak Mengikuti Mapel",
    description: "Tidak mengikuti pelajaran tanpa izin",
    color: "#991b1b",
    background: "#fee2e2",
  },
  {
    value: "dispensasi",
    label: "Dispensasi",
    description: "Dispensasi resmi sekolah",
    color: "#6d28d9",
    background: "#f3e8ff",
  },
];

const statusLabels = {
  hadir: "Hadir",
  izin: "Izin",
  sakit: "Sakit",
  alpha: "Alfa",
  bolos: "Tidak Mengikuti Mapel",
  dispensasi: "Dispensasi",
  pending: "Belum mengisi",
};

function getToken() {
  return PRESENSI_SOURCE === "mock"
    ? null
    : sessionStorage.getItem("b8-teacher-token");
}

// =====================================
// KOMPONEN STATUS
// =====================================

function StatusBadge({ status }) {
  const option = statusOptions.find((item) => item.value === status);
  const isPending = status === "pending";
  const background =
    option?.background || (isPending ? "#fff7ed" : "#f1f5f9");
  const color = option?.color || (isPending ? "#b45309" : "#475569");

  return (
    <span
      className="sp-status-badge"
      style={{ background, color }}
      title={statusLabels[status] || status || "Status belum tersedia"}
    >
      <span className="sp-status-dot" />
      {statusLabels[status] || status || "Belum tersedia"}
    </span>
  );
}

// =====================================
// AVATAR SISWA
// =====================================

function Avatar({ name }) {
  const initials = (name || "?")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  return <div className="sp-avatar">{initials}</div>;
}

// =====================================
// KARTU STATISTIK
// =====================================

function StatCard({
  title,
  value,
  color = C.navy,
  icon: Icon = ClipboardCheck,
}) {
  return (
    <article className="sp-stat" style={{ "--stat-color": color }}>
      <div className="sp-stat-icon">
        <Icon size={22} />
      </div>
      <span className="sp-stat-title">{title}</span>
      <strong>{value ?? 0}</strong>
    </article>
  );
}

// =====================================
// POPUP UBAH STATUS
// CATATAN SELALU OPSIONAL
// =====================================

function EditStatusModal({
  item,
  session,
  onClose,
  onSave,
  saving,
  error,
}) {
  const [status, setStatus] = useState(
    item.display_status === "pending" ? "hadir" : item.status
  );

  const [notes, setNotes] = useState(item.notes || "");

  function handleSubmit(event) {
    event.preventDefault();
    onSave(status, notes);
  }

  return (
    <div
      className="sp-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <form
        className="sp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sp-edit-heading"
        onSubmit={handleSubmit}
      >
        <div className="sp-modal-header">
          <div>
            <span className="sp-modal-eyebrow">KOREKSI KEHADIRAN</span>
            <h2 id="sp-edit-heading">Ubah Status Presensi</h2>
          </div>

          <button
            type="button"
            className="sp-close-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup popup"
          >
            <X size={22} />
          </button>
        </div>

        <p className="sp-modal-subtitle">
          {item.student?.name} · NIS {item.student?.nis || "-"} ·{" "}
          {session.schedule?.subject?.name} · Pertemuan #
          {session.meeting_number}
        </p>

        <div className="sp-form-section-title">
          Pilih status kehadiran
        </div>

        <div className="sp-status-grid">
          {statusOptions.map((option) => {
            const selected = status === option.value;

            return (
              <button
                type="button"
                key={option.value}
                disabled={saving}
                className={`sp-status-option ${
                  selected ? "selected" : ""
                }`}
                onClick={() => setStatus(option.value)}
                aria-pressed={selected}
                style={{
                  "--option-color": option.color,
                  "--option-bg": option.background,
                }}
              >
                <span className="sp-status-option-top">
                  <strong>{option.label}</strong>
                  {selected && <Check size={20} />}
                </span>

                <span>{option.description}</span>
              </button>
            );
          })}
        </div>

        <label htmlFor="sp-edit-notes" className="sp-notes-label">
          Catatan <span>(opsional)</span>
        </label>

        <textarea
          id="sp-edit-notes"
          className="sp-notes-input"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Tambahkan catatan jika diperlukan..."
          rows={3}
          disabled={saving}
        />

        <p className="sp-help-text">
          Perubahan akan tercatat sebagai koreksi guru dan terlihat pada
          detail presensi siswa.
        </p>

        {error && (
          <div className="sp-modal-error" role="alert">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        <div className="sp-modal-actions">
          <button
            type="button"
            className="sp-btn sp-btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Batal
          </button>

          <button
            type="submit"
            className="sp-btn sp-btn-primary"
            disabled={saving}
          >
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}

// =====================================
// POPUP KONFIRMASI TUTUP PRESENSI
// =====================================

function CloseSessionModal({
  session,
  onClose,
  onConfirm,
  closing,
}) {
  const summary = session.summary || {};

  const filled =
    session.progress?.filled ??
    (summary.hadir || 0) +
      (summary.izin || 0) +
      (summary.sakit || 0) +
      (summary.bolos || 0) +
      (summary.dispensasi || 0);

  const total = summary.total || 0;
  const pending = summary.pending || 0;

  return (
    <div
      className="sp-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !closing) onClose();
      }}
    >
      <div
        className="sp-modal sp-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sp-close-heading"
      >
        <div className="sp-lock-icon">
          <Lock size={29} />
        </div>

        <span className="sp-modal-eyebrow">
          KONFIRMASI TINDAKAN
        </span>

        <h2 id="sp-close-heading">
          Tutup presensi sekarang?
        </h2>

        <p className="sp-confirm-description">
          Setelah ditutup, siswa tidak dapat mengisi presensi lagi.
          Guru masih dapat mengoreksi status siswa setelah presensi
          ditutup.
        </p>

        <div className="sp-confirm-details">
          <div>
            <span>Kelas</span>
            <b>
              Kelas {session.schedule?.class?.name || "-"} ·{" "}
              {session.schedule?.subject?.name || "-"}
            </b>
          </div>

          <div>
            <span>Jadwal</span>
            <b>
              Sesi {session.session_number || "-"} ·{" "}
              {session.time?.start || "-"} -{" "}
              {session.time?.end || "-"}
            </b>
          </div>

          <div>
            <span>Sudah mengisi</span>
            <b>
              {filled} dari {total} siswa
            </b>
          </div>

          <div>
            <span>Belum mengisi</span>
            <b>
              {pending} dari {total} siswa
            </b>
          </div>
        </div>

        {pending > 0 && (
          <div className="sp-close-warning">
            <AlertTriangle size={21} />
            <span>
              <strong>{pending} siswa</strong> yang belum mengisi akan
              tercatat sebagai Alfa.
            </span>
          </div>
        )}

        <div className="sp-modal-actions">
          <button
            type="button"
            className="sp-btn sp-btn-secondary"
            onClick={onClose}
            disabled={closing}
          >
            Batal
          </button>

          <button
            type="button"
            className="sp-btn sp-btn-danger"
            disabled={closing}
            onClick={onConfirm}
          >
            <Lock size={19} />
            {closing ? "Menutup..." : "Ya, Tutup Presensi"}
          </button>
        </div>
      </div>
    </div>
  );
}

// =====================================
// HALAMAN DETAIL SESI PRESENSI
// =====================================

export default function SesiPresensi() {
  const { sessionId } = useParams();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [notice, setNotice] = useState("");

  const [filter, setFilter] = useState("semua");
  const [editing, setEditing] = useState(null);
  const [showCloseModal, setShowCloseModal] = useState(false);

  // =====================================
  // AMBIL DATA SESI
  // =====================================

  const loadSession = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);

      try {
        const data = await presensiGuruApi.getSesi(
          getToken(),
          sessionId
        );

        setSession(data);
        setError("");

        return data;
      } catch (err) {
        setError(err.message || "Gagal memuat detail presensi.");
        return null;
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [sessionId]
  );

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    if (!notice) return undefined;

    const timer = setTimeout(() => setNotice(""), 3500);

    return () => clearTimeout(timer);
  }, [notice]);

  // =====================================
  // SIMPAN PERUBAHAN STATUS SISWA
  // =====================================

  async function handleSaveStatus(status, notes) {
    if (!editing || busy) return;

    setBusy(true);
    setModalError("");
    setNotice("");

    try {
      await presensiGuruApi.ubahStatus(
        getToken(),
        sessionId,
        editing.id,
        status,
        notes
      );

      const result = await loadSession(false);

      if (!result) {
        throw new Error(
          "Perubahan tersimpan, tetapi detail gagal dimuat ulang. Silakan muat ulang halaman."
        );
      }

      setEditing(null);

      setNotice(
        `Status ${editing.student?.name || "siswa"} berhasil diperbarui.`
      );
    } catch (err) {
      setModalError(
        err.message || "Gagal menyimpan perubahan status."
      );
    } finally {
      setBusy(false);
    }
  }

  // =====================================
  // TUTUP PRESENSI
  // =====================================

  async function handleCloseSession() {
    if (busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      await presensiGuruApi.tutupSesi(
        getToken(),
        sessionId
      );

      const result = await loadSession(false);

      if (!result) {
        throw new Error(
          "Presensi ditutup, tetapi detail gagal dimuat ulang. Silakan muat ulang halaman."
        );
      }

      setFilter("semua");
      setShowCloseModal(false);
      setNotice("Presensi berhasil ditutup.");
    } catch (err) {
      setError(err.message || "Gagal menutup presensi.");
      setShowCloseModal(false);
    } finally {
      setBusy(false);
    }
  }

  // =====================================
  // KIRIM PENGINGAT SISWA
  // =====================================

  async function handleRemind() {
    if (busy) return;

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const result =
        await presensiGuruApi.ingatkanSiswa(
          getToken(),
          sessionId
        );

      setNotice(
        result.message || "Pengingat berhasil diproses."
      );

      await loadSession(false);
    } catch (err) {
      setError(err.message || "Gagal mengirim pengingat.");
    } finally {
      setBusy(false);
    }
  }

  // =====================================
  // TAMPILAN LOADING
  // =====================================

  if (loading && !session) {
    return (
      <main className="sp-page">
        <style>{styles}</style>

        <div className="sp-loading">
          <span className="sp-loading-indicator" />
          Memuat detail presensi...
        </div>
      </main>
    );
  }

  // =====================================
  // TAMPILAN JIKA SESI TIDAK DITEMUKAN
  // =====================================

  if (!session) {
    return (
      <main className="sp-page">
        <style>{styles}</style>

        <section className="sp-panel sp-not-found">
          <div className="sp-not-found-icon">
            <AlertCircle size={30} />
          </div>

          <h1>Sesi presensi tidak ditemukan</h1>

          <p>
            {error || "Data sesi tidak tersedia atau gagal dimuat."}
          </p>

          <button
            type="button"
            className="sp-btn sp-btn-primary"
            onClick={() => navigate("/guru/presensi")}
          >
            <ArrowLeft size={19} />
            Kembali ke Presensi
          </button>
        </section>
      </main>
    );
  }

  // =====================================
  // DATA RINGKASAN
  // =====================================

  const summary = session.summary || {};

  const progress = session.progress || {
    filled: 0,
    total: 0,
    percent: 0,
  };

  const closed = session.state !== "open";
  const manual = session.method === "manual";
  const rows = session.attendances || [];

  const filteredRows = rows.filter(
    (item) =>
      filter === "semua" ||
      item.display_status === filter
  );

  const filterOptions = [
    ["semua", "Semua", summary.total],
    ["hadir", "Hadir", summary.hadir],
    ["izin", "Izin", summary.izin],
    ["sakit", "Sakit", summary.sakit],
    ["alpha", "Alfa", summary.alpha],
    ["bolos", "Tidak Mengikuti Mapel", summary.bolos],
    ["dispensasi", "Dispensasi", summary.dispensasi],
  ];

  if (!closed) {
    filterOptions.push([
      "pending",
      manual ? "Belum dicatat" : "Belum mengisi",
      summary.pending,
    ]);
  }

  const statusStats = [
    {
      title: "Total siswa",
      value: summary.total,
      color: C.navy,
      icon: Users,
    },
    {
      title: "Hadir",
      value: summary.hadir,
      color: C.blue,
      icon: Check,
    },
    {
      title: "Izin",
      value: summary.izin,
      color: "#c26116",
      icon: CalendarDays,
    },
    {
      title: "Sakit",
      value: summary.sakit,
      color: "#be3455",
      icon: AlertCircle,
    },
    {
      title: "Alfa",
      value: summary.alpha,
      color: "#475569",
      icon: AlertTriangle,
    },
    {
      title: "Tidak Mengikuti Mapel",
      value: summary.bolos,
      color: "#991b1b",
      icon: AlertTriangle,
    },
    {
      title: "Dispensasi",
      value: summary.dispensasi,
      color: "#6d28d9",
      icon: ClipboardCheck,
    },
  ];

  if (!closed) {
    statusStats.push({
      title: manual ? "Belum dicatat" : "Belum mengisi",
      value: summary.pending,
      color: C.amber,
      icon: Clock3,
    });
  }

  return (
    <main className="sp-page">
      <style>{styles}</style>

      {/* BREADCRUMB */}
      <button
        type="button"
        className="sp-breadcrumb"
        onClick={() => navigate("/guru/presensi")}
      >
        <ArrowLeft size={20} />
        <span>Presensi</span>
        <ChevronRight size={17} />
        <span className="sp-breadcrumb-current">
          Detail Sesi
        </span>
      </button>

      {/* JUDUL HALAMAN */}
      <header className="sp-page-header">
        <div>
          <span className="sp-page-eyebrow">
            MANAJEMEN KEHADIRAN
          </span>

          <h1>
            {closed
              ? "Detail Presensi"
              : manual
                ? "Presensi Manual"
                : "Presensi Siswa"}
          </h1>

          <p>
            {session.schedule?.subject?.name || "Mata pelajaran"} ·
            Kelas {session.schedule?.class?.name || "-"} ·
            Pertemuan #{session.meeting_number}
          </p>
        </div>

        <div
          className={`sp-page-state ${
            closed ? "is-closed" : "is-open"
          }`}
        >
          <span className="sp-state-dot" />
          {closed ? "Selesai" : "Sedang berlangsung"}
        </div>
      </header>

      {/* PESAN STATUS */}
      {error && (
        <div className="sp-alert sp-alert-error" role="alert">
          <AlertCircle size={21} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="sp-alert sp-alert-success" role="status">
          <Check size={21} />
          <span>{notice}</span>
        </div>
      )}

      {/* INFORMASI SESI */}
      <section className="sp-panel sp-session-panel">
        <div className="sp-session-top">
          <div className="sp-session-heading">
            <div className="sp-session-icon">
              <BookOpen size={24} />
            </div>

            <div>
              <span className="sp-section-eyebrow">
                INFORMASI PERTEMUAN
              </span>

              <h2>
                {session.topic || "Materi belum diisi"}
              </h2>
            </div>
          </div>

          <div className="sp-session-actions">
            {!closed && !manual && summary.pending > 0 && (
              <button
                type="button"
                className="sp-btn sp-btn-secondary"
                disabled={busy}
                onClick={handleRemind}
              >
                <Bell size={19} />
                {busy
                  ? "Memproses..."
                  : `Ingatkan ${summary.pending} siswa`}
              </button>
            )}

            {!closed && (
              <button
                type="button"
                className="sp-btn sp-btn-danger"
                disabled={busy}
                onClick={() => setShowCloseModal(true)}
              >
                <Lock size={19} />
                Tutup Presensi
              </button>
            )}

            <button
              type="button"
              className="sp-btn sp-btn-primary"
              onClick={() =>
                navigate("/guru/presensi/rekap")
              }
            >
              Lihat Rekap
              <ChevronRight size={19} />
            </button>
          </div>
        </div>

        <div className="sp-info-grid">
          <div className="sp-info-item">
            <span className="sp-info-icon">
              <BookOpen size={19} />
            </span>

            <div>
              <span className="sp-info-label">Materi</span>
              <strong>{session.topic || "-"}</strong>
            </div>
          </div>

          <div className="sp-info-item">
            <span className="sp-info-icon">
              <ClipboardCheck size={19} />
            </span>

            <div>
              <span className="sp-info-label">
                Sub capaian pembelajaran
              </span>
              <strong>{session.learning_outcome || "-"}</strong>
            </div>
          </div>

          <div className="sp-info-item">
            <span className="sp-info-icon">
              <Clock3 size={19} />
            </span>

            <div>
              <span className="sp-info-label">
                Waktu dan metode
              </span>

              <strong>
                {session.time?.start || "-"} -{" "}
                {session.time?.end || "-"} WIB
              </strong>

              <span className="sp-info-secondary">
                {manual ? "Manual oleh guru" : "Diisi siswa"}
              </span>
            </div>
          </div>
        </div>

        <div className="sp-progress-section">
          <div className="sp-progress-heading">
            <div>
              <strong>
                {progress.filled} dari {progress.total} siswa
              </strong>

              <span>sudah tercatat</span>

              {!closed && summary.pending > 0 && (
                <span className="sp-pending-inline">
                  · {summary.pending} belum mengisi
                </span>
              )}
            </div>

            <strong className="sp-progress-percent">
              {progress.percent || 0}%
            </strong>
          </div>

          <div
            className="sp-progress-track"
            role="progressbar"
            aria-valuenow={progress.percent || 0}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase pengisian presensi"
          >
            <span
              style={{
                width: `${progress.percent || 0}%`,
              }}
            />
          </div>
        </div>

        {closed && (
          <div className="sp-closed-note">
            <Lock size={20} />
            <span>
              Presensi telah ditutup. Siswa tidak dapat mengisi lagi,
              tetapi guru masih dapat mengoreksi status kehadiran.
            </span>
          </div>
        )}
      </section>

      {/* STATISTIK */}
      <section
        className="sp-stats"
        aria-label="Ringkasan kehadiran"
      >
        {statusStats.map((item) => (
          <StatCard
            key={item.title}
            title={item.title}
            value={item.value}
            color={item.color}
            icon={item.icon}
          />
        ))}
      </section>

      {/* DAFTAR SISWA */}
      <section className="sp-panel sp-table-panel">
        <div className="sp-table-heading">
          <div>
            <span className="sp-section-eyebrow">
              DATA KEHADIRAN
            </span>

            <h2>Daftar Siswa</h2>

            <p>
              Periksa status dan koreksi presensi siswa pada
              pertemuan ini.
            </p>
          </div>

          <div className="sp-table-total">
            <Users size={20} />
            {rows.length} siswa
          </div>
        </div>

        <div className="sp-filter-area">
          <div className="sp-filter-label">Filter status</div>

          <div className="sp-filter-list">
            {filterOptions.map(([key, label, count]) => (
              <button
                type="button"
                key={key}
                className={`sp-filter ${
                  filter === key ? "active" : ""
                }`}
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
              >
                {label}
                <span>{count ?? 0}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="sp-table-wrap">
          <table className="sp-table">
            <thead>
              <tr>
                <th>Siswa</th>
                <th>Status</th>
                <th>Waktu dan sumber</th>
                <th>Catatan</th>
                <th className="sp-action-column">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {filteredRows.map((item) => (
                <tr
                  key={item.id}
                  className={
                    item.display_status === "pending"
                      ? "sp-row-pending"
                      : ""
                  }
                >
                  <td>
                    <div className="sp-student-cell">
                      <Avatar name={item.student?.name} />

                      <div>
                        <strong>
                          {item.student?.name || "Nama tidak tersedia"}
                        </strong>

                        <span>
                          NIS {item.student?.nis || "-"}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td>
                    <StatusBadge status={item.display_status} />
                  </td>

                  <td>
                    <div className="sp-source-cell">
                      <span>{item.time || "-"}</span>
                      <span>
                        {item.source_text || "Sumber belum tersedia"}
                      </span>
                    </div>
                  </td>

                  <td>
                    <span className="sp-notes-cell">
                      {item.notes || "-"}
                    </span>
                  </td>

                  <td className="sp-action-column">
                    <button
                      type="button"
                      className="sp-btn sp-btn-edit"
                      onClick={() => {
                        setModalError("");
                        setEditing(item);
                      }}
                    >
                      Ubah Status
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredRows.length === 0 && (
            <div className="sp-empty-state">
              <div className="sp-empty-icon">
                <Users size={27} />
              </div>

              <strong>Tidak ada data siswa</strong>

              <span>
                Tidak ada siswa dengan status yang dipilih.
              </span>
            </div>
          )}
        </div>

        <div className="sp-table-footer">
          <Check size={19} />
          Perubahan akan tersimpan setelah guru menekan tombol
          Simpan Perubahan.
        </div>
      </section>

      {/* POPUP UBAH STATUS */}
      {editing && (
        <EditStatusModal
          key={editing.id}
          item={editing}
          session={session}
          saving={busy}
          error={modalError}
          onClose={() => {
            if (!busy) setEditing(null);
          }}
          onSave={handleSaveStatus}
        />
      )}

      {/* POPUP KONFIRMASI TUTUP PRESENSI */}
      {showCloseModal && (
        <CloseSessionModal
          session={session}
          closing={busy}
          onClose={() => {
            if (!busy) setShowCloseModal(false);
          }}
          onConfirm={handleCloseSession}
        />
      )}
    </main>
  );
}

// =====================================
// CSS INLINE
// Tidak memerlukan file CSS terpisah
// =====================================

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700;800&display=swap');

  .sp-page {
    width: 100%;
    min-width: 0;
    padding-bottom: 38px;
    color: #172338;
    font-family: 'Roboto', sans-serif;
    font-size: 18px;
  }

  .sp-page * { box-sizing: border-box; }
  .sp-page button, .sp-page textarea { font: inherit; }

  .sp-breadcrumb {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    margin: 0 0 20px;
    padding: 0;
    border: 0;
    background: transparent;
    color: #253b91;
    font-size: 18px;
    font-weight: 700;
    cursor: pointer;
  }

  .sp-breadcrumb-current {
    color: #64748b;
    font-weight: 500;
  }

  .sp-page-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
    margin-bottom: 24px;
  }

  .sp-page-eyebrow,
  .sp-section-eyebrow,
  .sp-modal-eyebrow {
    display: block;
    margin-bottom: 8px;
    color: #64748b;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: .5px;
  }

  .sp-page-header h1 {
    margin: 0 0 9px;
    color: #172338;
    font-size: 30px;
    line-height: 1.2;
    font-weight: 800;
    letter-spacing: -.5px;
  }

  .sp-page-header p {
    margin: 0;
    color: #64748b;
    font-size: 18px;
    line-height: 1.55;
  }

  .sp-page-state {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
    padding: 11px 16px;
    border: 1px solid;
    border-radius: 30px;
    font-size: 18px;
    font-weight: 700;
  }

  .sp-page-state.is-open {
    color: #253b91;
    background: #eef2ff;
    border-color: #dbe3ff;
  }

  .sp-page-state.is-closed {
    color: #15803d;
    background: #f0fdf4;
    border-color: #bbf7d0;
  }

  .sp-state-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: currentColor;
  }

  .sp-alert {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 16px 18px;
    margin-bottom: 17px;
    border: 1px solid;
    border-radius: 13px;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-alert svg {
    flex-shrink: 0;
    margin-top: 1px;
  }

  .sp-alert-error {
    color: #be123c;
    background: #fff1f2;
    border-color: #fecdd3;
  }

  .sp-alert-success {
    color: #15803d;
    background: #f0fdf4;
    border-color: #bbf7d0;
  }

  .sp-panel {
    overflow: hidden;
    margin-bottom: 22px;
    border: 1px solid #e2e8f0;
    border-radius: 18px;
    background: #fff;
    box-shadow: 0 4px 15px rgba(23, 35, 56, .035);
  }

  .sp-session-panel {
    padding: 23px;
  }

  .sp-session-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    flex-wrap: wrap;
  }

  .sp-session-heading {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 220px;
  }

  .sp-session-icon,
  .sp-info-icon,
  .sp-stat-icon {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    color: #253b91;
    background: #eef2ff;
    border-radius: 13px;
  }

  .sp-session-icon {
    width: 52px;
    height: 52px;
  }

  .sp-session-heading h2 {
    margin: 0;
    color: #172338;
    font-size: 23px;
    line-height: 1.35;
    font-weight: 800;
  }

  .sp-session-heading .sp-section-eyebrow {
    margin-bottom: 5px;
  }

  .sp-session-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
  }

  .sp-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-height: 49px;
    padding: 11px 17px;
    border: 1px solid transparent;
    border-radius: 12px;
    font-size: 18px;
    line-height: 1.25;
    font-weight: 700;
    text-align: center;
    cursor: pointer;
    transition: background .18s ease, border-color .18s ease, transform .18s ease;
  }

  .sp-btn:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  .sp-btn:disabled {
    opacity: .55;
    cursor: not-allowed;
  }

  .sp-btn-primary {
    color: #fff;
    background: #253b91;
    border-color: #253b91;
  }

  .sp-btn-primary:hover:not(:disabled) {
    background: #1d3078;
    border-color: #1d3078;
  }

  .sp-btn-secondary {
    color: #253b91;
    background: #fff;
    border-color: #cbd5e1;
  }

  .sp-btn-secondary:hover:not(:disabled) {
    background: #f8fafc;
    border-color: #253b91;
  }

  .sp-btn-danger {
    color: #fff;
    background: #b91c1c;
    border-color: #b91c1c;
  }

  .sp-btn-danger:hover:not(:disabled) {
    background: #991b1b;
    border-color: #991b1b;
  }

  .sp-btn-edit {
    min-height: 43px;
    padding: 9px 14px;
    color: #253b91;
    background: #eef2ff;
    border-color: #dbe3ff;
    white-space: nowrap;
  }

  .sp-btn-edit:hover:not(:disabled) {
    background: #dbeafe;
  }

  .sp-info-grid {
    display: grid;
    grid-template-columns: 1fr 1.4fr 1fr;
    gap: 20px;
    margin: 25px 0;
    padding: 20px 0;
    border-top: 1px solid #edf0f4;
    border-bottom: 1px solid #edf0f4;
  }

  .sp-info-item {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }

  .sp-info-icon {
    width: 40px;
    height: 40px;
    border-radius: 11px;
  }

  .sp-info-item > div {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .sp-info-label {
    color: #64748b;
    font-size: 18px;
  }

  .sp-info-item strong {
    color: #172338;
    font-size: 18px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .sp-info-secondary {
    color: #64748b;
    font-size: 18px;
  }

  .sp-progress-section {
    margin-top: 4px;
  }

  .sp-progress-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 11px;
    font-size: 18px;
  }

  .sp-progress-heading > div {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
  }

  .sp-progress-heading strong {
    color: #172338;
  }

  .sp-progress-heading span {
    color: #64748b;
  }

  .sp-progress-heading .sp-pending-inline {
    color: #b45309;
  }

  .sp-progress-percent {
    color: #253b91 !important;
  }

  .sp-progress-track {
    height: 11px;
    overflow: hidden;
    border-radius: 20px;
    background: #e2e8f0;
  }

  .sp-progress-track span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: #253b91;
    transition: width .25s ease;
  }

  .sp-closed-note {
    display: flex;
    align-items: flex-start;
    gap: 11px;
    margin-top: 20px;
    padding: 15px 17px;
    border: 1px solid #dbe3ff;
    border-radius: 12px;
    color: #253b91;
    background: #eef2ff;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-closed-note svg {
    flex-shrink: 0;
  }

  .sp-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 15px;
    margin: 0 0 24px;
  }

  .sp-stat {
    min-width: 0;
    padding: 18px;
    border: 1px solid #e2e8f0;
    border-radius: 15px;
    background: #fff;
    box-shadow: 0 3px 12px rgba(23, 35, 56, .03);
  }

  .sp-stat-icon {
    width: 42px;
    height: 42px;
    margin-bottom: 14px;
    color: var(--stat-color);
    background: color-mix(in srgb, var(--stat-color) 10%, white);
  }

  .sp-stat-title {
    display: block;
    min-height: 27px;
    color: #64748b;
    font-size: 18px;
    line-height: 1.4;
    font-weight: 600;
  }

  .sp-stat strong {
    display: block;
    margin-top: 8px;
    color: var(--stat-color);
    font-size: 30px;
    line-height: 1.15;
    font-weight: 800;
  }

  .sp-table-panel {
    margin-bottom: 0;
  }

  .sp-table-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 23px;
  }

  .sp-table-heading h2 {
    margin: 0 0 7px;
    color: #172338;
    font-size: 23px;
    font-weight: 800;
  }

  .sp-table-heading p {
    margin: 0;
    color: #64748b;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-table-total {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    padding: 10px 14px;
    border-radius: 11px;
    color: #253b91;
    background: #eef2ff;
    font-size: 18px;
    font-weight: 700;
    white-space: nowrap;
  }

  .sp-filter-area {
    padding: 0 23px 19px;
  }

  .sp-filter-label {
    margin-bottom: 10px;
    color: #64748b;
    font-size: 18px;
    font-weight: 600;
  }

  .sp-filter-list {
    display: flex;
    align-items: center;
    gap: 9px;
    flex-wrap: wrap;
  }

  .sp-filter {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-height: 43px;
    padding: 8px 13px;
    border: 1px solid #dbe2ec;
    border-radius: 11px;
    color: #475569;
    background: #fff;
    font-size: 18px;
    font-weight: 600;
    cursor: pointer;
  }

  .sp-filter span {
    display: inline-grid;
    min-width: 25px;
    height: 25px;
    place-items: center;
    padding: 0 6px;
    border-radius: 20px;
    color: #475569;
    background: #f1f5f9;
    font-size: 18px;
  }

  .sp-filter.active {
    color: #fff;
    background: #253b91;
    border-color: #253b91;
  }

  .sp-filter.active span {
    color: #253b91;
    background: #fff;
  }

  .sp-table-wrap {
    width: 100%;
    overflow-x: auto;
    border-top: 1px solid #e2e8f0;
  }

  .sp-table {
    width: 100%;
    min-width: 950px;
    border-collapse: collapse;
    text-align: left;
  }

  .sp-table th {
    padding: 16px 17px;
    color: #475569;
    background: #f1f5f9;
    border-bottom: 1px solid #e2e8f0;
    font-size: 18px;
    font-weight: 700;
    white-space: nowrap;
  }

  .sp-table td {
    padding: 16px 17px;
    color: #172338;
    border-bottom: 1px solid #edf0f4;
    font-size: 18px;
    vertical-align: middle;
  }

  .sp-table tbody tr:hover {
    background: #f8faff;
  }

  .sp-table tbody tr:last-child td {
    border-bottom: 0;
  }

  .sp-table .sp-row-pending {
    background: #fffaf3;
  }

  .sp-action-column {
    text-align: right;
  }

  .sp-student-cell {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 205px;
  }

  .sp-avatar {
    display: grid;
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    place-items: center;
    border-radius: 50%;
    color: #253b91;
    background: #e0e7ff;
    font-size: 18px;
    font-weight: 800;
  }

  .sp-student-cell > div:last-child {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .sp-student-cell strong {
    color: #172338;
    font-size: 18px;
    font-weight: 700;
  }

  .sp-student-cell span {
    color: #64748b;
    font-size: 18px;
  }

  .sp-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 30px;
    font-size: 18px;
    line-height: 1.25;
    font-weight: 700;
    white-space: nowrap;
  }

  .sp-status-dot {
    width: 8px;
    height: 8px;
    flex-shrink: 0;
    border-radius: 50%;
    background: currentColor;
  }

  .sp-source-cell {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 155px;
    color: #475569;
  }

  .sp-source-cell span {
    font-size: 18px;
    line-height: 1.4;
  }

  .sp-source-cell span + span {
    color: #64748b;
  }

  .sp-notes-cell {
    display: block;
    min-width: 130px;
    max-width: 280px;
    color: #64748b;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .sp-table-footer {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 17px 23px;
    border-top: 1px solid #edf0f4;
    color: #64748b;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-table-footer svg {
    flex-shrink: 0;
    color: #15803d;
  }

  .sp-empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 42px 20px;
    color: #64748b;
    text-align: center;
  }

  .sp-empty-icon {
    display: grid;
    width: 54px;
    height: 54px;
    place-items: center;
    margin-bottom: 3px;
    border-radius: 15px;
    color: #253b91;
    background: #eef2ff;
  }

  .sp-empty-state strong {
    color: #172338;
    font-size: 19px;
  }

  .sp-empty-state span {
    font-size: 18px;
  }

  /* MODAL */
  .sp-overlay {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: grid;
    place-items: center;
    overflow-y: auto;
    padding: 20px;
    background: rgba(15, 23, 42, .58);
  }

  .sp-modal {
    width: min(100%, 650px);
    max-height: 92vh;
    overflow-y: auto;
    padding: 27px;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    background: #fff;
    box-shadow: 0 24px 70px rgba(0, 0, 0, .2);
  }

  .sp-modal-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 15px;
  }

  .sp-modal-header h2 {
    margin: 0;
    color: #172338;
    font-size: 25px;
    line-height: 1.3;
    font-weight: 800;
  }

  .sp-modal-eyebrow {
    margin-bottom: 7px;
    color: #64748b;
  }

  .sp-close-button {
    display: grid;
    width: 43px;
    height: 43px;
    flex-shrink: 0;
    place-items: center;
    border: 1px solid #e2e8f0;
    border-radius: 50%;
    color: #475569;
    background: #fff;
    cursor: pointer;
  }

  .sp-close-button:hover:not(:disabled) {
    color: #253b91;
    background: #f8fafc;
  }

  .sp-close-button:disabled {
    opacity: .5;
    cursor: not-allowed;
  }

  .sp-modal-subtitle {
    margin: 13px 0 23px;
    color: #64748b;
    font-size: 18px;
    line-height: 1.55;
  }

  .sp-form-section-title {
    margin-bottom: 11px;
    color: #172338;
    font-size: 18px;
    font-weight: 700;
  }

  .sp-status-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 11px;
  }

  .sp-status-option {
    display: flex;
    flex-direction: column;
    gap: 9px;
    min-height: 100px;
    padding: 14px;
    border: 1px solid #e2e8f0;
    border-radius: 13px;
    background: #fff;
    text-align: left;
    cursor: pointer;
  }

  .sp-status-option:hover:not(:disabled) {
    border-color: var(--option-color);
  }

  .sp-status-option.selected {
    border: 2px solid var(--option-color);
    padding: 13px;
    background: var(--option-bg);
  }

  .sp-status-option:disabled {
    opacity: .6;
    cursor: not-allowed;
  }

  .sp-status-option-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    color: var(--option-color);
  }

  .sp-status-option-top strong {
    font-size: 18px;
  }

  .sp-status-option > span:last-child {
    color: #64748b;
    font-size: 18px;
    line-height: 1.4;
  }

  .sp-notes-label {
    display: block;
    margin: 21px 0 9px;
    color: #172338;
    font-size: 18px;
    font-weight: 700;
  }

  .sp-notes-label span {
    color: #64748b;
    font-weight: 400;
  }

  .sp-notes-input {
    width: 100%;
    min-height: 105px;
    padding: 13px 15px;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    color: #172338;
    background: #fff;
    font-size: 18px;
    line-height: 1.55;
    resize: vertical;
  }

  .sp-notes-input:focus {
    outline: 3px solid #dbeafe;
    border-color: #253b91;
  }

  .sp-notes-input:disabled {
    background: #f8fafc;
  }

  .sp-help-text {
    margin: 11px 0 0;
    color: #64748b;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-modal-error {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin-top: 14px;
    padding: 13px;
    border: 1px solid #fecdd3;
    border-radius: 11px;
    color: #be123c;
    background: #fff1f2;
    font-size: 18px;
    line-height: 1.45;
  }

  .sp-modal-error svg {
    flex-shrink: 0;
  }

  .sp-modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 23px;
  }

  /* MODAL KONFIRMASI */
  .sp-confirm-modal {
    width: min(100%, 570px);
    text-align: center;
  }

  .sp-lock-icon {
    display: grid;
    width: 65px;
    height: 65px;
    place-items: center;
    margin: 0 auto 18px;
    border-radius: 19px;
    color: #b91c1c;
    background: #fef2f2;
  }

  .sp-confirm-modal .sp-modal-eyebrow {
    margin-bottom: 8px;
  }

  .sp-confirm-modal h2 {
    margin: 0 0 12px;
    color: #172338;
    font-size: 25px;
    font-weight: 800;
  }

  .sp-confirm-description {
    max-width: 455px;
    margin: 0 auto 20px;
    color: #64748b;
    font-size: 18px;
    line-height: 1.55;
  }

  .sp-confirm-details {
    padding: 13px 17px;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    text-align: left;
  }

  .sp-confirm-details div {
    display: grid;
    grid-template-columns: 135px minmax(0, 1fr);
    gap: 13px;
    padding: 10px 0;
    font-size: 18px;
    line-height: 1.45;
  }

  .sp-confirm-details div + div {
    border-top: 1px solid #edf0f4;
  }

  .sp-confirm-details span {
    color: #64748b;
  }

  .sp-confirm-details b {
    color: #172338;
    overflow-wrap: anywhere;
  }

  .sp-close-warning {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    margin: 15px 0 0;
    padding: 13px;
    border: 1px solid #fed7aa;
    border-radius: 12px;
    color: #9a3412;
    background: #fff7ed;
    text-align: left;
    font-size: 18px;
    line-height: 1.5;
  }

  .sp-close-warning svg {
    flex-shrink: 0;
  }

  .sp-confirm-modal .sp-modal-actions {
    justify-content: center;
  }

  .sp-loading {
    display: flex;
    align-items: center;
    gap: 13px;
    min-height: 180px;
    color: #64748b;
    font-size: 18px;
  }

  .sp-loading-indicator {
    width: 22px;
    height: 22px;
    border: 3px solid #dbe3ff;
    border-top-color: #253b91;
    border-radius: 50%;
    animation: sp-spin .8s linear infinite;
  }

  @keyframes sp-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .sp-not-found {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 45px 22px;
    text-align: center;
  }

  .sp-not-found-icon {
    display: grid;
    width: 60px;
    height: 60px;
    place-items: center;
    margin-bottom: 15px;
    border-radius: 17px;
    color: #b91c1c;
    background: #fef2f2;
  }

  .sp-not-found h1 {
    margin: 0 0 9px;
    font-size: 25px;
  }

  .sp-not-found p {
    margin: 0 0 20px;
    color: #64748b;
    font-size: 18px;
  }

  @media (max-width: 1100px) {
    .sp-stats {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .sp-info-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 720px) {
    .sp-page-header {
      flex-direction: column;
      align-items: flex-start;
    }

    .sp-page-header h1 {
      font-size: 27px;
    }

    .sp-page-state {
      align-self: flex-start;
    }

    .sp-session-panel {
      padding: 18px;
    }

    .sp-session-top {
      align-items: flex-start;
    }

    .sp-session-actions {
      width: 100%;
      justify-content: flex-start;
    }

    .sp-session-actions .sp-btn {
      flex: 1 1 auto;
    }

    .sp-info-grid {
      grid-template-columns: 1fr;
      gap: 16px;
    }

    .sp-stats {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 11px;
    }

    .sp-stat {
      padding: 15px;
    }

    .sp-stat strong {
      font-size: 27px;
    }

    .sp-table-heading {
      align-items: flex-start;
      flex-direction: column;
      padding: 19px;
    }

    .sp-filter-area {
      padding: 0 19px 17px;
    }

    .sp-table-footer {
      padding: 16px 19px;
    }
  }

  @media (max-width: 480px) {
    .sp-page {
      padding-bottom: 25px;
    }

    .sp-breadcrumb {
      margin-bottom: 16px;
    }

    .sp-page-header {
      margin-bottom: 19px;
    }

    .sp-page-header h1 {
      font-size: 25px;
    }

    .sp-page-header p {
      line-height: 1.5;
    }

    .sp-session-heading {
      align-items: flex-start;
    }

    .sp-session-heading h2 {
      font-size: 21px;
    }

    .sp-session-actions {
      flex-direction: column;
      align-items: stretch;
    }

    .sp-session-actions .sp-btn {
      width: 100%;
    }

    .sp-progress-heading {
      align-items: flex-start;
    }

    .sp-progress-heading > div {
      align-items: flex-start;
      flex-direction: column;
      gap: 4px;
    }

    .sp-pending-inline {
      margin-left: 0;
    }

    .sp-status-grid {
      grid-template-columns: 1fr;
    }

    .sp-modal {
      padding: 20px;
    }

    .sp-modal-header h2,
    .sp-confirm-modal h2 {
      font-size: 22px;
    }

    .sp-modal-actions {
      flex-direction: column-reverse;
    }

    .sp-modal-actions .sp-btn {
      width: 100%;
    }

    .sp-confirm-details div {
      grid-template-columns: 105px minmax(0, 1fr);
      gap: 9px;
    }

    .sp-stats {
      gap: 9px;
    }

    .sp-stat {
      padding: 13px;
    }

    .sp-stat-icon {
      width: 38px;
      height: 38px;
      margin-bottom: 11px;
    }

    .sp-stat-title {
      min-height: 48px;
    }

    .sp-table-total {
      align-self: flex-start;
    }
  }
`;
