
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  Users,
  Plus,
  Check,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  FilePenLine,
  X,
  ClipboardList,
  BookOpen,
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
  warning: "#b45309",
  warningBg: "#fff7ed",
  danger: "#dc2626",
  dangerBg: "#fef2f2",
};

const S = {
  panel: {
    background: C.white,
    border: `1px solid ${C.line}`,
    borderRadius: 18,
    marginBottom: 22,
    overflow: "hidden",
  },

  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },

  muted: {
    color: C.muted,
    fontSize: 18,
    margin: "7px 0 0",
    lineHeight: 1.6,
  },

  primary: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    border: "none",
    borderRadius: 11,
    padding: "13px 19px",
    background: C.navy,
    color: C.white,
    fontSize: 18,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "inherit",
  },

  outline: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    border: `1px solid ${C.line}`,
    borderRadius: 11,
    padding: "12px 17px",
    background: C.white,
    color: C.navy,
    fontSize: 18,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  },
};

function getToken() {
  if (PRESENSI_SOURCE === "mock") return null;
  return sessionStorage.getItem("b8-teacher-token");
}

/* =========================================
   KOMPONEN INFORMASI
========================================= */

function InfoRow({ label, value }) {
  return (
    <div className="pg-info-row">
      <span>{label}</span>
      <b>{value || "-"}</b>
    </div>
  );
}

function StatusBadge({ state, label }) {
  const closed = state === "closed";
  const ended = state === "ended";

  const background = closed
    ? C.successBg
    : ended
      ? C.warningBg
      : C.blueLight;

  const color = closed
    ? C.success
    : ended
      ? C.warning
      : C.blue;

  return (
    <span
      className="pg-status"
      style={{ background, color }}
    >
      <span className="pg-status-dot" />
      {label || state || "-"}
    </span>
  );
}

/* =========================================
   KARTU JADWAL
========================================= */

function JadwalCard({ jadwal, selected, onSelect }) {
  const states = {
    open: "Sedang Berlangsung",
    ended: "Sesi Berakhir",
    closed: "Selesai",
    scheduled: "Terjadwal",
  };

  return (
    <button
      type="button"
      className={`pg-jadwal ${selected ? "selected" : ""}`}
      onClick={() => onSelect(jadwal.schedule_id)}
      aria-pressed={selected}
    >
      <div className="pg-jadwal-top">
        <span className="pg-session">
          SESI {jadwal.session_number ?? "-"}
        </span>

        {selected && (
          <span className="pg-check">
            <Check size={17} />
          </span>
        )}
      </div>

      <div className="pg-jadwal-class">
        Kelas {jadwal.class?.name || "-"}
      </div>

      <div className="pg-jadwal-subject">
        <BookOpen size={18} />
        {jadwal.subject?.name || "-"}
      </div>

      {jadwal.session?.state && (
        <span className="pg-jadwal-state">
          {states[jadwal.session.state] ||
            jadwal.session.state}
        </span>
      )}

      <div className="pg-jadwal-bottom">
        <span>
          <Clock3 size={17} />
          {jadwal.time?.start || "-"} -{" "}
          {jadwal.time?.end || "-"}
        </span>

        <span>{jadwal.room || ""}</span>
      </div>
    </button>
  );
}

/* =========================================
   KELAS TERPILIH
========================================= */

function KelasTerpilih({ jadwal, onCreate, onView }) {
  return (
    <section className="pg-selected">
      <div className="pg-selected-icon">
        <CalendarDays size={28} />
      </div>

      <div className="pg-selected-info">
        <span className="pg-eyebrow">
          KELAS TERPILIH
        </span>

        <h3>
          {jadwal
            ? `Kelas ${jadwal.class?.name || "-"} · ${
                jadwal.subject?.name || "-"
              }`
            : "Belum ada kelas dipilih"}
        </h3>

        <p>
          {jadwal
            ? `Sesi ${jadwal.session_number ?? "-"} · ${
                jadwal.time?.start || "-"
              } - ${jadwal.time?.end || "-"} · ${
                jadwal.room || "-"
              }`
            : "Pilih jadwal mengajar terlebih dahulu."}
        </p>
      </div>

      <div className="pg-student-count">
        <Users size={25} />
        <div>
          <strong>
            {jadwal?.student_count ?? "-"}
          </strong>
          <span>Total Siswa</span>
        </div>
      </div>

      <button
        type="button"
        className="pg-primary"
        disabled={!jadwal}
        onClick={() => {
          if (!jadwal) return;

          if (jadwal.session?.id) {
            onView(jadwal.session.id);
          } else {
            onCreate(jadwal.schedule_id);
          }
        }}
      >
        {jadwal?.session?.id ? (
          <>
            Lihat Presensi
            <ChevronRight size={19} />
          </>
        ) : (
          <>
            <Plus size={19} />
            Buat Presensi
          </>
        )}
      </button>
    </section>
  );
}

/* =========================================
   MODAL EDIT MATERI
========================================= */

function EditModal({ item, onClose, onSave, saving }) {
  const [topic, setTopic] = useState(item.topic || "");
  const [learningOutcome, setLearningOutcome] =
    useState(item.learning_outcome || "");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!topic.trim() || !learningOutcome.trim()) {
      setError("Materi dan sub capaian pembelajaran wajib diisi.");
      return;
    }

    try {
      await onSave(item.id, {
        topic: topic.trim(),
        learningOutcome: learningOutcome.trim(),
      });
    } catch (err) {
      setError(err.message || "Gagal memperbarui materi.");
    }
  }

  return (
    <div className="pg-overlay" onMouseDown={(e) => {
      if (e.target === e.currentTarget && !saving) onClose();
    }}>
      <form
        className="pg-modal"
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pg-edit-title"
      >
        <div className="pg-modal-top">
          <div className="pg-modal-icon edit">
            <FilePenLine size={30} />
          </div>

          <button
            type="button"
            className="pg-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup"
          >
            <X size={22} />
          </button>
        </div>

        <h2 id="pg-edit-title">
          Ubah Materi Presensi
        </h2>

        <p className="pg-modal-description">
          Perbarui materi pembelajaran dan sub capaian
          pembelajaran pada sesi ini.
        </p>

        <div className="pg-modal-details">
          <InfoRow
            label="Kelas"
            value={`Kelas ${item.schedule?.class?.name || "-"} · ${
              item.schedule?.subject?.name || "-"
            }`}
          />
          <InfoRow label="Tanggal" value={item.date_label} />
          <InfoRow label="Materi Lama" value={item.topic} />
        </div>

        <div className="pg-form-group">
          <label htmlFor="pg-topic">
            Materi Pembelajaran *
          </label>
          <input
            id="pg-topic"
            className="pg-field"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
            maxLength={200}
            placeholder="Masukkan materi pembelajaran"
          />

          <label htmlFor="pg-outcome">
            Sub Capaian Pembelajaran *
          </label>
          <textarea
            id="pg-outcome"
            className="pg-field"
            value={learningOutcome}
            onChange={(e) => setLearningOutcome(e.target.value)}
            required
            rows={4}
            maxLength={1000}
            placeholder="Masukkan sub capaian pembelajaran"
          />
        </div>

        {error && (
          <div className="pg-modal-error" role="alert">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        <div className="pg-modal-actions">
          <button
            type="button"
            className="pg-secondary"
            disabled={saving}
            onClick={onClose}
          >
            Batal
          </button>

          <button
            type="submit"
            className="pg-primary"
            disabled={saving}
          >
            {saving ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* =========================================
   MODAL HAPUS PRESENSI
========================================= */

function DeleteModal({
  item,
  onClose,
  onConfirm,
  deleting,
}) {
  return (
    <div className="pg-overlay" onMouseDown={(e) => {
      if (e.target === e.currentTarget && !deleting) onClose();
    }}>
      <div
        className="pg-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pg-delete-title"
      >
        <div className="pg-modal-top">
          <div className="pg-modal-icon delete">
            <Trash2 size={30} />
          </div>

          <button
            type="button"
            className="pg-close"
            onClick={onClose}
            disabled={deleting}
            aria-label="Tutup"
          >
            <X size={22} />
          </button>
        </div>

        <h2 id="pg-delete-title">
          Hapus Presensi?
        </h2>

        <p className="pg-modal-description">
          Data presensi dan catatan kehadiran siswa
          pada sesi ini akan dihapus. Jadwal dapat
          digunakan kembali untuk membuat presensi.
        </p>

        <div className="pg-modal-details">
          <InfoRow
            label="Kelas"
            value={`Kelas ${item.schedule?.class?.name || "-"} · ${
              item.schedule?.subject?.name || "-"
            }`}
          />

          <InfoRow
            label="Jadwal"
            value={`${item.time?.start || "-"} - ${
              item.time?.end || "-"
            }`}
          />

          <InfoRow label="Tanggal" value={item.date_label} />
          <InfoRow label="Materi" value={item.topic} />

          <InfoRow
            label="Status"
            value={item.state_label || item.state}
          />
        </div>

        <div className="pg-delete-warning">
          <AlertCircle size={20} />
          Tindakan ini tidak dapat dibatalkan.
        </div>

        <div className="pg-modal-actions">
          <button
            type="button"
            className="pg-secondary"
            disabled={deleting}
            onClick={onClose}
          >
            Batal
          </button>

          <button
            type="button"
            className="pg-danger-button"
            disabled={deleting}
            onClick={() => onConfirm(item)}
          >
            {deleting ? "Menghapus..." : "Ya, Hapus Presensi"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* =========================================
   MENU AKSI
========================================= */

function AksiMenu({ item, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;

    function outside(e) {
      if (!ref.current?.contains(e.target)) {
        setOpen(false);
      }
    }

    function escape(e) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);

    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="pg-action-wrap">
      <button
        type="button"
        className="pg-three-dots"
        aria-label="Opsi presensi"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <MoreHorizontal size={22} />
      </button>

      {open && (
        <div className="pg-dropdown" role="menu">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit(item);
            }}
          >
            <Pencil size={19} />
            Edit Materi
          </button>

          <div className="pg-dropdown-divider" />

          <button
            type="button"
            role="menuitem"
            className="danger"
            onClick={() => {
              setOpen(false);
              onDelete(item);
            }}
          >
            <Trash2 size={19} />
            Hapus Presensi
          </button>
        </div>
      )}
    </div>
  );
}

/* =========================================
   TABEL RIWAYAT
========================================= */

function RiwayatPresensi({
  history,
  onDetail,
  onEdit,
  onDelete,
  onRecap,
}) {
  const [filter, setFilter] = useState("semua");

  const classes = [
    ...new Map(
      history
        .filter((item) => item.schedule?.class?.id)
        .map((item) => [
          String(item.schedule.class.id),
          item.schedule.class,
        ])
    ).values(),
  ];

  const filtered =
    filter === "semua"
      ? history
      : history.filter(
          (item) =>
            String(item.schedule?.class?.id) === filter
        );

  return (
    <section className="pg-history">
      <div className="pg-history-heading">
        <div>
          <div className="pg-section-title">
            <ClipboardList size={24} />
            <h2>Riwayat Presensi</h2>
          </div>

          <p>
            Rekap sesi presensi kelas yang pernah dibuat.
          </p>
        </div>

        <div className="pg-history-tools">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="pg-select"
            aria-label="Filter kelas"
          >
            <option value="semua">Semua Kelas</option>
            {classes.map((kelas) => (
              <option
                value={String(kelas.id)}
                key={kelas.id}
              >
                Kelas {kelas.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="pg-secondary"
            onClick={onRecap}
          >
            Lihat Rekap
            <ChevronRight size={19} />
          </button>
        </div>
      </div>

      <div className="pg-table-wrapper">
        <table className="pg-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Kelas & Jadwal</th>
              <th>Materi Pembelajaran</th>
              <th>Ringkasan Kehadiran</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>

          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.date_label || "-"}</strong>
                  <small>{item.day_name || "-"}</small>
                </td>

                <td>
                  <strong>
                    Kelas {item.schedule?.class?.name || "-"}
                  </strong>
                  <small>
                    {item.time?.start || "-"} -{" "}
                    {item.time?.end || "-"}
                  </small>
                </td>

                <td className="pg-topic-cell">
                  <strong>{item.topic || "-"}</strong>
                  <small>
                    {item.learning_outcome || "-"}
                  </small>
                </td>

                <td>
                  <div className="pg-attendance-list">
                    <span className="hadir">
                      {item.summary?.hadir ?? 0} Hadir
                    </span>

                    <span className="izin">
                      {item.summary?.izin ?? 0} Izin
                    </span>

                    <span className="sakit">
                      {item.summary?.sakit ?? 0} Sakit
                    </span>

                    <span className="alpha">
                      {item.summary?.alpha ?? 0} Alfa
                    </span>

                    <span className="bolos">
                      {item.summary?.bolos ?? 0} Tidak Mengikuti Mapel
                    </span>

                    <span className="dispensasi">
                      {item.summary?.dispensasi ?? 0} Dispensasi
                    </span>
                  </div>
                </td>

                <td>
                  <StatusBadge
                    state={item.state}
                    label={item.state_label}
                  />
                </td>

                <td>
                  <div className="pg-row-actions">
                    <button
                      type="button"
                      className="pg-detail-button"
                      onClick={() => onDetail(item.id)}
                    >
                      Detail
                      <ChevronRight size={17} />
                    </button>

                    <AksiMenu
                      item={item}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div className="pg-empty">
            <ClipboardList size={40} />
            <h3>Belum Ada Riwayat Presensi</h3>
            <p>
              Riwayat presensi untuk kelas ini
              belum tersedia.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/* =========================================
   HALAMAN UTAMA
========================================= */

export default function PresensiGuru() {
  const navigate = useNavigate();

  const [jadwal, setJadwal] = useState([]);
  const [riwayat, setRiwayat] = useState([]);
  const [dateLabel, setDateLabel] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const ambilData = useCallback(async () => {
    setLoading(true);

    try {
      const [today, historyResult] = await Promise.all([
        presensiGuruApi.getJadwalHariIni(getToken()),
        presensiGuruApi.getRiwayatPresensi(getToken()),
      ]);

      const schedules = Array.isArray(today?.schedules)
        ? today.schedules
        : [];

      const history = Array.isArray(historyResult)
        ? historyResult
        : Array.isArray(historyResult?.sessions)
          ? historyResult.sessions
          : [];

      setJadwal(schedules);
      setRiwayat(history);
      setDateLabel(today?.date_label || "");

      setSelectedId((old) => {
        const exists = schedules.some(
          (item) =>
            String(item.schedule_id) === String(old)
        );

        return exists
          ? old
          : schedules[0]?.schedule_id ?? null;
      });

      setError("");
    } catch (err) {
      setError(
        err.message || "Gagal memuat data presensi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    ambilData();
  }, [ambilData]);

  const selected = jadwal.find(
    (item) =>
      String(item.schedule_id) === String(selectedId)
  );

  function bukaBuatPresensi(scheduleId) {
    navigate("/guru/presensi/buat", {
      state: { scheduleId },
    });
  }

  function bukaDetail(sessionId) {
    const sesi = riwayat.find(
      (item) => String(item.id) === String(sessionId)
    );

    if (sesi?.method === "manual" && sesi?.state === "open") {
      navigate(`/guru/presensi/manual/${sessionId}`);
    } else {
      navigate(`/guru/presensi/sesi/${sessionId}`);
    }
  }

  async function handleEdit(id, payload) {
    setBusy(true);
    setMessage("");

    try {
      await presensiGuruApi.editSesi(
        getToken(),
        id,
        payload
      );

      await ambilData();
      setEditing(null);
      setMessage("Materi presensi berhasil diperbarui.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await presensiGuruApi.hapusSesi(
        getToken(),
        item.id
      );

      await ambilData();
      setDeleting(null);

      setMessage(
        "Presensi berhasil dihapus. Jadwal dapat digunakan kembali."
      );
    } catch (err) {
      setError(
        err.message || "Gagal menghapus presensi."
      );
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pg-page">
      <style>{`

        @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700;800&display=swap');

        .pg-page {
          color: ${C.navy};
          font-family: 'Roboto', sans-serif;
          font-size: 18px;
          padding-bottom: 40px;
          width: 100%;
        }

        .pg-page * {
          box-sizing: border-box;
        }

        .pg-page button,
        .pg-page input,
        .pg-page textarea,
        .pg-page select {
          font-family: 'Roboto', sans-serif;
        }

        .pg-page button:focus-visible,
        .pg-page input:focus-visible,
        .pg-page textarea:focus-visible,
        .pg-page select:focus-visible {
          outline: 3px solid #a5b4fc;
          outline-offset: 3px;
        }

        .pg-page button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .pg-page h1.title {
          color: ${C.navy};
          font-size: 30px;
          font-weight: 800;
          margin-bottom: 8px;
        }

        .pg-page p.subtitle {
          font-size: 18px;
          line-height: 1.6;
          color: ${C.muted};
        }

        /* JADWAL */

        .pg-jadwal {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 13px;
          padding: 20px;
          min-height: 210px;
          width: 100%;
          text-align: left;
          border: 1px solid ${C.line};
          border-radius: 15px;
          background: white;
          cursor: pointer;
          transition: border-color .2s, background .2s, box-shadow .2s;
        }

        .pg-jadwal:hover {
          border-color: ${C.navy};
          box-shadow: 0 5px 18px rgba(23,35,56,.07);
        }

        .pg-jadwal.selected {
          background: ${C.blueLight};
          border: 2px solid ${C.blue};
          box-shadow: 0 0 0 3px rgba(37,59,145,.08);
        }

        .pg-jadwal-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .pg-session {
          color: ${C.blue};
          font-size: 18px;
          font-weight: 800;
        }

        .pg-check {
          width: 27px;
          height: 27px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          background: ${C.blue};
          color: white;
        }

        .pg-jadwal-class {
          font-size: 20px;
          font-weight: 800;
          color: ${C.navy};
        }

        .pg-jadwal-subject {
          display: flex;
          align-items: center;
          gap: 9px;
          color: ${C.muted};
          font-size: 18px;
        }

        .pg-jadwal-state {
          color: ${C.blue};
          font-size: 18px;
          font-weight: 600;
        }

        .pg-jadwal-bottom {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          margin-top: auto;
          padding-top: 14px;
          border-top: 1px solid ${C.line};
          color: ${C.muted};
          font-size: 18px;
        }

        .pg-jadwal-bottom span {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        /* KELAS TERPILIH */

        .pg-selected {
          display: flex;
          align-items: center;
          gap: 20px;
          flex-wrap: wrap;
          padding: 25px;
          margin-bottom: 22px;
          border: 1px solid ${C.line};
          border-radius: 17px;
          background: white;
        }

        .pg-selected-icon {
          width: 58px;
          height: 58px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          color: ${C.navy};
          background: ${C.blueLight};
          border-radius: 15px;
        }

        .pg-selected-info {
          flex: 1;
          min-width: 210px;
        }

        .pg-eyebrow {
          color: ${C.blue};
          font-size: 18px;
          font-weight: 800;
          letter-spacing: .5px;
        }

        .pg-selected-info h3 {
          font-size: 20px;
          margin: 7px 0;
          color: ${C.navy};
        }

        .pg-selected-info p {
          margin: 0;
          color: ${C.muted};
          font-size: 18px;
          line-height: 1.5;
        }

        .pg-student-count {
          display: flex;
          align-items: center;
          gap: 12px;
          color: ${C.navy};
          padding: 0 10px;
        }

        .pg-student-count strong {
          display: block;
          font-size: 23px;
        }

        .pg-student-count span {
          display: block;
          color: ${C.muted};
          font-size: 18px;
        }

        .pg-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          padding: 13px 19px;
          border: none;
          border-radius: 11px;
          background: ${C.navy};
          color: white;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: background .2s;
        }

        .pg-primary:hover:not(:disabled) {
          background: ${C.navyLight};
        }

        /* RIWAYAT */

        .pg-history {
          background: white;
          border: 1px solid ${C.line};
          border-radius: 17px;
          overflow: visible;
        }

        .pg-history-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 20px;
          padding: 25px;
        }

        .pg-section-title {
          display: flex;
          align-items: center;
          gap: 12px;
          color: ${C.navy};
        }

        .pg-section-title h2 {
          margin: 0;
          font-size: 22px;
          font-weight: 800;
        }

        .pg-history-heading p {
          margin: 8px 0 0;
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.5;
        }

        .pg-history-tools {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .pg-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 12px 17px;
          background: white;
          color: ${C.navy};
          border: 1px solid ${C.line};
          border-radius: 10px;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .pg-secondary:hover {
          background: ${C.background};
        }

        .pg-select {
          padding: 12px 15px;
          min-height: 47px;
          border: 1px solid ${C.line};
          border-radius: 10px;
          background: white;
          color: ${C.navy};
          font-size: 18px;
          cursor: pointer;
        }

        .pg-table-wrapper {
          width: 100%;
          overflow-x: auto;
          padding-bottom: 10px;
        }

        .pg-table {
          width: 100%;
          min-width: 1150px;
          border-collapse: collapse;
          text-align: left;
        }

        .pg-table th {
          padding: 17px 16px;
          background: #f1f3f9;
          color: ${C.navy};
          font-size: 18px;
          font-weight: 800;
          white-space: nowrap;
          border-bottom: 1px solid ${C.line};
        }

        .pg-table td {
          padding: 17px 16px;
          font-size: 18px;
          vertical-align: top;
          border-bottom: 1px solid ${C.line};
          line-height: 1.5;
        }

        .pg-table tbody tr:hover {
          background: #fafbff;
        }

        .pg-table td strong {
          display: block;
          color: ${C.navy};
          font-weight: 700;
        }

        .pg-table td small {
          display: block;
          color: ${C.muted};
          font-size: 18px;
          margin-top: 6px;
          line-height: 1.5;
        }

        .pg-topic-cell {
          max-width: 260px;
          overflow-wrap: anywhere;
        }

        .pg-attendance-list {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 6px;
          min-width: 190px;
        }

        .pg-attendance-list span {
          font-size: 18px;
          font-weight: 600;
        }

        .pg-attendance-list .hadir {
          color: ${C.success};
        }

        .pg-attendance-list .izin,
        .pg-attendance-list .dispensasi {
          color: ${C.warning};
        }

        .pg-attendance-list .sakit {
          color: #2563eb;
        }

        .pg-attendance-list .alpha,
        .pg-attendance-list .bolos {
          color: ${C.danger};
        }

        .pg-status {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          border-radius: 30px;
          padding: 9px 13px;
          font-size: 18px;
          font-weight: 700;
          white-space: nowrap;
        }

        .pg-status-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          background: currentColor;
        }

        .pg-row-actions {
          display: flex;
          align-items: center;
          gap: 9px;
          white-space: nowrap;
        }

        .pg-detail-button {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 10px 12px;
          border: 1px solid ${C.line};
          border-radius: 9px;
          color: ${C.navy};
          background: white;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .pg-detail-button:hover {
          background: ${C.blueLight};
          border-color: ${C.blue};
        }

        .pg-action-wrap {
          position: relative;
        }

        .pg-three-dots {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          border: 1px solid ${C.line};
          border-radius: 9px;
          background: white;
          color: ${C.navy};
          cursor: pointer;
        }

        .pg-three-dots:hover {
          background: ${C.background};
        }

        .pg-dropdown {
          position: absolute;
          right: 0;
          top: calc(100% + 7px);
          min-width: 225px;
          background: white;
          border: 1px solid ${C.line};
          border-radius: 12px;
          padding: 7px;
          box-shadow: 0 12px 28px rgba(15,23,42,.14);
          z-index: 100;
        }

        .pg-dropdown button {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          padding: 13px;
          background: transparent;
          border: 0;
          border-radius: 8px;
          text-align: left;
          font-size: 18px;
          color: ${C.navy};
          cursor: pointer;
        }

        .pg-dropdown button:hover {
          background: ${C.blueLight};
        }

        .pg-dropdown button.danger {
          color: ${C.danger};
        }

        .pg-dropdown button.danger:hover {
          background: ${C.dangerBg};
        }

        .pg-dropdown-divider {
          height: 1px;
          background: ${C.line};
          margin: 5px 0;
        }

        .pg-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 55px 20px;
          text-align: center;
          color: ${C.muted};
        }

        .pg-empty h3 {
          margin: 5px 0;
          font-size: 21px;
          color: ${C.navy};
        }

        .pg-empty p {
          font-size: 18px;
          margin: 0;
        }

        /* MODAL */

        .pg-overlay {
          position: fixed;
          inset: 0;
          background: rgba(15,23,42,.58);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 1000;
        }

        .pg-modal {
          width: min(100%, 620px);
          max-height: 90vh;
          overflow-y: auto;
          background: white;
          border-radius: 20px;
          padding: 30px;
          box-shadow: 0 22px 70px rgba(0,0,0,.2);
        }

        .pg-modal-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .pg-modal-icon {
          width: 58px;
          height: 58px;
          border-radius: 15px;
          display: grid;
          place-items: center;
        }

        .pg-modal-icon.edit {
          background: ${C.blueLight};
          color: ${C.navy};
        }

        .pg-modal-icon.delete {
          background: ${C.dangerBg};
          color: ${C.danger};
        }

        .pg-close {
          width: 42px;
          height: 42px;
          border: none;
          border-radius: 10px;
          display: grid;
          place-items: center;
          background: ${C.background};
          color: ${C.navy};
          cursor: pointer;
        }

        .pg-modal h2 {
          font-size: 25px;
          font-weight: 800;
          margin: 22px 0 10px;
          color: ${C.navy};
        }

        .pg-modal-description {
          font-size: 18px;
          color: ${C.muted};
          line-height: 1.6;
          margin: 0 0 22px;
        }

        .pg-modal-details {
          border: 1px solid ${C.line};
          border-radius: 13px;
          padding: 12px 18px;
          text-align: left;
        }

        .pg-info-row {
          display: grid;
          grid-template-columns: 130px 1fr;
          gap: 12px;
          padding: 12px 0;
          font-size: 18px;
          line-height: 1.5;
          border-bottom: 1px solid ${C.line};
        }

        .pg-info-row:last-child {
          border-bottom: none;
        }

        .pg-info-row span {
          color: ${C.muted};
        }

        .pg-info-row b {
          color: ${C.navy};
          overflow-wrap: anywhere;
        }

        .pg-form-group {
          text-align: left;
          margin-top: 22px;
        }

        .pg-form-group label {
          display: block;
          font-size: 18px;
          font-weight: 700;
          margin: 17px 0 9px;
          color: ${C.navy};
        }

        .pg-field {
          width: 100%;
          border: 1px solid ${C.line};
          border-radius: 10px;
          padding: 14px;
          background: white;
          color: ${C.navy};
          font-size: 18px;
          resize: vertical;
        }

        .pg-field:focus {
          border-color: ${C.blue};
          outline: 2px solid ${C.blueLight};
        }

        .pg-modal-error {
          display: flex;
          align-items: center;
          gap: 9px;
          color: ${C.danger};
          background: ${C.dangerBg};
          padding: 13px;
          border-radius: 10px;
          margin-top: 17px;
          font-size: 18px;
        }

        .pg-delete-warning {
          display: flex;
          align-items: center;
          gap: 10px;
          color: ${C.danger};
          font-size: 18px;
          margin-top: 20px;
        }

        .pg-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          flex-wrap: wrap;
          margin-top: 25px;
        }

        .pg-danger-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 13px 18px;
          border: none;
          border-radius: 10px;
          background: ${C.danger};
          color: white;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
        }

        /* NOTIFIKASI */

        .pg-alert {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 16px;
          margin: 18px 0;
          border-radius: 12px;
          font-size: 18px;
          line-height: 1.5;
        }

        .pg-alert.error {
          background: ${C.dangerBg};
          border: 1px solid #fecaca;
          color: #b91c1c;
        }

        .pg-alert.success {
          background: ${C.successBg};
          border: 1px solid #bbf7d0;
          color: ${C.success};
        }

        .pg-loading {
          padding: 25px 0;
          color: ${C.muted};
          font-size: 18px;
        }

        /* RESPONSIVE */

        @media(max-width: 850px) {
          .pg-selected {
            align-items: flex-start;
          }

          .pg-student-count {
            width: 100%;
          }

          .pg-history-heading {
            align-items: flex-start;
          }

          .pg-history-tools {
            width: 100%;
          }

          .pg-history-tools > * {
            flex: 1;
          }
        }

        @media(max-width: 560px) {
          .pg-selected {
            padding: 18px;
          }

          .pg-selected .pg-primary {
            width: 100%;
          }

          .pg-history-heading {
            padding: 18px;
          }

          .pg-history-tools {
            flex-direction: column;
          }

          .pg-history-tools > * {
            width: 100%;
          }

          .pg-modal {
            padding: 22px;
          }

          .pg-info-row {
            grid-template-columns: 1fr;
            gap: 4px;
          }

          .pg-modal-actions {
            flex-direction: column-reverse;
          }

          .pg-modal-actions button {
            width: 100%;
          }
        }

      `}</style>

      {/* JUDUL */}

      <h1 className="title">Presensi</h1>

      <p className="subtitle">
        Kelola kehadiran siswa berdasarkan kelas
        dan jadwal mengajar.
      </p>

      {/* PESAN ERROR */}

      {error && (
        <div className="pg-alert error" role="alert">
          <AlertCircle size={22} />
          <span>{error}</span>
        </div>
      )}

      {/* PESAN BERHASIL */}

      {message && (
        <div className="pg-alert success" role="status">
          <CheckCircle2 size={22} />
          <span>{message}</span>
        </div>
      )}

      {/* LOADING */}

      {loading && !jadwal.length && (
        <div className="pg-loading">
          Memuat data presensi...
        </div>
      )}

      {/* JADWAL HARI INI */}

      <section style={{
        ...S.panel,
        padding: "25px",
        marginTop: 24,
      }}>
        <div style={{
          ...S.row,
          flexWrap: "wrap",
          marginBottom: 23,
        }}>
          <div>
            <div className="pg-section-title">
              <CalendarDays size={25} />
              <h2 style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 800,
              }}>
                Jadwal Hari Ini
              </h2>
            </div>

            <p style={S.muted}>
              {dateLabel || "Menunggu tanggal..."}
            </p>
          </div>

          <span style={{
            background: C.blueLight,
            color: C.blue,
            borderRadius: 30,
            padding: "10px 16px",
            fontSize: 18,
            fontWeight: 700,
          }}>
            {jadwal.length} Kelas
          </span>
        </div>

        {jadwal.length ? (
          <div className="pg-jadwal-grid">
            {jadwal.map((item) => (
              <JadwalCard
                key={item.schedule_id}
                jadwal={item}
                selected={
                  String(item.schedule_id) ===
                  String(selectedId)
                }
                onSelect={setSelectedId}
              />
            ))}
          </div>
        ) : (
          !loading && (
            <div className="pg-empty">
              <CalendarDays size={40} />
              <h3>Tidak Ada Jadwal Hari Ini</h3>
              <p>
                Belum terdapat jadwal mengajar
                yang tersedia untuk hari ini.
              </p>
            </div>
          )
        )}
      </section>

      {/* KELAS TERPILIH */}

      <KelasTerpilih
        jadwal={selected}
        onCreate={bukaBuatPresensi}
        onView={bukaDetail}
      />

      {/* RIWAYAT */}

      <RiwayatPresensi
        history={riwayat}
        onDetail={bukaDetail}
        onEdit={setEditing}
        onDelete={setDeleting}
        onRecap={() => navigate("/guru/presensi/rekap")}
      />

      {/* MODAL EDIT */}

      {editing && (
        <EditModal
          key={editing.id}
          item={editing}
          saving={busy}
          onClose={() => setEditing(null)}
          onSave={handleEdit}
        />
      )}

      {/* MODAL HAPUS */}

      {deleting && (
        <DeleteModal
          item={deleting}
          deleting={busy}
          onClose={() => setDeleting(null)}
          onConfirm={handleDelete}
        />
      )}

      <style>{`
        .pg-jadwal-grid {
          display: grid;
          grid-template-columns: repeat(
            auto-fit,
            minmax(min(100%, 230px), 1fr)
          );
          gap: 16px;
        }
      `}</style>
    </div>
  );
}
