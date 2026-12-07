export default function StudentCourseAssignmentFields({ classId, courses = [], courseIds = [], onChange }) {
  const classCourses = courses.filter((course) => course.class_id === classId);
  const selected = new Set(courseIds);

  return (
    <section className="space-y-2">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Mata Pelajaran Siswa</p>
        <p className="mt-1 text-xs text-slate-400">Pilihan dibatasi pada course yang tersedia untuk kelas siswa, termasuk tahun ajaran dan semester.</p>
      </div>
      {!classId ? <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Pilih kelas terlebih dahulu.</p>
        : !classCourses.length ? <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Belum ada assignment Guru untuk kelas ini.</p>
          : <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {classCourses.map((course) => {
              const subject = course.subject?.name || course.subjects?.name || 'Mata Pelajaran';
              const label = `${subject} — ${course.academic_year || 'Tahun belum ditetapkan'} ${course.semester || 'Ganjil'}${course.teacher?.name || course.teachers?.name ? ` · ${course.teacher?.name || course.teachers?.name}` : ''}`;
              return <label key={course.id} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50">
                <input type="checkbox" checked={selected.has(course.id)} onChange={(event) => {
                  const next = new Set(selected);
                  if (event.target.checked) next.add(course.id);
                  else next.delete(course.id);
                  onChange([...next]);
                }} className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#008994]" />
                <span>{label}</span>
              </label>;
            })}
          </div>}
    </section>
  );
}
