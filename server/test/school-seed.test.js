import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { applyExistingTeachers, seedSchool, validatePlan } from '../database/school-seed/seed.mjs';

function fixture() {
  const teacher = 'Guru Contoh';
  const student = { nis: '12345', name: 'Siswa Contoh', class_name: 'X-A', religion_code: 'Is', parent_name: 'Orang Tua Contoh' };
  const plan = { year: '2026/2027', semester: 'Ganjil', classes: ['X-A'], teachers: [teacher], students: [student],
    courses: [{ class_name: 'X-A', subject_name: 'INFORMATIKA', teacher_name: teacher }],
    schedules: [{ class_name: 'X-A', subject_name: 'INFORMATIKA', teacher_name: teacher, day: 'Senin', start_time: '07:15:00', end_time: '08:45:00' }],
    homerooms: { 'X-A': teacher }, unresolved_parent_nis: [], multi_teacher_courses: [], skipped_schedule_rows: [] };
  const accounts = [
    { key: 'teacher:GURU CONTOH', role: 'teacher', name: teacher, email: 'guru@example.test', password: 'ExamplePassword1' },
    { key: 'student:12345', role: 'student', name: student.name, email: 'siswa@example.test', nis: student.nis, password: 'ExamplePassword2' },
    { key: 'parent:12345', role: 'parent', name: student.parent_name, email: 'ortu@example.test', nis: student.nis, password: 'ExamplePassword3' },
  ];
  return { plan, accounts };
}

class Query {
  constructor(db, table) { this.db = db; this.table = table; this.op = 'select'; this.filters = []; this.start = 0; this.end = 999; }
  select() { return this; }
  range(start, end) { this.start = start; this.end = end; return this; }
  insert(rows) { this.op = 'insert'; this.rows = rows; return this; }
  update(values) { this.op = 'update'; this.values = values; return this; }
  eq(field, value) { this.filters.push((row) => row[field] === value); return this; }
  is(field, value) { this.filters.push((row) => row[field] === value); return this; }
  then(resolve, reject) {
    try {
      if (this.op === 'insert' && this.db.failTable === this.table) {
        this.db.failTable = null;
        return Promise.resolve({ data: null, error: { message: 'simulated interrupted insert' } }).then(resolve, reject);
      }
      const table = this.db.tables[this.table];
      if (this.op === 'select') return Promise.resolve({ data: table.slice(this.start, this.end + 1), error: null }).then(resolve, reject);
      if (this.op === 'insert') {
        const rows = this.rows.map((row) => ({ id: randomUUID(), ...row }));
        table.push(...rows);
        return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
      }
      const changed = table.filter((row) => this.filters.every((filter) => filter(row)));
      for (const row of changed) Object.assign(row, this.values);
      return Promise.resolve({ data: changed, error: null }).then(resolve, reject);
    } catch (e) { return Promise.reject(e).then(resolve, reject); }
  }
}
function mockDB() {
  const tables = Object.fromEntries(['users','teachers','parents','students','classes','subjects','academic_years','courses','schedules','student_courses'].map((name) => [name, []]));
  const state = { tables, authUsers: [], failTable: null, created: 0 };
  state.schema = () => ({ from: (table) => new Query(state, table) });
  state.auth = { admin: {
    listUsers: async ({ page, perPage }) => ({ data: { users: state.authUsers.slice((page - 1) * perPage, page * perPage) }, error: null }),
    createUser: async (values) => {
      const user = { id: randomUUID(), email: values.email, user_metadata: values.user_metadata };
      state.authUsers.push(user); state.created++;
      return { data: { user }, error: null };
    },
  } };
  return state;
}
const silent = () => {};

test('dry-run membaca rencana tanpa membuat akun atau data master', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const summary = await seedSchool(db, plan, accounts, { log: silent });
  assert.equal(summary.accounts, 3); assert.equal(db.created, 0);
  assert.ok(Object.values(db.tables).every((rows) => rows.length === 0));
});

test('impor menghubungkan akun, peran, kelas, wali, course, jadwal dan enrollment; aman diulang', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const trustedIds = new Map();
  await seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds });
  const t = db.tables;
  assert.equal(t.users.length, 3); assert.equal(t.teachers.length, 1); assert.equal(t.parents.length, 1); assert.equal(t.students.length, 1);
  assert.equal(t.students[0].class_id, t.classes[0].id);
  assert.equal(t.students[0].parent_id, t.parents[0].id);
  assert.equal(t.classes[0].homeroom_teacher_id, t.teachers[0].id);
  assert.equal(t.courses[0].teacher_id, t.teachers[0].id);
  assert.equal(t.schedules[0].teacher_id, t.teachers[0].id);
  assert.equal(t.student_courses[0].course_id, t.courses[0].id);
  const counts = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.length]));
  await seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds });
  assert.deepEqual(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v.length])), counts);
  assert.equal(db.created, 3);
});

test('impor dapat dilanjutkan setelah gagal di tengah tanpa membuat data ganda', async () => {
  const db = mockDB(); const { plan, accounts } = fixture(); db.failTable = 'schedules';
  const trustedIds = new Map();
  await assert.rejects(seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds }), /interrupted/);
  await seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds });
  assert.equal(db.created, 3); assert.equal(db.tables.students.length, 1);
  assert.equal(db.tables.schedules.length, 1); assert.equal(db.tables.student_courses.length, 1);
});

test('akun Auth milik pihak lain ditolak sebelum data ditulis', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  db.authUsers.push({ id: randomUUID(), email: accounts[0].email, user_metadata: {} });
  await assert.rejects(seedSchool(db, plan, accounts, { apply: true, log: silent }), /akun Auth lain/);
  assert.equal(db.created, 0); assert.ok(Object.values(db.tables).every((rows) => rows.length === 0));
});

test('metadata seed tanpa checkpoint lokal tidak membuktikan kepemilikan akun', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  db.authUsers.push({ id: randomUUID(), email: accounts[0].email, user_metadata: { lms_school_seed_key: accounts[0].key } });
  await assert.rejects(seedSchool(db, plan, accounts, { apply: true, log: silent }), /checkpoint/);
  assert.equal(db.created, 0);
});

test('mencegah kelas yang berisi siswa lain tercampur dengan data sekolah', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const cls = { id: randomUUID(), name: 'X-A' };
  db.tables.classes.push(cls);
  db.tables.students.push({ id: randomUUID(), nis: '98765', class_id: cls.id });
  await assert.rejects(seedSchool(db, plan, accounts, { apply: true, log: silent }), /siswa lain/);
  assert.equal(db.created, 0);
});

test('kelas dengan nama tahun terpisah tidak mencampur siswa lama dan tetap menghubungkan course', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const oldClass = { id: randomUUID(), name: 'X-A' };
  db.tables.classes.push(oldClass);
  db.tables.students.push({ id: randomUUID(), nis: '98765', class_id: oldClass.id });
  plan.class_aliases = { 'X-A': 'X-A (2026/2027)' };
  await seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds: new Map() });
  const newClass = db.tables.classes.find((row) => row.name === 'X-A (2026/2027)');
  const student = db.tables.students.find((row) => row.nis === '12345');
  assert.ok(newClass);
  assert.equal(student.class_id, newClass.id);
  assert.equal(db.tables.courses[0].class_id, newClass.id);
  assert.equal(db.tables.schedules[0].class_id, newClass.id);
  assert.equal(db.tables.students.find((row) => row.nis === '98765').class_id, oldClass.id);
});

test('enrollment agama mengikuti kode siswa pada data sekolah', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  plan.courses.push(
    { class_name: 'X-A', subject_name: 'PEND. AGAMA ISLAM DAN BUDI PEKERTI', teacher_name: plan.teachers[0] },
    { class_name: 'X-A', subject_name: 'PEND. AGAMA NON ISLAM', teacher_name: plan.teachers[0] },
  );
  await seedSchool(db, plan, accounts, { apply: true, log: silent, trustedIds: new Map() });
  const nonIslam = db.tables.subjects.find((s) => s.name === 'PEND. AGAMA NON ISLAM');
  const nonIslamCourse = db.tables.courses.find((c) => c.subject_id === nonIslam.id);
  assert.equal(db.tables.student_courses.length, 2);
  assert.equal(db.tables.student_courses.some((e) => e.course_id === nonIslamCourse.id), false);
});

test('pemeriksaan periode tidak aktif tidak dapat digunakan untuk memaksa impor', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  db.tables.academic_years.push({ id: randomUUID(), name: '2027/2028', is_active: true });
  await seedSchool(db, plan, accounts, { reviewInactive: true, log: silent });
  await assert.rejects(seedSchool(db, plan, accounts, { apply: true, reviewInactive: true, log: silent }), /periode aktif/);
  assert.equal(db.created, 0);
});

test('mempertahankan profil dan akun guru lama tanpa mengganti kata sandi', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const oldAuth = { id: randomUUID(), email: 'guru.lama@example.test', user_metadata: {} };
  const oldTeacher = { id: randomUUID(), name: plan.teachers[0], user_id: oldAuth.id };
  db.authUsers.push(oldAuth);
  db.tables.users.push({ id: oldAuth.id, email: oldAuth.email, role: 'teacher', name: oldTeacher.name });
  db.tables.teachers.push(oldTeacher);
  const mapping = [{ key: accounts[0].key, name: oldTeacher.name, teacher_id: oldTeacher.id, user_id: oldAuth.id, email: oldAuth.email }];
  const effective = applyExistingTeachers(accounts, mapping);
  await seedSchool(db, plan, effective, { apply: true, log: silent, trustedIds: new Map(), existingTeachers: mapping });
  assert.equal(db.created, 2);
  assert.equal(db.tables.teachers.length, 1);
  assert.equal(db.tables.courses[0].teacher_id, oldTeacher.id);
});

test('menghubungkan profil guru tanpa akun tanpa menggandakan profil', async () => {
  const db = mockDB(); const { plan, accounts } = fixture();
  const oldTeacher = { id: randomUUID(), name: plan.teachers[0], user_id: null };
  db.tables.teachers.push(oldTeacher);
  const mapping = [{ key: accounts[0].key, name: oldTeacher.name, teacher_id: oldTeacher.id, user_id: null, email: null }];
  await seedSchool(db, plan, applyExistingTeachers(accounts, mapping), { apply: true, log: silent, trustedIds: new Map(), existingTeachers: mapping });
  assert.equal(db.tables.teachers.length, 1);
  assert.ok(oldTeacher.user_id);
  assert.equal(db.tables.courses[0].teacher_id, oldTeacher.id);
});

test('validasi menolak jadwal yang tidak memiliki course', () => {
  const { plan, accounts } = fixture(); plan.schedules[0].subject_name = 'MAPEL LAIN';
  assert.throws(() => validatePlan(plan, accounts), /jadwal/);
});
