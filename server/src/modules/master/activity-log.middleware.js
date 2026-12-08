import { recordActivityEvent } from './activity-aggregator.service.js';

const MUTATION_ACTIONS = { POST: 'create', PUT: 'update', PATCH: 'update', DELETE: 'delete' };
const TARGET_LABELS = [
  [/\/users\/teachers/, 'Guru'],
  [/\/users\/students/, 'Siswa'],
  [/\/users\/parents/, 'Orang Tua'],
  [/\/classes/, 'Kelas'],
  [/\/academic\/subjects|\/subjects/, 'Mata Pelajaran'],
  [/\/academic\/years/, 'Tahun Ajaran'],
  [/\/academic\/schedules/, 'Jadwal'],
  [/\/courses/, 'Course'],
];

export const logMasterMutation = (req, res, next) => {
  const action = MUTATION_ACTIONS[req.method];
  if (!action) return next();

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300 && body?.success === true && req.user?.id) {
      const targetType = TARGET_LABELS.find(([pattern]) => pattern.test(req.path))?.[1] || 'Data Admin';
      const targetId = req.params?.id || body.data?.id || body.data?.user_id || null;
      const targetName = body.data?.name || body.data?.title || body.data?.subjects?.name || '';
      const verb = action === 'create' ? 'menambahkan' : action === 'update' ? 'memperbarui' : 'menghapus';
      const event = {
        userId: req.user.id,
        role: req.user.role,
        action,
        module: 'Master',
        targetType,
        targetId,
        description: `Admin ${verb} data ${targetType}${targetName ? `: ${targetName}` : ''}`,
      };
      return recordActivityEvent(event).then(() => originalJson(body));
    }
    return originalJson(body);
  };
  return next();
};
