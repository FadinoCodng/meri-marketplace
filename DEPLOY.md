# Deploy Demo Gratis Meri Songket Marketplace (Vercel Hobby)

Paket ini bersih: tanpa database, tanpa pesanan/customer, tanpa bukti transfer.
Saat pertama jalan, aplikasi membuat database baru, 8 produk contoh, dan akun
admin `admin@merisongket.local`.

Render meminta verifikasi kartu dan Koyeb tidak lagi menyediakan deploy gratis
untuk pengguna baru, jadi demo gratis memakai **Vercel Hobby**. Berkas
`api/index.js` dan `vercel.json` menjalankan aplikasi yang sama sebagai fungsi
serverless; file statis di `public/` dilayani Vercel, sedangkan `/api/...` dan
`/uploads/...` diteruskan ke handler aplikasi.

## Cara deploy dari GitHub

1. Pastikan isi folder ini sudah terunggah ke repository GitHub
   `FadinoCodng/meri-marketplace` (branch `main`).
2. Masuk ke https://vercel.com dengan akun GitHub, pilih
   **Add New… → Project**, lalu impor repository `meri-marketplace`.
3. Framework Preset biarkan **Other**. Build Command dan Output Directory
   biarkan kosong/default; jangan mengubah Root Directory.
4. Di **Environment Variables**, tambahkan `ADMIN_INITIAL_PASSWORD` dengan
   password awal admin pilihan Anda (minimal 8 karakter, ada huruf besar,
   huruf kecil, angka, dan karakter spesial). Jangan memakai password yang
   sama dengan akun lain. Bila variabel ini tidak diisi, password awal acak
   hanya tampil sekali di log fungsi Vercel.
5. Klik **Deploy**, tunggu sampai selesai, lalu buka alamat
   `https://meri-marketplace.vercel.app` (atau nama yang diberikan Vercel).
6. Masuk sebagai admin `admin@merisongket.local`, lalu segera ganti password.

Setiap push baru ke branch `main` akan men-deploy ulang demo secara otomatis.

## Batasan demo Vercel (penting)

- Di Vercel, database SQLite dan file unggahan memakai direktori sementara
  `/tmp`. Data demo **tidak permanen**: akun, pesanan, bukti transfer, QRIS,
  dan foto unggahan bisa hilang atau kembali ke seed awal saat instance
  berganti, fungsi dingin (cold start) di instance baru, atau deploy ulang.
- Karena itu Vercel Hobby ini hanya untuk **lihat-lihat/demo**, bukan untuk
  jualan asli dan bukan tempat menyimpan data customer.
- Untuk jualan asli gunakan VPS/domain sendiri: aplikasi yang sama tetap
  berjalan dengan `npm start` (Node 24), database dan uploads tersimpan
  permanen di folder `data/` dan `uploads/`, dilengkapi HTTPS dan backup.
