import { supabaseAdmin as supabase } from '../../../config/supabase.js';
import {
  b7Error,
  requireAllowedRole,
  getAccessibleClassIds,
  getAccessibleClassesWithSubjects,
  assertClassAccess,
  assertClassModerationAccess,
  assertForumModeratorAccess,
  isStudentClassModerator,
  listClassStudentsWithModeratorStatus,
  assignClassModerator,
  revokeClassModerator,
  getUserProfilesByIds,
  getClassesByIds,
  getSubjectsByIds,
  getTeacherRecord,
} from '../b7-access.service.js';
import { containsInappropriateLanguage } from './profanity-filter.js';
import { isValidUUID } from '../../../utils/validation.js';

const forumTable = () => supabase.schema('public').from('forums');
const postTable = () => supabase.schema('public').from('forum_posts');
const reactionTable = () => supabase.schema('public').from('b7_forum_post_reactions');

const FORUM_COLUMNS = 'id, class_id, subject_id, course_id, creator_id, title, description, category, status, is_pinned, is_muted, is_paused, pause_until, discussion_ends_at, remaining_seconds, created_at, updated_at';
const POST_COLUMNS = 'id, forum_id, user_id, parent_post_id, content, created_at, updated_at';
const VALID_CATEGORIES = ['Penting', 'Tanya Soal', 'Materi Diskusi'];
const VALID_STATUSES = ['open', 'closed'];

const getForumRow = async (forumId) => {
  const { data, error } = await forumTable()
    .select(FORUM_COLUMNS)
    .eq('id', forumId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw b7Error(404, 'Forum tidak ditemukan.');
  return data;
};

const getPostCountsByForumIds = async (forumIds = []) => {
  const uniqueIds = [...new Set(forumIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await postTable()
    .select('forum_id')
    .in('forum_id', uniqueIds);
  if (error) throw error;

  const counts = new Map();
  (data || []).forEach((row) => {
    const key = String(row.forum_id);
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return counts;
};

const assertCourseInClass = async (courseId, classId, user) => {
  if (!isValidUUID(courseId)) throw b7Error(400, 'Course tidak valid.');
  const cls = await assertClassAccess(classId, user);
  const { data: course, error } = await supabase
    .schema('master')
    .from('courses')
    .select('id, class_id, subject_id, teacher_id')
    .eq('id', courseId)
    .maybeSingle();
  if (error) throw error;
  if (!course || String(course.class_id) !== String(cls.id)) {
    throw b7Error(400, 'Course tidak sesuai dengan kelas yang dibuka.');
  }

  if (user.role === 'teacher') {
    const teacher = await getTeacherRecord(user.id);
    const isHomeroom = teacher && String(cls.homeroom_teacher_id) === String(teacher.id);
    if (!isHomeroom && String(course.teacher_id) !== String(teacher?.id)) {
      throw b7Error(403, 'Anda tidak memiliki akses ke materi course ini.');
    }
  }
  return course;
};

const formatForum = (forum, creator, cls, subject, postCount = 0) => ({
  id: forum.id,
  classId: forum.class_id || null,
  subjectId: forum.subject_id || null,
  courseId: forum.course_id || null,
  createdBy: forum.creator_id,
  title: forum.title,
  description: forum.description || '',
  category: forum.category || 'Materi Diskusi',
  status: forum.status || 'open',
  isPinned: Boolean(forum.is_pinned),
  isMuted: Boolean(forum.is_muted),
  isPaused: Boolean(forum.is_paused),
  pauseUntil: forum.pause_until || null,
  discussionEndsAt: forum.discussion_ends_at || null,
  remainingSeconds: forum.remaining_seconds ?? null,
  createdAt: forum.created_at,
  updatedAt: forum.updated_at || forum.created_at,
  creatorName: creator?.name || 'Pengguna',
  creatorRole: creator?.role || '',
  className: cls?.name || (forum.class_id ? 'Kelas' : 'Umum'),
  classLevel: cls?.level || '',
  classMajor: cls?.major || '',
  subject: subject || null,
  subjectName: subject?.name || 'Umum Kelas',
  postCount,
});

const formatPost = (post, sender) => ({
  id: post.id,
  forumId: post.forum_id,
  userId: post.user_id,
  parentPostId: post.parent_post_id,
  content: post.content,
  createdAt: post.created_at,
  updatedAt: post.updated_at || null,
  senderName: sender?.name || 'Pengguna',
  senderRole: sender?.role || '',
});

export const getAccessibleClasses = async (user) => getAccessibleClassesWithSubjects(user);

export const getAccessibleSubjects = async (user) => {
  const classes = await getAccessibleClassesWithSubjects(user);
  const subjectMap = new Map();
  classes.forEach((cls) => {
    (cls.subjects || []).forEach((subject) => {
      subjectMap.set(String(subject.id), subject);
    });
  });
  return [...subjectMap.values()].sort((a, b) => a.name.localeCompare(b.name));
};

export const listForums = async (user, filters = {}) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const { classId, courseId, subjectId, category, status, search } = filters;

  if (!classId) {
    throw b7Error(400, 'Kelas wajib ditentukan untuk membuka Forum Diskusi.');
  }

  const accessibleClassIds = await getAccessibleClassIds(user);
  if (classId) {
    await assertClassAccess(classId, user);
  }
  if (courseId && !classId) {
    throw b7Error(400, 'Kelas wajib ditentukan bersama course.');
  }
  if (courseId) await assertCourseInClass(courseId, classId, user);
  if (accessibleClassIds && !accessibleClassIds.length) {
    return [];
  }

  let query = forumTable()
    .select(FORUM_COLUMNS)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(100);

  if (classId) {
    query = query.eq('class_id', classId);
  } else if (accessibleClassIds) {
    // Non-admin users only see forums explicitly linked to their accessible classes.
    query = query.in('class_id', accessibleClassIds);
  }

  if (courseId) {
    // Forum umum tingkat kelas tetap terlihat; forum yang terikat course lain tidak.
    query = query.or(`course_id.is.null,course_id.eq.${courseId}`);
  }

  if (subjectId) {
    query = query.eq('subject_id', subjectId);
  }
  if (category && VALID_CATEGORIES.includes(category)) {
    query = query.eq('category', category);
  }
  if (status && VALID_STATUSES.includes(status)) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;

  const forums = data || [];
  if (!forums.length) return [];

  const [users, classes, subjects, counts] = await Promise.all([
    getUserProfilesByIds(forums.map((f) => f.creator_id)),
    getClassesByIds(forums.map((f) => f.class_id)),
    getSubjectsByIds(forums.map((f) => f.subject_id)),
    getPostCountsByForumIds(forums.map((f) => f.id)),
  ]);

  let result = forums.map((forum) => formatForum(
    forum,
    users.get(String(forum.creator_id)),
    classes.get(String(forum.class_id)),
    subjects.get(String(forum.subject_id)),
    counts.get(String(forum.id)) || 0,
  ));

  const keyword = String(search || '').trim().toLowerCase();
  if (keyword) {
    result = result.filter((item) => (
      `${item.title} ${item.description} ${item.creatorName} ${item.className} ${item.subjectName}`
        .toLowerCase()
        .includes(keyword)
    ));
  }

  return result;
};

export const assertForumAccess = async (forumId, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const forum = await getForumRow(forumId);

  if (user.role !== 'admin') {
    if (!forum.class_id) {
      throw b7Error(403, 'Forum ini tidak terhubung dengan kelas yang valid.');
    }
    await assertClassAccess(forum.class_id, user);
    if (forum.course_id) await assertCourseInClass(forum.course_id, forum.class_id, user);
  }

  const [creators, classes, subjects] = await Promise.all([
    getUserProfilesByIds([forum.creator_id]),
    getClassesByIds([forum.class_id]),
    getSubjectsByIds([forum.subject_id]),
  ]);

  return formatForum(
    forum,
    creators.get(String(forum.creator_id)),
    classes.get(String(forum.class_id)),
    subjects.get(String(forum.subject_id)),
  );
};

export const getForum = async (forumId, user) => {
  const forum = await assertForumAccess(forumId, user);
  const [counts, isStudentMod] = await Promise.all([
    getPostCountsByForumIds([forumId]),
    user.role === 'student' && forum.classId ? isStudentClassModerator(user.id, forum.classId) : Promise.resolve(false),
  ]);
  const canModerate = user.role === 'admin' || user.role === 'teacher' || isStudentMod;
  return {
    ...forum,
    postCount: counts.get(String(forumId)) || 0,
    isClassModerator: isStudentMod,
    canModerate,
  };
};

export const createForum = async (body, user) => {
  requireAllowedRole(user, ['teacher'], 'Hanya guru yang dapat membuat Forum Diskusi.');

  const title = String(body?.title || '').trim();
  const description = String(body?.description || '').trim();
  const category = String(body?.category || 'Materi Diskusi').trim();
  const classId = body?.classId;
  const subjectId = body?.subjectId || null;
  const courseId = body?.courseId || null;

  if (!title) throw b7Error(400, 'Judul forum wajib diisi.');
  if (title.length > 180) throw b7Error(400, 'Judul forum maksimal 180 karakter.');
  if (description.length > 5000) throw b7Error(400, 'Deskripsi forum maksimal 5000 karakter.');
  if (!VALID_CATEGORIES.includes(category)) {
    throw b7Error(400, 'Kategori forum tidak valid.');
  }
  if (containsInappropriateLanguage(`${title} ${description}`)) {
    throw b7Error(400, 'Judul atau deskripsi forum mengandung kata yang tidak diperbolehkan.');
  }

  const cls = await assertClassModerationAccess(classId, user);

  let verifiedSubjectId = null;
  let verifiedCourseId = null;

  if (courseId) {
    const course = await assertCourseInClass(courseId, cls.id, user);
    verifiedCourseId = course.id;
    verifiedSubjectId = course.subject_id;
  } else if (subjectId) {
    const { data: subject, error: subjectError } = await supabase
      .schema('master')
      .from('subjects')
      .select('id, name')
      .eq('id', subjectId)
      .maybeSingle();
    if (subjectError) throw subjectError;
    if (!subject) throw b7Error(404, 'Mata pelajaran tidak ditemukan.');
    verifiedSubjectId = subject.id;
  }

  const durationMinutes = Number(body?.durationMinutes);
  const discussionEndsAt = Number.isFinite(durationMinutes) && durationMinutes > 0
    ? new Date(Date.now() + durationMinutes * 60 * 1000).toISOString()
    : null;

  const { data, error } = await forumTable()
    .insert({
      class_id: cls.id,
      subject_id: verifiedSubjectId,
      course_id: verifiedCourseId,
      creator_id: user.id,
      title,
      description,
      category,
      status: 'open',
      is_pinned: Boolean(body?.isPinned),
      discussion_ends_at: discussionEndsAt,
    })
    .select(FORUM_COLUMNS)
    .single();
  if (error) throw error;

  if (body?.moderatorUserId) {
    await assignClassModerator(cls.id, body.moderatorUserId, user);
  }

  const [users, subjects] = await Promise.all([
    getUserProfilesByIds([user.id]),
    getSubjectsByIds([verifiedSubjectId]),
  ]);

  return formatForum(
    data,
    users.get(String(user.id)) || user,
    cls,
    subjects.get(String(verifiedSubjectId)),
    0,
  );
};

export const updateForum = async (forumId, body, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student'], 'Anda tidak memiliki izin mengelola forum.');
  const existing = await getForumRow(forumId);

  await assertForumModeratorAccess(existing.class_id, user);
  if (existing.course_id) await assertCourseInClass(existing.course_id, existing.class_id, user);

  // Never allow client payload to change class_id, creator_id, or subject_id across classes.
  const updates = { updated_at: new Date().toISOString() };

  if (Object.hasOwn(body || {}, 'title')) {
    const title = String(body.title || '').trim();
    if (!title || title.length > 180) throw b7Error(400, 'Judul forum wajib diisi dan maksimal 180 karakter.');
    if (containsInappropriateLanguage(title)) throw b7Error(400, 'Judul forum mengandung kata yang tidak diperbolehkan.');
    updates.title = title;
  }

  if (Object.hasOwn(body || {}, 'description')) {
    const description = String(body.description || '').trim();
    if (description.length > 5000) throw b7Error(400, 'Deskripsi forum maksimal 5000 karakter.');
    if (containsInappropriateLanguage(description)) throw b7Error(400, 'Deskripsi mengandung kata yang tidak diperbolehkan.');
    updates.description = description;
  }

  if (Object.hasOwn(body || {}, 'category')) {
    if (!VALID_CATEGORIES.includes(body.category)) throw b7Error(400, 'Kategori forum tidak valid.');
    updates.category = body.category;
  }

  if (Object.hasOwn(body || {}, 'status')) {
    if (!VALID_STATUSES.includes(body.status)) throw b7Error(400, 'Status forum harus open atau closed.');
    updates.status = body.status;
  }

  if (Object.hasOwn(body || {}, 'isPinned')) {
    updates.is_pinned = Boolean(body.isPinned);
  }

  if (Object.hasOwn(body || {}, 'isMuted')) {
    updates.is_muted = Boolean(body.isMuted);
  }

  if (Object.hasOwn(body || {}, 'isPaused')) {
    const nextPaused = Boolean(body.isPaused);
    updates.is_paused = nextPaused;
    if (nextPaused && !existing.is_paused && existing.discussion_ends_at) {
      const rem = Math.max(0, Math.ceil((new Date(existing.discussion_ends_at).getTime() - Date.now()) / 1000));
      updates.remaining_seconds = rem;
      updates.discussion_ends_at = null;
    } else if (!nextPaused && existing.is_paused && existing.remaining_seconds != null) {
      updates.discussion_ends_at = new Date(Date.now() + Number(existing.remaining_seconds) * 1000).toISOString();
      updates.remaining_seconds = null;
    }
  }

  if (Object.hasOwn(body || {}, 'pauseUntil')) {
    updates.pause_until = body.pauseUntil || null;
  }

  if (Object.hasOwn(body || {}, 'durationMinutes')) {
    const mins = Number(body.durationMinutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      updates.discussion_ends_at = null;
      updates.remaining_seconds = null;
    } else {
      updates.discussion_ends_at = new Date(Date.now() + mins * 60 * 1000).toISOString();
      updates.remaining_seconds = null;
      updates.is_paused = false;
      updates.status = 'open';
    }
  }

  if (Object.hasOwn(body || {}, 'discussionEndsAt')) {
    updates.discussion_ends_at = body.discussionEndsAt || null;
  }

  const { data, error } = await forumTable()
    .update(updates)
    .eq('id', forumId)
    .select(FORUM_COLUMNS)
    .single();
  if (error) throw error;

  const [users, classes, subjects, counts] = await Promise.all([
    getUserProfilesByIds([data.creator_id]),
    getClassesByIds([data.class_id]),
    getSubjectsByIds([data.subject_id]),
    getPostCountsByForumIds([data.id]),
  ]);

  return formatForum(
    data,
    users.get(String(data.creator_id)),
    classes.get(String(data.class_id)),
    subjects.get(String(data.subject_id)),
    counts.get(String(data.id)) || 0,
  );
};

export const deleteForum = async (forumId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru kelas terkait atau admin yang dapat menghapus forum.');
  const existing = await getForumRow(forumId);
  await assertClassModerationAccess(existing.class_id, user);
  if (existing.course_id) await assertCourseInClass(existing.course_id, existing.class_id, user);

  const { error: postsErr } = await postTable().delete().eq('forum_id', forumId);
  if (postsErr) throw postsErr;

  const { error } = await forumTable().delete().eq('id', forumId);
  if (error) throw error;

  return { id: forumId, classId: existing.class_id };
};

const getReactionsByPostIds = async (postIds = [], currentUserId = null) => {
  const uniqueIds = [...new Set(postIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await reactionTable()
    .select('post_id, user_id, emoji')
    .in('post_id', uniqueIds);
  if (error) throw error;

  const grouped = new Map();
  (data || []).forEach((row) => {
    const pid = String(row.post_id);
    const byEmoji = grouped.get(pid) || new Map();
    const entry = byEmoji.get(row.emoji) || { emoji: row.emoji, count: 0, userIds: [] };
    entry.count += 1;
    entry.userIds.push(String(row.user_id));
    byEmoji.set(row.emoji, entry);
    grouped.set(pid, byEmoji);
  });

  const result = new Map();
  grouped.forEach((byEmoji, pid) => {
    result.set(
      pid,
      [...byEmoji.values()].map((item) => ({
        emoji: item.emoji,
        count: item.count,
        reactedByMe: currentUserId ? item.userIds.includes(String(currentUserId)) : false,
        userIds: item.userIds,
      })),
    );
  });
  return result;
};

export const toggleForumPostReaction = async (forumId, postId, emojiInput, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  await assertForumAccess(forumId, user);

  const emoji = String(emojiInput || '').trim();
  if (!emoji || emoji.length > 16) {
    throw b7Error(400, 'Emoji reaction tidak valid.');
  }

  const { data: post, error: pErr } = await postTable()
    .select('id, forum_id')
    .eq('id', postId)
    .eq('forum_id', forumId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!post) throw b7Error(404, 'Postingan forum tidak ditemukan.');

  const { data: existing, error: eErr } = await reactionTable()
    .select('id')
    .eq('post_id', postId)
    .eq('user_id', user.id)
    .eq('emoji', emoji)
    .maybeSingle();
  if (eErr) throw eErr;

  if (existing) {
    const { error: delErr } = await reactionTable().delete().eq('id', existing.id);
    if (delErr) throw delErr;
  } else {
    const { error: insErr } = await reactionTable().insert({
      post_id: postId,
      user_id: user.id,
      emoji,
    });
    if (insErr) throw insErr;
  }

  const reactionsMap = await getReactionsByPostIds([postId], user.id);
  return {
    forumId,
    postId,
    reactions: reactionsMap.get(String(postId)) || [],
  };
};

export const listForumPosts = async (forumId, user, { limit = 200, offset = 0 } = {}) => {
  await assertForumAccess(forumId, user);
  const safeLimit = Math.min(Math.max(Number(limit) || 200, 1), 500);
  const safeOffset = Math.max(Number(offset) || 0, 0);

  const { data, error } = await postTable()
    .select(POST_COLUMNS)
    .eq('forum_id', forumId)
    .order('created_at', { ascending: true })
    .range(safeOffset, safeOffset + safeLimit - 1);
  if (error) throw error;

  const posts = data || [];
  const [users, reactionsMap] = await Promise.all([
    getUserProfilesByIds(posts.map((p) => p.user_id)),
    getReactionsByPostIds(posts.map((p) => p.id), user.id),
  ]);

  return posts.map((post) => ({
    ...formatPost(post, users.get(String(post.user_id))),
    reactions: reactionsMap.get(String(post.id)) || [],
  }));
};

export const createForumPost = async (forumId, body, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const forum = await assertForumAccess(forumId, user);

  const now = Date.now();
  const endsAtMs = forum.discussionEndsAt ? new Date(forum.discussionEndsAt).getTime() : null;
  if (forum.status === 'closed' || (endsAtMs && Number.isFinite(endsAtMs) && now >= endsAtMs)) {
    throw b7Error(409, 'Forum diskusi ini telah berakhir atau ditutup.');
  }

  const isPrivileged =
    user.role === 'admin'
    || user.role === 'teacher'
    || (user.role === 'student' && forum.classId && (await isStudentClassModerator(user.id, forum.classId)));

  const pauseUntilMs = forum.pauseUntil ? new Date(forum.pauseUntil).getTime() : null;
  const isPauseActive = forum.isPaused && (!pauseUntilMs || (Number.isFinite(pauseUntilMs) && now < pauseUntilMs));
  if (isPauseActive && !isPrivileged) {
    throw b7Error(409, 'Diskusi sedang dijeda sementara oleh guru/moderator.');
  }

  if (forum.isMuted && !isPrivileged) {
    throw b7Error(403, 'Semua siswa sedang di-mute. Hanya guru dan moderator yang dapat mengirim pesan.');
  }

  const content = String(body?.content || '').trim();
  if (!content || content.length > 2000) {
    throw b7Error(400, 'Pesan wajib diisi dan maksimal 2000 karakter.');
  }
  if (containsInappropriateLanguage(content)) {
    throw b7Error(400, 'Pesan mengandung kata yang tidak diperbolehkan.');
  }

  const parentPostId = body?.parentPostId || null;
  if (parentPostId) {
    const { data: parent, error } = await postTable()
      .select('id, forum_id')
      .eq('id', parentPostId)
      .maybeSingle();
    if (error) throw error;
    if (!parent || String(parent.forum_id) !== String(forumId)) {
      throw b7Error(400, 'Balasan harus merujuk ke post pada forum yang sama.');
    }
  }

  const { data, error } = await postTable()
    .insert({
      forum_id: forumId,
      user_id: user.id,
      parent_post_id: parentPostId,
      content,
    })
    .select(POST_COLUMNS)
    .single();
  if (error) throw error;

  return formatPost(data, user);
};

export const updateForumPost = async (forumId, postId, body, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const forum = await assertForumAccess(forumId, user);

  const { data: existing, error: findErr } = await postTable()
    .select(POST_COLUMNS)
    .eq('id', postId)
    .eq('forum_id', forumId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!existing) throw b7Error(404, 'Posting tidak ditemukan.');

  if (String(existing.user_id) !== String(user.id)) {
    throw b7Error(403, 'Anda hanya dapat mengubah postingan milik sendiri.');
  }
  if (forum.status === 'closed' && user.role === 'student') {
    throw b7Error(409, 'Forum sudah ditutup; postingan tidak dapat diubah.');
  }

  const content = String(body?.content || '').trim();
  if (!content || content.length > 2000) {
    throw b7Error(400, 'Pesan wajib diisi dan maksimal 2000 karakter.');
  }
  if (containsInappropriateLanguage(content)) {
    throw b7Error(400, 'Pesan mengandung kata yang tidak diperbolehkan.');
  }

  const { data, error } = await postTable()
    .update({ content, updated_at: new Date().toISOString() })
    .eq('id', postId)
    .eq('forum_id', forumId)
    .select(POST_COLUMNS)
    .single();
  if (error) throw error;

  return formatPost(data, user);
};

export const deleteForumPost = async (forumId, postId, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student']);
  const forum = await assertForumAccess(forumId, user);

  const { data: existing, error: findErr } = await postTable()
    .select(POST_COLUMNS)
    .eq('id', postId)
    .eq('forum_id', forumId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!existing) throw b7Error(404, 'Posting tidak ditemukan.');

  const isOwner = String(existing.user_id) === String(user.id);
  const canModerate = user.role === 'admin' || user.role === 'teacher';

  if (!isOwner && !canModerate) {
    throw b7Error(403, 'Anda hanya dapat menghapus postingan milik sendiri.');
  }

  if (canModerate && !isOwner && forum.classId) {
    await assertClassModerationAccess(forum.classId, user);
  }

  // Detach child replies before deleting so parent_post_id FK never blocks deletion.
  const { error: detachErr } = await postTable()
    .update({ parent_post_id: null })
    .eq('forum_id', forumId)
    .eq('parent_post_id', postId);
  if (detachErr) throw detachErr;

  const { error } = await postTable()
    .delete()
    .eq('id', postId)
    .eq('forum_id', forumId);
  if (error) throw error;

  return { id: postId, forumId };
};

export const getClassModerators = async (classId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru atau admin yang dapat mengelola moderator kelas.');
  return listClassStudentsWithModeratorStatus(classId, user);
};

export const assignModerator = async (classId, studentUserId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru atau admin yang dapat menunjuk moderator.');
  return assignClassModerator(classId, studentUserId, user);
};

export const revokeModerator = async (classId, studentUserId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru atau admin yang dapat mencabut moderator.');
  return revokeClassModerator(classId, studentUserId, user);
};

export const getForumActivity = async (forumId, user) => {
  requireAllowedRole(user, ['admin', 'teacher'], 'Hanya guru atau admin yang dapat melihat rekap keaktifan siswa.');
  const forum = await getForumRow(forumId);
  if (!forum.class_id) {
    throw b7Error(400, 'Forum ini tidak terhubung dengan kelas yang valid.');
  }
  await assertClassModerationAccess(forum.class_id, user);
  if (forum.course_id) await assertCourseInClass(forum.course_id, forum.class_id, user);

  const [{ data: students, error: sErr }, { data: posts, error: pErr }] = await Promise.all([
    supabase
      .schema('master')
      .from('students')
      .select('id, user_id, name, nis')
      .eq('class_id', forum.class_id)
      .order('name', { ascending: true }),
    postTable()
      .select('id, user_id, parent_post_id, content, created_at')
      .eq('forum_id', forumId),
  ]);
  if (sErr) throw sErr;
  if (pErr) throw pErr;

  const statsByUser = new Map();
  (posts || []).forEach((post) => {
    const uid = String(post.user_id);
    const current = statsByUser.get(uid) || {
      questionsCount: 0,
      answersCount: 0,
      totalPosts: 0,
      lastActiveAt: null,
    };
    const isReply = Boolean(post.parent_post_id);
    if (isReply) {
      current.answersCount += 1;
    } else {
      current.questionsCount += 1;
    }
    current.totalPosts += 1;
    if (!current.lastActiveAt || new Date(post.created_at) > new Date(current.lastActiveAt)) {
      current.lastActiveAt = post.created_at;
    }
    statsByUser.set(uid, current);
  });

  const rawActivities = (students || [])
    .filter((s) => s.user_id)
    .map((s) => {
      const st = statsByUser.get(String(s.user_id)) || {
        questionsCount: 0,
        answersCount: 0,
        totalPosts: 0,
        lastActiveAt: null,
      };
      let activityLevel = 'Belum Berpartisipasi';
      if (st.totalPosts >= 4) activityLevel = 'Sangat Aktif';
      else if (st.totalPosts >= 1) activityLevel = 'Aktif';

      return {
        studentId: s.id,
        userId: s.user_id,
        name: s.name || 'Siswa',
        nis: s.nis || '',
        questionsCount: st.questionsCount,
        answersCount: st.answersCount,
        totalPosts: st.totalPosts,
        lastActiveAt: st.lastActiveAt,
        activityLevel,
      };
    })
    .sort((a, b) => b.totalPosts - a.totalPosts || a.name.localeCompare(b.name));

  const participatedCount = rawActivities.filter((s) => s.totalPosts > 0).length;
  const totalStudentPosts = rawActivities.reduce((sum, s) => sum + s.totalPosts, 0);
  const studentActivities = rawActivities.map((s) => ({
    ...s,
    activityPercentage: totalStudentPosts > 0 ? Math.round((s.totalPosts / totalStudentPosts) * 100) : 0,
  }));
  const participationPercentage = studentActivities.length > 0
    ? Math.round((participatedCount / studentActivities.length) * 100)
    : 0;

  return {
    forumId,
    classId: forum.class_id,
    summary: {
      totalStudents: studentActivities.length,
      participatedCount,
      participationPercentage,
      totalStudentPosts,
    },
    students: studentActivities,
  };
};
