import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { presensiSiswaApi as api } from '../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';
import { nilaiCss } from './nilaiStyles';
import NilaiStats from './NilaiStats';
import { fmt } from './nilaiFormat';
import TrendChart from './TrendChart';

const STATUS_LABEL = { tuntas: 'Tuntas', remedial: 'Remedial' };

function Crumb() {
  return (
    <nav className="nl-crumb" aria-label="Breadcrumb">
      <Link to="/ortu/nilai">Rekap Nilai</Link>
      <ChevronRight size={14} />
      <span>Detail Nilai</span>
    </nav>
  );
}

const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const fmtDate = (d) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

function toDetail(res) {
  const items = res.items; // terbaru dulu
  const sub = res.subjects[0];
  if (!items.length || !sub) return null;
  const kkm = sub.kkm ?? res.summary?.kkm ?? 75;
  const sc = items.map((i) => i.score);
  return {
    student: res.student,
    subject: { id: sub.subject_id, name: sub.subject_name, kkm },
    kkm,
    summary: {
      average: res.summary.average,
      delta: sc.length > 1 ? r1(sc[0] - sc[1]) : null,
      highest: Math.max(...sc),
      highest_subject: sub.subject_name,
      total: sc.length,
      status_percent: Math.round((sc.filter((s) => s >= kkm).length / sc.length) * 100),
      subject_count: 1,
    },
    trend: items.slice(0, 5).reverse().map((it, i) => ({ label: `Nilai ${i + 1}`, value: it.score })),
    above_kkm: sc[0] >= kkm,
    items: items.map((it) => ({
      id: it.id,
      date_label: fmtDate(it.date),
      type: it.type,
      type_label: it.type_label,
      topic: it.type_label,
      score: it.score,
      class_average: it.class_average ?? null,
      status: it.score >= kkm ? 'tuntas' : 'remedial',
    })),
  };
}

export default function DetailNilai() {
   const { subjectId } = useParams();
  const [state, setState] = useState({ loading: true, data: null, error: '' });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const id = getChildId() || (await api.getParentDashboard())?.selected?.id;
        if (!id) throw new Error('Belum ada anak yang terhubung dengan akun ini.');
        const res = await api.getGrades({ studentId: id, subjectId });
        if (alive) setState({ loading: false, data: toDetail(res), error: '' });
      } catch (e) {
        if (alive) setState({ loading: false, data: null, error: e.message });
      }
    })();
    return () => { alive = false; };
  }, [subjectId]);

  if (state.loading) return <p>Memuat nilai...</p>;
  if (state.error) return <p className="error">{state.error}</p>;
  const data = state.data;

  if (!data) {
    return (
      <div className="nl-page">
        <style>{nilaiCss}</style>
        <Crumb />
        <h1 className="nl-title">Mata pelajaran tidak ditemukan</h1>
        <p className="nl-sub">Kembali ke Rekap Nilai untuk memilih mata pelajaran lain.</p>
      </div>
    );
  }

  const { student, subject, summary, trend, items, above_kkm: above } = data;
  const kkm = data.kkm ?? 75;

  return (
    <div className="nl-page">
      <style>{nilaiCss}</style>
      <Crumb />
      <h1 className="nl-title">Detail Nilai {subject.name}</h1>
      <p className="nl-sub">Pantau perkembangan dan hasil setiap penilaian {student.name}.</p>

      <NilaiStats s={summary} />

      <section className="nl-panel">
        <div className="nl-panel-head">
          <div>
            <h2>Perkembangan Nilai</h2>
            <p>Tren lima penilaian terakhir pada mata pelajaran {subject.name}</p>
          </div>
          <span className={`nl-badge ${above ? 'ok' : 'warn'}`}>{above ? 'Di atas KKM' : 'Di bawah KKM'}</span>
        </div>
        <TrendChart points={trend} kkm={kkm} />
        <p className="nl-chart-note">Garis putus-putus menunjukkan KKM {kkm}.</p>
      </section>

      <section className="nl-panel">
        <h2>Riwayat Penilaian</h2>
        <p>Daftar tugas, kuis, dan ulangan yang telah dinilai</p>

        {items.length === 0 ? (
          <p className="nl-empty">Belum ada penilaian untuk mata pelajaran ini.</p>
        ) : (
          <div className="nl-tbl-wrap">
            <div className="nl-tbl">
              <div className="nl-tr detail nl-th">
                <span>TANGGAL</span>
                <span>JENIS</span>
                <span>MATERI</span>
                <span>NILAI</span>
                <span>KKM</span>
                <span>RATA-RATA KELAS</span>
                <span>STATUS</span>
              </div>
              {items.map((it) => (
                <div className="nl-tr detail nl-tb" key={it.id}>
                  <span className="nl-muted">{it.date_label}</span>
                  <span><span className={`nl-type ${it.type}`}>{it.type_label}</span></span>
                  <span className="nl-topic">{it.topic}</span>
                  <span className={`nl-score ${it.score < kkm ? 'low' : ''}`}>{fmt(it.score)}</span>
                  <span className="nl-muted">{fmt(kkm)}</span>
                  <span className="nl-muted">{fmt(it.class_average)}</span>
                  <span><span className={`nl-status ${it.status}`}>{STATUS_LABEL[it.status] ?? it.status}</span></span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}