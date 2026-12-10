#!/usr/bin/env node
/**
 * Import the reviewed school seed via the same Supabase Auth Admin API used by
 * the application, followed by master.* records. Default: read-only dry run.
 * Auth and PostgREST are separate services, so an interrupted run is resumable,
 * not atomic. Existing unrelated accounts and conflicting records are rejected.
 */
import { readFile, writeFile, rename, chmod } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const privateDir = path.resolve(here, '../school-seed-private');
dotenv.config({ path: path.resolve(here, '../../.env'), quiet: true });

export const normalize = (value) => String(value || '').normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const fail = (message) => { throw new Error(message); };
const must = (result, context) => {
  if (result.error) fail(`${context}: ${result.error.message || result.error.code || 'gagal'}`);
  return result.data;
};
const indexUnique = (rows, key, label) => {
  const map = new Map();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    if (map.has(k)) fail(`Data ganda pada ${label}: ${k}`);
    map.set(k, row);
  }
  return map;
};
const master = (db, table) => db.schema('master').from(table);
const tuple = (...values) => JSON.stringify(values.map((v) => String(v ?? '')));

export function applyExistingTeachers(accounts, mappings) {
  const byKey = indexUnique(mappings, (r) => r.key, 'pemetaan guru');
  for (const mapping of mappings) {
    const a = accounts.find((item) => item.key === mapping.key);
    if (!a || a.role !== 'teacher' || normalize(a.name) !== normalize(mapping.name) || !mapping.teacher_id) fail('Pemetaan guru lama tidak sesuai rencana.');
    if (Boolean(mapping.user_id) !== Boolean(mapping.email)) fail('Pemetaan akun guru lama tidak lengkap.');
  }
  return accounts.map((a) => {
    const old = byKey.get(a.key);
    return old?.user_id ? { ...a, email: old.email, password: null, existing_auth_id: old.user_id } : a;
  });
}

export function validatePlan(plan, accounts) {
  if (!plan || !Array.isArray(plan.classes) || !Array.isArray(plan.students) ||
      !Array.isArray(plan.courses) || !Array.isArray(plan.schedules) || !Array.isArray(accounts)) fail('Berkas rencana tidak valid.');
  indexUnique(accounts, (a) => a.email?.toLowerCase(), 'email rencana');
  indexUnique(accounts, (a) => a.key, 'identitas rencana');
  indexUnique(plan.students, (s) => s.nis, 'NIS rencana');
  indexUnique(plan.courses, (c) => tuple(c.class_name, normalize(c.subject_name)), 'course rencana');
  const classes = new Set(plan.classes);
  const classAliases = plan.class_aliases || {};
  const targetNames = plan.classes.map((c) => normalize(classAliases[c] || c));
  if (targetNames.some((name) => !name) || new Set(targetNames).size !== targetNames.length) fail('Nama kelas tujuan kosong atau ganda.');
  const teachers = new Set(plan.teachers);
  const acc = new Map(accounts.map((a) => [a.key, a]));
  for (const teacher of teachers) {
    const a = acc.get(`teacher:${normalize(teacher)}`);
    if (!a || a.role !== 'teacher' || a.name !== teacher) fail('Akun guru tidak sesuai rencana.');
  }
  for (const s of plan.students) {
    if (!classes.has(s.class_name)) fail('Kelas siswa tidak ada dalam rencana.');
    const a = acc.get(`student:${s.nis}`);
    if (!a || a.role !== 'student' || a.name !== s.name) fail('Akun siswa tidak sesuai rencana.');
    const p = acc.get(`parent:${s.nis}`);
    if (Boolean(s.parent_name) !== Boolean(p) || (p && (p.role !== 'parent' || p.name !== s.parent_name))) fail('Akun orang tua tidak sesuai rencana.');
  }
  if (accounts.length !== teachers.size + plan.students.length + plan.students.filter((s) => s.parent_name).length) fail('Jumlah akun tidak sesuai rencana.');
  for (const a of accounts) {
    if (!['teacher', 'student', 'parent'].includes(a.role) || !a.email ||
        (a.existing_auth_id ? a.role !== 'teacher' : (!a.password || a.password.length < 12))) fail('Akun atau kata sandi rencana tidak valid.');
  }
  const courseKeys = new Set();
  for (const c of plan.courses) {
    if (!classes.has(c.class_name) || !teachers.has(c.teacher_name)) fail('Relasi course tidak valid.');
    courseKeys.add(tuple(c.class_name, normalize(c.subject_name)));
  }
  for (const s of plan.schedules) {
    if (!classes.has(s.class_name) || !teachers.has(s.teacher_name) || !courseKeys.has(tuple(s.class_name, normalize(s.subject_name))) || !/^\d\d:\d\d:\d\d$/.test(s.start_time) || !/^\d\d:\d\d:\d\d$/.test(s.end_time) || s.start_time >= s.end_time) fail('Relasi atau jam jadwal tidak valid.');
  }
  return { teachers: teachers.size, students: plan.students.length, accounts: accounts.length,
           courses: plan.courses.length, schedules: plan.schedules.length,
           unmatchedParents: plan.unresolved_parent_nis.length, skippedSchedules: plan.skipped_schedule_rows.length };
}

async function fetchAll(db, table) {
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const page = must(await master(db, table).select('*').range(offset, offset + pageSize - 1), `Baca master.${table}`);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}
async function fetchAuth(db) {
  const rows = [];
  for (let page = 1; ; page++) {
    const result = await db.auth.admin.listUsers({ page, perPage: 1000 });
    const batch = must(result, 'Baca akun Auth').users;
    rows.push(...batch);
    if (batch.length < 1000) return rows;
  }
}
async function insertBatch(db, table, rows) {
  const inserted = [];
  for (let i = 0; i < rows.length; i += 150) {
    const result = await master(db, table).insert(rows.slice(i, i + 150)).select('*');
    inserted.push(...must(result, `Simpan master.${table}`));
  }
  return inserted;
}
function checkAuthCollision(a, auth, masterUser, trustedIds) {
  if (a.existing_auth_id) {
    if (!auth || auth.id !== a.existing_auth_id || !masterUser || masterUser.id !== auth.id || masterUser.role !== 'teacher') fail(`Akun guru lama tidak cocok: ${a.email}`);
    return;
  }
  if (auth && (auth.user_metadata?.lms_school_seed_key !== a.key || trustedIds.get(a.key) !== auth.id)) fail(`Email sudah dipakai akun Auth lain atau belum tercatat dalam checkpoint: ${a.email}`);
  if (masterUser && (!auth || masterUser.id !== auth.id || masterUser.role !== a.role)) fail(`Email/role master sudah dipakai akun lain: ${a.email}`);
}

/** Import data after checking all already-existing records; --apply is explicit. */
export async function seedSchool(db, plan, accounts, { apply = false, log = console.log, trustedIds = new Map(), onAuthCreated = async () => {}, existingTeachers = [], reviewInactive = false } = {}) {
  const summary = validatePlan(plan, accounts);
  const tables = ['users', 'teachers', 'parents', 'students', 'classes', 'subjects', 'academic_years', 'courses', 'schedules', 'student_courses'];
  const [authRows, ...results] = await Promise.all([fetchAuth(db), ...tables.map((t) => fetchAll(db, t))]);
  const existing = Object.fromEntries(tables.map((t, i) => [t, results[i]]));
  const authEmail = indexUnique(authRows, (r) => r.email?.toLowerCase(), 'email Auth');
  const usersEmail = indexUnique(existing.users, (r) => r.email?.toLowerCase(), 'email master');
  const usersId = indexUnique(existing.users, (r) => r.id, 'ID akun master');
  const classByName = indexUnique(existing.classes, (r) => normalize(r.name), 'nama kelas');
  const classTarget = (name) => (plan.class_aliases || {})[name] || name;
  const getClass = (name) => classByName.get(normalize(classTarget(name)));
  const subjectByName = indexUnique(existing.subjects, (r) => normalize(r.name), 'nama mapel');
  const teacherByName = indexUnique(existing.teachers, (r) => normalize(r.name), 'nama guru');
  const studentByNis = indexUnique(existing.students, (r) => r.nis, 'NIS siswa');
  const studentByUser = indexUnique(existing.students, (r) => r.user_id, 'akun siswa');
  const parentByUser = indexUnique(existing.parents, (r) => r.user_id, 'akun orang tua');
  const teacherByUser = indexUnique(existing.teachers, (r) => r.user_id, 'akun guru');
  const years = indexUnique(existing.academic_years, (r) => r.name, 'tahun ajaran');
  const year = years.get(plan.year);
  const periodConflict = existing.academic_years.some((y) => y.is_active && y.name !== plan.year) || (year && !year.is_active);
  if (periodConflict && (apply || !reviewInactive)) fail('Tahun ajaran rencana belum menjadi periode aktif. Tinjau periode sebelum impor.');
  if (periodConflict) log('PERINGATAN: periode belum aktif; hanya pemeriksaan baca-saja yang diizinkan.');
  const plannedNis = new Set(plan.students.map((s) => s.nis));
  for (const name of plan.classes) {
    const cls = getClass(name);
    const unrelated = cls && existing.students.filter((s) => s.class_id === cls.id && !plannedNis.has(s.nis));
    if (unrelated?.length) fail(`Kelas ${name} sudah berisi ${unrelated.length} siswa lain; tentukan penanganan sebelum impor.`);
  }
  const accountByKey = new Map(accounts.map((a) => [a.key, a]));
  const teacherMapping = indexUnique(existingTeachers, (m) => m.key, 'pemetaan guru lama');
  for (const a of accounts) {
    const auth = authEmail.get(a.email.toLowerCase());
    checkAuthCollision(a, auth, usersEmail.get(a.email.toLowerCase()), trustedIds);
    const byId = auth && usersId.get(auth.id);
    if (byId && (byId.email?.toLowerCase() !== a.email.toLowerCase() || byId.role !== a.role)) {
      fail(`ID Auth sudah terhubung ke profil master berbeda: ${a.email}`);
    }
  }
  for (const t of plan.teachers) {
    const account = accountByKey.get(`teacher:${normalize(t)}`);
    const auth = authEmail.get(account.email.toLowerCase());
    const record = teacherByName.get(normalize(t));
    const mapping = teacherMapping.get(account.key);
    if (account.existing_auth_id && mapping?.user_id !== account.existing_auth_id) fail(`Akun guru lama belum dipetakan dengan benar: ${t}`);
    const createdBySeed = Boolean(auth && trustedIds.get(account.key) === auth.id && record?.user_id === auth.id);
    if (record && ((!mapping && !createdBySeed) || (mapping && record.id !== mapping.teacher_id))) fail(`Nama guru sudah ada dan belum dipetakan: ${t}`);
    if (mapping && (!record || record.id !== mapping.teacher_id)) fail(`Profil guru lama berubah: ${t}`);
    if (record?.user_id && (!auth || record.user_id !== auth.id)) fail(`Nama guru sudah ada dengan akun berbeda: ${t}`);
    if (mapping?.user_id && record?.user_id !== mapping.user_id) fail(`Akun guru lama berubah: ${t}`);
    if (auth && teacherByUser.has(auth.id) && normalize(teacherByUser.get(auth.id).name) !== normalize(t)) fail(`Profil guru bertabrakan: ${t}`);
  }
  for (const s of plan.students) {
    const account = accountByKey.get(`student:${s.nis}`);
    const auth = authEmail.get(account.email.toLowerCase());
    const row = studentByNis.get(s.nis);
    const cls = getClass(s.class_name);
    if (row && (!auth || row.user_id !== auth.id)) fail(`NIS sudah dipakai akun lain: ${s.nis}`);
    if (auth && studentByUser.has(auth.id) && studentByUser.get(auth.id).nis !== s.nis) fail(`Akun siswa sudah terhubung ke NIS lain: ${s.nis}`);
    if (row && row.class_id && (!cls || row.class_id !== cls.id)) fail(`Kelas siswa berbeda dengan data yang ada: ${s.nis}`);
    const parent = accountByKey.get(`parent:${s.nis}`);
    const parentAuth = parent && authEmail.get(parent.email.toLowerCase());
    const parentProfile = parentAuth && parentByUser.get(parentAuth.id);
    if (row?.parent_id && (!parentProfile || row.parent_id !== parentProfile.id)) fail(`Relasi orang tua siswa sudah ada dan berbeda: ${s.nis}`);
  }
  for (const [className, teacherName] of Object.entries(plan.homerooms)) {
    const cls = getClass(className);
    const teacher = teacherByName.get(normalize(teacherName));
    if (cls?.homeroom_teacher_id && (!teacher || cls.homeroom_teacher_id !== teacher.id)) fail(`Wali kelas sudah ada dan berbeda: ${className}`);
  }
  const existingCourse = indexUnique(existing.courses, (c) => tuple(c.class_id, c.subject_id, c.academic_year_id || c.academic_year, c.semester), 'course database');
  for (const c of plan.courses) {
    const cls = getClass(c.class_name);
    const sub = subjectByName.get(normalize(c.subject_name));
    const teacher = teacherByName.get(normalize(c.teacher_name));
    if (cls && sub && year) {
      const candidates = existing.courses.filter((x) => x.class_id === cls.id && x.subject_id === sub.id && (x.academic_year_id === year.id || x.academic_year === year.name) && x.semester === plan.semester);
      if (candidates.length > 1 || (candidates.length && (!teacher || candidates[0].teacher_id !== teacher.id))) fail(`Course sudah ada dengan pengampu berbeda/ganda: ${c.class_name} / ${c.subject_name}`);
    }
  }
  log(`Pemeriksaan rencana: ${JSON.stringify(summary)}. ${apply ? 'Impor dimulai.' : 'Mode baca-saja; tidak ada data ditulis.'}`);
  if (!apply) return summary;

  // No password or metadata of an existing account is changed, including on resume.
  let createdCount = 0;
  for (const a of accounts) {
    if (authEmail.has(a.email.toLowerCase())) continue;
    const created = must(await db.auth.admin.createUser({
      email: a.email, password: a.password, email_confirm: true,
      user_metadata: { name: a.name, role: a.role, lms_school_seed_key: a.key, ...(a.nis ? { nis: a.nis } : {}) },
    }), `Buat akun ${a.email}`);
    if (!created?.user?.id) fail(`Auth tidak mengembalikan ID: ${a.email}`);
    trustedIds.set(a.key, created.user.id);
    await onAuthCreated(trustedIds);
    authEmail.set(a.email.toLowerCase(), created.user);
    createdCount += 1;
    if (createdCount % 25 === 0) log(`Akun Auth baru diproses: ${createdCount}.`);
  }
  log('Akun Auth selesai diperiksa/dibuat; memasukkan profil master.');
  const authId = (a) => authEmail.get(a.email.toLowerCase()).id;
  await insertBatch(db, 'users', accounts.filter((a) => !usersEmail.has(a.email.toLowerCase())).map((a) => ({ id: authId(a), name: a.name, email: a.email, role: a.role })));
  const madeTeachers = await insertBatch(db, 'teachers', plan.teachers.filter((t) => !teacherByName.has(normalize(t))).map((t) => ({ user_id: authId(accountByKey.get(`teacher:${normalize(t)}`)), name: t, nip: null })));
  for (const row of madeTeachers) teacherByName.set(normalize(row.name), row);
  for (const mapping of existingTeachers) {
    const teacher = teacherByName.get(normalize(mapping.name));
    if (teacher.user_id) continue;
    const account = accountByKey.get(mapping.key);
    const result = must(await master(db, 'teachers').update({ user_id: authId(account) }).eq('id', teacher.id).is('user_id', null).select('id'), 'Hubungkan akun guru lama');
    if (result.length !== 1) fail(`Profil guru berubah saat impor: ${mapping.name}`);
    teacher.user_id = authId(account);
  }
  const parentAccounts = accounts.filter((a) => a.role === 'parent');
  const madeParents = await insertBatch(db, 'parents', parentAccounts.filter((a) => !parentByUser.has(authId(a))).map((a) => ({ user_id: authId(a), name: a.name })));
  for (const row of madeParents) parentByUser.set(row.user_id, row);
  const madeClasses = await insertBatch(db, 'classes', plan.classes.filter((c) => !getClass(c)).map((c) => ({ name: classTarget(c), level: c.startsWith('XII-') ? '12' : c.startsWith('XI-') ? '11' : '10' })));
  for (const row of madeClasses) classByName.set(normalize(row.name), row);
  for (const [name, teacherName] of Object.entries(plan.homerooms)) {
    const cls = getClass(name);
    if (cls.homeroom_teacher_id) continue;
    const teacher = teacherByName.get(normalize(teacherName));
    must(await master(db, 'classes').update({ homeroom_teacher_id: teacher.id }).eq('id', cls.id), 'Simpan wali kelas');
    cls.homeroom_teacher_id = teacher.id;
  }
  const uniqueSubjects = [...new Map(plan.courses.map((c) => [normalize(c.subject_name), c.subject_name])).entries()];
  const madeSubjects = await insertBatch(db, 'subjects', uniqueSubjects.filter(([key]) => !subjectByName.has(key)).map(([, name]) => ({ name })));
  for (const row of madeSubjects) subjectByName.set(normalize(row.name), row);
  let currentYear = year;
  if (!currentYear) [currentYear] = await insertBatch(db, 'academic_years', [{ name: plan.year, is_active: true }]);
  const newCourses = [];
  const courseByKey = new Map();
  for (const c of plan.courses) {
    const cls = getClass(c.class_name);
    const sub = subjectByName.get(normalize(c.subject_name));
    const teacher = teacherByName.get(normalize(c.teacher_name));
    const found = existing.courses.find((x) => x.class_id === cls.id && x.subject_id === sub.id && (x.academic_year_id === currentYear.id || x.academic_year === currentYear.name) && x.semester === plan.semester);
    const key = tuple(c.class_name, normalize(c.subject_name));
    if (found) courseByKey.set(key, found);
    else newCourses.push({ class_id: cls.id, subject_id: sub.id, teacher_id: teacher.id, academic_year_id: currentYear.id, academic_year: currentYear.name, semester: plan.semester });
  }
  const madeCourses = await insertBatch(db, 'courses', newCourses);
  const classNameById = new Map(plan.classes.map((name) => [getClass(name).id, name]));
  const subNameById = new Map([...subjectByName.values()].map((s) => [s.id, s.name]));
  for (const c of madeCourses) courseByKey.set(tuple(classNameById.get(c.class_id), normalize(subNameById.get(c.subject_id))), c);
  const newStudents = plan.students.filter((s) => !studentByNis.has(s.nis)).map((s) => {
    const parent = accountByKey.get(`parent:${s.nis}`);
    return { user_id: authId(accountByKey.get(`student:${s.nis}`)), name: s.name, nis: s.nis,
             class_id: getClass(s.class_name).id,
             parent_id: parent ? parentByUser.get(authId(parent)).id : null };
  });
  const madeStudents = await insertBatch(db, 'students', newStudents);
  for (const row of madeStudents) studentByNis.set(row.nis, row);
  // Complete an interrupted run only when the existing profile belongs to the
  // tagged account and the relevant field is empty. Never replace relations.
  for (const s of plan.students) {
    const row = studentByNis.get(s.nis);
    const changes = {};
    if (!row.class_id) changes.class_id = getClass(s.class_name).id;
    const parent = accountByKey.get(`parent:${s.nis}`);
    if (!row.parent_id && parent) changes.parent_id = parentByUser.get(authId(parent)).id;
    if (Object.keys(changes).length) {
      must(await master(db, 'students').update(changes).eq('id', row.id), 'Lengkapi relasi siswa');
      Object.assign(row, changes);
    }
  }
  const scheduleKey = (r) => tuple(r.class_id, r.subject_id, r.teacher_id, r.day, String(r.start_time).slice(0, 8), String(r.end_time).slice(0, 8));
  const scheduleKeys = new Set(existing.schedules.map(scheduleKey));
  const newSchedules = [];
  for (const s of plan.schedules) {
    const row = { class_id: getClass(s.class_name).id,
      subject_id: subjectByName.get(normalize(s.subject_name)).id,
      teacher_id: teacherByName.get(normalize(s.teacher_name)).id,
      day: s.day, start_time: s.start_time, end_time: s.end_time };
    const key = scheduleKey(row);
    if (!scheduleKeys.has(key)) { scheduleKeys.add(key); newSchedules.push(row); }
  }
  await insertBatch(db, 'schedules', newSchedules);
  const enrollmentKeys = new Set(existing.student_courses.map((r) => tuple(r.student_id, r.course_id)));
  const newEnrollments = [];
  for (const s of plan.students) {
    const student = studentByNis.get(s.nis);
    for (const c of plan.courses) {
      if (c.class_name !== s.class_name) continue;
      const subject = normalize(c.subject_name);
      if (subject.startsWith('PEND AGAMA ISLAM') && s.religion_code.toUpperCase() !== 'IS') continue;
      if (subject.startsWith('PEND AGAMA NON ISLAM') && s.religion_code.toUpperCase() === 'IS') continue;
      const course = courseByKey.get(tuple(c.class_name, subject));
      const key = tuple(student.id, course.id);
      if (!enrollmentKeys.has(key)) { enrollmentKeys.add(key); newEnrollments.push({ student_id: student.id, course_id: course.id }); }
    }
  }
  await insertBatch(db, 'student_courses', newEnrollments);
  log(`Selesai: ${madeTeachers.length} guru, ${madeStudents.length} siswa, ${madeParents.length} orang tua, ${madeCourses.length} course, ${newSchedules.length} jadwal, ${newEnrollments.length} enrollment baru.`);
  return summary;
}

async function main() {
  const [plan, rawAccounts] = await Promise.all(['rencana-seeder.json', 'daftar-akun.json'].map(async (name) => JSON.parse(await readFile(path.join(privateDir, name), 'utf8'))));
  let existingTeachers = [];
  try { existingTeachers = JSON.parse(await readFile(path.join(privateDir, 'guru-sudah-ada.json'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const accounts = applyExistingTeachers(rawAccounts, existingTeachers);
  if (process.argv.includes('--validate')) {
    console.log('Validasi lokal:', JSON.stringify(validatePlan(plan, accounts)));
    return;
  }
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum tersedia.');
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const checkpointPath = path.join(privateDir, 'checkpoint-auth.json');
  let checkpoint = {};
  try { checkpoint = JSON.parse(await readFile(checkpointPath, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const trustedIds = new Map(Object.entries(checkpoint));
  const saveCheckpoint = async (ids) => {
    const temporary = `${checkpointPath}.tmp`;
    await writeFile(temporary, JSON.stringify(Object.fromEntries(ids), null, 2) + '\n', { mode: 0o600 });
    await chmod(temporary, 0o600);
    await rename(temporary, checkpointPath);
  };
  await seedSchool(db, plan, accounts, { apply: process.argv.includes('--apply'), trustedIds, onAuthCreated: saveCheckpoint, existingTeachers, reviewInactive: process.argv.includes('--review-inactive') });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => { console.error('Seeder berhenti:', error.message); process.exitCode = 1; });
}
