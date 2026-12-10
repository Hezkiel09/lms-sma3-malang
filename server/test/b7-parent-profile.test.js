import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-key';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { getParentRecord } = await import('../src/modules/b7/b7-access.service.js');

test('profil orang tua B7 dapat dibaca dari skema master tanpa kolom NIS', async () => {
  const original = supabaseAdmin.schema;
  const parent = { id: 'parent-profile', user_id: 'parent-account', name: 'Orang Tua' };
  try {
    supabaseAdmin.schema = (schema) => ({
      from(table) {
        assert.equal(schema, 'master'); assert.equal(table, 'parents');
        let invalid = false;
        const query = {
          select(columns) { invalid = columns.split(',').some((c) => !['id', 'user_id', 'name'].includes(c.trim())); return query; },
          eq(field, value) { assert.equal(field, 'user_id'); assert.equal(value, parent.user_id); return query; },
          async maybeSingle() { return invalid ? { data: null, error: new Error('column does not exist') } : { data: parent, error: null }; },
        };
        return query;
      },
    });
    assert.deepEqual(await getParentRecord(parent.user_id), parent);
  } finally {
    supabaseAdmin.schema = original;
  }
});
