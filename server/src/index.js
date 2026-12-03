import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { supabase } from './config/supabase.js';
import b8Routes from './modules/b8/b8.routes.js';
import { dispatchScheduledOpenings } from './modules/b8/attendance.guru.service.js';
import authRouter from './modules/auth/auth.routes.js';
import bankRouter from './modules/b6/routes/question-bank-routes.js';
import quizRouter from './modules/b6/routes/quiz-routes.js';
import importRouter from './modules/b6/routes/question-import-routes.js';
import optionRouter from './modules/b6/routes/question-options-routes.js';
import attemptRouter from './modules/b6/routes/quiz-attempt-routes.js';
import masterRouter from './modules/master/master.routes.js';
import quizQuestionRouter from './modules/b6/routes/quiz-question-routes.js';
import studentAnswerRouter from './modules/b6/routes/student-answer-routes.js';
import { seedAdmin } from './scripts/seedAdmin.js';

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '8mb' }));

app.get('/api/health', async (req, res) => {
  try {
    const { error } = await supabase.schema('master').from('users').select('id').limit(1);
    if (error) throw error;
    return res.status(200).json({ message: 'Server is healthy' });
  } catch (error) {
    return res.status(500).json({ message: 'Server is unhealthy', error: error.message });
  }
});

app.get('/', (req, res) => res.json({ message: 'Server is healthy', data: [] }));

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/master', masterRouter);
// Router B8: Pemantauan Orang Tua & Presensi
app.use('/api/v1/b8', b8Routes);

app.use('/api/v1/banks', bankRouter);
app.use('/api/v1/quizzes', quizRouter);
app.use('/api/v1/imports', importRouter);
app.use('/api/v1/options', optionRouter);
app.use('/api/v1/attempts', attemptRouter);
app.use('/api/v1/academic', quizQuestionRouter);
app.use('/api/v1/academic', studentAnswerRouter);

app.listen(port, async () => {
  console.log(`Server is running on port http://localhost:${port}`);
  try {
    await seedAdmin();
  } catch (error) {
    console.error('Seed admin gagal:', error.message);
  }
});

setInterval(async () => {
  try {
    await dispatchScheduledOpenings();
  } catch (e) {
    console.error('[scheduler]', e.message);
  }
}, 60 * 1000);