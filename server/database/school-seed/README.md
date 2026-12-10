# Seeder data sekolah 2026/2027

Seeder ini menggunakan Supabase Auth Admin API untuk membuat akun, seperti alur aplikasi, lalu mengisi tabel `master` melalui Supabase. Data sekolah, kata sandi, hasil pencocokan, dan checkpoint disimpan di `server/database/school-seed-private/`, yang diabaikan Git. **Jangan membagikan isi folder tersebut secara publik.**

**Status 10 Desember 2026:** impor telah dijalankan pada Supabase yang dikonfigurasi proyek dan 2026/2027 telah diaktifkan. Hasil rekonsiliasi: 65 profil guru, 1.061 siswa, 1.042 relasi orang tua, 530 course, 730 jadwal, dan 17.688 enrollment sesuai rencana. Sebanyak 19 relasi orang tua masih menunggu verifikasi. Daftar hasil tersedia dalam folder privat sebagai `daftar-akun-aktif.txt`. Langkah impor di bawah adalah dokumentasi, bukan instruksi untuk menjalankan impor kembali tanpa keperluan.

## Kondisi rencana

- 65 guru, 1.061 siswa dan 1.042 akun orang tua yang dapat dicocokkan; 19 siswa belum memiliki relasi orang tua yang cukup pasti. Lihat `laporan-pemeriksaan.txt` di folder privat. Satu akun guru yang sudah ada dipertahankan dan menggunakan kata sandi lamanya; satu profil guru tanpa akun akan dihubungkan ke akun baru.
- 30 kelas sumber, 530 course dan 730 jadwal. Karena kelas X-A di database sudah berisi tiga siswa lama, data sekolah menggunakan kelas terpisah `X-A (2026/2027)` sesuai persetujuan pengguna.
- Tahun 2026/2027, semester Ganjil: semester merupakan asumsi awal dan perlu dikonfirmasi jika berbeda dari jadwal uji coba.
- Jam 0–13 adalah perkiraan, sesuai persetujuan pengguna: slot 0 pukul 06.30–07.15 WIB dan setiap slot berikutnya bertambah 45 menit, tanpa jeda terpisah. Akhir kegiatan diperkirakan dari durasi kontrak dan slot berikutnya. **Sesuaikan dengan jadwal resmi sebelum menggunakan presensi untuk keperluan sebenarnya.**
- Course dengan beberapa guru memakai guru pertama sesuai urutan data sekolah; semua guru tetap dicatat pada jadwal. Saat ini B5/B6 membatasi course pada satu guru pengampu, sehingga guru lain belum otomatis mendapat hak mengelola course tersebut. Ini memerlukan perubahan model dan logika aplikasi jika semua guru harus mengelola course yang sama.
- Enrollment mapel agama memperhatikan kode agama siswa dalam berkas. Namun middleware B5 saat ini juga memberikan akses berdasarkan kelas, sehingga enrollment bukan pembatas akses mapel yang menyeluruh. Jangan menganggap pemisahan agama/mapel pilihan sebagai jaminan privasi tanpa meninjau aturan akses aplikasi.
- Tidak membuat materi, tugas, kuis, nilai, sesi presensi, pesan, atau aktivitas palsu. B7 membuat percakapan kelas sesuai alur aplikasi; guru membuat materi/kuis dan presensi melalui fitur yang tersedia.

## Pemeriksaan dan impor

1. Periksa `daftar-akun-rencana.txt` dan `laporan-pemeriksaan.txt` dalam folder privat. Daftar adalah **rencana**, bukan bukti akun aktif. Email adalah identitas internal buatan, bukan jaminan kotak surat aktif. Akun lama memakai kata sandi sebelumnya dan tidak direset.
2. Siapkan `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di `server/.env`; jangan bagikan service-role key.
3. Dari root proyek, periksa kesesuaian rencana dengan database tanpa menulis:

   ```sh
   node server/database/school-seed/seed.mjs --review-inactive
   ```

   Perintah ini hanya membolehkan pemeriksaan ketika periode target belum aktif; perintah impor tetap menolak periode yang tidak aktif. Jika ada konflik data, proses berhenti tanpa membuat akun.
4. Pengguna telah menyetujui 2026/2027 sebagai tahun aktif untuk uji coba. Saat benar-benar siap mengimpor, jalankan `aktifkan-tahun-2026-2027.sql` di Supabase SQL Editor. SQL ini menonaktifkan tahun aktif lain dan mengaktifkan 2026/2027 dalam satu transaksi; data tahun lain tidak dihapus.
5. Ulangi pemeriksaan tanpa `--review-inactive`:

   ```sh
   node server/database/school-seed/seed.mjs
   ```

6. Setelah hasil pemeriksaan ditinjau dan data yang belum cocok diketahui, jalankan impor **sekali**:

   ```sh
   node server/database/school-seed/seed.mjs --apply
   ```

   Proses ini membuat banyak akun dan data asli di database. Jangan menjalankan beberapa proses impor bersamaan. Auth dan tabel master menggunakan operasi terpisah, sehingga impor bukan satu transaksi atomik. Jika gagal, jangan hapus/ubah file privat; jalankan pemeriksaan lagi dan proses yang sama dapat dilanjutkan. Jika proses berhenti tepat setelah Auth membuat akun tetapi sebelum checkpoint lokal tersimpan, pemeriksaan akan menghentikan proses untuk rekonsiliasi manual, bukan mengambil alih akun tersebut.
7. Jangan menghapus `checkpoint-auth.json`, `guru-sudah-ada.json`, `rencana-seeder.json`, atau `daftar-akun.json`: keempatnya diperlukan untuk mengenali akun dan mempertahankan kata sandi saat proses dilanjutkan. Folder ini tidak dibawa Git, sehingga buat cadangan privat yang aman.

## Menyiapkan ulang rencana

`python3 server/database/school-seed/prepare.py` membaca berkas sekolah dari `~/Downloads` tanpa terhubung ke Supabase. Untuk lokasi lain gunakan `--source-dir`. Perintah menolak menimpa daftar akun yang sudah ada. `--refresh-plan` mempertahankan identitas dan kata sandi, serta akan menolak perubahan identitas akun yang belum ditinjau. Pemetaan guru yang sudah ada bersifat khusus untuk database yang diperiksa; jangan gunakan di proyek Supabase lain tanpa pemeriksaan ulang.
