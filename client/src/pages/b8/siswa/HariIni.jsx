
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Radio,
  Clock,
  Check,
  School,
  FileText,
  FileCheck,
  Activity,
  Info,
  X,
  CalendarDays,
  ChevronRight,
  TriangleAlert,
  MessageSquare
} from 'lucide-react';

import PresensiTabs from '../../../components/PresensiTabs';
import { PRESENSI_SOURCE } from '../../../services/presensiGuruApi';
import { presensiSiswaApi } from '../../../services/presensiSiswaApi';
import * as MOCKS from '../../../mocks/todayMock';

// true = kartu Alfa tetap tampil sampai akhir hari
const KEEP_ALFA_UNTIL_END_OF_DAY = true;

const USE_API = PRESENSI_SOURCE !== 'mock';
const POLL_MS = 4000;

// ==========================================
// CSS HALAMAN PRESENSI SISWA
// ==========================================

const css = `
@import url('https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;600;700&display=swap');

.hari-ini {
  --navy: #10058F;
  --dark: #172554;
  --blue: #1E3A8A;
  --light: #EAF1FF;
  --muted: #52627A;
  --border: #DFE5F1;
  --green: #15803D;
  --red: #B42318;
  --yellow: #A16207;

  width: 100%;
  min-width: 0;
  color: var(--dark);
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 18px;
  line-height: 1.5;
}

.hari-ini,
.hari-ini * {
  box-sizing: border-box;
  font-family: 'Roboto', Arial, sans-serif;
}

.hari-ini button,
.hari-ini input,
.hari-ini select,
.hari-ini textarea {
  font-family: inherit;
  font-size: 18px;
}

.hari-ini button {
  cursor: pointer;
}

.hari-ini .title {
  margin: 0 0 7px;
  color: var(--dark);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
}

.hari-ini .subtitle {
  margin: 0 0 22px;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.6;
}

/* TAB PRESENSI */

.hari-ini .presensi-tabs {
  margin-bottom: 23px;
}

.hari-ini .tabs .tab {
  font-size: 18px;
}

/* KARTU UTAMA */

.hari-ini .card {
  width: 100%;
  min-width: 0;
  margin-bottom: 20px;
  padding: 23px;
  border: 1px solid var(--border);
  border-radius: 17px;
  background: #FFFFFF;
  box-shadow: 0 3px 12px rgba(23,37,84,.035);
}

/* HEADER KARTU */

.hari-ini .card-head {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 13px;
  padding-bottom: 19px;
  border-bottom: 1px solid var(--border);
}

.hari-ini .card-head .left {
  flex: 1;
  min-width: 180px;
}

.hari-ini .card-head h2 {
  margin: 0 0 5px;
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
}

.hari-ini .card-head small {
  color: var(--muted);
  font-size: 18px;
}

.hari-ini .remain {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--navy);
  font-size: 18px;
  font-weight: 600;
}

/* BADGE */

.hari-ini .pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content;
  min-height: 36px;
  padding: 6px 13px;
  border-radius: 30px;
  background: var(--light);
  color: var(--navy);
  font-size: 18px;
  font-weight: 600;
  white-space: nowrap;
}

.hari-ini .pill.gray {
  background: #F1F5F9;
  color: #475569;
}

/* PILIHAN PRESENSI */

.hari-ini .opts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
  margin-top: 22px;
}

.hari-ini .opt {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  min-height: 155px;
  padding: 17px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: #FFFFFF;
  transition: border-color .2s, background .2s;
}

.hari-ini .opt:hover {
  border-color: #A5B4FC;
  background: #F8FAFF;
}

.hari-ini .opt.on {
  border: 2px solid var(--navy);
  background: var(--light);
}

.hari-ini .opt .top {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.hari-ini .opt .dot {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 43px;
  height: 43px;
  border-radius: 11px;
  background: var(--light);
  color: var(--navy);
}

.hari-ini .opt .top > div {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.hari-ini .opt b {
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
}

.hari-ini .opt small {
  color: var(--muted);
  font-size: 18px;
  line-height: 1.45;
}

.hari-ini .opt button {
  width: 100%;
  min-height: 44px;
  margin-top: 17px;
  padding: 8px 12px;
  border: 1px solid var(--navy);
  border-radius: 10px;
  background: #FFFFFF;
  color: var(--navy);
  font-weight: 600;
}

.hari-ini .opt button:hover,
.hari-ini .opt.on button {
  background: var(--navy);
  color: #FFFFFF;
}

/* CATATAN */

.hari-ini textarea {
  display: block;
  width: 100%;
  min-height: 100px;
  margin-top: 19px;
  padding: 13px 15px;
  border: 1px solid #CBD5E1;
  border-radius: 12px;
  outline: none;
  resize: vertical;
  background: #FFFFFF;
  color: var(--dark);
  line-height: 1.5;
}

.hari-ini textarea:focus {
  border-color: var(--navy);
  box-shadow: 0 0 0 3px rgba(16,5,143,.08);
}

.hari-ini textarea::placeholder {
  color: #718096;
  opacity: 1;
}

/* FOOTER KARTU */

.hari-ini .foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 15px;
  margin-top: 20px;
}

.hari-ini .hint {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 18px;
}

/* BUTTON */

.hari-ini .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 47px;
  padding: 10px 17px;
  border: 1px solid var(--navy);
  border-radius: 11px;
  background: var(--navy);
  color: #FFFFFF;
  font-size: 18px;
  font-weight: 600;
  text-decoration: none;
  transition: background .2s;
}

.hari-ini .btn:hover {
  background: #08006B;
}

.hari-ini .btn:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.hari-ini .btn.ghost {
  border-color: var(--border);
  background: #FFFFFF;
  color: var(--dark);
}

.hari-ini .btn.ghost:hover {
  background: var(--light);
  color: var(--navy);
}

/* HASIL PRESENSI */

.hari-ini .res {
  display: flex;
  align-items: center;
  gap: 15px;
  flex-wrap: wrap;
  margin-top: 20px;
  padding: 17px;
  border: 1px solid #BBF7D0;
  border-radius: 13px;
  background: #F0FDF4;
}

.hari-ini .res.neutral {
  border-color: #CBD5E1;
  background: #F8FAFC;
}

.hari-ini .res .ic {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 47px;
  height: 47px;
  border-radius: 50%;
  background: #DCFCE7;
  color: var(--green);
}

.hari-ini .res.neutral .ic {
  background: #E2E8F0;
  color: #475569;
}

.hari-ini .res .body {
  flex: 1;
  min-width: 180px;
}

.hari-ini .res .body b {
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
}

.hari-ini .res .body p {
  margin: 5px 0 0;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.5;
}

.hari-ini .res .body .tiny {
  font-size: 18px;
}

.hari-ini .res .acts {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hari-ini .chip {
  display: inline-flex;
  padding: 4px 10px;
  border-radius: 20px;
  background: #E2E8F0;
  color: #334155;
  font-size: 18px;
}

/* STATISTIK KELAS */

.hari-ini .stats-card h3 {
  margin: 0 0 5px;
  color: var(--dark);
  font-size: 18px;
  font-weight: 700;
}

.hari-ini .stats-card .sub {
  margin: 0 0 17px;
  color: var(--muted);
  font-size: 18px;
}

.hari-ini .stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.hari-ini .stat {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 15px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #FFFFFF;
}

.hari-ini .stat small {
  color: var(--muted);
  font-size: 18px;
}

.hari-ini .stat strong {
  color: var(--dark);
  font-size: 24px;
  font-weight: 700;
}

.hari-ini .stat.hadir {
  border-left: 4px solid #16A34A;
}

.hari-ini .stat.izin {
  border-left: 4px solid #D97706;
}

.hari-ini .stat.sakit {
  border-left: 4px solid #2563EB;
}

.hari-ini .stat.dispensasi {
  border-left: 4px solid var(--navy);
}

/* SESI BERIKUTNYA */

.hari-ini .next {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 13px;
  width: 100%;
  max-width: 620px;
  margin: 18px 0;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: #FFFFFF;
}

.hari-ini .next .info {
  flex: 1;
  min-width: 150px;
}

.hari-ini .next .info b {
  color: var(--dark);
  font-size: 18px;
}

.hari-ini .next .info small {
  color: var(--muted);
  font-size: 18px;
}

.hari-ini .next .time {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--navy);
  font-size: 18px;
  font-weight: 600;
}

/* EMPTY STATE */

.hari-ini .empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 340px;
  padding: 35px 22px;
  border: 1px solid var(--border);
  border-radius: 17px;
  background: #FFFFFF;
  text-align: center;
}

.hari-ini .empty .big {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 70px;
  height: 70px;
  margin-bottom: 17px;
  border-radius: 20px;
  background: var(--light);
  color: var(--navy);
}

.hari-ini .empty h2 {
  margin: 0 0 9px;
  color: var(--dark);
  font-size: 20px;
  font-weight: 700;
}

.hari-ini .empty p {
  max-width: 560px;
  margin: 0 0 15px;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.6;
}

/* BANNER PENGUMUMAN */

.hari-ini .banner {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-bottom: 17px;
  padding: 17px;
  border: 1px solid #BFDBFE;
  border-radius: 13px;
  background: #EFF6FF;
}

.hari-ini .banner .ic {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 43px;
  height: 43px;
  border-radius: 11px;
  background: #DBEAFE;
  color: var(--navy);
}

.hari-ini .banner .txt {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.hari-ini .banner .txt b {
  color: var(--dark);
  font-size: 18px;
}

.hari-ini .banner .txt span {
  color: var(--muted);
  font-size: 18px;
}

.hari-ini .banner > button {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--muted);
}

/* DIALOG KONFIRMASI */

.hari-ini .overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15,23,42,.48);
}

.hari-ini .dialog {
  width: 100%;
  max-width: 450px;
  padding: 25px;
  border: 1px solid var(--border);
  border-radius: 17px;
  background: #FFFFFF;
  box-shadow: 0 15px 45px rgba(15,23,42,.15);
}

.hari-ini .dialog h3 {
  margin: 0 0 10px;
  color: var(--dark);
  font-size: 20px;
  font-weight: 700;
}

.hari-ini .dialog p {
  margin: 0;
  color: var(--muted);
  font-size: 18px;
  line-height: 1.6;
}

.hari-ini .dialog .row {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 22px;
}

/* RESPONSIVE TABLET */

@media (max-width: 760px) {
  .hari-ini .card {
    padding: 19px;
  }

  .hari-ini .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hari-ini .card-head {
    flex-direction: column;
  }

  .hari-ini .remain {
    flex-wrap: wrap;
  }
}

/* RESPONSIVE HP */

@media (max-width: 560px) {
  .hari-ini .title {
    font-size: 24px;
  }

  .hari-ini .subtitle {
    margin-bottom: 17px;
  }

  .hari-ini .card {
    padding: 16px;
    border-radius: 14px;
  }

  .hari-ini .card-head h2 {
    font-size: 18px;
  }

  .hari-ini .opts {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .hari-ini .opt {
    min-height: 140px;
  }

  .hari-ini .foot {
    align-items: stretch;
    flex-direction: column;
  }

  .hari-ini .foot .btn {
    width: 100%;
  }

  .hari-ini .hint {
    align-items: flex-start;
  }

  .hari-ini .res {
    align-items: flex-start;
  }

  .hari-ini .res > .btn,
  .hari-ini .res .acts {
    width: 100%;
  }

  .hari-ini .res .acts {
    flex-direction: column;
  }

  .hari-ini .res .acts .btn {
    width: 100%;
  }

  .hari-ini .stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hari-ini .next {
    align-items: flex-start;
    flex-direction: column;
  }

  .hari-ini .empty {
    min-height: 300px;
    padding: 25px 17px;
  }

  .hari-ini .empty h2 {
    font-size: 18px;
  }

  .hari-ini .empty > .btn {
    width: 100%;
  }

  .hari-ini .dialog {
    padding: 20px;
  }

  .hari-ini .dialog .row {
    flex-direction: column-reverse;
  }

  .hari-ini .dialog .row .btn {
    width: 100%;
  }
}

/* REDUCED MOTION */

@media (prefers-reduced-motion: reduce) {
  .hari-ini * {
    transition: none !important;
  }
}
`;

// ==========================================
// KONFIGURASI STATUS
// ==========================================

const OPT = {
  hadir: {
    icon: School,
    desc: 'Saya hadir di sekolah'
  },
  izin: {
    icon: FileText,
    desc: 'Saya izin tidak hadir'
  },
  sakit: {
    icon: Activity,
    desc: 'Saya tidak hadir karena sakit'
  },
  dispensasi: {
    icon: FileCheck,
    desc: 'Saya mendapat dispensasi untuk kegiatan sekolah'
  }
};

const STATE_BADGE = {
  open: 'Sedang Berlangsung',
  submitted: 'Presensi Terkirim',
  ended: 'Sesi Berakhir',
  scheduled: 'Belum Dibuka'
};

const isVisible = (card) =>
  !card.lesson_over ||
  (
    KEEP_ALFA_UNTIL_END_OF_DAY &&
    card.result?.status === 'alpha'
  );

// ==========================================
// HUBUNGI GURU
// ==========================================

function HubungiGuru() {
  return (
    <a
      href="#"
      onClick={(e) => e.preventDefault()}
      style={{
        color: '#10058F',
        fontWeight: 700,
        textDecoration: 'underline'
      }}
    >
      Hubungi guru
    </a>
  );
}

function HubungiGuruBtn() {
  return (
    <button
      type="button"
      className="btn ghost"
      onClick={() => {}}
    >
      <MessageSquare size={19} />
      Hubungi Guru
    </button>
  );
}

// ==========================================
// KARTU SESI PRESENSI
// ==========================================

function SessionCard({ card, onSubmit }) {
  const [choice, setChoice] = useState(null);
  const [notes, setNotes] = useState('');
  const [confirming, setConfirming] = useState(false);

  const needsNotes =
    choice === 'izin' ||
    choice === 'sakit' ||
    choice === 'dispensasi';

  const chosenLabel =
    card.options.find((o) => o.value === choice)?.label;

  const send = () => {
    setConfirming(false);
    onSubmit(card.session_id, choice, notes.trim());
  };

  const isAlpha =
    card.state === 'ended' &&
    card.result?.status === 'alpha';

  const rightText =
    card.state === 'open'
      ? card.remaining_label
      : card.state === 'scheduled'
        ? `Dibuka pukul ${card.time.start}`
        : `Berakhir pukul ${card.time.end}`;

  return (
    <>
      <div className="card">

        <div className="card-head">

          <span className={`pill ${card.state === 'ended' ? 'gray' : ''}`}>
            {STATE_BADGE[card.state]}
          </span>

          <div className="left">

            <h2>
              {card.subject.name} · Sesi {card.session_number}
              {' '}({card.time.start} - {card.time.end})
            </h2>

            <small>{card.teacher.name}</small>

          </div>

          <div className="remain">
            <Clock size={20} />
            {rightText}
          </div>

        </div>

        {/* PILIHAN PRESENSI */}

        {card.state === 'open' && card.can_submit && (
          <>

            <div className="opts">

              {card.options.map((o) => {
                const Icon =
                  choice === o.value
                    ? Check
                    : OPT[o.value]?.icon ?? Check;

                return (
                  <div
                    key={o.value}
                    className={`opt ${o.value} ${choice === o.value ? 'on' : ''}`}
                  >

                    <div className="top">

                      <span className="dot">
                        <Icon size={22} />
                      </span>

                      <div>
                        <b>{o.label}</b>
                        <small>
                          {OPT[o.value]?.desc ?? o.label}
                        </small>
                      </div>

                    </div>

                    <button
                      type="button"
                      onClick={() => setChoice(o.value)}
                    >
                      {choice === o.value
                        ? `${o.label} dipilih`
                        : `Pilih ${o.label}`}
                    </button>

                  </div>
                );
              })}

            </div>

            {needsNotes && (
              <textarea
                rows={3}
                maxLength={500}
                placeholder="Keterangan (opsional). Contoh: demam atau kegiatan keluarga"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            )}

            <div className="foot">

              <div className="hint">
                <Info size={19} />
                Pilihan tidak dapat diubah setelah dikirim.
              </div>

              <button
                type="button"
                className="btn"
                disabled={!choice}
                onClick={() => setConfirming(true)}
              >
                Kirim Presensi
                <ChevronRight size={19} />
              </button>

            </div>

          </>
        )}

        {/* PRESENSI SUDAH TERKIRIM */}

        {card.state === 'submitted' && (
          <div className="res">

            <span className="ic">
              <Check size={26} />
            </span>

            <div className="body">
              <b>{card.result.title}</b>
              <p>
                Dikirim pukul {card.my.time} · Salah mengisi?{' '}
                <HubungiGuru />
              </p>
            </div>

            <Link className="btn" to="/siswa/presensi/riwayat">
              Lihat riwayat
              <ChevronRight size={19} />
            </Link>

          </div>
        )}

        {/* SESI BERAKHIR */}

        {card.state === 'ended' && card.result && (
          isAlpha ? (

            <div className="res neutral">

              <span className="ic">
                <TriangleAlert size={26} />
              </span>

              <div className="body">
                <b>
                  {card.result.title}{' '}
                  <span className="chip">
                    {card.result.badge}
                  </span>
                </b>

                <p>{card.result.message}</p>
                <p className="tiny">{card.result.hint}</p>
              </div>

              <div className="acts">
                <HubungiGuruBtn />

                <Link
                  className="btn ghost"
                  to="/siswa/presensi/riwayat"
                >
                  Lihat riwayat
                </Link>
              </div>

            </div>

          ) : (

            <div className="res">

              <span className="ic">
                <Check size={26} />
              </span>

              <div className="body">
                <b>{card.result.title}</b>
                <p>{card.result.message}</p>
              </div>

              <Link className="btn" to="/siswa/presensi/riwayat">
                Lihat riwayat
                <ChevronRight size={19} />
              </Link>

            </div>

          )
        )}

        {/* KONFIRMASI */}

        {confirming && (
          <div className="overlay">

            <div
              className="dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
            >

              <h3 id="confirm-title">
                Kirim presensi "{chosenLabel}"?
              </h3>

              <p>
                Presensi tidak dapat diubah setelah dikirim.
                Kalau salah mengisi, kamu harus menghubungi guru.
              </p>

              <div className="row">

                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setConfirming(false)}
                >
                  Batal
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={send}
                >
                  Ya, kirim
                </button>

              </div>

            </div>

          </div>
        )}

      </div>

      {/* REKAP KEHADIRAN KELAS */}

      {card.state !== 'open' &&
        card.state !== 'scheduled' &&
        !isAlpha &&
        card.class_summary && (

          <div className="card stats-card">

            <h3>
              Kehadiran Kelas di {card.subject.name} Hari Ini
            </h3>

            <p className="sub">
              Total dari {card.class_summary.total} siswa {card.class_name}.
            </p>

            <div className="stats">

              <div className="stat hadir">
                <small>Hadir</small>
                <strong>{card.class_summary.hadir}</strong>
              </div>

              <div className="stat izin">
                <small>Izin</small>
                <strong>{card.class_summary.izin}</strong>
              </div>

              <div className="stat sakit">
                <small>Sakit</small>
                <strong>{card.class_summary.sakit}</strong>
              </div>

              <div className="stat dispensasi">
                <small>Dispensasi</small>
                <strong>{card.class_summary.dispensasi ?? 0}</strong>
              </div>

            </div>

          </div>
        )}

    </>
  );
}

// ==========================================
// SESI BERIKUTNYA
// ==========================================

function NextCard({ next, full }) {
  return (
    <div
      className="next"
      style={full ? { maxWidth: 'none' } : undefined}
    >

      <span className="pill">
        {next.label ?? 'Berikutnya'}
      </span>

      <div className="info">

        <b>
          {next.subject.name} · Sesi {next.session_number}
        </b>

        <br />

        <small>{next.teacher.name}</small>

      </div>

      <span className="time">
        <Clock size={19} />
        {next.time.start} - {next.time.end}
      </span>

    </div>
  );
}

// ==========================================
// EMPTY STATE
// ==========================================

function EmptyState({ next }) {
  return (
    <div className="empty">

      <div className="big">
        <CalendarDays size={34} />
      </div>

      <h2>
        {next
          ? 'Tidak ada sesi presensi saat ini'
          : 'Tidak ada sesi presensi hari ini'}
      </h2>

      <p>
        {next
          ? 'Formulir presensi akan muncul di sini saat sesi berikutnya dimulai.'
          : 'Tidak ada jadwal pelajaran yang tersisa hari ini, atau hari ini libur. Presensi akan tersedia lagi di hari sekolah berikutnya.'}
      </p>

      {next && <NextCard next={next} />}

      <Link
        className="btn"
        to="/siswa/presensi/riwayat"
      >
        Lihat riwayat presensi
        <ChevronRight size={19} />
      </Link>

    </div>
  );
}

// ==========================================
// HALAMAN UTAMA HARI INI
// ==========================================

export default function HariIni() {
  const [params] = useSearchParams();

  const [data, setData] = useState(
    USE_API
      ? null
      : (MOCKS[params.get('state')] ?? MOCKS.todayOpen)
  );

  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [dismissed, setDismissed] = useState([]);

  // ==========================================
  // LOAD DATA
  // ==========================================

  const load = useCallback(async (silent = false) => {
    try {
      setData(await presensiSiswaApi.getToday());
      setLoadError('');
    } catch (e) {
      if (!silent) {
        setLoadError(e.message);
      }
    }
  }, []);

  // ==========================================
  // AUTO REFRESH
  // ==========================================

  useEffect(() => {
    if (!USE_API) return undefined;

    load();

    const tick = () => {
      if (!document.hidden) {
        load(true);
      }
    };

    const id = setInterval(tick, POLL_MS);

    document.addEventListener('visibilitychange', tick);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [load]);

  // ==========================================
  // SUBMIT PRESENSI
  // ==========================================

  const handleSubmit = async (sessionId, status, notes) => {

    if (USE_API) {
      try {
        setSubmitError('');

        await presensiSiswaApi.checkin(sessionId, {
          status,
          notes
        });

      } catch (e) {
        setSubmitError(e.message);
      }

      await load(true);
      return;
    }

    const time = new Date()
      .toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit'
      })
      .replace('.', ':');

    setData((d) => ({
      ...d,

      sessions: d.sessions.map((s) => {
        if (s.session_id !== sessionId) {
          return s;
        }

        const label = s.options.find(
          (o) => o.value === status
        ).label;

        return {
          ...s,
          state: 'submitted',
          can_submit: false,
          announcement: null,

          my: {
            status,
            label,
            time,
            notes
          },

          result: {
            title: `Presensi terkirim: ${label}`,
            message: `Dikirim pukul ${time}. Salah mengisi? Hubungi guru.`
          }
        };
      })
    }));
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (!data) {
    return (
      <div className="hari-ini">

        <style>{css}</style>

        <h1 className="title">Isi Presensi</h1>

        <p className="subtitle">
          {loadError || 'Memuat sesi presensi...'}
        </p>

      </div>
    );
  }

  // ==========================================
  // DATA TAMPILAN
  // ==========================================

  const visible = data.sessions.filter(isVisible);

  const subtitle =
    visible.length === 0
      ? 'Isi kehadiranmu saat sesi berlangsung.'
      : data.subtitle;

  const banners = visible.filter(
    (s) =>
      s.announcement &&
      !dismissed.includes(s.session_id)
  );

  // ==========================================
  // RENDER
  // ==========================================

  return (
    <div className="hari-ini">

      <style>{css}</style>

      <h1 className="title">
        Isi Presensi
      </h1>

      <p className="subtitle">
        {subtitle}
      </p>

      <PresensiTabs />

      {/* ERROR */}

      {submitError && (
        <div
          className="banner"
          role="alert"
          style={{
            borderColor: '#FECACA',
            background: '#FEF2F2'
          }}
        >
          <span className="ic">
            <TriangleAlert size={22} />
          </span>

          <div className="txt">
            <b>Presensi belum berhasil dikirim</b>
            <span>{submitError}</span>
          </div>
        </div>
      )}

      {/* PENGUMUMAN GURU */}

      {banners.map((s) => (
        <div className="banner" key={s.session_id}>

          <span className="ic">
            <Radio size={23} />
          </span>

          <div className="txt">
            <b>{s.announcement.title}</b>
            <span>{s.announcement.message}</span>
          </div>

          <button
            type="button"
            onClick={() =>
              setDismissed((x) => [...x, s.session_id])
            }
            aria-label="Tutup pengumuman"
          >
            <X size={21} />
          </button>

        </div>
      ))}

      {/* DAFTAR SESI */}

      {visible.length === 0 && (
        <EmptyState next={data.next} />
      )}

      {visible.map((s) => (
        <SessionCard
          key={s.session_id}
          card={s}
          onSubmit={handleSubmit}
        />
      ))}

      {/* SESI SELANJUTNYA */}

      {visible.length > 0 && data.next && (
        <NextCard
          next={data.next}
          full
        />
      )}

    </div>
  );
}
