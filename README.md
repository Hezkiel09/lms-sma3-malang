# LMS SMAN 3 MALANG

## Menjalankan server

```bash
cd server
npm ci
npm start
```

Server membaca `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` dari environment. File `server/.env` atau `server/src/.env` dapat digunakan untuk konfigurasi lokal. Jangan commit file `.env`.

### Perubahan database

Jika database belum memiliki kolom jawaban esai, jalankan
[`20261201_add_text_answer_to_student_answers.sql`](./server/database/migrations/20261201_add_text_answer_to_student_answers.sql)
melalui Supabase SQL Editor. Script ini menambahkan `b6.student_answers.text_answer`,
menyalin nilai dari `answer_text` bila kolom lama tersedia, lalu meminta PostgREST
memuat ulang schema cache.

Untuk menyimpan status publikasi nilai kuis, jalankan
[`20261203_add_quiz_results_publication.sql`](./server/database/migrations/20261203_add_quiz_results_publication.sql)
melalui Supabase SQL Editor.

Endpoint server tersedia di:

- `/api/v1/banks`
- `/api/v1/quizzes`
- `/api/v1/master`

## Menjalankan client

```bash
cd client
npm ci
npm run dev
```
