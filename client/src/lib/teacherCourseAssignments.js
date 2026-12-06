import { apiFetch } from './api';

const periodYear = (row) => row.academic_year || '';
const periodSemester = (row) => row.semester || 'Ganjil';
const pairKey = ({ subject_id, class_id }) => `${subject_id}:${class_id}`;

export const collectAssignmentPairs = (assignments = []) => [...new Map(
  assignments.flatMap((assignment) => {
    const rows = assignment.class_id
      ? [{ class_id: assignment.class_id, subject_id: assignment.subject_id }]
      : (assignment.class_ids || []).map((class_id) => ({ class_id, subject_id: assignment.subject_id }));
    return rows.filter((pair) => pair.class_id && pair.subject_id)
      .map((pair) => [pairKey(pair), pair]);
  }),
).values()];

export const groupTeacherAssignments = (courses, teacherId, academicYear, semester) => {
  const uniquePairs = new Map();
  courses.filter((course) => course.teacher_id === teacherId
    && periodYear(course) === academicYear && periodSemester(course) === semester)
    .forEach((course) => {
      const pair = { class_id: course.class_id, subject_id: course.subject_id };
      uniquePairs.set(pairKey(pair), pair);
    });
  return [...uniquePairs.values()];
};

export const findTeacherAssignmentConflicts = ({ courses = [], assignments = [], teacherId, academicYear, semester = 'Ganjil' }) => {
  const pairs = collectAssignmentPairs(assignments);
  return pairs.flatMap((pair) => {
    const course = courses.find((item) => item.class_id === pair.class_id
      && item.subject_id === pair.subject_id
      && periodYear(item) === academicYear
      && periodSemester(item) === semester
      && item.teacher_id !== teacherId);
    if (!course) return [];
    return [{
      teacherId: course.teacher_id,
      teacherName: course.teacher?.name || course.teachers?.name || 'Guru lain',
      teacherNip: course.teacher?.nip || course.teachers?.nip || null,
      classId: pair.class_id,
      subjectId: pair.subject_id,
      className: course.class?.name || course.classes?.name || 'Kelas',
      subjectName: course.subject?.name || course.subjects?.name || 'Mata Pelajaran',
      academicYear,
      semester,
    }];
  });
};

/** Reconciles teacher assignments using the existing master.courses CRUD API. */
export const saveTeacherCourseAssignments = async ({
  courses = [],
  assignments = [],
  teacherId,
  academicYear = '',
  semester = 'Ganjil',
  sourceTeacherId = teacherId,
  sourceAcademicYear = academicYear,
  sourceSemester = semester,
}) => {
  const pairs = collectAssignmentPairs(assignments);
  const sourceRows = sourceTeacherId
    ? courses.filter((course) => course.teacher_id === sourceTeacherId
      && periodYear(course) === sourceAcademicYear && periodSemester(course) === sourceSemester)
    : [];
  const targetRows = courses.filter((course) => course.teacher_id === teacherId
    && periodYear(course) === academicYear && periodSemester(course) === semester);
  const pool = [...new Map([...targetRows, ...sourceRows].map((course) => [course.id, course])).values()];

  const usedIds = new Set();
  const toCreate = [];
  const toUpdate = [];
  pairs.forEach((pair) => {
    const existing = pool.find((course) => !usedIds.has(course.id)
      && course.subject_id === pair.subject_id && course.class_id === pair.class_id
      && periodYear(course) === academicYear && periodSemester(course) === semester);
    if (!existing) {
      toCreate.push(pair);
      return;
    }
    usedIds.add(existing.id);
    if (existing.teacher_id !== teacherId) toUpdate.push({ id: existing.id, pair, previous: existing });
  });

  const toDelete = sourceRows.filter((course) => !usedIds.has(course.id));
  const sectioned = toDelete.find((course) => Number(course.section_count || 0) > 0);
  if (sectioned) {
    throw new Error('Assignment yang akan dihapus masih memiliki section course. Hapus atau pindahkan section tersebut terlebih dahulu.');
  }

  const updated = [];
  const created = [];
  const deleted = [];
  try {
    for (const item of toUpdate) {
      await apiFetch(`/master/courses/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...item.pair, teacher_id: teacherId, academic_year: academicYear, semester }),
      });
      updated.push(item);
    }
    for (const pair of toCreate) {
      const row = await apiFetch('/master/courses', {
        method: 'POST',
        body: JSON.stringify({ ...pair, teacher_id: teacherId, academic_year: academicYear, semester }),
      });
      if (row?.id) created.push(row.id);
    }
    for (const row of toDelete) {
      await apiFetch(`/master/courses/${row.id}`, { method: 'DELETE' });
      deleted.push(row);
    }
  } catch (error) {
    const rollback = [
      ...updated.map(({ id, previous }) => apiFetch(`/master/courses/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          class_id: previous.class_id,
          subject_id: previous.subject_id,
          teacher_id: previous.teacher_id,
          academic_year: periodYear(previous),
          semester: periodSemester(previous),
        }),
      })),
      ...created.map((id) => apiFetch(`/master/courses/${id}`, { method: 'DELETE' })),
      ...deleted.map((row) => apiFetch('/master/courses', {
        method: 'POST',
        body: JSON.stringify({
          class_id: row.class_id,
          subject_id: row.subject_id,
          teacher_id: row.teacher_id,
          academic_year: periodYear(row),
          semester: periodSemester(row),
        }),
      })),
    ];
    const rollbackResults = await Promise.allSettled(rollback);
    const rollbackFailed = rollbackResults.some((result) => result.status === 'rejected');
    if (rollbackFailed) {
      throw new Error(`Assignment tidak tersimpan seluruhnya dan rollback tidak tuntas. Muat ulang data dan periksa assignment guru. Detail: ${error.message}`, { cause: error });
    }
    throw error;
  }

  return pairs.length;
};
