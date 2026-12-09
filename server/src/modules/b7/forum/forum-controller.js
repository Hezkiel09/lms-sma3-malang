import * as forumService from './forum-service.js';

const sendError = (res, error, fallback) => res.status(error.statusCode || 500).json({
  success: false,
  message: error.statusCode ? error.message : fallback,
  ...(error.statusCode ? {} : { error: error.message }),
});

export const getClasses = async (req, res) => {
  try {
    return res.json({ success: true, data: await forumService.getAccessibleClasses(req.user) });
  } catch (error) { return sendError(res, error, 'Gagal mengambil daftar kelas Forum.'); }
};

export const getSubjects = async (req, res) => {
  try {
    return res.json({ success: true, data: await forumService.getAccessibleSubjects(req.user) });
  } catch (error) { return sendError(res, error, 'Gagal mengambil mata pelajaran Forum.'); }
};

export const getForums = async (req, res) => {
  try {
    const data = await forumService.listForums(req.user, {
      classId: req.query.classId,
      courseId: req.query.courseId,
      subjectId: req.query.subjectId,
      category: req.query.category,
      status: req.query.status,
      search: req.query.search,
    });
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mengambil daftar Forum.'); }
};

export const getForum = async (req, res) => {
  try {
    return res.json({ success: true, data: await forumService.getForum(req.params.forumId, req.user) });
  } catch (error) { return sendError(res, error, 'Gagal mengambil detail Forum.'); }
};

export const createForum = async (req, res) => {
  try {
    const data = await forumService.createForum(req.body, req.user);
    return res.status(201).json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal membuat Forum.'); }
};

export const updateForum = async (req, res) => {
  try {
    const data = await forumService.updateForum(req.params.forumId, req.body, req.user);
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:updated', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memperbarui Forum.'); }
};

export const deleteForum = async (req, res) => {
  try {
    const data = await forumService.deleteForum(req.params.forumId, req.user);
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:deleted', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal menghapus Forum.'); }
};

export const getPosts = async (req, res) => {
  try {
    const data = await forumService.listForumPosts(req.params.forumId, req.user, {
      limit: req.query.limit,
      offset: req.query.offset,
    });
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mengambil posting Forum.'); }
};

export const createPost = async (req, res) => {
  try {
    const data = await forumService.createForumPost(req.params.forumId, req.body, req.user);
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:post-created', data);
    return res.status(201).json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mengirim posting Forum.'); }
};

export const updatePost = async (req, res) => {
  try {
    const data = await forumService.updateForumPost(req.params.forumId, req.params.postId, req.body, req.user);
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:post-updated', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memperbarui posting Forum.'); }
};

export const deletePost = async (req, res) => {
  try {
    const data = await forumService.deleteForumPost(req.params.forumId, req.params.postId, req.user);
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:post-deleted', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal menghapus posting Forum.'); }
};

export const getClassModerators = async (req, res) => {
  try {
    return res.json({ success: true, data: await forumService.getClassModerators(req.params.classId, req.user) });
  } catch (error) { return sendError(res, error, 'Gagal memuat daftar moderator kelas.'); }
};

export const assignModerator = async (req, res) => {
  try {
    const data = await forumService.assignModerator(req.params.classId, req.body?.userId, req.user);
    return res.status(201).json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal menunjuk moderator.'); }
};

export const revokeModerator = async (req, res) => {
  try {
    const data = await forumService.revokeModerator(req.params.classId, req.params.userId, req.user);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mencabut hak moderator.'); }
};

export const getForumActivity = async (req, res) => {
  try {
    const data = await forumService.getForumActivity(req.params.forumId, req.user);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memuat rekap keaktifan siswa.'); }
};

export const togglePostReaction = async (req, res) => {
  try {
    const data = await forumService.toggleForumPostReaction(
      req.params.forumId,
      req.params.postId,
      req.body?.emoji,
      req.user,
    );
    req.forumIo.to(`forum:${req.params.forumId}`).emit('forum:post-reacted', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memperbarui reaction.'); }
};
