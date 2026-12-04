import * as chatService from './chat-service.js';

const sendError = (res, error, fallback) => res.status(error.statusCode || 500).json({
  success: false,
  message: error.statusCode ? error.message : fallback,
  ...(error.statusCode ? {} : { error: error.message }),
});

export const getOverview = async (req, res) => {
  try {
    return res.json({ success: true, data: await chatService.getChatOverview(req.user) });
  } catch (error) { return sendError(res, error, 'Gagal memuat daftar chat.'); }
};

export const openClassChat = async (req, res) => {
  try {
    const data = await chatService.openClassConversation(req.params.classId, req.user);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal membuka chat kelas.'); }
};

export const openDirectChat = async (req, res) => {
  try {
    const data = await chatService.openDirectConversation(req.body?.targetUserId, req.user);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal membuka chat langsung.'); }
};

export const getMessages = async (req, res) => {
  try {
    const data = await chatService.listMessages(req.params.conversationId, req.user, {
      limit: req.query.limit,
    });
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mengambil riwayat pesan.'); }
};

export const sendMessage = async (req, res) => {
  try {
    const data = await chatService.sendMessage(req.params.conversationId, req.body, req.user);
    req.chatIo.to(`chat:${req.params.conversationId}`).emit('chat:message-created', data);
    return res.status(201).json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal mengirim pesan.'); }
};

export const updateMessage = async (req, res) => {
  try {
    const data = await chatService.updateMessage(
      req.params.conversationId,
      req.params.messageId,
      req.body,
      req.user,
    );
    req.chatIo.to(`chat:${req.params.conversationId}`).emit('chat:message-updated', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memperbarui pesan.'); }
};

export const deleteMessage = async (req, res) => {
  try {
    const data = await chatService.deleteMessage(
      req.params.conversationId,
      req.params.messageId,
      req.user,
    );
    req.chatIo.to(`chat:${req.params.conversationId}`).emit('chat:message-deleted', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal menghapus pesan.'); }
};

export const toggleMessageReaction = async (req, res) => {
  try {
    const data = await chatService.toggleChatMessageReaction(
      req.params.conversationId,
      req.params.messageId,
      req.body?.emoji,
      req.user,
    );
    req.chatIo.to(`chat:${req.params.conversationId}`).emit('chat:message-reacted', data);
    return res.json({ success: true, data });
  } catch (error) { return sendError(res, error, 'Gagal memperbarui reaction pesan.'); }
};
