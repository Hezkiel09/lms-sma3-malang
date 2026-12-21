import { supabaseAdmin as supabase } from '../../../config/supabase.js';
import {
  b7Error,
  requireAllowedRole,
  getTeacherRecord,
  getStudentRecord,
  getParentRecord,
  getTeacherClassIds,
  getAccessibleClassesWithSubjects,
  assertClassAccess,
  assertClassModerationAccess,
  assertDirectChatAllowed,
  getUserProfilesByIds,
  getClassesByIds,
  getSubjectsByIds,
} from '../b7-access.service.js';
import { containsInappropriateLanguage } from '../forum/profanity-filter.js';
import { notifyChatMessage } from '../../b8/notification.service.js';

const convTable = () => supabase.schema('public').from('b7_chat_conversations');
const partTable = () => supabase.schema('public').from('b7_chat_participants');
const msgTable = () => supabase.schema('public').from('b7_chat_messages');
const msgReactionTable = () => supabase.schema('public').from('b7_chat_message_reactions');

const CONV_COLUMNS = 'id, type, class_id, direct_key, title, created_by, created_at, updated_at';
const MSG_COLUMNS = 'id, conversation_id, sender_id, content, created_at, updated_at';

const buildDirectKey = (userIdA, userIdB) => [String(userIdA), String(userIdB)].sort().join(':');

const formatMessage = (msg, sender) => ({
  id: msg.id,
  conversationId: msg.conversation_id,
  senderId: msg.sender_id,
  content: msg.content,
  createdAt: msg.created_at,
  updatedAt: msg.updated_at || null,
  senderName: sender?.name || 'Pengguna',
  senderRole: sender?.role || '',
});

const getConversationRow = async (conversationId) => {
  const { data, error } = await convTable()
    .select(CONV_COLUMNS)
    .eq('id', conversationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw b7Error(404, 'Percakapan tidak ditemukan.');
  return data;
};

const ensureParticipants = async (conversationId, userIds = []) => {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  if (!unique.length) return;

  const { error } = await partTable().upsert(
    unique.map((userId) => ({ conversation_id: conversationId, user_id: userId })),
    { onConflict: 'conversation_id,user_id', ignoreDuplicates: true },
  );
  if (error) throw error;
};

const markConversationRead = async (conversationId, userId) => {
  const now = new Date().toISOString();
  const { error } = await partTable().upsert(
    { conversation_id: conversationId, user_id: userId, last_read_at: now },
    { onConflict: 'conversation_id,user_id' },
  );
  if (error) throw error;
};

/**
 * Verifies user is allowed to access conversationId using BOTH membership and live master.* relations.
 */
export const assertConversationAccess = async (conversationId, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student', 'parent']);
  const conv = await getConversationRow(conversationId);

  if (conv.type === 'class') {
    if (user.role === 'parent') {
      throw b7Error(403, 'Orang tua tidak memiliki akses ke chat grup kelas.');
    }
    const cls = await assertClassAccess(conv.class_id, user);
    return { conv, cls, partner: null };
  }

  if (conv.type === 'direct') {
    const { data: participants, error } = await partTable()
      .select('user_id, last_read_at')
      .eq('conversation_id', conversationId);
    if (error) throw error;

    const isParticipant = (participants || []).some((p) => String(p.user_id) === String(user.id));
    if (!isParticipant) {
      throw b7Error(403, 'Anda tidak memiliki izin mengakses percakapan ini.');
    }

    const otherPart = (participants || []).find((p) => String(p.user_id) !== String(user.id));
    if (!otherPart) {
      throw b7Error(404, 'Lawan bicara percakapan tidak ditemukan.');
    }

    const usersMap = await getUserProfilesByIds([otherPart.user_id]);
    const partner = usersMap.get(String(otherPart.user_id));
    if (!partner) {
      throw b7Error(404, 'Akun lawan bicara tidak ditemukan.');
    }

    // Re-validate live relation unless one side is admin in an existing admin thread.
    if (user.role !== 'admin' && partner.role !== 'admin') {
      await assertDirectChatAllowed(user, partner.id);
    }

    return { conv, cls: null, partner };
  }

  throw b7Error(403, 'Tipe percakapan tidak valid.');
};

const getLatestMessagesAndUnread = async (conversationIds = [], userId) => {
  if (!conversationIds.length) {
    return { lastMessageByConv: new Map(), unreadByConv: new Map() };
  }

  const [partRes, msgRes] = await Promise.all([
    partTable().select('conversation_id, last_read_at').eq('user_id', userId).in('conversation_id', conversationIds),
    msgTable()
      .select('id, conversation_id, sender_id, content, created_at')
      .in('conversation_id', conversationIds)
      .order('created_at', { ascending: false })
      .limit(Math.min(conversationIds.length * 40, 1000)),
  ]);

  if (partRes.error) throw partRes.error;
  if (msgRes.error) throw msgRes.error;

  const readMap = new Map(
    (partRes.data || []).map((p) => [String(p.conversation_id), p.last_read_at ? new Date(p.last_read_at).getTime() : 0]),
  );

  const lastMessageByConv = new Map();
  const unreadByConv = new Map();

  (msgRes.data || []).forEach((msg) => {
    const key = String(msg.conversation_id);
    if (!lastMessageByConv.has(key)) {
      lastMessageByConv.set(key, msg);
    }
    if (String(msg.sender_id) !== String(userId)) {
      const lastReadMs = readMap.get(key) || 0;
      const msgMs = new Date(msg.created_at).getTime();
      if (msgMs > lastReadMs) {
        unreadByConv.set(key, (unreadByConv.get(key) || 0) + 1);
      }
    }
  });

  return { lastMessageByConv, unreadByConv };
};

/**
 * Returns contacts permitted by role + class/parent-teacher relations.
 */
const listDirectContactsForUser = async (user) => {
  if (user.role === 'student') {
    const student = await getStudentRecord(user.id);
    if (!student?.class_id) return [];

    const [clsRes, coursesRes, schedulesRes] = await Promise.all([
      supabase.schema('master').from('classes').select('id, name, homeroom_teacher_id').eq('id', student.class_id).maybeSingle(),
      supabase.schema('master').from('courses').select('teacher_id, subject_id').eq('class_id', student.class_id),
      supabase.schema('master').from('schedules').select('teacher_id, subject_id').eq('class_id', student.class_id),
    ]);
    if (clsRes.error) throw clsRes.error;
    if (coursesRes.error) throw coursesRes.error;
    if (schedulesRes.error) throw schedulesRes.error;

    const subjectIds = [
      ...(coursesRes.data || []).map((c) => c.subject_id),
      ...(schedulesRes.data || []).map((s) => s.subject_id),
    ].filter(Boolean);
    const subjectsMap = await getSubjectsByIds(subjectIds);

    const teacherContext = new Map();
    const addCtx = (teacherId, label) => {
      if (!teacherId) return;
      const key = String(teacherId);
      const existing = teacherContext.get(key) || new Set();
      if (label) existing.add(label);
      teacherContext.set(key, existing);
    };

    if (clsRes.data?.homeroom_teacher_id) addCtx(clsRes.data.homeroom_teacher_id, 'Wali Kelas');
    (coursesRes.data || []).forEach((c) => addCtx(c.teacher_id, subjectsMap.get(String(c.subject_id))?.name));
    (schedulesRes.data || []).forEach((s) => addCtx(s.teacher_id, subjectsMap.get(String(s.subject_id))?.name));

    const teacherIds = [...teacherContext.keys()];
    if (!teacherIds.length) return [];

    const { data: teachers, error: tErr } = await supabase
      .schema('master')
      .from('teachers')
      .select('id, user_id, name, nip')
      .in('id', teacherIds)
      .order('name', { ascending: true });
    if (tErr) throw tErr;

    return (teachers || [])
      .filter((t) => t.user_id && String(t.user_id) !== String(user.id))
      .map((t) => ({
        userId: t.user_id,
        name: t.name,
        role: 'teacher',
        subtitle: `${clsRes.data?.name || 'Kelas'} · ${[...(teacherContext.get(String(t.id)) || [])].join(', ') || 'Guru'}`,
      }));
  }

  if (user.role === 'parent') {
    const parent = await getParentRecord(user.id);
    if (!parent?.id) return [];

    const { data: children, error: cErr } = await supabase
      .schema('master')
      .from('students')
      .select('id, name, class_id, classes:classes!students_class_id_fkey(id, name, homeroom_teacher_id)')
      .eq('parent_id', parent.id);
    if (cErr) throw cErr;

    const classIds = [...new Set((children || []).map((c) => c.class_id).filter(Boolean).map(String))];
    if (!classIds.length) return [];

    const [coursesRes, schedulesRes] = await Promise.all([
      supabase.schema('master').from('courses').select('class_id, teacher_id, subject_id').in('class_id', classIds),
      supabase.schema('master').from('schedules').select('class_id, teacher_id, subject_id').in('class_id', classIds),
    ]);
    if (coursesRes.error) throw coursesRes.error;
    if (schedulesRes.error) throw schedulesRes.error;

    const subjectIds = [
      ...(coursesRes.data || []).map((c) => c.subject_id),
      ...(schedulesRes.data || []).map((s) => s.subject_id),
    ].filter(Boolean);
    const subjectsMap = await getSubjectsByIds(subjectIds);

    const teacherNotes = new Map();
    const addNote = (teacherId, note) => {
      if (!teacherId) return;
      const key = String(teacherId);
      const set = teacherNotes.get(key) || new Set();
      if (note) set.add(note);
      teacherNotes.set(key, set);
    };

    (children || []).forEach((child) => {
      if (child.classes?.homeroom_teacher_id) {
        addNote(child.classes.homeroom_teacher_id, `Wali Kelas ${child.classes.name} (${child.name})`);
      }
    });
    (coursesRes.data || []).forEach((c) => addNote(c.teacher_id, subjectsMap.get(String(c.subject_id))?.name));
    (schedulesRes.data || []).forEach((s) => addNote(s.teacher_id, subjectsMap.get(String(s.subject_id))?.name));

    const teacherIds = [...teacherNotes.keys()];
    if (!teacherIds.length) return [];

    const { data: teachers, error: tErr } = await supabase
      .schema('master')
      .from('teachers')
      .select('id, user_id, name')
      .in('id', teacherIds)
      .order('name', { ascending: true });
    if (tErr) throw tErr;

    return (teachers || [])
      .filter((t) => t.user_id && String(t.user_id) !== String(user.id))
      .map((t) => ({
        userId: t.user_id,
        name: t.name,
        role: 'teacher',
        subtitle: [...(teacherNotes.get(String(t.id)) || [])].slice(0, 3).join(' · ') || 'Guru',
      }));
  }

  if (user.role === 'teacher') {
    const teacher = await getTeacherRecord(user.id);
    if (!teacher?.id) return [];

    const classIds = await getTeacherClassIds(teacher.id);
    if (!classIds.length) return [];

    const [classesMap, studentsRes] = await Promise.all([
      getClassesByIds(classIds),
      supabase
        .schema('master')
        .from('students')
        .select('id, user_id, name, nis, class_id, parent_id')
        .in('class_id', classIds)
        .order('name', { ascending: true }),
    ]);
    if (studentsRes.error) throw studentsRes.error;

    const students = studentsRes.data || [];
    const parentIds = [...new Set(students.map((s) => s.parent_id).filter(Boolean).map(String))];

    const parentChildrenMap = new Map();
    students.forEach((s) => {
      if (!s.parent_id) return;
      const key = String(s.parent_id);
      const arr = parentChildrenMap.get(key) || [];
      const clsName = classesMap.get(String(s.class_id))?.name || '';
      const studentLabel = clsName
        ? `${s.name} (${clsName}${s.nis ? `, NIS ${s.nis}` : ''})`
        : `${s.name}${s.nis ? ` (NIS ${s.nis})` : ''}`;
      arr.push(studentLabel);
      parentChildrenMap.set(key, arr);
    });

    let parents = [];
    if (parentIds.length) {
      const { data: parentData, error: pErr } = await supabase
        .schema('master')
        .from('parents')
        .select('id, user_id, name')
        .in('id', parentIds)
        .order('name', { ascending: true });
      if (pErr) throw pErr;
      parents = parentData || [];
    }

    const studentContacts = students
      .filter((s) => s.user_id && String(s.user_id) !== String(user.id))
      .map((s) => ({
        userId: s.user_id,
        name: s.name,
        role: 'student',
        subtitle: `Siswa · ${classesMap.get(String(s.class_id))?.name || 'Kelas'} (NIS ${s.nis || '-'})`,
      }));

    const parentContacts = parents
      .filter((p) => p.user_id && String(p.user_id) !== String(user.id))
      .map((p) => ({
        userId: p.user_id,
        name: p.name,
        role: 'parent',
        subtitle: `Wali dari ${(parentChildrenMap.get(String(p.id)) || []).join(', ') || 'Siswa'}`,
      }));

    return [...studentContacts, ...parentContacts];
  }

  // Admin: teachers, students, parents (up to 200 each)
  const { data: users, error } = await supabase
    .schema('master')
    .from('users')
    .select('id, name, role')
    .in('role', ['teacher', 'student', 'parent'])
    .neq('id', user.id)
    .order('name', { ascending: true })
    .limit(200);
  if (error) throw error;

  const roleLabels = { teacher: 'Guru', student: 'Siswa', parent: 'Orang Tua' };
  return (users || []).map((u) => ({
    userId: u.id,
    name: u.name,
    role: u.role,
    subtitle: roleLabels[u.role] || u.role,
  }));
};

export const getChatOverview = async (user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student', 'parent']);

  const [accessibleClasses, directContacts, participantRowsRes] = await Promise.all([
    user.role === 'parent' ? Promise.resolve([]) : getAccessibleClassesWithSubjects(user),
    listDirectContactsForUser(user),
    partTable().select('conversation_id').eq('user_id', user.id),
  ]);
  if (participantRowsRes.error) throw participantRowsRes.error;

  const classIds = accessibleClasses.map((c) => c.id);
  const participantConvIds = (participantRowsRes.data || []).map((p) => p.conversation_id);

  // Fetch existing class conversations + direct conversations the user participates in.
  const [classConvRes, directConvRes] = await Promise.all([
    classIds.length
      ? convTable().select(CONV_COLUMNS).eq('type', 'class').in('class_id', classIds)
      : Promise.resolve({ data: [], error: null }),
    participantConvIds.length
      ? convTable().select(CONV_COLUMNS).eq('type', 'direct').in('id', participantConvIds).order('updated_at', { ascending: false })
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (classConvRes.error) throw classConvRes.error;
  if (directConvRes.error) throw directConvRes.error;

  const classConvs = classConvRes.data || [];
  const rawDirectConvs = directConvRes.data || [];
  const allConvIds = [...classConvs.map((c) => c.id), ...rawDirectConvs.map((c) => c.id)];

  const { lastMessageByConv, unreadByConv } = await getLatestMessagesAndUnread(allConvIds, user.id);

  // Resolve partner info for direct conversations and verify live relation still holds.
  let directConversations = [];
  if (rawDirectConvs.length) {
    const directIds = rawDirectConvs.map((c) => c.id);
    const { data: allParts, error: allPartsErr } = await partTable()
      .select('conversation_id, user_id')
      .in('conversation_id', directIds);
    if (allPartsErr) throw allPartsErr;

    const otherUserIds = (allParts || [])
      .filter((p) => String(p.user_id) !== String(user.id))
      .map((p) => p.user_id);
    const partnerProfiles = await getUserProfilesByIds(otherUserIds);
    const allowedContactIds = new Set(directContacts.map((c) => String(c.userId)));

    directConversations = rawDirectConvs
      .map((conv) => {
        const otherPart = (allParts || []).find(
          (p) => String(p.conversation_id) === String(conv.id) && String(p.user_id) !== String(user.id),
        );
        const partner = otherPart ? partnerProfiles.get(String(otherPart.user_id)) : null;
        if (!partner) return null;

        const isStillAllowed = user.role === 'admin'
          || partner.role === 'admin'
          || allowedContactIds.has(String(partner.id));
        if (!isStillAllowed) return null;

        const lastMsg = lastMessageByConv.get(String(conv.id));
        return {
          id: conv.id,
          type: 'direct',
          title: partner.name,
          partnerId: partner.id,
          partnerRole: partner.role,
          updatedAt: conv.updated_at,
          unreadCount: unreadByConv.get(String(conv.id)) || 0,
          lastMessage: lastMsg ? {
            content: lastMsg.content,
            createdAt: lastMsg.created_at,
            senderId: lastMsg.sender_id,
          } : null,
        };
      })
      .filter(Boolean);
  }

  const classConvByClassId = new Map(classConvs.map((c) => [String(c.class_id), c]));
  const classRooms = accessibleClasses.map((cls) => {
    const existingConv = classConvByClassId.get(String(cls.id));
    const lastMsg = existingConv ? lastMessageByConv.get(String(existingConv.id)) : null;
    return {
      classId: cls.id,
      className: cls.name,
      level: cls.level,
      major: cls.major,
      conversationId: existingConv?.id || null,
      unreadCount: existingConv ? (unreadByConv.get(String(existingConv.id)) || 0) : 0,
      lastMessage: lastMsg ? {
        content: lastMsg.content,
        createdAt: lastMsg.created_at,
        senderId: lastMsg.sender_id,
      } : null,
    };
  });

  return {
    classRooms,
    directConversations,
    directContacts,
  };
};

export const openClassConversation = async (classId, user) => {
  requireAllowedRole(user, ['admin', 'teacher', 'student'], 'Orang tua tidak memiliki akses ke chat grup kelas.');
  const cls = await assertClassAccess(classId, user);

  const { data: existing, error: findErr } = await convTable()
    .select(CONV_COLUMNS)
    .eq('type', 'class')
    .eq('class_id', cls.id)
    .maybeSingle();
  if (findErr) throw findErr;

  let conv = existing;
  if (!conv) {
    const { data: created, error: createErr } = await convTable()
      .insert({
        type: 'class',
        class_id: cls.id,
        title: `Grup Kelas ${cls.name}`,
        created_by: user.id,
      })
      .select(CONV_COLUMNS)
      .single();

    if (createErr) {
      // Handle race condition on unique index gracefully
      const { data: retry, error: retryErr } = await convTable()
        .select(CONV_COLUMNS)
        .eq('type', 'class')
        .eq('class_id', cls.id)
        .maybeSingle();
      if (retryErr || !retry) throw createErr;
      conv = retry;
    } else {
      conv = created;
    }
  }

  await ensureParticipants(conv.id, [user.id]);
  return {
    id: conv.id,
    type: 'class',
    classId: cls.id,
    className: cls.name,
    title: conv.title || `Grup Kelas ${cls.name}`,
    updatedAt: conv.updated_at,
  };
};

export const openDirectConversation = async (targetUserId, user) => {
  const targetUser = await assertDirectChatAllowed(user, targetUserId);
  const directKey = buildDirectKey(user.id, targetUser.id);

  const { data: existing, error: findErr } = await convTable()
    .select(CONV_COLUMNS)
    .eq('type', 'direct')
    .eq('direct_key', directKey)
    .maybeSingle();
  if (findErr) throw findErr;

  let conv = existing;
  if (!conv) {
    const { data: created, error: createErr } = await convTable()
      .insert({
        type: 'direct',
        direct_key: directKey,
        created_by: user.id,
      })
      .select(CONV_COLUMNS)
      .single();

    if (createErr) {
      const { data: retry, error: retryErr } = await convTable()
        .select(CONV_COLUMNS)
        .eq('type', 'direct')
        .eq('direct_key', directKey)
        .maybeSingle();
      if (retryErr || !retry) throw createErr;
      conv = retry;
    } else {
      conv = created;
    }
  }

  await ensureParticipants(conv.id, [user.id, targetUser.id]);
  return {
    id: conv.id,
    type: 'direct',
    title: targetUser.name,
    partnerId: targetUser.id,
    partnerRole: targetUser.role,
    updatedAt: conv.updated_at,
  };
};

const getReactionsByMessageIds = async (messageIds = [], currentUserId = null) => {
  const uniqueIds = [...new Set(messageIds.filter(Boolean).map(String))];
  if (!uniqueIds.length) return new Map();

  const { data, error } = await msgReactionTable()
    .select('message_id, user_id, emoji')
    .in('message_id', uniqueIds);
  if (error) throw error;

  const grouped = new Map();
  (data || []).forEach((row) => {
    const mid = String(row.message_id);
    const byEmoji = grouped.get(mid) || new Map();
    const entry = byEmoji.get(row.emoji) || { emoji: row.emoji, count: 0, userIds: [] };
    entry.count += 1;
    entry.userIds.push(String(row.user_id));
    byEmoji.set(row.emoji, entry);
    grouped.set(mid, byEmoji);
  });

  const result = new Map();
  grouped.forEach((byEmoji, mid) => {
    result.set(
      mid,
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

export const toggleChatMessageReaction = async (conversationId, messageId, emojiInput, user) => {
  await assertConversationAccess(conversationId, user);

  const emoji = String(emojiInput || '').trim();
  if (!emoji || emoji.length > 16) {
    throw b7Error(400, 'Emoji reaction tidak valid.');
  }

  const { data: msg, error: mErr } = await msgTable()
    .select('id, conversation_id')
    .eq('id', messageId)
    .eq('conversation_id', conversationId)
    .maybeSingle();
  if (mErr) throw mErr;
  if (!msg) throw b7Error(404, 'Pesan tidak ditemukan.');

  const { data: existing, error: eErr } = await msgReactionTable()
    .select('id')
    .eq('message_id', messageId)
    .eq('user_id', user.id)
    .eq('emoji', emoji)
    .maybeSingle();
  if (eErr) throw eErr;

  if (existing) {
    const { error: delErr } = await msgReactionTable().delete().eq('id', existing.id);
    if (delErr) throw delErr;
  } else {
    const { error: insErr } = await msgReactionTable().insert({
      message_id: messageId,
      user_id: user.id,
      emoji,
    });
    if (insErr) throw insErr;
  }

  const reactionsMap = await getReactionsByMessageIds([messageId], user.id);
  return {
    conversationId,
    messageId,
    reactions: reactionsMap.get(String(messageId)) || [],
  };
};

export const listMessages = async (conversationId, user, { limit = 100 } = {}) => {
  const { conv, cls, partner } = await assertConversationAccess(conversationId, user);
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 300);

  const { data, error } = await msgTable()
    .select(MSG_COLUMNS)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: false })
    .limit(safeLimit);
  if (error) throw error;

  const messages = (data || []).reverse();
  const [users, reactionsMap] = await Promise.all([
    getUserProfilesByIds(messages.map((m) => m.sender_id)),
    getReactionsByMessageIds(messages.map((m) => m.id), user.id),
  ]);

  await markConversationRead(conversationId, user.id);

  return {
    conversation: {
      id: conv.id,
      type: conv.type,
      classId: conv.class_id,
      className: cls?.name || null,
      title: conv.type === 'class' ? (conv.title || `Grup Kelas ${cls?.name || ''}`) : (partner?.name || 'Chat'),
      partnerId: partner?.id || null,
      partnerRole: partner?.role || null,
    },
    messages: messages.map((msg) => ({
      ...formatMessage(msg, users.get(String(msg.sender_id))),
      reactions: reactionsMap.get(String(msg.id)) || [],
    })),
  };
};

export const sendMessage = async (conversationId, body, user) => {
  const { conv, partner } = await assertConversationAccess(conversationId, user);

  const content = String(body?.content || '').trim();
  if (!content || content.length > 2000) {
    throw b7Error(400, 'Pesan wajib diisi dan maksimal 2000 karakter.');
  }
  if (containsInappropriateLanguage(content)) {
    throw b7Error(400, 'Pesan mengandung kata yang tidak diperbolehkan.');
  }

  const now = new Date().toISOString();
  const { data, error } = await msgTable()
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content,
    })
    .select(MSG_COLUMNS)
    .single();
  if (error) throw error;

  await Promise.all([
    convTable().update({ updated_at: now }).eq('id', conversationId),
    markConversationRead(conversationId, user.id),
  ]);

  if (conv.type === 'direct' && partner?.id) {
    await notifyChatMessage({
      userId: partner.id,
      conversationId,
      senderId: user.id,
      senderName: user.name || 'Pengguna',
      preview: content,
    });
  }
  return formatMessage(data, user);
};

export const updateMessage = async (conversationId, messageId, body, user) => {
  await assertConversationAccess(conversationId, user);

  const { data: existing, error: findErr } = await msgTable()
    .select(MSG_COLUMNS)
    .eq('id', messageId)
    .eq('conversation_id', conversationId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!existing) throw b7Error(404, 'Pesan tidak ditemukan.');

  if (String(existing.sender_id) !== String(user.id)) {
    throw b7Error(403, 'Anda hanya dapat mengubah pesan milik sendiri.');
  }

  const content = String(body?.content || '').trim();
  if (!content || content.length > 2000) {
    throw b7Error(400, 'Pesan wajib diisi dan maksimal 2000 karakter.');
  }
  if (containsInappropriateLanguage(content)) {
    throw b7Error(400, 'Pesan mengandung kata yang tidak diperbolehkan.');
  }

  const { data, error } = await msgTable()
    .update({ content, updated_at: new Date().toISOString() })
    .eq('id', messageId)
    .eq('conversation_id', conversationId)
    .select(MSG_COLUMNS)
    .single();
  if (error) throw error;

  return formatMessage(data, user);
};

export const deleteMessage = async (conversationId, messageId, user) => {
  const { conv } = await assertConversationAccess(conversationId, user);

  const { data: existing, error: findErr } = await msgTable()
    .select(MSG_COLUMNS)
    .eq('id', messageId)
    .eq('conversation_id', conversationId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!existing) throw b7Error(404, 'Pesan tidak ditemukan.');

  const isOwner = String(existing.sender_id) === String(user.id);
  const canModerateClassChat = conv.type === 'class' && ['admin', 'teacher'].includes(user.role);

  if (!isOwner && user.role !== 'admin' && !canModerateClassChat) {
    throw b7Error(403, 'Anda hanya dapat menghapus pesan milik sendiri.');
  }

  if (canModerateClassChat && !isOwner) {
    await assertClassModerationAccess(conv.class_id, user);
  }

  const { error } = await msgTable()
    .delete()
    .eq('id', messageId)
    .eq('conversation_id', conversationId);
  if (error) throw error;

  return { id: messageId, conversationId };
};
