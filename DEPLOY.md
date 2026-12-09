# Deploy Gratis Meri Songket Marketplace (Render)

Paket ini bersih: tanpa database, tanpa pesanan/customer, tanpa bukti transfer.
Saat pertama jalan, aplikasi membuat database baru, 8 produk contoh, dan akun
admin `admin@merisongket.local`.

## Cara tercepat

1. Buat akun di https://render.com (bisa masuk dengan GitHub).
2. Unggah isi folder ini ke repository GitHub baru (private boleh), atau
   gunakan menu **New + → Blueprint** di Render lalu hubungkan repository itu.
   Berkas `render.yaml` sudah menyiapkan layanan web gratisnya.
3. Saat diminta variabel lingkungan, isi `ADMIN_INITIAL_PASSWORD` dengan
   password awal admin pilihan Anda (minimal 8 karakter, ada huruf besar,
   huruf kecil, angka, dan karakter spesial). Jangan memakai password yang
   sama dengan akun lain.
4. Klik **Apply / Create Web Service**, tunggu sampai statusnya **Live**.
5. Buka alamat `https://meri-marketplace.onrender.com` (atau nama yang
   diberikan Render), masuk sebagai admin, lalu segera ganti password.
6. Di dashboard admin: unggah QRIS asli, ganti produk contoh dengan produk
   asli, sesuaikan tarif ongkir, dan aktifkan kupon/flash sale bila perlu.

Tanpa Blueprint pun bisa: **New + → Web Service**, hubungkan repository,
Build Command `npm install`, Start Command `npm start`, Instance Type
**Free**, lalu tambahkan variabel `ADMIN_INITIAL_PASSWORD`.

## Batasan versi gratis (penting)

- Layanan gratis Render **tidur** setelah tidak dipakai; kunjungan pertama
  berikutnya bisa menunggu sekitar semenit sampai bangun.
- Penyimpanan gratis Render **tidak permanen**: database dan file unggahan
  (bukti transfer, QRIS, foto produk unggahan) bisa hilang saat layanan
  restart atau deploy ulang. Karena itu versi gratis ini hanya untuk demo
  dan uji coba, **bukan untuk jualan asli**.
- Untuk jualan asli gunakan VPS/domain sendiri dengan HTTPS dan backup.
