import { Router } from 'express';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';
import * as chatController from './chat-controller.js';

export const createChatRouter = (io) => {
  const router = Router();
  router.use(authenticateUser, requireRole(['admin', 'teacher', 'student', 'parent']));
  router.use((req, _res, next) => { req.chatIo = io; next(); });

  router.get('/overview', chatController.getOverview);
  router.post('/class/:classId', chatController.openClassChat);
  router.post('/direct', chatController.openDirectChat);
  router.get('/conversations/:conversationId/messages', chatController.getMessages);
  router.post('/conversations/:conversationId/messages', chatController.sendMessage);
  router.patch('/conversations/:conversationId/messages/:messageId', chatController.updateMessage);
  router.delete('/conversations/:conversationId/messages/:messageId', chatController.deleteMessage);
  router.post('/conversations/:conversationId/messages/:messageId/reactions', chatController.toggleMessageReaction);

  return router;
};
