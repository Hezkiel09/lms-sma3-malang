import test from 'node:test';
import assert from 'node:assert/strict';

process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-key';
const { supabaseAdmin } = await import('../src/config/supabase.js');
const { getAllStudentsService } = await import('../src/modules/master/master.service.js');

test('daftar siswa mengambil seluruh data melewati batas respons database', async () => {
  const originalSchema = supabaseAdmin.schema;
  const students = Array.from({ length: 1072 }, (_, index) => ({ id: `student-${index}` }));
  const ranges = [];
  supabaseAdmin.schema = (schema) => {
    assert.equal(schema, 'master');
    return { from(table) {
      assert.equal(table, 'students');
      const query = {
        select() { return query; },
        order() { return query; },
        async range(start, end) {
          ranges.push([start, end]);
          return { data: students.slice(start, end + 1), error: null };
        },
      };
      return query;
    } };
  };
  try {
    const result = await getAllStudentsService();
    assert.equal(result.length, 1072);
    assert.equal(result[1071].id, 'student-1071');
    assert.deepEqual(ranges, [[0, 499], [500, 999], [1000, 1499]]);
  } finally { supabaseAdmin.schema = originalSchema; }
});
