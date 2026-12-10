import { Router } from 'express';
import { authenticateUser, requireRole } from '../../../middleware/authMiddleware.js';
import * as forumController from './forum-controller.js';

export const createForumRouter = (io) => {
  const router = Router();
  router.use(authenticateUser, requireRole(['admin', 'teacher', 'student']));
  router.use((req, _res, next) => { req.forumIo = io; next(); });

  router.get('/classes', forumController.getClasses);
  router.get('/classes/:classId/moderators', forumController.getClassModerators);
  router.post('/classes/:classId/moderators', forumController.assignModerator);
  router.delete('/classes/:classId/moderators/:userId', forumController.revokeModerator);
  router.get('/subjects', forumController.getSubjects);
  router.get('/', forumController.getForums);
  router.post('/', forumController.createForum);
  router.get('/:forumId', forumController.getForum);
  router.get('/:forumId/activity', forumController.getForumActivity);
  router.patch('/:forumId', forumController.updateForum);
  router.delete('/:forumId', forumController.deleteForum);
  router.get('/:forumId/posts', forumController.getPosts);
  router.post('/:forumId/posts', forumController.createPost);
  router.patch('/:forumId/posts/:postId', forumController.updatePost);
  router.delete('/:forumId/posts/:postId', forumController.deletePost);
  router.post('/:forumId/posts/:postId/reactions', forumController.togglePostReaction);
  return router;
};
