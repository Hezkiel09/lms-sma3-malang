# SMANTI CONNECT – Modul B6
### Bank Soal dan Pengelolaan Kuis

SMANTI CONNECT merupakan sistem informasi pembelajaran berbasis web yang dikembangkan untuk mendukung kegiatan pembelajaran dan evaluasi di SMA Negeri 3 Malang.

Modul B6 berfokus pada pengelolaan bank soal, pembuatan kuis, serta proses pengerjaan dan penilaian kuis. Modul ini membantu guru dalam menyusun dan mengelola soal, sekaligus memudahkan siswa dalam mengikuti evaluasi pembelajaran secara digital.

---

## Fitur Utama B6

### 1. Bank Soal
Fitur ini digunakan oleh guru untuk mengelola kumpulan soal yang dapat digunakan kembali dalam pembuatan kuis.

Fungsi utama:
- Menambahkan soal baru ke dalam bank soal.
- Melihat daftar soal yang telah dibuat.
- Mengelola dan memperbarui informasi soal.
- Mengatur pilihan jawaban dan kunci jawaban sesuai jenis soal.
- Mengatur bobot nilai pada soal.

### 2. Pembuatan Kuis
Fitur ini memungkinkan guru menyusun kuis menggunakan soal-soal yang tersedia di bank soal.

Fungsi utama:
- Membuat kuis baru.
- Memilih soal dari bank soal.
- Mengatur informasi dan konfigurasi kuis.
- Menentukan kelas atau sasaran peserta kuis.
- Mempublikasikan kuis agar dapat dikerjakan siswa.

### 3. Pengerjaan Kuis
Fitur ini digunakan oleh siswa untuk mengikuti kuis yang telah dipublikasikan oleh guru.

Fungsi utama:
- Melihat kuis yang tersedia.
- Mengakses kuis sesuai kelas atau mata pelajaran.
- Mengerjakan soal yang diberikan.
- Mengirimkan jawaban setelah menyelesaikan kuis.

### 4. Penilaian Kuis
Fitur penilaian digunakan untuk memproses jawaban siswa berdasarkan kunci jawaban dan bobot nilai yang telah ditentukan.

Fungsi utama:
- Memeriksa jawaban siswa secara otomatis untuk soal yang mendukung penilaian otomatis.
- Menghitung nilai berdasarkan bobot soal.
- Menyimpan hasil pengerjaan kuis.
- Menampilkan hasil penilaian.
- Membantu guru melihat hasil dan rekap nilai siswa.

---

## Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| React.js | Membangun tampilan aplikasi |
| Vite | Menjalankan dan membangun aplikasi frontend |
| Tailwind CSS | Mengatur tampilan dan desain aplikasi |
| Node.js | Menjalankan lingkungan backend JavaScript |
| Express.js | Membangun layanan backend dan API |
| Supabase | Menyediakan layanan database PostgreSQL |

---

# Panduan Instalasi

## 1. Persiapan

Sebelum menjalankan project, pastikan beberapa hal berikut sudah tersedia:

- Laptop atau komputer.
- Koneksi internet.
- Visual Studio Code.
- Node.js.
- Git (jika ingin mengambil project langsung dari GitHub).

## 2. Instalasi Node.js

Node.js diperlukan agar project dapat dijalankan di komputer.

Langkah instalasi:

1. Buka situs resmi Node.js.
2. Unduh versi **LTS (Long Term Support)** yang direkomendasikan.
3. Jalankan file installer yang sudah diunduh.
4. Ikuti proses instalasi dengan menekan tombol Next sampai selesai.
5. Setelah instalasi selesai, buka kembali Visual Studio Code atau terminal.

Untuk memastikan Node.js sudah terpasang:

1. Buka terminal atau Command Prompt.
2. Ketik perintah berikut:

   ```bash
   node -v
   ```

3. Kemudian ketik:

   ```bash
   npm -v
   ```

Jika keduanya menampilkan nomor versi, berarti Node.js dan npm sudah berhasil dipasang.

## 3. Mengunduh Project

Unduh atau clone repository SMANTI CONNECT dari GitHub.

```bash
git clone https://github.com/Hezkiel09/lms-sma3-malang.git
```

Setelah selesai, buka folder project tersebut menggunakan Visual Studio Code.

## 4. Menjalankan Backend

Backend bertugas mengelola proses pengolahan data dan komunikasi dengan database.

Langkah-langkah:

1. Buka folder project di Visual Studio Code.
2. Buka terminal.
3. Masuk ke folder `server`:

   ```bash
   cd server
   ```

4. Instal seluruh kebutuhan project:

   ```bash
   npm install
   ```

5. Setelah proses instalasi selesai, jalankan backend:

   ```bash
   npm run dev
   ```

Backend akan berjalan sesuai konfigurasi project.

## 5. Menjalankan Frontend

Frontend merupakan bagian aplikasi yang ditampilkan dan digunakan oleh guru maupun siswa.

Buka terminal baru di Visual Studio Code, kemudian ikuti langkah berikut:

1. Masuk ke folder `client`:

   ```bash
   cd client
   ```

2. Instal kebutuhan project:

   ```bash
   npm install
   ```

3. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

4. Setelah berhasil dijalankan, terminal akan menampilkan alamat aplikasi lokal. Buka alamat tersebut melalui browser.

---

## Catatan

- Backend dan frontend perlu dijalankan secara terpisah ketika menggunakan project secara lokal.
- Pastikan konfigurasi environment variable yang dibutuhkan sudah tersedia sebelum menjalankan aplikasi.
- Koneksi database menggunakan Supabase sehingga konfigurasi URL dan key yang sesuai dengan project diperlukan.
- Jika terjadi kendala saat instalasi, pastikan Node.js sudah terpasang dan koneksi internet tersedia.

---

## Pengembang

**SMANTI CONNECT – Modul B6**

Pengembangan modul Bank Soal dan Pengelolaan Kuis dilakukan sebagai bagian dari pengembangan sistem informasi pembelajaran SMA Negeri 3 Malang.
