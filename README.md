# SMANTI Connect

**SMANTI Connect** adalah *Learning Management System* (LMS) terintegrasi yang dikembangkan untuk menyederhanakan alur pengelolaan materi pembelajaran, penugasan terjadwal, pengumpulan berkas, hingga penilaian daring di **SMA Negeri 3 Kota Malang**.

Proyek ini dikembangkan sebagai bagian dari **Capstone Project 2026** oleh **Tim CourseHub (Kelompok B5)**, Program Studi S1 Pendidikan Teknologi Informasi, Fakultas Ilmu Komputer, Universitas Brawijaya.

---

## Latar Belakang & Ruang Lingkup

Sebelumnya, proses pembelajaran daring di SMAN 3 Kota Malang masih tersebar di beberapa platform terpisah (Google Classroom, WhatsApp, dan Google Drive) akibat belum tersedianya fitur batas waktu pengumpulan (*due date*) dan antarmuka yang kurang intuitif pada sistem lama.

**Ruang Lingkup Kelompok B5** berfokus pada modul inti pembelajaran asinkronus:
- **Pengelolaan & Pratinjau Materi Terpusat**: Pengelompokan modul berdasarkan bab/pertemuan dengan pratinjau dokumen langsung di peramban serta pelacakan progres belajar siswa.
- **Penugasan Terjadwal & Tenggat Waktu**: Pembuatan tugas lengkap dengan instruksi, lampiran soal, jadwal rilis otomatis, dan pengaturan batas waktu pengumpulan.
- **Pengumpulan Berkas Tugas Daring**: Unggah dokumen jawaban siswa dengan indikator hitung mundur tenggat dan status pengiriman *real-time*.
- **Koreksi PDF & Penilaian Terintegrasi**: Rekap pengumpulan seluruh kelas, fitur anotasi/coretan koreksi langsung pada dokumen PDF siswa di web, serta input nilai dan umpan balik terpusat.

---

## Teknologi yang Digunakan

### Frontend
- **React 19** + **Vite**
- **React Router**
- **Tailwind CSS**

### Backend & Database
- **Node.js** + **Express.js** (REST API)
- **PostgreSQL** via **Supabase**
- **Supabase Storage** (Penyimpanan berkas materi dan tugas)

---

## Struktur Proyek

```text
smanti-connect/
├── client/          # Aplikasi frontend (React + Vite + Tailwind CSS)
├── server/          # Aplikasi backend & REST API (Node.js + Express.js)
└── README.md
```

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Node.js** v18+
- **npm**
- Akun dan proyek **Supabase** (untuk konfigurasi *database* dan *storage*)

### Langkah Instalasi

1. **Clone repositori ini**
   ```bash
   git clone <url-repositori-github-kalian>
   cd <nama-folder-repositori>
   ```

2. **Konfigurasi Environment Variables**
   Salin berkas `.env.example` menjadi `.env` pada folder `server` dan `client`, lalu isi dengan kredensial Supabase milik Anda:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

3. **Jalankan Backend (`server`)**
   ```bash
   cd server
   npm install
   npm run dev
   ```

4. **Jalankan Frontend (`client`)**
   Buka terminal baru, lalu jalankan:
   ```bash
   cd client
   npm install
   npm run dev
   ```

5. **Akses Aplikasi**
   Buka peramban dan kunjungi `http://localhost:5173`.

---

## Tim Pengembang — CourseHub (B5)

| Nama | NIM | Peran |
| :--- | :--- | :--- |
| **Muhammad Rasyid Ridho** | 245150600111003 | Backend Developer & Database |
| **Ikrima Maisya Anwar** | 245150600111014 | Project Manager & Analyst |
| **Salsabila Zalyyatul Ummah** | 245150607111003 | Frontend Developer |
| **Elfrida Gyon Widad** | 245150607111007 | UI/UX Designer |

- **Dosen Pembimbing:** Ir. Admaja Dwi Herlambang, S.Pd., M.Pd.
- **PIC Mitra:** Luh Murniasih, M.Pd. (SMAN 3 Kota Malang)