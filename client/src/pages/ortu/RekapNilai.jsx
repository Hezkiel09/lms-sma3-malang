import { Link } from 'react-router-dom';
import { BookOpen, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { presensiSiswaApi as api } from '../../services/presensiSiswaApi';
import { getChildId } from './PilihAnak';
import { nilaiCss } from './nilaiStyles';
import NilaiStats from './NilaiStats';
import { fmt, deltaText } from './nilaiFormat';

const r1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// Bentuk respons backend -> bentuk yang dipakai tampilan ini.
function toOverview(res) {
  const subjects = res.subjects.map((s) => {
    const sc = s.items.map((i) => i.score); // terbaru dulu
    const kkm = s.kkm ?? res.summary?.kkm ?? 75;
    return {
      subject: { id: s.subject_id, name: s.subject_name },
      teacher: { name: s.teacher_name },
      average: s.average,
      delta: sc.length > 1 ? r1(sc[0] - sc[1]) : null,
      total: s.count,
      latest: sc[0] ?? null,
      kkm,
      above_kkm: s.average >= kkm,
    };
  });
  const all = res.subjects.flatMap((s) => s.items.map((i) => ({ score: i.score, subject: s.subject_name })));
  const top = all.reduce((b, x) => (x.score > b.score ? x : b), { score: 0, subject: '' });
  const deltas = subjects.map((s) => s.delta).filter((d) => d != null);
  return {
    student: res.student,
    subjects,
    summary: {
      average: res.summary.average,
      delta: r1(mean(deltas)),
      highest: top.score || null,
      highest_subject: top.subject,
      total: res.summary.count,
      status_percent: subjects.length ? Math.round((subjects.filter((s) => s.above_kkm).length / subjects.length) * 100) : 0,
      subject_count: subjects.length,
    },
  };
}

export default function RekapNilai() {
    const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const id = getChildId() || (await api.getParentDashboard())?.selected?.id;
        if (!id) throw new Error('Belum ada anak yang terhubung dengan akun ini.');
        const res = await api.getGrades({ studentId: id });
        if (alive) setData(toOverview(res));
      } catch (e) {
        if (alive) setError(e.message);
      }
    })();
    return () => { alive = false; };
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Memuat nilai...</p>;
  const { student, subjects, summary } = data;

  return (
    <div className="nl-page">
      <style>{nilaiCss}</style>
      <h1 className="nl-title">Rekap Nilai</h1>
      <p className="nl-sub">Pantau perkembangan nilai {student.name} di setiap mata pelajaran.</p>

      <NilaiStats s={summary} />

      <section className="nl-panel">
        <h2>Nilai per Mata Pelajaran</h2>
        <p>Pilih mata pelajaran untuk melihat rincian setiap penilaian.</p>

        {subjects.length === 0 ? (
          <p className="nl-empty">Belum ada nilai yang tercatat.</p>
        ) : (
          <div className="nl-tbl-wrap">
            <div className="nl-tbl">
              <div className="nl-tr list nl-th">
                <span>MATA PELAJARAN</span>
                <span>RATA-RATA</span>
                <span>PENILAIAN</span>
                <span>TERAKHIR</span>
                <span>TREN</span>
                <span>STATUS</span>
              </div>
              {subjects.map((s) => (
                <div className="nl-tr list nl-tb" key={s.subject.id}>
                  <div className="nl-subj">
                    <span className="nl-subj-ico"><BookOpen size={20} /></span>
                    <div>
                      <b>{s.subject.name}</b>
                      <small>{s.teacher?.name}</small>
                      <Link to={`/ortu/nilai/${s.subject.id}`}>Lihat detail <ChevronRight size={12} /></Link>
                    </div>
                  </div>
                  <span className={`nl-score ${s.above_kkm ? '' : 'low'}`}>{fmt(s.average)}</span>
                  <span className="nl-muted">{s.total}</span>
                  <span>{fmt(s.latest)}</span>
                  <span className={`nl-delta ${s.delta > 0 ? 'up' : s.delta < 0 ? 'down' : ''}`}>{deltaText(s.delta)}</span>
                  <span>
                    <span className={`nl-status ${s.above_kkm ? 'tuntas' : 'remedial'}`}>
                      {s.above_kkm ? 'Di atas KKM' : 'Di bawah KKM'}
                    </span>
                    <small className="nl-kkm">KKM {fmt(s.kkm)}</small>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}