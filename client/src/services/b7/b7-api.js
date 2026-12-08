import { apiFetch } from '../../lib/api';

const forumBase = '/b7/forum';
const chatBase = '/b7/chat';

// --- Forum APIs ---
export const getForumClasses = () => apiFetch(`${forumBase}/classes`);
export const getClassModerators = (classId) => apiFetch(`${forumBase}/classes/${encodeURIComponent(classId)}/moderators`);
export const assignClassModerator = (classId, userId) => apiFetch(`${forumBase}/classes/${encodeURIComponent(classId)}/moderators`, {
  method: 'POST',
  body: JSON.stringify({ userId }),
});
export const revokeClassModerator = (classId, userId) => apiFetch(`${forumBase}/classes/${encodeURIComponent(classId)}/moderators/${encodeURIComponent(userId)}`, {
  method: 'DELETE',
});
export const getForumSubjects = () => apiFetch(`${forumBase}/subjects`);

export const getForums = (params = {}) => {
  const query = new URLSearchParams();
  if (typeof params === 'string') {
    if (params) query.set('subjectId', params);
  } else {
    if (params.classId) query.set('classId', params.classId);
    if (params.courseId) query.set('courseId', params.courseId);
    if (params.subjectId) query.set('subjectId', params.subjectId);
    if (params.category) query.set('category', params.category);
    if (params.status) query.set('status', params.status);
    if (params.search) query.set('search', params.search);
  }
  const qs = query.toString();
  return apiFetch(`${forumBase}${qs ? `?${qs}` : ''}`);
};

export const getForum = (forumId) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}`);
export const getForumActivity = (forumId) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}/activity`);

export const createForum = (payload) => apiFetch(forumBase, {
  method: 'POST',
  body: JSON.stringify(payload),
});

export const updateForum = (forumId, payload) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}`, {
  method: 'PATCH',
  body: JSON.stringify(payload),
});

export const deleteForum = (forumId) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}`, {
  method: 'DELETE',
});

export const getForumPosts = (forumId) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}/posts`);

export const createForumPost = (forumId, payload) => apiFetch(`${forumBase}/${encodeURIComponent(forumId)}/posts`, {
  method: 'POST',
  body: JSON.stringify(payload),
});

export const updateForumPost = (forumId, postId, payload) => apiFetch(
  `${forumBase}/${encodeURIComponent(forumId)}/posts/${encodeURIComponent(postId)}`,
  {
    method: 'PATCH',
    body: JSON.stringify(payload),
  },
);

export const deleteForumPost = (forumId, postId) => apiFetch(
  `${forumBase}/${encodeURIComponent(forumId)}/posts/${encodeURIComponent(postId)}`,
  {
    method: 'DELETE',
  },
);

// --- Chat APIs ---
export const getChatOverview = () => apiFetch(`${chatBase}/overview`);

export const openClassChat = (classId) => apiFetch(`${chatBase}/class/${encodeURIComponent(classId)}`, {
  method: 'POST',
});

export const openDirectChat = (targetUserId) => apiFetch(`${chatBase}/direct`, {
  method: 'POST',
  body: JSON.stringify({ targetUserId }),
});

export const getChatMessages = (conversationId) => apiFetch(
  `${chatBase}/conversations/${encodeURIComponent(conversationId)}/messages`,
);

export const sendChatMessage = (conversationId, content) => apiFetch(
  `${chatBase}/conversations/${encodeURIComponent(conversationId)}/messages`,
  {
    method: 'POST',
    body: JSON.stringify({ content }),
  },
);

export const updateChatMessage = (conversationId, messageId, content) => apiFetch(
  `${chatBase}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
  {
    method: 'PATCH',
    body: JSON.stringify({ content }),
  },
);

export const deleteChatMessage = (conversationId, messageId) => apiFetch(
  `${chatBase}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
  {
    method: 'DELETE',
  },
);

export const toggleForumPostReaction = (forumId, postId, emoji) => apiFetch(
  `${forumBase}/${encodeURIComponent(forumId)}/posts/${encodeURIComponent(postId)}/reactions`,
  {
    method: 'POST',
    body: JSON.stringify({ emoji }),
  },
);

export const toggleChatMessageReaction = (conversationId, messageId, emoji) => apiFetch(
  `${chatBase}/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}/reactions`,
  {
    method: 'POST',
    body: JSON.stringify({ emoji }),
  },
);
