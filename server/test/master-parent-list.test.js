import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-key';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { getAllParentsService } = await import('../src/modules/master/master.service.js');
const originalSchema = supabaseAdmin.schema;
test.after(() => { supabaseAdmin.schema = originalSchema; });

function mockDatabase(count, { failRelations = false } = {}) {
  const accounts = Array.from({ length: count }, (_, index) => ({
    id: `user-${index}`, name: `Wali ${index}`, email: `parent${index}@example.test`, role: 'parent',
  }));
  const calls = { accountRanges: [], profileChunks: [], fallbackChunks: [] };
  supabaseAdmin.schema = (schema) => {
    assert.equal(schema, 'master');
    return { from(table) {
      let selection = '';
      const query = {
        select(value) { selection = value; return query; },
        eq() { return query; }, order() { return query; },
        async range(start, end) {
          assert.equal(table, 'users');
          calls.accountRanges.push([start, end]);
          return { data: accounts.slice(start, end + 1), error: null };
        },
        async in(_field, ids) {
          assert.equal(table, 'parents');
          assert.ok(ids.length <= 100, 'filter tidak boleh terlalu panjang');
          const fallback = !selection.includes('students:');
          (fallback ? calls.fallbackChunks : calls.profileChunks).push(ids.length);
          if (failRelations && !fallback) return { data: null, error: { code: 'PGRST200', message: 'missing relation' } };
          return { data: ids.filter((id) => id !== 'user-0').map((id) => ({
            id: `profile-${id}`, user_id: id, name: id,
            ...(fallback ? {} : { students: [{ nis: '12345', name: 'Siswa' }] }),
          })), error: null };
        },
      };
      return query;
    } };
  };
  return calls;
}

test('mengambil lebih dari 1000 akun dengan filter profil terbatas dan tetap memasukkan akun tanpa profil', async () => {
  const calls = mockDatabase(1205);
  const parents = await getAllParentsService();
  assert.equal(parents.length, 1205);
  assert.equal(parents.filter((p) => p.profile_complete).length, 1204);
  assert.equal(parents[0].profile_complete, false);
  assert.equal(parents[1].students[0].nis, '12345');
  assert.deepEqual(calls.accountRanges, [[0, 499], [500, 999], [1000, 1499]]);
  assert.equal(calls.profileChunks.length, 13);
});

test('tetap membaca profil dasar jika relasi anak tidak tersedia', async () => {
  const calls = mockDatabase(2, { failRelations: true });
  const originalWarn = console.warn;
  console.warn = () => {};
  try {
    const parents = await getAllParentsService();
    assert.equal(parents.length, 2);
    assert.equal(parents[1].profile_complete, true);
    assert.deepEqual(parents[1].students, []);
    assert.deepEqual(calls.fallbackChunks, [2]);
  } finally { console.warn = originalWarn; }
});

test('tidak meminta profil saat tidak ada akun orang tua', async () => {
  const calls = mockDatabase(0);
  assert.deepEqual(await getAllParentsService(), []);
  assert.equal(calls.profileChunks.length, 0);
});
