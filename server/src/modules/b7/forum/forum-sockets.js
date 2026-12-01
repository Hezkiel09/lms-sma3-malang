import { supabase } from '../../../config/supabase.js';
import { assertForumAccess } from './forum-service.js';

const allowedSocketRoles = ['admin', 'teacher', 'student', 'parent'];

export const attachB7SocketAuth = (io) => {
  io.use(async (socket, next) => {
    if (socket.data.b7User) return next();

    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Autentikasi diperlukan.'));

      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (error || !user) return next(new Error('Token tidak valid atau kadaluwarsa.'));

      const { data: profile, error: profileError } = await supabase
        .schema('master')
        .from('users')
        .select('id, name, role')
        .eq('id', user.id)
        .maybeSingle();

      if (profileError || !profile || !allowedSocketRoles.includes(profile.role)) {
        return next(new Error('Role tidak memiliki akses.'));
      }

      socket.data.b7User = { id: user.id, name: profile.name, role: profile.role };
      return next();
    } catch (error) {
      return next(new Error(error.message || 'Autentikasi gagal.'));
    }
  });
};

export const registerForumSockets = (io) => {
  attachB7SocketAuth(io);

  io.on('connection', (socket) => {
    socket.on('forum:join', async ({ forumId } = {}) => {
      try {
        if (!forumId) throw new Error('Forum wajib ditentukan.');
        await assertForumAccess(forumId, socket.data.b7User);
        socket.join(`forum:${forumId}`);
        socket.emit('forum:joined', { forumId });
      } catch (error) {
        socket.emit('forum:error', {
          message: error.statusCode === 404 ? 'Forum tidak ditemukan.' : error.message,
        });
      }
    });

    socket.on('forum:leave', ({ forumId } = {}) => {
      if (forumId) socket.leave(`forum:${forumId}`);
    });
  });
};
