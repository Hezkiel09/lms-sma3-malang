#!/usr/bin/env python3
"""Prepare a private, reviewable LMS seed plan from the school's CSV exports.

This command does not contact Supabase. Output contains personal data and initial
passwords, so the destination is gitignored and files are owner-readable only.
"""
import argparse
import collections
import csv
import glob
import io
import json
import os
from pathlib import Path
import re
import secrets
import unicodedata
import zipfile

HERE = Path(__file__).resolve().parent
PRIVATE = HERE.parent / 'school-seed-private'
CLASS_RE = re.compile(r'\b(XII|XI|X)\s*[-–]\s*([A-J])\b')

def norm(value):
    value = unicodedata.normalize('NFKD', value.upper())
    return re.sub(r'[^A-Z0-9]+', ' ', value).strip()

def csv_rows(data):
    return list(csv.reader(io.StringIO(data.decode('utf-8-sig', errors='strict'))))

def find_one(folder, pattern):
    matches = list(folder.glob(pattern))
    if len(matches) != 1:
        raise ValueError(f'Perlu tepat satu berkas {pattern}; ditemukan {len(matches)}')
    return matches[0]

def class_in(row):
    match = CLASS_RE.search(' '.join(row[:3]).upper())
    return f'{match[1]}-{match[2]}' if match else None

def write_private(path, content):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as file:
        file.write(content)
    os.chmod(path, 0o600)

def fmt_minutes(minutes):
    return f'{minutes // 60:02}:{minutes % 60:02}:00'

def run(folder, refresh_plan=False):
    roster = []
    sources = [(find_one(folder, 'DAFTAR NAMA NIS KELAS X *.csv'), None)]
    for grade in ('XI', 'XII'):
        sources.append((find_one(folder, f'DAFTAR NAMA NIS KELAS {grade} *.zip'), grade))
    for path, grade in sources:
        if grade:
            with zipfile.ZipFile(path) as z:
                sheets = [csv_rows(z.read(n)) for n in z.namelist()
                          if n.lower().endswith('.csv') and 'REKAP' not in n.upper()]
        else:
            sheets = [csv_rows(path.read_bytes())]
        if len(sheets) != 1:
            raise ValueError(f'Daftar siswa ambigu: {path.name}')
        current = None
        for row in sheets[0]:
            if row and row[0].strip().lower() == 'kelas':
                current = class_in(row)
            if len(row) > 4 and row[0].strip().isdigit() and row[1].strip().isdigit() and row[2].strip():
                if not current:
                    raise ValueError('Siswa tanpa penanda kelas')
                roster.append({'nis': row[1].strip(), 'name': row[2].strip(),
                               'class_name': current, 'religion_code': row[4].strip(),
                               'choice': row[5].strip() if len(row) > 5 else ''})
    if len({s['nis'] for s in roster}) != len(roster):
        raise ValueError('NIS ganda pada data sumber')

    parent_index = collections.defaultdict(list)
    with zipfile.ZipFile(find_one(folder, 'Daftar Nama Murid*.zip')) as z:
        for name in z.namelist():
            if not name.lower().endswith('.csv'):
                continue
            current = None
            for row in csv_rows(z.read(name)):
                if row and row[0].strip().lower().startswith('kelas'):
                    current = class_in(row)
                if len(row) > 3 and row[0].strip().isdigit() and row[1].strip():
                    parent_index[(current, norm(row[1]))].append((row[2].strip(), row[3].strip()))
    unresolved = []
    for student in roster:
        choices = set(parent_index[(student['class_name'], norm(student['name']))])
        choices = {value for value in choices if any(value)}
        if len(choices) == 1:
            p1, p2 = next(iter(choices))
            student['parent_name'] = ' / '.join(p for p in (p1, p2) if p)
        else:
            student['parent_name'] = None
            unresolved.append(student['nis'])

    with zipfile.ZipFile(find_one(folder, 'Data Akademik, Jadwal, Guru-*.zip')) as z:
        def sheet(name):
            found = [n for n in z.namelist() if n.endswith('-' + name + '.csv')]
            if len(found) != 1:
                raise ValueError(f'Sheet {name} tidak ditemukan atau ambigu')
            return csv_rows(z.read(found[0]))
        entries = [r[1].strip() for r in sheet('Guru')[1:] if len(r) > 1 and r[1].strip()]
        groups = {name for name in entries if name.upper().startswith('SELURUH MURID')}
        teachers = [name for name in entries if name not in groups]
        teacher_aliases = {norm(name): name for name in teachers}
        if len(teacher_aliases) != len(teachers):
            raise ValueError('Nama guru tidak unik setelah normalisasi')
        classes = [r[0].strip() for r in sheet('Kelas')[1:] if r and CLASS_RE.fullmatch(r[0].strip())]
        official_subjects = [r[1].strip() for r in sheet('Pelajaran')[1:] if len(r) > 1 and r[1].strip()]
        canonical_subject = {norm(name): name for name in official_subjects}
        contracts = collections.defaultdict(list)
        lengths = collections.defaultdict(set)
        current = None
        for row in sheet('Contracts Kelas')[1:]:
            if len(row) < 5:
                continue
            if CLASS_RE.fullmatch(row[0].strip()):
                current = row[0].strip()
            if not (current and row[1].strip() and row[3].strip()):
                continue
            subject = canonical_subject.get(norm(row[3]), row[3].strip())
            duration = {'Single': 1, 'Dobel': 2, 'Tripel': 3}.get(row[4].strip())
            for teacher in (v.strip() for v in row[1].split('/') if v.strip()):
                key = (current, subject)
                if teacher not in contracts[key]:
                    contracts[key].append(teacher)
                if duration:
                    lengths[(current, norm(subject), teacher)].add(duration)
        courses, groups_excluded, multi = [], [], []
        for (class_name, subject), names in sorted(contracts.items()):
            if any(n in groups for n in names):
                groups_excluded.append([class_name, subject])
                continue
            if not all(n in teachers for n in names):
                raise ValueError(f'Guru kontrak tidak ditemukan untuk {class_name}: {subject}')
            courses.append({'class_name': class_name, 'subject_name': subject, 'teacher_name': names[0]})
            if len(names) > 1:
                multi.append({'class_name': class_name, 'subject_name': subject, 'teachers': names})
        # Source grid contains start slot numbers only. Durations are inferred
        # conservatively from the contract and the next occupied cell.
        schedules, skipped = [], []
        for row in sheet('Jadwal Kelas')[2:]:
            class_name = row[0].strip() if row else ''
            if not CLASS_RE.fullmatch(class_name):
                continue
            cells = (row[1:] + [''] * 70)[:70]
            for day_index, day in enumerate(('Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat')):
                day_cells = cells[day_index * 14:(day_index + 1) * 14]
                occupied = [i for i, cell in enumerate(day_cells) if cell.strip()]
                for index, slot in enumerate(occupied):
                    parts = day_cells[slot].split(' / ', 1)
                    if len(parts) != 2:
                        skipped.append({'class_name': class_name, 'day': day, 'slot': slot, 'reason': 'format'})
                        continue
                    subject = canonical_subject.get(norm(parts[0]), parts[0].strip())
                    names = [teacher_aliases.get(norm(v), v.strip()) for v in parts[1].split('/') if v.strip()]
                    next_slot = occupied[index + 1] if index + 1 < len(occupied) else 14
                    gap = next_slot - slot
                    for teacher in names:
                        if teacher in groups:
                            continue
                        allowed = sorted(lengths.get((class_name, norm(subject), teacher), set()))
                        if teacher not in teachers or not allowed:
                            skipped.append({'class_name': class_name, 'day': day, 'slot': slot,
                                            'subject': subject, 'teacher': teacher, 'reason': 'kontrak tidak cocok'})
                            continue
                        possible = [v for v in allowed if v <= gap]
                        if not possible:
                            skipped.append({'class_name': class_name, 'day': day, 'slot': slot,
                                            'subject': subject, 'teacher': teacher, 'reason': 'durasi bertabrakan'})
                            continue
                        duration = max(possible)
                        start = 6 * 60 + 30 + 45 * slot
                        schedules.append({'class_name': class_name, 'subject_name': subject,
                                          'teacher_name': teacher, 'day': day,
                                          'start_time': fmt_minutes(start),
                                          'end_time': fmt_minutes(start + 45 * duration),
                                          'slot': slot, 'duration_slots': duration})
    if len(classes) != len(set(classes)) or len(teachers) != len(set(teachers)):
        raise ValueError('Kelas atau guru ganda pada data sumber')
    if any(s['class_name'] not in classes for s in roster):
        raise ValueError('Ada siswa dengan kelas yang tidak ada pada master kelas')
    homerooms = {c['class_name']: c['teacher_name'] for c in courses
                 if norm(c['subject_name']) == 'PEMBINAAN WALI KELAS'}
    manifest = {'year': '2026/2027', 'semester': 'Ganjil', 'classes': classes,
                'teachers': teachers, 'students': roster, 'courses': courses,
                'schedules': schedules, 'homerooms': homerooms,
                'unresolved_parent_nis': unresolved, 'multi_teacher_courses': multi,
                'skipped_schedule_rows': skipped, 'group_activities': groups_excluded}
    PRIVATE.mkdir(parents=True, exist_ok=True, mode=0o700)
    manifest_path = PRIVATE / 'rencana-seeder.json'
    accounts_path = PRIVATE / 'daftar-akun.json'
    if refresh_plan and manifest_path.exists():
        previous_plan = json.loads(manifest_path.read_text(encoding='utf-8'))
        manifest['class_aliases'] = previous_plan.get('class_aliases', {})
    if not refresh_plan and (manifest_path.exists() or accounts_path.exists()):
        raise FileExistsError('Rencana/akun sudah ada; jangan timpa kata sandi. Simpan cadangan sebelum regenerasi.')
    accounts = []
    used = set()
    for teacher in teachers:
        slug = norm(teacher).lower().replace(' ', '.')
        email = f'{slug}@guru.sman3malang.sch.id'
        if email in used:
            raise ValueError('Email guru duplikat; perlu pemetaan manual')
        used.add(email)
        accounts.append({'role': 'teacher', 'name': teacher, 'email': email,
                         'key': f'teacher:{norm(teacher)}', 'password': secrets.token_urlsafe(15)})
    for student in roster:
        nis = student['nis']
        accounts.append({'role': 'student', 'name': student['name'],
                         'email': f'siswa.{nis}@siswa.sman3malang.sch.id',
                         'key': f'student:{nis}', 'nis': nis, 'password': secrets.token_urlsafe(15)})
        if student['parent_name']:
            accounts.append({'role': 'parent', 'name': student['parent_name'],
                             'email': f'ortu.{nis}@sman3malang.sch.id',
                             'key': f'parent:{nis}', 'nis': nis, 'password': secrets.token_urlsafe(15)})
    if len({a['email'] for a in accounts}) != len(accounts):
        raise ValueError('Email akun tidak unik')
    if refresh_plan:
        if not accounts_path.exists():
            raise FileNotFoundError('Tidak ada daftar akun yang dapat dipertahankan.')
        existing_accounts = json.loads(accounts_path.read_text(encoding='utf-8'))
        existing = {a['key']: a for a in existing_accounts}
        if len(existing) != len(accounts) or any(
            a['key'] not in existing or any(existing[a['key']].get(k) != a.get(k)
                                            for k in ('name', 'email', 'role'))
            for a in accounts
        ):
            raise ValueError('Identitas akun berubah; perlu pemeriksaan manual sebelum memperbarui rencana.')
        accounts = existing_accounts
    else:
        # Write the credential file first; it is never regenerated automatically.
        write_private(accounts_path, json.dumps(accounts, ensure_ascii=False, indent=2) + '\n')
    write_private(manifest_path, json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    by_nis = {s['nis']: s for s in roster}
    old_teacher_path = PRIVATE / 'guru-sudah-ada.json'
    old_teachers = {item['key']: item for item in json.loads(old_teacher_path.read_text(encoding='utf-8'))} if old_teacher_path.exists() else {}
    lines = ['DAFTAR RENCANA AKUN SEKOLAH — RAHASIA',
             'Akun belum aktif sampai seeder dijalankan. Kata sandi digunakan hanya saat akun Auth baru dibuat.',
             'Email adalah identitas internal buatan dan tidak menjamin adanya kotak surat.', '']
    for role, label in (('teacher', 'GURU'), ('student', 'SISWA'), ('parent', 'ORANG TUA')):
        lines.extend((f'=== {label} ===', 'Nama | NIS | Kelas | Email | Kata sandi awal'))
        for account in accounts:
            if account['role'] != role:
                continue
            nis = account.get('nis', '')
            original_class = by_nis.get(nis, {}).get('class_name', '-')
            class_name = manifest.get('class_aliases', {}).get(original_class, original_class)
            old = old_teachers.get(account['key'])
            email = old['email'] if old and old.get('user_id') else account['email']
            password = 'Akun lama: gunakan kata sandi sebelumnya' if old and old.get('user_id') else account['password']
            lines.append(' | '.join((account['name'], nis or '-', class_name, email, password)))
        lines.append('')
    lines.extend(('=== ORANG TUA MENUNGGU VERIFIKASI ===',
                  'Belum dibuatkan akun karena relasi dengan siswa belum cocok unik.'))
    for student in roster:
        if not student['parent_name']:
            lines.append(f"{student['nis']} | {student['class_name']} | {student['name']}")
    write_private(PRIVATE / 'daftar-akun-rencana.txt', '\n'.join(lines) + '\n')
    print(f"Rencana: {len(teachers)} guru, {len(roster)} siswa, {len(roster)-len(unresolved)} orang tua, "
          f"{len(courses)} course, {len(schedules)} jadwal; "
          f"{len(unresolved)} relasi orang tua dan {len(skipped)} slot jadwal perlu diperiksa.")
    print('Belum ada perubahan pada database. Daftar akun berisi rencana, bukan akun yang sudah aktif.')

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', type=Path, default=Path.home() / 'Downloads')
    parser.add_argument('--refresh-plan', action='store_true', help='Perbarui rencana tanpa mengganti identitas atau kata sandi yang sudah dibuat')
    args = parser.parse_args()
    run(args.source_dir, refresh_plan=args.refresh_plan)
