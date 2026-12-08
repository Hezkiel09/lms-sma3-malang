export default function AcademicPeriodFields({
  academicYears = [],
  academicYear,
  semester,
  onAcademicYearChange,
  onSemesterChange,
}) {
  const activeYears = academicYears.filter((year) => year.is_active !== false || year.name === academicYear);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        Tahun Ajaran
        <select required value={academicYear || ''} onChange={(event) => onAcademicYearChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-[#008994] focus:outline-none">
          <option value="">-- Pilih Tahun Ajaran --</option>
          {activeYears.map((year) => <option key={year.id} value={year.name}>{year.name}</option>)}
        </select>
        {!activeYears.length && <span className="mt-1 block text-[11px] font-normal text-amber-700">Belum ada tahun ajaran aktif. Tambahkan atau aktifkan melalui Akademik → Tahun Ajaran.</span>}
      </label>
      <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        Semester
        <select required value={semester || 'Ganjil'} onChange={(event) => onSemesterChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-[#008994] focus:outline-none">
          <option value="Ganjil">Ganjil</option>
          <option value="Genap">Genap</option>
        </select>
      </label>
    </div>
  );
}
