import { ChevronDown } from 'lucide-react';
import UserFormModal from '../users/UserFormModal';
import TeacherCourseAssignmentFields from './TeacherCourseAssignmentFields';
import AcademicPeriodFields from './AcademicPeriodFields';

export default function CourseFormModal({
  isOpen,
  isEdit = false,
  form,
  setForm,
  classes = [],
  subjects = [],
  teachers = [],
  academicYears = [],
  conflicts = [],
  onAcademicYearChange,
  onSemesterChange,
  onClose,
  onSubmit,
  saving = false,
}) {
  return (
    <UserFormModal
      isOpen={isOpen}
      title={isEdit ? 'Edit Assignment Guru' : 'Tambah Assignment Guru'}
      subtitle="Pilih guru, mata pelajaran, dan kelas yang diajar. Setiap pasangan mapel-kelas disimpan sebagai course."
      onClose={onClose}
      onSubmit={onSubmit}
      saving={saving}
      submitLabel={isEdit ? 'Simpan Perubahan' : 'Simpan Assignment'}
    >
      <div>
        <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Guru Pengampu <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <select required value={form.teacher_id} onChange={(event) => setForm((current) => ({ ...current, teacher_id: event.target.value }))} className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-9 text-sm font-medium text-slate-700 focus:border-[#008994] focus:outline-none focus:ring-2 focus:ring-[#008994]/20">
            <option value="">-- Pilih Guru --</option>
            {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.nip ? ` (NIP: ${teacher.nip})` : ''}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>

      <TeacherCourseAssignmentFields
        assignments={form.assignments || []}
        conflicts={conflicts}
        allowMultiple={!isEdit}
        setAssignments={(update) => setForm((current) => ({ ...current, assignments: update(current.assignments || []) }))}
        classes={classes}
        subjects={subjects}
      />

      <AcademicPeriodFields
        academicYears={academicYears}
        academicYear={form.academic_year}
        semester={form.semester}
        onAcademicYearChange={onAcademicYearChange || ((academic_year) => setForm((current) => ({ ...current, academic_year })))}
        onSemesterChange={onSemesterChange || ((semester) => setForm((current) => ({ ...current, semester })))}
      />
    </UserFormModal>
  );
}
