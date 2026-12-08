import { attachB7SocketAuth } from '../forum/forum-sockets.js';
import { assertConversationAccess } from './chat-service.js';

export const registerChatSockets = (io) => {
  attachB7SocketAuth(io);

  io.on('connection', (socket) => {
    socket.on('chat:join', async ({ conversationId } = {}) => {
      try {
        if (!conversationId) throw new Error('Percakapan wajib ditentukan.');
        await assertConversationAccess(conversationId, socket.data.b7User);
        socket.join(`chat:${conversationId}`);
        socket.emit('chat:joined', { conversationId });
      } catch (error) {
        socket.emit('chat:error', {
          message: error.statusCode === 404 ? 'Percakapan tidak ditemukan.' : error.message,
        });
      }
    });

    socket.on('chat:leave', ({ conversationId } = {}) => {
      if (conversationId) socket.leave(`chat:${conversationId}`);
    });
  });
};
