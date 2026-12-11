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
4. Di **Environment Variables**, tambahkan `DATABASE_URL` berisi connection
   string Postgres Neon (paket gratis), misalnya dari integrasi
   **Storage → Neon** di Vercel atau dashboard neon.tech. Gunakan connection
   string *pooled* (host mengandung `-pooler`) bila tersedia, lengkap dengan
   `?sslmode=require`. Bila `DATABASE_URL` terisi, aplikasi memakai Postgres
   permanen (skema dan seed dibuat otomatis saat pertama jalan); bila kosong,
   aplikasi memakai SQLite lokal seperti di laptop/VPS.
5. Di **Environment Variables**, tambahkan `ADMIN_INITIAL_PASSWORD` dengan
   password awal admin pilihan Anda (minimal 8 karakter, ada huruf besar,
   huruf kecil, angka, dan karakter spesial). Jangan memakai password yang
   sama dengan akun lain. Bila variabel ini tidak diisi, password awal acak
   hanya tampil sekali di log fungsi Vercel.
6. Klik **Deploy**, tunggu sampai selesai, lalu buka alamat
   `https://meri-marketplace.vercel.app` (atau nama yang diberikan Vercel).
7. Masuk sebagai admin `admin@merisongket.local`, lalu segera ganti password.

Setiap push baru ke branch `main` akan men-deploy ulang demo secara otomatis.

## Environment variable tambahan (opsional)

- **Lupa password via email:** `SMTP_HOST`, `SMTP_PORT` (465 implicit TLS
  atau 587 STARTTLS), `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Tanpa ini,
  fitur lupa password menampilkan fallback hubungi Concierge WhatsApp. Dengan SMTP, customer menerima kode verifikasi 6 digit (berlaku 10 menit, maks 5 percobaan salah).
- **Login Google:** `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` dari
  Google Cloud Console, dengan redirect URI terdaftar
  `https://meri-marketplace.vercel.app/api/auth/google/callback`
  (sesuaikan domain). Tanpa ini, tombol Google menampilkan pesan belum aktif.
- `APP_BASE_URL` (opsional): alamat publik aplikasi, misalnya
  `https://meri-marketplace.vercel.app`, dipakai untuk redirect URI Google
  serta URL absolut SEO (canonical, Open Graph, `sitemap.xml`, `robots.txt`,
  JSON-LD). Saat domain resmi aktif, isi dengan domain resmi
  (mis. `https://merisongket.id`) lalu daftarkan
  `https://merisongket.id/sitemap.xml` di Google Search Console.
  Bila kosong, alamat diambil dari request.
- **Payment gateway Midtrans (Virtual Account + QRIS dinamis):**
  `MIDTRANS_SERVER_KEY` (Server Key dari dashboard Midtrans — sandbox dulu
  untuk uji coba, produksi setelah verifikasi selesai),
  `MIDTRANS_SIGNATURE_SECRET_KEY` (Signature Secret Key terpisah untuk
  memverifikasi `signature_key` notifikasi dan respons API Midtrans), dan
  `MIDTRANS_IS_PRODUCTION` (`false` untuk sandbox, `true` untuk produksi).
  Pak perlu menyalin Signature Secret Key dari dashboard Midtrans sandbox
  **Settings → Access Keys** (klik ikon mata untuk menampilkannya) ke
  Environment Variable Vercel `MIDTRANS_SIGNATURE_SECRET_KEY` untuk
  **Production**, lalu redeploy. Bila env itu kosong, verifikasi signature
  fallback memakai Server Key (kompatibilitas lama).
  Pasang semuanya di **Environment Variables** Vercel (Production dan Preview),
  lalu redeploy. Server Key dan Signature Secret Key adalah rahasia: jangan
  ditulis di kode, GitHub, atau dikirim lewat chat. Pembayaran customer hanya melalui payment
  gateway Midtrans (tidak ada QRIS terpusat manual / unggah bukti transfer).
  Tanpa `MIDTRANS_SERVER_KEY`, customer melihat pesan pembayaran sedang
  disiapkan; dengan key terpasang, customer dapat memilih Virtual Account
  (BCA/BNI/BRI/Permata/Mandiri) atau QRIS Midtrans pada detail pesanan.
  Di dashboard Midtrans (**Settings → Configuration**), isi **Payment
  Notification URL** dengan
  `https://meri-marketplace.vercel.app/api/payments/midtrans/notification`
  (sesuaikan domain bila sudah memakai domain resmi). Status pesanan hanya
  berubah setelah notifikasi Midtrans diterima dan tanda tangannya cocok,
  bukan dari halaman kembali customer.

## Batasan demo Vercel (penting)

- Bila `DATABASE_URL` (Postgres Neon) terisi, akun, pesanan, dan data
  database lain **permanen** dan tidak hilang saat redeploy. File unggahan
  (bukti transfer, QRIS, foto) di Vercel tetap memakai direktori sementara
  `/tmp` sehingga masih bisa hilang saat instance berganti.
- Tanpa `DATABASE_URL`, database SQLite di Vercel juga memakai `/tmp` dan
  data demo tidak permanen seperti sebelumnya.
- Karena itu Vercel Hobby ini hanya untuk **lihat-lihat/demo**, bukan untuk
  jualan asli dan bukan tempat menyimpan data customer.
- Untuk jualan asli gunakan VPS/domain sendiri: aplikasi yang sama tetap
  berjalan dengan `npm start` (Node 24), database dan uploads tersimpan
  permanen di folder `data/` dan `uploads/`, dilengkapi HTTPS dan backup.

## Studio Motif Meri

- Halaman `#studio` (URL bersih `/studio`): customer menentukan jenis kain
  dulu — Songket Balapak Penuh atau Songket Motif Tabur (tidak bisa
  digabungkan) — lalu mengisi tumpal/pucuk atas, tumpal/pucuk bawah, tepi
  kiri, dan tepi kanan. Kain panjang **180 cm**: badan Balapak Penuh
  terbagi **11 deret motif** (`body_rows`) yang dipilih satu-satu (boleh
  berulang berbeda, boleh 1 motif untuk semua deret, ada tombol ulangi
  pola); badan Motif Tabur tetap satu motif tabur. Customer memilih
  warna dasar, warna motif, dan
  benang makau silver/gold/tembaga, lalu PO dengan DP bebas lewat checkout
  yang sama. Desain lama 7 zona tetap bisa dibuka/dirender dan dikonversi
  ke struktur baru saat diedit; migrasi motif/templat contoh berjalan
  otomatis sekali jalan (SQLite + Postgres).
- Motif, templat, dan harga awal yang ter-seed bertanda **contoh**. Ganti
  lewat Dashboard Admin → **Studio Motif**: nama motif, pola prosedural,
  kerumitan, tambahan harga/hari, peruntukan motif (tumpal/tepi/badan
  balapak/badan tabur), harga dasar kain, harga
  makau, dan templat. Hilangkan tanda contoh setelah data asli terisi.
- Harga dan estimasi desain selalu dihitung ulang server saat checkout;
  snapshot desain terkunci tersimpan bersama pesanan dan tampil sebagai
  lembar produksi di detail pesanan admin. Aturan harga deret badan
  balapak: `price_add` motif adalah harga badan penuh, tiap deret
  dikenai `round(price_add/11)` dan `days_add/11` hari (total hari
  dibulatkan), jadi 1 motif di semua 11 deret = tambahan penuh motif itu.
  PO balapak wajib 11 deret terisi. Migrasi `studio_v6_seeded`
  memperbarui templat contoh balapak ke `body_rows`; motif gabungan
  Balapak Pandai Sikek disembunyikan dari picker customer tetapi tetap
  aktif agar desain/snapshot lama tetap dirender, dan desain lama
  berbadan tunggal dikonversi menjadi 11 deret bermotif sama saat dibuka.
- Pola prosedural `balapak-pandai-sikek` (badan pita motif berulang),
  `tumpal-pucuk-bunga` (tumpal segitiga berisi bunga), dan `tepi-balapak`
  (lajur tepi bergaris) meniru komposisi balapak penuh pada foto songket
  asli Pak; templat contoh Balapak Marun Gold memakai ketiganya dengan
  dasar marun + makau gold. Warna motif/dasar dan makau tetap mengikuti
  pilihan customer. Migrasi `studio_v3_seeded` menambah motif contoh itu
  ke database lama tanpa menimpa motif/templat buatan admin.
- Tiga motif peniru foto kini memakai **tekstur foto motif asli Pak**:
  tile mirror-seamless (dari foto dekat tumpal dan tepi; tile badan disusun
  dari foto dekat motif badan Pak — pita kisi belah ketupat makau, pita
  bunga di dasar marun, dan pita motif geometris berulang seperti susunan
  kain penuh, seamless 620×714) disematkan sebagai data URI base64 dalam
  file teks `public/studio-textures.js` (dimuat `index.html` sebelum
  `studio.js`), karena jalur push yang tersedia hanya menerima file teks
  UTF-8 dan tile JPG biner terpisah ditolak. Tile tumpal/tepi
  dioptimalkan ke 70% ukuran asal, semua JPEG kualitas 76 (total file
  ±819 KB). `image_url` bawaan
  `/img/studio/badan-balapak-foto.jpg`, `/img/studio/badan-kisi-foto.jpg`,
  `/img/studio/badan-bunga-foto.jpg`, `/img/studio/badan-geometris-foto.jpg`,
  `/img/studio/tumpal-foto.jpg`, dan
  `/img/studio/tepi-foto.jpg` yang ter-seed di database dipetakan frontend
  ke data URI itu; tidak ada file biner tile terpisah di paket deploy.
  Tekstur mengisi zona tumpal dua ujung (bercermin), tepi kiri-kanan
  (bercermin), dan badan balapak. Pilihan makau silver/tembaga mengubah
  rona metalik tekstur lewat filter, warna motif/dasar memberi rona blend
  halus; tekstur benang asli tetap terlihat. Migrasi `studio_v4_seeded`
  memasang `image_url` tile foto ke tiga motif contoh itu di database lama
  tanpa menimpa motif buatan admin. Migrasi `studio_v5_seeded` menambah
  tiga foto motif badan Pak sebagai pilihan motif Badan Balapak tersendiri
  bertekstur foto asli — **Badan Kisi Belah Ketupat**, **Badan Bunga
  Marun**, dan **Badan Geometris Makau** (tile mirror-seamless dari tiap
  foto, disematkan data URI di `public/studio-textures.js`) — di samping
  motif gabungan Balapak Pandai Sikek yang tetap ada; motif buatan admin
  tidak ditimpa. Admin juga bisa mengunggah foto motif
  sendiri di CRUD motif Studio (atau mengisi URL foto); foto itu dipakai
  sebagai tekstur berulang zona sesuai peruntukan motif dan ikut terkunci
  di snapshot pesanan/lembar produksi. Catatan: unggahan admin di Vercel
  demo masih ephemeral seperti unggahan lain; tekstur foto bawaan permanen
  karena ikut paket deploy sebagai data URI di `public/studio-textures.js`.
