# Meri Songket Marketplace

Marketplace songket mewah dengan produk **Ready** dan **Pre-Order (PO)**, DP PO bebas, satu QRIS terpusat, unggah bukti transfer, dashboard customer, dan dashboard admin.

## Menjalankan

Butuh Node.js 22+ (teruji Node 24). Tidak ada dependensi eksternal dan tidak perlu `npm install`.

```bash
npm start
# atau
node server.js
```

Buka http://127.0.0.1:3000

Database SQLite dibuat otomatis di `data/meri-marketplace.db`. Bukti pembayaran, QRIS, dan foto produk unggahan disimpan di `uploads/`.

## Akun admin awal — WAJIB diganti

- Email: `admin@merisongket.local`
- Password awal: tidak lagi ditulis di README. Admin yang masih memakai password awal wajib menggantinya saat login (sistem mengarahkan ke menu Akun & Password dan menahan aksi admin sampai password diganti). Instalasi baru: atur variabel lingkungan `ADMIN_INITIAL_PASSWORD`, atau password acak ditampilkan sekali di konsol server.

Segera masuk sebagai admin, buka menu **Akun**, lalu ganti password. Jangan memakai password awal ini untuk penggunaan publik.

## Mengunggah QRIS asli

1. Masuk sebagai admin.
2. Buka **Dashboard Admin → Pengaturan & QRIS**.
3. Unggah gambar QRIS resmi toko (PNG/JPG/WEBP, maks. 5 MB).
4. Atur batas pembayaran awal (default 24 jam) dan masa tenggang pelunasan (default 7 hari setelah estimasi PO selesai).

Sebelum QRIS diunggah, halaman pembayaran menampilkan peringatan jujur bahwa QRIS belum tersedia. Sistem tidak membuat QRIS palsu.

## Aturan Ready, PO, DP, dan pelunasan

- Produk Ready dibayar penuh pada pembayaran awal.
- Produk PO boleh DP bebas: customer menentukan nominal sendiri, harus lebih dari 0 dan tidak melebihi total PO. Tombol saran 30%/50%/penuh hanya bantuan.
- Keranjang boleh mencampur Ready dan PO. Bayar sekarang = total Ready + DP PO. Sisa = total PO − DP.
- Estimasi selesai PO = tanggal checkout + estimasi hari terlama dari item PO.
- Batas pelunasan = estimasi selesai PO + masa tenggang pengaturan admin (default 7 hari).
- Batas pembayaran awal default 24 jam. Pesanan yang melewati batas ini dibatalkan otomatis dan stok/kuota dikembalikan.
- Stok Ready dan kuota PO direservasi (berkurang) saat checkout, dan dikembalikan bila pesanan dibatalkan/kedaluwarsa.
- Customer mengunggah bukti pembayaran awal dan bukti pelunasan. Admin memverifikasi atau menolak dengan catatan; penolakan memungkinkan customer mengunggah ulang.
- Alur status: menunggu pembayaran → bukti diunggah → pembayaran terverifikasi → diproses/ditenun → menunggu pelunasan → lunas → dikirim → selesai, plus batal.

## Fitur

- Storefront model rumah mode mewah: logo di tengah dengan menu kategori kapital dan mega-menu selebar layar (drawer dua kolom di mobile), hero dan panel editorial full-bleed, katalog galeri dengan tab Ready/PO dan drawer filter, halaman detail produk dengan galeri, akordeon, sticky mini-bar, dan produk terkait, pencarian overlay layar penuh, halaman Cerita, Para Penenun, dan Layanan (perawatan/pengiriman/retur/FAQ), footer hitam berlogo besar.
- Tamu bebas menjelajah dan mengisi keranjang tanpa login; login/daftar baru diminta saat checkout, wishlist, atau pesanan saya, dengan keranjang tetap utuh.
- Baru dilihat (recently viewed), catatan hadiah/personalisasi pada pesanan, dan concierge WhatsApp.
- Registrasi/login customer, profil dan alamat, ganti password.
- Keranjang campuran Ready+PO, checkout DP bebas, invoice cetak, timeline pesanan, notifikasi dalam aplikasi.
- Dashboard admin: statistik omzet terverifikasi dan status pesanan, PO mendekati/lewat batas pelunasan, CRUD produk, verifikasi bukti, kelola status pesanan, daftar user, pengaturan QRIS dan batas waktu.
- Keamanan: password scrypt + salt, cookie sesi httpOnly, guard role di server, validasi unggahan gambar berdasarkan isi file, batas ukuran, perlindungan path traversal, dan escaping output.

## DATA CONTOH — wajib diganti Pak

Produk, harga, stok/kuota, estimasi, dan foto yang ter-seed adalah **DATA CONTOH** (ditandai CONTOH di katalog), memakai foto dari website Meri Songket lama dan beberapa foto produk buatan AI (file generated-*.png) sebagai foto sementara. Ganti dengan harga, stok, dan foto produk asli melalui Dashboard Admin → Produk sebelum dipakai berjualan sungguhan. Data contoh juga masih menyebutkannya di deskripsi produk.

## Struktur project

```text
server.js          Server Node.js + API + SQLite (node:sqlite)
public/index.html  Kerangka SPA
public/styles.css  Desain storefront & dashboard
public/app.js      Logika frontend
public/img/        Foto contoh lokal
data/              Database SQLite (dibuat otomatis)
uploads/           QRIS, bukti transfer, foto unggahan
```

## Pembaruan tampilan & peran

- Tipografi dan animasi mengikuti pola rumah mode mewah (sans elegan ringan, label kapital berjarak, hero zoom perlahan, seksi muncul lembut saat scroll, hover garis halus; menghormati `prefers-reduced-motion`). Tulisan logo **MERI / SONGKET · PANDAI SIKEK** tidak diubah.
- Login berupa panel dari sisi kanan (Akun Saya) tanpa tombol Google/Apple; daftar berupa halaman dua kolom (email, konfirmasi email, password, sapaan, nama depan/belakang, telepon +62, tanggal lahir opsional). Syarat password tampil sebagai daftar centang langsung: minimal 8 karakter, 1 angka, 1 huruf kapital, 1 huruf kecil, 1 karakter spesial, dan tidak sama dengan email — divalidasi juga di server saat daftar dan ganti password.
- Panel admin bersidebar: Ringkasan, Pesanan, Verifikasi Pembayaran, Produk, Pengguna, Pengaturan QRIS & Batas Waktu, Notifikasi, plus tombol Keluar yang jelas. Saat login sebagai admin, keranjang/wishlist/menu belanja customer tidak ditampilkan; customer tidak melihat menu admin. Tombol Keluar tersedia di menu akun (header), drawer mobile, halaman akun, dan sidebar admin.

## Alamat lengkap, ekspedisi & ongkir, voucher, dan status pesanan

- **Alamat lengkap:** customer menyimpan beberapa alamat di **Akun Saya → Alamat Saya** atau saat checkout: label (Rumah/Kantor), nama penerima, nomor HP, provinsi, kabupaten/kota, kecamatan, kelurahan/desa, kode pos, alamat lengkap/jalan, dan patokan. Satu alamat dapat dijadikan alamat utama. Alamat terpilih tersimpan sebagai snapshot di pesanan.
- **Ekspedisi & ongkir:** tiap produk punya berat (gram) yang diedit di **Dashboard Admin → Produk**. Layanan ekspedisi dan tarifnya diatur di **Dashboard Admin → Ekspedisi & Ongkir**: nama ekspedisi, layanan (Hemat/Reguler/Next Day/Instant/Ambil di Atelier), tarif per kg per zona (Sumatera Barat, Sumatera, Jawa, Kalimantan & Sulawesi, Indonesia Timur), dan estimasi tiba. Ongkir = total berat dibulatkan ke kg × tarif zona provinsi tujuan. **Tarif bawaan adalah ESTIMASI AWAL, bukan tarif resmi ekspedisi — wajib disesuaikan admin dengan tarif sebenarnya.** Ambil di Atelier gratis. Ongkir dibayar di awal bersama pembayaran pertama; produk PO dikirim setelah selesai ditenun dan lunas, estimasi tiba menggabungkan estimasi penenunan + pengiriman.
- **Checkout familiar:** keranjang dengan checkbox pilih produk, lalu checkout berblok Alamat Pengiriman → Produk Pesanan → Opsi Pengiriman → Pesan untuk Penjual → Voucher → Metode Pembayaran (QRIS terpusat) → Rincian Pembayaran, dengan bar total menempel di bawah. Rincian memisahkan Subtotal Produk, Ongkos Kirim, Diskon Voucher, Total Keseluruhan, Dibayar Sekarang, dan Sisa Pelunasan PO.
- **Voucher:** dibuat admin di **Dashboard Admin → Voucher** (diskon persen, diskon nominal, atau gratis ongkir; minimum belanja, maksimum diskon, kuota, masa berlaku, aktif/nonaktif). Diskon mengurangi pembayaran sekarang. Voucher CONTOH10 ter-seed dalam keadaan nonaktif.
- **Status & lacak:** Pesanan Saya berkelompok tab Belum Bayar, Menunggu Pelunasan, Dikemas, Dikirim, Selesai, Dibatalkan. Detail pesanan menampilkan timeline, alamat lengkap, ekspedisi, nomor resi, estimasi tiba, dan rincian biaya.
- **Resi manual oleh admin:** tidak ada integrasi otomatis ekspedisi. Saat pesanan siap dikirim, admin menekan **Kirim Pesanan**, memilih ekspedisi, dan mengisi nomor resi secara manual; customer melihat resi itu di halaman lacak.
- **Screenshot bukti ekspedisi:** di detail pesanan admin, admin dapat mengunggah screenshot dari aplikasi ekspedisi sebagai bukti paket diterima ekspedisi, dan screenshot bukti paket sudah diterima customer (mengunggah yang terakhir menandai pesanan selesai). Kedua gambar tampil di lacak pesanan customer dan customer menerima notifikasi.
- **Selesai & penilaian:** customer menekan **Pesanan Selesai** setelah paket diterima, lalu dapat memberi bintang dan ulasan yang tampil di halaman produk.


## Promo: kupon, flash sale, banner (2026-12-09)

- **Kupon & Voucher** (Dashboard Admin): buat kupon persen/nominal/gratis ongkir dengan minimum belanja, maksimum diskon, kuota total, batas per customer, masa berlaku, dan cakupan semua/Ready/PO saja. Kupon contoh siap pakai tetapi **nonaktif** sampai admin mengaktifkannya: `CONTOH10`, `SELAMATDATANG10`, `GRATISONGKIR`, `PODPBEBAS`. Periksa nilai dan ketentuannya sebelum mengaktifkan.
- **Promo & Flash Sale** (Dashboard Admin): atur banner pengumuman di atas header (teks, tautan, aktif/nonaktif) dan sesi flash sale (produk, harga flash, kuota, waktu mulai/selesai). Satu sesi contoh terjadwal nonaktif sudah disiapkan. Harga flash dihitung ulang di server saat checkout; setelah sesi berakhir/kuota habis harga kembali normal.
- Pemakaian kupon dan kuota flash tercatat di server dan dikembalikan bila pesanan batal/kedaluwarsa.

## Keamanan (2026-12-09)

- Rate limiting login/register/checkout/kupon; password maksimal 128 karakter.
- Bukti transfer dan screenshot ekspedisi adalah file privat (`/api/private-files/...`): hanya pemilik pesanan dan admin yang bisa membuka. QRIS dan foto produk tetap publik.
- Header keamanan CSP, nosniff, anti-clickjacking, Referrer-Policy; cookie `Secure` otomatis saat HTTPS/di belakang proxy HTTPS; sesi lain dicabut saat password diganti; token sesi disimpan sebagai hash.
- Verifikasi pembayaran tidak menghidupkan pesanan batal; pesanan terkirim/selesai tidak bisa dibatalkan; deadline pembayaran/pelunasan ditegakkan; pesanan belum bayar/bukti kedaluwarsa melepaskan stok, kuota kupon, dan kuota flash.
- Tetap wajib sebelum online: HTTPS di VPS, ganti password admin oleh pemilik, QRIS asli, dan data produk asli.

## Tampilan mobile (2026-12-09)

- Responsive diuji pada lebar 360/390/430px: beranda, katalog, detail produk, keranjang/checkout, login/register, pesanan, dan dashboard admin tanpa scroll horizontal; tabel admin dapat digeser di dalam kartunya.
