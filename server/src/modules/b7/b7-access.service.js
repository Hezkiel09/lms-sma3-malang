import { supabaseAdmin as supabase } from '../../config/supabase.js';

export const b7Error = (statusCode, message) => Object.assign(new Error(message), { statusCode });

export const requireAllowedRole = (user, roles, message = 'Role tidak memiliki akses ke fitur ini.') => {
  if (!user || !roles.includes(user.role)) {
    throw b7Error(403, message);
  }
};

export const getUserProfilesByIds = async (userIds = []) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await supabase
    .schema('master')
    .from('users')
    .select('id, name, role')
    .in('id', uniqueIds);
  if (error) throw error;

  return new Map((data || []).map((row) => [String(row.id), row]));
};

export const getClassesByIds = async (classIds = []) => {
  const uniqueIds = [...new Set(classIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await supabase
    .schema('master')
    .from('classes')
    .select('id, name, level, major, homeroom_teacher_id')
    .in('id', uniqueIds);
  if (error) throw error;

  return new Map((data || []).map((row) => [String(row.id), row]));
};

export const getSubjectsByIds = async (subjectIds = []) => {
  const uniqueIds = [...new Set(subjectIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await supabase
    .schema('master')
    .from('subjects')
    .select('id, name')
    .in('id', uniqueIds);
  if (error) throw error;

  return new Map((data || []).map((row) => [String(row.id), row]));
};

/**
 * Resolves teacher record ID for a user.
 */
export const getTeacherRecord = async (userId) => {
  const { data, error } = await supabase
    .schema('master')
    .from('teachers')
    .select('id, user_id, name, nip')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
};

/**
 * Resolves student record for a user.
 */
export const getStudentRecord = async (userId) => {
  const { data, error } = await supabase
    .schema('master')
    .from('students')
    .select('id, user_id, name, nis, class_id, parent_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
};

/**
 * Resolves parent record for a user.
 */
export const getParentRecord = async (userId) => {
  const { data, error } = await supabase
    .schema('master')
    .from('parents')
    .select('id, user_id, name, nis')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data || null;
};

/**
 * Returns Set<string> of class IDs connected to a teacher via courses, schedules, or homeroom.
 */
export const getTeacherClassIds = async (teacherId) => {
  if (!teacherId) return [];
  const [coursesRes, schedulesRes, homeroomsRes] = await Promise.all([
    supabase.schema('master').from('courses').select('class_id').eq('teacher_id', teacherId),
    supabase.schema('master').from('schedules').select('class_id').eq('teacher_id', teacherId),
    supabase.schema('master').from('classes').select('id').eq('homeroom_teacher_id', teacherId),
  ]);

  if (coursesRes.error) throw coursesRes.error;
  if (schedulesRes.error) throw schedulesRes.error;
  if (homeroomsRes.error) throw homeroomsRes.error;

  return [...new Set([
    ...(coursesRes.data || []).map((r) => r.class_id),
    ...(schedulesRes.data || []).map((r) => r.class_id),
    ...(homeroomsRes.data || []).map((r) => r.id),
  ].filter(Boolean).map(String))];
};

/**
 * Returns null for admin (meaning all classes), or string[] of accessible class IDs.
 * Parents do not have forum/class-chat access and receive [].
 */
export const getAccessibleClassIds = async (user) => {
  if (!user) return [];
  if (user.role === 'admin') return null;

  if (user.role === 'student') {
    const student = await getStudentRecord(user.id);
    return student?.class_id ? [String(student.class_id)] : [];
  }

  if (user.role === 'teacher') {
    const teacher = await getTeacherRecord(user.id);
    if (!teacher?.id) return [];
    return getTeacherClassIds(teacher.id);
  }

  return [];
};

export const assertClassAccess = async (classId, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student'], 'Role tidak memiliki akses ke kelas ini.');
  if (!classId) throw b7Error(400, 'Kelas wajib dipilih.');

  const { data: cls, error } = await supabase
    .schema('master')
    .from('classes')
    .select('id, name, level, major, homeroom_teacher_id')
    .eq('id', classId)
    .maybeSingle();
  if (error) throw error;
  if (!cls) throw b7Error(404, 'Kelas tidak ditemukan.');

  if (user.role === 'admin') return cls;

  const accessibleIds = await getAccessibleClassIds(user);
  if (!accessibleIds.includes(String(cls.id))) {
    throw b7Error(403, 'Anda tidak terdaftar atau tidak terhubung dengan kelas ini.');
  }

  return cls;
};

export const assertClassModerationAccess = async (classId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru kelas terkait atau admin yang dapat melakukan aksi ini.');
  if (!classId) {
    if (user.role === 'admin') return null;
    throw b7Error(403, 'Kelas forum tidak valid untuk moderasi guru.');
  }
  return assertClassAccess(classId, user);
};

export const isTeacherConnectedToClass = async (teacherId, classId) => {
  if (!teacherId || !classId) return false;
  const classIds = await getTeacherClassIds(teacherId);
  return classIds.includes(String(classId));
};

/**
 * Lists all classes accessible to user along with relevant subjects/courses.
 */
export const getAccessibleClassesWithSubjects = async (user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const accessibleIds = await getAccessibleClassIds(user);

  if (accessibleIds && !accessibleIds.length) {
    return [];
  }

  let classQuery = supabase
    .schema('master')
    .from('classes')
    .select('id, name, level, major, homeroom_teacher_id')
    .order('name', { ascending: true });

  if (accessibleIds) {
    classQuery = classQuery.in('id', accessibleIds);
  }

  const { data: classes, error: classError } = await classQuery;
  if (classError) throw classError;
  if (!classes?.length) return [];

  const classIdList = classes.map((c) => c.id);
  let teacherRecord = null;
  if (user.role === 'teacher') {
    teacherRecord = await getTeacherRecord(user.id);
  }

  const [coursesRes, schedulesRes] = await Promise.all([
    supabase
      .schema('master')
      .from('courses')
      .select('id, class_id, subject_id, teacher_id, academic_year, semester')
      .in('class_id', classIdList),
    supabase
      .schema('master')
      .from('schedules')
      .select('id, class_id, subject_id, teacher_id')
      .in('class_id', classIdList),
  ]);

  if (coursesRes.error) throw coursesRes.error;
  if (schedulesRes.error) throw schedulesRes.error;

  const subjectIds = [
    ...(coursesRes.data || []).map((c) => c.subject_id),
    ...(schedulesRes.data || []).map((s) => s.subject_id),
  ];
  const subjectsMap = await getSubjectsByIds(subjectIds);

  return classes.map((cls) => {
    const classCourses = (coursesRes.data || []).filter((c) => String(c.class_id) === String(cls.id));
    const classSchedules = (schedulesRes.data || []).filter((s) => String(s.class_id) === String(cls.id));
    const isHomeroom = Boolean(teacherRecord && String(cls.homeroom_teacher_id) === String(teacherRecord.id));

    const relevantCourses = user.role === 'teacher' && !isHomeroom && teacherRecord
      ? classCourses.filter((c) => String(c.teacher_id) === String(teacherRecord.id))
      : classCourses;

    const relevantSchedules = user.role === 'teacher' && !isHomeroom && teacherRecord
      ? classSchedules.filter((s) => String(s.teacher_id) === String(teacherRecord.id))
      : classSchedules;

    const subjectIdSet = new Set([
      ...relevantCourses.map((c) => c.subject_id),
      ...relevantSchedules.map((s) => s.subject_id),
    ].filter(Boolean).map(String));

    const subjects = [...subjectIdSet]
      .map((sid) => subjectsMap.get(sid))
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));

    return {
      id: cls.id,
      name: cls.name,
      level: cls.level,
      major: cls.major,
      isHomeroom,
      subjects,
      courses: relevantCourses.map((c) => ({
        id: c.id,
        subjectId: c.subject_id,
        subjectName: subjectsMap.get(String(c.subject_id))?.name || 'Mata Pelajaran',
        teacherId: c.teacher_id,
        academicYear: c.academic_year,
        semester: c.semester,
      })),
    };
  });
};

/**
 * Validates whether two users are allowed to exchange 1-on-1 direct messages
 * based on actual main-repo class, teacher, student, and parent relations.
 */
export const assertDirectChatAllowed = async (caller, targetUserId) => {
  requireAllowedRole(caller, ['admin', 'teacher', 'student', 'parent']);

  if (!targetUserId) {
    throw b7Error(400, 'Pengguna tujuan chat wajib dipilih.');
  }
  if (String(caller.id) === String(targetUserId)) {
    throw b7Error(400, 'Tidak dapat memulai chat dengan akun sendiri.');
  }

  const { data: targetUser, error: targetError } = await supabase
    .schema('master')
    .from('users')
    .select('id, name, role')
    .eq('id', targetUserId)
    .maybeSingle();

  if (targetError) throw targetError;
  if (!targetUser) {
    throw b7Error(404, 'Pengguna tujuan tidak ditemukan.');
  }

  // Admin may coordinate with teacher, student, or parent (and vice versa when initiated or replied).
  if (caller.role === 'admin') {
    if (!['teacher', 'student', 'parent'].includes(targetUser.role)) {
      throw b7Error(403, 'Role tujuan tidak valid untuk percakapan langsung.');
    }
    return targetUser;
  }

  if (targetUser.role === 'admin') {
    // Only allow replying in an already-established admin conversation or admin-initiated thread,
    // not initiating unsolicited chats if caller is non-admin? Actually allow non-admin to reply if already participant;
    // for starting new direct chat, allow teacher/student/parent -> admin only if admin already in room or allow support.
    // Let's keep direct chat strictly scoped to academic relations for non-admins unless admin already initiated.
    throw b7Error(403, 'Silakan hubungi guru kelas atau administrator melalui kanal resmi.');
  }

  if (caller.role === 'student') {
    if (targetUser.role !== 'teacher') {
      throw b7Error(403, 'Siswa hanya dapat mengirim pesan langsung kepada guru kelasnya.');
    }
    const [student, teacher] = await Promise.all([
      getStudentRecord(caller.id),
      getTeacherRecord(targetUser.id),
    ]);
    if (!student?.class_id || !teacher?.id) {
      throw b7Error(403, 'Anda belum terhubung ke kelas yang diajar oleh guru ini.');
    }
    const connected = await isTeacherConnectedToClass(teacher.id, student.class_id);
    if (!connected) {
      throw b7Error(403, 'Guru ini tidak terhubung dengan kelas tempat Anda terdaftar.');
    }
    return targetUser;
  }

  if (caller.role === 'parent') {
    if (targetUser.role !== 'teacher') {
      throw b7Error(403, 'Orang tua hanya dapat berkonsultasi langsung dengan guru kelas anak.');
    }
    const [parent, teacher] = await Promise.all([
      getParentRecord(caller.id),
      getTeacherRecord(targetUser.id),
    ]);
    if (!parent?.id || !teacher?.id) {
      throw b7Error(403, 'Relasi orang tua dan guru tidak ditemukan.');
    }
    const { data: children, error: childErr } = await supabase
      .schema('master')
      .from('students')
      .select('class_id')
      .eq('parent_id', parent.id);
    if (childErr) throw childErr;

    const teacherClassIds = await getTeacherClassIds(teacher.id);
    const hasSharedClass = (children || []).some((c) => c.class_id && teacherClassIds.includes(String(c.class_id)));
    if (!hasSharedClass) {
      throw b7Error(403, 'Guru ini tidak mengajar di kelas putra/putri Anda.');
    }
    return targetUser;
  }

  if (caller.role === 'teacher') {
    const teacher = await getTeacherRecord(caller.id);
    if (!teacher?.id) {
      throw b7Error(403, 'Profil guru tidak ditemukan.');
    }
    const teacherClassIds = await getTeacherClassIds(teacher.id);
    if (!teacherClassIds.length) {
      throw b7Error(403, 'Anda belum terhubung dengan kelas mana pun.');
    }

    if (targetUser.role === 'student') {
      const student = await getStudentRecord(targetUser.id);
      if (!student?.class_id || !teacherClassIds.includes(String(student.class_id))) {
        throw b7Error(403, 'Siswa tersebut tidak terdaftar di kelas yang Anda ampu.');
      }
      return targetUser;
    }

    if (targetUser.role === 'parent') {
      const parent = await getParentRecord(targetUser.id);
      if (!parent?.id) {
        throw b7Error(403, 'Profil orang tua tidak ditemukan.');
      }
      const { data: children, error: childErr } = await supabase
        .schema('master')
        .from('students')
        .select('class_id')
        .eq('parent_id', parent.id);
      if (childErr) throw childErr;

      const hasSharedClass = (children || []).some((c) => c.class_id && teacherClassIds.includes(String(c.class_id)));
      if (!hasSharedClass) {
        throw b7Error(403, 'Orang tua tersebut tidak memiliki anak di kelas yang Anda ampu.');
      }
      return targetUser;
    }

    throw b7Error(403, 'Guru hanya dapat mengirim pesan langsung ke siswa atau orang tua kelasnya.');
  }

  throw b7Error(403, 'Akses chat langsung ditolak.');
};

export const isStudentClassModerator = async (userId, classId) => {
  if (!userId || !classId) return false;
  const { data, error } = await supabase
    .schema('public')
    .from('b7_class_moderators')
    .select('id')
    .eq('class_id', classId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
};

export const assertForumModeratorAccess = async (classId, user) => {
  if (!user) throw b7Error(401, 'Pengguna tidak terautentikasi.');
  if (user.role === 'admin' || user.role === 'teacher') {
    return assertClassModerationAccess(classId, user);
  }
  if (user.role === 'student') {
    const cls = await assertClassAccess(classId, user);
    const isMod = await isStudentClassModerator(user.id, classId);
    if (!isMod) {
      throw b7Error(403, 'Hanya guru kelas atau murid moderator yang dapat memoderasi diskusi.');
    }
    return cls;
  }
  throw b7Error(403, 'Anda tidak memiliki izin moderasi forum.');
};

export const listClassStudentsWithModeratorStatus = async (classId, actor) => {
  await assertClassModerationAccess(classId, actor);

  const [{ data: students, error: sErr }, { data: mods, error: mErr }] = await Promise.all([
    supabase
      .schema('master')
      .from('students')
      .select('id, user_id, name, nis')
      .eq('class_id', classId)
      .order('name', { ascending: true }),
    supabase
      .schema('public')
      .from('b7_class_moderators')
      .select('user_id, created_at')
      .eq('class_id', classId),
  ]);
  if (sErr) throw sErr;
  if (mErr) throw mErr;

  const modSet = new Set((mods || []).map((m) => String(m.user_id)));
  return (students || [])
    .filter((s) => s.user_id)
    .map((s) => ({
      studentId: s.id,
      userId: s.user_id,
      name: s.name || 'Siswa',
      nis: s.nis || '',
      isModerator: modSet.has(String(s.user_id)),
    }));
};

export const assignClassModerator = async (classId, studentUserId, actor) => {
  await assertClassModerationAccess(classId, actor);
  const { data: student, error: sErr } = await supabase
    .schema('master')
    .from('students')
    .select('id, user_id, class_id')
    .eq('user_id', studentUserId)
    .eq('class_id', classId)
    .maybeSingle();
  if (sErr) throw sErr;
  if (!student) {
    throw b7Error(404, 'Siswa tidak terdaftar di kelas tersebut.');
  }

  const { error } = await supabase
    .schema('public')
    .from('b7_class_moderators')
    .upsert(
      { class_id: classId, user_id: studentUserId, assigned_by: actor.id },
      { onConflict: 'class_id,user_id' },
    );
  if (error) throw error;
  return { classId, userId: studentUserId, isModerator: true };
};

export const revokeClassModerator = async (classId, studentUserId, actor) => {
  await assertClassModerationAccess(classId, actor);
  const { error } = await supabase
    .schema('public')
    .from('b7_class_moderators')
    .delete()
    .eq('class_id', classId)
    .eq('user_id', studentUserId);
  if (error) throw error;
  return { classId, userId: studentUserId, isModerator: false };
};
