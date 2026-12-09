import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  ChevronDown,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useFeedback } from '../../components/ui/feedback';
import UserPagination from '../../components/admin/users/UserPagination';
import SubjectCardGrid from '../../components/admin/academic/SubjectCardGrid';
import SubjectFormModal from '../../components/admin/academic/SubjectFormModal';
import ScheduleTable from '../../components/admin/academic/ScheduleTable';
import ScheduleFormModal from '../../components/admin/academic/ScheduleFormModal';
import ClassTable from '../../components/admin/academic/ClassTable';
import ClassFormModal from '../../components/admin/academic/ClassFormModal';
import CourseTable from '../../components/admin/academic/CourseTable';
import CourseFormModal from '../../components/admin/academic/CourseFormModal';
import UserFormModal from '../../components/admin/users/UserFormModal';
import { collectAssignmentPairs, findTeacherAssignmentConflicts, saveTeacherCourseAssignments } from '../../lib/teacherCourseAssignments';

export default function AkademikPage() {
  const showFeedback = useFeedback();
  const [activeTab, setActiveTab] = useState('Mata Pelajaran');
  const tabs = ['Mata Pelajaran', 'Jadwal Pelajaran', 'Kelas', 'Course', 'Tahun Ajaran'];

  // ==========================================
  // SHARED REFERENCE DATA
  // ==========================================
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [loadingAcademicYears, setLoadingAcademicYears] = useState(false);
  const [showAcademicYearModal, setShowAcademicYearModal] = useState(false);
  const [selectedAcademicYear, setSelectedAcademicYear] = useState(null);
  const [academicYearForm, setAcademicYearForm] = useState({ name: '', is_active: false });
  const [savingAcademicYear, setSavingAcademicYear] = useState(false);
  const [deletingAcademicYearId, setDeletingAcademicYearId] = useState(null);
  const [togglingAcademicYearId, setTogglingAcademicYearId] = useState(null);

  const fetchAcademicYears = async () => {
    try {
      setLoadingAcademicYears(true);
      const data = await apiFetch('/master/academic/years');
      const years = Array.isArray(data) ? data : [];
      setAcademicYears(years);
      setSelectedCourseAcademicYearFilter((current) => current === '__active__' && !years.some((year) => year.is_active) ? '__all__' : current);
    } catch (error) {
      console.error('Gagal mengambil data tahun ajaran:', error);
      alert(error.message);
    } finally {
      setLoadingAcademicYears(false);
    }
  };

  const handleOpenAcademicYearAdd = () => {
    setSelectedAcademicYear(null);
    setAcademicYearForm({ name: '', is_active: false });
    setShowAcademicYearModal(true);
  };

  const handleOpenAcademicYearEdit = (year) => {
    setSelectedAcademicYear(year);
    setAcademicYearForm({ name: year.name, is_active: year.is_active !== false });
    setShowAcademicYearModal(true);
  };

  const handleSaveAcademicYear = async (event) => {
    event?.preventDefault();
    const name = academicYearForm.name.trim();
    if (!name) {
      alert('Nama tahun ajaran wajib diisi.');
      return;
    }
    try {
      setSavingAcademicYear(true);
      await apiFetch(selectedAcademicYear
        ? `/master/academic/years/${selectedAcademicYear.id}`
        : '/master/academic/years', {
        method: selectedAcademicYear ? 'PUT' : 'POST',
        body: JSON.stringify({ name, ...(selectedAcademicYear ? { is_active: academicYearForm.is_active } : {}) }),
      });
      setShowAcademicYearModal(false);
      setSelectedAcademicYear(null);
      await fetchAcademicYears();
      await fetchCourses();
      alert(selectedAcademicYear ? 'Tahun ajaran berhasil diperbarui.' : 'Tahun ajaran berhasil ditambahkan.');
    } catch (error) {
      alert(error.message);
    } finally {
      setSavingAcademicYear(false);
    }
  };

  const handleDeleteAcademicYear = async (year) => {
    if (!window.confirm(`Hapus tahun ajaran ${year.name}? Tahun yang sudah dipakai assignment tidak dapat dihapus.`)) return;
    try {
      setDeletingAcademicYearId(year.id);
      await apiFetch(`/master/academic/years/${year.id}`, { method: 'DELETE' });
      await fetchAcademicYears();
      alert('Tahun ajaran berhasil dihapus.');
    } catch (error) {
      alert(error.message);
    } finally {
      setDeletingAcademicYearId(null);
    }
  };

  const handleToggleAcademicYear = async (year) => {
    try {
      setTogglingAcademicYearId(year.id);
      await apiFetch(`/master/academic/years/${year.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: year.name, is_active: !year.is_active }),
      });
      await fetchAcademicYears();
      await fetchCourses();
    } catch (error) {
      alert(error.message);
    } finally {
      setTogglingAcademicYearId(null);
    }
  };

  const fetchClasses = async () => {
    try {
      setLoadingClasses(true);
      const data = await apiFetch('/master/classes');
      setClasses(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data kelas:', error);
    } finally {
      setLoadingClasses(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const data = await apiFetch('/master/users/teachers');
      setTeachers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data guru:', error);
    }
  };

  // ==========================================
  // 1. MATA PELAJARAN (CRUD)
  // ==========================================
  const [subjects, setSubjects] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectCurrentPage, setSubjectCurrentPage] = useState(1);
  const [subjectItemsPerPage, setSubjectItemsPerPage] = useState(9);

  const [selectedSubject, setSelectedSubject] = useState(null);
  const [showSubjectAddModal, setShowSubjectAddModal] = useState(false);
  const [showSubjectEditModal, setShowSubjectEditModal] = useState(false);

  const [subjectForm, setSubjectForm] = useState({
    name: '',
  });
  const [savingSubject, setSavingSubject] = useState(false);
  const [deletingSubjectId, setDeletingSubjectId] = useState(null);

  const fetchSubjects = async () => {
    try {
      setLoadingSubjects(true);
      const data = await apiFetch('/master/academic/subjects');
      setSubjects(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data mata pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setLoadingSubjects(false);
    }
  };

  const handleOpenSubjectAdd = () => {
    setSubjectForm({ name: '' });
    setShowSubjectAddModal(true);
  };

  const handleCloseSubjectAdd = () => {
    setShowSubjectAddModal(false);
    setSubjectForm({ name: '' });
  };

  const handleSaveSubjectAdd = async (e) => {
    if (e) e.preventDefault();
    const cleanName = subjectForm.name.trim();

    if (!cleanName) {
      showFeedback('Nama mata pelajaran wajib diisi!', 'error');
      return;
    }

    try {
      setSavingSubject(true);
      await apiFetch('/master/academic/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
        }),
      });

      showFeedback('Mata pelajaran berhasil ditambahkan!', 'success');
      handleCloseSubjectAdd();
      await fetchSubjects();
    } catch (error) {
      console.error('Gagal menambahkan mata pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingSubject(false);
    }
  };

  const handleOpenSubjectEdit = (mapel) => {
    setSelectedSubject(mapel);
    setSubjectForm({
      name: mapel.name || '',
    });
    setShowSubjectEditModal(true);
  };

  const handleCloseSubjectEdit = () => {
    setShowSubjectEditModal(false);
    setSelectedSubject(null);
  };

  const handleSaveSubjectEdit = async (e) => {
    if (e) e.preventDefault();
    const cleanName = subjectForm.name.trim();

    if (!cleanName) {
      showFeedback('Nama mata pelajaran wajib diisi!', 'error');
      return;
    }

    try {
      setSavingSubject(true);
      await apiFetch(`/master/academic/subjects/${selectedSubject.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: cleanName,
        }),
      });

      showFeedback('Mata pelajaran berhasil diperbarui!', 'success');
      handleCloseSubjectEdit();
      await fetchSubjects();
    } catch (error) {
      console.error('Gagal memperbarui mata pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingSubject(false);
    }
  };

  const handleDeleteSubject = async (mapel) => {
    if (!mapel) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus mata pelajaran "${mapel.name}"?\nMata pelajaran yang masih digunakan oleh jadwal atau course tidak dapat dihapus.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingSubjectId(mapel.id);
      await apiFetch(`/master/academic/subjects/${mapel.id}`, {
        method: 'DELETE',
      });

      showFeedback('Mata pelajaran berhasil dihapus.', 'success');
      await fetchSubjects();
    } catch (error) {
      console.error('Gagal menghapus mata pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingSubjectId(null);
    }
  };

  // Filter & Pagination Mata Pelajaran
  const filteredSubjects = subjects.filter((s) => {
    const keyword = subjectSearch.toLowerCase();
    return (s.name || '').toLowerCase().includes(keyword);
  });

  const subjectTotalPages = Math.ceil(filteredSubjects.length / subjectItemsPerPage);
  const subjectStartIndex = (subjectCurrentPage - 1) * subjectItemsPerPage;
  const subjectEndIndex = subjectStartIndex + subjectItemsPerPage;
  const paginatedSubjects = filteredSubjects.slice(subjectStartIndex, subjectEndIndex);

  // ==========================================
  // 2. JADWAL PELAJARAN (CRUD)
  // ==========================================
  const [schedules, setSchedules] = useState([]);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('Semua Kelas');
  const [selectedDayFilter, setSelectedDayFilter] = useState('Semua Hari');
  const [scheduleCurrentPage, setScheduleCurrentPage] = useState(1);
  const [scheduleItemsPerPage, setScheduleItemsPerPage] = useState(10);

  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [showScheduleAddModal, setShowScheduleAddModal] = useState(false);
  const [showScheduleEditModal, setShowScheduleEditModal] = useState(false);

  const daysList = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const [scheduleForm, setScheduleForm] = useState({
    class_id: '',
    subject_id: '',
    teacher_id: '',
    day: 'Senin',
    start_time: '07:30',
    end_time: '09:00',
  });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = useState(null);

  const fetchSchedules = async () => {
    try {
      setLoadingSchedules(true);
      const data = await apiFetch('/master/academic/schedules');
      setSchedules(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data jadwal pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setLoadingSchedules(false);
    }
  };

  const handleOpenScheduleAdd = () => {
    setScheduleForm({
      class_id: classes[0]?.id || '',
      subject_id: subjects[0]?.id || '',
      teacher_id: teachers[0]?.id || '',
      day: 'Senin',
      start_time: '07:30',
      end_time: '09:00',
    });
    setShowScheduleAddModal(true);
  };

  const handleCloseScheduleAdd = () => {
    setShowScheduleAddModal(false);
  };

  const handleSaveScheduleAdd = async (e) => {
    if (e) e.preventDefault();
    const { class_id, subject_id, teacher_id, day, start_time, end_time } = scheduleForm;

    if (!class_id || !subject_id || !teacher_id || !day || !start_time || !end_time) {
      showFeedback('Kelas, Mata Pelajaran, Guru Pengajar, Hari, Waktu Mulai, dan Waktu Selesai wajib diisi!', 'error');
      return;
    }

    if (start_time >= end_time) {
      showFeedback('Waktu selesai harus lebih besar dari waktu mulai!', 'error');
      return;
    }

    try {
      setSavingSchedule(true);
      await apiFetch('/master/academic/schedules', {
        method: 'POST',
        body: JSON.stringify({
          class_id,
          subject_id,
          teacher_id,
          day,
          start_time,
          end_time,
        }),
      });

      showFeedback('Jadwal pelajaran berhasil ditambahkan!', 'success');
      handleCloseScheduleAdd();
      await fetchSchedules();
    } catch (error) {
      console.error('Gagal menambahkan jadwal pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleOpenScheduleEdit = (jadwal) => {
    setSelectedSchedule(jadwal);
    setScheduleForm({
      class_id: jadwal.class_id || jadwal.classes?.id || '',
      subject_id: jadwal.subject_id || jadwal.subjects?.id || '',
      teacher_id: jadwal.teacher_id || jadwal.teachers?.id || '',
      day: jadwal.day || 'Senin',
      start_time: jadwal.start_time?.slice(0, 5) || '07:30',
      end_time: jadwal.end_time?.slice(0, 5) || '09:00',
    });
    setShowScheduleEditModal(true);
  };

  const handleCloseScheduleEdit = () => {
    setShowScheduleEditModal(false);
    setSelectedSchedule(null);
  };

  const handleSaveScheduleEdit = async (e) => {
    if (e) e.preventDefault();
    const { class_id, subject_id, teacher_id, day, start_time, end_time } = scheduleForm;

    if (!class_id || !subject_id || !teacher_id || !day || !start_time || !end_time) {
      showFeedback('Kelas, Mata Pelajaran, Guru Pengajar, Hari, Waktu Mulai, dan Waktu Selesai wajib diisi!', 'error');
      return;
    }

    if (start_time >= end_time) {
      showFeedback('Waktu selesai harus lebih besar dari waktu mulai!', 'error');
      return;
    }

    try {
      setSavingSchedule(true);
      await apiFetch(`/master/academic/schedules/${selectedSchedule.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          class_id,
          subject_id,
          teacher_id,
          day,
          start_time,
          end_time,
        }),
      });

      showFeedback('Jadwal pelajaran berhasil diperbarui!', 'success');
      handleCloseScheduleEdit();
      await fetchSchedules();
    } catch (error) {
      console.error('Gagal memperbarui jadwal pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleDeleteSchedule = async (jadwal) => {
    if (!jadwal) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus jadwal "${jadwal.subjects?.name || 'Mata Pelajaran'}" untuk ${jadwal.classes?.name || 'Kelas'} pada hari ${jadwal.day}?`
    );
    if (!confirmDelete) return;

    try {
      setDeletingScheduleId(jadwal.id);
      await apiFetch(`/master/academic/schedules/${jadwal.id}`, {
        method: 'DELETE',
      });

      showFeedback('Jadwal pelajaran berhasil dihapus.', 'success');
      await fetchSchedules();
    } catch (error) {
      console.error('Gagal menghapus jadwal pelajaran:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingScheduleId(null);
    }
  };

  // Filter & Pagination Jadwal
  const filteredSchedules = schedules.filter((s) => {
    const matchClass = selectedClassFilter === 'Semua Kelas' || s.class_id === selectedClassFilter;
    const matchDay = selectedDayFilter === 'Semua Hari' || s.day === selectedDayFilter;
    const search = scheduleSearch.toLowerCase();
    const matchSearch =
      (s.subjects?.name || '').toLowerCase().includes(search) ||
      (s.teachers?.name || '').toLowerCase().includes(search) ||
      (s.classes?.name || '').toLowerCase().includes(search);

    return matchClass && matchDay && matchSearch;
  });

  const scheduleTotalPages = Math.ceil(filteredSchedules.length / scheduleItemsPerPage);
  const scheduleStartIndex = (scheduleCurrentPage - 1) * scheduleItemsPerPage;
  const scheduleEndIndex = scheduleStartIndex + scheduleItemsPerPage;
  const paginatedSchedules = filteredSchedules.slice(scheduleStartIndex, scheduleEndIndex);

  // ==========================================
  // 3. KELAS (CRUD)
  // ==========================================
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [showClassAddModal, setShowClassAddModal] = useState(false);
  const [showClassEditModal, setShowClassEditModal] = useState(false);
  const [selectedClass, setSelectedClass] = useState(null);
  const [classForm, setClassForm] = useState({
    name: '',
    level: 'X',
    major: 'MIPA',
    homeroom_teacher_id: '',
  });
  const [savingClass, setSavingClass] = useState(false);
  const [deletingClassId, setDeletingClassId] = useState(null);

  const handleOpenClassAdd = () => {
    setClassForm({
      name: '',
      level: 'X',
      major: 'MIPA',
      homeroom_teacher_id: '',
    });
    setShowClassAddModal(true);
  };

  const handleCloseClassAdd = () => {
    setShowClassAddModal(false);
  };

  const handleSaveClassAdd = async (e) => {
    if (e) e.preventDefault();
    const cleanName = classForm.name.trim();
    if (!cleanName) {
      showFeedback('Nama kelas wajib diisi!', 'error');
      return;
    }

    try {
      setSavingClass(true);
      await apiFetch('/master/classes', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          level: classForm.level || null,
          major: classForm.major || null,
          homeroom_teacher_id: classForm.homeroom_teacher_id || null,
        }),
      });

      showFeedback('Kelas berhasil ditambahkan!', 'success');
      handleCloseClassAdd();
      await fetchClasses();
    } catch (error) {
      console.error('Gagal menambahkan kelas:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingClass(false);
    }
  };

  const handleOpenClassEdit = (cls) => {
    setSelectedClass(cls);
    setClassForm({
      name: cls.name || '',
      level: cls.level || 'X',
      major: cls.major || 'MIPA',
      homeroom_teacher_id: cls.homeroom_teacher_id || cls.teachers?.id || '',
    });
    setShowClassEditModal(true);
  };

  const handleCloseClassEdit = () => {
    setShowClassEditModal(false);
    setSelectedClass(null);
  };

  const handleSaveClassEdit = async (e) => {
    if (e) e.preventDefault();
    const cleanName = classForm.name.trim();
    if (!cleanName) {
      showFeedback('Nama kelas wajib diisi!', 'error');
      return;
    }

    try {
      setSavingClass(true);
      await apiFetch(`/master/classes/${selectedClass.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: cleanName,
          level: classForm.level || null,
          major: classForm.major || null,
          homeroom_teacher_id: classForm.homeroom_teacher_id || null,
        }),
      });

      showFeedback('Data kelas berhasil diperbarui!', 'success');
      handleCloseClassEdit();
      await fetchClasses();
    } catch (error) {
      console.error('Gagal memperbarui kelas:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingClass(false);
    }
  };

  const handleDeleteClass = async (cls) => {
    if (!cls) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus kelas "${cls.name}"?\nSiswa dan jadwal yang terhubung ke kelas ini mungkin terdampak.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingClassId(cls.id);
      await apiFetch(`/master/classes/${cls.id}`, {
        method: 'DELETE',
      });

      showFeedback('Kelas berhasil dihapus.', 'success');
      await fetchClasses();
    } catch (error) {
      console.error('Gagal menghapus kelas:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingClassId(null);
    }
  };

  // ==========================================
  // 4. COURSE (CRUD)
  // ==========================================
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courseLoadError, setCourseLoadError] = useState('');
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [courseSearch, setCourseSearch] = useState('');
  const [selectedCourseClassFilter, setSelectedCourseClassFilter] = useState('Semua Kelas');
  const [selectedCourseSemesterFilter, setSelectedCourseSemesterFilter] = useState('Semua Semester');
  const [selectedCourseAcademicYearFilter, setSelectedCourseAcademicYearFilter] = useState('__active__');
  const [courseCurrentPage, setCourseCurrentPage] = useState(1);
  const [courseItemsPerPage, setCourseItemsPerPage] = useState(10);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [showCourseAddModal, setShowCourseAddModal] = useState(false);
  const [showCourseEditModal, setShowCourseEditModal] = useState(false);

  const [courseForm, setCourseForm] = useState({
    assignments: [{ class_id: '', subject_id: '' }],
    teacher_id: '',
    academic_year: '',
    semester: 'Ganjil',
  });
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseAssignmentConflicts, setCourseAssignmentConflicts] = useState([]);
  const [deletingCourseId, setDeletingCourseId] = useState(null);

  const fetchCourses = async () => {
    try {
      setLoadingCourses(true);
      const data = await apiFetch('/master/courses');
      setCourses(Array.isArray(data) ? data : []);
      setCourseLoadError('');
      setCoursesLoaded(true);
      return true;
    } catch (error) {
      console.error('Gagal mengambil data course:', error);
      setCourseLoadError(error.message || 'Gagal mengambil daftar course.');
      setCoursesLoaded(false);
      return false;
    } finally {
      setLoadingCourses(false);
    }
  };

  const handleOpenCourseAdd = async () => {
    if (!coursesLoaded && !(await fetchCourses())) return;
    setCourseAssignmentConflicts([]);
    setCourseForm({
      assignments: [{ class_id: '', subject_id: '' }],
      teacher_id: teachers[0]?.id || '',
      academic_year: academicYears.find((year) => year.is_active)?.name || '',
      semester: 'Ganjil',
    });
    setShowCourseAddModal(true);
  };

  const handleCloseCourseAdd = () => {
    setShowCourseAddModal(false);
  };

  const handleSaveCourseAdd = async (e) => {
    if (e) e.preventDefault();
    const pairs = collectAssignmentPairs(courseForm.assignments || []);
    if (!pairs.length || !courseForm.teacher_id) {
      alert('Pilih guru, minimal satu mata pelajaran, dan minimal satu kelas.');
      return;
    }
    if (!academicYears.some((year) => year.name === courseForm.academic_year)) {
      alert('Pilih tahun ajaran yang terdaftar di Master Tahun Ajaran.');
      return;
    }
    const conflicts = findTeacherAssignmentConflicts({ courses, assignments: courseForm.assignments, teacherId: courseForm.teacher_id, academicYear: courseForm.academic_year, semester: courseForm.semester });
    setCourseAssignmentConflicts(conflicts);
    if (conflicts.length) return;

    try {
      setSavingCourse(true);
      await saveTeacherCourseAssignments({
        courses,
        assignments: courseForm.assignments,
        teacherId: courseForm.teacher_id,
        academicYear: courseForm.academic_year?.trim(),
        semester: courseForm.semester || 'Ganjil',
        sourceTeacherId: null,
      });
      await fetchCourses();
      alert(`Assignment berhasil dibuat: ${pairs.length} pasangan mata pelajaran dan kelas.`);
      handleCloseCourseAdd();
    } catch (error) {
      console.error('Gagal menambahkan course:', error);
      if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT' && error.conflict) setCourseAssignmentConflicts([error.conflict]);
      else alert(error.message);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleOpenCourseEdit = (course) => {
    setCourseAssignmentConflicts([]);
    setSelectedCourse(course);
    const academicYear = academicYears.find((year) => year.id === course.academic_year_id)?.name
      || course.academic_year
      || '';
    const semester = course.semester || 'Ganjil';
    const teacherId = course.teacher_id || course.teacher?.id || '';
    setCourseForm({
      assignments: [{ class_id: course.class_id, subject_id: course.subject_id }],
      teacher_id: teacherId,
      academic_year: academicYear,
      semester,
    });
    setShowCourseEditModal(true);
  };

  const handleCloseCourseEdit = () => {
    setShowCourseEditModal(false);
    setSelectedCourse(null);
  };

  const handleSaveCourseEdit = async (e) => {
    if (e) e.preventDefault();
    const pairs = collectAssignmentPairs(courseForm.assignments || []);
    if (!pairs.length || !courseForm.teacher_id) {
      alert('Pilih guru, minimal satu mata pelajaran, dan minimal satu kelas.');
      return;
    }
    if (!academicYears.some((year) => year.name === courseForm.academic_year)) {
      alert('Pilih tahun ajaran yang terdaftar di Master Tahun Ajaran.');
      return;
    }
    const conflicts = findTeacherAssignmentConflicts({ courses, assignments: courseForm.assignments, teacherId: courseForm.teacher_id, academicYear: courseForm.academic_year, semester: courseForm.semester });
    setCourseAssignmentConflicts(conflicts);
    if (conflicts.length) return;

    try {
      setSavingCourse(true);
      await apiFetch(`/master/courses/${selectedCourse.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...pairs[0],
          teacher_id: courseForm.teacher_id,
          academic_year: courseForm.academic_year.trim(),
          semester: courseForm.semester || 'Ganjil',
        }),
      });

      const refreshed = await fetchCourses();
      handleCloseCourseEdit();
      alert(refreshed
        ? 'Assignment berhasil diperbarui. Assignment lain tetap tidak berubah.'
        : 'Assignment berhasil disimpan, tetapi daftar course belum berhasil dimuat ulang.');
    } catch (error) {
      console.error('Gagal memperbarui course:', error);
      if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT' && error.conflict) setCourseAssignmentConflicts([error.conflict]);
      else alert(error.message);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (course) => {
    if (!course) return;
    const subjectName = course.subject?.name || course.subjects?.name || 'Mata Pelajaran';
    const className = course.class?.name || course.classes?.name || 'Kelas';
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus course "${subjectName} — ${className}"?\nSeluruh keterkaitan course ini akan dihapus.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingCourseId(course.id);
      await apiFetch(`/master/courses/${course.id}`, {
        method: 'DELETE',
      });

      showFeedback('Course berhasil dihapus.', 'success');
      await fetchCourses();
    } catch (error) {
      console.error('Gagal menghapus course:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingCourseId(null);
    }
  };

  // Filter & Pagination Course
  const filteredCourses = courses.filter((c) => {
    const keyword = courseSearch.toLowerCase();
    const subjectName = (c.subject?.name || c.subjects?.name || '').toLowerCase();
    const className = (c.class?.name || c.classes?.name || '').toLowerCase();
    const teacherName = (c.teacher?.name || c.teachers?.name || '').toLowerCase();
    const courseTitle = `${subjectName} — ${className}`;

    const matchSearch =
      courseTitle.includes(keyword) ||
      subjectName.includes(keyword) ||
      className.includes(keyword) ||
      teacherName.includes(keyword);

    const matchClass =
      selectedCourseClassFilter === 'Semua Kelas' ||
      c.class_id === selectedCourseClassFilter ||
      c.class?.id === selectedCourseClassFilter;

    const selectedYear = academicYears.find((year) => year.id === selectedCourseAcademicYearFilter);
    const effectiveYear = selectedCourseAcademicYearFilter === '__active__'
      ? academicYears.find((year) => year.is_active)
      : selectedYear;
    const matchYear = selectedCourseAcademicYearFilter === '__all__'
      || (effectiveYear && c.academic_year_id === effectiveYear.id);

    const matchSemester =
      selectedCourseSemesterFilter === 'Semua Semester' ||
      c.semester === selectedCourseSemesterFilter;

    return matchSearch && matchClass && matchSemester && matchYear;
  });

  const courseTotalPages = Math.ceil(filteredCourses.length / courseItemsPerPage) || 1;
  const courseStartIndex = (courseCurrentPage - 1) * courseItemsPerPage;
  const courseEndIndex = courseStartIndex + courseItemsPerPage;
  const paginatedCourses = filteredCourses.slice(courseStartIndex, courseEndIndex);

  // ==========================================
  // INITIAL FETCH
  // ==========================================
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      fetchSubjects();
      fetchAcademicYears();
      fetchSchedules();
      fetchClasses();
      fetchTeachers();
      fetchCourses();
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Header & Dynamic Action Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            Akademik
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Kelola kurikulum mata pelajaran, kelas rombongan belajar, jadwal pelajaran, dan course sekolah.
          </p>
        </div>

        <div>
          {activeTab === 'Mata Pelajaran' && (
            <button
              onClick={handleOpenSubjectAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Mata Pelajaran</span>
            </button>
          )}

          {activeTab === 'Jadwal Pelajaran' && (
            <button
              onClick={handleOpenScheduleAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Jadwal</span>
            </button>
          )}

          {activeTab === 'Kelas' && (
            <button
              onClick={handleOpenClassAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Kelas</span>
            </button>
          )}

          {activeTab === 'Course' && (
            <button
              onClick={handleOpenCourseAdd}
              disabled={loadingCourses}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors disabled:opacity-50"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Course</span>
            </button>
          )}

          {activeTab === 'Tahun Ajaran' && (
            <button
              onClick={handleOpenAcademicYearAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Tahun Ajaran</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Navigation Tab Pills */}
      <div className="flex overflow-x-auto rounded-2xl border border-slate-100 bg-white p-1.5 shadow-xs">
        <div className="flex gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap rounded-xl px-5 py-2 text-xs sm:text-sm font-semibold transition-all ${
                activeTab === tab
                  ? 'bg-b8-navy text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================================
          TAB 1: MATA PELAJARAN (CRUD)
         ========================================================================= */}
      {activeTab === 'Mata Pelajaran' && (
        <div className="space-y-6">
          {/* KPI Cards Mata Pelajaran */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Total Mata Pelajaran</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {subjects.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Status Kurikulum</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-600">
                Aktif
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Total Kelas Terdaftar</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {classes.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Jadwal Terdaftar</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-b8-navy">
                {schedules.length}
              </div>
            </div>
          </div>

          {/* Search Bar Mapel */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-100 bg-white p-4 shadow-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={subjectSearch}
                onChange={(e) => {
                  setSubjectSearch(e.target.value);
                  setSubjectCurrentPage(1);
                }}
                placeholder="Cari nama mata pelajaran..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
              />
            </div>
            <span className="text-xs text-slate-400">
              Menampilkan {paginatedSubjects.length} dari {filteredSubjects.length} mata pelajaran
            </span>
          </div>

          {/* Reusable SubjectCardGrid */}
          <SubjectCardGrid
            subjects={paginatedSubjects}
            loading={loadingSubjects}
            onEdit={handleOpenSubjectEdit}
            onDelete={handleDeleteSubject}
            deletingId={deletingSubjectId}
          />

          {/* Reusable UserPagination */}
          <UserPagination
            currentPage={subjectCurrentPage}
            totalPages={subjectTotalPages}
            totalItems={filteredSubjects.length}
            startIndex={subjectStartIndex}
            endIndex={subjectEndIndex}
            itemsPerPage={subjectItemsPerPage}
            onPageChange={(page) => setSubjectCurrentPage(page)}
            onItemsPerPageChange={(limit) => {
              setSubjectItemsPerPage(limit);
              setSubjectCurrentPage(1);
            }}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 2: JADWAL PELAJARAN (CRUD)
         ========================================================================= */}
      {activeTab === 'Jadwal Pelajaran' && (
        <div className="space-y-6">
          {/* Controls: Search, Filter Kelas, Filter Hari */}
          <div className="rounded-2xl border border-slate-100 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={scheduleSearch}
                  onChange={(e) => {
                    setScheduleSearch(e.target.value);
                    setScheduleCurrentPage(1);
                  }}
                  placeholder="Cari mata pelajaran, guru pengajar, atau kelas..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                />
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Filter Kelas */}
                <div className="relative">
                  <select
                    value={selectedClassFilter}
                    onChange={(e) => {
                      setSelectedClassFilter(e.target.value);
                      setScheduleCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                  >
                    <option value="Semua Kelas">Semua Kelas</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                </div>

                {/* Filter Hari */}
                <div className="relative">
                  <select
                    value={selectedDayFilter}
                    onChange={(e) => {
                      setSelectedDayFilter(e.target.value);
                      setScheduleCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                  >
                    <option value="Semua Hari">Semua Hari</option>
                    {daysList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Reusable ScheduleTable */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <ScheduleTable
              schedules={paginatedSchedules}
              loading={loadingSchedules}
              onEdit={handleOpenScheduleEdit}
              onDelete={handleDeleteSchedule}
              deletingId={deletingScheduleId}
            />

            {/* Pagination Jadwal */}
            <UserPagination
              currentPage={scheduleCurrentPage}
              totalPages={scheduleTotalPages}
              totalItems={filteredSchedules.length}
              startIndex={scheduleStartIndex}
              endIndex={scheduleEndIndex}
              itemsPerPage={scheduleItemsPerPage}
              onPageChange={(page) => setScheduleCurrentPage(page)}
              onItemsPerPageChange={(limit) => {
                setScheduleItemsPerPage(limit);
                setScheduleCurrentPage(1);
              }}
            />
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: KELAS (CRUD KELAS)
         ========================================================================= */}
      {activeTab === 'Kelas' && (
        <div className="space-y-6">
          <ClassTable
            classes={classes}
            loading={loadingClasses}
            onEdit={handleOpenClassEdit}
            onDelete={handleDeleteClass}
            deletingId={deletingClassId}
          />
        </div>
      )}

      {/* =========================================================================
          TAB 4: COURSE (CRUD COURSE)
         ========================================================================= */}
      {activeTab === 'Course' && (
        <div className="space-y-6">
          {/* Controls: Search, Filter Kelas, Filter Semester */}
          <div className="rounded-2xl border border-slate-100 bg-white p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {/* Search */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={courseSearch}
                  onChange={(e) => {
                    setCourseSearch(e.target.value);
                    setCourseCurrentPage(1);
                  }}
                  placeholder="Cari nama course, mata pelajaran, guru, atau kelas..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                />
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <select
                    value={selectedCourseAcademicYearFilter}
                    onChange={(event) => {
                      setSelectedCourseAcademicYearFilter(event.target.value);
                      setCourseCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                  >
                    {academicYears.some((year) => year.is_active) && <option value="__active__">Tahun Ajaran Aktif</option>}
                    <option value="__all__">Semua Tahun Ajaran</option>
                    {academicYears.map((year) => <option key={year.id} value={year.id}>{year.name}{year.is_active ? ' · Aktif' : ''}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                </div>
                {/* Filter Kelas */}
                <div className="relative">
                  <select
                    value={selectedCourseClassFilter}
                    onChange={(e) => {
                      setSelectedCourseClassFilter(e.target.value);
                      setCourseCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                  >
                    <option value="Semua Kelas">Semua Kelas</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                </div>

                {/* Filter Semester */}
                <div className="relative">
                  <select
                    value={selectedCourseSemesterFilter}
                    onChange={(e) => {
                      setSelectedCourseSemesterFilter(e.target.value);
                      setCourseCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-8 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                  >
                    <option value="Semua Semester">Semua Semester</option>
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Reusable CourseTable */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            {courseLoadError && (
              <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
                <p>{courseLoadError}</p>
                <button type="button" onClick={fetchCourses} className="shrink-0 font-semibold underline">Coba muat ulang</button>
              </div>
            )}
            {!academicYears.some((year) => year.is_active) && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                Belum ada tahun ajaran aktif. Daftar di bawah menampilkan semua periode; aktifkan tahun ajaran dari tab Tahun Ajaran untuk membuat assignment baru.
              </p>
            )}
            <CourseTable
              courses={paginatedCourses}
              academicYears={academicYears}
              loading={loadingCourses}
              onEdit={handleOpenCourseEdit}
              onDelete={handleDeleteCourse}
              deletingId={deletingCourseId}
            />

            {/* Pagination Course */}
            <UserPagination
              currentPage={courseCurrentPage}
              totalPages={courseTotalPages}
              totalItems={filteredCourses.length}
              startIndex={courseStartIndex}
              endIndex={courseEndIndex}
              itemsPerPage={courseItemsPerPage}
              onPageChange={(page) => setCourseCurrentPage(page)}
              onItemsPerPageChange={(limit) => {
                setCourseItemsPerPage(limit);
                setCourseCurrentPage(1);
              }}
            />
          </div>
        </div>
      )}

      {activeTab === 'Tahun Ajaran' && (
        <section className="space-y-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-slate-800">Master Tahun Ajaran</h2>
            <p className="mt-1 text-xs text-slate-400">Periode yang tersimpan di sini tersedia pada dropdown assignment Guru.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr><th className="px-3 py-3">Tahun Ajaran</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Ditambahkan</th><th className="px-3 py-3 text-right">Aksi</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingAcademicYears ? <tr><td colSpan="4" className="px-3 py-8 text-center text-slate-400">Memuat tahun ajaran...</td></tr>
                  : academicYears.length === 0 ? <tr><td colSpan="4" className="px-3 py-8 text-center text-slate-400">Belum ada tahun ajaran. Tambahkan untuk mulai membuat assignment.</td></tr>
                    : academicYears.map((year) => <tr key={year.id}>
                      <td className="px-3 py-4 font-semibold text-slate-800">{year.name}</td>
                      <td className="px-3 py-4">
                        <button type="button" disabled={togglingAcademicYearId === year.id} onClick={() => handleToggleAcademicYear(year)} className={`rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50 ${year.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {togglingAcademicYearId === year.id ? 'Menyimpan…' : year.is_active ? 'Aktif · klik nonaktifkan' : 'Nonaktif · klik aktifkan'}
                        </button>
                      </td>
                      <td className="px-3 py-4">{year.created_at ? new Date(year.created_at).toLocaleDateString('id-ID') : '—'}</td>
                      <td className="px-3 py-4 text-right whitespace-nowrap">
                        <button type="button" onClick={() => handleOpenAcademicYearEdit(year)} className="mr-3 font-semibold text-b8-blue hover:underline">Edit</button>
                        <button type="button" disabled={deletingAcademicYearId === year.id || year.is_active} onClick={() => handleDeleteAcademicYear(year)} className="font-semibold text-rose-600 hover:underline disabled:opacity-50" title={year.is_active ? 'Nonaktifkan atau aktifkan tahun pengganti terlebih dahulu' : undefined}>{deletingAcademicYearId === year.id ? 'Menghapus…' : 'Hapus'}</button>
                      </td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =========================================================================
          MODALS — REUSABLE SubjectFormModal, ScheduleFormModal, & ClassFormModal
         ========================================================================= */}
      {/* Tambah Mata Pelajaran */}
      <SubjectFormModal
        isOpen={showSubjectAddModal}
        isEdit={false}
        form={subjectForm}
        setForm={setSubjectForm}
        onClose={handleCloseSubjectAdd}
        onSubmit={handleSaveSubjectAdd}
        saving={savingSubject}
      />

      {/* Edit Mata Pelajaran */}
      <SubjectFormModal
        isOpen={showSubjectEditModal}
        isEdit={true}
        form={subjectForm}
        setForm={setSubjectForm}
        onClose={handleCloseSubjectEdit}
        onSubmit={handleSaveSubjectEdit}
        saving={savingSubject}
      />

      {/* Tambah Jadwal Pelajaran */}
      <ScheduleFormModal
        isOpen={showScheduleAddModal}
        isEdit={false}
        form={scheduleForm}
        setForm={setScheduleForm}
        classes={classes}
        subjects={subjects}
        teachers={teachers}
        daysList={daysList}
        onClose={handleCloseScheduleAdd}
        onSubmit={handleSaveScheduleAdd}
        saving={savingSchedule}
      />

      {/* Edit Jadwal Pelajaran */}
      <ScheduleFormModal
        isOpen={showScheduleEditModal}
        isEdit={true}
        form={scheduleForm}
        setForm={setScheduleForm}
        classes={classes}
        subjects={subjects}
        teachers={teachers}
        daysList={daysList}
        onClose={handleCloseScheduleEdit}
        onSubmit={handleSaveScheduleEdit}
        saving={savingSchedule}
      />

      {/* Tambah Kelas */}
      <ClassFormModal
        isOpen={showClassAddModal}
        isEdit={false}
        form={classForm}
        setForm={setClassForm}
        teachers={teachers}
        onClose={handleCloseClassAdd}
        onSubmit={handleSaveClassAdd}
        saving={savingClass}
      />

      {/* Edit Kelas */}
      <ClassFormModal
        isOpen={showClassEditModal}
        isEdit={true}
        form={classForm}
        setForm={setClassForm}
        teachers={teachers}
        onClose={handleCloseClassEdit}
        onSubmit={handleSaveClassEdit}
        saving={savingClass}
      />

      {/* Tambah Course */}
      <CourseFormModal
        isOpen={showCourseAddModal}
        isEdit={false}
        form={courseForm}
        setForm={setCourseForm}
        classes={classes}
        subjects={subjects}
        teachers={teachers}
        academicYears={academicYears}
        conflicts={courseAssignmentConflicts}
        onAcademicYearChange={(academic_year) => { setCourseAssignmentConflicts([]); setCourseForm((current) => ({ ...current, academic_year })); }}
        onSemesterChange={(semester) => { setCourseAssignmentConflicts([]); setCourseForm((current) => ({ ...current, semester })); }}
        onClose={handleCloseCourseAdd}
        onSubmit={handleSaveCourseAdd}
        saving={savingCourse}
      />

      {/* Edit Course */}
      <CourseFormModal
        isOpen={showCourseEditModal}
        isEdit={true}
        form={courseForm}
        setForm={setCourseForm}
        classes={classes}
        subjects={subjects}
        teachers={teachers}
        academicYears={academicYears}
        conflicts={courseAssignmentConflicts}
        onAcademicYearChange={(academic_year) => { setCourseAssignmentConflicts([]); setCourseForm((current) => ({ ...current, academic_year })); }}
        onSemesterChange={(semester) => { setCourseAssignmentConflicts([]); setCourseForm((current) => ({ ...current, semester })); }}
        onClose={handleCloseCourseEdit}
        onSubmit={handleSaveCourseEdit}
        saving={savingCourse}
      />

      <UserFormModal
        isOpen={showAcademicYearModal}
        title={selectedAcademicYear ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}
        subtitle="Tahun ajaran disimpan sebagai data Master dan digunakan oleh assignment Guru."
        onClose={() => setShowAcademicYearModal(false)}
        onSubmit={handleSaveAcademicYear}
        saving={savingAcademicYear}
        submitLabel={selectedAcademicYear ? 'Simpan Perubahan' : 'Simpan Tahun Ajaran'}
      >
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">Tahun Ajaran <span className="text-red-500">*</span></label>
          <input type="text" required maxLength={20} value={academicYearForm.name} onChange={(event) => setAcademicYearForm((current) => ({ ...current, name: event.target.value }))} placeholder="Contoh: 2027/2028" className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-b8-navy focus:outline-none" />
          <p className="mt-1 text-[11px] text-slate-400">Maksimal 20 karakter. Nilai yang sama tidak bisa didaftarkan dua kali.</p>
        </div>
        {selectedAcademicYear && <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={academicYearForm.is_active} onChange={(event) => setAcademicYearForm((current) => ({ ...current, is_active: event.target.checked }))} />
          Aktif untuk assignment baru
        </label>}
      </UserFormModal>
    </div>
  );
}
