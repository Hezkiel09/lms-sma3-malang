import { supabaseAdmin as supabase } from '../../config/supabase.js';

const ROLE_LABELS = {
  admin: 'Admin',
  teacher: 'Guru',
  student: 'Siswa',
  parent: 'Orang Tua',
};

export const classifyActivityLogError = (error) => {
  const code = String(error?.code || '').toUpperCase();
  const message = `${error?.message || ''} ${error?.details || ''}`.toLowerCase();
  if (error?.code === 'ACTIVITY_LOG_INVALID_PARAMS') {
    return { category: 'INVALID_FILTER_OR_PAGINATION', status: 400 };
  }
  if (code === 'PGRST100') return { category: 'INVALID_FILTER_OR_PAGINATION', status: 400 };
  if (['PGRST205', '42P01'].includes(code) || message.includes("could not find the table 'master.activity_logs'")) {
    return { category: 'TABLE_NOT_FOUND_OR_SCHEMA_CACHE', status: 503 };
  }
  if (code === 'PGRST106') return { category: 'SCHEMA_NOT_EXPOSED_OR_SCHEMA_CACHE', status: 503 };
  if (['PGRST200', 'PGRST201', '23503'].includes(code)) {
    return { category: 'FOREIGN_KEY_OR_RELATION_MISMATCH', status: 503 };
  }
  if (['PGRST204', '42703'].includes(code) || message.includes('column') && message.includes('schema cache')) {
    return { category: 'COLUMN_OR_RELATION_NOT_FOUND', status: 503 };
  }
  if (code === '42501' || message.includes('permission denied') || message.includes('row-level security')) {
    return { category: 'PERMISSION_OR_RLS_DENIED', status: 403 };
  }
  if (code === 'PGRST301' || code === '401' || message.includes('invalid jwt') || message.includes('jwt expired')) {
    return { category: 'INVALID_JWT', status: 401 };
  }
  if (message.includes('fetch failed') || message.includes('enotfound') || message.includes('econnrefused') || message.includes('etimedout')) {
    return { category: 'DATABASE_CONNECTION_ERROR', status: 503 };
  }
  return { category: 'ACTIVITY_LOG_QUERY_FAILED', status: 500 };
};

export const unavailableActivitySources = [
  { module: 'B5', activity: 'Materi dan pengumpulan tugas', reason: 'Event belum dikirim oleh backend B5 pada branch ini.' },
  { module: 'B6', activity: 'Quiz dan attempt siswa', reason: 'Event belum dikirim oleh backend B6 pada branch ini.' },
  { module: 'B7', activity: 'Forum dan diskusi', reason: 'Event belum dikirim oleh backend B7 pada branch ini.' },
  { module: 'B8', activity: 'Presensi', reason: 'Event belum dikirim oleh backend B8 pada branch ini.' },
];

/** Write one real event. Logging must never interrupt the primary operation. */
export const recordActivityEvent = async (event) => {
  if (!event?.action || !event?.module) return false;
  try {
    const { error } = await supabase.schema('master').from('activity_logs').insert([{
      user_id: event.userId || null,
      role: event.role || null,
      action: event.action,
      status: event.status || 'success',
      module: event.module,
      target_type: event.targetType || null,
      target_id: event.targetId || null,
      description: event.description || `${event.action} · ${event.module}`,
      metadata: event.metadata || {},
    }]);
    if (error) {
      const diagnosis = classifyActivityLogError(error);
      console.error('[activity-log] Gagal menyimpan event:', {
        ...diagnosis,
        code: error.code || null,
        message: error.message || 'No database message',
      });
      return false;
    }
    return true;
  } catch (error) {
    const diagnosis = classifyActivityLogError(error);
    console.error('[activity-log] Koneksi audit gagal:', {
      ...diagnosis,
      code: error?.code || null,
      message: error?.message || 'No database message',
    });
    return false;
  }
};

const escapeLike = (value) => value.replace(/[\\%_]/g, '\\$&');

const invalidActivityParams = (message) => Object.assign(new Error(message), {
  code: 'ACTIVITY_LOG_INVALID_PARAMS',
  operation: 'validate Activity Log query parameters',
});

const parseIntegerParam = (value, fallback, max, label) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (!/^\d+$/.test(String(value))) throw invalidActivityParams(`${label} harus berupa bilangan bulat positif.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw invalidActivityParams(`${label} di luar batas yang diizinkan.`);
  }
  return parsed;
};

const isDateOnly = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};

/** Activity feed is built only from rows explicitly written by application events. */
export const getActivityLogService = async ({
  search = '', role = '', action = '', module = '', dateFrom = '', dateTo = '',
  sort = 'desc', page = 1, pageSize = 20,
} = {}) => {
  const safePage = parseIntegerParam(page, 1, 1000000, 'page');
  const safePageSize = parseIntegerParam(pageSize, 20, 100, 'pageSize');
  if (!['asc', 'desc'].includes(String(sort).toLowerCase())) {
    throw invalidActivityParams('sort harus asc atau desc.');
  }
  if ((dateFrom && !isDateOnly(dateFrom)) || (dateTo && !isDateOnly(dateTo))) {
    throw invalidActivityParams('Filter tanggal harus menggunakan format YYYY-MM-DD yang valid.');
  }
  if (dateFrom && dateTo && dateFrom > dateTo) {
    throw invalidActivityParams('Tanggal awal tidak boleh melewati tanggal akhir.');
  }
  if (String(search).length > 200) throw invalidActivityParams('Pencarian terlalu panjang.');
  let query = supabase.schema('master').from('activity_logs')
    .select('id, user_id, role, action, status, module, target_type, target_id, description, metadata, created_at, users:users!activity_logs_user_id_fkey(name, email)', { count: 'exact' })
    .order('created_at', { ascending: sort === 'asc' });

  if (role) query = query.eq('role', role);
  if (action) query = query.eq('action', action);
  if (module) query = query.eq('module', module);
  if (dateFrom) query = query.gte('created_at', `${dateFrom}T00:00:00+07:00`);
  if (dateTo) {
    const endExclusive = new Date(Date.parse(`${dateTo}T00:00:00+07:00`) + 24 * 60 * 60 * 1000).toISOString();
    query = query.lt('created_at', endExclusive);
  }
  if (search.trim()) {
    const term = escapeLike(search.trim().replace(/[(),"]/g, ' ').replace(/\s+/g, ' ')).replace(/\s/g, '%');
    const { data: matchingUsers, error: userSearchError } = await supabase.schema('master')
      .from('users')
      .select('id')
      .or(`name.ilike.%${term}%,email.ilike.%${term}%`)
      .limit(1000);
    if (userSearchError) {
      userSearchError.operation = 'search master.users by name or email for Activity Log';
      throw userSearchError;
    }

    const searchExpressions = [
      `description.ilike.%${term}%`,
      `module.ilike.%${term}%`,
      `target_type.ilike.%${term}%`,
    ];
    if (matchingUsers?.length) {
      searchExpressions.push(`user_id.in.(${matchingUsers.map(({ id }) => id).join(',')})`);
    }
    query = query.or(searchExpressions.join(','));
  }

  const from = (safePage - 1) * safePageSize;
  const { data, error, count } = await query.range(from, from + safePageSize - 1);
  if (error) {
    error.operation = 'select master.activity_logs with filters, user relation, sort and pagination';
    throw error;
  }

  return {
    items: (data || []).map((row) => ({
      id: row.id,
      timestamp: row.created_at,
      userId: row.user_id,
      userName: row.users?.name || 'Akun tidak tersedia',
      userEmail: row.users?.email || null,
      role: row.role,
      roleLabel: ROLE_LABELS[row.role] || row.role || 'Sistem',
      action: row.action,
      status: row.status,
      module: row.module,
      targetType: row.target_type,
      targetId: row.target_id,
      description: row.description,
    })),
    page: safePage,
    pageSize: safePageSize,
    total: count || 0,
    totalPages: Math.ceil((count || 0) / safePageSize),
    unavailableSources: unavailableActivitySources,
  };
};
