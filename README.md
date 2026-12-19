# SMANTI Connect — Panduan Teknis

SMANTI Connect adalah LMS untuk SMAN 3 Malang. Frontend React berkomunikasi dengan backend Node.js, serta menggunakan Supabase untuk autentikasi, database, dan penyimpanan berkas. Fitur meliputi materi dan tugas (B5), kuis (B6), forum dan pesan (B7), serta presensi dan pemantauan orang tua (B8).

Panduan penggunaan yang dapat dibagikan kepada guru tersedia di **[Panduan Guru dan Pengguna](docs/PANDUAN-GURU.md)**.

> **Kondisi database:** repository ini belum memuat skema dasar dan seluruh fungsi SQL untuk membangun database kosong. Gunakan database yang sudah disiapkan, atau minta dump skema dan fungsi lengkap kepada pengelola database sebelum membuat lingkungan baru. Migrasi yang tersedia merupakan tambahan, bukan pengganti dump lengkap.

## 1. Arsitektur dan modul

```text
Browser → client/ (React + Vite) → server/ (Express + Socket.IO)
                                      ↓
                         Supabase Auth, PostgreSQL, Storage
```

Frontend dan backend harus berjalan bersamaan. Menjalankan `client` saja tidak menjalankan API. Backend juga menjalankan proses berkala untuk kuis kedaluwarsa dan notifikasi presensi.

| Modul | Fungsi | Lokasi utama |
| --- | --- | --- |
| Auth dan master | Login, akun, profil, kelas, mapel, course, jadwal dan admin | `server/src/modules/auth`, `server/src/modules/master` |
| B5 | Kelas, materi, tugas, pengumpulan, nilai, dashboard dan notifikasi | `client/src/pages/b5`, `server/src/modules/b5` |
| B6 | Bank soal, kuis, pengerjaan, penilaian dan hasil | `client/src/pages/b6`, `server/src/modules/b6` |
| B7 | Forum, moderator, chat kelas/pribadi, reaksi dan Socket.IO | `client/src/pages/b7`, `server/src/modules/b7` |
| B8 | Presensi guru/siswa, notifikasi, pesan dan pemantauan orang tua | `client/src/pages/b8`, `server/src/modules/b8` |

Data yang terlihat bergantung pada akun Supabase Auth, profil role, kelas, relasi orang tua–siswa, guru pengampu, course, dan jadwal di database.

## 2. Prasyarat dan instalasi

- Node.js 20.19 atau lebih baru dalam seri 20, atau 22.12 ke atas; disarankan Node.js 22.12 atau lebih baru. Persyaratan tersebut mengikuti Vite yang terpasang pada proyek.
- npm, Git, dan akses ke repository.
- Supabase dengan skema, fungsi, akun, data master, dan bucket yang kompatibel.
- Dua terminal untuk menjalankan frontend dan backend.

Periksa versi dan instal dependensi dari root repository:

```bash
node --version
npm --version
cd server
npm ci
cd ../client
npm ci
```

Gunakan lockfile pada masing-masing folder. `package.json` di root bukan pengganti instalasi pada `client` dan `server`.

## 3. Environment

### Backend: `server/.env`

Buat file dari contoh dan isi menggunakan nilai proyek Supabase:

```bash
cp server/.env.example server/.env
```

Contoh berikut hanya placeholder:

```dotenv
PORT=5000
SUPABASE_URL=https://PROJECT-REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=ISI_PUBLISHABLE_ATAU_ANON_KEY
SUPABASE_SECRET_KEY=ISI_SECRET_ATAU_SERVICE_ROLE_KEY
SUPABASE_STORAGE_BUCKET_MATERIALS=materials
SUPABASE_STORAGE_BUCKET_ASSIGNMENTS=assignments
SUPABASE_STORAGE_BUCKET_SUBMISSIONS=submissions
SUPABASE_STORAGE_BUCKET_CORRECTIONS=corrections
SUPABASE_SIGNED_URL_TTL_SECONDS=3600
```

| Variabel | Keterangan |
| --- | --- |
| `PORT` | Port backend; default `5000`, atau mengikuti `PORT` dari hosting. |
| `SUPABASE_URL` | URL proyek Supabase. |
| `SUPABASE_PUBLISHABLE_KEY` | Kunci publishable; nama lama `SUPABASE_ANON_KEY` juga diterima. |
| `SUPABASE_SECRET_KEY` | Kunci rahasia server; nama lama `SUPABASE_SERVICE_ROLE_KEY` juga diterima. Nilainya harus berbeda dari kunci publishable. |
| `SUPABASE_STORAGE_BUCKET_MATERIALS` | Nama bucket materi; diperlukan untuk upload dan signed URL materi guru. |
| `SUPABASE_STORAGE_BUCKET_ASSIGNMENTS`, `..._SUBMISSIONS`, `..._CORRECTIONS` | Nama bucket tugas, pengumpulan, dan koreksi; default kode berturut-turut `assignments`, `submissions`, dan `corrections`. |
| `SUPABASE_SIGNED_URL_TTL_SECONDS` | Masa berlaku signed URL dalam detik; default `3600`. |

Backend membaca `.env` berdasarkan direktori kerja proses. Perintah di panduan ini dijalankan dari `server`, sehingga file yang terbaca adalah `server/.env`; `server/src/.env` tidak otomatis digunakan. Untuk hosting, isi environment melalui pengaturan layanan backend.

### Frontend: `client/.env.local`

Buat file secara manual; `client/.env.example` pada versi ini masih kosong:

```dotenv
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_PRESENSI_SOURCE=api
VITE_SUPABASE_URL=https://PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=ISI_PUBLISHABLE_ATAU_ANON_KEY
```

| Variabel | Keterangan |
| --- | --- |
| `VITE_API_BASE_URL` | URL dasar backend **termasuk `/api/v1`**. Pada hosting, gunakan URL backend publik HTTPS. |
| `VITE_PRESENSI_SOURCE` | Isi `api` agar B8 menggunakan backend. Jika tidak diisi, layanan presensi guru default ke `mock`. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Digunakan oleh sebagian alur autentikasi frontend; gunakan URL dan kunci publishable/anon dari proyek yang sama. |
| `VITE_B6_API_BASE_URL` | Opsional, override alamat API B6; umumnya tidak perlu agar mengikuti `VITE_API_BASE_URL`. |
| `VITE_DEMO_LOGIN` | Opsional; `true` menampilkan login demo pada halaman yang memakainya. |

Variabel `VITE_*` dikirim ke browser. **Jangan menaruh secret key atau service-role key di frontend**, source code, atau Git. Restart Vite setelah mengubah environment; untuk deployment, build/redeploy frontend kembali.

## 4. Database dan Storage

Pastikan skema `master`, `b5`, `b6`, dan `b8` berikut tabel, relasi, constraint, hak akses, dan fungsi SQL sesuai versi aplikasi. Implementasi B7 saat ini memakai tabel seperti `public.forums`, `public.forum_posts`, dan `public.b7_chat_*`, selain data `master`; tidak semua data B7 berada di skema `b7`.

Pastikan Supabase Data API mengekspos skema yang dibutuhkan backend dan memiliki izin sesuai. Akun Auth harus terhubung dengan `master.users` dan profil guru/siswa/orang tua yang sesuai. Kelas, siswa, course, pengampu, jadwal, periode, dan relasi orang tua harus diisi dengan benar.

### Migrasi yang tersedia

**Jangan menjalankan seluruh SQL tanpa pemeriksaan.** Backup terlebih dahulu, cek kondisi database dan isi setiap skrip, kemudian jalankan hanya migrasi yang memang diperlukan melalui Supabase SQL Editor. Beberapa skrip mengubah constraint, policy, atau data. Skema yang berlabel “context only” bukan skrip instalasi siap jalan.

- B7: [forum/chat](server/src/modules/b7/sql/001_b7_forum_and_chat.sql), [moderator](server/src/modules/b7/sql/002_b7_forum_moderator_controls.sql), dan [reaksi](server/src/modules/b7/sql/003_b7_reactions.sql). Tinjau urutan dan dependensi terhadap `master`.
- B8: lihat [folder migrasi B8](server/src/modules/b8/sql). File yang tersedia bernomor `001`, `002`, `004`, `005`, `006`, `007`, `008`, dan `009`; file `003` tidak ada dalam repository. Skema dasar B8 harus tersedia dahulu.
- B6: [transaksi penghapusan kuis](server/database/migrations/20261220_b6_delete_quiz.sql) diperlukan untuk fitur hapus kuis saat ini.
- B8: [kolom notifikasi terjadwal](server/src/modules/b8/sql/009_scheduled_notification.sql) diperlukan oleh scheduler presensi.

Backend B6 juga memanggil `b6.save_quiz_answer`, `b6.submit_quiz_attempt`, dan `b6.grade_quiz_attempt_transactional`. Definisi fungsi-fungsi tersebut dan skema dasar lengkap tidak ada dalam snapshot repository ini. Pastikan fungsi dan kolom yang digunakan tersedia pada database target; minta skrip/dump lengkap kepada pengelola sebelum menggunakan database baru.

### Bucket Storage

| Bucket default | Kegunaan | Akses dalam kode |
| --- | --- | --- |
| `materials` | File materi B5 | Signed URL; nama diatur lewat environment. |
| `assignments` | Lampiran tugas B5 | Signed URL. |
| `submissions` | Pengumpulan siswa B5 | Signed URL. |
| `corrections` | File koreksi guru B5 | Signed URL. |
| `question-images` | Gambar soal B6 | URL publik; jangan gunakan untuk berkas rahasia. |
| `chat-attachments` | Lampiran pesan orang tua B8 | Signed URL. |

Untuk file yang menggunakan signed URL, gunakan bucket privat dan pastikan kebijakan serta akses server sesuai. Nama bucket, ukuran, MIME type, dan kebijakan Storage harus cocok dengan aplikasi. Middleware materi dan tugas membatasi hingga 5 file, masing-masing 5 MB; middleware pengumpulan membatasi hingga 2 file, masing-masing 5 MB. Batas bucket dapat lebih ketat, sehingga upload dan unduh tetap perlu diuji.

### Seeder

[Skrip seeder sekolah](server/database/school-seed/seed.mjs) memerlukan rencana dan data akun di folder privat yang tidak disertakan. Baca skrip dan tinjau data serta target sebelum menjalankannya. Default skrip adalah *dry run*; opsi `--apply` melakukan penulisan. Jangan menjalankan seeder atau perintah `seed:*:clean` pada database sekolah tanpa memahami dampaknya. Jangan membagikan data pribadi atau daftar kata sandi bersama source code.

## 5. Menjalankan secara lokal

Setelah environment, database, dan bucket siap, jalankan dua terminal dari root repository.

**Terminal backend:**

```bash
cd server
npm run dev
```

Gunakan `npm start` untuk menjalankan tanpa mode watch. Default port adalah 5000. Buka `http://localhost:5000/api/health` untuk memeriksa proses backend dan koneksi database yang dipakai endpoint tersebut. Respons root `/` hanya menunjukkan server merespons, bukan seluruh fitur sehat.

**Terminal frontend:**

```bash
cd client
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`, lalu masuk menggunakan akun dari administrator. Backend, database, bucket, dan relasi akun harus siap agar data muncul.

## 6. Tes dan evaluasi

```bash
# Frontend
cd client
npm test
npm run build
npm run lint
```

```bash
# Backend, dari root repository atau terminal baru
cd server
npm test
```

Hasil pemeriksaan workspace pada 20 Desember 2026: **32 tes frontend lulus, 90 tes backend lulus, dan build frontend berhasil**. Lint masih melaporkan **134 error dan 16 warning**, terutama variabel/import tidak terpakai dan aturan React Hooks; jumlah dapat berubah mengikuti kode. Build juga memperingatkan bundle berukuran besar. Lulus tes tidak membuktikan seluruh alur pada database dan hosting target telah teruji.

Uji manual pada lingkungan terpisah dengan akun admin, guru, siswa, dan orang tua:

1. Login, profil, hak akses, dan kelas/course yang sesuai.
2. Upload, buka dan unduh materi; buat tugas, kumpulkan, nilai, dan lihat hasil.
3. Buat soal dan kuis, publikasikan, kerjakan, uji waktu habis/koneksi putus, nilai esai, publikasikan nilai dan lihat hasil siswa.
4. Buat forum/balasan; uji moderator, pesan dan realtime dengan dua akun.
5. Buka presensi langsung/terjadwal, isi, koreksi, tutup, uji pengingat, notifikasi, rekap dan akses orang tua.
6. Uji akses lintas role/kelas yang seharusnya ditolak, serta upload dan batas Storage.

## 7. Deployment

- **Frontend Vite:** untuk Vercel, gunakan root directory `client`, build command `npm run build`, dan output directory `dist`; atur variabel `VITE_*` pada environment frontend. Akses langsung atau refresh rute React Router memerlukan fallback SPA. Contoh `client/vercel.json` jika root Vercel adalah `client`:

  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```

  Contoh tersebut perlu ditambahkan saat diperlukan; file tersebut belum tentu ada di repository. Lihat [panduan Vite di Vercel](https://vercel.com/docs/frameworks/frontend/vite).
- **Backend:** deploy folder `server` sebagai proses Node.js; install `npm ci`, start `npm start`, atur environment server, dan gunakan `PORT` dari platform. Pastikan platform mendukung Socket.IO/WebSocket dan proses berkala.
- Atur `VITE_API_BASE_URL` ke URL backend publik dengan akhiran `/api/v1`. `localhost` di browser guru merujuk ke perangkat guru sendiri, bukan komputer pengembang.
- CORS backend saat ini terbuka (`cors()` dan origin Socket.IO `*`); tinjau pembatasan origin dan pengamanan sebelum penggunaan lebih luas.
- Jika server tidur, berhenti, atau kehabisan kuota, proses kuis kedaluwarsa dan notifikasi presensi dapat terlambat. Siapkan pemantauan, backup, lingkungan uji terpisah dan scheduler yang andal sebelum penggunaan penting.

## 8. Masalah umum

| Gejala | Yang diperiksa |
| --- | --- |
| `Failed to fetch` | Backend aktif, `VITE_API_BASE_URL`, HTTPS, jaringan, log backend dan CORS. |
| Login berhasil tetapi kelas kosong | Akun Auth, `master.users`, profil role, kelas, course, jadwal, dan tahun ajaran aktif. |
| Presensi menampilkan data contoh | `VITE_PRESENSI_SOURCE=api`, lalu restart/redeploy frontend. |
| Upload/unduh gagal | Nama bucket, variabel environment, tipe/ukuran file, kebijakan Storage dan log backend. |
| Kuis gagal disimpan, dinilai, atau dihapus | Fungsi dan migrasi B6, izin, log backend, serta relasi attempt. |
| Notifikasi presensi tidak muncul | Migrasi B8 `009`, opsi notifikasi, relasi akun, jadwal, dan server/scheduler yang aktif. |
| Forum/chat tidak realtime | Socket.IO/WebSocket, URL backend, token, izin dan log server. |
| Refresh halaman Vercel 404 | Fallback SPA/rewrite dan root directory deployment. |

Jangan menempelkan `.env`, secret key, token, atau data pribadi ke laporan error. Bagikan pesan yang sudah disamarkan dan langkah untuk mengulang masalah.
