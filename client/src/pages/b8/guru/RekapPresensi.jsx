
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  LockKeyhole,
  AlertTriangle,
  MessageSquare,
  CheckCircle2,
  X,
  Copy,
  Users,
  CalendarDays,
  BookOpen,
  TrendingUp,
} from "lucide-react";

import {
  presensiGuruApi,
  PRESENSI_SOURCE,
} from "../../../services/presensiGuruApi";

const LIMIT = 80;

const STATUS = {
  hadir: { short: "H", label: "Hadir", color: "#253b91", bg: "#eef2ff" },
  izin: { short: "I", label: "Izin", color: "#c26116", bg: "#fff4e8" },
  sakit: { short: "S", label: "Sakit", color: "#be3455", bg: "#fff0f3" },
  alpha: { short: "A", label: "Alfa", color: "#475569", bg: "#f1f5f9" },
  bolos: { short: "B", label: "Tidak mengikuti mapel", color: "#991b1b", bg: "#fee2e2" },
  dispensasi: { short: "D", label: "Dispensasi", color: "#6d28d9", bg: "#f3e8ff" },
  pending: { short: "-", label: "Belum dicatat", color: "#64748b", bg: "#f1f5f9" },
};

const COLORS = {
  navy: "#172338",
  blue: "#253b91",
  lightBlue: "#eef2ff",
  muted: "#64748b",
  border: "#e2e8f0",
  background: "#f8fafc",
};

function getToken() {
  return PRESENSI_SOURCE === "mock"
    ? null
    : sessionStorage.getItem("b8-teacher-token");
}

function getSemester(date) {
  if (!date) return null;

  const [year, month] = String(date).split("-").map(Number);
  if (!year || !month) return null;

  return month >= 7
    ? { key: `${year}-ganjil`, label: `Semester Ganjil ${year}/${year + 1}` }
    : { key: `${year - 1}-genap`, label: `Semester Genap ${year - 1}/${year}` };
}

function getPercent(value, total) {
  return total > 0 ? Math.round((value / total) * 100) : null;
}

function studentKey(student) {
  return student?.nis ? `nis-${student.nis}` : `id-${student?.id}`;
}

function getStudentStatus(attendance, session) {
  if (!attendance) return null;
  if (!attendance.recorded_at) return session.state === "closed" ? "alpha" : "pending";
  return STATUS[attendance.status] ? attendance.status : null;
}

function getInitials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function csvEscape(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function Avatar({ name, index = 0 }) {
  const colors = [
    ["#e0e7ff", "#253b91"],
    ["#ffedd5", "#9a3412"],
    ["#fce7f3", "#9d174d"],
    ["#ede9fe", "#5b21b6"],
    ["#dcfce7", "#166534"],
  ];

  const [bg, color] = colors[index % colors.length];

  return (
    <div className="rp-avatar" style={{ background: bg, color }}>
      {getInitials(name)}
    </div>
  );
}

function StatusBox({ status }) {
  const item = STATUS[status];

  return (
    <span
      className="rp-status"
      title={item?.label || "Belum tersedia"}
      style={{
        color: item?.color || "#64748b",
        background: item?.bg || "#f1f5f9",
      }}
    >
      {item?.short || "-"}
    </span>
  );
}

function StatCard({ icon: Icon, title, value, description, color, warning }) {
  return (
    <article className={`rp-stat ${warning ? "warning" : ""}`}>
      <div className="rp-stat-top">
        <span className="rp-stat-icon" style={{ color, background: `${color}14` }}>
          <Icon size={22} />
        </span>
        {warning && <AlertTriangle size={19} color="#c2410c" />}
      </div>
      <p>{title}</p>
      <strong>{value}</strong>
      <small>{description}</small>
    </article>
  );
}

function MessageModal({ students, className, subjectName, onClose }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const message = students.map((student) =>
    `Yth. Orang Tua/Wali ${student.name},\n\n` +
    `Kami ingin menginformasikan bahwa pada mata pelajaran ${subjectName}, ` +
    `${student.name} tercatat tidak hadir tanpa keterangan sebanyak ${student.alpha} ` +
    `dari ${student.total} pertemuan (${student.alphaPercent}%).\n\n` +
    `Mohon perhatian dan kerja sama Bapak/Ibu untuk memantau kehadiran putra/putri.\n\nTerima kasih.`
  ).join("\n\n-------------------------\n\n");

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setError("");
    } catch {
      setError("Pesan gagal disalin. Silakan salin secara manual.");
    }
  }

  return (
    <div className="rp-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section className="rp-modal" role="dialog" aria-modal="true" aria-labelledby="rp-modal-title">
        <div className="rp-modal-header">
          <div className="rp-modal-icon"><MessageSquare size={25} /></div>
          <button type="button" className="rp-close" onClick={onClose} aria-label="Tutup">
            <X size={21} />
          </button>
        </div>

        <h2 id="rp-modal-title">Pesan untuk Orang Tua/Wali</h2>
        <p className="rp-modal-description">
          Contoh pemberitahuan untuk siswa dengan persentase Alfa minimal 80%.
        </p>

        <div className="rp-modal-info">
          <div><span>Kelas</span><strong>{className}</strong></div>
          <div><span>Mata pelajaran</span><strong>{subjectName}</strong></div>
          <div><span>Jumlah siswa</span><strong>{students.length} siswa</strong></div>
        </div>

        <label className="rp-modal-label" htmlFor="rp-message">Isi pesan</label>
        <textarea id="rp-message" value={message} readOnly rows={9} />

        <p className="rp-modal-help">
          Pesan disiapkan untuk disalin. Pengiriman otomatis belum tersedia.
        </p>

        {error && <p className="rp-error">{error}</p>}

        <div className="rp-modal-actions">
          <button className="rp-button secondary" onClick={onClose}>Tutup</button>
          <button className="rp-button primary" onClick={copyMessage}>
            {copied ? <CheckCircle2 size={19} /> : <Copy size={19} />}
            {copied ? "Berhasil disalin" : "Salin pesan"}
          </button>
        </div>
      </section>
    </div>
  );
}

export default function RekapPresensi() {
  const navigate = useNavigate();

  const [history, setHistory] = useState([]);
  const [teaching, setTeaching] = useState(null);
  const [classId, setClassId] = useState("");
  const [semester, setSemester] = useState("semua");
  const [filter, setFilter] = useState("semua");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showMessageModal, setShowMessageModal] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getToken();

      const [historyResult, teachingResult] = await Promise.all([
        presensiGuruApi.getRiwayatPresensi(token),
        presensiGuruApi.getTeaching(token),
      ]);

      let records = Array.isArray(historyResult)
        ? historyResult
        : historyResult?.sessions || [];

      if (PRESENSI_SOURCE === "api") {
        const perClass = await Promise.all(
          (teachingResult?.classes || [])
            .filter((c) => c.subjects?.[0])
            .map(async (c) => {
              const subject = c.subjects[0];

              const result = await presensiGuruApi.getRecap(token, {
                classId: c.id,
                subjectId: subject.id,
              });

              return result.meetings.map((meeting, index) => ({
                id: meeting.id,
                date: meeting.date,
                meeting_number: meeting.number,
                state: "closed",
                schedule: {
                  class: { id: c.id },
                  subject: { id: subject.id },
                },
                attendances: result.students.map((student) => ({
                  student: {
                    id: student.id,
                    name: student.name,
                    nis: student.nis,
                  },
                  status: student.meetings[index]?.status ?? null,
                  recorded_at: true,
                })),
              }));
            })
        );

        records = perClass.flat();
      }

      setHistory(records);
      setTeaching(teachingResult);

      const classes = teachingResult?.classes || [];

      setClassId((previous) =>
        classes.some((item) => String(item.id) === String(previous))
          ? previous
          : String(classes[0]?.id ?? "")
      );
    } catch (err) {
      setError(err.message || "Gagal memuat rekap presensi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const classes = teaching?.classes || [];

  const selectedClass = classes.find(
    (item) => String(item.id) === String(classId)
  );

  const selectedSubject =
    selectedClass?.schedules?.[0]?.subject ||
    selectedClass?.subjects?.[0] ||
    null;

  const subjectName = selectedSubject?.name || "-";

  const classSessions = useMemo(() => {
    if (!selectedClass || !selectedSubject) return [];

    return history.filter((session) =>
      String(session.schedule?.class?.id) === String(selectedClass.id) &&
      String(session.schedule?.subject?.id) === String(selectedSubject.id) &&
      Array.isArray(session.attendances) &&
      session.attendances.length > 0 &&
      session.state === "closed"
    );
  }, [history, selectedClass, selectedSubject]);

  const semesterOptions = useMemo(() => {
    const map = new Map();

    classSessions.forEach((session) => {
      const value = getSemester(session.date);
      if (value) map.set(value.key, value);
    });

    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [classSessions]);

  const selectedSemester =
    semester === "semua" || semesterOptions.some((item) => item.key === semester)
      ? semester
      : "semua";

  const sessions = useMemo(() => {
    return classSessions
      .filter((session) =>
        selectedSemester === "semua" ||
        getSemester(session.date)?.key === selectedSemester
      )
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [classSessions, selectedSemester]);

  const students = useMemo(() => {
    const map = new Map();

    sessions.forEach((session, index) => {
      (session.attendances || []).forEach((attendance) => {
        if (!attendance.student) return;

        const key = studentKey(attendance.student);

        if (!map.has(key)) {
          map.set(key, {
            key,
            id: attendance.student.id,
            name: attendance.student.name,
            nis: attendance.student.nis,
            statuses: Array(sessions.length).fill(null),
          });
        }

        map.get(key).statuses[index] = getStudentStatus(attendance, session);
      });
    });

    return [...map.values()].map((student) => {
      const count = (status) =>
        student.statuses.filter((item) => item === status).length;

      const hadir = count("hadir");
      const izin = count("izin");
      const sakit = count("sakit");
      const alpha = count("alpha");
      const bolos = count("bolos");
      const dispensasi = count("dispensasi");

      const total = student.statuses.filter(
        (item) => item !== null && item !== "pending"
      ).length;

      const percent = getPercent(
        hadir + izin + sakit + dispensasi,
        total
      );

      const alphaPercent = getPercent(alpha, total);

      return {
        ...student,
        hadir,
        izin,
        sakit,
        alpha,
        bolos,
        dispensasi,
        total,
        percent,
        alphaPercent,
        needsAttention: alphaPercent !== null && alphaPercent >= LIMIT,
      };
    }).sort((a, b) => a.name.localeCompare(b.name, "id"));
  }, [sessions]);

  const attentionStudents = students.filter((student) => student.needsAttention);

  const displayedStudents =
    filter === "perhatian" ? attentionStudents : students;

  const statistics = useMemo(() => {
    const sum = (key) =>
      students.reduce((total, student) => total + student[key], 0);

    const totalRecords = sum("total");
    const approved = sum("hadir") + sum("izin") + sum("sakit") + sum("dispensasi");

    return {
      average: getPercent(approved, totalRecords),
      attention: attentionStudents.length,
      izinSakit: sum("izin") + sum("sakit"),
      alpha: sum("alpha"),
      bolos: sum("bolos"),
      dispensasi: sum("dispensasi"),
    };
  }, [students, attentionStudents.length]);

  function handleExport() {
    if (!sessions.length || !students.length) {
      setNotice("Belum ada data yang dapat diekspor.");
      return;
    }

    const headers = [
      "Nama Siswa",
      "NIS",
      ...sessions.map((session, index) =>
        `Pertemuan ${session.meeting_number || index + 1} (${session.date})`
      ),
      "Hadir",
      "Izin",
      "Sakit",
      "Alfa",
      "Tidak Mengikuti Mapel",
      "Dispensasi",
      "Tanpa Alfa (%)",
      "Alfa (%)",
      "Keterangan",
    ];

    const rows = students.map((student) => [
      student.name,
      student.nis,
      ...student.statuses.map((status) => STATUS[status]?.label || "-"),
      student.hadir,
      student.izin,
      student.sakit,
      student.alpha,
      student.bolos,
      student.dispensasi,
      student.percent ?? "-",
      student.alphaPercent ?? "-",
      student.needsAttention ? "Perlu perhatian" : "Baik",
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(csvEscape).join(";"))
      .join("\r\n");

    const blob = new Blob(["\uFEFFsep=;\r\n" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `Rekap_Presensi_${selectedClass?.name || "Kelas"}.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Rekap presensi berhasil diekspor.");
  }

  return (
    <main className="rp-page">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700;800&display=swap');

        .rp-page {
          width: 100%;
          min-width: 0;
          color: #172338;
          font-family: 'Roboto', sans-serif;
          font-size: 18px;
          padding-bottom: 36px;
        }

        .rp-page * { box-sizing: border-box; }

        .rp-page button,
        .rp-page select,
        .rp-page textarea {
          font: inherit;
        }

        .rp-breadcrumb {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          padding: 0;
          border: 0;
          background: transparent;
          color: #253b91;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
          margin-bottom: 20px;
        }

        .rp-heading {
          font-size: 30px;
          font-weight: 800;
          letter-spacing: -.6px;
          margin: 0 0 9px;
          color: #172338;
        }

        .rp-subtitle {
          color: #64748b;
          margin: 0 0 25px;
          font-size: 18px;
          line-height: 1.6;
        }

        .rp-toolbar {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
          align-items: end;
          gap: 18px;
          margin-bottom: 22px;
        }

        .rp-field {
          display: flex;
          flex-direction: column;
          gap: 10px;
          min-width: 0;
        }

        .rp-field label {
          font-size: 18px;
          font-weight: 700;
          color: #334155;
        }

        .rp-select,
        .rp-subject {
          width: 100%;
          min-width: 0;
          height: 54px;
          border: 1px solid #d8e0eb;
          border-radius: 12px;
          background: #fff;
          color: #172338;
          padding: 0 17px;
          font-size: 18px;
          font-weight: 500;
        }

        .rp-select:focus {
          outline: 3px solid #dbeafe;
          border-color: #253b91;
        }

        .rp-subject {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #f1f5f9;
        }

        .rp-subject-name {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }

        .rp-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          min-height: 50px;
          border-radius: 12px;
          padding: 12px 20px;
          font-size: 18px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
        }

        .rp-button:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .rp-button.primary {
          background: #253b91;
          border: 1px solid #253b91;
          color: white;
        }

        .rp-button.primary:hover {
          background: #172b75;
        }

        .rp-button.secondary {
          background: white;
          color: #253b91;
          border: 1px solid #cbd5e1;
        }

        .rp-button.secondary:hover {
          background: #f1f5f9;
        }

        .rp-export {
          white-space: nowrap;
          min-height: 54px;
        }

        .rp-access {
          display: flex;
          align-items: center;
          gap: 15px;
          padding: 18px 20px;
          border-radius: 14px;
          background: #eef2ff;
          border: 1px solid #dbe3ff;
          color: #253b91;
          font-size: 18px;
          line-height: 1.6;
          margin-bottom: 23px;
        }

        .rp-access svg { flex-shrink: 0; }

        .rp-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 25px;
        }

        .rp-stat {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 20px;
          min-width: 0;
          box-shadow: 0 3px 12px rgba(23,35,56,.035);
        }

        .rp-stat.warning {
          background: #fffaf5;
          border-color: #fed7aa;
        }

        .rp-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 15px;
        }

        .rp-stat-icon {
          width: 43px;
          height: 43px;
          border-radius: 12px;
          display: grid;
          place-items: center;
        }

        .rp-stat p {
          color: #64748b;
          font-size: 18px;
          font-weight: 600;
          margin: 0 0 10px;
        }

        .rp-stat strong {
          display: block;
          color: #172338;
          font-size: 30px;
          font-weight: 800;
          margin-bottom: 8px;
        }

        .rp-stat small {
          display: block;
          color: #64748b;
          font-size: 18px;
          line-height: 1.4;
        }

        .rp-panel {
          background: white;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 4px 15px rgba(23,35,56,.035);
        }

        .rp-panel-heading {
          padding: 23px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          flex-wrap: wrap;
        }

        .rp-panel-heading h2 {
          margin: 0 0 8px;
          font-size: 23px;
          font-weight: 800;
        }

        .rp-panel-heading p {
          color: #64748b;
          margin: 0;
          font-size: 18px;
          line-height: 1.5;
        }

        .rp-filters {
          display: flex;
          gap: 9px;
          flex-wrap: wrap;
        }

        .rp-filter {
          min-height: 46px;
          padding: 10px 17px;
          border: 1px solid #dbe2ec;
          border-radius: 11px;
          background: white;
          color: #475569;
          font-size: 18px;
          font-weight: 600;
          cursor: pointer;
        }

        .rp-filter.selected {
          background: #253b91;
          border-color: #253b91;
          color: white;
        }

        .rp-table-wrap {
          width: 100%;
          overflow-x: auto;
          border-top: 1px solid #e2e8f0;
        }

        .rp-table {
          width: 100%;
          min-width: 1050px;
          border-collapse: collapse;
          text-align: left;
        }

        .rp-table th {
          padding: 17px 12px;
          background: #f1f5f9;
          color: #475569;
          font-size: 18px;
          font-weight: 700;
          white-space: nowrap;
          border-bottom: 1px solid #e2e8f0;
        }

        .rp-table td {
          padding: 15px 12px;
          font-size: 18px;
          border-bottom: 1px solid #edf0f4;
          vertical-align: middle;
        }

        .rp-table tbody tr:hover {
          background: #f8faff;
        }

        .rp-table tr.attention {
          background: #fffaf5;
        }

        .rp-student {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 190px;
        }

        .rp-avatar {
          width: 43px;
          height: 43px;
          border-radius: 50%;
          display: grid;
          place-items: center;
          font-size: 18px;
          font-weight: 800;
          flex-shrink: 0;
        }

        .rp-student-name {
          font-weight: 700;
          color: #172338;
          font-size: 18px;
        }

        .rp-student-nis {
          margin-top: 5px;
          font-size: 18px;
          color: #64748b;
        }

        .rp-status {
          width: 34px;
          height: 34px;
          display: inline-grid;
          place-items: center;
          border-radius: 9px;
          font-size: 18px;
          font-weight: 800;
        }

        .rp-count {
          text-align: center;
          font-weight: 700;
        }

        .rp-percent {
          min-width: 140px;
        }

        .rp-percent-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          margin-bottom: 9px;
          font-size: 18px;
        }

        .rp-percent-top small {
          color: #b45309;
          font-size: 18px;
        }

        .rp-progress {
          height: 9px;
          border-radius: 20px;
          background: #e2e8f0;
          overflow: hidden;
        }

        .rp-progress span {
          display: block;
          height: 100%;
          border-radius: inherit;
        }

        .rp-footer {
          padding: 20px 23px;
        }

        .rp-legend {
          display: flex;
          flex-direction: column;
          gap: 15px;
          color: #64748b;
          font-size: 18px;
        }

        .rp-legend-items {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
        }

        .rp-legend-item {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 18px;
        }

        .rp-warning-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          flex-wrap: wrap;
          margin-top: 20px;
          padding: 17px;
          border-radius: 13px;
          background: #fff7ed;
          border: 1px solid #fed7aa;
          color: #9a3412;
          font-size: 18px;
        }

        .rp-warning-text {
          display: flex;
          align-items: center;
          gap: 11px;
        }

        .rp-empty-message {
          padding: 45px 20px;
          text-align: center;
          color: #64748b;
          font-size: 18px;
          line-height: 1.6;
        }

        .rp-notice {
          padding: 15px 18px;
          border-radius: 12px;
          margin-bottom: 18px;
          background: #eff6ff;
          color: #1e40af;
          border: 1px solid #dbeafe;
          font-size: 18px;
        }

        .rp-error {
          color: #be123c;
          font-size: 18px;
          margin: 12px 0;
        }

        .rp-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(15,23,42,.58);
        }

        .rp-modal {
          width: min(100%, 570px);
          max-height: 90vh;
          overflow-y: auto;
          background: white;
          padding: 27px;
          border-radius: 20px;
          box-shadow: 0 24px 70px rgba(0,0,0,.2);
        }

        .rp-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .rp-modal-icon {
          width: 52px;
          height: 52px;
          border-radius: 14px;
          display: grid;
          place-items: center;
          color: #253b91;
          background: #eef2ff;
        }

        .rp-close {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border: 1px solid #e2e8f0;
          background: white;
          color: #475569;
          border-radius: 50%;
          cursor: pointer;
        }

        .rp-modal h2 {
          font-size: 24px;
          margin: 19px 0 9px;
        }

        .rp-modal-description,
        .rp-modal-help {
          font-size: 18px;
          line-height: 1.6;
          color: #64748b;
        }

        .rp-modal-info {
          margin: 19px 0;
          padding: 14px 17px;
          border: 1px solid #e2e8f0;
          border-radius: 13px;
        }

        .rp-modal-info div {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding: 8px 0;
          font-size: 18px;
        }

        .rp-modal-info span { color: #64748b; }

        .rp-modal-label {
          display: block;
          font-size: 18px;
          font-weight: 700;
          margin-bottom: 9px;
        }

        .rp-modal textarea {
          width: 100%;
          padding: 14px;
          border: 1px solid #dbe2ec;
          border-radius: 12px;
          resize: vertical;
          font-size: 18px;
          line-height: 1.6;
          color: #172338;
        }

        .rp-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 20px;
        }

        @media (max-width: 1000px) {
          .rp-toolbar {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .rp-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .rp-heading { font-size: 25px; }

          .rp-toolbar {
            grid-template-columns: 1fr;
          }

          .rp-export { width: 100%; }

          .rp-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
          }

          .rp-stat { padding: 14px; }
          .rp-stat strong { font-size: 25px; }
          .rp-stat p, .rp-stat small { font-size: 18px; }

          .rp-panel-heading { padding: 17px; }
          .rp-footer { padding: 17px; }

          .rp-warning-bar .rp-button { width: 100%; }
          .rp-modal { padding: 20px; }
        }
      `}</style>

      <button
        type="button"
        className="rp-breadcrumb"
        onClick={() => navigate("/guru/presensi")}
      >
        <ArrowLeft size={19} />
        Presensi <span>›</span> Rekap Presensi
      </button>

      <h1 className="rp-heading">Rekap Presensi</h1>

      <p className="rp-subtitle">
        Pantau dan evaluasi kehadiran siswa pada setiap pertemuan mata pelajaran.
      </p>

      {error && (
        <div className="rp-notice" role="alert">
          <AlertTriangle size={19} /> {error}
        </div>
      )}

      {notice && (
        <div className="rp-notice" role="status">
          <CheckCircle2 size={19} /> {notice}
        </div>
      )}

      {loading ? (
        <div className="rp-empty-message">Memuat data rekap presensi...</div>
      ) : (
        <>
          <div className="rp-toolbar">
            <div className="rp-field">
              <label htmlFor="rp-class">Kelas</label>
              <select
                id="rp-class"
                className="rp-select"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setSemester("semua");
                  setFilter("semua");
                }}
              >
                {classes.map((kelas) => (
                  <option key={kelas.id} value={String(kelas.id)}>
                    Kelas {kelas.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="rp-field">
              <label>Mata Pelajaran</label>
              <div className="rp-subject">
                <span className="rp-subject-name">{subjectName}</span>
                <LockKeyhole size={19} />
              </div>
            </div>

            <div className="rp-field">
              <label htmlFor="rp-period">Periode</label>
              <select
                id="rp-period"
                className="rp-select"
                value={selectedSemester}
                onChange={(e) => {
                  setSemester(e.target.value);
                  setFilter("semua");
                }}
              >
                <option value="semua">Semua Periode</option>
                {semesterOptions.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="rp-button secondary rp-export"
              onClick={handleExport}
              disabled={!students.length}
            >
              <Download size={20} /> Ekspor CSV
            </button>
          </div>

          <div className="rp-access">
            <LockKeyhole size={23} />
            <div>
              <strong>Akses terbatas untuk guru.</strong>{" "}
              Rekap hanya menampilkan data kelas dan mata pelajaran sesuai jadwal mengajar.
            </div>
          </div>

          <section className="rp-stats">
            <StatCard
              icon={TrendingUp}
              title="Persentase tanpa Alfa"
              value={statistics.average === null ? "-" : `${statistics.average}%`}
              description="Hadir, izin, sakit, dispensasi"
              color="#253b91"
            />

            <StatCard
              icon={AlertTriangle}
              title="Perlu perhatian"
              value={statistics.attention}
              description="Alfa minimal 80%"
              color="#c2410c"
              warning
            />

            <StatCard
              icon={Users}
              title="Total Izin dan Sakit"
              value={statistics.izinSakit}
              description="Jumlah kejadian"
              color="#c26116"
            />

            <StatCard
              icon={CalendarDays}
              title="Total Alfa"
              value={statistics.alpha}
              description="Tidak hadir tanpa keterangan"
              color="#475569"
            />

            <StatCard
              icon={AlertTriangle}
              title="Tidak mengikuti mapel"
              value={statistics.bolos}
              description="Kejadian per mata pelajaran"
              color="#991b1b"
            />

            <StatCard
              icon={CheckCircle2}
              title="Total Dispensasi"
              value={statistics.dispensasi}
              description="Jumlah kejadian"
              color="#6d28d9"
            />
          </section>

          <section className="rp-panel">
            <div className="rp-panel-heading">
              <div>
                <h2>Kehadiran per Siswa</h2>
                <p>
                  {subjectName} · Kelas {selectedClass?.name || "-"} ·{" "}
                  {sessions.length} pertemuan selesai
                </p>
              </div>

              <div className="rp-filters">
                <button
                  type="button"
                  className={`rp-filter ${filter === "semua" ? "selected" : ""}`}
                  onClick={() => setFilter("semua")}
                >
                  Semua ({students.length})
                </button>

                <button
                  type="button"
                  className={`rp-filter ${filter === "perhatian" ? "selected" : ""}`}
                  onClick={() => setFilter("perhatian")}
                >
                  Perlu perhatian ({attentionStudents.length})
                </button>
              </div>
            </div>

            <div className="rp-table-wrap">
              {students.length > 0 ? (
                <table className="rp-table">
                  <thead>
                    <tr>
                      <th style={{ minWidth: 220, paddingLeft: 20 }}>Siswa</th>

                      {sessions.map((session, index) => (
                        <th
                          key={session.id}
                          title={session.date}
                          style={{ textAlign: "center" }}
                        >
                          #{session.meeting_number || index + 1}
                        </th>
                      ))}

                      <th>Hadir</th>
                      <th>Izin</th>
                      <th>Sakit</th>
                      <th>Alfa</th>
                      <th>Tidak mengikuti mapel</th>
                      <th>Dispensasi</th>
                      <th style={{ minWidth: 160 }}>Tanpa Alfa</th>
                    </tr>
                  </thead>

                  <tbody>
                    {displayedStudents.map((student, index) => (
                      <tr
                        key={student.key}
                        className={student.needsAttention ? "attention" : ""}
                      >
                        <td style={{ paddingLeft: 20 }}>
                          <div className="rp-student">
                            <Avatar name={student.name} index={index} />
                            <div>
                              <div className="rp-student-name">{student.name}</div>
                              <div className="rp-student-nis">
                                NIS {student.nis || "-"}
                              </div>
                            </div>
                          </div>
                        </td>

                        {student.statuses.map((status, i) => (
                          <td key={sessions[i].id} style={{ textAlign: "center" }}>
                            <StatusBox status={status} />
                          </td>
                        ))}

                        <td className="rp-count" style={{ color: "#253b91" }}>
                          {student.hadir}
                        </td>

                        <td className="rp-count" style={{ color: "#c26116" }}>
                          {student.izin}
                        </td>

                        <td className="rp-count" style={{ color: "#be3455" }}>
                          {student.sakit}
                        </td>

                        <td className="rp-count">{student.alpha}</td>

                        <td className="rp-count" style={{ color: "#991b1b" }}>
                          {student.bolos}
                        </td>

                        <td className="rp-count" style={{ color: "#6d28d9" }}>
                          {student.dispensasi}
                        </td>

                        <td>
                          <div className="rp-percent">
                            <div className="rp-percent-top">
                              <b>
                                {student.percent === null
                                  ? "-"
                                  : `${student.percent}%`}
                              </b>
                              {student.needsAttention && (
                                <small>Perlu perhatian</small>
                              )}
                            </div>

                            <div className="rp-progress">
                              <span
                                style={{
                                  width: `${student.percent || 0}%`,
                                  background: student.needsAttention
                                    ? "#c2410c"
                                    : "#253b91",
                                }}
                              />
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="rp-empty-message">
                  Belum ada pertemuan selesai dengan data siswa pada kelas dan periode ini.
                </div>
              )}

              {students.length > 0 && displayedStudents.length === 0 && (
                <div className="rp-empty-message">
                  Tidak ada siswa yang memenuhi kriteria perhatian.
                </div>
              )}
            </div>

            <div className="rp-footer">
              <div className="rp-legend">
                <strong>Keterangan status presensi</strong>

                <div className="rp-legend-items">
                  {["hadir", "izin", "sakit", "alpha", "bolos", "dispensasi"].map((key) => (
                    <div key={key} className="rp-legend-item">
                      <StatusBox status={key} />
                      {STATUS[key].label}
                    </div>
                  ))}
                </div>

                <span>
                  Siswa masuk kategori perlu perhatian jika persentase Alfa mencapai minimal {LIMIT}%.
                </span>
              </div>

              {attentionStudents.length > 0 && (
                <div className="rp-warning-bar">
                  <div className="rp-warning-text">
                    <AlertTriangle size={23} />
                    <span>
                      <strong>{attentionStudents.length} siswa</strong>{" "}
                      memiliki persentase Alfa minimal {LIMIT}%.
                    </span>
                  </div>

                  <button
                    type="button"
                    className="rp-button primary"
                    onClick={() => setShowMessageModal(true)}
                  >
                    <MessageSquare size={20} />
                    Pesan Orang Tua/Wali
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {showMessageModal && (
        <MessageModal
          students={attentionStudents}
          className={selectedClass?.name || "-"}
          subjectName={subjectName}
          onClose={() => setShowMessageModal(false)}
        />
      )}
    </main>
  );
}
