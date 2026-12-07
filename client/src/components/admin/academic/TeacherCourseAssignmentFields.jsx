import { Plus, Trash2 } from 'lucide-react';

export default function TeacherCourseAssignmentFields({
  assignments = [],
  setAssignments,
  classes = [],
  subjects = [],
  conflicts = [],
  allowMultiple = true,
}) {
  const updateAssignment = (index, key, value) => {
    const next = assignments.map((assignment, rowIndex) => (
      rowIndex === index ? { ...assignment, [key]: value } : assignment
    ));
    const changed = next[index];
    if (changed.class_id && changed.subject_id && next.some((item, rowIndex) => (
      rowIndex !== index && item.class_id === changed.class_id && item.subject_id === changed.subject_id
    ))) {
      window.alert('Kombinasi kelas dan mata pelajaran tersebut sudah ditambahkan.');
      return;
    }
    setAssignments(() => next);
  };

  const addAssignment = () => setAssignments((current) => [...current, { class_id: '', subject_id: '' }]);
  const removeAssignment = (index) => setAssignments((current) => current.filter((_, rowIndex) => rowIndex !== index));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Assignment Mengajar</p>
          <p className="mt-1 text-xs text-slate-400">Setiap baris menyimpan satu pasangan kelas dan mata pelajaran.</p>
        </div>
        {allowMultiple && <button type="button" onClick={addAssignment} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-teal-200 px-3 py-2 text-xs font-semibold text-[#007682] hover:bg-teal-50">
          <Plus className="h-3.5 w-3.5" /> Tambah Assignment
        </button>}
      </div>

      <div className="space-y-2">
        {assignments.map((assignment, index) => (
          <div key={`assignment-${index}`} className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded-xl border border-slate-200 p-2.5">
              <select required aria-label={`Kelas assignment ${index + 1}`} value={assignment.class_id || ''} onChange={(event) => updateAssignment(index, 'class_id', event.target.value)} className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-[#008994] focus:outline-none">
                <option value="">-- Pilih Kelas --</option>
                {classes.map((cls) => <option key={cls.id} value={cls.id}>{cls.name}</option>)}
              </select>
              <select required aria-label={`Mata pelajaran assignment ${index + 1}`} value={assignment.subject_id || ''} onChange={(event) => updateAssignment(index, 'subject_id', event.target.value)} className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-[#008994] focus:outline-none">
                <option value="">-- Pilih Mata Pelajaran --</option>
                {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
              </select>
              {allowMultiple && <button type="button" onClick={() => removeAssignment(index)} aria-label={`Hapus assignment ${index + 1}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>}
            </div>
            {conflicts.filter((conflict) => conflict.classId === assignment.class_id && conflict.subjectId === assignment.subject_id).map((conflict) => (
              <div key={`${conflict.classId}-${conflict.subjectId}`} role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <strong>Assignment sudah digunakan.</strong> {conflict.subjectName} — {conflict.className}, {conflict.academicYear} — {conflict.semester} sudah diampu oleh {conflict.teacherName}{conflict.teacherNip ? ` (NIP ${conflict.teacherNip})` : ''}. Pilih kelas atau mata pelajaran lain.
              </div>
            ))}
          </div>
        ))}
      </div>

      {!assignments.length && <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Tambahkan minimal satu assignment kelas dan mata pelajaran.</p>}
      {!classes.length && <p className="text-xs text-amber-600">Data kelas belum tersedia.</p>}
      {!subjects.length && <p className="text-xs text-amber-600">Data mata pelajaran belum tersedia.</p>}
    </div>
  );
}
