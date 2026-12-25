import { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  ChevronDown,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useFeedback } from '../../components/ui/feedback';
import UserTable from '../../components/admin/users/UserTable';
import UserPagination from '../../components/admin/users/UserPagination';
import UserDetailModal from '../../components/admin/users/UserDetailModal';
import UserFormModal from '../../components/admin/users/UserFormModal';
import StudentCourseAssignmentFields from '../../components/admin/users/StudentCourseAssignmentFields';
import TeacherCourseAssignmentFields from '../../components/admin/academic/TeacherCourseAssignmentFields';
import AcademicPeriodFields from '../../components/admin/academic/AcademicPeriodFields';
import { collectAssignmentPairs, findTeacherAssignmentConflicts, groupTeacherAssignments, saveTeacherCourseAssignments } from '../../lib/teacherCourseAssignments';
import { useAuth } from '../../context/AuthContext';

export default function PenggunaPage() {
  const { user: currentUser } = useAuth();
  const showFeedback = useFeedback();
  const [activeTab, setActiveTab] = useState('Siswa');
  const tabs = ['Siswa', 'Guru', 'Orang Tua/Wali', 'Admin'];

  // ==========================================
  // SHARED REFERENCE DATA (KELAS)
  // ==========================================
  const [availableClasses, setAvailableClasses] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [coursesCatalogLoaded, setCoursesCatalogLoaded] = useState(false);
  const [coursesCatalogError, setCoursesCatalogError] = useState('');
  const [availableAcademicYears, setAvailableAcademicYears] = useState([]);

  // Admin accounts are managed here alongside the other user roles.
  const [admins, setAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState('');
  const [adminCurrentPage, setAdminCurrentPage] = useState(1);
  const [adminItemsPerPage, setAdminItemsPerPage] = useState(10);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [showAdminDetailModal, setShowAdminDetailModal] = useState(false);
  const [showAdminFormModal, setShowAdminFormModal] = useState(false);
  const [adminFormMode, setAdminFormMode] = useState('create');
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '', passwordConfirmation: '' });
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [deletingAdmin, setDeletingAdmin] = useState(false);

  const fetchClasses = async () => {
    try {
      const data = await apiFetch('/master/classes');
      setAvailableClasses(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data kelas:', error);
    }
  };

  const fetchSubjects = async () => {
    try {
      const data = await apiFetch('/master/academic/subjects');
      setAvailableSubjects(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data mata pelajaran:', error);
    }
  };

  const fetchCourses = async () => {
    try {
      const data = await apiFetch('/master/courses');
      setAvailableCourses(Array.isArray(data) ? data : []);
      setCoursesCatalogLoaded(true);
      setCoursesCatalogError('');
      return true;
    } catch (error) {
      console.error('Gagal mengambil assignment guru:', error);
      setCoursesCatalogLoaded(false);
      setCoursesCatalogError(error.message || 'Katalog course gagal dimuat.');
      return false;
    }
  };

  const loadTeacherAssignmentData = async () => {
    const [subjectsData, classesData, coursesData, yearsData] = await Promise.all([
      apiFetch('/master/academic/subjects'),
      apiFetch('/master/classes'),
      apiFetch('/master/courses'),
      apiFetch('/master/academic/years'),
    ]);
    const nextSubjects = Array.isArray(subjectsData) ? subjectsData : [];
    const nextClasses = Array.isArray(classesData) ? classesData : [];
    const nextCourses = Array.isArray(coursesData) ? coursesData : [];
    const nextAcademicYears = Array.isArray(yearsData) ? yearsData : [];
    setAvailableSubjects(nextSubjects);
    setAvailableClasses(nextClasses);
    setAvailableCourses(nextCourses);
    setCoursesCatalogLoaded(true);
    setCoursesCatalogError('');
    setAvailableAcademicYears(nextAcademicYears);
    return { subjects: nextSubjects, classes: nextClasses, courses: nextCourses, academicYears: nextAcademicYears };
  };

  // ==========================================
  // 1. DATA SISWA
  // ==========================================
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('Semua kelas');
  const [studentCurrentPage, setStudentCurrentPage] = useState(1);
  const [studentItemsPerPage, setStudentItemsPerPage] = useState(10);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentCourseIds, setStudentCourseIds] = useState([]);
  const [studentCourseDataLoaded, setStudentCourseDataLoaded] = useState(false);
  const [studentCourseLoadError, setStudentCourseLoadError] = useState('');
  const [showStudentDetailModal, setShowStudentDetailModal] = useState(false);
  const [showStudentEditModal, setShowStudentEditModal] = useState(false);
  const [studentEditForm, setStudentEditForm] = useState({
    name: '',
    nis: '',
    class_id: '',
    parent_id: '',
    course_ids: [],
  });
  const [savingStudentEdit, setSavingStudentEdit] = useState(false);
  const [deletingStudent, setDeletingStudent] = useState(false);

  const [showStudentAddModal, setShowStudentAddModal] = useState(false);
  const [studentAddForm, setStudentAddForm] = useState({
    name: '',
    nis: '',
    email: '',
    password: '',
    class_id: '',
    course_ids: [],
  });
  const [savingStudentAdd, setSavingStudentAdd] = useState(false);

  const fetchStudents = async () => {
    try {
      setLoadingStudents(true);
      const data = await apiFetch('/master/users/students');
      setStudents(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data siswa:', error);
      showFeedback(error.message, 'error');
    } finally {
      setLoadingStudents(false);
    }
  };

  // Siswa Handlers
  const handleStudentDetail = async (siswa) => {
    if (!coursesCatalogLoaded) void fetchCourses();
    setSelectedStudent(siswa);
    setStudentCourseIds([]);
    setStudentCourseDataLoaded(false);
    setStudentCourseLoadError('');
    setShowStudentDetailModal(true);
    try {
      const data = await apiFetch(`/master/users/students/${siswa.id}/courses`);
      setStudentCourseIds(data.course_ids || []);
      setStudentCourseDataLoaded(true);
    } catch (error) {
      console.error('Gagal memuat enrollment mata pelajaran siswa:', error);
      setStudentCourseLoadError('Data mata pelajaran siswa belum tersedia. Periksa migration dan koneksi database.');
    }
  };

  const handleCloseStudentDetail = () => {
    setSelectedStudent(null);
    setShowStudentDetailModal(false);
  };

  const handleOpenStudentEdit = async (siswa) => {
    if (!coursesCatalogLoaded) await fetchCourses();
    setSelectedStudent(siswa);
    setStudentCourseIds([]);
    setStudentCourseDataLoaded(false);
    setStudentCourseLoadError('');
    let courseIds = [];
    try {
      const data = await apiFetch(`/master/users/students/${siswa.id}/courses`);
      courseIds = data.course_ids || [];
      setStudentCourseIds(courseIds);
      setStudentCourseDataLoaded(true);
    } catch (error) {
      console.error('Gagal memuat enrollment sebelum mengubah data siswa:', error);
      setStudentCourseLoadError('Data mata pelajaran siswa belum dapat dimuat. Simpan profil tanpa mengubah kelas, atau periksa migration database.');
    }
    setStudentEditForm({
      name: siswa.name || '',
      nis: siswa.nis || '',
      class_id: siswa.class_id || siswa.classes?.id || '',
      parent_id: siswa.parent_id || siswa.parents?.id || '',
      course_ids: courseIds,
    });
    setShowStudentDetailModal(false);
    setShowStudentEditModal(true);
  };

  const handleCloseStudentEdit = () => {
    setShowStudentEditModal(false);
    setSelectedStudent(null);
    setStudentCourseLoadError('');
    setStudentCourseDataLoaded(false);
  };

  const handleSaveStudentEdit = async (e) => {
    if (e) e.preventDefault();
    if (!studentEditForm.name.trim() || !studentEditForm.nis.trim()) {
      showFeedback('Nama dan NIS wajib diisi!', 'error');
      return;
    }

    try {
      setSavingStudentEdit(true);
      if ((!studentCourseDataLoaded || !coursesCatalogLoaded) && studentEditForm.class_id !== (selectedStudent.class_id || selectedStudent.classes?.id || '')) {
        alert('Data assignment mata pelajaran belum termuat. Muat ulang katalog course sebelum mengubah kelas agar assignment tidak terlepas.');
        return;
      }
      const studentUpdate = {
        name: studentEditForm.name.trim(),
        nis: studentEditForm.nis.trim(),
        class_id: studentEditForm.class_id || null,
        parent_id: studentEditForm.parent_id || null,
      };
      if (studentCourseDataLoaded) studentUpdate.course_ids = studentEditForm.course_ids;
      await apiFetch(`/master/users/students/${selectedStudent.id}`, {
        method: 'PUT',
        body: JSON.stringify(studentUpdate),
      });

      showFeedback('Data siswa berhasil diperbarui.', 'success');
      setShowStudentEditModal(false);
      setSelectedStudent(null);
      await fetchStudents();
    } catch (error) {
      console.error('Gagal memperbarui data siswa:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingStudentEdit(false);
    }
  };

  const handleDeleteStudent = async (siswa) => {
    if (!siswa) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus data siswa "${siswa.name}" (NIS: ${siswa.nis})?\nData akun terkait juga akan dihapus permanen.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingStudent(true);
      await apiFetch(`/master/users/students/${siswa.id}`, {
        method: 'DELETE',
      });

      showFeedback('Data siswa berhasil dihapus.', 'success');
      setShowStudentDetailModal(false);
      setSelectedStudent(null);
      await fetchStudents();
    } catch (error) {
      console.error('Gagal menghapus data siswa:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingStudent(false);
    }
  };

  const handleOpenStudentAdd = async () => {
    if (!coursesCatalogLoaded) await fetchCourses();
    setStudentAddForm({
      name: '',
      nis: '',
      email: '',
      password: '',
      class_id: '',
      course_ids: [],
    });
    setShowStudentAddModal(true);
  };

  const handleCloseStudentAdd = () => {
    setShowStudentAddModal(false);
    setStudentAddForm({
      name: '',
      nis: '',
      email: '',
      password: '',
      class_id: '',
      course_ids: [],
    });
  };

  const handleSaveStudentAdd = async (e) => {
    if (e) e.preventDefault();

    const cleanName = studentAddForm.name.trim();
    const cleanNis = studentAddForm.nis.trim();
    const cleanEmail = studentAddForm.email.trim();
    const password = studentAddForm.password;
    const classId = studentAddForm.class_id;

    if (!cleanName || !cleanNis || !cleanEmail || !password) {
      showFeedback('Nama, NIS, Email, dan Password wajib diisi!', 'error');
      return;
    }

    if (cleanNis.length < 5 || cleanNis.length > 10) {
      showFeedback('NIS harus berupa 5 - 10 digit angka!', 'error');
      return;
    }

    const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!isValidEmail(cleanEmail)) {
      showFeedback('Format email tidak valid! Contoh: siswa@sman3malang.sch.id', 'error');
      return;
    }

    if (password.length < 6 || password.length > 50) {
      showFeedback('Password harus antara 6 - 50 karakter!', 'error');
      return;
    }

    if (!classId) {
      showFeedback('Silakan pilih kelas terlebih dahulu!', 'error');
      return;
    }

    try {
      setSavingStudentAdd(true);
      await apiFetch('/master/users/students', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          nis: cleanNis,
          email: cleanEmail,
          password: password,
          class_id: classId,
          course_ids: studentAddForm.course_ids,
        }),
      });

      showFeedback('Siswa baru berhasil ditambahkan!', 'success');
      setShowStudentAddModal(false);
      setStudentAddForm({
        name: '',
        nis: '',
        email: '',
        password: '',
        class_id: '',
        course_ids: [],
      });

      await fetchStudents();
    } catch (error) {
      console.error('Gagal menambahkan siswa:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingStudentAdd(false);
    }
  };

  // Siswa Filter & Pagination
  const filteredStudents = students.filter((siswa) => {
    const keyword = studentSearchQuery.toLowerCase();
    const matchSearch =
      (siswa.name || '').toLowerCase().includes(keyword) ||
      (siswa.nis || '').toLowerCase().includes(keyword);

    const matchClass =
      selectedClass === 'Semua kelas' ||
      siswa.classes?.name === selectedClass;

    return matchSearch && matchClass;
  });

  const studentTotalPages = Math.ceil(filteredStudents.length / studentItemsPerPage);
  const studentPage = Math.min(studentCurrentPage, Math.max(studentTotalPages, 1));
  const studentStartIndex = (studentPage - 1) * studentItemsPerPage;
  const studentEndIndex = studentStartIndex + studentItemsPerPage;
  const paginatedStudents = filteredStudents.slice(studentStartIndex, studentEndIndex);

  const classOptions = [
    'Semua kelas',
    ...new Set(
      students
        .map((siswa) => siswa.classes?.name)
        .filter(Boolean)
    ),
  ];

  const classDropdownList = availableClasses.length > 0
    ? availableClasses
    : Array.from(
        new Map(
          students
            .filter((s) => s.classes?.id && s.classes?.name)
            .map((s) => [s.classes.id, s.classes])
        ).values()
      ).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  // Siswa Table Columns
  const studentColumns = [
    {
      header: 'ID/NIS',
      key: 'nis',
    },
    {
      header: 'NAMA SISWA',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-b8-light/70 text-xs font-bold text-b8-navy">
            {row.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <span className="font-bold text-slate-800">{row.name}</span>
        </div>
      ),
    },
    {
      header: 'KELAS',
      render: (row) => row.classes?.name || '-',
    },
    {
      header: 'ORANG TUA/WALI',
      render: (row) => row.parents?.name || '-',
    },
    {
      header: 'STATUS',
      render: () => (
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          Aktif
        </span>
      ),
    },
  ];

  const studentCourseSummary = studentCourseDataLoaded
    ? !coursesCatalogLoaded
      ? `Katalog course tidak tersedia: ${coursesCatalogError || 'gagal dimuat.'}`
      : availableCourses.filter((course) => studentCourseIds.includes(course.id)).map((course) => (
      `• ${course.subject?.name || course.subjects?.name || 'Mata Pelajaran'} — ${course.academic_year || 'Tahun belum ditetapkan'} ${course.semester || 'Ganjil'}`
    )).join('\n') || 'Belum ada mata pelajaran.'
    : studentCourseLoadError || 'Memuat mata pelajaran siswa…';

  // Siswa Detail Fields
  const studentDetailFields = selectedStudent
    ? [
        { label: 'NIS', value: selectedStudent.nis || '-' },
        { label: 'Kelas', value: selectedStudent.classes?.name || '-' },
        { label: 'Tingkat', value: selectedStudent.classes?.level || '-' },
        { label: 'Jurusan', value: selectedStudent.classes?.major || '-' },
        { label: 'Mata Pelajaran', value: studentCourseSummary, fullWidth: true, multiline: true },
        { label: 'Orang Tua/Wali', value: selectedStudent.parents?.name || '-' },
        { label: 'No. Telepon Wali', value: selectedStudent.parents?.phone || '-' },
        { label: 'Email Akun', value: selectedStudent.users?.email || '-', fullWidth: true },
        { label: 'Status', value: 'Aktif', isBadge: true },
      ]
    : [];

  // ==========================================
  // 2. DATA GURU
  // ==========================================
  const [teachers, setTeachers] = useState([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');
  const [teacherCurrentPage, setTeacherCurrentPage] = useState(1);
  const [teacherItemsPerPage, setTeacherItemsPerPage] = useState(10);

  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [showTeacherDetailModal, setShowTeacherDetailModal] = useState(false);
  const [showTeacherEditModal, setShowTeacherEditModal] = useState(false);
  const [teacherEditForm, setTeacherEditForm] = useState({
    name: '',
    nip: '',
    phone: '',
    assignments: [],
    academic_year: '',
    semester: 'Ganjil',
  });
  const [savingTeacherEdit, setSavingTeacherEdit] = useState(false);
  const [teacherAssignmentConflicts, setTeacherAssignmentConflicts] = useState([]);
  const [deletingTeacher, setDeletingTeacher] = useState(false);

  const [showTeacherAddModal, setShowTeacherAddModal] = useState(false);
  const [teacherAddForm, setTeacherAddForm] = useState({
    name: '',
    nip: '',
    email: '',
    password: '',
    phone: '',
    assignments: [{ class_id: '', subject_id: '' }],
    academic_year: '',
    semester: 'Ganjil',
  });
  const [savingTeacherAdd, setSavingTeacherAdd] = useState(false);

  const fetchTeachers = async () => {
    try {
      setLoadingTeachers(true);
      const data = await apiFetch('/master/users/teachers');
      setTeachers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil data guru:', error);
      showFeedback(error.message, 'error');
    } finally {
      setLoadingTeachers(false);
    }
  };

  // Guru Handlers
  const handleTeacherDetail = (guru) => {
    if (!coursesCatalogLoaded) void fetchCourses();
    setSelectedTeacher(guru);
    setShowTeacherDetailModal(true);
  };

  const handleCloseTeacherDetail = () => {
    setSelectedTeacher(null);
    setShowTeacherDetailModal(false);
  };

  const handleOpenTeacherEdit = async (guru) => {
    setTeacherAssignmentConflicts([]);
    let teacherAssignmentData;
    try {
      teacherAssignmentData = await loadTeacherAssignmentData();
    } catch (error) {
      alert(`Gagal memuat mata pelajaran, kelas, dan assignment Guru: ${error.message}`);
      return;
    }
    setSelectedTeacher(guru);
    const teacherCourses = teacherAssignmentData.courses.filter((course) => course.teacher_id === guru.id);
    const preferredCourse = teacherCourses.find((course) => teacherAssignmentData.academicYears.some((year) => year.name === course.academic_year)) || null;
    const academicYear = preferredCourse?.academic_year || teacherAssignmentData.academicYears[0]?.name || '';
    const semester = preferredCourse?.semester || 'Ganjil';
    setTeacherEditForm({
      name: guru.name || '',
      nip: guru.nip || '',
      phone: guru.phone || '',
      assignments: groupTeacherAssignments(teacherAssignmentData.courses, guru.id, academicYear, semester),
      academic_year: academicYear,
      semester,
    });
    setShowTeacherDetailModal(false);
    setShowTeacherEditModal(true);
  };

  const handleCloseTeacherEdit = () => {
    setShowTeacherEditModal(false);
    setSelectedTeacher(null);
    setTeacherAssignmentConflicts([]);
  };

  const handleSaveTeacherEdit = async (e) => {
    if (e) e.preventDefault();
    if (!teacherEditForm.name.trim() || !teacherEditForm.nip.trim()) {
      showFeedback('Nama dan NIP wajib diisi!', 'error');
      return;
    }

    try {
      setSavingTeacherEdit(true);
      const targetYear = teacherEditForm.academic_year?.trim();
      const targetSemester = teacherEditForm.semester || 'Ganjil';
      if (!availableAcademicYears.some((year) => year.name === targetYear)) {
        alert('Pilih tahun ajaran dari Master Tahun Ajaran.');
        return;
      }
      const conflicts = findTeacherAssignmentConflicts({
        courses: availableCourses,
        assignments: teacherEditForm.assignments,
        teacherId: selectedTeacher.id,
        academicYear: targetYear,
        semester: targetSemester,
      });
      setTeacherAssignmentConflicts(conflicts);
      if (conflicts.length) return;

      await apiFetch(`/master/users/teachers/${selectedTeacher.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: teacherEditForm.name.trim(),
          nip: teacherEditForm.nip.trim(),
          phone: teacherEditForm.phone.trim() || null,
        }),
      });

      await saveTeacherCourseAssignments({
        courses: availableCourses,
        assignments: teacherEditForm.assignments,
        teacherId: selectedTeacher.id,
        academicYear: targetYear,
        semester: targetSemester,
        sourceTeacherId: selectedTeacher.id,
        sourceAcademicYear: targetYear,
        sourceSemester: targetSemester,
      });

      alert('Data guru berhasil diperbarui.');
      setShowTeacherEditModal(false);
      setSelectedTeacher(null);
      await fetchTeachers();
      await fetchCourses();
    } catch (error) {
      console.error('Gagal memperbarui data guru:', error);
      if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT' && error.conflict) {
        setTeacherAssignmentConflicts([error.conflict]);
      } else alert(error.message);
    } finally {
      setSavingTeacherEdit(false);
    }
  };

  const handleDeleteTeacher = async (guru) => {
    if (!guru) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus data guru "${guru.name}" (NIP: ${guru.nip || '-'})?\nData akun terkait juga akan dihapus permanen.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingTeacher(true);
      await apiFetch(`/master/users/teachers/${guru.id}`, {
        method: 'DELETE',
      });

      showFeedback('Data guru berhasil dihapus.', 'success');
      setShowTeacherDetailModal(false);
      setSelectedTeacher(null);
      await fetchTeachers();
    } catch (error) {
      console.error('Gagal menghapus data guru:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingTeacher(false);
    }
  };

  const handleOpenTeacherAdd = async () => {
    setTeacherAssignmentConflicts([]);
    try {
      const data = await loadTeacherAssignmentData();
      setTeacherAddForm({
        name: '', nip: '', email: '', password: '', phone: '',
        assignments: [{ class_id: '', subject_id: '' }],
        academic_year: data.academicYears[0]?.name || '', semester: 'Ganjil',
      });
    } catch (error) {
      alert(`Gagal memuat mata pelajaran dan kelas: ${error.message}`);
      return;
    }
    setShowTeacherAddModal(true);
  };

  const handleCloseTeacherAdd = () => {
    setShowTeacherAddModal(false);
    setTeacherAssignmentConflicts([]);
    setTeacherAddForm({
      name: '',
      nip: '',
      email: '',
      password: '',
      phone: '',
      assignments: [{ class_id: '', subject_id: '' }],
      academic_year: '',
      semester: 'Ganjil',
    });
  };

  const handleSaveTeacherAdd = async (e) => {
    if (e) e.preventDefault();

    const cleanName = teacherAddForm.name.trim();
    const cleanNip = teacherAddForm.nip.trim();
    const cleanEmail = teacherAddForm.email.trim();
    const password = teacherAddForm.password;
    const cleanPhone = teacherAddForm.phone.trim();

    if (!cleanName || !cleanNip || !cleanEmail || !password) {
      showFeedback('Nama, NIP, Email, dan Password wajib diisi!', 'error');
      return;
    }

    if (cleanNip.length < 5 || cleanNip.length > 20) {
      showFeedback('NIP harus antara 5 - 20 digit angka!', 'error');
      return;
    }

    const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!isValidEmail(cleanEmail)) {
      showFeedback('Format email tidak valid! Contoh: guru@sman3malang.sch.id', 'error');
      return;
    }

    if (password.length < 6 || password.length > 50) {
      showFeedback('Password harus antara 6 - 50 karakter!', 'error');
      return;
    }

    if (!collectAssignmentPairs(teacherAddForm.assignments).length) {
      alert('Pilih minimal satu mata pelajaran dan satu kelas untuk Guru.');
      return;
    }
    if (!availableAcademicYears.some((year) => year.name === teacherAddForm.academic_year)) {
      alert('Tambahkan dan pilih Tahun Ajaran melalui menu Akademik terlebih dahulu.');
      return;
    }
    const conflicts = findTeacherAssignmentConflicts({
      courses: availableCourses,
      assignments: teacherAddForm.assignments,
      teacherId: null,
      academicYear: teacherAddForm.academic_year?.trim(),
      semester: teacherAddForm.semester || 'Ganjil',
    });
    setTeacherAssignmentConflicts(conflicts);
    if (conflicts.length) return;

    let createdTeacher = null;
    try {
      setSavingTeacherAdd(true);
      createdTeacher = await apiFetch('/master/users/teachers', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          nip: cleanNip,
          email: cleanEmail,
          password: password,
          phone: cleanPhone || null,
        }),
      });

      await saveTeacherCourseAssignments({
        courses: availableCourses,
        assignments: teacherAddForm.assignments,
        teacherId: createdTeacher.id,
        academicYear: teacherAddForm.academic_year?.trim(),
        semester: teacherAddForm.semester || 'Ganjil',
        sourceTeacherId: null,
      });

      alert('Guru baru berhasil didaftarkan beserta assignment mata pelajaran dan kelas.');
      setShowTeacherAddModal(false);
      setTeacherAddForm({
        name: '',
        nip: '',
        email: '',
        password: '',
        phone: '',
        assignments: [{ class_id: '', subject_id: '' }],
        academic_year: '',
        semester: 'Ganjil',
      });

      await fetchTeachers();
      await fetchCourses();
    } catch (error) {
      console.error('Gagal menambahkan guru:', error);
      if (createdTeacher?.id) {
        if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT' && error.conflict) {
          setTeacherAssignmentConflicts([error.conflict]);
        }
        try {
          await apiFetch(`/master/users/teachers/${createdTeacher.id}`, { method: 'DELETE' });
          if (error.code !== 'TEACHER_ASSIGNMENT_CONFLICT') alert(`Assignment gagal, akun Guru baru sudah dibatalkan. ${error.message}`);
        } catch (rollbackError) {
          await fetchTeachers();
          await fetchCourses();
          alert(`Guru sudah dibuat tetapi assignment gagal dan pembatalan akun juga gagal. Periksa Guru ${createdTeacher.name || ''} pada daftar. Rincian: ${error.message} (${rollbackError.message})`);
        }
      } else if (error.code === 'TEACHER_ASSIGNMENT_CONFLICT' && error.conflict) {
        setTeacherAssignmentConflicts([error.conflict]);
      } else {
        alert(error.message);
      }
    } finally {
      setSavingTeacherAdd(false);
    }
  };

  // Guru Filter & Pagination
  const filteredTeachers = teachers.filter((guru) => {
    const keyword = teacherSearchQuery.toLowerCase();
    return (
      (guru.name || '').toLowerCase().includes(keyword) ||
      (guru.nip || '').toLowerCase().includes(keyword) ||
      (guru.phone || '').toLowerCase().includes(keyword) ||
      (guru.users?.email || '').toLowerCase().includes(keyword)
    );
  });

  const teacherTotalPages = Math.ceil(filteredTeachers.length / teacherItemsPerPage);
  const teacherPage = Math.min(teacherCurrentPage, Math.max(teacherTotalPages, 1));
  const teacherStartIndex = (teacherPage - 1) * teacherItemsPerPage;
  const teacherEndIndex = teacherStartIndex + teacherItemsPerPage;
  const paginatedTeachers = filteredTeachers.slice(teacherStartIndex, teacherEndIndex);

  // Guru Table Columns
  const teacherColumns = [
    {
      header: 'ID/NIP',
      key: 'nip',
    },
    {
      header: 'NAMA GURU',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100/80 text-xs font-bold text-emerald-800">
            {row.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <span className="font-bold text-slate-800">{row.name}</span>
        </div>
      ),
    },
    {
      header: 'NO. TELEPON',
      render: (row) => row.phone || '-',
    },
    {
      header: 'EMAIL AKUN',
      render: (row) => row.users?.email || '-',
    },
    {
      header: 'STATUS',
      render: () => (
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
          Aktif
        </span>
      ),
    },
  ];

  // Guru Detail Fields
  const teacherAssignmentSummary = selectedTeacher
    ? (() => {
      if (!coursesCatalogLoaded) return `Data assignment belum dapat dimuat: ${coursesCatalogError || 'katalog course belum dimuat.'}`;
      const periodGroups = new Map();
      availableCourses.filter((course) => course.teacher_id === selectedTeacher.id).forEach((course) => {
        const period = `${course.academic_year || 'Tahun belum ditetapkan'} — ${course.semester || 'Ganjil'}`;
        if (!periodGroups.has(period)) periodGroups.set(period, new Map());
        const classGroups = periodGroups.get(period);
        const className = course.class?.name || course.classes?.name || 'Kelas';
        if (!classGroups.has(className)) classGroups.set(className, new Set());
        classGroups.get(className).add(course.subject?.name || course.subjects?.name || 'Mata Pelajaran');
      });
      if (!periodGroups.size) return 'Belum ada assignment mengajar.';
      return [...periodGroups.entries()].map(([period, classGroups]) => [
        period,
        ...[...classGroups.entries()].flatMap(([className, classSubjects]) => [
          className,
          ...[...classSubjects].map((subjectName) => `• ${subjectName}`),
        ]),
      ].join('\n')).join('\n\n');
    })()
    : '';
  const teacherDetailFields = selectedTeacher
    ? [
        { label: 'NIP', value: selectedTeacher.nip || '-' },
        { label: 'No. Telepon', value: selectedTeacher.phone || '-' },
        { label: 'Email Akun', value: selectedTeacher.users?.email || '-', fullWidth: true },
        { label: 'Assignment Mengajar', value: teacherAssignmentSummary, fullWidth: true, multiline: true },
        { label: 'Peran Akun', value: 'Tenaga Pendidik / Guru' },
        { label: 'Status Akun', value: 'Aktif', isBadge: true },
      ]
    : [];

  // ==========================================
  // 3. DATA ORANG TUA / WALI
  // ==========================================
  const [parents, setParents] = useState([]);
  const [loadingParents, setLoadingParents] = useState(false);
  const [parentLoadError, setParentLoadError] = useState('');
  const [parentSearchQuery, setParentSearchQuery] = useState('');
  const [parentCurrentPage, setParentCurrentPage] = useState(1);
  const [parentItemsPerPage, setParentItemsPerPage] = useState(10);

  const [selectedParent, setSelectedParent] = useState(null);
  const [showParentDetailModal, setShowParentDetailModal] = useState(false);
  const [showParentEditModal, setShowParentEditModal] = useState(false);
  const [parentEditForm, setParentEditForm] = useState({
    name: '',
    phone: '',
    address: '',
  });
  const [savingParentEdit, setSavingParentEdit] = useState(false);
  const [deletingParent, setDeletingParent] = useState(false);

  const [showParentAddModal, setShowParentAddModal] = useState(false);
  const [parentAddForm, setParentAddForm] = useState({
    name: '',
    nis: '',
    password: '',
    phone: '',
  });
  const [savingParentAdd, setSavingParentAdd] = useState(false);

  const fetchParents = async () => {
    try {
      setLoadingParents(true);
      setParentLoadError('');
      const data = await apiFetch('/master/users/parents');
      if (!Array.isArray(data)) throw new Error('Respons data orang tua tidak valid.');
      setParents(data);
    } catch (error) {
      console.error('Gagal mengambil data orang tua:', error);
      setParentLoadError(error.message || 'Gagal mengambil data orang tua.');
    } finally {
      setLoadingParents(false);
    }
  };

  // Parent Handlers
  const handleParentDetail = (parent) => {
    setSelectedParent(parent);
    setShowParentDetailModal(true);
  };

  const handleCloseParentDetail = () => {
    setSelectedParent(null);
    setShowParentDetailModal(false);
  };

  const handleOpenParentEdit = (parent) => {
    setSelectedParent(parent);
    setParentEditForm({
      name: parent.name || '',
      phone: parent.phone || '',
      address: parent.address || '',
    });
    setShowParentDetailModal(false);
    setShowParentEditModal(true);
  };

  const handleCloseParentEdit = () => {
    setShowParentEditModal(false);
    setSelectedParent(null);
  };

  const handleSaveParentEdit = async (e) => {
    if (e) e.preventDefault();
    if (!parentEditForm.name.trim()) {
      showFeedback('Nama orang tua/wali wajib diisi!', 'error');
      return;
    }

    try {
      setSavingParentEdit(true);
      const isRepair = !selectedParent.profile_complete;
      const parentEndpoint = !isRepair
        ? `/master/users/parents/${selectedParent.id}`
        : `/master/users/parents/accounts/${selectedParent.user_id}/profile`;
      await apiFetch(parentEndpoint, {
        method: 'PUT',
        body: JSON.stringify({
          name: parentEditForm.name.trim(),
          phone: parentEditForm.phone.trim() || null,
          address: parentEditForm.address.trim() || null,
        }),
      });

      alert(isRepair ? 'Profil Orang Tua berhasil dilengkapi.' : 'Data orang tua/wali berhasil diperbarui.');
      setShowParentEditModal(false);
      setSelectedParent(null);
      await fetchParents();
      await fetchStudents();
    } catch (error) {
      console.error('Gagal memperbarui data orang tua:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingParentEdit(false);
    }
  };

  const handleDeleteParent = async (parent) => {
    if (!parent) return;
    const confirmDelete = window.confirm(
      `Apakah Anda yakin ingin menghapus data wali "${parent.name}"?\nData akun terkait juga akan dihapus permanen.`
    );
    if (!confirmDelete) return;

    try {
      setDeletingParent(true);
      await apiFetch(`/master/users/parents/${parent.id}`, {
        method: 'DELETE',
      });

      showFeedback('Data orang tua/wali berhasil dihapus.', 'success');
      setShowParentDetailModal(false);
      setSelectedParent(null);
      await fetchParents();
      await fetchStudents();
    } catch (error) {
      console.error('Gagal menghapus data orang tua:', error);
      showFeedback(error.message, 'error');
    } finally {
      setDeletingParent(false);
    }
  };

  const handleOpenParentAdd = () => {
    setParentAddForm({
      name: '',
      nis: '',
      password: '',
      phone: '',
    });
    setShowParentAddModal(true);
  };

  const handleCloseParentAdd = () => {
    setShowParentAddModal(false);
    setParentAddForm({
      name: '',
      nis: '',
      password: '',
      phone: '',
    });
  };

  const handleSaveParentAdd = async (e) => {
    if (e) e.preventDefault();

    const cleanName = parentAddForm.name.trim();
    const cleanNis = parentAddForm.nis.trim();
    const password = parentAddForm.password;
    const cleanPhone = parentAddForm.phone.trim();

    if (!cleanName || !cleanNis || !password) {
      showFeedback('Nama wali, NIS anak, dan Password wajib diisi!', 'error');
      return;
    }

    if (cleanNis.length < 5 || cleanNis.length > 10) {
      showFeedback('NIS anak harus berupa 5 - 10 digit angka!', 'error');
      return;
    }

    if (password.length < 6 || password.length > 50) {
      showFeedback('Password harus antara 6 - 50 karakter!', 'error');
      return;
    }

    try {
      setSavingParentAdd(true);
      await apiFetch('/master/users/parents', {
        method: 'POST',
        body: JSON.stringify({
          name: cleanName,
          nis: cleanNis,
          password: password,
          phone: cleanPhone || null,
        }),
      });

      showFeedback('Data orang tua/wali baru berhasil ditambahkan!', 'success');
      setShowParentAddModal(false);
      setParentAddForm({
        name: '',
        nis: '',
        password: '',
        phone: '',
      });

      await fetchParents();
      await fetchStudents();
    } catch (error) {
      console.error('Gagal menambahkan orang tua/wali:', error);
      showFeedback(error.message, 'error');
    } finally {
      setSavingParentAdd(false);
    }
  };

  // Parent Filter & Pagination
  const filteredParents = parents.filter((parent) => {
    const keyword = parentSearchQuery.toLowerCase();
    const studentInfo = Array.isArray(parent.students)
      ? parent.students.map((s) => `${s.name} ${s.nis}`).join(' ')
      : parent.students?.name || '';

    return (
      (parent.name || '').toLowerCase().includes(keyword) ||
      (parent.phone || '').toLowerCase().includes(keyword) ||
      (parent.nis || '').toLowerCase().includes(keyword) ||
      (parent.address || '').toLowerCase().includes(keyword) ||
      (parent.users?.email || '').toLowerCase().includes(keyword) ||
      studentInfo.toLowerCase().includes(keyword)
    );
  });

  const parentTotalPages = Math.ceil(filteredParents.length / parentItemsPerPage);
  const parentPage = Math.min(parentCurrentPage, Math.max(parentTotalPages, 1));
  const parentStartIndex = (parentPage - 1) * parentItemsPerPage;
  const parentEndIndex = parentStartIndex + parentItemsPerPage;
  const paginatedParents = filteredParents.slice(parentStartIndex, parentEndIndex);

  // Parent Table Columns
  const parentColumns = [
    {
      header: 'NAMA WALI',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100/80 text-xs font-bold text-amber-800">
            {row.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <span className="font-bold text-slate-800">{row.name}</span>
        </div>
      ),
    },
    {
      header: 'NO. TELEPON',
      render: (row) => row.phone || '-',
    },
    {
      header: 'SISWA ASUH / NIS',
      render: (row) => {
        if (Array.isArray(row.students) && row.students.length > 0) {
          return row.students.map((s) => `${s.name} (${s.classes?.name || s.nis || '-'})`).join(', ');
        }
        if (row.students && typeof row.students === 'object' && row.students.name) {
          return `${row.students.name} (${row.students.classes?.name || row.students.nis || '-'})`;
        }
        return row.nis ? `NIS: ${row.nis}` : '-';
      },
    },
    {
      header: 'EMAIL AKUN',
      render: (row) => row.users?.email || (row.nis ? `ortu.${row.nis}@sman3malang.sch.id` : '-'),
    },
    {
      header: 'STATUS',
      render: (row) => (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${row.profile_complete ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
          {row.profile_complete ? 'Aktif' : 'Profil belum lengkap'}
        </span>
      ),
    },
  ];

  // Parent Detail Fields
  const parentDetailFields = selectedParent
    ? [
        { label: 'Nama Lengkap Wali', value: selectedParent.name || '-' },
        { label: 'NIS Anak Asuh', value: selectedParent.nis || '-' },
        {
          label: 'Siswa Asuh',
          value: (() => {
            if (Array.isArray(selectedParent.students) && selectedParent.students.length > 0) {
              return selectedParent.students.map((s) => `${s.name} (${s.classes?.name || s.nis || '-'})`).join(', ');
            }
            if (selectedParent.students && typeof selectedParent.students === 'object' && selectedParent.students.name) {
              return `${selectedParent.students.name} (${selectedParent.students.classes?.name || selectedParent.students.nis || '-'})`;
            }
            return selectedParent.nis ? `NIS: ${selectedParent.nis}` : '-';
          })(),
        },
        { label: 'No. Telepon / WhatsApp', value: selectedParent.phone || '-' },
        { label: 'Alamat Domisili', value: selectedParent.address || '-', fullWidth: true },
        {
          label: 'Email Akun',
          value: selectedParent.users?.email || (selectedParent.nis ? `ortu.${selectedParent.nis}@sman3malang.sch.id` : '-'),
          fullWidth: true,
        },
        { label: 'Peran Akun', value: 'Orang Tua / Wali Murid' },
        { label: 'Status Profil', value: selectedParent.profile_complete ? 'Lengkap' : 'Profil belum lengkap', isBadge: true, badgeClass: selectedParent.profile_complete ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800' },
      ]
    : [];

  // ==========================================
  // ADMIN ACCOUNT HANDLERS
  // ==========================================
  const fetchAdmins = async () => {
    try {
      setLoadingAdmins(true);
      const data = await apiFetch('/master/users/admins');
      setAdmins(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Gagal mengambil akun Admin:', error);
      alert(error.message);
    } finally {
      setLoadingAdmins(false);
    }
  };

  const handleAdminDetail = (admin) => {
    setSelectedAdmin(admin);
    setShowAdminDetailModal(true);
  };

  const closeAdminDetail = () => {
    setShowAdminDetailModal(false);
    setSelectedAdmin(null);
  };

  const openAdminCreate = () => {
    setSelectedAdmin(null);
    setAdminFormMode('create');
    setAdminForm({ name: '', email: '', password: '', passwordConfirmation: '' });
    setShowAdminFormModal(true);
  };

  const openAdminEdit = (admin) => {
    setSelectedAdmin(admin);
    setAdminFormMode('edit');
    setAdminForm({ name: admin.name || '', email: admin.email || '', password: '', passwordConfirmation: '' });
    setShowAdminDetailModal(false);
    setShowAdminFormModal(true);
  };

  const closeAdminForm = () => {
    if (savingAdmin) return;
    setShowAdminFormModal(false);
    setSelectedAdmin(null);
    setAdminForm({ name: '', email: '', password: '', passwordConfirmation: '' });
  };

  const handleSaveAdmin = async (event) => {
    event.preventDefault();
    const name = adminForm.name.trim();
    const email = adminForm.email.trim().toLowerCase();
    if (!name || name.length > 100) {
      alert('Nama wajib diisi dan maksimal 100 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert('Format email tidak valid.');
      return;
    }
    if (adminFormMode === 'create' && (adminForm.password.length < 6 || adminForm.password.length > 50)) {
      alert('Password harus antara 6 - 50 karakter.');
      return;
    }
    if (adminForm.password && (adminForm.password.length < 6 || adminForm.password.length > 50)) {
      alert('Password baru harus antara 6 - 50 karakter.');
      return;
    }
    if (adminFormMode === 'create' && adminForm.password !== adminForm.passwordConfirmation) {
      alert('Konfirmasi password tidak cocok.');
      return;
    }
    if (adminForm.password && adminForm.password !== adminForm.passwordConfirmation) {
      alert('Konfirmasi password baru tidak cocok.');
      return;
    }

    try {
      setSavingAdmin(true);
      const editingSelf = adminFormMode === 'edit' && selectedAdmin?.id === currentUser?.id;
      await apiFetch(adminFormMode === 'create' ? '/master/users/admins' : `/master/users/admins/${selectedAdmin.id}`, {
        method: adminFormMode === 'create' ? 'POST' : 'PUT',
        body: JSON.stringify({
          name,
          email,
          ...(adminForm.password ? { password: adminForm.password } : {}),
          passwordConfirmation: adminForm.passwordConfirmation,
        }),
      });
      alert(adminFormMode === 'create' ? 'Akun Admin berhasil dibuat.' : 'Akun Admin berhasil diperbarui.');
      setShowAdminFormModal(false);
      setShowAdminDetailModal(false);
      setSelectedAdmin(null);
      setAdminForm({ name: '', email: '', password: '', passwordConfirmation: '' });
      await fetchAdmins();
      if (editingSelf) window.location.reload();
    } catch (error) {
      console.error('Gagal menyimpan akun Admin:', error);
      alert(error.message);
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleDeleteAdmin = async (admin) => {
    if (!admin) return;
    if (admin.id === currentUser?.id) {
      alert('Akun Admin yang sedang digunakan tidak dapat dihapus.');
      return;
    }
    if (!window.confirm(`Hapus akun Admin "${admin.name}" (${admin.email})? Akun tidak dapat dipulihkan.`)) return;
    try {
      setDeletingAdmin(true);
      await apiFetch(`/master/users/admins/${admin.id}`, { method: 'DELETE' });
      alert('Akun Admin berhasil dihapus.');
      setShowAdminDetailModal(false);
      setSelectedAdmin(null);
      await fetchAdmins();
    } catch (error) {
      console.error('Gagal menghapus akun Admin:', error);
      alert(error.message);
    } finally {
      setDeletingAdmin(false);
    }
  };

  const filteredAdmins = admins.filter((admin) => {
    const keyword = adminSearchQuery.toLowerCase();
    return (admin.name || '').toLowerCase().includes(keyword) || (admin.email || '').toLowerCase().includes(keyword);
  });
  const adminTotalPages = Math.ceil(filteredAdmins.length / adminItemsPerPage);
  const adminPage = Math.min(adminCurrentPage, Math.max(adminTotalPages, 1));
  const adminStartIndex = (adminPage - 1) * adminItemsPerPage;
  const adminEndIndex = adminStartIndex + adminItemsPerPage;
  const paginatedAdmins = filteredAdmins.slice(adminStartIndex, adminEndIndex);
  const adminColumns = [
    {
      header: 'NAMA ADMIN',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">
            {row.name?.charAt(0)?.toUpperCase() || '?'}
          </div>
          <span className="font-bold text-slate-800">{row.name || '-'}</span>
        </div>
      ),
    },
    { header: 'EMAIL', key: 'email' },
    { header: 'ROLE', render: () => <span className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">Admin</span> },
    {
      header: 'STATUS AUTH',
      render: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.auth_linked ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
          {row.auth_linked ? 'Terhubung' : 'Perlu diperiksa'}
        </span>
      ),
    },
  ];
  const adminDetailFields = selectedAdmin ? [
    { label: 'Nama Lengkap', value: selectedAdmin.name || '-' },
    { label: 'Email', value: selectedAdmin.email || '-', fullWidth: true },
    { label: 'Peran Akun', value: 'Administrator' },
    { label: 'Status Supabase Auth', value: selectedAdmin.auth_linked ? 'Terhubung' : 'Tidak ditemukan', isBadge: true, badgeClass: selectedAdmin.auth_linked ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800' },
    { label: 'Terdaftar', value: selectedAdmin.created_at ? new Date(selectedAdmin.created_at).toLocaleString('id-ID') : '-' },
  ] : [];

  // ==========================================
  // INITIAL DATA FETCH
  // ==========================================
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      fetchStudents();
      fetchClasses();
      fetchParents();
      fetchTeachers();
      fetchSubjects();
      fetchAdmins();
    });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* =========================
          1. HEADER
      ========================= */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
            Data Pengguna
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Kelola data siswa, orang tua/wali, guru, dan akses akun dalam satu tempat.
          </p>
        </div>

        <div>
          {activeTab === 'Siswa' && (
            <button
              onClick={handleOpenStudentAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Siswa</span>
            </button>
          )}

          {activeTab === 'Guru' && (
            <button
              onClick={handleOpenTeacherAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Guru</span>
            </button>
          )}

          {activeTab === 'Orang Tua/Wali' && (
            <button
              onClick={handleOpenParentAdd}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Wali</span>
            </button>
          )}

          {activeTab === 'Admin' && (
            <button
              onClick={openAdminCreate}
              className="flex items-center gap-2 rounded-full bg-b8-navy px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-b8-blue transition-colors"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Tambah Admin</span>
            </button>
          )}
        </div>
      </div>

      {/* =========================
          2. TABS
      ========================= */}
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

      {/* =========================
          3. TAB CONTENT
      ========================= */}

      {/* === TAB SISWA === */}
      {activeTab === 'Siswa' && (
        <>
          {/* KPI */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Total data siswa</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {students.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Akun siswa aktif</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {students.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Perlu dilengkapi</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600">
                {students.filter((s) => !s.classes || !s.parents || !s.users?.email).length}
              </div>
            </div>
          </div>

          {/* TABLE CONTAINER */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            {/* Search + Filter */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama atau NIS siswa..."
                  value={studentSearchQuery}
                  onChange={(e) => {
                    setStudentSearchQuery(e.target.value);
                    setStudentCurrentPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Filter Kelas */}
                <div className="relative">
                  <select
                    value={selectedClass}
                    onChange={(e) => {
                      setSelectedClass(e.target.value);
                      setStudentCurrentPage(1);
                    }}
                    className="appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2 pr-9 text-xs sm:text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors focus:outline-none focus:border-b8-navy"
                  >
                    {classOptions.map((kelas) => (
                      <option key={kelas} value={kelas}>
                        {kelas}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>

              </div>
            </div>

            {/* Reusable UserTable */}
            <UserTable
              columns={studentColumns}
              data={paginatedStudents}
              loading={loadingStudents}
              emptyMessage="Data siswa tidak ditemukan."
              onDetail={handleStudentDetail}
            />

            {/* Reusable UserPagination */}
            <UserPagination
              currentPage={studentPage}
              totalPages={studentTotalPages}
              totalItems={filteredStudents.length}
              startIndex={studentStartIndex}
              endIndex={studentEndIndex}
              itemsPerPage={studentItemsPerPage}
              onPageChange={(page) => setStudentCurrentPage(page)}
              onItemsPerPageChange={(limit) => {
                setStudentItemsPerPage(limit);
                setStudentCurrentPage(1);
              }}
            />
          </div>
        </>
      )}

      {/* === TAB GURU === */}
      {activeTab === 'Guru' && (
        <>
          {/* KPI */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Total data guru</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {teachers.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Akun guru aktif</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {teachers.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Belum lengkap</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600">
                {teachers.filter((t) => !t.nip || !t.phone || !t.users?.email).length}
              </div>
            </div>
          </div>

          {/* TABLE CONTAINER */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            {/* Search */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama, NIP, atau telepon guru..."
                  value={teacherSearchQuery}
                  onChange={(e) => {
                    setTeacherSearchQuery(e.target.value);
                    setTeacherCurrentPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
              </div>
            </div>

            {/* Reusable UserTable */}
            <UserTable
              columns={teacherColumns}
              data={paginatedTeachers}
              loading={loadingTeachers}
              emptyMessage="Data guru tidak ditemukan."
              onDetail={handleTeacherDetail}
            />

            {/* Reusable UserPagination */}
            <UserPagination
              currentPage={teacherPage}
              totalPages={teacherTotalPages}
              totalItems={filteredTeachers.length}
              startIndex={teacherStartIndex}
              endIndex={teacherEndIndex}
              itemsPerPage={teacherItemsPerPage}
              onPageChange={(page) => setTeacherCurrentPage(page)}
              onItemsPerPageChange={(limit) => {
                setTeacherItemsPerPage(limit);
                setTeacherCurrentPage(1);
              }}
            />
          </div>
        </>
      )}

      {/* === TAB ORANG TUA/WALI === */}
      {activeTab === 'Orang Tua/Wali' && (
        <>
          {/* KPI */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Total data wali</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {parents.filter((parent) => parent.profile_complete).length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Akun wali aktif</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">
                {parents.length}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs text-slate-400 font-medium">Perlu dilengkapi</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600">
                {parents.filter((parent) => !parent.profile_complete).length}
              </div>
            </div>
          </div>

          {/* TABLE CONTAINER */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            {parentLoadError && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
                <span>{parentLoadError}</span>
                <button type="button" onClick={fetchParents} disabled={loadingParents} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold hover:bg-red-100 disabled:opacity-60">
                  Coba Lagi
                </button>
              </div>
            )}
            {/* Search */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari nama wali, telepon, alamat, atau nama/NIS siswa asuh..."
                  value={parentSearchQuery}
                  onChange={(e) => {
                    setParentSearchQuery(e.target.value);
                    setParentCurrentPage(1);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-4 py-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
              </div>
            </div>

            {/* Reusable UserTable */}
            <UserTable
              columns={parentColumns}
              data={paginatedParents}
              loading={loadingParents}
              emptyMessage={parentLoadError ? 'Data orang tua belum dapat dimuat.' : 'Data orang tua / wali tidak ditemukan.'}
              onDetail={handleParentDetail}
            />

            {/* Reusable UserPagination */}
            <UserPagination
              currentPage={parentPage}
              totalPages={parentTotalPages}
              totalItems={filteredParents.length}
              startIndex={parentStartIndex}
              endIndex={parentEndIndex}
              itemsPerPage={parentItemsPerPage}
              onPageChange={(page) => setParentCurrentPage(page)}
              onItemsPerPageChange={(limit) => {
                setParentItemsPerPage(limit);
                setParentCurrentPage(1);
              }}
            />
          </div>
        </>
      )}

      {/* === TAB ADMIN === */}
      {activeTab === 'Admin' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs font-medium text-slate-400">Akun Admin terdaftar</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-slate-800">{admins.length}</div>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs">
              <span className="text-xs font-medium text-slate-400">Perlu pemeriksaan Auth</span>
              <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600">
                {admins.filter((admin) => !admin.auth_linked).length}
              </div>
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border border-slate-100 bg-white p-5 shadow-xs sm:p-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama atau email Admin..."
                value={adminSearchQuery}
                onChange={(event) => {
                  setAdminSearchQuery(event.target.value);
                  setAdminCurrentPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-10 pr-4 text-xs text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-b8-navy/20 sm:text-sm"
              />
            </div>
            <UserTable
              columns={adminColumns}
              data={paginatedAdmins}
              loading={loadingAdmins}
              emptyMessage="Belum ada akun Admin. Tambahkan akun Admin untuk memberi akses Dashboard."
              onDetail={handleAdminDetail}
            />
            <UserPagination
              currentPage={adminPage}
              totalPages={adminTotalPages}
              totalItems={filteredAdmins.length}
              startIndex={adminStartIndex}
              endIndex={adminEndIndex}
              itemsPerPage={adminItemsPerPage}
              onPageChange={setAdminCurrentPage}
              onItemsPerPageChange={(limit) => {
                setAdminItemsPerPage(limit);
                setAdminCurrentPage(1);
              }}
            />
          </div>
        </div>
      )}

      {/* ========================================================
          MODALS — REUSABLE UserDetailModal & UserFormModal
      ======================================================== */}

      {/* SISWA: DETAIL MODAL */}
      <UserDetailModal
        isOpen={showStudentDetailModal}
        title="Detail Siswa"
        subtitle="Informasi lengkap data siswa"
        user={selectedStudent}
        avatarSubtitle={`NIS: ${selectedStudent?.nis || '-'}`}
        fields={studentDetailFields}
        onClose={handleCloseStudentDetail}
        onEdit={handleOpenStudentEdit}
        onDelete={handleDeleteStudent}
        deleting={deletingStudent}
        deleteLabel="Hapus Siswa"
      />

      {/* SISWA: EDIT MODAL */}
      <UserFormModal
        isOpen={showStudentEditModal}
        title="Edit Data Siswa"
        subtitle="Perbarui data siswa, kelas, dan orang tua/wali"
        onClose={handleCloseStudentEdit}
        onSubmit={handleSaveStudentEdit}
        saving={savingStudentEdit}
        submitLabel="Simpan Perubahan"
      >
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={studentEditForm.name}
            onChange={(e) =>
              setStudentEditForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Masukkan nama lengkap siswa"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Maksimal 100 karakter.</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              NIS (Nomor Induk Siswa) <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              {studentEditForm.nis.length}/10 digit
            </span>
          </div>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={10}
            value={studentEditForm.nis}
            onChange={(e) =>
              setStudentEditForm((prev) => ({
                ...prev,
                nis: e.target.value.replace(/\D/g, '').slice(0, 10),
              }))
            }
            placeholder="Masukkan NIS siswa (contoh: 2026101)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Hanya angka, antara 5 - 10 digit.</p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Kelas
          </label>
          <div className="relative">
            <select
              value={studentEditForm.class_id}
              onChange={(e) =>
                setStudentEditForm((prev) => ({ ...prev, class_id: e.target.value, course_ids: [] }))
              }
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-9 text-xs sm:text-sm font-medium text-slate-700 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
            >
              <option value="">-- Pilih Kelas (Opsional) --</option>
              {classDropdownList.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} {cls.major ? `(${cls.major})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>

        {studentCourseLoadError && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">{studentCourseLoadError}</p>}
        {coursesCatalogError && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Katalog mata pelajaran belum tersedia: {coursesCatalogError}</p>}
        <StudentCourseAssignmentFields
          classId={studentEditForm.class_id}
          courses={availableCourses}
          courseIds={studentEditForm.course_ids}
          onChange={(course_ids) => setStudentEditForm((prev) => ({ ...prev, course_ids }))}
        />

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Orang Tua / Wali
          </label>
          <div className="relative">
            <select
              value={studentEditForm.parent_id}
              onChange={(e) =>
                setStudentEditForm((prev) => ({ ...prev, parent_id: e.target.value }))
              }
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-9 text-xs sm:text-sm font-medium text-slate-700 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
            >
              <option value="">-- Pilih Orang Tua / Wali (Opsional) --</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.name} {parent.phone ? `(${parent.phone})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
        </div>
      </UserFormModal>

      {/* SISWA: TAMBAH MODAL */}
      <UserFormModal
        isOpen={showStudentAddModal}
        title="Tambah Siswa Baru"
        subtitle="Daftarkan akun dan data siswa baru ke sistem"
        onClose={handleCloseStudentAdd}
        onSubmit={handleSaveStudentAdd}
        saving={savingStudentAdd}
        submitLabel="Simpan Siswa"
      >
        {coursesCatalogError && <p role="status" className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">Siswa dapat didaftarkan tanpa course. Untuk memilih mata pelajaran, perbaiki katalog course terlebih dahulu: {coursesCatalogError}</p>}
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={studentAddForm.name}
            onChange={(e) =>
              setStudentAddForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Masukkan nama lengkap siswa"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Nama lengkap siswa sesuai dokumen resmi (maks. 100 karakter).
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              NIS (Nomor Induk Siswa) <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              {studentAddForm.nis.length}/10 digit
            </span>
          </div>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={10}
            value={studentAddForm.nis}
            onChange={(e) =>
              setStudentAddForm((prev) => ({
                ...prev,
                nis: e.target.value.replace(/\D/g, '').slice(0, 10),
              }))
            }
            placeholder="Contoh: 2026101"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Hanya angka, antara 5 - 10 digit (contoh: 2026101).
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Email Akun <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            required
            maxLength={100}
            value={studentAddForm.email}
            onChange={(e) =>
              setStudentAddForm((prev) => ({ ...prev, email: e.target.value }))
            }
            placeholder="contoh: siswa.nama@sman3malang.sch.id"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Gunakan alamat email aktif siswa (maks. 100 karakter).
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              Password Akun <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              Min. 6 - Maks. 50 karakter
            </span>
          </div>
          <input
            type="password"
            required
            minLength={6}
            maxLength={50}
            value={studentAddForm.password}
            onChange={(e) =>
              setStudentAddForm((prev) => ({ ...prev, password: e.target.value }))
            }
            placeholder="Minimal 6 karakter"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Minimal 6 karakter dan maksimal 50 karakter untuk keamanan akun.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Kelas <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <select
              required
              value={studentAddForm.class_id}
              onChange={(e) =>
                setStudentAddForm((prev) => ({ ...prev, class_id: e.target.value, course_ids: [] }))
              }
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 pr-9 text-xs sm:text-sm font-medium text-slate-700 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
            >
              <option value="">-- Pilih Kelas --</option>
              {classDropdownList.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name} {cls.major ? `(${cls.major})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </div>
          {classDropdownList.length === 0 ? (
            <p className="mt-1 text-[11px] text-amber-600 font-medium">
              Belum ada data kelas yang dapat dipilih.
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-slate-400">
              Wajib memilih kelas tempat siswa terdaftar.
            </p>
          )}
        </div>

        <StudentCourseAssignmentFields
          classId={studentAddForm.class_id}
          courses={availableCourses}
          courseIds={studentAddForm.course_ids}
          onChange={(course_ids) => setStudentAddForm((prev) => ({ ...prev, course_ids }))}
        />
      </UserFormModal>

      {/* GURU: DETAIL MODAL */}
      <UserDetailModal
        isOpen={showTeacherDetailModal}
        title="Detail Guru"
        subtitle="Informasi lengkap data tenaga pendidik"
        user={selectedTeacher}
        avatarSubtitle={`NIP: ${selectedTeacher?.nip || '-'}`}
        fields={teacherDetailFields}
        onClose={handleCloseTeacherDetail}
        onEdit={handleOpenTeacherEdit}
        onDelete={handleDeleteTeacher}
        deleting={deletingTeacher}
        deleteLabel="Hapus Guru"
      />

      {/* GURU: EDIT MODAL */}
      <UserFormModal
        isOpen={showTeacherEditModal}
        title="Edit Data Guru"
        subtitle="Perbarui data profil dan kontak guru"
        onClose={handleCloseTeacherEdit}
        onSubmit={handleSaveTeacherEdit}
        saving={savingTeacherEdit}
        submitLabel="Simpan Perubahan"
      >
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={teacherEditForm.name}
            onChange={(e) =>
              setTeacherEditForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Masukkan nama lengkap guru beserta gelar"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Maksimal 100 karakter.</p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              NIP (Nomor Induk Pegawai) <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              {teacherEditForm.nip.length}/20 digit
            </span>
          </div>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={20}
            value={teacherEditForm.nip}
            onChange={(e) =>
              setTeacherEditForm((prev) => ({
                ...prev,
                nip: e.target.value.replace(/\D/g, '').slice(0, 20),
              }))
            }
            placeholder="Masukkan NIP guru (contoh: 198001012005011001)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Hanya angka, antara 5 - 20 digit.</p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nomor Telepon / WhatsApp
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={teacherEditForm.phone}
            onChange={(e) =>
              setTeacherEditForm((prev) => ({
                ...prev,
                phone: e.target.value.replace(/\D/g, '').slice(0, 16),
              }))
            }
            placeholder="Contoh: 081234567890"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Nomor kontak aktif guru (opsional).</p>
        </div>

        <AcademicPeriodFields
          academicYears={availableAcademicYears}
          academicYear={teacherEditForm.academic_year}
          semester={teacherEditForm.semester}
          onAcademicYearChange={(academic_year) => { setTeacherAssignmentConflicts([]); setTeacherEditForm((prev) => ({
            ...prev,
            academic_year,
            assignments: groupTeacherAssignments(availableCourses, selectedTeacher.id, academic_year, prev.semester),
          })); }}
          onSemesterChange={(semester) => { setTeacherAssignmentConflicts([]); setTeacherEditForm((prev) => ({
            ...prev,
            semester,
            assignments: groupTeacherAssignments(availableCourses, selectedTeacher.id, prev.academic_year, semester),
          })); }}
        />
        <TeacherCourseAssignmentFields
          assignments={teacherEditForm.assignments}
          conflicts={teacherAssignmentConflicts}
          setAssignments={(update) => {
            setTeacherAssignmentConflicts([]);
            setTeacherEditForm((prev) => ({ ...prev, assignments: update(prev.assignments) }));
          }}
          classes={availableClasses}
          subjects={availableSubjects}
        />
      </UserFormModal>

      {/* GURU: TAMBAH MODAL */}
      <UserFormModal
        isOpen={showTeacherAddModal}
        title="Tambah Guru Baru"
        subtitle="Daftarkan akun dan profil tenaga pendidik baru ke sistem"
        onClose={handleCloseTeacherAdd}
        onSubmit={handleSaveTeacherAdd}
        saving={savingTeacherAdd}
        submitLabel="Simpan Guru"
      >
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={teacherAddForm.name}
            onChange={(e) =>
              setTeacherAddForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Contoh: Budi Santoso, M.Pd"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Nama lengkap beserta gelar akademik guru (maks. 100 karakter).
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              NIP (Nomor Induk Pegawai) <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              {teacherAddForm.nip.length}/20 digit
            </span>
          </div>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={20}
            value={teacherAddForm.nip}
            onChange={(e) =>
              setTeacherAddForm((prev) => ({
                ...prev,
                nip: e.target.value.replace(/\D/g, '').slice(0, 20),
              }))
            }
            placeholder="Contoh: 198503152010011002"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Hanya angka, antara 5 - 20 digit.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Email Akun <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            required
            maxLength={100}
            value={teacherAddForm.email}
            onChange={(e) =>
              setTeacherAddForm((prev) => ({ ...prev, email: e.target.value }))
            }
            placeholder="contoh: budi.santoso@sman3malang.sch.id"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Email resmi aktif guru untuk login ke sistem SMANTI Connect.
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              Password Akun <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              Min. 6 - Maks. 50 karakter
            </span>
          </div>
          <input
            type="password"
            required
            minLength={6}
            maxLength={50}
            value={teacherAddForm.password}
            onChange={(e) =>
              setTeacherAddForm((prev) => ({ ...prev, password: e.target.value }))
            }
            placeholder="Minimal 6 karakter"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Password awal untuk login pertama guru.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nomor Telepon / WhatsApp
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={teacherAddForm.phone}
            onChange={(e) =>
              setTeacherAddForm((prev) => ({
                ...prev,
                phone: e.target.value.replace(/\D/g, '').slice(0, 16),
              }))
            }
            placeholder="Contoh: 081234567890 (opsional)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Nomor WhatsApp/telepon guru untuk keperluan koordinasi sekolah (opsional).
          </p>
        </div>
        <AcademicPeriodFields
          academicYears={availableAcademicYears}
          academicYear={teacherAddForm.academic_year}
          semester={teacherAddForm.semester}
          onAcademicYearChange={(academic_year) => { setTeacherAssignmentConflicts([]); setTeacherAddForm((prev) => ({ ...prev, academic_year })); }}
          onSemesterChange={(semester) => { setTeacherAssignmentConflicts([]); setTeacherAddForm((prev) => ({ ...prev, semester })); }}
        />
        <TeacherCourseAssignmentFields
          assignments={teacherAddForm.assignments}
          conflicts={teacherAssignmentConflicts}
          setAssignments={(update) => {
            setTeacherAssignmentConflicts([]);
            setTeacherAddForm((prev) => ({ ...prev, assignments: update(prev.assignments) }));
          }}
          classes={availableClasses}
          subjects={availableSubjects}
        />
      </UserFormModal>

      {/* ORANG TUA/WALI: DETAIL MODAL */}
      <UserDetailModal
        isOpen={showParentDetailModal}
        title="Detail Orang Tua / Wali"
        subtitle="Informasi lengkap data orang tua/wali murid"
        user={selectedParent}
        avatarSubtitle={`NIS Anak: ${selectedParent?.nis || '-'}`}
        fields={parentDetailFields}
        onClose={handleCloseParentDetail}
        onEdit={handleOpenParentEdit}
        onDelete={selectedParent?.profile_complete ? handleDeleteParent : null}
        deleting={deletingParent}
        editLabel={selectedParent?.profile_complete ? 'Edit Data' : 'Lengkapi Profil'}
        deleteLabel="Hapus Wali"
      />

      {/* ADMIN: DETAIL MODAL */}
      <UserDetailModal
        isOpen={showAdminDetailModal}
        title="Detail Akun Admin"
        subtitle="Informasi akun dan status autentikasi Admin"
        user={selectedAdmin}
        avatarSubtitle="Administrator"
        fields={adminDetailFields}
        onClose={closeAdminDetail}
        onEdit={openAdminEdit}
        onDelete={selectedAdmin?.id === currentUser?.id ? null : handleDeleteAdmin}
        deleting={deletingAdmin}
        deleteLabel="Hapus Admin"
      />

      {/* ADMIN: CREATE / EDIT MODAL */}
      <UserFormModal
        isOpen={showAdminFormModal}
        title={adminFormMode === 'create' ? 'Tambah Akun Admin' : 'Edit Akun Admin'}
        subtitle={adminFormMode === 'create' ? 'Buat akun Admin melalui Supabase Auth dan profil master.' : 'Perbarui nama, email, atau password Admin.'}
        onClose={closeAdminForm}
        onSubmit={handleSaveAdmin}
        saving={savingAdmin}
        submitLabel={adminFormMode === 'create' ? 'Simpan Admin' : 'Simpan Perubahan'}
      >
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Nama Lengkap <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            autoComplete="name"
            value={adminForm.name}
            onChange={(event) => setAdminForm((previous) => ({ ...previous, name: event.target.value }))}
            placeholder="Masukkan nama lengkap"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20 sm:text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={adminForm.email}
            onChange={(event) => setAdminForm((previous) => ({ ...previous, email: event.target.value }))}
            placeholder="admin@sman3malang.sch.id"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20 sm:text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {adminFormMode === 'create' ? 'Password' : 'Password Baru'} {adminFormMode === 'create' && <span className="text-red-500">*</span>}
          </label>
          <input
            type="password"
            required={adminFormMode === 'create'}
            minLength={6}
            maxLength={50}
            autoComplete={adminFormMode === 'create' ? 'new-password' : 'new-password'}
            value={adminForm.password}
            onChange={(event) => setAdminForm((previous) => ({ ...previous, password: event.target.value }))}
            placeholder={adminFormMode === 'create' ? '6 - 50 karakter' : 'Kosongkan jika tidak diubah'}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20 sm:text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Konfirmasi Password {adminFormMode === 'create' && <span className="text-red-500">*</span>}
          </label>
          <input
            type="password"
            required={adminFormMode === 'create' || Boolean(adminForm.password)}
            minLength={6}
            maxLength={50}
            autoComplete="new-password"
            value={adminForm.passwordConfirmation}
            onChange={(event) => setAdminForm((previous) => ({ ...previous, passwordConfirmation: event.target.value }))}
            placeholder={adminFormMode === 'create' ? 'Ulangi password' : 'Ulangi password baru jika diisi'}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20 sm:text-sm"
          />
          {adminFormMode === 'edit' && <p className="mt-1 text-[11px] text-slate-400">Kosongkan kedua kolom password untuk mempertahankan password saat ini.</p>}
        </div>
      </UserFormModal>

      {/* ORANG TUA/WALI: EDIT MODAL */}
      <UserFormModal
        isOpen={showParentEditModal}
        title={selectedParent?.profile_complete ? 'Edit Data Orang Tua / Wali' : 'Lengkapi Profil Orang Tua / Wali'}
        subtitle={selectedParent?.profile_complete ? 'Perbarui data kontak dan domisili wali murid' : 'Lengkapi profil akun yang sudah ada. Akun login tidak dibuat ulang.'}
        onClose={handleCloseParentEdit}
        onSubmit={handleSaveParentEdit}
        saving={savingParentEdit}
        submitLabel="Simpan Perubahan"
      >
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap Wali <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={parentEditForm.name}
            onChange={(e) =>
              setParentEditForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Masukkan nama lengkap orang tua/wali"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Maksimal 100 karakter.</p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nomor Telepon / WhatsApp
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={parentEditForm.phone}
            onChange={(e) =>
              setParentEditForm((prev) => ({
                ...prev,
                phone: e.target.value.replace(/\D/g, '').slice(0, 16),
              }))
            }
            placeholder="Contoh: 081234567890"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Nomor kontak aktif wali murid.</p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Alamat Domisili
          </label>
          <textarea
            rows={3}
            maxLength={200}
            value={parentEditForm.address}
            onChange={(e) =>
              setParentEditForm((prev) => ({ ...prev, address: e.target.value }))
            }
            placeholder="Masukkan alamat domisili orang tua/wali..."
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">Maksimal 200 karakter.</p>
        </div>
      </UserFormModal>

      {/* ORANG TUA/WALI: TAMBAH MODAL */}
      <UserFormModal
        isOpen={showParentAddModal}
        title="Tambah Orang Tua / Wali Baru"
        subtitle="Daftarkan akun dan data wali murid ke sistem"
        onClose={handleCloseParentAdd}
        onSubmit={handleSaveParentAdd}
        saving={savingParentAdd}
        submitLabel="Simpan Wali"
      >
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nama Lengkap Wali <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={parentAddForm.name}
            onChange={(e) =>
              setParentAddForm((prev) => ({ ...prev, name: e.target.value }))
            }
            placeholder="Contoh: Bpk. Bambang Wahyudi"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Nama lengkap orang tua/wali murid (maks. 100 karakter).
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              NIS Siswa / Anak Asuh <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              {parentAddForm.nis.length}/10 digit
            </span>
          </div>
          <input
            type="text"
            inputMode="numeric"
            required
            maxLength={10}
            value={parentAddForm.nis}
            onChange={(e) =>
              setParentAddForm((prev) => ({
                ...prev,
                nis: e.target.value.replace(/\D/g, '').slice(0, 10),
              }))
            }
            placeholder="Masukkan NIS siswa yang diasuh (contoh: 2026101)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Akun login wali otomatis menggunakan email: <span className="text-b8-navy font-semibold">{parentAddForm.nis ? `ortu.${parentAddForm.nis}@sman3malang.sch.id` : 'ortu.[NIS]@sman3malang.sch.id'}</span>
          </p>
        </div>

        <div>
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2">
            <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 block">
              Password Akun <span className="text-red-500">*</span>
            </label>
            <span className="text-[10px] text-slate-400 font-medium">
              Min. 6 - Maks. 50 karakter
            </span>
          </div>
          <input
            type="password"
            required
            minLength={6}
            maxLength={50}
            value={parentAddForm.password}
            onChange={(e) =>
              setParentAddForm((prev) => ({ ...prev, password: e.target.value }))
            }
            placeholder="Minimal 6 karakter"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Password awal untuk login orang tua/wali ke sistem SMANTI Connect.
          </p>
        </div>

        <div>
          <label className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5 block">
            Nomor Telepon / WhatsApp
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={16}
            value={parentAddForm.phone}
            onChange={(e) =>
              setParentAddForm((prev) => ({
                ...prev,
                phone: e.target.value.replace(/\D/g, '').slice(0, 16),
              }))
            }
            placeholder="Contoh: 081234567890 (opsional)"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 placeholder-slate-400 transition-all focus:border-b8-navy focus:outline-none focus:ring-2 focus:ring-b8-navy/20"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Nomor kontak aktif untuk informasi presensi & nilai anak (opsional).
          </p>
        </div>
      </UserFormModal>
    </div>
  );
}
