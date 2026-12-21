
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { supabase } from './config/supabase.js';
import b8Routes from './modules/b8/b8.routes.js';
import { dispatchScheduledOpenings, dispatchAutomaticReminders } from './modules/b8/attendance.guru.service.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';

import { supabaseAdmin } from './config/supabase.js';
import authRouter from './modules/auth/auth.routes.js';
import b5Routes from './modules/b5/b5.routes.js';
import bankRouter from './modules/b6/bank-soal/question-bank-routes.js';
import quizRouter from './modules/b6/kuis/quiz-routes.js';
import importRouter from './modules/b6/bank-soal/question-import-routes.js';
import optionRouter from './modules/b6/bank-soal/question-options-routes.js';
import attemptRouter from './modules/b6/pengerjaan/quiz-attempt-routes.js';
import masterRouter from './modules/master/master.routes.js';
import quizQuestionRouter from './modules/b6/kuis/quiz-question-routes.js';
import studentAnswerRouter from './modules/b6/pengerjaan/student-answer-routes.js';
import { createForumRouter } from './modules/b7/forum/forum-routes.js';
import { registerForumSockets } from './modules/b7/forum/forum-sockets.js';
import { createChatRouter } from './modules/b7/chat/chat-routes.js';
import { registerChatSockets } from './modules/b7/chat/chat-sockets.js';
import { processExpiredQuizAttempts } from './modules/b6/pengerjaan/attempt-lifecycle.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const port = process.env.PORT || 5000;

const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', async (req, res) => {
  try {
    const { error } = await supabaseAdmin
      .schema('master')
      .from('users')
      .select('id')
      .limit(1);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Server is healthy',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server is unhealthy',
      error: error.message,
    });
  }
});

app.get('/', (req, res) => {
  res.json({ message: 'Server is healthy', data: [] });
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/master', masterRouter);
app.use('/api/v1/b8', b8Routes);
app.use('/api/v1/b5', b5Routes);

app.use('/api/v1/banks', bankRouter);
app.use('/api/v1/quizzes', quizRouter);
app.use('/api/v1/imports', importRouter);
app.use('/api/v1/options', optionRouter);
app.use('/api/v1/attempts', attemptRouter);
app.use('/api/v1/academic', quizQuestionRouter);
app.use('/api/v1/academic', studentAnswerRouter);
app.use('/api/v1/b7/forum', createForumRouter(io));
app.use('/api/v1/b7/chat', createChatRouter(io));

registerForumSockets(io);
registerChatSockets(io);

httpServer.listen(port, () => {
  console.log(`Server is running on port http://localhost:${port}`);
});

setInterval(async () => {
  try {
    await dispatchScheduledOpenings();
  } catch (e) {
    console.error('[scheduler]', e.message);
  }
}, 60 * 1000);

setInterval(async () => {
  try { await dispatchAutomaticReminders(); }
  catch (e) { console.error('[scheduler] pengingat presensi:', e.message); }
}, 60 * 1000);

let quizSchedulerRunning = false;
const runQuizScheduler = async () => {
  if (quizSchedulerRunning) return;
  quizSchedulerRunning = true;
  try {
    await processExpiredQuizAttempts();
  } catch (error) {
    console.error('[quiz scheduler]', error.message);
  } finally {
    quizSchedulerRunning = false;
  }
};
runQuizScheduler();
setInterval(runQuizScheduler, 15 * 1000);
