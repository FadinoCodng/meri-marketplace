'use strict';
const $=s=>document.querySelector(s),app=$('#app');
let user=null,products=[],categories=[],settings={initial_payment_hours:24,settlement_grace_days:7,google_enabled:false,email_reset_enabled:false,midtrans_enabled:false,welcome_voucher:null},settingsLoaded=false,wishlistIds=new Set();
let promo={banner:null,flash_sales:[],has_free_shipping_coupon:false,has_active_coupon:false};
let cart=[];try{cart=JSON.parse(localStorage.getItem('meri_cart')||'[]').map(i=>({selected:true,...i}))}catch{cart=[]}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>'Rp'+Number(n||0).toLocaleString('id-ID');

/* ---------- bahasa: deteksi navigator.language, pilihan manual di localStorage meri_lang ---------- */
const LANG=(()=>{try{const s=localStorage.getItem('meri_lang');if(s==='id'||s==='en')return s}catch(e){}
 return /^id([_-]|$)/i.test(navigator.language||'')?'id':'en'})();
document.documentElement.lang=LANG;
const I18N_DICT={"Songket asli Nagari Pandai Sikek": "Authentic songket from Nagari Pandai Sikek", "Songket asli Nagari Pandai Sikek · Ready & Pre-Order · DP PO bebas": "Authentic songket from Nagari Pandai Sikek · Ready & Pre-Order · Free-choice PO deposit", "DP PO bebas": "Free-choice PO deposit", "Koleksi": "Collection", "Motif": "Motifs", "Penenun": "Weavers", "Cerita": "Story", "Layanan": "Services", "Beranda": "Home", "Pesanan Saya": "My Orders", "Akun": "Account", "Akun Saya": "My Account", "Masuk": "Sign In", "Keluar": "Sign Out", "Ringkasan": "Overview", "Pesanan": "Order", "Verifikasi Pembayaran": "Payment Verification", "Produk": "Products", "Pengguna": "Users", "Pengaturan": "Settings",  "Notifikasi": "Notifications", "Akun & Password": "Account & Password", "Dashboard Admin": "Admin Dashboard", "Masuk / Daftar": "Sign In / Register", "Concierge WhatsApp": "WhatsApp Concierge", "Buka menu": "Open menu", "Cari produk": "Search products", "Meri Songket — Beranda": "Meri Songket — Home", "Kategori utama": "Main categories", "Menu admin": "Admin menu", "Menu": "Menu", "Tutup menu": "Close menu", "Koleksi Ready": "Ready Collection", "Para Penenun": "Our Weavers", "Pencarian": "Search", "Tutup pencarian": "Close search", "Cari motif, koleksi, ready, pre-order…": "Search motifs, collections, ready, pre-order…", "Saran:": "Suggestions:", "Selendang": "Shawls", "Edisi Terbatas": "Limited Edition", "Masuk ke akun Meri": "Sign in to your Meri account", "Tutup": "Close", "Saya sudah punya akun": "I already have an account", "Kolom wajib*": "Required fields*", "Lihat password": "Show password", "Lupa password?": "Forgot password?", "Saya belum punya akun": "I don't have an account yet", "Nikmati pengalaman yang lebih personal dengan membuat akun Meri Songket: pesanan, wishlist, dan pelacakan PO dalam satu tempat.": "Enjoy a more personal experience with a Meri Songket account: orders, wishlist, and pre-order tracking in one place.", "Buat Akun Meri": "Create a Meri Account", "Jelajahi": "Explore", "Semua Koleksi": "All Collections", "Pre-Order & DP Bebas": "Pre-Order & Free-Choice Deposit", "Cerita Meri": "The Meri Story", "Perawatan Songket": "Songket Care", "Pengiriman": "Shipping", "Pengembalian": "Returns", "Bantuan": "Help", "Pertanyaan Umum": "Frequently Asked Questions",  "Meri Songket. Warisan tenun Minangkabau, ditenun dengan tradisi.": "Meri Songket. Minangkabau weaving heritage, woven with tradition.", "Meri Songket — Marketplace Songket Pandai Sikek": "Meri Songket — Pandai Sikek Songket Marketplace", "Bahasa": "Language", "atau": "or", "Lanjutkan dengan Google": "Continue with Google", "Login Google belum diaktifkan": "Google sign-in is not enabled yet", "Login Google belum diaktifkan. Silakan masuk dengan email dan password.": "Google sign-in is not enabled yet. Please sign in with your email and password.", "Login Google gagal. Silakan coba lagi atau masuk dengan email.": "Google sign-in failed. Please try again or sign in with your email.", "Lupa Password": "Forgot Password", "Atur Ulang Password": "Reset Password", "Password Baru": "New Password", "Konfirmasi Password Baru": "Confirm New Password", "Kirim Kode Verifikasi": "Send Verification Code", "Verifikasi Kode": "Verify Code", "Kode Verifikasi": "Verification Code", "Masukkan kode 6 digit dari email Anda (berlaku 10 menit) dan password baru.": "Enter the 6-digit code from your email (valid for 10 minutes) and a new password.", "Minta Kode Baru": "Request a New Code", "Kode verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.": "The verification code is invalid or has expired. Please request a new code.", "Kembali Masuk": "Back to Sign In", "Simpan Password Baru": "Save New Password", "Masukkan email akun Anda. Jika email terdaftar, kami akan mengirim kode verifikasi 6 digit ke email tersebut.": "Enter your account email. If the email is registered, we will send a 6-digit verification code to that email.", "Jika email terdaftar, kode verifikasi 6 digit akan dikirim ke email tersebut. Periksa kotak masuk (dan folder spam) Anda.": "If the email is registered, a 6-digit verification code will be sent to that email. Please check your inbox (and spam folder).", "Pengiriman email reset saat ini belum aktif, jadi kode verifikasi tidak dapat dikirim lewat email.": "Password reset emails are not active yet, so the verification code cannot be sent by email.", "Hubungi Concierge WhatsApp": "Contact the WhatsApp Concierge", "untuk dibantu mengatur ulang password akun Anda.": "for help resetting your account password.", "Buat password baru untuk akun Meri Songket Anda.": "Create a new password for your Meri Songket account.", "Tautan reset tidak valid atau sudah kedaluwarsa. Silakan minta tautan baru.": "This reset link is invalid or has expired. Please request a new link.", "Konfirmasi password tidak sama dengan password baru.": "The password confirmation does not match the new password.", "Password belum memenuhi semua aturan di bawah.": "Your password does not meet all the rules below yet.", "Password berhasil diubah. Silakan masuk dengan password baru Anda.": "Your password has been changed. Please sign in with your new password.", "Mengirim…": "Sending…", "Menyimpan…": "Saving…", "Voucher Selamat Datang": "Welcome Voucher", "Voucher Akun Baru": "New Account Voucher", "Klaim Voucher": "Claim Voucher", "Pakai di Checkout": "Use at Checkout", "Belum diklaim": "Not claimed yet", "Sudah diklaim — siap dipakai di checkout": "Claimed — ready to use at checkout", "Sudah dipakai": "Already used", "Voucher ini sudah dipakai. Terima kasih!": "This voucher has already been used. Thank you!", "Anda belum memenuhi syarat voucher ini.": "You are not eligible for this voucher yet.", "Voucher selamat datang untuk akun baru": "Welcome voucher for new accounts", "Lihat di Akun Saya": "View in My Account", "Voucher berhasil diklaim. Pakai kodenya saat checkout.": "Voucher claimed. Use the code at checkout.", "Kode voucher disalin": "Voucher code copied", "Salin Kode": "Copy Code", "Pakai voucher ini": "Use this voucher", "Anda punya voucher selamat datang yang belum dipakai:": "You have an unused welcome voucher:", "Program Voucher Akun Baru": "New Account Voucher Program", "Aktif / Nonaktif": "On / Off", "Kode Voucher": "Voucher Code", "Masa Akun Maksimum (hari)": "Maximum Account Age (days)", "Kupon Terkait Aktif": "Linked Coupon Active", "Customer baru yang akunnya berumur maksimal sejumlah hari ini dapat mengklaim voucher sekali, lalu memakainya saat checkout. Pastikan kupon dengan kode yang sama ada dan aktif di daftar voucher di bawah.": "New customers whose accounts are at most this many days old can claim the voucher once, then use it at checkout. Make sure a coupon with the same code exists and is active in the voucher list below.", "Simpan Voucher Akun Baru": "Save New Account Voucher", "Pengaturan voucher akun baru disimpan": "New account voucher settings saved", "Pengaturan voucher akun baru belum dapat dimuat dari server.": "New account voucher settings could not be loaded from the server yet.", "Songket Asli · Nagari Pandai Sikek": "Authentic Songket · Nagari Pandai Sikek", "Warisan tenun,": "Woven heritage,", "ditenun untuk Anda.": "woven for you.", "siap dikirim dan": "ready to ship and", "ditenun khusus dengan": "woven especially for you with a", "DP bebas": "free-choice deposit", "yang Anda tentukan sendiri. Estimasi penenunan dan batas pelunasan tertera jelas sejak awal.": "that you set yourself. The weaving estimate and settlement deadline are stated clearly from the start.", "Ready Siap Kirim": "Ready to Ship",  "Pengiriman Bisa Dilacak": "Trackable Shipping", "Lihat Koleksi Ready": "Shop Ready Collection", "Mulai Pre-Order": "Start a Pre-Order", "Ragu memilih motif?": "Not sure which motif to choose?", "Tanya Concierge via WhatsApp": "Ask the Concierge on WhatsApp", "Asli Pandai Sikek": "Authentic Pandai Sikek", "Ditenun tangan dengan alat tenun bukan mesin": "Handwoven on a non-machine loom", "Nominal DP Anda tentukan, jadwal pelunasan jelas": "You set the deposit amount, with a clear settlement schedule",   "Bisa Dilacak": "Trackable", "Nomor resi dan bukti ekspedisi tampil di pesanan Anda": "Tracking number and courier proof appear in your order", "Promo Meri": "Meri Promotions", "Penawaran Terbatas": "Limited Offers", "Punya kode kupon? Masukkan kode Anda saat checkout untuk potongan harga atau gratis ongkir.": "Have a coupon code? Enter it at checkout for a discount or free shipping.", "Berakhir dalam": "Ends in", "Mulai dalam": "Starts in", "Kurasi Terbaik": "Best Curation", "Karya Pilihan": "Featured Works", "Setiap helai ditenun perlahan dengan alat tenun bukan mesin. Koleksi ready siap dikirim setelah pembayaran terverifikasi; pre-order ditenun khusus untuk Anda.": "Every piece is woven slowly on a non-machine loom. Ready pieces ship after payment is verified; pre-orders are woven especially for you.", "Lihat Semua Koleksi": "View All Collections", "Jelajahi Kreasi Meri": "Explore Meri Creations", "Dunia Koleksi": "The Collection World", "Siap Menemani": "Ready for Your", "Hari Istimewa": "Special Day", "Karya yang telah selesai ditenun dan menunggu pemiliknya. Bayar melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis, dan pesanan diproses setelah pembayaran terkonfirmasi.": "Finished pieces waiting for their owner. Pay via one central QRIS, upload your transfer proof, and your order is processed once verified.", "Selengkapnya": "Learn More", "Ditenun Khusus": "Woven Especially", "Untuk Anda": "For You", "Pilih motif, tentukan sendiri nominal DP Anda, dan ikuti estimasi penenunan serta batas pelunasan yang tertera jelas sejak awal.": "Choose a motif, set your own deposit amount, and follow the weaving estimate and settlement deadline stated clearly from the start.", "Motif Pandai Sikek": "Pandai Sikek Motifs", "Makna di Setiap": "Meaning in Every", "Helai Benang": "Thread", "Pucuk rebung, kaluak limo, dan motif warisan lainnya membawa doa serta identitas budaya Ranah Minang bagi pemakainya.": "Pucuk rebung, kaluak limo, and other heritage motifs carry prayers and the cultural identity of Ranah Minang for the wearer.", "Asal-Usul": "Origins", "Seni menenun cahaya dari kaki Singgalang.": "The art of weaving light from the foot of Singgalang.", "Di Nagari Pandai Sikek, menenun adalah bahasa jiwa yang diwariskan antargenerasi. Setiap helai songket dibuat perlahan dengan alat tenun bukan mesin, motif yang bermakna, dan ketelitian tangan para pengrajin.": "In Nagari Pandai Sikek, weaving is a language of the soul passed down through generations. Every piece of songket is made slowly on a non-machine loom, with meaningful motifs and the precision of the artisans' hands.", "Marketplace ini menghubungkan koleksi ready, pesanan PO, pembayaran melalui payment gateway Midtrans, dan pelacakan pesanan dalam satu pengalaman yang rapi.": "This marketplace brings together the ready collection, pre-orders, QRIS payment, and order tracking in one seamless experience.", "Siap dikirim setelah pembayaran terverifikasi": "Ships after payment is verified", "DP bebas sesuai kemampuan Anda": "Free-choice deposit to suit your budget",  "Kenali Para Penenun": "Meet the Weavers", "Bagaimana PO Bekerja": "How Pre-Order Works", "Pilih Motif": "Choose a Motif", "Lihat kuota dan estimasi waktu penenunan pada setiap karya pre-order.": "See the quota and weaving time estimate on each pre-order piece.", "Tentukan DP": "Set Your Deposit", "Nominal DP bebas Anda tentukan, tidak melebihi total PO.": "Set any deposit amount, up to the pre-order total.",  "Pelunasan Terjadwal": "Scheduled Settlement", "Selesaikan sisa pembayaran sebelum batas pelunasan yang tertera.": "Complete the remaining payment before the stated settlement deadline.", "Baru Dilihat": "Recently Viewed", "Lanjutkan Melihat": "Continue Viewing", "Tim kami membantu memilih motif dan merencanakan pesanan khusus.": "Our team helps you choose motifs and plan custom orders.", "Hubungi Kami": "Contact Us", "Perawatan": "Care", "Panduan merawat songket agar kilau benangnya bertahan lama.": "Guidance on caring for songket so its threads keep their shine.", "Pesanan dikemas dengan hati-hati setelah pembayaran terverifikasi.": "Orders are packed with care after payment is verified.", "Ketentuan pengembalian untuk produk yang tidak sesuai pesanan.": "Return terms for products that do not match the order.", "Contoh": "Sample", "Data Contoh": "Sample Data", "Simpan ke wishlist": "Save to wishlist", "Gratis Ongkir dengan kupon": "Free shipping with a coupon", "Stok habis": "Out of stock", "Tambah ke Keranjang": "Add to Cart", "Tidak tersedia": "Unavailable", "Tidak Tersedia": "Unavailable", "Kelola di Admin": "Manage in Admin", "Koleksi Meri": "Meri Collection", "Meri Songket · Pandai Sikek": "Meri Songket · Pandai Sikek", "Karya tenun tangan dari Nagari Pandai Sikek. Koleksi ready siap dikirim; pre-order ditenun khusus dengan DP yang Anda tentukan sendiri.": "Handwoven works from Nagari Pandai Sikek. Ready pieces ship right away; pre-orders are woven especially for you with a deposit you set yourself.", "Semua": "All", "Filter": "Filter", "Urutkan": "Sort", "Urutan Pilihan": "Featured", "Harga Terendah": "Lowest Price", "Harga Tertinggi": "Highest Price", "Terbaru": "Newest", "Tidak ada karya yang cocok dengan filter Anda.": "No pieces match your filters.", "Saring Koleksi": "Filter the Collection", "Jenis Koleksi": "Collection Type", "Kategori": "Category", "Semua kategori": "All categories", "Rentang Harga": "Price Range", "Minimum": "Minimum", "Maksimum": "Maximum", "Nama motif atau koleksi": "Motif or collection name", "Terapkan Filter": "Apply Filters", "Atur Ulang": "Reset", "Berakhir": "Ended", "Sisa kuota": "Remaining quota", "Harga dapat lebih hemat dengan kupon saat checkout": "Save more with a coupon at checkout", "Terjual": "Sold", "terjual": "sold", "Belum ada penilaian": "No ratings yet", "Penilaian": "Ratings", "penilaian": "ratings", "Siap dikirim": "Ready to ship", "Ditenun khusus untuk Anda": "Woven especially for you", "Estimasi tiba dan ongkir dihitung saat checkout berdasarkan alamat dan ekspedisi pilihan Anda.": "Estimated arrival and shipping are calculated at checkout based on your address and chosen courier.", "Ditenun tangan · bayar melalui Midtrans (Virtual Account/QRIS) · pengiriman bisa dilacak dengan nomor resi.": "Handwoven · pay via one central QRIS · shipping trackable with a tracking number.", "Status": "Status", "Stok tersedia": "Stock available", "Kuota tersisa": "Quota remaining", "Saat ini tidak tersedia": "Currently unavailable", "Dapat langsung dipesan": "Available to order now", "Slot penenunan yang masih dibuka": "Weaving slots still open", "Estimasi penenunan": "Weaving estimate", "Sejak pembayaran awal terverifikasi": "From when the initial payment is verified", "Berat produk": "Product weight", "Ongkir dihitung saat checkout": "Shipping calculated at checkout", "Pembayaran": "Payment", "DP Pre-Order": "Pre-Order Deposit", "Dibayar penuh": "Paid in full", "Bebas Anda tentukan": "You set the amount",  "Batas pelunasan tertera jelas saat checkout": "Settlement deadline stated clearly at checkout", "Motif & Material": "Motif & Material", "Ukuran & Personalisasi": "Size & Personalisation", "Kelola Produk di Admin": "Manage Product in Admin", "Jumlah": "Quantity", "Kurangi": "Decrease", "Tambah": "Increase", "Catatan personalisasi / hadiah (opsional)": "Personalisation / gift note (optional)", "Mis. kartu ucapan, warna benang, ukuran": "E.g. gift card, thread colour, size", "Beli Sekarang": "Buy Now", "Pre-Order Sekarang": "Pre-Order Now", "Layanan Concierge": "Concierge Service", "Ingin bertanya tentang motif, warna, atau pesanan khusus? Tim Meri siap membantu.": "Questions about motifs, colours, or a custom order? The Meri team is ready to help.", "Chat WhatsApp": "Chat on WhatsApp", "Deskripsi": "Description", "Makna Motif": "Meaning of the Motif", "Motif songket Pandai Sikek diwariskan antargenerasi dan membawa makna doa, keteguhan, serta identitas budaya Minangkabau. Setiap helai ditenun dengan alat tenun bukan mesin sehingga tidak ada dua karya yang persis sama.": "Pandai Sikek songket motifs are passed down through generations and carry meanings of prayer, steadfastness, and Minangkabau cultural identity. Every piece is woven on a non-machine loom, so no two works are exactly alike.", "Simpan terlipat dengan kertas bebas asam di tempat kering, jauhkan dari sinar matahari langsung. Angin-anginkan secara berkala dan hindari mencuci dengan mesin; untuk noda, konsultasikan dengan penatu profesional yang berpengalaman menangani kain tenun.": "Store folded with acid-free paper in a dry place, away from direct sunlight. Air it regularly and avoid machine washing; for stains, consult a professional cleaner experienced with woven fabrics.", "Pengiriman & Pengembalian": "Shipping & Returns", "Pesanan diproses setelah pembayaran terverifikasi dan dikemas dengan hati-hati. Ketentuan pengiriman dan pengembalian selengkapnya ada di halaman Layanan; hubungi concierge bila ada kendala pada pesanan Anda.": "Orders are processed after payment is verified and packed with care. Full shipping and return terms are on the Services page; contact the concierge if there is any issue with your order.", "Penilaian Produk": "Product Ratings", "Belum Ada Penilaian": "No Ratings Yet", "Belum ada customer yang menilai produk ini. Penilaian hanya berasal dari pesanan yang sudah selesai diterima, jadi yang tampil di sini adalah pengalaman asli pembeli.": "No customer has rated this product yet. Ratings only come from completed, received orders, so what appears here is genuine buyer experience.", "Cari ulasan...": "Search reviews...", "Cari ulasan": "Search reviews", "Filter ulasan": "Filter reviews", "Semua bintang": "All stars", "Ada foto": "With photo", "Dibalas admin": "Replied by admin", "Pembelian terverifikasi ·": "Verified purchase ·", "Foto ulasan customer": "Customer review photo", "Balasan Meri Songket": "Reply from Meri Songket", "Tidak ada ulasan yang cocok dengan pencarian/filter.": "No reviews match your search/filter.", "Lengkapi Koleksi": "Complete the Collection", "Anda Mungkin Juga Suka": "You May Also Like", "Chat concierge WhatsApp": "Chat with the WhatsApp concierge", "Tambah ke keranjang": "Add to cart", "Keranjang": "Cart", "Stok/kuota tidak mencukupi": "Not enough stock/quota", "Rumah Tenun": "Weaving House", "Dari kaki Gunung Singgalang, tradisi menenun diwariskan dari ibu ke anak perempuan selama berabad-abad.": "From the foot of Mount Singgalang, the weaving tradition has been passed from mother to daughter for centuries.", "Lihat Koleksi": "View Collection", "Seni menenun cahaya.": "The art of weaving light.", "Di Nagari Pandai Sikek, menenun bukan sekadar pekerjaan — ia adalah bahasa jiwa. Setiap motif adalah narasi filosofis, dikerjakan dengan benang pilihan dan ketelitian tangan para pengrajin.": "In Nagari Pandai Sikek, weaving is not merely work — it is a language of the soul. Every motif is a philosophical narrative, crafted with selected threads and the precision of the artisans' hands.", "Meri Songket menghadirkan karya para penenun dalam dua cara: koleksi ready yang siap menemani hari istimewa, dan pre-order yang ditenun khusus mengikuti keinginan Anda.": "Meri Songket presents the weavers' works in two ways: a ready collection for your special day, and pre-orders woven especially to your wishes.", "Alat tenun bukan mesin": "Non-machine loom",  "Proses Pembuatan": "The Making Process", "Dari Benang Menjadi Warisan": "From Thread to Heritage", "Pemilihan Benang": "Thread Selection", "Perencanaan Motif": "Motif Planning", "Menghani": "Warping", "Penenunan": "Weaving", "Atelier Meri": "The Meri Atelier", "Tangan-tangan terampil di Nagari Pandai Sikek yang menjaga warisan motif tetap hidup, helai demi helai.": "Skilled hands in Nagari Pandai Sikek keeping the motif heritage alive, thread by thread.", "Penenun Pandai Sikek": "Pandai Sikek Weaver", "Pesan Karya Pre-Order": "Order a Pre-Order Piece", "Penyelesaian Akhir": "Final Finishing", "Ketelitian di": "Precision in", "Setiap Detail": "Every Detail", "Setiap karya diperiksa motif dan teksturnya sebelum dikemas dan dikirim kepada pemiliknya.": "Every piece is checked for motif and texture before it is packed and sent to its owner.", "Layanan Meri": "Meri Services", "Perawatan & Layanan": "Care & Services", "Kami mendampingi Anda sebelum, selama, dan setelah pesanan — dari memilih motif hingga merawat songket Anda.": "We accompany you before, during, and after your order — from choosing a motif to caring for your songket.", "Concierge & Pesanan Khusus": "Concierge & Custom Orders", "Tim kami membantu memilih motif, warna, dan merencanakan pesanan khusus atau hadiah. Hubungi kami melalui": "Our team helps you choose motifs and colours and plan custom orders or gifts. Contact us via", "Cara Pre-Order & DP Bebas": "How Pre-Order & Free-Choice Deposit Work", "Pilih karya pre-order, tentukan sendiri nominal DP saat checkout, lalu bayar DP melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis. Estimasi selesai dan batas pelunasan tertera jelas pada pesanan Anda; sisa pembayaran dilunasi sebelum batas tersebut.": "Choose a pre-order piece, set your own deposit amount at checkout, then pay via one central QRIS and upload your transfer proof. The completion estimate and settlement deadline are stated clearly on your order; settle the remainder before that deadline.",   "Simpan terlipat dengan kertas bebas asam di tempat kering dan jauh dari sinar matahari langsung. Angin-anginkan secara berkala, hindari mencuci dengan mesin, dan konsultasikan noda kepada penatu profesional yang berpengalaman menangani kain tenun.": "Store folded with acid-free paper in a dry place away from direct sunlight. Air it regularly, avoid machine washing, and consult a professional cleaner experienced with woven fabrics about stains.", "Pesanan ready diproses setelah pembayaran terverifikasi; pesanan pre-order dikirim setelah pelunasan terverifikasi dan karya selesai ditenun. Setiap karya dikemas dengan hati-hati. Rincian ongkos dan estimasi pengiriman dikonfirmasi admin melalui WhatsApp.": "Ready orders are processed after payment is verified; pre-orders ship after settlement is verified and the piece is finished. Every piece is packed with care. Shipping costs and estimates are confirmed by the admin via WhatsApp.", "Apabila karya yang diterima tidak sesuai dengan pesanan, hubungi concierge kami sesegera mungkin dengan foto dan nomor pesanan agar dapat kami tindak lanjuti. Karya pre-order yang ditenun khusus mengikuti ketentuan yang disepakati saat pemesanan.": "If the piece you receive does not match your order, contact our concierge as soon as possible with a photo and your order number so we can follow up. Custom pre-order pieces follow the terms agreed when ordering.", "Apakah harus login untuk melihat koleksi?": "Do I need to log in to view the collection?", "Tidak. Anda bebas menjelajah dan mengisi keranjang; login hanya diperlukan saat checkout.": "No. You are free to browse and fill your cart; login is only needed at checkout.", "Berapa DP untuk PO?": "How much is the pre-order deposit?", "Bebas Anda tentukan, tidak melebihi total PO.": "You set it freely, up to the pre-order total.", "Di mana melihat batas pelunasan?": "Where can I see the settlement deadline?", "Pada detail pesanan di menu Pesanan Saya, lengkap dengan hitung mundurnya.": "In the order details under My Orders, complete with a countdown.", "Hubungi Concierge": "Contact the Concierge", "Keranjang Belanja": "Shopping Cart", "Keranjang Saya": "My Cart", "Pilih semua produk": "Select all products", "Keranjang masih kosong.": "Your cart is empty.", "Total": "Total", "produk dipilih": "products selected", "Hapus": "Remove", "siap kirim": "ready to ship", "Masuk atau daftar untuk melanjutkan checkout — keranjang Anda tetap tersimpan": "Sign in or register to continue checkout — your cart is saved", "Khusus customer": "Customers only", "Akun admin digunakan untuk mengelola toko.": "The admin account is used to manage the store.", "Belum ada produk dipilih": "No products selected yet", "Pilih produk di keranjang untuk checkout.": "Select products in your cart to check out.", "Buka Keranjang": "Open Cart", "1 Keranjang": "1 Cart", "2 Alamat & Pengiriman": "2 Address & Shipping", "3 Pembayaran": "3 Payment", "4 Selesai": "4 Done", "Alamat Pengiriman": "Shipping Address", "+ Tambah Alamat Baru": "+ Add New Address", "Produk Pesanan": "Order Products", "Pesan untuk penjual": "Message for the seller", "Mis. warna benang, ukuran, permintaan khusus": "E.g. thread colour, size, special requests", "Catatan hadiah / personalisasi (opsional)": "Gift / personalisation note (optional)", "Kartu ucapan atau permintaan khusus": "Gift card or special requests", "Opsi Pengiriman": "Shipping Options", "Total berat": "Total weight", "Produk Pre-Order dikirim setelah selesai ditenun dan lunas. Estimasi tiba di bawah sudah menggabungkan estimasi penenunan + pengiriman. Ongkir dibayar di awal bersama pembayaran pertama.": "Pre-order products ship after weaving is complete and payment is settled. The arrival estimates below combine weaving + shipping time. Shipping is paid upfront with the first payment.", "Memuat pilihan ekspedisi…": "Loading courier options…", "Total Pre-Order": "Pre-Order Total", "DP bebas Anda tentukan, sisanya dilunasi paling lambat": "set your deposit freely; settle the rest by", "Estimasi selesai ditenun:": "Estimated weaving completion:", "Nominal DP (Rp) *": "Deposit Amount (Rp) *", "Bayar penuh": "Pay in full", "Voucher": "Voucher", "Masukkan kode voucher (bila ada)": "Enter voucher code (if any)", "Pakai": "Apply", "Metode Pembayaran": "Payment Method",    "Rincian Pembayaran": "Payment Details", "Total Pembayaran Sekarang": "Total Due Now", "Buat Pesanan": "Place Order", "Memproses…": "Processing…", "Subtotal Produk": "Product Subtotal", "produk": "products", "· Produk Ready (dibayar penuh)": "· Ready Products (paid in full)", "· Produk Pre-Order": "· Pre-Order Products", "· DP PO yang Anda bayar": "· Pre-Order Deposit You Pay", "Ongkos Kirim": "Shipping Cost", "GRATIS": "FREE", "Total Keseluruhan": "Grand Total", "Dibayar Sekarang": "Due Now", "Sisa Pelunasan PO (batas": "Remaining Pre-Order Settlement (by", "Lunas dalam sekali bayar": "Paid in full in one payment", "Pilih provinsi pada alamat untuk melihat pilihan ekspedisi dan ongkir.": "Select a province in your address to see courier options and shipping costs.", "Estimasi tiba": "Estimated arrival", "Tidak tersedia untuk alamat tujuan": "Not available for the destination address", "Ongkir dihitung dari total berat dibulatkan ke kg × tarif zona tujuan. Tarif adalah estimasi awal toko.": "Shipping is calculated from total weight rounded up to kg × destination zone rate. Rates are the store's initial estimates.", "Alamat utama Anda otomatis terpilih. Pilih alamat lain, ubah, atau tambah alamat baru bila perlu.": "Your main address is selected automatically. Choose another address, edit, or add a new one if needed.", "Isi alamat pengiriman. Alamat ini tersimpan untuk pembelian berikutnya.": "Enter your shipping address. It will be saved for future purchases.", "Utama": "Main", "Ubah": "Edit", "Jadikan Utama": "Make Main", "Hapus alamat ini?": "Delete this address?", "Alamat utama diperbarui": "Main address updated", "Alamat dihapus": "Address deleted", "Ubah Alamat": "Edit Address", "Alamat Baru": "New Address", "Jadikan alamat utama": "Make this my main address", "Simpan alamat ini untuk pembelian berikutnya": "Save this address for future purchases", "Simpan Perubahan": "Save Changes", "Simpan Alamat": "Save Address", "Batal": "Cancel", "Alamat tersimpan dan terpilih untuk pesanan ini": "Address saved and selected for this order", "Label Alamat": "Address Label", "Rumah": "Home", "Kantor": "Office", "Lainnya": "Other", "Nama Penerima *": "Recipient Name *", "Nomor HP / WhatsApp *": "Mobile / WhatsApp Number *", "Provinsi": "Province", "Kabupaten / Kota": "Regency / City", "Kecamatan": "District", "Kelurahan / Desa": "Village / Sub-district", "Kode Pos": "Postal Code", "5 angka": "5 digits", "Pilih provinsi, lalu kabupaten/kota, kecamatan, dan kelurahan/desa secara berurutan.": "Select province, then regency/city, district, and village in order.", "Alamat Lengkap (jalan, nomor rumah, RT/RW) *": "Full Address (street, house number, RT/RW) *", "Mis. Jl. Raya Pandai Sikek No. 12, RT 02/RW 03": "E.g. Jl. Raya Pandai Sikek No. 12, RT 02/RW 03", "Patokan (opsional)": "Landmark (optional)", "Mis. dekat masjid / rumah pagar hitam": "E.g. near the mosque / house with black fence", "Memuat provinsi…": "Loading provinces…", "Pilih provinsi dulu": "Select a province first", "Pilih kabupaten/kota dulu": "Select a regency/city first", "Pilih kecamatan dulu": "Select a district first", "Pilih provinsi": "Select province", "Pilih kabupaten/kota": "Select regency/city", "Pilih kecamatan": "Select district", "Pilih kelurahan/desa": "Select village", "Memuat…": "Loading…", "Data wilayah sedang tidak terjangkau. Silakan isi provinsi, kabupaten/kota, kecamatan, dan kelurahan/desa secara manual — pastikan kombinasinya benar.": "Region data is currently unreachable. Please enter province, regency/city, district, and village manually — make sure the combination is correct.", "Isi provinsi manual": "Enter province manually", "Isi kabupaten / kota manual": "Enter regency / city manually", "Isi kecamatan manual": "Enter district manually", "Isi kelurahan / desa manual": "Enter village manually", "Pembuatan Akun": "Account Creation", "Buat Akun Anda | Meri Songket": "Create Your Account | Meri Songket", "Buat akun untuk pengalaman yang lebih personal: checkout lebih cepat, pesanan dan PO terpantau, wishlist tersimpan.": "Create an account for a more personal experience: faster checkout, tracked orders and pre-orders, and a saved wishlist.", "Sudah punya akun Meri?": "Already have a Meri account?", "Masuk di sini.": "Sign in here.", "Konfirmasi Email*": "Confirm Email*", "Minimal 8 karakter": "At least 8 characters", "Minimal 1 angka": "At least 1 number", "Minimal 1 huruf kapital": "At least 1 uppercase letter", "Minimal 1 huruf kecil": "At least 1 lowercase letter", "Minimal 1 karakter spesial": "At least 1 special character", "Tidak sama dengan email": "Not the same as your email", "Sapaan (opsional)": "Title (optional)", "Pilih sapaan Anda": "Choose your title", "Nama Depan*": "First Name*", "Nama Belakang*": "Last Name*", "Nomor Telepon": "Phone Number", "Kode negara": "Country code", "Tanggal Lahir (opsional)": "Date of Birth (optional)", "Saya ingin menerima info koleksi dan kabar atelier Meri Songket. Dengan membuat akun, saya menyetujui ketentuan layanan dan kebijakan privasi Meri Songket.": "I would like to receive collection news from the Meri Songket atelier. By creating an account, I agree to Meri Songket's terms of service and privacy policy.", "Lanjutkan": "Continue", "Alamat pengiriman dapat dilengkapi di profil atau saat checkout.": "Your shipping address can be completed in your profile or at checkout.", "Konfirmasi email tidak sama dengan email.": "The email confirmation does not match your email.", "Akun berhasil dibuat. Silakan masuk untuk melanjutkan.": "Account created. Please sign in to continue.", "Wajib ganti password.": "Password change required.", "Anda masih memakai password awal. Ganti password di formulir di bawah sebelum mengelola toko.": "You are still using the initial password. Change it in the form below before managing the store.", "Profil & Alamat": "Profile & Address", "Sapaan": "Title", "Tanggal Lahir": "Date of Birth", "Nama Depan": "First Name", "Nama Belakang": "Last Name", "Terima info koleksi Meri Songket": "Receive Meri Songket collection news", "Simpan Profil": "Save Profile", "Ganti Password": "Change Password", "Password saat ini": "Current password", "Password baru": "New password", "Akses Cepat": "Quick Access", "Profil disimpan": "Profile saved", "Password berhasil diganti": "Password changed successfully", "Alamat Saya": "My Addresses", "Alamat tersimpan otomatis terpilih saat checkout. Alamat utama dipakai lebih dulu.": "Saved addresses are selected automatically at checkout. Your main address is used first.", "Tambah Alamat": "Add Address", "Belum ada alamat tersimpan.": "No saved addresses yet.", "Alamat disimpan": "Address saved", "Anda sudah keluar. Sampai jumpa lagi.": "You have signed out. See you again soon.", "Sesi belum terbaca. Silakan coba masuk lagi.": "Your session could not be read. Please try signing in again.", "Demi keamanan, ganti password awal Anda sekarang": "For security, change your initial password now", "Belum Bayar": "Awaiting Payment", "Menunggu Verifikasi Pembayaran": "Awaiting Payment Verification", "Pembayaran Terverifikasi": "Payment Verified", "Sedang Ditenun / Diproses": "Being Woven / Processed", "Menunggu Pelunasan": "Awaiting Settlement", "Lunas": "Paid in Full", "Dikemas": "Packing", "Sedang Dikirim": "Shipped", "Selesai": "Completed", "Dibatalkan": "Cancelled", "Menunggu Verifikasi": "Awaiting Verification", "Menunggu Verifikasi Pelunasan": "Awaiting Settlement Verification", "Dikemas/Ditenun": "Packing/Weaving", "Total Pesanan:": "Order Total:", "Sisa pelunasan": "Remaining settlement", "batas": "by", "Bayar": "Pay", "sebelum": "before", "Bukti": "Proof of", "pembayaran": "payment", "pelunasan": "settlement", "sudah kami terima. Mohon tunggu admin memverifikasinya — Anda tidak perlu membayar lagi.": "has been received. Please wait for the admin to verify it — you do not need to pay again.", "Lacak": "Track", "Bayar Sekarang": "Pay Now", "Lunasi Sekarang": "Settle Now", "Detail Pesanan": "Order Details", "Pesanan Selesai": "Order Completed", "Tidak ada pesanan pada status ini.": "No orders with this status.", "Lihat koleksi": "View the collection", "Tandai pesanan sudah diterima dan selesai?": "Mark this order as received and completed?", "Pesanan selesai. Terima kasih!": "Order completed. Thank you!", "Pesanan Dibuat": "Order Created", "Ditenun/Dikemas": "Woven/Packed", "Dikirim": "Shipped", "Pesanan ini dibatalkan.": "This order was cancelled.", "Pesanan Dibatalkan": "Order Cancelled", "Pesanan Tiba": "Order Arrived", "Sedang Dikemas": "Being Packed", "Sedang Ditenun": "Being Woven", "Lacak Pesanan ·": "Track Order ·", "Status akhir": "Final status", "Pesanan selesai": "Order completed", "sudah diterima.": "has been received.", "Admin sedang memverifikasinya, Anda tidak perlu membayar lagi.": "The admin is verifying it; you do not need to pay again.", "Pesanan belum dibayar.": "This order has not been paid yet.", "Ekspedisi": "Courier", "Ekspedisi belum ditentukan": "Courier not yet determined", "Salin Resi": "Copy Tracking Number", "Nomor resi muncul setelah admin mengirim pesanan.": "The tracking number appears after the admin ships your order.", "Rincian Pesanan": "Order Summary", "Bukti paket diterima ekspedisi": "Proof the package was received by the courier", "Screenshot bukti paket diterima ekspedisi": "Screenshot of proof the package was received by the courier", "Bukti paket sudah diterima": "Proof the package was received", "Screenshot bukti paket sudah diterima": "Screenshot of proof the package was received", "Riwayat Pesanan": "Order History", "Belum ada riwayat status.": "No status history yet.", "Pesanan Selesai — Sudah Diterima": "Order Completed — Received", "Nomor resi tersalin": "Tracking number copied", "Patokan:": "Landmark:", "Belum dipilih": "Not selected", "Nomor Resi:": "Tracking Number:", "Nomor resi akan muncul setelah admin mengirim pesanan.": "The tracking number will appear after the admin ships your order.", "Beri Penilaian": "Leave a Rating", "Ceritakan pengalaman Anda (opsional)": "Tell us about your experience (optional)", "Foto produk diterima (opsional)": "Photo of received product (optional)", "Kirim Penilaian": "Submit Rating", "Semua produk sudah dinilai. Terima kasih!": "All products have been rated. Thank you!", "· Ready dibayar penuh": "· Ready paid in full", "· Pre-Order": "· Pre-Order", "· DP PO": "· Pre-Order Deposit", "Dibayar Sekarang (awal)": "Due Now (initial)", "Sisa Pelunasan": "Remaining Settlement", "Batas pembayaran:": "Payment deadline:", "Estimasi PO selesai:": "Estimated pre-order completion:", "Batas pelunasan:": "Settlement deadline:", "Cetak Invoice": "Print Invoice", "Batalkan Pesanan": "Cancel Order", "Batalkan pesanan ini?": "Cancel this order?",   "sudah diterima": "has been received", "dan sedang menunggu verifikasi admin. Anda tidak perlu membayar atau mengunggah ulang. Bila bukti ditolak, Anda dapat mengunggah bukti baru dari halaman ini.": "and is awaiting admin verification. You do not need to pay or upload again. If the proof is rejected, you can upload new proof from this page.", "Nominal yang dibayar:": "Amount to pay:", "Bukti Transfer": "Transfer Proof", "Unggah Bukti Pembayaran": "Upload Payment Proof", "Nominal pelunasan:": "Settlement amount:", "Bukti Pelunasan": "Settlement Proof", "Unggah Bukti Pelunasan": "Upload Settlement Proof", "Bukti berhasil diunggah": "Proof uploaded successfully", "Penilaian terkirim. Terima kasih!": "Rating submitted. Thank you!", "Riwayat Pembayaran": "Payment History", "Pembayaran awal": "Initial payment", "Pelunasan": "Settlement", "Menunggu verifikasi": "Awaiting verification", "Terverifikasi": "Verified", "Ditolak": "Rejected", "Lihat bukti": "View proof", "Belum ada bukti pembayaran.": "No payment proof yet.", "Riwayat Status": "Status History", "Simpanan Anda": "Your Saved Items", "Wishlist kosong.": "Your wishlist is empty.", "Disimpan ke wishlist": "Saved to wishlist", "Dihapus dari wishlist": "Removed from wishlist", "Masuk untuk memakai wishlist": "Sign in to use the wishlist", "Kabar Terbaru": "Latest News", "Belum ada notifikasi.": "No notifications yet.", "Terjadi kesalahan": "Something went wrong", "Tidak ditemukan. Coba kata kunci lain.": "Not found. Try another keyword.", "Menu admin khusus administrator": "The admin menu is for administrators only", "Masuk sebagai admin untuk membuka panel admin": "Sign in as admin to open the admin panel", "Khusus Admin": "Admins Only", "Akun customer tidak dapat membuka panel admin.": "Customer accounts cannot open the admin panel.", "Kembali ke Beranda": "Back to Home", "Pengiriman & Retur": "Shipping & Returns", "Semua Ready": "All Ready", "Cara Membeli": "How to Buy", "Semua Pre-Order": "All Pre-Orders", "Pesanan Khusus": "Custom Orders", "Koleksi Bangsawan": "Noble Collection", "Cara PO": "How Pre-Order Works", "Estimasi & Pelunasan": "Estimate & Settlement", "Motif Pilihan": "Featured Motifs", "Detail Emas": "Gold Detail", "Panel Admin": "Admin Panel", "Admin /": "Admin /", "Memuat...": "Loading…", "Omzet Terverifikasi": "Verified Revenue", "Dari pembayaran yang sudah Anda setujui": "From payments you have approved", "Total Pesanan": "Total Orders", "bukti menunggu verifikasi": "proofs awaiting verification", "Ready & Pre-Order": "Ready & Pre-Order", "Customer": "Customers", "Akun terdaftar": "Registered accounts", "Ada": "There are", "bukti pembayaran": "payment proofs", "menunggu verifikasi.": "awaiting verification.", "Periksa sekarang": "Review now", "Pesanan per Status": "Orders by Status", "Sebaran pesanan menurut tahapnya saat ini.": "Distribution of orders by current stage.", "Belum ada pesanan.": "No orders yet.", "PO Mendekati Batas Pelunasan": "Pre-Orders Nearing Settlement Deadline", "Pesanan PO yang batas pelunasannya dalam 7 hari atau sudah lewat.": "Pre-orders whose settlement deadline is within 7 days or past.", "Sisa": "Remaining", "Kelola": "Manage", "Tidak ada PO yang mendekati batas dalam 7 hari.": "No pre-orders nearing the deadline within 7 days.", "Setujui": "Approve", "Tolak": "Reject", "Lihat bukti ukuran penuh": "View full-size proof", "Diunggah": "Uploaded", "Total pesanan": "Order total", "Tidak ada bukti pembayaran yang menunggu verifikasi. Semua sudah bersih.": "No payment proof is awaiting verification. All clear.", "Cari kode pesanan atau nama customer": "Search order code or customer name", "Semua status": "All statuses", "Total / Sisa": "Total / Remaining", "Aksi": "Actions", "Ongkir": "Shipping", "Resi": "Tracking", "Ada bukti menunggu": "Proof awaiting review", "Tidak ada pesanan yang cocok.": "No matching orders.", "Mulai Ditenun / Diproses": "Start Weaving / Processing", "Minta Pelunasan": "Request Settlement", "Kemas Pesanan": "Pack Order", "Mulai Ditenun Dulu": "Start Weaving First", "Kirim Pesanan": "Ship Order", "Tandai Selesai": "Mark Completed", "Detail": "Details", "Pembayaran terverifikasi": "Payment verified", "Alasan penolakan bukti:": "Reason for rejecting the proof:", "Bukti ditolak, customer dapat mengunggah ulang": "Proof rejected; the customer can upload again", "Status pesanan diperbarui": "Order status updated", "Kirim paket lewat ekspedisi pilihan customer, lalu isi nomor resinya di sini. Customer akan melihat resi ini di halaman lacak pesanan.": "Send the package via the customer's chosen courier, then enter the tracking number here. The customer will see it on the tracking page.", "Nomor Resi *": "Tracking Number *", "Nomor resi dari ekspedisi": "Tracking number from the courier", "Tandai Dikirim": "Mark as Shipped", "Pesanan ditandai dikirim": "Order marked as shipped", "Buat Voucher": "Create Voucher", "Customer memasukkan kode voucher saat checkout. Diskon mengurangi pembayaran sekarang.": "Customers enter the voucher code at checkout. The discount reduces the amount due now.", "Kode Voucher*": "Voucher Code*", "Jenis": "Type", "Diskon Persen (%)": "Percentage Discount (%)", "Diskon Nominal (Rp)": "Fixed Discount (Rp)", "Gratis Ongkir": "Free Shipping", "Nilai (persen / Rp)": "Value (percent / Rp)", "Minimum Belanja (Rp)": "Minimum Spend (Rp)", "Maksimum Diskon (Rp, 0 = tanpa batas)": "Maximum Discount (Rp, 0 = unlimited)", "Kuota Pemakaian (0 = tanpa batas)": "Usage Quota (0 = unlimited)", "Berlaku Mulai": "Valid From", "Berlaku Sampai": "Valid Until", "Batas per Customer (0 = tanpa batas)": "Limit per Customer (0 = unlimited)", "Berlaku Untuk": "Applies To", "Semua Produk": "All Products", "Ready Saja": "Ready Only", "Pre-Order Saja": "Pre-Order Only", "Keterangan": "Description", "Mis. Sambutan pelanggan baru": "E.g. New customer welcome", "Aktif": "Active", "Nonaktif": "Inactive", "Kode": "Code", "Min. Belanja": "Min. Spend", "Terpakai": "Used", "Khusus PO": "Pre-Order only", "Khusus Ready": "Ready only", "Semua produk": "All products", "Nonaktifkan": "Deactivate", "Aktifkan": "Activate", "Voucher dibuat": "Voucher created",      "Batas Waktu": "Time Limits", "Batas pembayaran awal (jam)": "Initial payment deadline (hours)", "Masa tenggang pelunasan setelah estimasi PO (hari)": "Settlement grace period after pre-order estimate (days)", "Simpan Pengaturan": "Save Settings", "Keamanan Admin": "Admin Security", "Ganti password awal admin agar panel ini aman. Password awal bawaan tidak boleh dipakai untuk penggunaan publik.": "Change the initial admin password to keep this panel secure. The default initial password must not be used publicly.", "Aturan yang Berlaku": "Current Rules", "Pengaturan disimpan": "Settings saved", "Belum ada notifikasi untuk admin.": "No notifications for the admin yet.", "Baru": "New"};
Object.assign(I18N_DICT,{"Harga Coret (Rp) — opsional, kosongkan bila tidak diskon":"Compare-at Price (Rp) — optional, leave empty if not discounted","Diskon":"Discount","Harga coret harus lebih besar dari harga jual (atau kosongkan bila tidak diskon)":"Compare-at price must be higher than the selling price (or leave it empty if not discounted)"});
Object.assign(I18N_DICT,{"Alamat": "Address", "Harga": "Price", "Nama": "Name", "Pilih": "Select", "hari": "days", "Informasi produk": "Product information", "Konfirmasi Password Baru*": "Confirm New Password*", "Password Baru*": "New Password*", "Meri Songket | Pembuatan Akun": "Meri Songket | Account Creation", "Belum Dibalas": "Not Replied Yet", "Belum dibalas": "Not replied yet", "Sudah dibalas": "Replied", "Belum ada sesi flash sale.": "No flash sale sessions yet.", "Belum ada ulasan customer. Ulasan muncul setelah customer menyelesaikan pesanan dan memberi penilaian.": "No customer reviews yet. Reviews appear after customers complete orders and leave ratings.", "Berat Produk (gram)* — untuk hitung ongkir": "Product Weight (grams)* — for shipping calculation", "Buat Flash Sale": "Create Flash Sale", "Cari nama atau email pengguna": "Search user name or email", "Cari produk, customer, atau isi ulasan": "Search product, customer, or review text", "Customer tidak menulis komentar.": "The customer did not write a comment.", "Dari pesanan customer yang selesai": "From completed customer orders", "Estimasi Maks (hari)": "Max Estimate (days)", "Estimasi Min (hari)": "Min Estimate (days)", "Estimasi PO (hari)": "Pre-Order Estimate (days)", "Estimasi Tiba (hari)": "Arrival Estimate (days)", "Hapus Balasan": "Delete Reply", "Harga (Rp)*": "Price (Rp)*", "Harga Flash (Rp)*": "Flash Price (Rp)*", "Harga flash dihitung server saat checkout selama sesi berjalan dan kuota tersisa. Setelah sesi berakhir atau kuota habis, harga kembali normal otomatis.": "Flash prices are calculated by the server at checkout while the session runs and quota remains. After the session ends or quota runs out, prices return to normal automatically.", "Isi data produk Ready atau Pre-Order. Untuk mengubah produk yang sudah ada, klik tombol Edit pada tabel di bawah.": "Enter Ready or Pre-Order product details. To change an existing product, click Edit in the table below.", "Kosong = tidak tersedia": "Empty = not available", "Lihat Produk": "View Product", "Mis. Koleksi Klasik": "E.g. Classic Collection", "Nama Ekspedisi*": "Courier Name*", "Nama Layanan*": "Service Name*", "Nama Produk*": "Product Name*", "Nama Sesi*": "Session Name*", "Produk bertanda CONTOH adalah data sementara, ganti dengan produk asli.": "Products marked SAMPLE are temporary data; replace them with real products.", "Ready — stok siap kirim": "Ready — stock ready to ship", "Pre-Order — ditenun khusus": "Pre-Order — woven especially for you", "Screenshot Paket Sudah Diterima Customer": "Screenshot of Package Received by Customer", "Semua ulasan": "All reviews", "Simpan Banner": "Save Banner", "Simpan Produk": "Save Product", "Simpan Tarif": "Save Rates", "Stok / Kuota PO*": "Stock / Pre-Order Quota*", "Stok/Kuota": "Stock/Quota", "Tambah Layanan": "Add Service", "Tambah Layanan Ekspedisi": "Add Courier Service", "Tambah Produk": "Add Product", "Tidak ada pengguna yang cocok.": "No matching users.", "Tidak ada ulasan yang cocok.": "No matching reviews.", "Tidak tampil di halaman produk": "Not shown on the product page", "Tulis balasan resmi toko untuk ulasan ini...": "Write the store's official reply to this review...", "Unggah screenshot aplikasi ekspedisi untuk memastikan paket sudah diterima ekspedisi / sudah diterima customer. Gambar tampil di lacak pesanan customer.": "Upload a courier app screenshot to confirm the package was received by the courier / received by the customer. The image appears in the customer's order tracking.", "Balasan dihapus": "Reply deleted", "Banner promo disimpan": "Promo banner saved", "Flash sale aktif": "Flash sale active", "Flash sale dibuat": "Flash sale created", "Layanan ekspedisi ditambahkan": "Courier service added", "Produk dinonaktifkan": "Product deactivated", "Produk disimpan": "Product saved", "Screenshot bukti pengiriman tersimpan": "Shipping proof screenshot saved", "Status tampil ulasan diperbarui": "Review visibility updated", "Tarif disimpan": "Rates saved", "Hapus balasan admin untuk ulasan ini?": "Delete the admin reply for this review?", "Nonaktifkan layanan ini?": "Deactivate this service?", "Nonaktifkan produk ini dari toko?": "Deactivate this product from the store?", "Ekspedisi & Ongkir": "Couriers & Shipping", "Promo & Flash Sale": "Promotions & Flash Sale", "Ulasan Customer": "Customer Reviews",  "Kupon & Voucher": "Coupons & Vouchers", "Gambaran toko hari ini: omzet, pesanan, dan PO yang mendekati batas pelunasan.": "Today's store overview: revenue, orders, and pre-orders nearing settlement deadlines.", "Semua pesanan customer. Buka detail atau majukan status pesanan dari sini.": "All customer orders. Open details or advance order status from here.", "Bukti transfer yang menunggu pemeriksaan. Setujui atau tolak dengan alasan.": "Transfer proofs awaiting review. Approve or reject with a reason.", "Tambah, ubah, dan nonaktifkan produk Ready maupun Pre-Order.": "Add, edit, and deactivate Ready and Pre-Order products.", "Daftar customer yang terdaftar di marketplace.": "Customers registered on the marketplace.", "Layanan ekspedisi dan tarif ongkir per kg per zona tujuan. Tarif awal adalah estimasi, sesuaikan dengan tarif sebenarnya.": "Courier services and shipping rates per kg by destination zone. Initial rates are estimates; adjust them to actual rates.", "Kode kupon diskon dan gratis ongkir. Kupon bertanda CONTOH masih nonaktif sampai Anda mengaktifkannya.": "Discount and free-shipping coupon codes. Coupons marked SAMPLE stay inactive until you activate them.", "Banner pengumuman promo dan sesi flash sale dengan harga coret, kuota, dan hitung mundur.": "Promo announcement banner and flash sale sessions with strikethrough prices, quotas, and countdowns.", "Penilaian dari pesanan selesai. Balas ulasan, ubah atau hapus balasan, dan sembunyikan ulasan yang tidak pantas.": "Ratings from completed orders. Reply to reviews, edit or delete replies, and hide inappropriate reviews.",  "Kabar terbaru untuk admin: pesanan dan bukti pembayaran masuk.": "Latest news for the admin: incoming orders and payment proofs."});
Object.assign(I18N_DICT,{"Batalkan kupon":"Remove coupon","Kupon dibatalkan. Total kembali seperti semula.":"Coupon removed. The total is back to normal.","Masukkan kode voucher dulu.":"Enter a voucher code first.","Kode kupon tidak ditemukan":"Coupon code not found","Kupon ini belum aktif":"This coupon is not active yet","Masuk untuk memakai voucher akun baru":"Sign in to use the new-account voucher","Voucher akun baru belum diklaim. Klaim dulu di Akun Saya":"The new-account voucher has not been claimed yet. Claim it first in My Account","Kupon ini belum berlaku":"This coupon is not valid yet","Kupon ini sudah kedaluwarsa":"This coupon has expired","Kuota kupon ini sudah habis":"This coupon quota is used up","Kupon ini sudah pernah Anda gunakan":"You have already used this coupon","Kupon ini khusus produk Pre-Order":"This coupon is for Pre-Order products only","Kupon ini khusus produk Ready":"This coupon is for Ready products only","Kupon ini tidak memberi diskon untuk pesanan ini":"This coupon gives no discount for this order"});
Object.assign(I18N_DICT,{". DP bebas Anda tentukan, sisanya dilunasi paling lambat": ". Set your deposit freely; settle the rest by", "Mis. Flash Sale hari ini — stok terbatas": "E.g. Flash Sale today — limited stock", "Sesi bertanda CONTOH masih nonaktif/terjadwal. Periksa harga dan waktunya, lalu aktifkan bila sudah sesuai.": "Sessions marked SAMPLE are still inactive/scheduled. Check their prices and times, then activate them when ready.", "DP PO: bebas ditentukan customer.": "Pre-Order deposit: set freely by the customer.", "Tanpa biaya admin tambahan — nominal yang Anda bayar sama dengan total pesanan.": "No additional admin fees — the amount you pay equals your order total."});
Object.assign(I18N_DICT,{"Pembayaran Midtrans":"Midtrans Payment","Nominal sudah terisi otomatis sesuai tagihan. Status pesanan berubah setelah pembayaran terkonfirmasi.":"The amount is filled in automatically from your bill. Your order status updates once payment is confirmed.","Pilih Bank":"Select Bank","Buat Tagihan Midtrans":"Create Midtrans Bill","Tagihan Midtrans dibuat":"Midtrans bill created","Nomor Virtual Account":"Virtual Account Number","Salin Nomor VA":"Copy VA Number","Pindai QRIS ini dengan aplikasi pembayaran Anda.":"Scan this QRIS with your payment app.","Kode QRIS":"QRIS Code","Salin Kode QRIS":"Copy QRIS Code","Cek Status Pembayaran":"Check Payment Status","Menunggu pembayaran":"Awaiting payment","Sudah dibayar":"Paid","Kedaluwarsa":"Expired","Gagal":"Failed","Dikembalikan":"Refunded","Pembayaran terkonfirmasi":"Payment confirmed","Pembayaran belum diterima":"Payment not received yet","Tersalin":"Copied","Nominal:":"Amount:","Bayar sebelum":"Pay before","Nominal yang dibayar:":"Amount to pay:"});
Object.assign(I18N_DICT,{"VA & QRIS Midtrans": "Midtrans VA & QRIS", "Pembayaran Midtrans": "Midtrans Payment", "Virtual Account & QRIS dengan nominal otomatis": "Virtual Account & QRIS with the amount filled in automatically", "Karya yang telah selesai ditenun dan menunggu pemiliknya. Bayar melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis, dan pesanan diproses setelah pembayaran terkonfirmasi.": "Finished pieces waiting for their owner. Pay through the Midtrans payment gateway (Virtual Account or QRIS) with the amount filled in automatically, and your order is processed once payment is confirmed.", "Marketplace ini menghubungkan koleksi ready, pesanan PO, pembayaran melalui payment gateway Midtrans, dan pelacakan pesanan dalam satu pengalaman yang rapi.": "This marketplace brings together the ready collection, pre-orders, payment through the Midtrans payment gateway, and order tracking in one seamless experience.", "Virtual Account & QRIS, nominal otomatis": "Virtual Account & QRIS, amount filled in automatically", "Bayar via Midtrans": "Pay via Midtrans", "Pilih Virtual Account atau QRIS; nominal terisi otomatis dan status terkonfirmasi setelah pembayaran diterima.": "Choose Virtual Account or QRIS; the amount is filled in automatically and the status is confirmed once payment is received.", "Ditenun tangan · bayar melalui Midtrans (Virtual Account/QRIS) · pengiriman bisa dilacak dengan nomor resi.": "Handwoven · pay via Midtrans (Virtual Account/QRIS) · shipping trackable with a tracking number.", "Melalui Midtrans (Virtual Account/QRIS)": "Via Midtrans (Virtual Account/QRIS)", "Virtual Account & QRIS": "Virtual Account & QRIS", "Pilih karya pre-order, tentukan sendiri nominal DP saat checkout, lalu bayar DP melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis. Estimasi selesai dan batas pelunasan tertera jelas pada pesanan Anda; sisa pembayaran dilunasi sebelum batas tersebut.": "Choose a pre-order piece, set your own deposit amount at checkout, then pay the deposit through the Midtrans payment gateway (Virtual Account or QRIS) with the amount filled in automatically. The completion estimate and settlement deadline are stated clearly on your order; settle the remainder before that deadline.", "Seluruh pembayaran dilakukan melalui payment gateway Midtrans pada detail pesanan: pilih Virtual Account bank atau QRIS, nominal tagihan terisi otomatis, dan status pesanan berubah setelah pembayaran terkonfirmasi. Jangan transfer manual ke rekening atau QRIS lain di luar tagihan yang tampil di situs ini.": "All payments are made through the Midtrans payment gateway on your order details: choose a bank Virtual Account or QRIS, the bill amount is filled in automatically, and your order status updates once payment is confirmed. Do not transfer manually to any account or QRIS other than the bill shown on this site.", "Midtrans — Virtual Account / QRIS": "Midtrans — Virtual Account / QRIS", "Setelah pesanan dibuat, buat tagihan Midtrans pada detail pesanan lalu pilih Virtual Account bank atau QRIS. Nominal terisi otomatis sesuai tagihan.": "After your order is created, create a Midtrans bill on your order details, then choose a bank Virtual Account or QRIS. The amount is filled in automatically from your bill.", "Pembayaran sedang disiapkan. Pesanan tetap dapat dibuat, tagihan Midtrans dapat dibayar setelah pembayaran aktif.": "Payment is being set up. You can still place your order; the Midtrans bill can be paid once payment is active.", "Pembayaran sedang disiapkan. Tagihan Virtual Account / QRIS Midtrans akan tampil di halaman ini setelah pembayaran aktif.": "Payment is being set up. The Midtrans Virtual Account / QRIS bill will appear on this page once payment is active.", "dan sedang menunggu verifikasi admin. Anda tidak perlu membayar lagi.": "and is awaiting admin verification. You do not need to pay again.", "Belum ada pembayaran tercatat.": "No payments recorded yet.", "Pembayaran aman melalui Midtrans (Virtual Account & QRIS).": "Secure payment via Midtrans (Virtual Account & QRIS).", "Pengaturan Pembayaran": "Payment Settings", "Pengaturan Pembayaran & Batas Waktu": "Payment & Time Limit Settings", "Status payment gateway Midtrans dan aturan batas pembayaran toko.": "Midtrans payment gateway status and store payment deadline rules.", "Customer membayar hanya melalui payment gateway Midtrans: Virtual Account dan QRIS dengan nominal otomatis.": "Customers pay only through the Midtrans payment gateway: Virtual Account and QRIS with the amount filled in automatically.", "Midtrans aktif. Tagihan Virtual Account / QRIS tersedia di detail pesanan customer.": "Midtrans is active. Virtual Account / QRIS bills are available on customers' order details.", "Midtrans belum aktif. Customer melihat pesan pembayaran sedang disiapkan sampai Server Key Midtrans dipasang di environment server.": "Midtrans is not active yet. Customers see a payment-being-set-up message until the Midtrans Server Key is installed in the server environment."});
Object.assign(I18N_DICT,{"Studio Motif — Rancang Sendiri":"Motif Studio — Design Your Own","Studio Motif & Desain Saya":"Motif Studio & My Designs","Rancang Songket":"Design Your Songket","Anda Sendiri":"Yourself","Mulai Merancang":"Start Designing","Tentukan jenis Balapak Penuh atau Motif Tabur, isi tumpal dua ujung, motif tepi, dan badan kain, atur warna dan benang makau silver, gold, atau tembaga. Harga dan estimasi penenunan terhitung langsung, lalu Pre-Order dengan DP bebas.":"Choose Full Balapak or Scattered Motif, fill the tumpal at both ends, the borders, and the body, set colours and silver, gold, or copper makau thread. Price and weaving estimate update instantly, then pre-order with a free-choice deposit.","Desain terkunci dari Studio Motif":"Locked design from the Motif Studio","Songket Desain Studio Motif":"Motif Studio Design Songket","Perpustakaan motif, harga dasar dan benang makau, templat siap pakai, dan statistik motif terlaris dari pesanan desain.":"Motif library, base and makau thread prices, ready-made templates, and best-selling motif statistics from design orders."});
const I18N_PATTERNS=[
 [/^Stok tersedia (\d+)$/,'Stock available: $1'],
 [/^Stok (\d+)$/,'Stock: $1'],
 [/^Kuota PO (\d+) · estimasi (\d+) hari$/,'Pre-order quota $1 · estimated $2 days'],
 [/^Kuota PO (\d+)$/,'Pre-order quota $1'],
 [/^(?:Sisa|sisa) kuota (\d+)$/,'Remaining quota $1'],
 [/^Flash Sale · sisa kuota (\d+)$/,'Flash Sale · remaining quota $1'],
 [/^(\d+) Produk$/,'$1 Products'],[/^(\d+) produk$/,'$1 products'],
 [/^(\d+) terjual$/i,'$1 sold'],[/^(\d+) Penilaian$/,'$1 Ratings'],[/^(\d+) penilaian$/,'$1 ratings'],
 [/^★ ([\d.]+) \((\d+) penilaian\) · (\d+) terjual$/,'★ $1 ($2 ratings) · $3 sold'],
 [/^★ ([\d.]+) \((\d+) penilaian\)$/,'★ $1 ($2 ratings)'],
 [/^(\d+) penilaian dari customer yang pesanannya selesai · (\d+) terjual$/,'$1 ratings from customers with completed orders · $2 sold'],
 [/^(\d+) hari$/,'$1 days'],[/^(\d+) gram$/,'$1 grams'],[/^(\d+) bintang$/,'$1 stars'],
 [/^(\d+) dari 5 bintang$/,'$1 out of 5 stars'],[/^Foto (\d+)$/,'Photo $1'],
 [/^Ditenun khusus ±(\d+) hari, lalu dikirim setelah lunas$/,'Woven especially for you in ±$1 days, then shipped after settlement'],
 [/^Ready · siap kirim · (\d+) gram$/,'Ready · ready to ship · $1 grams'],
 [/^Pre-Order · estimasi (\d+) hari · (\d+) gram$/,'Pre-Order · estimated $1 days · $2 grams'],
 [/^Pre-Order · estimasi ditenun (\d+) hari · (\d+) gram$/,'Pre-Order · estimated weaving $1 days · $2 grams'],
 [/^Pre-Order estimasi (\d+) hari$/,'Pre-Order, estimated $1 days'],
 [/^Total \((\d+) produk dipilih\)$/,'Total ($1 products selected)'],
 [/^Termasuk PO (Rp[\d.]+) — DP bebas saat checkout$/,'Includes pre-order $1 — free-choice deposit at checkout'],
 [/^Voucher (\S+) dipakai, diskon (Rp[\d.]+)\.$/,'Voucher $1 applied, discount $2.'],
 [/^Belanja belum mencapai minimum kupon (Rp[\d.]+)$/,'Your purchase has not reached the coupon minimum of $1'],
 [/^Diskon Voucher (\S+)$/,'Voucher Discount $1'],
 [/^Selamat datang, (.+)$/,'Welcome, $1'],
 [/^Akun berhasil dibuat\. Selamat datang, (.+)$/,'Account created. Welcome, $1'],
 [/^(.+) masuk keranjang$/,'$1 added to cart'],
 [/^Pesanan (\S+) dibuat, silakan bayar$/,'Order $1 created, please pay'],
 [/^Kupon (\S+) aktif$/,'Coupon $1 is active'],
 [/^Edit Produk: (.+)$/,'Edit Product: $1'],
 [/^(Daftar Voucher|Daftar Produk|Daftar Flash Sale|Layanan Ekspedisi) \((\d+)\)$/,function(m,a,b){return {'Daftar Voucher':'Voucher List','Daftar Produk':'Product List','Daftar Flash Sale':'Flash Sale List','Layanan Ekspedisi':'Courier Services'}[a]+' ('+b+')'}],
 [/^(\d+) bukti menunggu verifikasi$/,'$1 proofs awaiting verification'],
 [/^Sisa (Rp[\d.]+) · batas (.+)$/,'Remaining $1 · by $2'],
 [/^Sisa pelunasan (Rp[\d.]+)$/,'Remaining settlement $1'],
 [/^Total berat ([\d,]+) kg$/,'Total weight $1 kg'],
 [/^Pembayaran awal wajib dilakukan dalam (\d+) jam\. Ongkir dibayar di awal\.$/,'Initial payment must be made within $1 hours. Shipping is paid upfront.'],
 [/^Total Pre-Order (Rp[\d.]+)\. DP bebas Anda tentukan, sisanya dilunasi paling lambat (.+) \((.+)\)\. Estimasi selesai ditenun: (.+)\.$/,'Pre-Order Total $1. Set your deposit freely; settle the rest by $2 ($3). Estimated weaving completion: $4.'],
 [/^Subtotal Produk \((\d+) produk\)$/,'Product Subtotal ($1 products)'],
 [/^Sisa Pelunasan PO \(batas (.+)\)$/,'Remaining Pre-Order Settlement (by $1)'],
 [/^Maks (Rp[\d.]+)$/,'Max $1'],[/^Diskon (\d+)%$/,'$1% Discount'],[/^Diskon (Rp[\d.]+)$/,'$1 Discount'],
 [/^· maks (\d+)x\/customer$/,'· max $1x/customer'],[/^· s\.d\. (.+)$/,'· until $1'],
 [/^(\d+)–(\d+) hari$/,'$1–$2 days'],[/^· terjual (\d+)\/(\d+)$/,'· sold $1/$2'],
 [/^Contoh: (.+)$/,'Example: $1'],
 [/^· Patokan: (.+)$/,'· Landmark: $1'],
 [/^Pesan untuk penjual: (.+)$/,'Message for the seller: $1'],
 [/^(Rumah|Kantor|Lainnya) — (.+)$/,function(m,a,b){return {Rumah:'Home',Kantor:'Office',Lainnya:'Other'}[a]+' — '+b}],
 [/^Pilih (.+)$/,'Select $1'],
 [/^(\d+) hari (\d+) jam lagi$/,'$1 days $2 hours left'],[/^(\d+) jam lagi$/,'$1 hours left'],
 [/^(\d+) hari ([\d:]+)$/,'$1 days $2'],
 [/^Batas pembayaran: (.+) \((.+)\)$/,'Payment deadline: $1 ($2)'],
 [/^Estimasi PO selesai: (.+)$/,'Estimated pre-order completion: $1'],
 [/^Batas pelunasan: (.+) \((.+)\)$/,'Settlement deadline: $1 ($2)'],
 [/^Estimasi tiba: (.+)$/,'Estimated arrival: $1'],
 [/^· estimasi tiba (.+)$/,'· estimated arrival $1'],
 [/^Ongkir (Rp[\d.]+)$/,'Shipping $1'],[/^Resi (\S+)$/,'Tracking $1'],
 [/^Lahir (.+)$/,'Born $1'],
 [/^Pembayaran awal: (\d+) jam sejak checkout\.$/,'Initial payment: $1 hours from checkout.'],
 [/^Batas pelunasan: estimasi PO selesai \+ (\d+) hari\.$/,'Settlement deadline: estimated pre-order completion + $1 days.'],
];
function translateText(s){
 if(LANG!=='en'||typeof s!=='string')return s;
 const m=s.match(/^(\s*)([\s\S]*?)(\s*)$/);if(!m||!m[2])return s;
 const core=m[2];let out=null;
 if(Object.prototype.hasOwnProperty.call(I18N_DICT,core))out=I18N_DICT[core];
 if(out===null){const cm=core.match(/^(.+) \((\d+)\)$/);
  if(cm&&Object.prototype.hasOwnProperty.call(I18N_DICT,cm[1]))out=I18N_DICT[cm[1]]+' ('+cm[2]+')';}
 if(out===null){for(const [re,repl] of I18N_PATTERNS){if(re.test(core)){out=core.replace(re,repl);break}}}
 return out===null?s:m[1]+out+m[3];
}
function translateNode(root){
 if(LANG!=='en'||!root)return;
 if(root.nodeType===3){const v=translateText(root.nodeValue);if(v!==root.nodeValue)root.nodeValue=v;return}
 if(root.nodeType!==1)return;
 if(root.closest&&root.closest('script,style,[data-no-translate]'))return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
  const p=n.parentElement;
  if(!p||p.closest('script,style,textarea,[data-no-translate]'))return NodeFilter.FILTER_REJECT;
  return n.nodeValue.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT}});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(n=>{const v=translateText(n.nodeValue);if(v!==n.nodeValue)n.nodeValue=v});
 const els=[root,...root.querySelectorAll('[placeholder],[aria-label],[title],img[alt]')];
 els.forEach(el=>{if(!el.hasAttribute||(el.closest&&el.closest('[data-no-translate]')))return;
  ['placeholder','aria-label','title','alt'].forEach(a=>{
   if(el.hasAttribute(a)){const v=translateText(el.getAttribute(a));if(v!==el.getAttribute(a))el.setAttribute(a,v)}})});
}
let i18nObserver=null;
function initI18n(){
 document.querySelectorAll('[data-lang]').forEach(b=>{
  b.classList.toggle('active',b.dataset.lang===LANG);
  b.setAttribute('aria-pressed',b.dataset.lang===LANG?'true':'false')});
 if(LANG!=='en')return;
 document.title=translateText(document.title);
 translateNode(document.body);
 const origConfirm=window.confirm.bind(window),origPrompt=window.prompt.bind(window);
 window.confirm=msg=>origConfirm(translateText(String(msg)));
 window.prompt=(msg,def)=>origPrompt(translateText(String(msg)),def);
 let busy=false;
 i18nObserver=new MutationObserver(muts=>{
  if(busy)return;busy=true;
  try{muts.forEach(mu=>{
   if(mu.type==='characterData'){if(mu.target.parentElement)translateNode(mu.target.parentElement)}
   else if(mu.type==='attributes'){translateNode(mu.target)}
   else mu.addedNodes.forEach(n=>translateNode(n));
  })}finally{i18nObserver.takeRecords();busy=false}
 });
 i18nObserver.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,
  attributeFilter:['placeholder','aria-label','title','alt']});
}
const fmtDate=v=>v?new Date(v).toLocaleString(LANG==='en'?'en-GB':'id-ID',{dateStyle:'long',timeStyle:'short'}):'-';
const fmtDay=v=>v?new Date(v).toLocaleDateString(LANG==='en'?'en-GB':'id-ID',{dateStyle:'long'}):'-';
function countdown(v){if(!v)return'';const ms=new Date(v)-Date.now();if(ms<0)return LANG==='en'?'past due':'lewat batas';const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5);return LANG==='en'?(d>0?d+' days '+h+' hours left':h+' hours left'):(d>0?d+' hari '+h+' jam lagi':h+' jam lagi')}
const PROVINCES=['Aceh','Sumatera Utara','Sumatera Barat','Riau','Kepulauan Riau','Jambi','Sumatera Selatan','Kepulauan Bangka Belitung','Bengkulu','Lampung','DKI Jakarta','Jawa Barat','Banten','Jawa Tengah','DI Yogyakarta','Jawa Timur','Bali','Nusa Tenggara Barat','Nusa Tenggara Timur','Kalimantan Barat','Kalimantan Tengah','Kalimantan Selatan','Kalimantan Timur','Kalimantan Utara','Sulawesi Utara','Gorontalo','Sulawesi Tengah','Sulawesi Barat','Sulawesi Selatan','Sulawesi Tenggara','Maluku','Maluku Utara','Papua','Papua Barat','Papua Selatan','Papua Tengah','Papua Pegunungan','Papua Barat Daya','Gorontalo'];
const statusLabel={awaiting_payment:'Belum Bayar',proof_uploaded:'Menunggu Verifikasi Pembayaran',verified:'Pembayaran Terverifikasi',processing:'Sedang Ditenun / Diproses',awaiting_settlement:'Menunggu Pelunasan',paid_in_full:'Lunas',packing:'Dikemas',shipped:'Sedang Dikirim',completed:'Selesai',cancelled:'Dibatalkan'};
async function api(path,opts={}){const r=await fetch(path,{headers:opts.body instanceof FormData?{}:{'Content-Type':'application/json'},...opts});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'Terjadi kesalahan');return data}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),3400)}
function saveCart(){localStorage.setItem('meri_cart',JSON.stringify(cart));updateBadges()}
function updateBadges(){const n=cart.reduce((a,i)=>a+i.qty,0);$('#cartBadge').textContent=n;$('#cartBadge').classList.toggle('hidden',!n);
 $('#accountName').textContent=user?(user.role==='admin'?'Admin':user.name.split(' ')[0]):'Masuk';applyRoleUI()}
function applyRoleUI(){
 const role=!user?'guest':user.role;
 document.body.classList.remove('role-guest','role-user','role-admin');
 document.body.classList.add('role-'+role);
 const an=$('#adminNav');if(an)an.classList.toggle('hidden',role!=='admin');
 renderMobileLinks();
}
function renderMobileLinks(){
 const el=$('#mobileLinks');if(!el)return;
 if(user&&user.role==='admin'){
  el.innerHTML=[['#admin','Ringkasan'],['#admin-orders','Pesanan'],['#admin-verify','Verifikasi Pembayaran'],['#admin-products','Produk'],['#admin-studio','Studio Motif'],['#admin-users','Pengguna'],['#admin-settings','Pengaturan Pembayaran'],['#admin-notifications','Notifikasi'],['#akun','Akun & Password']]
   .map(x=>`<a href="${x[0]}">${x[1]}</a>`).join('')+'<a href="#" id="mobileLogout">Keluar</a>';
 }else if(user){
  el.innerHTML=[['#home','Beranda'],['#koleksi','Koleksi'],['#koleksi?type=ready','Ready'],['#koleksi?type=po','Pre-Order'],['#studio','Studio Motif'],['#orders','Pesanan Saya'],['#wishlist','Wishlist'],['#akun','Akun Saya'],['#layanan','Layanan']]
   .map(x=>`<a href="${x[0]}">${x[1]}</a>`).join('')+'<a href="#" id="mobileLogout">Keluar</a>';
 }else{
  el.innerHTML=[['#home','Beranda'],['#koleksi','Koleksi'],['#koleksi?type=ready','Ready'],['#koleksi?type=po','Pre-Order'],['#studio','Studio Motif'],['#penenun','Penenun'],['#cerita','Cerita'],['#layanan','Layanan'],['#akun','Masuk / Daftar']]
   .map(x=>`<a href="${x[0]}">${x[1]}</a>`).join('');
 }
 el.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMobile));
 const lo=$('#mobileLogout');if(lo)lo.onclick=e=>{e.preventDefault();closeMobile();doLogout()};
}
async function doLogout(){
 try{await api('/api/auth/logout',{method:'POST',body:'{}'})}catch{}
 user=null;wishlistIds.clear();cart=[];saveCart();
 const nb=$('#notifBadge');if(nb)nb.classList.add('hidden');
 closeAccountMenu();closeDrawer();closeModal();applyRoleUI();
 location.hash='#home';route();toast('Anda sudah keluar. Sampai jumpa lagi.');
}
function closeAccountMenu(){const m=$('#accountMenu');if(m)m.classList.add('hidden')}
function toggleAccountMenu(){
 const m=$('#accountMenu');if(!m)return;if(!user){openLoginDrawer();return}
 if(!m.classList.contains('hidden')){closeAccountMenu();return}
 const links=user.role==='admin'
  ?[['#admin','Dashboard Admin'],['#admin-verify','Verifikasi Pembayaran'],['#admin-settings','Pengaturan Pembayaran'],['#akun','Akun & Password']]
  :[['#orders','Pesanan Saya'],['#studio','Studio Motif & Desain Saya'],['#wishlist','Wishlist'],['#akun','Akun Saya']];
 m.innerHTML=`<div class="am-head"><b>${esc(user.name)}</b><small>${esc(user.email)} · ${user.role==='admin'?'Administrator':'Customer'}</small></div>`
  +links.map(x=>`<a href="${x[0]}">${x[1]}</a>`).join('')
  +'<button class="am-logout" id="menuLogout">Keluar</button>';
 m.classList.remove('hidden');
 m.querySelectorAll('a').forEach(a=>a.onclick=closeAccountMenu);
 $('#menuLogout').onclick=doLogout;
}
let revealObserver=null;
function initReveal(){
 const els=document.querySelectorAll('#app .section-head,#app .card,#app .tile,#app .panel-editorial .panel-copy,#app .story-copy,#app .step,#app .service-cell,#app .weaver,#app .catalog-head,#app .detail-info,#app .panel');
 if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches){
  els.forEach(el=>el.classList.add('in'));return}
 if(revealObserver)revealObserver.disconnect();
 revealObserver=new IntersectionObserver(es=>es.forEach(e=>{
  if(e.isIntersecting){e.target.classList.add('in');revealObserver.unobserve(e.target)}
 }),{threshold:.08,rootMargin:'0px 0px -30px 0px'});
 els.forEach((el,i)=>{el.classList.add('reveal');el.style.transitionDelay=(Math.min(i%4,3)*70)+'ms';revealObserver.observe(el)});
}
async function loadBase(){const [me,s,p,pr]=await Promise.all([api('/api/me'),api('/api/settings'),api('/api/products'),api('/api/promo').catch(()=>promo)]);
 user=me.user;settings=s;settingsLoaded=true;products=p.products;categories=p.categories;promo=pr;applyPromoBanner();updateAuthExtras();
 if(user&&user.role!=='admin'){try{const w=await api('/api/wishlist');wishlistIds=new Set(w.products.map(x=>x.id))}catch{}} updateBadges();loadNotifBadge()}
async function loadNotifBadge(){if(!user)return;try{const n=await api('/api/notifications');const c=n.notifications.filter(x=>!x.is_read).length;$('#notifBadge').textContent=c;$('#notifBadge').classList.toggle('hidden',!c)}catch{}}
function applyPromoBanner(){
 const el=document.querySelector('.announce');if(!el)return;
 if(promo.banner&&promo.banner.text){
  el.innerHTML='';const a=document.createElement('a');a.href=promo.banner.link||'#koleksi';a.textContent=promo.banner.text;a.style.color='inherit';el.appendChild(a);
 }
}
let countdownTimer=null;
function initCountdowns(){
 if(countdownTimer)clearInterval(countdownTimer);
 const tick=()=>{document.querySelectorAll('[data-countdown]').forEach(el=>{
  const ms=new Date(el.dataset.countdown)-Date.now();
  if(ms<=0){el.textContent=LANG==='en'?'Ended':'Berakhir';return}
  const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),mn=Math.floor(ms%36e5/6e4),sc=Math.floor(ms%6e4/1e3);
  el.textContent=(d>0?d+(LANG==='en'?' days ':' hari '):'')+String(h).padStart(2,'0')+':'+String(mn).padStart(2,'0')+':'+String(sc).padStart(2,'0');
 })};
 tick();countdownTimer=setInterval(tick,1000);
}
const WA_NUMBER='6282383367739';
const waLink=(text)=>'https://wa.me/'+WA_NUMBER+'?text='+encodeURIComponent(text||'Halo Meri Songket, saya ingin bertanya tentang koleksi songket.');
const refOf=p=>'MERI-'+String(p.id).padStart(4,'0');
/* ---------- SEO: meta/canonical per halaman + JSON-LD Organization/WebSite/Product ----------
   Server menyuntikkan versi absolut untuk URL bersih (/koleksi, /produk/1, dst.);
   helper ini menjaga meta tetap benar saat navigasi SPA lewat hash. */
const seoAbs=p=>/^https?:\/\//i.test(String(p||''))?String(p):location.origin+(String(p||'/').startsWith('/')?p:'/'+p);
function setMetaTag(attr,val,content){
 let el=document.head.querySelector('meta['+attr+'="'+val+'"]');
 if(!el){el=document.createElement('meta');el.setAttribute(attr,val);document.head.appendChild(el)}
 el.setAttribute('content',content);
}
function orgGraph(){
 const base=location.origin;
 return[
  {'@type':'Organization','@id':base+'/#organization',name:'Meri Songket',url:base+'/',logo:base+'/img/meri2.png',
   description:'Rumah tenun songket asli Nagari Pandai Sikek, Tanah Datar, Sumatera Barat. Koleksi Ready dan Pre-Order dengan DP bebas.',
   address:{'@type':'PostalAddress',streetAddress:'Kanang, Koto Tinggi, Nagari Pandai Sikek',addressLocality:'Tanah Datar',addressRegion:'Sumatera Barat',addressCountry:'ID'},
   contactPoint:{'@type':'ContactPoint',telephone:'+62-823-8336-7739',contactType:'customer service',areaServed:'ID',availableLanguage:['id','en']}},
  {'@type':'WebSite','@id':base+'/#website',name:'Meri Songket',url:base+'/',inLanguage:'id-ID',
   publisher:{'@id':base+'/#organization'},
   potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:base+'/koleksi?q={search_term_string}'},'query-input':'required name=search_term_string'}}];
}
function setJsonLd(extraNodes){
 let el=document.getElementById('seo-jsonld');
 if(!el){el=document.createElement('script');el.type='application/ld+json';el.id='seo-jsonld';document.head.appendChild(el)}
 el.textContent=JSON.stringify({'@context':'https://schema.org','@graph':[...orgGraph(),...(extraNodes||[])]});
}
const SEO_HOME={title:'Meri Songket — Songket Asli Pandai Sikek | Ready & Pre-Order DP Bebas',
 description:'Meri Songket: songket asli tenun tangan Nagari Pandai Sikek, Sumatera Barat. Koleksi Ready siap kirim dan Pre-Order ditenun khusus dengan DP bebas, pembayaran Midtrans Virtual Account & QRIS.',path:'/'};
function updateSeo({title,description,path='/',image='/img/foto1.png',type='website',robots='index,follow',extraNodes=null}={}){
 document.title=title||SEO_HOME.title;
 const desc=description||SEO_HOME.description,canonical=seoAbs(path),img=seoAbs(image);
 setMetaTag('name','description',desc);
 setMetaTag('name','robots',robots);
 setMetaTag('property','og:type',type);
 setMetaTag('property','og:title',document.title);
 setMetaTag('property','og:description',desc);
 setMetaTag('property','og:url',canonical);
 setMetaTag('property','og:image',img);
 setMetaTag('name','twitter:title',document.title);
 setMetaTag('name','twitter:description',desc);
 setMetaTag('name','twitter:image',img);
 let link=document.head.querySelector('link[rel="canonical"]');
 if(!link){link=document.createElement('link');link.rel='canonical';document.head.appendChild(link)}
 link.href=canonical;
 setJsonLd(extraNodes);
}
function productSeo(p){
 const price=p.flash?p.flash.flash_price:(p.effective_price??p.price);
 const url=location.origin+'/produk/'+p.id;
 const status=p.type==='po'
  ?(p.stock>0?'Pre-Order ditenun khusus ±'+p.po_days+' hari, DP bebas Anda tentukan':'Pre-Order, kuota saat ini penuh')
  :(p.stock>0?'Ready siap kirim':'Stok saat ini habis');
 const node={'@type':'Product','@id':url+'#product',name:p.name,sku:refOf(p),
  category:p.category||undefined,description:String(p.description||'').trim()||undefined,
  image:p.image?seoAbs(p.image):undefined,url,brand:{'@type':'Brand',name:'Meri Songket'},
  offers:{'@type':'Offer',url,priceCurrency:'IDR',price:Number(price),
   availability:p.stock>0?(p.type==='po'?'https://schema.org/PreOrder':'https://schema.org/InStock'):'https://schema.org/OutOfStock',
   seller:{'@id':location.origin+'/#organization'}}};
 // Rating hanya bila ada ulasan nyata; tidak pernah dikarang.
 if(p.rating_count>0&&p.rating_avg!=null)
  node.aggregateRating={'@type':'AggregateRating',ratingValue:Number(p.rating_avg),reviewCount:Number(p.rating_count),bestRating:5,worstRating:1};
 updateSeo({title:p.name+' — Songket Pandai Sikek | Meri Songket',
  description:(p.name+' ('+p.category+'), songket asli tenun tangan Nagari Pandai Sikek. '+status+'. Harga '+rp(price)+', pembayaran Midtrans Virtual Account & QRIS.').slice(0,300),
  path:'/produk/'+p.id,image:p.image||'/img/foto1.png',type:'product',extraNodes:[node]});
}
let catalogState={q:'',type:'',category:'',sort:'',min:'',max:''};
function recentIds(){try{return JSON.parse(localStorage.getItem('meri_recent')||'[]')}catch{return[]}}
function pushRecent(id){const ids=[id,...recentIds().filter(x=>x!==id)].slice(0,8);localStorage.setItem('meri_recent',JSON.stringify(ids))}
function priceHTML(p){
 const now=p.flash?p.flash.flash_price:p.price;
 const old=p.flash?p.price:(p.compare_at_price&&p.compare_at_price>p.price?p.compare_at_price:null);
 if(!old||old<=now)return`<b>${rp(now)}</b>`;
 const pct=Math.max(1,Math.round((1-now/old)*100));
 return`<b class="${p.flash?'price-flash':'price-now'}">${rp(now)}</b> <span class="price-old">${rp(old)}</span> <span class="discount-badge" aria-label="${LANG==='en'?'Discount':'Diskon'} ${pct}%">-${pct}%</span>`;
}
function productCard(p){return`<article class="card">
<div class="card-img" data-detail="${p.id}"><img loading="lazy" src="${esc(p.image||'/img/foto1.png')}" alt="${esc(p.name)}">
<span class="tag">${p.flash?'Flash Sale':p.type==='ready'?'Ready':'Pre-Order'}</span>${p.is_example?'<span class="tag example">Contoh</span>':''}
${user&&user.role==='admin'?'':`<button class="card-wish" data-wish="${p.id}" aria-label="Simpan ke wishlist">${wishlistIds.has(p.id)?'★':'☆'}</button>`}</div>
<div class="card-body"><small class="card-cat">${esc(p.category)}</small>
<h3 data-detail="${p.id}">${esc(p.name)}</h3>
<div class="card-ref">Ref. ${refOf(p)}</div>
<div class="price">${priceHTML(p)}</div>
${p.flash?`<p class="card-note promo-note">Flash Sale · sisa kuota ${p.flash.remaining_quota}</p>`:''}
${p.type==='po'?'<p class="card-note promo-note">PO DP Bebas</p>':''}
${promo.has_free_shipping_coupon?'<p class="card-note promo-note">Gratis Ongkir dengan kupon</p>':''}
${p.rating_count?`<p class="card-note card-rating">★ ${p.rating_avg} (${p.rating_count} penilaian)${p.sold_count?' · '+p.sold_count+' terjual':''}</p>`:(p.sold_count?`<p class="card-note card-rating">${p.sold_count} terjual</p>`:'')}
<p class="card-note">${p.type==='ready'?(p.stock>0?'Stok tersedia '+p.stock:'Stok habis'):'Kuota PO '+p.stock+' · estimasi '+p.po_days+' hari'}</p>
<div class="card-actions">${user&&user.role==='admin'?'<a class="text-link" href="#admin-products">Kelola di Admin</a>':p.stock>0?`<button class="text-link" data-add="${p.id}">Tambah ke Keranjang</button>`:'<span class="card-note">Tidak tersedia</span>'}</div>
</div></article>`}
function editorialPanel(img,eyebrow,title,text,href,cta,center){return`<section class="panel-editorial"><img class="bg" loading="lazy" src="${img}" alt="">
<div class="panel-copy${center?' center':''}"><span class="eyebrow">${eyebrow}</span><h2>${title}</h2><p>${text}</p>
<a class="btn light" href="${href}">${cta||'Selengkapnya'}</a></div></section>`}
function promoSectionHTML(){
 const sales=(promo.flash_sales||[]).filter(x=>x.items&&x.items.length);
 if(!sales.length&&!promo.banner&&!promo.has_active_coupon)return'';
 return`<section class="section promo-section"><div class="section-head"><span class="eyebrow dark">Promo Meri</span><h2>Penawaran Terbatas</h2><div class="rule"></div>
 ${promo.has_active_coupon?'<p>Punya kode kupon? Masukkan kode Anda saat checkout untuk potongan harga atau gratis ongkir.</p>':''}</div>
 ${sales.map(sale=>`<div class="flash-head"><h3>${esc(sale.name)}</h3>
  <span class="flash-count">${sale.running?'Berakhir dalam':'Mulai dalam'} <b data-countdown="${esc(sale.running?sale.ends_at:sale.starts_at)}">-</b></span></div>
  <div class="grid four">${sale.items.map(it=>productCard(it.product)).join('')}</div>`).join('')}
 </section>`;
}
function renderHome(){
 const recent=recentIds().map(id=>products.find(p=>p.id===id)).filter(Boolean);
 app.innerHTML=`
<section class="hero"><img class="hero-bg" src="/img/foto1.png" alt="Kain songket asli Meri dari Nagari Pandai Sikek">
<div class="hero-copy"><span class="eyebrow">Songket Asli · Nagari Pandai Sikek</span>
<h1>Warisan tenun,<br>ditenun untuk Anda.</h1>
<p>Koleksi <b>Ready</b> siap dikirim dan <b>Pre-Order</b> ditenun khusus dengan <b>DP bebas</b> yang Anda tentukan sendiri. Estimasi penenunan dan batas pelunasan tertera jelas sejak awal.</p>
<div class="hero-chips"><span>Ready Siap Kirim</span><span>PO DP Bebas</span><span>Studio Motif — Rancang Sendiri</span><span>VA &amp; QRIS Midtrans</span><span>Pengiriman Bisa Dilacak</span></div>
<div class="hero-actions"><a class="btn light" href="#koleksi?type=ready">Lihat Koleksi Ready</a><a class="btn outline light-outline" href="#koleksi?type=po">Mulai Pre-Order</a></div>
<p class="hero-note">Ragu memilih motif? <a class="text-link" href="${waLink('Halo Meri Songket, saya ingin dibantu memilih motif songket.')}" target="_blank" rel="noopener" style="color:#fff">Tanya Concierge via WhatsApp</a></p></div></section>
<div class="trust-strip">
<div class="trust-cell"><b>Asli Pandai Sikek</b><span>Ditenun tangan dengan alat tenun bukan mesin</span></div>
<div class="trust-cell"><b>PO DP Bebas</b><span>Nominal DP Anda tentukan, jadwal pelunasan jelas</span></div>
<div class="trust-cell"><b>Pembayaran Midtrans</b><span>Virtual Account &amp; QRIS dengan nominal otomatis</span></div>
<div class="trust-cell"><b>Bisa Dilacak</b><span>Nomor resi dan bukti ekspedisi tampil di pesanan Anda</span></div>
</div>
${welcomeBannerHTML()}
${promoSectionHTML()}

<section class="section"><div class="section-head"><span class="eyebrow dark">Kurasi Terbaik</span><h2>Karya Pilihan</h2><div class="rule"></div>
<p>Setiap helai ditenun perlahan dengan alat tenun bukan mesin. Koleksi ready siap dikirim setelah pembayaran terverifikasi; pre-order ditenun khusus untuk Anda.</p></div>
<div class="grid four">${[...products.filter(x=>x.stock>0),...products.filter(x=>x.stock<=0)].slice(0,4).map(productCard).join('')}</div>
<div style="text-align:center;margin-top:54px"><a class="btn outline" href="#koleksi">Lihat Semua Koleksi</a></div></section>

<section class="section cream"><div class="section-head"><span class="eyebrow dark">Jelajahi Kreasi Meri</span><h2>Dunia Koleksi</h2><div class="rule"></div></div>
<div class="tiles">
<a class="tile" href="#koleksi?type=ready"><img loading="lazy" src="/img/generated-songket-hitam-emas.png" alt="Koleksi Ready"><span>Ready</span></a>
<a class="tile" href="#koleksi?type=po"><img loading="lazy" src="/img/generated-songket-emas-merah.png" alt="Pre-Order"><span>Pre-Order</span></a>
<a class="tile" href="#koleksi?category=${encodeURIComponent('Edisi Terbatas')}"><img loading="lazy" src="/img/detail-songket-emas.png" alt="Edisi Terbatas"><span>Edisi Terbatas</span></a>
<a class="tile" href="#penenun"><img loading="lazy" src="/img/foto2.png" alt="Para Penenun"><span>Para Penenun</span></a>
</div></section>

${editorialPanel('/img/generated-songket-hitam-emas.png','Koleksi Ready','Siap Menemani<br>Hari Istimewa','Karya yang telah selesai ditenun dan menunggu pemiliknya. Bayar melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis, dan pesanan diproses setelah pembayaran terkonfirmasi.','#koleksi?type=ready')}
${editorialPanel('/img/generated-songket-emas-merah.png','Pre-Order · DP Bebas','Ditenun Khusus<br>Untuk Anda','Pilih motif, tentukan sendiri nominal DP Anda, dan ikuti estimasi penenunan serta batas pelunasan yang tertera jelas sejak awal.','#koleksi?type=po','Mulai Pre-Order',true)}
${editorialPanel('/img/detail-songket-emas.png','Studio Motif Meri','Rancang Songket<br>Anda Sendiri','Tentukan jenis Balapak Penuh atau Motif Tabur, isi tumpal dua ujung, motif tepi, dan badan kain, atur warna dan benang makau silver, gold, atau tembaga. Harga dan estimasi penenunan terhitung langsung, lalu Pre-Order dengan DP bebas.','#studio','Mulai Merancang',true)}
${editorialPanel('/img/motif-pucuk-rebung.png','Motif Pandai Sikek','Makna di Setiap<br>Helai Benang','Pucuk rebung, kaluak limo, dan motif warisan lainnya membawa doa serta identitas budaya Ranah Minang bagi pemakainya.','#koleksi')}

<section class="story" id="cerita"><img loading="lazy" src="/img/foto2.png" alt="Penenun songket Pandai Sikek">
<div class="story-copy"><span class="eyebrow dark">Asal-Usul</span><h2>Seni menenun cahaya dari kaki Singgalang.</h2>
<p>Di Nagari Pandai Sikek, menenun adalah bahasa jiwa yang diwariskan antargenerasi. Setiap helai songket dibuat perlahan dengan alat tenun bukan mesin, motif yang bermakna, dan ketelitian tangan para pengrajin.</p>
<p>Marketplace ini menghubungkan koleksi ready, pesanan PO, pembayaran melalui payment gateway Midtrans, dan pelacakan pesanan dalam satu pengalaman yang rapi.</p>
<div class="stats"><div class="stat"><b>Ready</b>Siap dikirim setelah pembayaran terverifikasi</div>
<div class="stat"><b>PO</b>DP bebas sesuai kemampuan Anda</div>
<div class="stat"><b>Midtrans</b>Virtual Account &amp; QRIS, nominal otomatis</div></div>
<div style="margin-top:36px"><a class="text-link" href="#penenun">Kenali Para Penenun</a></div></div></section>

<section class="section"><div class="section-head"><span class="eyebrow dark">Pre-Order</span><h2>Bagaimana PO Bekerja</h2><div class="rule"></div></div>
<div class="steps">${[['01','Pilih Motif','Lihat kuota dan estimasi waktu penenunan pada setiap karya pre-order.'],['02','Tentukan DP','Nominal DP bebas Anda tentukan, tidak melebihi total PO.'],['03','Bayar via Midtrans','Pilih Virtual Account atau QRIS; nominal terisi otomatis dan status terkonfirmasi setelah pembayaran diterima.'],['04','Pelunasan Terjadwal','Selesaikan sisa pembayaran sebelum batas pelunasan yang tertera.']].map(x=>`<div class="step"><span class="num">${x[0]}</span><h3>${x[1]}</h3><p>${x[2]}</p></div>`).join('')}</div></section>

${recent.length?`<section class="section cream"><div class="section-head"><span class="eyebrow dark">Baru Dilihat</span><h2>Lanjutkan Melihat</h2><div class="rule"></div></div><div class="grid four">${recent.slice(0,4).map(productCard).join('')}</div></section>`:''}

<div class="services-strip">
<div class="service-cell"><div class="glyph">✦</div><h3>Concierge</h3><p>Tim kami membantu memilih motif dan merencanakan pesanan khusus.</p><a class="text-link" href="${waLink()}" target="_blank" rel="noopener">Hubungi Kami</a></div>
<div class="service-cell"><div class="glyph">◇</div><h3>Perawatan</h3><p>Panduan merawat songket agar kilau benangnya bertahan lama.</p><a class="text-link" href="#layanan">Selengkapnya</a></div>
<div class="service-cell"><div class="glyph">▣</div><h3>Pengiriman</h3><p>Pesanan dikemas dengan hati-hati setelah pembayaran terverifikasi.</p><a class="text-link" href="#layanan">Selengkapnya</a></div>
<div class="service-cell"><div class="glyph">↺</div><h3>Pengembalian</h3><p>Ketentuan pengembalian untuk produk yang tidak sesuai pesanan.</p><a class="text-link" href="#layanan">Selengkapnya</a></div>
</div>`}
function catalogTitle(){return catalogState.type==='ready'?'Koleksi Ready':catalogState.type==='po'?'Pre-Order':'Koleksi Meri'}
async function renderCatalog(){
 app.innerHTML=`
<div class="catalog-head"><span class="eyebrow dark">Meri Songket · Pandai Sikek</span>
<h1 id="catalogTitle">${catalogTitle()}</h1><div class="rule"></div>
<p>Karya tenun tangan dari Nagari Pandai Sikek. Koleksi ready siap dikirim; pre-order ditenun khusus dengan DP yang Anda tentukan sendiri.</p>
<div class="tabs-line">
<button class="tab-line ${!catalogState.type?'active':''}" data-cat-type="">Semua</button>
<button class="tab-line ${catalogState.type==='ready'?'active':''}" data-cat-type="ready">Ready</button>
<button class="tab-line ${catalogState.type==='po'?'active':''}" data-cat-type="po">Pre-Order</button>
</div></div>
<div class="catalog-toolbar">
<button class="filter-btn" id="filterBtn">☰ Filter</button>
<span class="catalog-count" id="catalogCount"></span>
<select class="sort-select" id="sortSelect" aria-label="Urutkan">
<option value="">Urutan Pilihan</option>
<option value="price_asc" ${catalogState.sort==='price_asc'?'selected':''}>Harga Terendah</option>
<option value="price_desc" ${catalogState.sort==='price_desc'?'selected':''}>Harga Tertinggi</option>
<option value="newest" ${catalogState.sort==='newest'?'selected':''}>Terbaru</option>
</select></div>
<section class="catalog-section"><div class="grid" id="catalogGrid"></div></section>`;
 document.querySelectorAll('[data-cat-type]').forEach(b=>b.onclick=()=>{catalogState.type=b.dataset.catType;renderCatalog()});
 $('#sortSelect').onchange=e=>{catalogState.sort=e.target.value;loadCatalog()};
 $('#filterBtn').onclick=openFilterDrawer;
 loadCatalog();
}
async function loadCatalog(){
 const q=new URLSearchParams();
 if(catalogState.q)q.set('q',catalogState.q);
 if(catalogState.type)q.set('type',catalogState.type);
 if(catalogState.category)q.set('category',catalogState.category);
 if(catalogState.sort)q.set('sort',catalogState.sort);
 const d=await api('/api/products?'+q);
 let list=d.products;
 if(catalogState.min)list=list.filter(p=>p.price>=Number(catalogState.min));
 if(catalogState.max)list=list.filter(p=>p.price<=Number(catalogState.max));
 const grid=$('#catalogGrid');if(!grid)return;
 grid.innerHTML=list.length?list.map(productCard).join(''):'<p class="empty-note" style="grid-column:1/-1">Tidak ada karya yang cocok dengan filter Anda.</p>';
 const c=$('#catalogCount');if(c)c.textContent=list.length+' Produk';
 const t=$('#catalogTitle');if(t)t.textContent=catalogState.category||catalogTitle();
 setTimeout(initReveal,30);
}
function openFilterDrawer(){
 openDrawer(`<span class="eyebrow dark">Filter</span>
 <h2 style="font-size:38px;margin:12px 0 8px">Saring Koleksi</h2>
 <details class="filter-group" open><summary>Jenis Koleksi</summary><div class="filter-opts">
 ${[['','Semua'],['ready','Ready'],['po','Pre-Order']].map(x=>`<label><input type="radio" name="fType" value="${x[0]}" ${catalogState.type===x[0]?'checked':''}> ${x[1]}</label>`).join('')}
 </div></details>
 <details class="filter-group" open><summary>Kategori</summary><div class="filter-opts">
 <label><input type="radio" name="fCat" value="" ${!catalogState.category?'checked':''}> Semua kategori</label>
 ${categories.map(c=>`<label><input type="radio" name="fCat" value="${esc(c)}" ${catalogState.category===c?'checked':''}> ${esc(c)}</label>`).join('')}
 </div></details>
 <details class="filter-group" open><summary>Rentang Harga</summary>
 <div class="price-range">
 <input class="field" id="fMin" type="number" min="0" placeholder="Minimum" value="${esc(catalogState.min)}">
 <input class="field" id="fMax" type="number" min="0" placeholder="Maksimum" value="${esc(catalogState.max)}">
 </div></details>
 <details class="filter-group"><summary>Pencarian</summary>
 <input class="field" id="fQ" placeholder="Nama motif atau koleksi" value="${esc(catalogState.q)}" style="margin-top:16px">
 </details>
 <div style="display:grid;gap:12px;margin-top:28px">
 <button class="btn" id="applyFilter">Terapkan Filter</button>
 <button class="btn outline" id="resetFilter">Atur Ulang</button></div>`);
 $('#applyFilter').onclick=()=>{
  catalogState.type=document.querySelector('[name=fType]:checked')?.value||'';
  catalogState.category=document.querySelector('[name=fCat]:checked')?.value||'';
  catalogState.min=$('#fMin').value;catalogState.max=$('#fMax').value;catalogState.q=$('#fQ').value.trim();
  closeDrawer();renderCatalog()};
 $('#resetFilter').onclick=()=>{catalogState={q:'',type:'',category:'',sort:'',min:'',max:''};closeDrawer();renderCatalog()};
}
function accordion(title,body,open){return`<details ${open?'open':''}><summary>${title}</summary><div class="acc-body">${body}</div></details>`}
async function renderProduct(id){
 const {product:p}=await api('/api/products/'+id);
 productSeo(p);
 pushRecent(p.id);
 const gallery=[p.image,'/img/detail-songket-emas.png','/img/proses-penatapan.png','/img/foto3.png'].filter((v,i,a)=>v&&a.indexOf(v)===i);
 const related=products.filter(x=>x.id!==p.id&&(x.category===p.category||x.type===p.type)).slice(0,3);
 const fallback=products.filter(x=>x.id!==p.id).slice(0,3);
 const rel=related.length?related:fallback;
 app.innerHTML=`
<nav class="breadcrumb"><a href="#home">Beranda</a> &nbsp;/&nbsp; <a href="#koleksi">Koleksi</a> &nbsp;/&nbsp; <a href="#koleksi?category=${encodeURIComponent(p.category)}">${esc(p.category)}</a> &nbsp;/&nbsp; ${esc(p.name)}</nav>
<section class="detail-page">
<div>
<div class="gallery-main"><img id="galleryMain" src="${esc(gallery[0])}" alt="${esc(p.name)}"></div>
<div class="gallery-thumbs">${gallery.map((g,i)=>`<button class="${i===0?'active':''}" data-gallery="${esc(g)}" aria-label="Foto ${i+1}"><img loading="lazy" src="${esc(g)}" alt=""></button>`).join('')}</div>
</div>
<div class="detail-info">
${p.flash?`<div class="flash-bar"><span class="flash-bar-title">Flash Sale</span><span class="flash-bar-count">Berakhir dalam <b data-countdown="${esc(p.flash.ends_at)}">-</b></span><span class="flash-bar-quota">Sisa kuota ${p.flash.remaining_quota}</span></div>`:''}
<div class="price-row">
 <div class="price">${priceHTML(p)}
 ${promo.has_active_coupon?'<span class="voucher-note">Harga dapat lebih hemat dengan kupon saat checkout</span>':''}</div>
 <div class="price-side"><span class="sold-count">${p.sold_count||0} Terjual</span>
 ${user&&user.role==='admin'?'':`<button class="wish-btn" data-wish="${p.id}" aria-label="Simpan ke wishlist">${wishlistIds.has(p.id)?'♥':'♡'}</button>`}</div>
</div>
<div class="detail-meta"><span class="meta-chip">Ref. ${refOf(p)}</span><span class="meta-chip">${esc(p.category)}</span>${p.is_example?'<span class="meta-chip example">Data Contoh</span>':''}<span class="status-badge ${p.type==='ready'?'ready':'po'}">${p.type==='ready'?'Ready':'Pre-Order'}</span></div>
<h1>${esc(p.name)}</h1>
<div class="rating-row">
 ${p.rating_count?`<a href="#penilaianProduk" class="rating-link"><b>★ ${p.rating_avg}</b><span>${p.rating_count} Penilaian</span></a>`:'<span class="rating-link muted-link"><b>★ -</b><span>Belum ada penilaian</span></span>'}
 <span class="rating-sep"></span><span><b>${p.sold_count||0}</b> Terjual</span>
 <span class="rating-sep"></span><span>${p.type==='ready'?'Stok '+p.stock:'Kuota PO '+p.stock}</span>
</div>
<div class="info-rows">
 <div class="info-row"><span class="info-ico" aria-hidden="true">➤</span><div><b>${p.type==='ready'?'Siap dikirim setelah pembayaran terverifikasi':'Ditenun khusus ±'+p.po_days+' hari, lalu dikirim setelah lunas'}</b><small>Estimasi tiba dan ongkir dihitung saat checkout berdasarkan alamat dan ekspedisi pilihan Anda.</small></div><span class="info-chev">›</span></div>
 <div class="info-row"><span class="info-ico" aria-hidden="true">✓</span><div><b>Songket asli Nagari Pandai Sikek</b><small>Ditenun tangan · bayar melalui Midtrans (Virtual Account/QRIS) · pengiriman bisa dilacak dengan nomor resi.</small></div><span class="info-chev">›</span></div>
</div>
<dl class="detail-facts" aria-label="Informasi produk">
<div class="fact"><dt>Status</dt><dd><b>${p.type==='ready'?'Ready':'Pre-Order'}</b><small>${p.type==='ready'?'Siap dikirim':'Ditenun khusus untuk Anda'}</small></dd></div>
<div class="fact"><dt>${p.type==='ready'?'Stok tersedia':'Kuota tersisa'}</dt><dd><b>${p.stock}</b><small>${p.stock<1?'Saat ini tidak tersedia':p.type==='ready'?'Dapat langsung dipesan':'Slot penenunan yang masih dibuka'}</small></dd></div>
${p.type==='po'?`<div class="fact"><dt>Estimasi penenunan</dt><dd><b>${p.po_days} hari</b><small>Sejak pembayaran awal terverifikasi</small></dd></div>`:''}
<div class="fact"><dt>Berat produk</dt><dd><b>${p.weight_grams||500} gram</b><small>Ongkir dihitung saat checkout</small></dd></div>
<div class="fact"><dt>${p.type==='ready'?'Pembayaran':'DP Pre-Order'}</dt><dd><b>${p.type==='ready'?'Dibayar penuh':'Bebas Anda tentukan'}</b><small>${p.type==='ready'?'Melalui Midtrans (Virtual Account/QRIS)':'Batas pelunasan tertera jelas saat checkout'}</small></dd></div>
</dl>
<button class="selector-row" data-scroll-acc>Motif &amp; Material <span>›</span></button>
<button class="selector-row" data-scroll-acc>Ukuran &amp; Personalisasi <span>›</span></button>
${user&&user.role==='admin'?'<div class="detail-cta"><a class="btn" href="#admin-products">Kelola Produk di Admin</a></div>':`
<div class="qty-row"><span style="letter-spacing:.2em;text-transform:uppercase;font-size:11px">Jumlah</span>
<div class="qty"><button id="qtyMinus" aria-label="Kurangi">−</button><span id="qtyVal">1</span><button id="qtyPlus" aria-label="Tambah">+</button></div>
<button class="card-wish" style="position:static" data-wish="${p.id}" aria-label="Wishlist">${wishlistIds.has(p.id)?'★':'☆'}</button></div>
<label style="display:block;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:#4c473c;margin-bottom:18px">Catatan personalisasi / hadiah (opsional)
<input class="field" id="giftNote" placeholder="Mis. kartu ucapan, warna benang, ukuran"></label>
<div class="detail-cta">
<button class="btn" id="addCartBtn" ${p.stock<1?'disabled':''}>${p.stock<1?'Tidak Tersedia':'Tambah ke Keranjang'}</button>
<button class="btn outline" id="buyNowBtn" ${p.stock<1?'disabled':''}>${p.type==='po'?'Pre-Order Sekarang':'Beli Sekarang'}</button>
</div>`}
<div class="concierge-card"><b style="letter-spacing:.18em;text-transform:uppercase;font-size:11px">Layanan Concierge</b><br>
Ingin bertanya tentang motif, warna, atau pesanan khusus? Tim Meri siap membantu.
<div style="margin-top:14px"><a class="text-link" href="${waLink('Halo Meri Songket, saya ingin bertanya tentang '+p.name+' (Ref. '+refOf(p)+').')}" target="_blank" rel="noopener">Chat WhatsApp</a></div></div>
<div class="accordion" id="detailAccordion">
${accordion('Deskripsi',esc(p.description||'Karya tenun tangan dari Nagari Pandai Sikek.'),true)}
${accordion('Makna Motif','Motif songket Pandai Sikek diwariskan antargenerasi dan membawa makna doa, keteguhan, serta identitas budaya Minangkabau. Setiap helai ditenun dengan alat tenun bukan mesin sehingga tidak ada dua karya yang persis sama.')}
${accordion('Perawatan','Simpan terlipat dengan kertas bebas asam di tempat kering, jauhkan dari sinar matahari langsung. Angin-anginkan secara berkala dan hindari mencuci dengan mesin; untuk noda, konsultasikan dengan penatu profesional yang berpengalaman menangani kain tenun.')}
${accordion('Pengiriman & Pengembalian','Pesanan diproses setelah pembayaran terverifikasi dan dikemas dengan hati-hati. Ketentuan pengiriman dan pengembalian selengkapnya ada di halaman Layanan; hubungi concierge bila ada kendala pada pesanan Anda.')}
</div>
</div></section>
<section class="section reviews-section" id="penilaianProduk">
<div class="reviews-head"><span class="eyebrow dark">Penilaian Produk</span>
${p.rating_count?`<h2><span class="rating-big">${p.rating_avg}</span> <span class="stars-gold">${'★'.repeat(Math.round(p.rating_avg))}${'☆'.repeat(5-Math.round(p.rating_avg))}</span></h2>
<p class="muted">${p.rating_count} penilaian dari customer yang pesanannya selesai · ${p.sold_count||0} terjual</p>
<div class="rating-breakdown">${(p.rating_breakdown||[]).map(b=>`<div class="rb-row"><span>${b.star} ★</span><div class="rb-bar"><i style="width:${p.rating_count?Math.round(b.count/p.rating_count*100):0}%"></i></div><small>${b.count}</small></div>`).join('')}</div>`
:`<h2>Belum Ada Penilaian</h2><p class="muted">Belum ada customer yang menilai produk ini. Penilaian hanya berasal dari pesanan yang sudah selesai diterima, jadi yang tampil di sini adalah pengalaman asli pembeli.</p>`}
</div>
${p.rating_count?`<div class="reviews-tools">
 <input class="field" id="reviewSearch" type="search" placeholder="Cari ulasan..." aria-label="Cari ulasan">
 <select class="field" id="reviewFilter" aria-label="Filter ulasan">
  <option value="">Semua bintang</option><option value="5">5 bintang</option><option value="4">4 bintang</option>
  <option value="3">3 bintang</option><option value="2">2 bintang</option><option value="1">1 bintang</option>
  <option value="photo">Ada foto</option><option value="reply">Dibalas admin</option>
 </select></div>
<div class="reviews-list" id="reviewsList">
${p.reviews.map(r=>`<article class="review-item" data-rating="${r.rating}" data-photo="${r.image_path?1:0}" data-reply="${r.admin_reply?1:0}" data-text="${esc(((r.comment||'')+' '+(r.admin_reply||'')+' '+r.name).toLowerCase())}">
 <div class="review-avatar" aria-hidden="true">${esc((r.name||'C').slice(0,1).toUpperCase())}</div>
 <div class="review-main">
  <div class="review-top"><b>${esc(r.name)}</b><small class="muted">${fmtDay(r.created_at)}</small></div>
  <div class="stars-gold" aria-label="${r.rating} dari 5 bintang">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div>
  <small class="muted">Pembelian terverifikasi · ${r.item_type==='po'?'Pre-Order':'Ready'}</small>
  ${r.comment?`<p>${esc(r.comment)}</p>`:''}
  ${r.image_path?`<a href="${esc(r.image_path)}" target="_blank" rel="noopener"><img class="review-photo" loading="lazy" src="${esc(r.image_path)}" alt="Foto ulasan customer"></a>`:''}
  ${r.admin_reply?`<div class="admin-reply"><b>Balasan Meri Songket</b><small>${r.admin_reply_at?fmtDay(r.admin_reply_at):''}</small><p>${esc(r.admin_reply)}</p></div>`:''}
 </div></article>`).join('')}
<p class="muted hidden" id="reviewsEmpty">Tidak ada ulasan yang cocok dengan pencarian/filter.</p>
</div>`:''}
</section>
<section class="section cream"><div class="section-head"><span class="eyebrow dark">Lengkapi Koleksi</span><h2>Anda Mungkin Juga Suka</h2><div class="rule"></div></div>
<div class="grid">${rel.map(productCard).join('')}</div></section>
${user&&user.role==='admin'?'':`<div class="sticky-bar product-action-bar" id="stickyBar">
<a class="action-icon" href="${waLink('Halo Meri Songket, saya ingin bertanya tentang '+p.name+' (Ref. '+refOf(p)+').')}" target="_blank" rel="noopener" aria-label="Chat concierge WhatsApp"><span aria-hidden="true">✉</span><small>Chat</small></a>
<button class="action-icon" id="stickyAdd" ${p.stock<1?'disabled':''} aria-label="Tambah ke keranjang"><span aria-hidden="true">🛒</span><small>Keranjang</small></button>
<button class="btn buy-btn" id="stickyBuy" ${p.stock<1?'disabled':''}>${p.stock<1?'Tidak Tersedia':(p.type==='po'?'Pre-Order Sekarang':'Beli Sekarang')}<small>${rp(p.flash?p.flash.flash_price:p.price)}</small></button>
</div>`}`;
 let qty=1;
 const setQty=v=>{qty=Math.max(1,Math.min(p.stock||1,v));$('#qtyVal').textContent=qty};
 const qm=$('#qtyMinus'),qp=$('#qtyPlus');if(qm)qm.onclick=()=>setQty(qty-1);if(qp)qp.onclick=()=>setQty(qty+1);
 document.querySelectorAll('[data-gallery]').forEach(b=>b.onclick=()=>{
  const main=$('#galleryMain');if(!main||main.getAttribute('src')===b.dataset.gallery)return;
  document.querySelectorAll('[data-gallery]').forEach(x=>x.classList.toggle('active',x===b));
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){main.src=b.dataset.gallery;return}
  main.classList.add('switching');
  setTimeout(()=>{main.src=b.dataset.gallery;main.onload=()=>main.classList.remove('switching');setTimeout(()=>main.classList.remove('switching'),260)},170)});
 document.querySelectorAll('[data-scroll-acc]').forEach(b=>b.onclick=()=>$('#detailAccordion').scrollIntoView({behavior:'smooth'}));
 const addToCart=(goCheckout)=>{
  const note=($('#giftNote')?.value||'').trim();
  const ex=cart.find(i=>i.product_id===p.id);
  if(ex){if(ex.qty+qty>p.stock)return toast('Stok/kuota tidak mencukupi');ex.qty+=qty}
  else cart.push({product_id:p.id,qty});
  if(note)sessionStorage.setItem('meri_gift_note',note);
  saveCart();toast(p.name+' masuk keranjang');
  if(goCheckout)location.hash='#checkout';else showCart()};
 const ab=$('#addCartBtn');if(ab)ab.onclick=()=>addToCart(false);
 const bb=$('#buyNowBtn');if(bb)bb.onclick=()=>addToCart(true);
 const sb=$('#stickyAdd');if(sb)sb.onclick=()=>addToCart(false);
 const sbuy=$('#stickyBuy');if(sbuy)sbuy.onclick=()=>addToCart(true);
 const rSearch=$('#reviewSearch'),rFilter=$('#reviewFilter');
 const applyReviewFilter=()=>{const q=(rSearch?.value||'').trim().toLowerCase(),f=rFilter?.value||'';let visible=0;
  document.querySelectorAll('.review-item').forEach(el=>{
   const okQ=!q||el.dataset.text.includes(q);
   const okF=!f||(f==='photo'?el.dataset.photo==='1':f==='reply'?el.dataset.reply==='1':el.dataset.rating===f);
   const show=okQ&&okF;el.classList.toggle('hidden',!show);if(show)visible++});
  const empty=$('#reviewsEmpty');if(empty)empty.classList.toggle('hidden',visible>0)};
 if(rSearch)rSearch.oninput=applyReviewFilter;
 if(rFilter)rFilter.onchange=applyReviewFilter;
 const bar=$('#stickyBar');if(!bar)return;
 const onScroll=()=>{if(!document.body.contains(bar)){window.removeEventListener('scroll',onScroll);return}
  bar.classList.toggle('show',window.scrollY>720)};
 window.addEventListener('scroll',onScroll,{passive:true});onScroll();
}
function showDetail(id){location.hash='#produk-'+id}
function renderStory(){
 app.innerHTML=`
${editorialPanel('/img/foto3.png','Cerita Meri','Rumah Tenun<br>Pandai Sikek','Dari kaki Gunung Singgalang, tradisi menenun diwariskan dari ibu ke anak perempuan selama berabad-abad.','#koleksi','Lihat Koleksi',true)}
<section class="story"><img loading="lazy" src="/img/foto2.png" alt="Penenun songket">
<div class="story-copy"><span class="eyebrow dark">Asal-Usul</span><h2>Seni menenun cahaya.</h2>
<p>Di Nagari Pandai Sikek, menenun bukan sekadar pekerjaan — ia adalah bahasa jiwa. Setiap motif adalah narasi filosofis, dikerjakan dengan benang pilihan dan ketelitian tangan para pengrajin.</p>
<p>Meri Songket menghadirkan karya para penenun dalam dua cara: koleksi ready yang siap menemani hari istimewa, dan pre-order yang ditenun khusus mengikuti keinginan Anda.</p>
<div class="stats"><div class="stat"><b>ATBM</b>Alat tenun bukan mesin</div><div class="stat"><b>PO</b>Ditenun khusus untuk Anda</div><div class="stat"><b>Midtrans</b>Virtual Account &amp; QRIS</div></div>
</div></section>
<section class="section"><div class="section-head"><span class="eyebrow dark">Proses Pembuatan</span><h2>Dari Benang Menjadi Warisan</h2><div class="rule"></div></div>
<div class="tiles">
${[['/img/proses-pemilihan-benang.png','Pemilihan Benang'],['/img/proses-perencanaan-motif.png','Perencanaan Motif'],['/img/proses-menghani.png','Menghani'],['/img/proses-penatapan.png','Penenunan']].map(x=>`<div class="tile"><img loading="lazy" src="${x[0]}" alt="${x[1]}"><span>${x[1]}</span></div>`).join('')}
</div></section>`;
}
function renderWeavers(){
 app.innerHTML=`
<div class="catalog-head"><span class="eyebrow dark">Atelier Meri</span><h1>Para Penenun</h1><div class="rule"></div>
<p>Tangan-tangan terampil di Nagari Pandai Sikek yang menjaga warisan motif tetap hidup, helai demi helai.</p></div>
<section class="section" style="padding-top:50px"><div class="weavers">
${[['/img/penenun-nurhayati.png','Penenun Pandai Sikek'],['/img/penenun-fatimah.png','Penenun Pandai Sikek'],['/img/penenun-siti-aminah.png','Penenun Pandai Sikek'],['/img/penenun-rosna.png','Penenun Pandai Sikek']].map(x=>`<div class="weaver"><img loading="lazy" src="${x[0]}" alt="${x[1]}"><h3>${x[1]}</h3><p>Nagari Pandai Sikek</p></div>`).join('')}
</div>
<div style="text-align:center;margin-top:60px"><a class="btn outline" href="#koleksi?type=po">Pesan Karya Pre-Order</a></div></section>
${editorialPanel('/img/proses-penyelesaian.png','Penyelesaian Akhir','Ketelitian di<br>Setiap Detail','Setiap karya diperiksa motif dan teksturnya sebelum dikemas dan dikirim kepada pemiliknya.','#layanan')}`;
}
function renderServices(){
 app.innerHTML=`
<div class="catalog-head"><span class="eyebrow dark">Layanan Meri</span><h1>Perawatan & Layanan</h1><div class="rule"></div>
<p>Kami mendampingi Anda sebelum, selama, dan setelah pesanan — dari memilih motif hingga merawat songket Anda.</p></div>
<section class="section" style="padding-top:40px"><div class="faq accordion" style="border-top:0">
${accordion('Concierge & Pesanan Khusus',`Tim kami membantu memilih motif, warna, dan merencanakan pesanan khusus atau hadiah. Hubungi kami melalui <a class="text-link" href="${waLink()}" target="_blank" rel="noopener">WhatsApp Concierge</a>.`,true)}
${accordion('Cara Pre-Order & DP Bebas','Pilih karya pre-order, tentukan sendiri nominal DP saat checkout, lalu bayar DP melalui payment gateway Midtrans (Virtual Account atau QRIS) dengan nominal otomatis. Estimasi selesai dan batas pelunasan tertera jelas pada pesanan Anda; sisa pembayaran dilunasi sebelum batas tersebut.')}
${accordion('Pembayaran Midtrans','Seluruh pembayaran dilakukan melalui payment gateway Midtrans pada detail pesanan: pilih Virtual Account bank atau QRIS, nominal tagihan terisi otomatis, dan status pesanan berubah setelah pembayaran terkonfirmasi. Jangan transfer manual ke rekening atau QRIS lain di luar tagihan yang tampil di situs ini.')}
${accordion('Perawatan Songket','Simpan terlipat dengan kertas bebas asam di tempat kering dan jauh dari sinar matahari langsung. Angin-anginkan secara berkala, hindari mencuci dengan mesin, dan konsultasikan noda kepada penatu profesional yang berpengalaman menangani kain tenun.')}
${accordion('Pengiriman','Pesanan ready diproses setelah pembayaran terverifikasi; pesanan pre-order dikirim setelah pelunasan terverifikasi dan karya selesai ditenun. Setiap karya dikemas dengan hati-hati. Rincian ongkos dan estimasi pengiriman dikonfirmasi admin melalui WhatsApp.')}
${accordion('Pengembalian','Apabila karya yang diterima tidak sesuai dengan pesanan, hubungi concierge kami sesegera mungkin dengan foto dan nomor pesanan agar dapat kami tindak lanjuti. Karya pre-order yang ditenun khusus mengikuti ketentuan yang disepakati saat pemesanan.')}
${accordion('Pertanyaan Umum','<b>Apakah harus login untuk melihat koleksi?</b> Tidak. Anda bebas menjelajah dan mengisi keranjang; login hanya diperlukan saat checkout.<br><br><b>Berapa DP untuk PO?</b> Bebas Anda tentukan, tidak melebihi total PO.<br><br><b>Di mana melihat batas pelunasan?</b> Pada detail pesanan di menu Pesanan Saya, lengkap dengan hitung mundurnya.')}
</div>
<div style="text-align:center;margin-top:56px"><a class="btn" href="${waLink()}" target="_blank" rel="noopener">Hubungi Concierge</a></div>
</section>`;
}

function openModal(html){$('#modal').innerHTML='<button class="close" data-close-modal>×</button>'+html;$('#modalWrap').classList.remove('hidden')}
function closeModal(){$('#modalWrap').classList.add('hidden')}
function openDrawer(html){$('#drawer').innerHTML='<button class="close" data-close-drawer>×</button>'+html;$('#drawerWrap').classList.remove('hidden')}
function closeDrawer(){$('#drawerWrap').classList.add('hidden')}
function cartLineKey(i){return i.design_key||String(i.product_id)}
function cartLines(){return cart.map(i=>{
 if(i.design)return{...i,key:cartLineKey(i),product:{id:i.design_key,
  name:'Songket Desain Studio Motif'+(i.design_name?' — '+i.design_name:''),type:'po',
  price:i.price,po_days:i.po_days,weight_grams:500,image:'',flash:null,design:i.design}};
 return{...i,key:cartLineKey(i),product:products.find(p=>p.id===i.product_id)}}).filter(i=>i.product)}
function selectedLines(){return cartLines().filter(i=>i.selected!==false)}
function lineTotal(p,qty){if(!p.flash)return p.price*qty;const fq=Math.min(qty,p.flash.remaining_quota);return fq*p.flash.flash_price+(qty-fq)*p.price}
function linesTotals(lines){let ready=0,po=0,maxDays=0,weight=0;lines.forEach(({product:p,qty})=>{weight+=(p.weight_grams||500)*qty;const lt=lineTotal(p,qty);if(p.type==='ready')ready+=lt;else{po+=lt;maxDays=Math.max(maxDays,p.po_days)}});return{ready,po,total:ready+po,maxDays,weight}}
function cartTotals(){return linesTotals(cartLines())}
function showCart(){if(user&&user.role==='admin'){location.hash='#admin';return}const lines=cartLines(),sel=selectedLines(),t=linesTotals(sel);
 const nSel=sel.reduce((a,i)=>a+i.qty,0);
 openDrawer(`<span class="eyebrow">Keranjang Belanja</span><h2 style="font-size:38px;font-weight:300">Keranjang Saya</h2>
 ${lines.length?`<label class="check-row"><input type="checkbox" id="selectAll" ${sel.length===lines.length?'checked':''}> Pilih semua produk</label>
 <div class="cart-shop">MERI SONGKET · Pandai Sikek</div>
 ${lines.map(({product:p,qty,selected,key})=>`<div class="cart-item">
  <input type="checkbox" class="cart-check" data-select="${key}" ${selected!==false?'checked':''} aria-label="Pilih ${esc(p.name)}">
  <img src="${esc(p.image||'/img/detail-songket-emas.png')}" alt="${esc(p.name)}">
  <div class="cart-item-info"><b>${esc(p.name)}</b><br><small>${p.type==='ready'?'Ready · siap kirim':'Pre-Order · estimasi '+p.po_days+' hari'} · ${(p.weight_grams||500)} gram</small>
  <div class="cart-price">${priceHTML(p)} <span class="muted">× ${qty} =</span> <b>${rp(lineTotal(p,qty))}</b></div>
  ${p.design?'<small class="muted">Desain terkunci dari Studio Motif</small>':`<div class="qty"><button data-qty="${key}|-1" aria-label="Kurangi">−</button>${qty}<button data-qty="${key}|1" aria-label="Tambah">+</button></div>`}</div>
  <button class="icon-btn" data-remove="${key}" aria-label="Hapus">×</button></div>`).join('')}
 <div class="cart-sticky">
  <div><small class="muted">Total (${nSel} produk dipilih)</small><div class="cart-total">${rp(t.total)}</div>
  ${t.po?`<small class="muted">Termasuk PO ${rp(t.po)} — DP bebas saat checkout</small>`:''}</div>
  <button class="btn gold" id="cartCheckout" ${nSel?'':'disabled'}>Checkout (${nSel})</button>
 </div>`:'<p class="muted">Keranjang masih kosong.</p><a class="btn" href="#koleksi" data-close-drawer-link>Lihat Koleksi</a>'}`);
 document.querySelectorAll('[data-select]').forEach(c=>c.onchange=()=>{const it=cart.find(i=>cartLineKey(i)===c.dataset.select);if(it)it.selected=c.checked;saveCart();showCart()});
 const sa=$('#selectAll');if(sa)sa.onchange=()=>{cart.forEach(i=>i.selected=sa.checked);saveCart();showCart()};
 const co=$('#cartCheckout');if(co)co.onclick=()=>{closeDrawer();location.hash='#checkout'};
}
function addressText(a){return [a.detail,a.village,a.district,a.city,a.province,a.postal_code].filter(Boolean).join(', ')}
function addressFormHTML(prefix,a={}){
 const regionField=(name,label,required)=>`<label>${label}${required?' *':''}
  <select class="field" name="${prefix}_${name}" data-region="${name}" ${required?'required':''} disabled>
   <option value="">${name==='province'?'Memuat provinsi…':'Pilih '+(name==='city'?'provinsi':name==='district'?'kabupaten/kota':'kecamatan')+' dulu'}</option></select>
  <input class="field hidden" name="${prefix}_${name}_manual" placeholder="Isi ${label.toLowerCase()} manual" value=""></label>`;
 return `<div class="two">
  <label>Label Alamat<select class="field" name="${prefix}_label">${['Rumah','Kantor','Lainnya'].map(x=>`<option ${a.label===x?'selected':''}>${x}</option>`).join('')}</select></label>
  <label>Nama Penerima *<input class="field" name="${prefix}_recipient_name" required autocomplete="name" value="${esc(a.recipient_name||user?.name||'')}"></label></div>
 <div class="two">
  <label>Nomor HP / WhatsApp *<input class="field" name="${prefix}_phone" required inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx" value="${esc(a.phone||user?.phone||'')}"></label>
  ${regionField('province','Provinsi',true)}</div>
 <div class="two">
  ${regionField('city','Kabupaten / Kota',true)}
  ${regionField('district','Kecamatan',true)}</div>
 <div class="two">
  ${regionField('village','Kelurahan / Desa',false)}
  <label>Kode Pos<input class="field" name="${prefix}_postal_code" inputmode="numeric" maxlength="5" placeholder="5 angka" value="${esc(a.postal_code||'')}"></label></div>
 <p class="muted region-note" data-region-note>Pilih provinsi, lalu kabupaten/kota, kecamatan, dan kelurahan/desa secara berurutan.</p>
 <label>Alamat Lengkap (jalan, nomor rumah, RT/RW) *<textarea class="field" name="${prefix}_detail" required rows="3" placeholder="Mis. Jl. Raya Pandai Sikek No. 12, RT 02/RW 03">${esc(a.detail||'')}</textarea></label>
 <label>Patokan (opsional)<input class="field" name="${prefix}_note" placeholder="Mis. dekat masjid / rumah pagar hitam" value="${esc(a.note||'')}"></label>`;
}
const normRegionJS=v=>String(v||'').toLowerCase().replace(/^kab\.\s+/,'kabupaten ').replace(/^kec\.\s+/,'kecamatan ').replace(/^kel\.\s+/,'kelurahan ').replace(/[^a-z0-9]+/g,' ').trim();
const stripRegionPrefixJS=v=>normRegionJS(v).replace(/^(kabupaten|kota|kecamatan|kelurahan|desa)\s+/,'');
const regionNameMatch=(rows,name)=>{const exact=rows.find(x=>normRegionJS(x.name)===normRegionJS(name));
 if(exact)return exact.name;
 const loose=rows.filter(x=>stripRegionPrefixJS(x.name)===stripRegionPrefixJS(name));
 return loose.length===1?loose[0].name:''};
function readAddressForm(form,prefix){
 const g=n=>{const manual=form.querySelector(`[name=${prefix}_${n}_manual]`);
  if(manual&&!manual.classList.contains('hidden'))return manual.value.trim();
  return form.querySelector(`[name=${prefix}_${n}]`)?.value.trim()||''};
 return{label:g('label'),recipient_name:g('recipient_name'),phone:g('phone'),province:g('province'),city:g('city'),district:g('district'),village:g('village'),postal_code:g('postal_code'),detail:g('detail'),note:g('note')};
}
// Pilihan wilayah bertingkat: Provinsi -> Kab/Kota -> Kecamatan -> Kelurahan/Desa.
// Mengganti pilihan di atas mengosongkan pilihan di bawahnya. Bila data wilayah
// tidak terjangkau, kolom berubah jadi isian manual agar checkout tetap jalan.
async function wireAddressForm(root,prefix,initial={},onProvinceChange){
 const sel=n=>root.querySelector(`[name=${prefix}_${n}]`);
 const man=n=>root.querySelector(`[name=${prefix}_${n}_manual]`);
 const note=root.querySelector('[data-region-note]');
 const levels=['province','city','district','village'];
 const labels={province:'provinsi',city:'kabupaten/kota',district:'kecamatan',village:'kelurahan/desa'};
 const data={province:[],city:[],district:[],village:[]};
 const setManual=(level,on)=>{
  const sEl=sel(level),mEl=man(level);if(!sEl||!mEl)return;
  sEl.classList.toggle('hidden',on);sEl.disabled=on;sEl.required=!on&&level!=='village';
  mEl.classList.toggle('hidden',!on);mEl.required=on&&level!=='village';
  if(on&&!mEl.value&&initial[level])mEl.value=initial[level];
 };
 const fill=(level,rows,selectedName)=>{
  data[level]=rows;const sEl=sel(level);if(!sEl)return;
  sEl.innerHTML=`<option value="">Pilih ${labels[level]}</option>`+rows.map(r=>
   `<option value="${esc(r.name)}" data-id="${esc(r.id)}" data-postal="${esc(r.postal_code||'')}" ${r.name===regionNameMatch(rows,selectedName)?'selected':''}>${esc(r.name)}</option>`).join('');
  sEl.disabled=false;setManual(level,false);
 };
 const clearBelow=level=>{
  levels.slice(levels.indexOf(level)+1).forEach(l=>{
   const sEl=sel(l);if(sEl){sEl.innerHTML=`<option value="">Pilih ${labels[levels[levels.indexOf(l)-1]]} dulu</option>`;sEl.value='';sEl.disabled=true}
   const mEl=man(l);if(mEl)mEl.value='';
   data[l]=[];});
 };
 const selectedId=level=>sel(level)?.selectedOptions?.[0]?.dataset?.id||'';
 const loadLevel=async(level,parentId,selectedName)=>{
  const kind={province:'provinces',city:'regencies',district:'districts',village:'villages'}[level];
  const sEl=sel(level);if(sEl){sEl.disabled=true;sEl.innerHTML='<option value="">Memuat…</option>'}
  try{
   const d=await api('/api/regions/'+kind+(parentId?'?parent_id='+encodeURIComponent(parentId):''));
   fill(level,d.regions||[],selectedName);
   if(note)note.textContent='Pilih provinsi, lalu kabupaten/kota, kecamatan, dan kelurahan/desa secara berurutan.';
   return true;
  }catch{
   setManual(level,true);
   levels.slice(levels.indexOf(level)+1).forEach(l=>setManual(l,true));
   if(note)note.textContent='Data wilayah sedang tidak terjangkau. Silakan isi provinsi, kabupaten/kota, kecamatan, dan kelurahan/desa secara manual — pastikan kombinasinya benar.';
   return false;
  }
 };
 const cascade=async(level,selectedName)=>{
  clearBelow(level);
  const next=levels[levels.indexOf(level)+1];if(!next)return;
  const pid=selectedId(level);
  if(!pid){const sEl=sel(next);if(sEl)sEl.disabled=true;return}
  const ok=await loadLevel(next,pid,selectedName);
  if(ok&&sel(next).value)await cascade(next,initial[levels[levels.indexOf(next)+1]]||'');
 };
 levels.forEach(level=>{
  const sEl=sel(level);if(!sEl)return;
  sEl.onchange=async()=>{
   if(level==='province'&&onProvinceChange)onProvinceChange(sEl.value);
   if(level==='village'){
    const postal=sEl.selectedOptions?.[0]?.dataset?.postal;
    const pc=root.querySelector(`[name=${prefix}_postal_code]`);
    if(postal&&pc&&!pc.value)pc.value=postal;
    return;
   }
   await cascade(level,'');
  };
 });
 const ok=await loadLevel('province','',initial.province||'');
 if(ok&&sel('province').value){
  if(onProvinceChange)onProvinceChange(sel('province').value);
  await cascade('province',initial.city||'');
 }
 return{refreshProvince:()=>sel('province')?.value||man('province')?.value||''};
}

async function renderCheckout(){if(!user){sessionStorage.setItem('meri_redirect','#checkout');renderHome();openLoginDrawer();toast('Masuk atau daftar untuk melanjutkan checkout — keranjang Anda tetap tersimpan');return}
 if(user.role==='admin'){app.innerHTML='<section class="page"><h1>Khusus customer</h1><p class="muted">Akun admin digunakan untuk mengelola toko.</p></section>';return}
 // Harga desain Studio Motif disegarkan dari server (harga final tetap dihitung server saat pesanan dibuat).
 for(const i of cart.filter(x=>x.design)){
  try{const q=await api('/api/studio/quote',{method:'POST',body:JSON.stringify({design:i.design,require_complete:true})});
   i.price=q.price;i.po_days=q.days}catch(e){}}
 saveCart();
 const lines=selectedLines(),t=linesTotals(lines);
 if(!lines.length){app.innerHTML='<section class="page"><h1>Belum ada produk dipilih</h1><p class="muted">Pilih produk di keranjang untuk checkout.</p><button class="btn" id="openCartBtn">Buka Keranjang</button></section>';$('#openCartBtn').onclick=showCart;return}
 let addresses=[];try{addresses=(await api('/api/addresses')).addresses}catch{}
 const state={addressId:(addresses.find(a=>a.is_main)||addresses[0])?.id||null,newAddress:!addresses.length,editingId:null,shippingId:null,options:[],voucherCode:'',discount:0};
 const est=t.po?new Date(Date.now()+t.maxDays*864e5):null,settle=est?new Date(est.getTime()+settings.settlement_grace_days*864e5):null;
 app.innerHTML=`<section class="page checkout-page">
 <span class="eyebrow">Checkout</span><h1>Checkout</h1>
 <div class="checkout-steps"><span class="on">1 Keranjang</span><span class="on">2 Alamat &amp; Pengiriman</span><span>3 Pembayaran</span><span>4 Selesai</span></div>
 <form id="checkoutForm" class="checkout-blocks">
  <div class="co-block">
   <div class="co-head"><h2>Alamat Pengiriman</h2><button type="button" class="text-link" id="toggleNewAddr">+ Tambah Alamat Baru</button></div>
   <p class="muted" id="addrHint"></p>
   <div id="addrList"></div>
   <div id="newAddrWrap"></div>
  </div>
  <div class="co-block">
   <div class="co-head"><h2>Produk Pesanan</h2><span class="muted">MERI SONGKET</span></div>
   ${lines.map(({product:p,qty})=>`<div class="co-item"><img src="${esc(p.image||'/img/detail-songket-emas.png')}" alt="">
    <div><b>${esc(p.name)}</b><br><small class="muted">${p.type==='ready'?'Ready · siap kirim':'Pre-Order · estimasi ditenun '+p.po_days+' hari'} · ${(p.weight_grams||500)} gram</small>
    ${p.design?'<br><small class="muted">Desain Studio Motif'+(p.design.type?' · '+(p.design.type==='balapak'?'Balapak Penuh':'Motif Tabur'):'')+' · benang makau '+esc(p.design.makau)+'</small>':''}</div>
    <div class="co-item-price">${rp(p.flash?p.flash.flash_price:p.price)} × ${qty}<br><b>${rp(lineTotal(p,qty))}</b></div></div>`).join('')}
   <label class="co-note">Pesan untuk penjual
    <input class="field" name="note" placeholder="Mis. warna benang, ukuran, permintaan khusus"></label>
   <label class="co-note">Catatan hadiah / personalisasi (opsional)
    <input class="field" name="gift_note" placeholder="Kartu ucapan atau permintaan khusus" value="${esc(sessionStorage.getItem('meri_gift_note')||'')}"></label>
  </div>
  <div class="co-block">
   <div class="co-head"><h2>Opsi Pengiriman</h2><span class="muted" id="shipWeight">Total berat ${(t.weight/1000).toFixed(1).replace('.',',')} kg</span></div>
   ${t.po?'<div class="alert" style="margin-bottom:14px">Produk Pre-Order dikirim setelah selesai ditenun dan lunas. Estimasi tiba di bawah sudah menggabungkan estimasi penenunan + pengiriman. Ongkir dibayar di awal bersama pembayaran pertama.</div>':''}
   <div id="shipOptions"><p class="muted">Memuat pilihan ekspedisi…</p></div>
  </div>
  ${t.po?`<div class="co-block"><div class="co-head"><h2>DP Pre-Order</h2></div>
   <p class="muted">Total Pre-Order <b>${rp(t.po)}</b>. DP bebas Anda tentukan, sisanya dilunasi paling lambat <b>${fmtDay(settle)}</b> (${countdown(settle)}). Estimasi selesai ditenun: <b>${fmtDay(est)}</b>.</p>
   <label>Nominal DP (Rp) *<input class="field" name="dp_amount" id="dpInput" type="number" min="1" max="${t.po}" required placeholder="Contoh: ${Math.round(t.po*.3).toLocaleString('id-ID')}"></label>
   <div style="display:flex;gap:9px;margin-top:10px"><button type="button" class="btn outline small" data-dp="30">30%</button><button type="button" class="btn outline small" data-dp="50">50%</button><button type="button" class="btn outline small" data-dp="100">Bayar penuh</button></div>
  </div>`:''}
  <div class="co-block">
   <div class="co-head"><h2>Voucher</h2></div>
   <div id="welcomeVoucherSuggest"></div>
   <div class="voucher-row"><input class="field" id="voucherInput" placeholder="Masukkan kode voucher (bila ada)" value="${esc(sessionStorage.getItem('meri_welcome_voucher_code')||'')}">
   <button type="button" class="btn outline" id="voucherApply">Pakai</button></div>
   <div id="voucherMsg" aria-live="polite"></div>
  </div>
  <div class="co-block">
   <div class="co-head"><h2>Metode Pembayaran</h2></div>
   <label class="addr-card"><input type="radio" checked disabled>
    <span><b>Midtrans — Virtual Account / QRIS</b><br><span class="muted">Setelah pesanan dibuat, buat tagihan Midtrans pada detail pesanan lalu pilih Virtual Account bank atau QRIS. Nominal terisi otomatis sesuai tagihan.</span><br><span class="muted">Tanpa biaya admin tambahan — nominal yang Anda bayar sama dengan total pesanan.</span></span></label>
   ${settings.midtrans_enabled?'':'<div class="alert danger" style="margin-top:12px">Pembayaran sedang disiapkan. Pesanan tetap dapat dibuat, tagihan Midtrans dapat dibayar setelah pembayaran aktif.</div>'}
  </div>
  <div class="co-block">
   <div class="co-head"><h2>Rincian Pembayaran</h2></div>
   <div class="summary" id="checkoutSummary"></div>
   <p class="muted">Pembayaran awal wajib dilakukan dalam ${settings.initial_payment_hours} jam. Ongkir dibayar di awal.</p>
  </div>
  <div class="checkout-sticky">
   <div><small class="muted">Total Pembayaran Sekarang</small><div class="cart-total" id="stickyTotal">-</div>
   <small class="muted" id="stickyNote"></small></div>
   <button class="btn gold" id="placeOrderBtn">Buat Pesanan</button>
  </div>
 </form></section>`;
 const currentProvince=()=>{
  if(state.newAddress){const f=$('#checkoutForm');
   const manual=f.querySelector('[name=addr_province_manual]');
   if(manual&&!manual.classList.contains('hidden'))return manual.value.trim();
   return f.querySelector('[name=addr_province]')?.value||''}
  return addresses.find(a=>a.id===state.addressId)?.province||''};
 const shipCost=()=>{const o=state.options.find(x=>x.id===state.shippingId);return o&&o.available?o.cost:0};
 const updateSummary=()=>{
  const dp=t.po?Math.min(t.po,Math.max(0,Number($('#dpInput')?.value||0))):0;
  const ship=shipCost(),discount=Math.min(state.discount,t.ready+dp+ship);
  const grand=t.total+ship-discount,dueNow=t.ready+dp+ship-discount,remaining=t.po-dp;
  $('#checkoutSummary').innerHTML=`
   <div class="row"><span>Subtotal Produk (${lines.reduce((a,i)=>a+i.qty,0)} produk)</span><b>${rp(t.total)}</b></div>
   ${t.ready?`<div class="row"><span>· Produk Ready (dibayar penuh)</span><span>${rp(t.ready)}</span></div>`:''}
   ${t.po?`<div class="row"><span>· Produk Pre-Order</span><span>${rp(t.po)}</span></div>
   <div class="row"><span>· DP PO yang Anda bayar</span><span>${rp(dp)}</span></div>`:''}
   <div class="row"><span>Ongkos Kirim</span><b>${ship===0?'GRATIS':rp(ship)}</b></div>
   ${discount?`<div class="row"><span>Diskon Voucher ${esc(state.voucherCode)}</span><b>−${rp(discount)}</b></div>`:''}
   <div class="row total"><span>Total Keseluruhan</span><span>${rp(grand)}</span></div>
   <div class="row total"><span>Dibayar Sekarang</span><span>${rp(dueNow)}</span></div>
   ${remaining>0?`<div class="row"><span>Sisa Pelunasan PO (batas ${fmtDay(settle)})</span><b>${rp(remaining)}</b></div>`:''}`;
  $('#stickyTotal').textContent=rp(dueNow);
  $('#stickyNote').textContent=remaining>0?'Sisa pelunasan '+rp(remaining):'Lunas dalam sekali bayar';
 };
 const loadShipping=async()=>{
  const prov=currentProvince();
  const box=$('#shipOptions');
  if(!prov){box.innerHTML='<p class="muted">Pilih provinsi pada alamat untuk melihat pilihan ekspedisi dan ongkir.</p>';state.options=[];state.shippingId=null;updateSummary();return}
  try{
   const d=await api('/api/shipping/quote?province='+encodeURIComponent(prov)+'&weight_grams='+t.weight+'&po_days='+t.maxDays);
   state.options=d.options;
   const avail=d.options.filter(o=>o.available);
   if(!avail.some(o=>o.id===state.shippingId)){
    const reg=avail.find(o=>o.tier==='reguler')||avail.find(o=>o.tier!=='pickup')||avail[0];
    state.shippingId=reg?reg.id:null;}
   box.innerHTML=d.options.map(o=>`<label class="ship-option ${o.available?'':'disabled'}">
    <input type="radio" name="shipPick" value="${o.id}" ${state.shippingId===o.id?'checked':''} ${o.available?'':'disabled'}>
    <span class="ship-main"><b>${esc(o.courier)} — ${esc(o.service_name)}</b><br>
    <small class="muted">${o.available?('Estimasi tiba '+fmtDay(o.estimate_from)+' – '+fmtDay(o.estimate_to)):'Tidak tersedia untuk alamat tujuan'}</small></span>
    <b>${o.available?(o.cost===0?'GRATIS':rp(o.cost)):'-'}</b></label>`).join('')
    +'<p class="muted">Ongkir dihitung dari total berat dibulatkan ke kg × tarif zona tujuan. Tarif adalah estimasi awal toko.</p>';
   box.querySelectorAll('[name=shipPick]').forEach(r=>r.onchange=async()=>{state.shippingId=Number(r.value);updateSummary();if(state.voucherCode)await applyVoucher(state.voucherCode,true)});
  }catch(x){box.innerHTML='<p class="muted">'+esc(x.message)+'</p>'}
  updateSummary();
 };
 const drawAddresses=()=>{
  $('#addrHint').textContent=addresses.length
   ?'Alamat utama Anda otomatis terpilih. Pilih alamat lain, ubah, atau tambah alamat baru bila perlu.'
   :'Isi alamat pengiriman. Alamat ini tersimpan untuk pembelian berikutnya.';
  $('#addrList').innerHTML=addresses.map(a=>`<div class="addr-card ${state.addressId===a.id&&!state.newAddress?'selected':''}">
    <label class="addr-pick"><input type="radio" name="addrPick" value="${a.id}" ${state.addressId===a.id&&!state.newAddress?'checked':''}>
    <span><b>${esc(a.label)} — ${esc(a.recipient_name)}</b> ${a.is_main?'<span class="badge-status ok">Utama</span>':''}<br>
    ${esc(a.phone)}<br><span class="muted">${esc(addressText(a))}${a.note?' · Patokan: '+esc(a.note):''}</span></span></label>
    <span class="addr-actions">
     <button type="button" class="text-link" data-addr-edit="${a.id}">Ubah</button>
     ${a.is_main?'':`<button type="button" class="text-link" data-addr-main="${a.id}">Jadikan Utama</button>`}
     <button type="button" class="text-link danger-link" data-addr-del="${a.id}">Hapus</button>
    </span></div>`).join('');
  document.querySelectorAll('[name=addrPick]').forEach(r=>r.onchange=()=>{
   state.addressId=Number(r.value);state.newAddress=false;state.editingId=null;
   $('#newAddrWrap').innerHTML='';drawAddresses();loadShipping()});
  document.querySelectorAll('[data-addr-edit]').forEach(b=>b.onclick=()=>{
   const a=addresses.find(x=>x.id==b.dataset.addrEdit);if(a)openAddressEditor(a)});
  document.querySelectorAll('[data-addr-main]').forEach(b=>b.onclick=async()=>{
   const a=addresses.find(x=>x.id==b.dataset.addrMain);if(!a)return;
   try{await api('/api/addresses/'+a.id,{method:'PUT',body:JSON.stringify({...a,is_main:1})});
    addresses.forEach(x=>x.is_main=x.id===a.id?1:0);state.addressId=a.id;state.newAddress=false;state.editingId=null;
    $('#newAddrWrap').innerHTML='';drawAddresses();loadShipping();toast('Alamat utama diperbarui')}
   catch(x){toast(x.message)}});
  document.querySelectorAll('[data-addr-del]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Hapus alamat ini?'))return;
   try{await api('/api/addresses/'+b.dataset.addrDel,{method:'DELETE'});
    addresses=addresses.filter(x=>x.id!=b.dataset.addrDel);
    if(state.addressId==b.dataset.addrDel)state.addressId=(addresses.find(a=>a.is_main)||addresses[0])?.id||null;
    state.newAddress=!addresses.length;state.editingId=null;
    drawAddresses();
    if(state.newAddress)openAddressEditor(null);else{$('#newAddrWrap').innerHTML='';loadShipping()}
    toast('Alamat dihapus')}
   catch(x){toast(x.message)}});
 };
 const openAddressEditor=(addr)=>{
  state.newAddress=true;state.editingId=addr?addr.id:null;
  drawAddresses();
  $('#newAddrWrap').innerHTML=`<div class="form addr-editor">
   <h3>${addr?'Ubah Alamat':'Alamat Baru'}</h3>
   ${addressFormHTML('addr',addr||{})}
   <label class="check-row"><input type="checkbox" id="addrMainCheck" ${addr?.is_main||!addresses.length?'checked':''}> Jadikan alamat utama</label>
   ${addr?'':'<label class="check-row"><input type="checkbox" id="saveAddr" checked> Simpan alamat ini untuk pembelian berikutnya</label>'}
   <div class="admin-actions">
    <button type="button" class="btn gold small" id="saveAddressBtn">${addr?'Simpan Perubahan':'Simpan Alamat'}</button>
    ${addresses.length?'<button type="button" class="btn outline small" id="cancelAddressBtn">Batal</button>':''}
   </div></div>`;
  wireAddressForm($('#newAddrWrap'),'addr',addr||{},()=>loadShipping());
  const cancel=$('#cancelAddressBtn');
  if(cancel)cancel.onclick=()=>{state.newAddress=false;state.editingId=null;$('#newAddrWrap').innerHTML='';drawAddresses();loadShipping()};
  $('#saveAddressBtn').onclick=async()=>{
   const a=readAddressForm($('#checkoutForm'),'addr');
   a.is_main=$('#addrMainCheck').checked?1:0;
   try{
    const d=state.editingId
     ?await api('/api/addresses/'+state.editingId,{method:'PUT',body:JSON.stringify(a)})
     :await api('/api/addresses',{method:'POST',body:JSON.stringify(a)});
    const saved=d.address;
    const idx=addresses.findIndex(x=>x.id===saved.id);
    if(idx>=0)addresses[idx]=saved;else addresses.unshift(saved);
    if(saved.is_main)addresses.forEach(x=>{if(x.id!==saved.id)x.is_main=0});
    state.addressId=saved.id;state.newAddress=false;state.editingId=null;
    $('#newAddrWrap').innerHTML='';drawAddresses();loadShipping();
    toast('Alamat tersimpan dan terpilih untuk pesanan ini');
   }catch(x){toast(x.message)}};
  loadShipping();
 };
 $('#toggleNewAddr').onclick=()=>openAddressEditor(null);
 drawAddresses();
 if(state.newAddress)openAddressEditor(null);
 if(t.po){$('#dpInput').addEventListener('input',updateSummary);
  document.querySelectorAll('[data-dp]').forEach(b=>b.onclick=()=>{$('#dpInput').value=Math.round(t.po*Number(b.dataset.dp)/100);updateSummary()});}
 const renderVoucherState=()=>{
  const msg=$('#voucherMsg'),input=$('#voucherInput'),applyBtn=$('#voucherApply');
  if(state.voucherCode&&state.discount>0){
   input.value=state.voucherCode;input.disabled=true;applyBtn.disabled=true;
   msg.innerHTML=`<div class="voucher-applied"><span>Voucher <b data-no-translate>${esc(state.voucherCode)}</b> dipakai, diskon ${rp(state.discount)}.</span><button type="button" class="btn outline small" id="voucherRemove">Batalkan kupon</button></div>`;
   $('#voucherRemove').onclick=()=>{
    state.discount=0;state.voucherCode='';
    input.disabled=false;applyBtn.disabled=false;input.value='';
    sessionStorage.removeItem('meri_welcome_voucher_code');
    msg.innerHTML='<p class="muted">Kupon dibatalkan. Total kembali seperti semula.</p>';
    updateSummary();input.focus()};
  }else{input.disabled=false;applyBtn.disabled=false}
 };
 const applyVoucher=async(code,silent)=>{
  code=String(code||'').trim().toUpperCase();
  const msg=$('#voucherMsg');
  if(!code){msg.innerHTML='<div class="alert danger">Masukkan kode voucher dulu.</div>';return false}
  try{const d=await api('/api/vouchers/validate',{method:'POST',body:JSON.stringify({code,subtotal:t.total,shipping_cost:shipCost(),ready_total:t.ready,po_total:t.po})});
   state.discount=d.discount;state.voucherCode=d.code;
   renderVoucherState();
   if(!silent)toast('Voucher '+d.code+' dipakai, diskon '+rp(d.discount)+'.');
   updateSummary();return true;
  }catch(x){state.discount=0;state.voucherCode='';
   renderVoucherState();
   msg.innerHTML='<div class="alert danger">'+esc(x.message)+'</div>';
   if(!silent)toast(x.message);
   updateSummary();return false}};
 $('#voucherApply').onclick=()=>applyVoucher($('#voucherInput').value);
 loadShipping().then(()=>{const saved=sessionStorage.getItem('meri_welcome_voucher_code');if(saved&&$('#voucherInput').value.trim())applyVoucher(saved,true)});
 (async()=>{try{const w=(await api('/api/me/welcome-voucher')).welcome;
   const host=$('#welcomeVoucherSuggest');if(!host||!w||!w.claimed||w.used||!w.code)return;
   host.innerHTML=`<div class="voucher-suggest"><span>Anda punya voucher selamat datang yang belum dipakai: <b data-no-translate>${esc(w.code)}</b></span><button type="button" class="btn gold small" id="useWelcomeSuggest">Pakai voucher ini</button></div>`;
   $('#useWelcomeSuggest').onclick=()=>{$('#voucherInput').value=w.code;applyVoucher(w.code)};
  }catch(e){}})();
 $('#checkoutForm').onsubmit=async e=>{
  e.preventDefault();
  const fd=new FormData(e.target);
  const body={items:lines.map(i=>i.design?{design:i.design,design_id:i.design_id||null,design_name:i.design_name||'',qty:1}:{product_id:i.product_id,qty:i.qty}),
   dp_amount:t.po?Number(fd.get('dp_amount')||0):0,
   shipping_service_id:state.shippingId,voucher_code:state.voucherCode,
   note:String(fd.get('note')||'')};
  const gift=String(fd.get('gift_note')||'').trim();
  if(gift){body.note=(body.note+'\nCatatan hadiah/personalisasi: '+gift).trim();sessionStorage.removeItem('meri_gift_note')}
  if(state.newAddress){
   const a=readAddressForm(e.target,'addr');
   a.is_main=$('#addrMainCheck')?.checked?1:0;
   if(state.editingId){
    try{const d=await api('/api/addresses/'+state.editingId,{method:'PUT',body:JSON.stringify(a)});
     body.address_id=d.address.id}catch(x){toast(x.message);return}
   }else{body.address=a;body.save_address=$('#saveAddr')?$('#saveAddr').checked:true}
  }
  else body.address_id=state.addressId;
  const btn=$('#placeOrderBtn');btn.disabled=true;btn.textContent='Memproses…';
  try{const d=await api('/api/orders',{method:'POST',body:JSON.stringify(body)});
   const chosen=new Set(lines.map(i=>i.key));
   cart=cart.filter(i=>!chosen.has(cartLineKey(i)));saveCart();
   toast('Pesanan '+d.order.code+' dibuat, silakan bayar');
   location.hash='#orders';setTimeout(()=>showOrder(d.order.id),350);
  }catch(x){toast(x.message);btn.disabled=false;btn.textContent='Buat Pesanan'}};
}


/* ---------- google, voucher selamat datang, lupa password ---------- */
const googleBtnHTML=()=>'<a class="auth-btn google-btn" href="/api/auth/google" data-google><span class="google-g" aria-hidden="true">G</span> Lanjutkan dengan Google</a>';
function welcomeBannerHTML(){
 const w=settings.welcome_voucher;
 if(!w||!w.active||(user&&user.role==='admin'))return'';
 return `<div class="welcome-banner welcome-banner-home"><span>Voucher selamat datang untuk akun baru</span>: <b data-no-translate>${esc(w.code||'')}</b>${w.description?' — '+esc(w.description):''} <a href="${user?'#akun':'#daftar'}">${user?'Lihat di Akun Saya':'Buat Akun Meri'}</a></div>`;
}
function updateAuthExtras(){
 const b=$('#authWelcomeBanner');if(!b)return;
 const w=settings.welcome_voucher;
 if(w&&w.active&&!user){b.innerHTML='<span>Voucher selamat datang untuk akun baru</span>: <b data-no-translate>'+esc(w.code||'')+'</b>'+(w.description?' — '+esc(w.description):'');b.classList.remove('hidden')}
 else b.classList.add('hidden');
}
async function handleGoogleClick(e){
 if(settingsLoaded&&settings.google_enabled)return; /* biarkan link menuju /api/auth/google */
 e.preventDefault();
 if(!settingsLoaded){
  try{settings=await api('/api/settings');settingsLoaded=true;updateAuthExtras()}catch(x){}
  if(settings.google_enabled){location.href='/api/auth/google';return}
 }
 toast('Login Google belum diaktifkan. Silakan masuk dengan email dan password.');
}
function handleGoogleQuery(){
 try{
  const q=new URLSearchParams(location.search),g=q.get('google');
  if(!g)return;
  q.delete('google');
  const qs=q.toString();
  history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash);
  if(g==='unavailable')toast('Login Google belum diaktifkan. Silakan masuk dengan email dan password.');
  else if(g==='error')toast('Login Google gagal. Silakan coba lagi atau masuk dengan email.');
 }catch(e){}
}
let forgotEmail='';
async function submitForgot(email,msgEl,fallbackEl,btn,resetEl){
 if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent='Mengirim…'}
 try{
  const d=await api('/api/auth/forgot-password',{method:'POST',body:JSON.stringify({email})});
  if(msgEl){msgEl.textContent=d.message||'Jika email terdaftar, kode verifikasi 6 digit akan dikirim ke email tersebut. Periksa kotak masuk (dan folder spam) Anda.';msgEl.classList.remove('hidden')}
  if(fallbackEl)fallbackEl.classList.toggle('hidden',d.email_configured!==false);
  if(d.email_configured!==false){forgotEmail=String(email||'').trim();if(resetEl){resetEl.classList.remove('hidden');const ci=resetEl.querySelector('input[name=code]');if(ci)setTimeout(()=>ci.focus(),80)}}
 }catch(x){
  if(msgEl){msgEl.textContent=x.message;msgEl.classList.remove('hidden')}
 }finally{if(btn){btn.disabled=false;btn.textContent=btn.dataset.label||'Kirim Kode Verifikasi'}}
}
async function submitResetCode(form,email,errEl,btn){
 const fd=new FormData(form),code=String(fd.get('code')||'').trim(),pw=String(fd.get('new_password')||''),cf=String(fd.get('confirm_password')||'');
 const show=m=>{if(errEl){errEl.textContent=m;errEl.classList.remove('hidden')}};
 if(!/^\d{6}$/.test(code))return show('Masukkan kode verifikasi 6 digit dari email Anda.');
 if(pw!==cf)return show('Konfirmasi password tidak sama dengan password baru.');
 if(!PW_RULES.every(r=>r[2](pw,'')))return show('Password belum memenuhi semua aturan di bawah.');
 if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent='Menyimpan…'}
 try{
  await api('/api/auth/reset-password',{method:'POST',body:JSON.stringify({email:email||forgotEmail,code,new_password:pw})});
  toast('Password berhasil diubah. Silakan masuk dengan password baru Anda.');
  location.hash='#home';route();openLoginDrawer();
 }catch(x){show(x.message)}finally{if(btn){btn.disabled=false;btn.textContent=btn.dataset.label||'Simpan Password Baru'}}
}
function renderForgotPassword(){
 closeLoginDrawer();
 app.innerHTML=`<section class="page"><span class="eyebrow">Akun Saya</span><h1>Lupa Password</h1>
 <form class="panel form auth-page-form" id="forgotPageForm">
  <p class="muted">Masukkan email akun Anda. Jika email terdaftar, kami akan mengirim kode verifikasi 6 digit ke email tersebut.</p>
  <label>Email*<input class="field" name="email" type="email" autocomplete="email" required></label>
  <p class="auth-note hidden" id="forgotPageMsg" role="status"></p>
  <p class="auth-note hidden" id="forgotPageFallback">Pengiriman email reset saat ini belum aktif, jadi kode verifikasi tidak dapat dikirim lewat email. <a href="${waLink('Halo Meri Songket, saya lupa password akun saya.')}" target="_blank" rel="noopener">Hubungi Concierge WhatsApp</a> untuk dibantu mengatur ulang password akun Anda.</p>
  <button class="btn" type="submit" id="forgotPageSubmit">Kirim Kode Verifikasi</button>
  <p><button type="button" class="text-link" id="forgotBackLogin">Kembali Masuk</button></p>
 </form>
 <form class="panel form auth-page-form hidden" id="resetPageForm">
  <p class="muted">Masukkan kode 6 digit dari email Anda (berlaku 10 menit) dan password baru.</p>
  <label>Kode Verifikasi*<input class="field" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
  <label>Password Baru*<span class="password-wrap"><input class="field" name="new_password" type="password" autocomplete="new-password" minlength="8" required>
   <button type="button" class="eye-btn" data-eye aria-label="Lihat password">◉</button></span>${pwChecklistHTML()}</label>
  <label>Konfirmasi Password Baru*<span class="password-wrap"><input class="field" name="confirm_password" type="password" autocomplete="new-password" minlength="8" required>
   <button type="button" class="eye-btn" data-eye aria-label="Lihat password">◉</button></span></label>
  <p class="auth-error hidden" id="resetPageError"></p>
  <button class="btn" type="submit" id="resetPageSubmit">Simpan Password Baru</button>
 </form></section>`;
 if(settingsLoaded&&settings.email_reset_enabled===false)$('#forgotPageFallback').classList.remove('hidden');
 $('#forgotBackLogin').onclick=()=>{location.hash='#home';openLoginDrawer()};
 $('#forgotPageForm').onsubmit=e=>{e.preventDefault();
  submitForgot(new FormData(e.target).get('email'),$('#forgotPageMsg'),$('#forgotPageFallback'),$('#forgotPageSubmit'),$('#resetPageForm'))};
 wireEyeButtons(app);wirePasswordRules($('#resetPageForm'),'new_password',null);
 $('#resetPageForm').onsubmit=e=>{e.preventDefault();submitResetCode(e.target,forgotEmail,$('#resetPageError'),$('#resetPageSubmit'))};
}
function renderResetPassword(){
 closeLoginDrawer();
 app.innerHTML=`<section class="page"><span class="eyebrow">Akun Saya</span><h1>Atur Ulang Password</h1>
 <form class="panel form auth-page-form" id="resetForm">
  <p class="muted">Masukkan email akun, kode 6 digit dari email Anda (berlaku 10 menit), dan password baru.</p>
  <label>Email*<input class="field" name="email" type="email" autocomplete="email" required></label>
  <label>Kode Verifikasi*<input class="field" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
  <label>Password Baru*<span class="password-wrap"><input class="field" name="new_password" type="password" autocomplete="new-password" minlength="8" required>
   <button type="button" class="eye-btn" data-eye aria-label="Lihat password">◉</button></span>${pwChecklistHTML()}</label>
  <label>Konfirmasi Password Baru*<span class="password-wrap"><input class="field" name="confirm_password" type="password" autocomplete="new-password" minlength="8" required>
   <button type="button" class="eye-btn" data-eye aria-label="Lihat password">◉</button></span></label>
  <p class="auth-error hidden" id="resetError"></p>
  <button class="btn" type="submit" id="resetSubmit">Simpan Password Baru</button>
  <p><a class="text-link" href="#lupa-password">Minta Kode Baru</a></p>
 </form></section>`;
 wireEyeButtons(app);
 wirePasswordRules($('#resetForm'),'new_password',null);
 $('#resetForm').onsubmit=e=>{e.preventDefault();
  submitResetCode(e.target,new FormData(e.target).get('email'),$('#resetError'),$('#resetSubmit'))};
}
async function loadWelcomeVoucherCard(){
 const host=$('#welcomeVoucherCard');if(!host)return;
 let w;
 try{w=(await api('/api/me/welcome-voucher')).welcome}catch(e){host.innerHTML='';return}
 if(!w||(!w.active&&!w.claimed)){host.innerHTML='';return}
 const status=w.used?'Sudah dipakai':w.claimed?'Sudah diklaim — siap dipakai di checkout':w.eligible?'Belum diklaim':'Anda belum memenuhi syarat voucher ini.';
 host.innerHTML=`<div class="panel welcome-card"><h2>Voucher Selamat Datang</h2>
  ${w.description?`<p class="muted">${esc(w.description)}</p>`:''}
  <div class="welcome-code" data-no-translate>${esc(w.code||'')}</div>
  <p><span class="badge-status ${w.used?'neutral':w.claimed?'ok':'wait'}">${status}</span></p>
  ${w.terms?`<p class="muted">${esc(w.terms)}</p>`:''}
  ${w.used?'<p class="muted">Voucher ini sudah dipakai. Terima kasih!</p>':''}
  <div class="admin-actions">
   ${!w.claimed&&!w.used&&w.eligible?'<button class="btn gold" id="claimWelcomeBtn">Klaim Voucher</button>':''}
   ${w.claimed&&!w.used?'<button class="btn gold" id="useWelcomeBtn">Pakai di Checkout</button><button class="btn outline" id="copyWelcomeBtn">Salin Kode</button>':''}
  </div></div>`;
 const claim=$('#claimWelcomeBtn');
 if(claim)claim.onclick=async()=>{claim.disabled=true;
  try{await api('/api/me/welcome-voucher/claim',{method:'POST',body:'{}'});
   toast('Voucher berhasil diklaim. Pakai kodenya saat checkout.');loadWelcomeVoucherCard()}
  catch(x){toast(x.message);claim.disabled=false}};
 const use=$('#useWelcomeBtn');
 if(use)use.onclick=()=>{sessionStorage.setItem('meri_welcome_voucher_code',w.code||'');location.hash='#checkout'};
 const copy=$('#copyWelcomeBtn');
 if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(w.code||'');toast('Kode voucher disalin')}catch(e){toast(w.code||'')}};
}
function afterAuth(fallback){const r=sessionStorage.getItem('meri_redirect');sessionStorage.removeItem('meri_redirect');
 if(user&&user.must_change_password){location.hash='#akun';route();toast('Demi keamanan, ganti password awal Anda sekarang');return}
 location.hash=(user&&user.role==='admin')?'#admin':(r||fallback);route()}
function openLoginDrawer(){
 const w=$('#authWrap');if(!w)return;
 w.classList.remove('hidden');
 const err=$('#loginError');if(err)err.classList.add('hidden');
 setTimeout(()=>{const i=w.querySelector('input[name=email]');if(i)i.focus()},80);
}
function closeLoginDrawer(){const w=$('#authWrap');if(w)w.classList.add('hidden')}
function renderRegister(){
 if(user){location.hash=user.role==='admin'?'#admin':'#akun';return}
 closeLoginDrawer();
 app.innerHTML=`<section class="register-page">
 <div class="register-kicker">Meri Songket &nbsp;|&nbsp; Pembuatan Akun</div>
 <h1>Buat Akun Anda | Meri Songket</h1>
 <p class="reg-sub">Buat akun untuk pengalaman yang lebih personal: checkout lebih cepat, pesanan dan PO terpantau, wishlist tersimpan.</p>
 <p class="reg-login">Sudah punya akun Meri? <button type="button" id="regLoginLink">Masuk di sini.</button></p>
 ${welcomeBannerHTML()}
 <div class="register-google">${googleBtnHTML()}</div>
 <p class="register-required">Kolom wajib*</p>
 <form id="registerForm">
 <div class="register-grid">
  <div class="register-col">
   <label>Email*<input class="auth-field" name="email" type="email" autocomplete="email" required></label>
   <label>Konfirmasi Email*<input class="auth-field" name="email_confirmation" type="email" autocomplete="email" required></label>
   <label>Password*
    <span class="password-wrap"><input class="auth-field" name="password" type="password" autocomplete="new-password" minlength="8" required>
    <button type="button" class="eye-btn" data-eye aria-label="Lihat password">◉</button></span>
    ${pwChecklistHTML()}</label>
  </div>
  <div class="register-col">
   <label>Sapaan (opsional)
    <select class="auth-field" name="title">
     <option value="">Pilih sapaan Anda</option><option>Bapak</option><option>Ibu</option><option>Nona</option><option>Tuan</option>
    </select></label>
   <label>Nama Depan*<input class="auth-field" name="first_name" autocomplete="given-name" required></label>
   <label>Nama Belakang*<input class="auth-field" name="last_name" autocomplete="family-name" required></label>
   <label>Nomor Telepon
    <span class="phone-row"><select class="auth-field" aria-label="Kode negara"><option>+62</option></select>
    <input class="auth-field" name="phone" type="tel" autocomplete="tel" placeholder="81234567890"></span></label>
   <label>Tanggal Lahir (opsional)<input class="auth-field" name="birth_date" type="date"></label>
  </div>
 </div>
 <div class="register-foot">
  <label class="subscribe-row"><input type="checkbox" name="subscribe_info" value="1">
   <span>Saya ingin menerima info koleksi dan kabar atelier Meri Songket. Dengan membuat akun, saya menyetujui ketentuan layanan dan kebijakan privasi Meri Songket.</span></label>
  <div class="register-submit">
   <p class="auth-error hidden" id="registerError"></p>
   <button class="auth-btn black" type="submit">Lanjutkan</button>
   <p>Alamat pengiriman dapat dilengkapi di profil atau saat checkout.</p>
  </div>
 </div>
 </form></section>`;
 $('#regLoginLink').onclick=openLoginDrawer;
 wireEyeButtons(app);
 wirePasswordRules($('#registerForm'),'password','email');
 $('#registerForm').onsubmit=async e=>{
  e.preventDefault();
  const body=Object.fromEntries(new FormData(e.target));
  body.subscribe_info=e.target.querySelector('[name=subscribe_info]').checked;
  const err=$('#registerError');
  if(body.email.trim().toLowerCase()!==body.email_confirmation.trim().toLowerCase()){
   err.textContent='Konfirmasi email tidak sama dengan email.';err.classList.remove('hidden');return}
  try{
   user=(await api('/api/auth/register',{method:'POST',body:JSON.stringify(body)})).user;
   const newName=user&&user.name;await loadBase();if(user){toast('Akun berhasil dibuat. Selamat datang, '+(user.name||newName||''));afterAuth('#koleksi')}else{toast('Akun berhasil dibuat. Silakan masuk untuk melanjutkan.');location.hash='#home'}
  }catch(x){err.textContent=x.message;err.classList.remove('hidden')}};
}
const PW_RULES=[
 ['len','Minimal 8 karakter',v=>v.length>=8],
 ['num','Minimal 1 angka',v=>/[0-9]/.test(v)],
 ['upper','Minimal 1 huruf kapital',v=>/[A-Z]/.test(v)],
 ['lower','Minimal 1 huruf kecil',v=>/[a-z]/.test(v)],
 ['special','Minimal 1 karakter spesial',v=>/[^A-Za-z0-9]/.test(v)],
 ['notemail','Tidak sama dengan email',(v,email)=>!!v&&v.toLowerCase()!==(email||'').toLowerCase()]
];
function pwChecklistHTML(){return '<ul class="pw-rules">'+PW_RULES.map(r=>`<li data-pw-rule="${r[0]}">${r[1]}</li>`).join('')+'</ul>'}
function wirePasswordRules(form,pwName,emailName){
 if(!form)return;
 const pw=form.querySelector(`[name=${pwName}]`),em=emailName?form.querySelector(`[name=${emailName}]`):null;
 if(!pw)return;
 const update=()=>{const v=pw.value,email=em?em.value.trim():(user?user.email:'');
  form.querySelectorAll('[data-pw-rule]').forEach(li=>{
   const rule=PW_RULES.find(r=>r[0]===li.dataset.pwRule);
   li.classList.toggle('ok',!!rule&&rule[2](v,email))})};
 pw.addEventListener('input',update);if(em)em.addEventListener('input',update);update();
}
function wireEyeButtons(root){
 (root||document).querySelectorAll('[data-eye]').forEach(b=>{
  if(b.dataset.wired)return;b.dataset.wired='1';
  b.onclick=()=>{const i=b.parentElement.querySelector('input');if(i)i.type=i.type==='password'?'text':'password'}});
}
function renderAccount(){if(!user){renderHome();openLoginDrawer();return}
 app.innerHTML=`<section class="page"><span class="eyebrow">${user.role==='admin'?'Administrator':'Customer'}</span><h1>${esc(user.name)}</h1>
 ${user.must_change_password?'<div class="alert danger" style="margin-bottom:22px"><b>Wajib ganti password.</b> Anda masih memakai password awal. Ganti password di formulir di bawah sebelum mengelola toko.</div>':''}
 <div class="two">
 <form class="panel form" id="profileForm"><h2>Profil & Alamat</h2><div class="two"><label>Sapaan<select class="field" name="title"><option value="">-</option>${['Bapak','Ibu','Nona','Tuan'].map(t=>`<option ${user.title===t?'selected':''}>${t}</option>`).join('')}</select></label>
<label>Tanggal Lahir<input class="field" name="birth_date" type="date" value="${esc(user.birth_date||'')}"></label></div>
<div class="two"><label>Nama Depan<input class="field" name="first_name" value="${esc(user.first_name||user.name.split(' ')[0]||'')}"></label>
<label>Nama Belakang<input class="field" name="last_name" value="${esc(user.last_name||user.name.split(' ').slice(1).join(' '))}"></label></div>
<input type="hidden" name="name" value="${esc(user.name)}"><label>Email<input class="field" value="${esc(user.email)}" disabled></label><label>WhatsApp<input class="field" name="phone" value="${esc(user.phone||'')}"></label><label>Alamat<textarea class="field" name="address" rows="4">${esc(user.address||'')}</textarea></label>
<label style="display:flex;gap:10px;align-items:center;text-transform:none;letter-spacing:0"><input type="checkbox" name="subscribe_info" ${user.subscribe_info?'checked':''}> Terima info koleksi Meri Songket</label>
<button class="btn">Simpan Profil</button></form>
 <div>${user.role==='admin'?'':'<div id="welcomeVoucherCard"></div>'}<form class="panel form" id="passForm"><h2>Ganti Password</h2><label>Password saat ini<input class="field" name="current_password" type="password" required></label><label>Password baru<input class="field" name="new_password" type="password" minlength="8" required>${pwChecklistHTML()}</label><button class="btn outline">Ganti Password</button></form>
 <div class="panel"><h2>Akses Cepat</h2><p><a class="btn gold" href="${user.role==='admin'?'#admin':'#orders'}">${user.role==='admin'?'Dashboard Admin':'Pesanan Saya'}</a></p><button class="btn outline" id="logoutBtn">Keluar</button></div></div></div></section>`;
 $('#profileForm').onsubmit=async e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));b.subscribe_info=e.target.querySelector('[name=subscribe_info]').checked;b.name=((b.first_name||'')+' '+(b.last_name||'')).trim()||b.name;user=(await api('/api/me',{method:'PUT',body:JSON.stringify(b)})).user;toast('Profil disimpan');updateBadges()};
 wirePasswordRules($('#passForm'),'new_password',null);
 $('#passForm').onsubmit=async e=>{e.preventDefault();try{const d=await api('/api/me/change-password',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});if(d.user)user=d.user;toast('Password berhasil diganti');renderAccount()}catch(x){toast(x.message)}};
 $('#logoutBtn').onclick=doLogout;
 if(user.role!=='admin'){loadWelcomeVoucherCard();renderAddressBook()}
}
async function renderAddressBook(){
 const host=document.createElement('section');host.className='page';host.style.paddingTop='0';
 host.innerHTML='<div class="panel"><h2>Alamat Saya</h2><p class="muted">Alamat tersimpan otomatis terpilih saat checkout. Alamat utama dipakai lebih dulu.</p><div id="addrBookList">Memuat…</div>'
  +'<div id="addrBookEditor"></div></div>';
 app.appendChild(host);
 let editingId=null;
 const openEditor=(addr)=>{
  editingId=addr?addr.id:null;
  $('#addrBookEditor').innerHTML='<h3 style="margin-top:28px">'+(addr?'Ubah Alamat':'Tambah Alamat')+'</h3>'
   +'<form class="form" id="addrBookForm">'+addressFormHTML('bk',addr||{})
   +'<label class="check-row"><input type="checkbox" id="bkMain" '+(addr?.is_main?'checked':'')+'> Jadikan alamat utama</label>'
   +'<div class="admin-actions"><button class="btn gold">'+(addr?'Simpan Perubahan':'Simpan Alamat')+'</button>'
   +(addr?'<button type="button" class="btn outline" id="bkCancel">Batal</button>':'')+'</div></form>';
  wireAddressForm($('#addrBookEditor'),'bk',addr||{});
  const cancel=$('#bkCancel');if(cancel)cancel.onclick=()=>openEditor(null);
  $('#addrBookForm').onsubmit=async e=>{e.preventDefault();
   const a=readAddressForm(e.target,'bk');a.is_main=$('#bkMain').checked?1:0;
   try{
    if(editingId)await api('/api/addresses/'+editingId,{method:'PUT',body:JSON.stringify(a)});
    else await api('/api/addresses',{method:'POST',body:JSON.stringify(a)});
    toast('Alamat disimpan');openEditor(null);draw();
   }catch(x){toast(x.message)}};
 };
 const draw=async()=>{
  const d=await api('/api/addresses');
  $('#addrBookList').innerHTML=d.addresses.length?d.addresses.map(a=>`<div class="addr-card" style="cursor:default">
   <span><b>${esc(a.label)} — ${esc(a.recipient_name)}</b> ${a.is_main?'<span class="badge-status ok">Utama</span>':''}<br>${esc(a.phone)}<br><span class="muted">${esc(addressText(a))}${a.note?' · Patokan: '+esc(a.note):''}</span></span>
   <span class="admin-actions">
    <button class="btn outline small" data-addr-edit="${a.id}">Ubah</button>
    ${a.is_main?'':`<button class="btn outline small" data-addr-main="${a.id}">Jadikan Utama</button>`}
    <button class="btn danger small" data-addr-del="${a.id}">Hapus</button></span></div>`).join('')
  :'<p class="muted">Belum ada alamat tersimpan.</p>';
  document.querySelectorAll('[data-addr-edit]').forEach(b=>b.onclick=()=>{
   const a=d.addresses.find(x=>x.id==b.dataset.addrEdit);if(a){openEditor(a);$('#addrBookEditor').scrollIntoView({behavior:'smooth'})}});
  document.querySelectorAll('[data-addr-del]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Hapus alamat ini?'))return;
   await api('/api/addresses/'+b.dataset.addrDel,{method:'DELETE'});draw()});
  document.querySelectorAll('[data-addr-main]').forEach(b=>b.onclick=async()=>{
   const a=d.addresses.find(x=>x.id==b.dataset.addrMain);
   await api('/api/addresses/'+a.id,{method:'PUT',body:JSON.stringify({...a,is_main:1})});draw()});
 };
 openEditor(null);
 draw().catch(x=>{$('#addrBookList').textContent=x.message});
}
function pendingPayment(o){return (o.payments||[]).find(p=>p.status==='pending')||null}
function displayStatusLabel(o){
 const pending=pendingPayment(o);
 if(o.status==='proof_uploaded'||(pending&&pending.kind==='initial'))return'Menunggu Verifikasi Pembayaran';
 if(pending&&pending.kind==='settlement')return'Menunggu Verifikasi Pelunasan';
 return statusLabel[o.status]||o.status;
}
function orderTab(o){
 if(o.status==='cancelled')return'dibatalkan';
 if(o.status==='completed')return'selesai';
 if(o.status==='shipped')return'dikirim';
 if(o.status==='proof_uploaded'||pendingPayment(o))return'menunggu-verifikasi';
 if(o.status==='awaiting_payment')return'belum-bayar';
 if(o.remaining>0&&['verified','processing','awaiting_settlement'].includes(o.status))return'menunggu-pelunasan';
 return'dikemas';
}
const ORDER_TABS=[['semua','Semua'],['belum-bayar','Belum Bayar'],['menunggu-verifikasi','Menunggu Verifikasi'],['menunggu-pelunasan','Menunggu Pelunasan'],['dikemas','Dikemas/Ditenun'],['dikirim','Dikirim'],['selesai','Selesai'],['dibatalkan','Dibatalkan']];
function estimateArrival(o){
 const base=o.po_estimate_date?new Date(o.po_estimate_date).getTime():new Date(o.created_at).getTime();
 const from=new Date(base+(o.shipping_eta_min||0)*864e5),to=new Date(base+(o.shipping_eta_max||0)*864e5);
 return fmtDay(from)+' – '+fmtDay(to);
}
function orderCard(o){
 const tab=orderTab(o);
 return`<div class="panel order-card">
 <div class="row-between"><div><span class="eyebrow">MERI SONGKET · ${esc(o.code)}</span>
 <div class="muted" style="margin-top:6px">${fmtDate(o.created_at)}</div></div>
 <span class="status ${['paid_in_full','completed'].includes(o.status)?'ok':o.status==='cancelled'?'bad':tab==='menunggu-verifikasi'?'wait':''}">${displayStatusLabel(o)}</span></div>
 ${o.items.map(i=>`<div class="co-item"><img src="${esc(i.image||'/img/foto1.png')}" alt="">
  <div><b>${esc(i.name)}</b><br><small class="muted">${i.type==='ready'?'Ready':'Pre-Order'} × ${i.qty}</small></div>
  <div class="co-item-price">${rp(i.price*i.qty)}</div></div>`).join('')}
 <div class="row-between" style="margin-top:12px"><span class="muted">${o.shipping_courier?esc(o.shipping_courier)+' '+esc(o.shipping_service||'')+' · estimasi tiba '+estimateArrival(o):'Estimasi tiba '+estimateArrival(o)}</span>
 <span>Total Pesanan: <b class="order-grand">${rp(o.grand_total||o.total)}</b></span></div>
 ${o.remaining>0?`<p>Sisa pelunasan <b>${rp(o.remaining)}</b>${o.settlement_deadline?' · batas '+fmtDay(o.settlement_deadline)+' ('+countdown(o.settlement_deadline)+')':''}</p>`:''}
 ${o.status==='awaiting_payment'?`<p class="muted">Bayar <b>${rp(o.initial_due)}</b> sebelum ${fmtDate(o.initial_deadline)} (${countdown(o.initial_deadline)})</p>`:''}
 ${tab==='menunggu-verifikasi'?`<p class="order-verify-note">Bukti ${pendingPayment(o)&&pendingPayment(o).kind==='settlement'?'pelunasan':'pembayaran'} sudah kami terima. Mohon tunggu admin memverifikasinya — Anda tidak perlu membayar lagi.</p>`:''}
 <div class="admin-actions" style="margin-top:14px">
  <button class="btn outline small" data-track="${o.id}">Lacak</button>
  <button class="btn small" data-order="${o.id}">${o.status==='awaiting_payment'?'Bayar Sekarang':tab==='menunggu-pelunasan'?'Lunasi Sekarang':'Detail Pesanan'}</button>
  ${o.status==='shipped'?`<button class="btn gold small" data-complete="${o.id}">Pesanan Selesai</button>`:''}
 </div></div>`;
}
let orderTabState='semua';
async function renderOrders(){if(user&&user.role==='admin'){adminTab='orders';location.hash='#admin-orders';return}
 if(!user){sessionStorage.setItem('meri_redirect','#orders');renderHome();openLoginDrawer();return}
 const d=await api('/api/orders');
 const counts={semua:d.orders.length};ORDER_TABS.forEach(([k])=>counts[k]=d.orders.filter(o=>orderTab(o)===k).length);counts.semua=d.orders.length;
 const list=orderTabState==='semua'?d.orders:d.orders.filter(o=>orderTab(o)===orderTabState);
 app.innerHTML=`<section class="page"><span class="eyebrow">Akun Saya</span><h1>Pesanan Saya</h1>
 <div class="order-tabs">${ORDER_TABS.map(([k,label])=>`<button class="order-tab ${orderTabState===k?'active':''}" data-order-tab="${k}">${label}${counts[k]?` (${counts[k]})`:''}</button>`).join('')}</div>
 ${list.length?list.map(orderCard).join(''):'<div class="panel">Tidak ada pesanan pada status ini. <a href="#koleksi"><b>Lihat koleksi</b></a></div>'}</section>`;
 document.querySelectorAll('[data-order-tab]').forEach(b=>b.onclick=()=>{orderTabState=b.dataset.orderTab;renderOrders()});
 document.querySelectorAll('[data-track]').forEach(b=>b.onclick=()=>showOrder(b.dataset.track,true));
 document.querySelectorAll('[data-complete]').forEach(b=>b.onclick=async()=>{
  if(!confirm('Tandai pesanan sudah diterima dan selesai?'))return;
  try{await api('/api/orders/'+b.dataset.complete+'/complete',{method:'POST',body:'{}'});toast('Pesanan selesai. Terima kasih!');renderOrders()}catch(x){toast(x.message)}});
}
function timelineSteps(o){
 const steps=['Pesanan Dibuat','Pembayaran Terverifikasi','Ditenun/Dikemas','Dikirim','Selesai'];
 let idx=0;
 if(['verified','processing','awaiting_settlement','paid_in_full','packing','shipped','completed'].includes(o.status))idx=1;
 if(['processing','awaiting_settlement','paid_in_full','packing','shipped','completed'].includes(o.status))idx=2;
 if(['shipped','completed'].includes(o.status))idx=3;
 if(o.status==='completed')idx=4;
 if(o.status==='cancelled')return`<div class="alert danger">Pesanan ini dibatalkan.</div>`;
 return`<div class="steps-timeline">${steps.map((x,i)=>`<div class="step-t ${i<=idx?'done':''}"><span class="step-dot">${i<idx?'✓':i+1}</span><small>${x}</small></div>`).join('')}</div>`;
}
function trackingTitle(o){
 const pending=pendingPayment(o);
 if(o.status==='cancelled')return'Pesanan Dibatalkan';
 if(o.status==='completed')return'Pesanan Tiba';
 if(o.status==='shipped')return'Sedang Dikirim';
 if(o.status==='packing')return'Sedang Dikemas';
 if(o.status==='proof_uploaded'||pending)return'Menunggu Verifikasi';
 if(o.status==='awaiting_payment')return'Belum Bayar';
 if(o.remaining>0&&['verified','processing','awaiting_settlement'].includes(o.status))return o.status==='processing'?'Sedang Ditenun':'Menunggu Pelunasan';
 if(['processing','paid_in_full'].includes(o.status))return'Sedang Ditenun';
 return displayStatusLabel(o);
}
function renderTracking(o){
 const pending=pendingPayment(o),isAdmin=user&&user.role==='admin';
 const history=[...(o.history||[])].reverse();
 const courier=o.shipping_courier?esc(o.shipping_courier)+(o.shipping_service?' · '+esc(o.shipping_service):''):'Ekspedisi belum ditentukan';
 openModal(`<div class="tracking-view">
 <span class="eyebrow">Lacak Pesanan · ${esc(o.code)}</span>
 <h2 class="tracking-title">${trackingTitle(o)}</h2>
 <span class="status ${o.status==='completed'?'ok':o.status==='cancelled'?'bad':pending||o.status==='proof_uploaded'?'wait':''}">${displayStatusLabel(o)}</span>
 ${o.status!=='cancelled'?`<div class="tracking-eta"><span>${o.status==='completed'?'Status akhir':'Estimasi tiba'}</span><b>${o.status==='completed'?'Pesanan selesai':estimateArrival(o)}</b></div>`:''}
 <div class="tracking-steps">${timelineSteps(o)}</div>
 ${pending||o.status==='proof_uploaded'?`<div class="alert tracking-alert"><b>Bukti ${pending&&pending.kind==='settlement'?'pelunasan':'pembayaran'} sudah diterima.</b> Admin sedang memverifikasinya, Anda tidak perlu membayar lagi.</div>`:''}
 ${o.status==='awaiting_payment'&&!isAdmin?`<div class="alert tracking-alert"><b>Pesanan belum dibayar.</b> Bayar ${rp(o.initial_due)} sebelum ${fmtDate(o.initial_deadline)} (${countdown(o.initial_deadline)}).</div>`:''}
 <div class="tracking-courier">
  <div class="tracking-courier-main"><span class="tracking-label">Ekspedisi</span><b>${courier}</b>
  ${o.tracking_number?`<div class="tracking-resi"><span>${esc(o.tracking_number)}</span><button type="button" class="btn outline small" id="copyResiBtn">Salin Resi</button></div>`:'<small class="muted">Nomor resi muncul setelah admin mengirim pesanan.</small>'}</div>
  <button type="button" class="btn outline small" id="trackDetailBtn">Rincian Pesanan</button>
 </div>
 ${o.shipment_proof_path?`<div class="tracking-proof"><b>Bukti paket diterima ekspedisi</b><a href="${esc(o.shipment_proof_path)}" target="_blank" rel="noopener"><img class="proof-img" src="${esc(o.shipment_proof_path)}" alt="Screenshot bukti paket diterima ekspedisi"></a></div>`:''}
 ${o.delivery_proof_path?`<div class="tracking-proof"><b>Bukti paket sudah diterima</b><a href="${esc(o.delivery_proof_path)}" target="_blank" rel="noopener"><img class="proof-img" src="${esc(o.delivery_proof_path)}" alt="Screenshot bukti paket sudah diterima"></a></div>`:''}
 <h3 class="tracking-history-title">Riwayat Pesanan</h3>
 <div class="tracking-history">${history.length?history.map((h,i)=>`<div class="tracking-event ${i===0?'latest':''}"><time>${fmtDate(h.at)}</time><span class="tracking-dot"></span><p>${esc(h.event)}</p></div>`).join(''):'<p class="muted">Belum ada riwayat status.</p>'}</div>
 <div class="admin-actions tracking-actions">
  ${o.status==='awaiting_payment'&&!isAdmin?'<button class="btn gold" id="trackPayBtn">Bayar Sekarang</button>':''}
  ${o.status==='shipped'&&!isAdmin?'<button class="btn gold" id="trackCompleteBtn">Pesanan Selesai — Sudah Diterima</button>':''}
 </div></div>`);
 $('#trackDetailBtn').onclick=()=>showOrder(o.id,false);
 const pay=$('#trackPayBtn');if(pay)pay.onclick=()=>showOrder(o.id,false);
 const copy=$('#copyResiBtn');if(copy)copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(o.tracking_number);toast('Nomor resi tersalin')}
  catch{const ta=document.createElement('textarea');ta.value=o.tracking_number;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();toast('Nomor resi tersalin')}};
 const complete=$('#trackCompleteBtn');if(complete)complete.onclick=async()=>{
  if(!confirm('Tandai pesanan sudah diterima dan selesai?'))return;
  try{await api('/api/orders/'+o.id+'/complete',{method:'POST',body:'{}'});toast('Pesanan selesai. Terima kasih!');closeModal();route()}catch(x){toast(x.message)}};
}

function midtransAttemptHtml(a){
 if(!a)return'';
 const statusText={pending:'Menunggu pembayaran',paid:'Sudah dibayar',expired:'Kedaluwarsa',failed:'Gagal',refunded:'Dikembalikan'}[a.status]||a.status;
 return `<div class="midtrans-attempt">
  <p><b>${a.method==='qris'?'QRIS Midtrans':'Virtual Account '+esc((a.bank||'').toUpperCase())}</b> · <span class="status ${a.status==='paid'?'ok':a.status==='pending'?'wait':'bad'}">${statusText}</span></p>
  ${a.method==='va'&&a.va_number?`<p class="muted">Nomor Virtual Account</p><p class="va-number">${esc(a.va_number)}</p><button type="button" class="btn outline small" data-copy="${esc(a.va_number)}">Salin Nomor VA</button>`:''}
  ${a.method==='qris'&&a.qr_url?`<img class="qris" src="${esc(a.qr_url)}" alt="QRIS Midtrans"><p class="muted">Pindai QRIS ini dengan aplikasi pembayaran Anda.</p>`:''}
  ${a.method==='qris'&&!a.qr_url&&a.qr_string?`<p class="muted">Kode QRIS</p><p class="va-number va-number-small">${esc(a.qr_string)}</p><button type="button" class="btn outline small" data-copy="${esc(a.qr_string)}">Salin Kode QRIS</button>`:''}
  <p>Nominal: <b>${rp(a.amount)}</b>${a.expiry_time?'<br><span class="muted">Bayar sebelum '+fmtDate(a.expiry_time)+' ('+countdown(a.expiry_time)+')</span>':''}</p>
  ${a.status==='pending'?`<button type="button" class="btn outline small" data-midtrans-check="${a.id}">Cek Status Pembayaran</button>`:''}
 </div>`;
}
function midtransPanel(o,stage,amount){
 const existing=(o.payment_attempts||[]).find(a=>a.stage===stage&&a.status==='pending');
 return `<h3 style="margin-top:26px">Pembayaran Midtrans</h3>
 <div class="midtrans-box" id="midtransBox">
  <p class="muted">Nominal sudah terisi otomatis sesuai tagihan. Status pesanan berubah setelah pembayaran terkonfirmasi.</p>
  <div class="midtrans-methods">
   <label><input type="radio" name="midtransMethod" value="va" checked> Virtual Account</label>
   <label><input type="radio" name="midtransMethod" value="qris"> QRIS</label>
  </div>
  <label id="midtransBankWrap">Pilih Bank
   <select class="field" id="midtransBank">
    <option value="bca">BCA</option><option value="bni">BNI</option><option value="bri">BRI</option>
    <option value="permata">Permata</option><option value="mandiri">Mandiri</option>
   </select></label>
  <p>Nominal yang dibayar: <b>${rp(amount)}</b></p>
  <button type="button" class="btn gold" id="midtransChargeBtn">Buat Tagihan Midtrans</button>
  <div id="midtransResult">${existing?midtransAttemptHtml(existing):''}</div>
 </div>`;
}
async function showOrder(id,trackOnly){const {order:o}=await api('/api/orders/'+id);
 if(trackOnly){renderTracking(o);return}
 const pending=pendingPayment(o);
 const canInitial=o.status==='awaiting_payment',canSettle=o.remaining>0&&!pending&&['processing','awaiting_settlement','verified','packing'].includes(o.status);
 const isAdmin=user&&user.role==='admin';
 const reviewed=new Set((o.reviews||[]).map(r=>r.product_id));
 openModal(`<span class="eyebrow">${esc(o.code)}</span><h2 style="font-size:42px;font-weight:300">Detail Pesanan</h2>
 <span class="status ${pending||o.status==='proof_uploaded'?'wait':''}">${displayStatusLabel(o)}</span>
 <div style="margin:26px 0">${timelineSteps(o)}</div>
 <div class="two">
 <div>
  <h3>Alamat Pengiriman</h3>
  <p><b>${esc(o.customer_name||'')}</b> · ${esc(o.customer_phone||'')}<br>${esc(o.customer_address||'-')}${o.ship_note?'<br><span class="muted">Patokan: '+esc(o.ship_note)+'</span>':''}</p>
  <h3>Pengiriman</h3>
  <p>${o.shipping_courier?esc(o.shipping_courier)+' — '+esc(o.shipping_service||''):'Belum dipilih'}<br>
  <span class="muted">Estimasi tiba: ${estimateArrival(o)}</span><br>
  ${o.tracking_number?('Nomor Resi: <b class="resi">'+esc(o.tracking_number)+'</b>'):'<span class="muted">Nomor resi akan muncul setelah admin mengirim pesanan.</span>'}</p>
  ${o.shipment_proof_path?`<p><b>Bukti paket diterima ekspedisi</b><br><a href="${esc(o.shipment_proof_path)}" target="_blank" rel="noopener"><img class="proof-img" src="${esc(o.shipment_proof_path)}" alt="Screenshot bukti paket diterima ekspedisi"></a></p>`:''}
  ${o.delivery_proof_path?`<p><b>Bukti paket sudah diterima</b><br><a href="${esc(o.delivery_proof_path)}" target="_blank" rel="noopener"><img class="proof-img" src="${esc(o.delivery_proof_path)}" alt="Screenshot bukti paket sudah diterima"></a></p>`:''}
  <h3>Produk</h3>
  ${o.items.map(i=>`<div class="co-item"><img src="${esc(i.image||'/img/detail-songket-emas.png')}" alt="">
   <div><b>${esc(i.name)}</b><br><small class="muted">${i.type==='ready'?'Ready':'Pre-Order estimasi '+i.po_days+' hari'} × ${i.qty}</small></div>
   <div class="co-item-price">${rp(i.price*i.qty)}</div></div>
   ${i.design&&typeof studioProductionHTML==='function'?studioProductionHTML(i,isAdmin):''}`).join('')}
  ${o.note?`<p class="muted">Pesan untuk penjual: ${esc(o.note)}</p>`:''}
  ${o.status==='shipped'&&!isAdmin?'<button class="btn gold" id="completeOrderBtn" style="margin-top:14px">Pesanan Selesai — Sudah Diterima</button>':''}
  ${o.status==='completed'&&!isAdmin?`<h3 style="margin-top:26px">Beri Penilaian</h3>
   ${o.items.filter(i=>i.product_id&&!reviewed.has(i.product_id)).map(i=>`<form class="form review-form" data-review-product="${i.product_id}">
    <b>${esc(i.name)}</b>
    <div class="stars">${[5,4,3,2,1].map(n=>`<label><input type="radio" name="rating" value="${n}" ${n===5?'checked':''}> ${'★'.repeat(n)}</label>`).join('')}</div>
    <textarea class="field" name="comment" rows="2" placeholder="Ceritakan pengalaman Anda (opsional)"></textarea>
    <label>Foto produk diterima (opsional)<input class="field" type="file" name="photo" accept="image/png,image/jpeg,image/webp"></label>
    <button class="btn small">Kirim Penilaian</button></form>`).join('')||'<p class="muted">Semua produk sudah dinilai. Terima kasih!</p>'}`:''}
 </div>
 <div>
  <h3>Rincian Pembayaran</h3>
  <div class="summary">
   <div class="row"><span>Subtotal Produk</span><b>${rp(o.total)}</b></div>
   ${o.ready_total?`<div class="row"><span>· Ready dibayar penuh</span><span>${rp(o.ready_total)}</span></div>`:''}
   ${o.po_total?`<div class="row"><span>· Pre-Order</span><span>${rp(o.po_total)}</span></div>
   <div class="row"><span>· DP PO</span><span>${rp(o.dp_amount)}</span></div>`:''}
   <div class="row"><span>Ongkos Kirim</span><b>${o.shipping_cost?rp(o.shipping_cost):'GRATIS'}</b></div>
   ${o.discount_amount?`<div class="row"><span>Diskon Voucher ${esc(o.voucher_code||'')}</span><b>−${rp(o.discount_amount)}</b></div>`:''}
   <div class="row total"><span>Total Keseluruhan</span><span>${rp(o.grand_total||o.total)}</span></div>
   <div class="row"><span>Dibayar Sekarang (awal)</span><b>${rp(o.initial_due)}</b></div>
   <div class="row total"><span>Sisa Pelunasan</span><span>${rp(o.remaining)}</span></div>
  </div>
  <p class="muted">Batas pembayaran: ${fmtDate(o.initial_deadline)} (${countdown(o.initial_deadline)})<br>
  ${o.po_estimate_date?'Estimasi PO selesai: '+fmtDay(o.po_estimate_date)+'<br>':''}
  ${o.settlement_deadline?'Batas pelunasan: '+fmtDay(o.settlement_deadline)+' ('+countdown(o.settlement_deadline)+')':''}</p>
  <button class="btn outline small" id="invoiceBtn">Cetak Invoice</button>
  ${canInitial&&!isAdmin?'<button class="btn outline small" id="cancelOrder">Batalkan Pesanan</button>':''}
  ${!isAdmin&&(canInitial||canSettle)?(settings.midtrans_enabled?midtransPanel(o,canInitial?'initial':'settlement',canInitial?o.initial_due:o.remaining):`<h3 style="margin-top:26px">Pembayaran Midtrans</h3><div class="alert danger">Pembayaran sedang disiapkan. Tagihan Virtual Account / QRIS Midtrans akan tampil di halaman ini setelah pembayaran aktif.</div>`):''}
  ${!isAdmin&&pending?`<h3 style="margin-top:26px">Pembayaran</h3><div class="alert"><b>Bukti ${pending.kind==='settlement'?'pelunasan':'pembayaran'} sudah diterima</b> dan sedang menunggu verifikasi admin. Anda tidak perlu membayar lagi.</div>`:''}
  ${isAdmin?(()=>{const boleh=o.status==='shipped';const dis=boleh?'':' disabled';
   const langkah={'awaiting_payment':'Pembayaran customer belum masuk. Tunggu bukti pembayaran, lalu verifikasi dulu.','proof_uploaded':'Pembayaran masih menunggu verifikasi. Verifikasi pembayaran dulu, lalu proses, kemas, dan kirim dengan resi.','verified':'DP sudah terverifikasi, tetapi pesanan belum lunas. Selesaikan pelunasan, lalu kemas dan kirim dengan resi.','processing':'Pesanan masih diproses/ditenun dan belum lunas. Selesaikan pelunasan, lalu kemas dan kirim dengan resi.','awaiting_settlement':'Pesanan menunggu pelunasan. Verifikasi pelunasan sampai lunas, lalu kemas dan kirim dengan resi.','paid_in_full':'Pesanan sudah lunas, tetapi belum dikirim. Kemas pesanan, lalu kirim dan isi nomor resi dulu.','packing':'Pesanan sedang dikemas, tetapi belum dikirim. Kirim paket dan isi nomor resi dulu.','completed':'Pesanan sudah selesai, bukti ekspedisi tidak perlu diunggah lagi.','cancelled':'Pesanan sudah dibatalkan.'}[o.status]||'Pesanan belum dikirim.';
   return `<h3 style="margin-top:26px">Bukti dari Aplikasi Ekspedisi</h3>
  <p class="muted">Unggah screenshot aplikasi ekspedisi untuk memastikan paket sudah diterima ekspedisi / sudah diterima customer. Gambar tampil di lacak pesanan customer.</p>
  ${boleh?'':`<div class="alert" style="margin-bottom:14px"><b>Belum bisa diunggah.</b> ${langkah}</div>`}
  <form class="form" id="proofExpedition"><label>Screenshot Paket Diterima Ekspedisi<input class="field" type="file" name="proof" accept="image/png,image/jpeg,image/webp" required${dis}></label>
  <button class="btn outline small"${dis}>Unggah Bukti Diterima Ekspedisi</button></form>
  <form class="form" id="proofReceived" style="margin-top:16px"><label>Screenshot Paket Sudah Diterima Customer<input class="field" type="file" name="proof" accept="image/png,image/jpeg,image/webp" required${dis}></label>
  <button class="btn gold small"${dis}>Unggah &amp; Tandai Selesai</button></form>`})():''}
  <h3 style="margin-top:26px">Riwayat Pembayaran</h3>
  ${o.payments.length?o.payments.map(p=>`<p>${p.kind==='initial'?'Pembayaran awal':'Pelunasan'} · ${rp(p.amount)} · <span class="status ${p.status==='verified'?'ok':p.status==='rejected'?'bad':''}">${p.status==='pending'?'Menunggu verifikasi':p.status==='verified'?'Terverifikasi':'Ditolak'}</span>${p.proof_path?'<br><a href="'+esc(p.proof_path)+'" target="_blank" rel="noopener">Lihat bukti</a>':''}${p.note?' · '+esc(p.note):''}</p>`).join(''):'<p class="muted">Belum ada pembayaran tercatat.</p>'}
 </div></div>
 <h3>Riwayat Status</h3><div class="timeline">${o.history.map(h=>`<div><b>${esc(h.event)}</b><br><small>${fmtDate(h.at)}</small></div>`).join('')}</div>`);
 if(!isAdmin&&(canInitial||canSettle)&&settings.midtrans_enabled){
  const stage=canInitial?'initial':'settlement';
  const bankWrap=$('#midtransBankWrap');
  document.querySelectorAll('input[name="midtransMethod"]').forEach(r=>r.onchange=()=>{
   if(r.checked&&bankWrap)bankWrap.style.display=r.value==='va'?'':'none';});
  const wireAttemptButtons=()=>{
   document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{
    try{await navigator.clipboard.writeText(b.dataset.copy);toast('Tersalin')}catch{toast(b.dataset.copy)}});
   document.querySelectorAll('[data-midtrans-check]').forEach(b=>b.onclick=async()=>{
    try{const d=await api('/api/orders/'+o.id+'/midtrans/check',{method:'POST',body:JSON.stringify({attempt_id:Number(b.dataset.midtransCheck)})});
     if(d.attempt&&d.attempt.status==='paid'){toast('Pembayaran terkonfirmasi');showOrder(o.id);loadNotifBadge()}
     else{toast('Pembayaran belum diterima');$('#midtransResult').innerHTML=midtransAttemptHtml(d.attempt);wireAttemptButtons()}}
    catch(x){toast(x.message)}});};
  wireAttemptButtons();
  $('#midtransChargeBtn').onclick=async()=>{
   const method=document.querySelector('input[name="midtransMethod"]:checked').value;
   try{const d=await api('/api/orders/'+o.id+'/midtrans/charge',{method:'POST',
     body:JSON.stringify({stage,method,bank:$('#midtransBank').value})});
    $('#midtransResult').innerHTML=midtransAttemptHtml(d.attempt);wireAttemptButtons();
    toast('Tagihan Midtrans dibuat')}catch(x){toast(x.message)}};
 }
 if(canInitial&&!isAdmin)$('#cancelOrder').onclick=async()=>{if(confirm('Batalkan pesanan ini?')){await api('/api/orders/'+o.id+'/cancel',{method:'POST',body:'{}'});closeModal();route()}};
 const cb=$('#completeOrderBtn');if(cb)cb.onclick=async()=>{if(!confirm('Tandai pesanan sudah diterima dan selesai?'))return;
  try{await api('/api/orders/'+o.id+'/complete',{method:'POST',body:'{}'});toast('Pesanan selesai. Terima kasih!');closeModal();route()}catch(x){toast(x.message)}};
 document.querySelectorAll('.review-form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();
  const fd=new FormData(f);
  fd.append('product_id',f.dataset.reviewProduct);
  try{await api('/api/orders/'+o.id+'/reviews',{method:'POST',body:fd});
   toast('Penilaian terkirim. Terima kasih!');showOrder(o.id)}catch(x){toast(x.message)}});
 if(isAdmin){
  const upProof=async(form,kind)=>{const fd=new FormData(form);fd.append('kind',kind);
   await api('/api/admin/orders/'+o.id+'/shipment-proof',{method:'POST',body:fd});
   toast('Screenshot bukti pengiriman tersimpan');showOrder(o.id);loadNotifBadge()};
  $('#proofExpedition').onsubmit=async e=>{e.preventDefault();try{await upProof(e.target,'expedition')}catch(x){toast(x.message)}};
  $('#proofReceived').onsubmit=async e=>{e.preventDefault();try{await upProof(e.target,'received')}catch(x){toast(x.message)}};
 }
 $('#invoiceBtn').onclick=()=>printInvoice(o);
}

function printInvoice(o){let el=$('#printArea');if(!el){el=document.createElement('div');el.id='printArea';document.body.appendChild(el)}
 el.innerHTML=`<div class="invoice"><h1>MERI SONGKET</h1><h2>Invoice ${esc(o.code)}</h2><p>${esc(o.customer_name)} · ${esc(o.customer_phone)}<br>${esc(o.customer_address)}</p>
 <table class="table"><tr><th>Produk</th><th>Qty</th><th>Harga</th><th>Subtotal</th></tr>${o.items.map(i=>`<tr><td>${esc(i.name)} (${i.type})${i.design?'<br><small>Studio Motif'+(i.design.type?' · '+(i.design.type==='balapak'?'Balapak Penuh':'Motif Tabur'):'')+' · makau '+esc(i.design.makau)+' · '+[...Object.values(i.design.zones||{}),...(i.design.body_rows||[])].filter(Boolean).map(z=>esc(z.motif_name)).join(', ')+'</small>':''}</td><td>${i.qty}</td><td>${rp(i.price)}</td><td>${rp(i.price*i.qty)}</td></tr>`).join('')}</table>
 <p>Subtotal: <b>${rp(o.total)}</b><br>Ongkos kirim (${esc(o.shipping_courier||'-')} ${esc(o.shipping_service||'')}): ${rp(o.shipping_cost||0)}<br>${o.discount_amount?'Diskon voucher '+esc(o.voucher_code||'')+': −'+rp(o.discount_amount)+'<br>':''}Total keseluruhan: <b>${rp(o.grand_total||o.total)}</b><br>DP PO: ${rp(o.dp_amount)}<br>Sisa pelunasan: ${rp(o.remaining)}<br>Status: ${statusLabel[o.status]}<br>${o.tracking_number?'Nomor resi: '+esc(o.tracking_number)+'<br>':''}Batas pelunasan: ${fmtDay(o.settlement_deadline)}</p></div>`;window.print()}
async function renderWishlist(){if(user&&user.role==='admin'){location.hash='#admin';return}if(!user){sessionStorage.setItem('meri_redirect','#wishlist');renderHome();openLoginDrawer();return}const d=await api('/api/wishlist');app.innerHTML=`<section class="section"><span class="eyebrow">Wishlist</span><h2>Simpanan Anda</h2><div class="grid">${d.products.length?d.products.map(productCard).join(''):'<p class="muted">Wishlist kosong.</p>'}</div></section>`}

let adminTab='stats';
const adminTabs=[
 ['stats','Ringkasan','Gambaran toko hari ini: omzet, pesanan, dan PO yang mendekati batas pelunasan.'],
 ['orders','Pesanan','Semua pesanan customer. Buka detail atau majukan status pesanan dari sini.'],
 ['verify','Verifikasi Pembayaran','Bukti transfer yang menunggu pemeriksaan. Setujui atau tolak dengan alasan.'],
 ['products','Produk','Tambah, ubah, dan nonaktifkan produk Ready maupun Pre-Order.'],
 ['studio','Studio Motif','Perpustakaan motif, harga dasar dan benang makau, templat siap pakai, dan statistik motif terlaris dari pesanan desain.'],
 ['users','Pengguna','Daftar customer yang terdaftar di marketplace.'],
 ['shipping','Ekspedisi & Ongkir','Layanan ekspedisi dan tarif ongkir per kg per zona tujuan. Tarif awal adalah estimasi, sesuaikan dengan tarif sebenarnya.'],
 ['vouchers','Kupon & Voucher','Kode kupon diskon dan gratis ongkir. Kupon bertanda CONTOH masih nonaktif sampai Anda mengaktifkannya.'],
 ['promo','Promo & Flash Sale','Banner pengumuman promo dan sesi flash sale dengan harga coret, kuota, dan hitung mundur.'],
 ['reviews','Ulasan Customer','Penilaian dari pesanan selesai. Balas ulasan, ubah atau hapus balasan, dan sembunyikan ulasan yang tidak pantas.'],
 ['settings','Pengaturan Pembayaran & Batas Waktu','Status payment gateway Midtrans dan aturan batas pembayaran toko.'],
 ['notifications','Notifikasi','Kabar terbaru untuk admin: pesanan dan bukti pembayaran masuk.']
];
function statusBadge(input){
 const o=input&&typeof input==='object'?input:null,st=o?o.status:input;
 const cls=['paid_in_full','completed','verified'].includes(st)?'ok'
  :st==='cancelled'?'bad'
  :['awaiting_payment','proof_uploaded','awaiting_settlement'].includes(st)||(o&&pendingPayment(o))?'wait'
  :['processing','shipped'].includes(st)?'info':'neutral';
 return `<span class="badge-status ${cls}">${o?displayStatusLabel(o):(statusLabel[st]||st)}</span>`;
}
function adminShell(content,pendingCount){
 const cur=adminTabs.find(t=>t[0]===adminTab)||adminTabs[0];
 return `<section class="admin-shell">
 <aside class="admin-sidebar">
  <div class="as-title">Panel Admin</div>
  <div class="as-name">${esc(user.name)}<br><small class="muted">${esc(user.email)}</small></div>
  <nav>${adminTabs.map(t=>`<a href="#${t[0]==='stats'?'admin':'admin-'+t[0]}" class="${adminTab===t[0]?'active':''}"><span>${t[1]}</span>${t[0]==='verify'&&pendingCount?`<span class="as-count">${pendingCount}</span>`:''}</a>`).join('')}</nav>
  <div class="as-foot">
   <a class="btn outline small" href="#akun">Akun &amp; Password</a>
   <button class="btn danger small" id="adminLogout">Keluar</button>
  </div>
 </aside>
 <div class="admin-main">
  <div class="admin-crumb">Admin / ${cur[1]}</div>
  <h1>${cur[1]}</h1>
  <p class="admin-desc">${cur[2]}</p>
  <div id="adminBody">${content}</div>
 </div></section>`;
}
async function renderAdmin(){
 if(!user){renderHome();openLoginDrawer();toast('Masuk sebagai admin untuk membuka panel admin');return}
 if(user.role!=='admin'){app.innerHTML='<section class="page"><h1>Khusus Admin</h1><p class="muted">Akun customer tidak dapat membuka panel admin.</p><a class="btn" href="#home">Kembali ke Beranda</a></section>';return}
 // pending verification count for sidebar badge
 let pendingCount=0,ordersCache=null;
 try{const d=await api('/api/orders');ordersCache=d.orders;
  pendingCount=d.orders.reduce((a,o)=>a+o.payments.filter(p=>p.status==='pending').length,0)}catch{}
 app.innerHTML=adminShell('Memuat...',pendingCount);
 const lo=$('#adminLogout');if(lo)lo.onclick=doLogout;
 const body=$('#adminBody');
 const orderActions=o=>`
  ${o.status==='verified'?`<button class="btn small" data-order-status="${o.id}|processing">Mulai Ditenun / Diproses</button>`:''}
  ${o.status==='processing'&&o.remaining>0?`<button class="btn small" data-order-status="${o.id}|awaiting_settlement">Minta Pelunasan</button>`:''}
  ${o.status==='processing'&&o.remaining<=0?`<button class="btn small" data-order-status="${o.id}|packing">Kemas Pesanan</button>`:''}
  ${o.status==='paid_in_full'?`<button class="btn small" data-order-status="${o.id}|packing">Kemas Pesanan</button>
   <button class="btn outline small" data-order-status="${o.id}|processing">Mulai Ditenun Dulu</button>`:''}
  ${o.status==='packing'?`<button class="btn gold small" data-ship="${o.id}">Kirim Pesanan</button>`:''}
  ${o.status==='shipped'?`<button class="btn small" data-order-status="${o.id}|completed">Tandai Selesai</button>`:''}
  <button class="btn outline small" data-admin-order="${o.id}">Detail</button>`;
 const wireOrderButtons=()=>{
  document.querySelectorAll('[data-verify]').forEach(b=>b.onclick=async()=>{await api('/api/admin/payments/'+b.dataset.verify+'/verify',{method:'POST',body:JSON.stringify({note:'Terverifikasi admin'})});toast('Pembayaran terverifikasi');renderAdmin()});
  document.querySelectorAll('[data-reject]').forEach(b=>b.onclick=async()=>{const note=prompt('Alasan penolakan bukti:');if(note===null)return;await api('/api/admin/payments/'+b.dataset.reject+'/reject',{method:'POST',body:JSON.stringify({note})});toast('Bukti ditolak, customer dapat mengunggah ulang');renderAdmin()});
  document.querySelectorAll('[data-order-status]').forEach(b=>b.onclick=async()=>{const[id,st]=b.dataset.orderStatus.split('|');try{await api('/api/admin/orders/'+id+'/status',{method:'POST',body:JSON.stringify({status:st})});toast('Status pesanan diperbarui');renderAdmin()}catch(x){toast(x.message)}});
  document.querySelectorAll('[data-admin-order]').forEach(b=>b.onclick=()=>showOrder(b.dataset.adminOrder));
  document.querySelectorAll('[data-ship]').forEach(b=>b.onclick=()=>{
   const o=(ordersCache||[]).find(x=>x.id==b.dataset.ship);
   openModal(`<span class="eyebrow">${esc(o?o.code:'')}</span><h2 style="font-size:38px;font-weight:300">Kirim Pesanan</h2>
   <p class="muted">Kirim paket lewat ekspedisi pilihan customer, lalu isi nomor resinya di sini. Customer akan melihat resi ini di halaman lacak pesanan.</p>
   <form class="form" id="shipForm">
    <label>Ekspedisi<select class="field" name="courier">
     ${['JNE','J&T Express','SiCepat','AnterAja','Pos Indonesia','GoSend / Grab','Lainnya'].map(c=>`<option ${o&&o.shipping_courier===c?'selected':''}>${c}</option>`).join('')}
    </select></label>
    <label>Nomor Resi *<input class="field" name="tracking_number" required placeholder="Nomor resi dari ekspedisi"></label>
    <button class="btn gold">Tandai Dikirim</button></form>`);
   $('#shipForm').onsubmit=async e=>{e.preventDefault();
    const fd=new FormData(e.target);
    try{await api('/api/admin/orders/'+b.dataset.ship+'/status',{method:'POST',body:JSON.stringify({status:'shipped',courier:fd.get('courier'),tracking_number:fd.get('tracking_number')})});
     toast('Pesanan ditandai dikirim');closeModal();renderAdmin()}catch(x){toast(x.message)}};
  });
 };
 if(adminTab==='stats'){
  const s=await api('/api/admin/stats');
  body.innerHTML=`
  <div class="admin-kpis">
   <div class="admin-kpi"><span>Omzet Terverifikasi</span><b>${rp(s.revenue)}</b><small>Dari pembayaran yang sudah Anda setujui</small></div>
   <div class="admin-kpi"><span>Total Pesanan</span><b>${s.orders}</b><small>${pendingCount} bukti menunggu verifikasi</small></div>
   <div class="admin-kpi"><span>Produk</span><b>${s.products}</b><small>Ready &amp; Pre-Order</small></div>
   <div class="admin-kpi"><span>Customer</span><b>${s.users}</b><small>Akun terdaftar</small></div>
  </div>
  ${pendingCount?`<div class="alert" style="margin-bottom:22px">Ada <b>${pendingCount} bukti pembayaran</b> menunggu verifikasi. <a class="text-link" href="#admin-verify">Periksa sekarang</a></div>`:''}
  <div class="two">
   <div class="admin-card"><h2>Pesanan per Status</h2><p class="card-desc">Sebaran pesanan menurut tahapnya saat ini.</p>
   ${s.by_status.length?s.by_status.map(x=>`<div class="row-between" style="padding:10px 0;border-bottom:1px solid var(--cream-2)"><span>${statusBadge(x.status)}</span><b>${x.c}</b></div>`).join(''):'<p class="muted">Belum ada pesanan.</p>'}</div>
   <div class="admin-card"><h2>PO Mendekati Batas Pelunasan</h2><p class="card-desc">Pesanan PO yang batas pelunasannya dalam 7 hari atau sudah lewat.</p>
   ${s.near_settlement.length?s.near_settlement.map(o=>`<div class="row-between" style="padding:10px 0;border-bottom:1px solid var(--cream-2)"><span><b>${esc(o.code)}</b><br><small>Sisa ${rp(o.remaining)} · batas ${fmtDay(o.settlement_deadline)} (${countdown(o.settlement_deadline)})</small></span><button class="btn outline small" data-admin-order="${o.id}">Kelola</button></div>`).join(''):'<p class="muted">Tidak ada PO yang mendekati batas dalam 7 hari.</p>'}</div>
  </div>`;
 }
 if(adminTab==='verify'){
  const items=[];
  (ordersCache||[]).forEach(o=>o.payments.filter(p=>p.status==='pending').forEach(p=>items.push({o,p})));
  body.innerHTML=items.length?items.map(({o,p})=>`
   <div class="verify-item">
    <a href="${esc(p.proof_path)}" target="_blank" rel="noopener"><img src="${esc(p.proof_path)}" alt="Bukti transfer ${esc(o.code)}"></a>
    <div><b>${esc(o.code)}</b> · ${esc(o.user?.name||'')} (${esc(o.user?.email||'')})<br>
    ${p.kind==='initial'?'Pembayaran awal':'Pelunasan'} sebesar <b>${rp(p.amount)}</b><br>
    <small class="muted">Diunggah ${fmtDate(p.created_at)} · Total pesanan ${rp(o.total)} · Sisa ${rp(o.remaining)}</small><br>
    <a class="text-link" href="${esc(p.proof_path)}" target="_blank" rel="noopener">Lihat bukti ukuran penuh</a></div>
    <div class="admin-actions">
     <button class="btn gold small" data-verify="${p.id}">Setujui</button>
     <button class="btn danger small" data-reject="${p.id}">Tolak</button>
     <button class="btn outline small" data-admin-order="${o.id}">Detail Pesanan</button>
    </div>
   </div>`).join('')
  :'<div class="empty-admin">Tidak ada bukti pembayaran yang menunggu verifikasi. Semua sudah bersih.</div>';
 }
 if(adminTab==='orders'){
  const orders=ordersCache||[];
  body.innerHTML=`
  <div class="admin-card">
   <div class="admin-toolbar">
    <input class="field" id="orderSearch" placeholder="Cari kode pesanan atau nama customer">
    <select class="field" id="orderStatusFilter">
     <option value="">Semua status</option>
     ${Object.entries(statusLabel).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}
    </select>
   </div>
   <div id="orderTableWrap"></div>
  </div>`;
  const draw=()=>{
   const q=($('#orderSearch').value||'').toLowerCase(),st=$('#orderStatusFilter').value;
   const list=orders.filter(o=>(!st||o.status===st)&&(!q||(o.code+' '+(o.user?.name||'')+' '+(o.user?.email||'')).toLowerCase().includes(q)));
   $('#orderTableWrap').innerHTML=list.length?`<table class="admin-table">
    <tr><th>Pesanan</th><th>Customer</th><th>Total / Sisa</th><th>Status</th><th>Aksi</th></tr>
    ${list.map(o=>`<tr>
     <td><b>${esc(o.code)}</b><br><small>${fmtDate(o.created_at)}<br>${o.items.map(i=>esc(i.name)+' × '+i.qty).join(', ')}</small></td>
     <td>${esc(o.user?.name||'')}<br><small>${esc(o.user?.email||'')}</small></td>
     <td>${rp(o.grand_total||o.total)}<br><small>Ongkir ${rp(o.shipping_cost||0)}${o.tracking_number?'<br>Resi '+esc(o.tracking_number):''}<br>Sisa ${rp(o.remaining)}${o.settlement_deadline?'<br>Batas pelunasan '+fmtDay(o.settlement_deadline):''}</small></td>
     <td>${statusBadge(o)}${o.payments.some(p=>p.status==='pending')?'<br><small><a class="text-link" href="#admin-verify">Ada bukti menunggu</a></small>':''}</td>
     <td><div class="admin-actions">${orderActions(o)}</div></td></tr>`).join('')}
   </table>`:'<div class="empty-admin">Tidak ada pesanan yang cocok.</div>';
   wireOrderButtons();
  };
  $('#orderSearch').oninput=draw;$('#orderStatusFilter').onchange=draw;draw();
 }
 if(adminTab==='products'){
  const d=await api('/api/admin/products');
  body.innerHTML=`
  <div class="admin-card"><h2 id="productFormTitle">Tambah Produk</h2>
  <p class="card-desc">Isi data produk Ready atau Pre-Order. Untuk mengubah produk yang sudah ada, klik tombol Edit pada tabel di bawah.</p>
  <form class="form" id="productForm">
   <input type="hidden" name="id">
   <div class="two"><label>Nama Produk*<input class="field" name="name" required></label>
   <label>Kategori*<input class="field" name="category" required placeholder="Mis. Koleksi Klasik"></label></div>
   <label>Deskripsi<textarea class="field" name="description" rows="3"></textarea></label>
   <div class="two"><label>Harga (Rp)*<input class="field" name="price" type="number" min="1" required></label>
   <label>Harga Coret (Rp) — opsional, kosongkan bila tidak diskon<input class="field" name="compare_at_price" type="number" min="1" placeholder="Mis. 5600000"></label></div>
   <div class="two"><label>Jenis<select class="field" name="type"><option value="ready">Ready — stok siap kirim</option><option value="po">Pre-Order — ditenun khusus</option></select></label>
   <label>Stok / Kuota PO*<input class="field" name="stock" type="number" min="0" required></label></div>
   <div class="two"><label>Estimasi PO (hari)<input class="field" name="po_days" type="number" min="0" value="0"></label>
   <label>Berat Produk (gram)* — untuk hitung ongkir<input class="field" name="weight_grams" type="number" min="1" value="500" required></label></div>
   <div class="two"><label>URL Foto<input class="field" name="image_url" placeholder="/img/foto1.png atau https://..."></label>
   <label>atau Unggah Foto<input class="field" name="image" type="file" accept="image/png,image/jpeg,image/webp"></label></div>
   <label>Status Tampil<select class="field" name="active"><option value="1">Aktif — tampil di toko</option><option value="0">Nonaktif — disembunyikan</option></select></label>
   <div class="admin-actions"><button class="btn gold">Simpan Produk</button>
   <button class="btn outline hidden" type="button" id="cancelEdit">Batal Edit</button></div>
  </form></div>
  <div class="admin-card"><h2>Daftar Produk (${d.products.length})</h2>
  <p class="card-desc">Produk bertanda CONTOH adalah data sementara, ganti dengan produk asli.</p>
  <table class="admin-table">
   <tr><th>Foto</th><th>Produk</th><th>Jenis</th><th>Harga</th><th>Stok/Kuota</th><th>Status</th><th>Aksi</th></tr>
   ${d.products.map(p=>`<tr>
    <td><img class="admin-thumb" src="${esc(p.image||'/img/foto1.png')}" alt=""></td>
    <td><b>${esc(p.name)}</b><br><small>${esc(p.category)}${p.is_example?' · CONTOH':''}</small></td>
    <td><span class="badge-status ${p.type==='ready'?'ok':'info'}">${p.type==='ready'?'Ready':'Pre-Order'+(p.po_days?' · '+p.po_days+' hari':'')}</span></td>
    <td>${rp(p.price)}${p.compare_at_price&&p.compare_at_price>p.price?`<br><small><span class="price-old">${rp(p.compare_at_price)}</span> <span class="discount-badge">-${Math.max(1,Math.round((1-p.price/p.compare_at_price)*100))}%</span></small>`:''}</td><td>${p.stock}<br><small>${p.weight_grams||500} gram</small></td>
    <td><span class="badge-status ${p.active?'ok':'neutral'}">${p.active?'Aktif':'Nonaktif'}</span></td>
    <td><div class="admin-actions">
     <button class="btn outline small" data-edit-product='${esc(JSON.stringify(p))}'>Edit</button>
     ${p.active?`<button class="btn danger small" data-delete-product="${p.id}">Nonaktifkan</button>`:''}
    </div></td></tr>`).join('')}
  </table></div>`;
  $('#productForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);const id=fd.get('id');fd.delete('id');
   try{await api(id?'/api/admin/products/'+id:'/api/admin/products',{method:id?'PUT':'POST',body:fd});toast('Produk disimpan');await loadBase();renderAdmin()}catch(x){toast(x.message)}};
  document.querySelectorAll('[data-edit-product]').forEach(b=>b.onclick=()=>{
   const p=JSON.parse(b.dataset.editProduct),f=$('#productForm');
   Object.keys(p).forEach(k=>{if(f.elements[k])f.elements[k].value=p[k]??''});
   f.elements.image_url.value=p.image;
   $('#productFormTitle').textContent='Edit Produk: '+p.name;
   $('#cancelEdit').classList.remove('hidden');
   window.scrollTo({top:0,behavior:'smooth'})});
  $('#cancelEdit').onclick=()=>renderAdmin();
  document.querySelectorAll('[data-delete-product]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Nonaktifkan produk ini dari toko?'))return;
   await api('/api/admin/products/'+b.dataset.deleteProduct,{method:'DELETE'});toast('Produk dinonaktifkan');await loadBase();renderAdmin()});
 }
 if(adminTab==='studio'){await renderAdminStudio(body)}
 if(adminTab==='users'){
  const d=await api('/api/admin/users');
  body.innerHTML=`<div class="admin-card">
   <div class="admin-toolbar"><input class="field" id="userSearch" placeholder="Cari nama atau email pengguna"></div>
   <div id="userTableWrap"></div></div>`;
  const draw=()=>{
   const q=($('#userSearch').value||'').toLowerCase();
   const list=d.users.filter(u=>!q||(u.name+' '+u.email).toLowerCase().includes(q));
   $('#userTableWrap').innerHTML=list.length?`<table class="admin-table">
    <tr><th>Nama</th><th>Email</th><th>Peran</th><th>WhatsApp</th><th>Alamat</th><th>Terdaftar</th></tr>
    ${list.map(u=>`<tr><td><b>${esc((u.title?u.title+' ':'')+u.name)}</b>${u.birth_date?'<br><small>Lahir '+fmtDay(u.birth_date)+'</small>':''}</td>
     <td>${esc(u.email)}</td>
     <td><span class="badge-status ${u.role==='admin'?'info':'neutral'}">${u.role==='admin'?'Admin':'Customer'}</span></td>
     <td>${esc(u.phone||'-')}</td><td>${esc(u.address||'-')}</td><td>${fmtDay(u.created_at)}</td></tr>`).join('')}
   </table>`:'<div class="empty-admin">Tidak ada pengguna yang cocok.</div>';
  };
  $('#userSearch').oninput=draw;draw();
 }

 if(adminTab==='shipping'){
  const d=await api('/api/admin/shipping');
  const zoneCols=[['sumatera_barat','Sumatera Barat'],['sumatera','Sumatera'],['jawa','Jawa'],['kalimantan_sulawesi','Kalimantan & Sulawesi'],['indonesia_timur','Indonesia Timur']];
  body.innerHTML=`
  <div class="alert" style="margin-bottom:22px">Tarif di bawah adalah <b>estimasi awal per kg</b>. Sesuaikan dengan tarif ekspedisi sebenarnya sebelum dipakai jualan. Ongkir customer = berat dibulatkan ke kg × tarif zona provinsi tujuan. Kosongkan tarif bila layanan tidak tersedia di zona itu.</div>
  <div class="admin-card"><h2>Tambah Layanan Ekspedisi</h2>
  <form class="form" id="shipFormAdmin">
   <div class="two"><label>Nama Ekspedisi*<input class="field" name="courier" required placeholder="Mis. JNE"></label>
   <label>Nama Layanan*<input class="field" name="service_name" required placeholder="Mis. Reguler / Hemat / Next Day"></label></div>
   <div class="two"><label>Tingkat<select class="field" name="tier"><option value="hemat">Hemat</option><option value="reguler" selected>Reguler</option><option value="nextday">Next Day</option><option value="instant">Instant</option><option value="pickup">Ambil di Atelier</option></select></label>
   <label>Estimasi Tiba (hari)<span class="two" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><input class="field" name="eta_min" type="number" min="0" value="2" placeholder="Min"><input class="field" name="eta_max" type="number" min="0" value="4" placeholder="Maks"></span></label></div>
   <div class="two">${zoneCols.map(z=>`<label>Tarif/kg ${z[1]} (Rp)<input class="field" name="rate_${z[0]}" type="number" min="0" placeholder="Kosong = tidak tersedia"></label>`).join('')}</div>
   <button class="btn gold">Tambah Layanan</button></form></div>
  <div class="admin-card"><h2>Layanan Ekspedisi (${d.services.length})</h2>
  <table class="admin-table"><tr><th>Ekspedisi</th><th>Estimasi</th>${zoneCols.map(z=>`<th>${z[1]}</th>`).join('')}<th>Status</th><th>Aksi</th></tr>
  ${d.services.map(svc=>`<tr><td><b>${esc(svc.courier)}</b><br><small>${esc(svc.service_name)}</small></td>
   <td>${svc.eta_min}–${svc.eta_max} hari</td>
   ${zoneCols.map(z=>`<td>${svc.rates[z[0]]===null||svc.rates[z[0]]===undefined?'-':rp(svc.rates[z[0]])}</td>`).join('')}
   <td><span class="badge-status ${svc.active?'ok':'neutral'}">${svc.active?'Aktif':'Nonaktif'}</span></td>
   <td><div class="admin-actions"><button class="btn outline small" data-edit-ship='${esc(JSON.stringify(svc))}'>Edit Tarif</button>
   ${svc.active?`<button class="btn danger small" data-del-ship="${svc.id}">Nonaktifkan</button>`:''}</div></td></tr>`).join('')}
  </table></div>`;
  const readShipForm=f=>{const fd=new FormData(f);const rates={};
   zoneCols.forEach(z=>{const v=fd.get('rate_'+z[0]);rates[z[0]]=v===''||v===null?null:Number(v)});
   return{courier:fd.get('courier'),service_name:fd.get('service_name'),tier:fd.get('tier'),eta_min:Number(fd.get('eta_min')),eta_max:Number(fd.get('eta_max')),rates,active:true}};
  $('#shipFormAdmin').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/admin/shipping',{method:'POST',body:JSON.stringify(readShipForm(e.target))});toast('Layanan ekspedisi ditambahkan');renderAdmin()}catch(x){toast(x.message)}};
  document.querySelectorAll('[data-del-ship]').forEach(b=>b.onclick=async()=>{if(!confirm('Nonaktifkan layanan ini?'))return;await api('/api/admin/shipping/'+b.dataset.delShip,{method:'DELETE'});renderAdmin()});
  document.querySelectorAll('[data-edit-ship]').forEach(b=>b.onclick=()=>{
   const svc=JSON.parse(b.dataset.editShip);
   openModal(`<span class="eyebrow">Ekspedisi</span><h2 style="font-size:36px;font-weight:300">Edit ${esc(svc.courier)} — ${esc(svc.service_name)}</h2>
   <form class="form" id="shipEditForm">
    <input type="hidden" name="courier" value="${esc(svc.courier)}"><input type="hidden" name="service_name" value="${esc(svc.service_name)}"><input type="hidden" name="tier" value="${esc(svc.tier)}">
    <div class="two"><label>Estimasi Min (hari)<input class="field" name="eta_min" type="number" min="0" value="${svc.eta_min}"></label>
    <label>Estimasi Maks (hari)<input class="field" name="eta_max" type="number" min="0" value="${svc.eta_max}"></label></div>
    ${zoneCols.map(z=>`<label>Tarif/kg ${z[1]} (Rp)<input class="field" name="rate_${z[0]}" type="number" min="0" value="${svc.rates[z[0]]??''}" placeholder="Kosong = tidak tersedia"></label>`).join('')}
    <button class="btn gold">Simpan Tarif</button></form>`);
   $('#shipEditForm').onsubmit=async e=>{e.preventDefault();
    try{await api('/api/admin/shipping/'+svc.id,{method:'PUT',body:JSON.stringify(readShipForm(e.target))});toast('Tarif disimpan');closeModal();renderAdmin()}catch(x){toast(x.message)}};
  });
 }
 if(adminTab==='vouchers'){
  const d=await api('/api/admin/vouchers');
  let wv=null,wvError=false;
  try{const wd=await api('/api/admin/welcome-voucher');wv=wd.welcome||wd}catch(e){wvError=true;wv={active:false,code:'',days:30,voucher_active:false}}
  body.innerHTML=`
  <div class="admin-card"><h2>Voucher Akun Baru</h2>
  <p class="card-desc">Customer baru yang akunnya berumur maksimal sejumlah hari ini dapat mengklaim voucher sekali, lalu memakainya saat checkout. Pastikan kupon dengan kode yang sama ada dan aktif di daftar voucher di bawah.</p>
  ${wvError?'<div class="alert" style="margin-bottom:16px">Pengaturan voucher akun baru belum dapat dimuat dari server.</div>':''}
  <form class="form" id="welcomeVoucherForm">
   <div class="two"><label>Aktif / Nonaktif<select class="field" name="active"><option value="1" ${wv.active?'selected':''}>Aktif</option><option value="0" ${wv.active?'':'selected'}>Nonaktif</option></select></label>
   <label>Kode Voucher<input class="field" name="code" value="${esc(wv.code||'')}" placeholder="Mis. SELAMATDATANG10" style="text-transform:uppercase"></label></div>
   <div class="two"><label>Masa Akun Maksimum (hari)<input class="field" name="days" type="number" min="0" value="${esc(wv.days??30)}"></label>
   <label>Kupon Terkait Aktif<select class="field" name="voucher_active"><option value="1" ${wv.voucher_active?'selected':''}>Aktif</option><option value="0" ${wv.voucher_active?'':'selected'}>Nonaktif</option></select></label></div>
   <button class="btn gold">Simpan Voucher Akun Baru</button></form></div>

  <div class="admin-card"><h2>Buat Voucher</h2><p class="card-desc">Customer memasukkan kode voucher saat checkout. Diskon mengurangi pembayaran sekarang.</p>
  <form class="form" id="voucherForm">
   <div class="two"><label>Kode Voucher*<input class="field" name="code" required placeholder="Mis. MERI10" style="text-transform:uppercase"></label>
   <label>Jenis<select class="field" name="type"><option value="percent">Diskon Persen (%)</option><option value="nominal">Diskon Nominal (Rp)</option><option value="free_shipping">Gratis Ongkir</option></select></label></div>
   <div class="two"><label>Nilai (persen / Rp)<input class="field" name="value" type="number" min="0" value="10"></label>
   <label>Minimum Belanja (Rp)<input class="field" name="min_spend" type="number" min="0" value="0"></label></div>
   <div class="two"><label>Maksimum Diskon (Rp, 0 = tanpa batas)<input class="field" name="max_discount" type="number" min="0" value="0"></label>
   <label>Kuota Pemakaian (0 = tanpa batas)<input class="field" name="usage_limit" type="number" min="0" value="0"></label></div>
   <div class="two"><label>Berlaku Mulai<input class="field" name="starts_at" type="datetime-local"></label>
   <label>Berlaku Sampai<input class="field" name="ends_at" type="datetime-local"></label></div>
   <div class="two"><label>Batas per Customer (0 = tanpa batas)<input class="field" name="per_user_limit" type="number" min="0" value="0"></label>
   <label>Berlaku Untuk<select class="field" name="applies_to"><option value="all">Semua Produk</option><option value="ready">Ready Saja</option><option value="po">Pre-Order Saja</option></select></label></div>
   <label>Keterangan<input class="field" name="description" placeholder="Mis. Sambutan pelanggan baru"></label>
   <label>Status<select class="field" name="active"><option value="1">Aktif</option><option value="0">Nonaktif</option></select></label>
   <button class="btn gold">Buat Voucher</button></form></div>
  <div class="admin-card"><h2>Daftar Voucher (${d.vouchers.length})</h2>
  <table class="admin-table"><tr><th>Kode</th><th>Jenis</th><th>Min. Belanja</th><th>Terpakai</th><th>Status</th><th>Aksi</th></tr>
  ${d.vouchers.map(v=>`<tr><td><b>${esc(v.code)}</b>${v.is_example?' <span class="badge-status wait">Contoh</span>':''}<br><small>${esc(v.description||'')}</small>
   <br><small>${v.applies_to==='po'?'Khusus PO':v.applies_to==='ready'?'Khusus Ready':'Semua produk'}${v.per_user_limit?' · maks '+v.per_user_limit+'x/customer':''}${v.ends_at?' · s.d. '+fmtDay(v.ends_at):''}</small></td>
   <td>${v.type==='percent'?('Diskon '+v.value+'%'):v.type==='nominal'?('Diskon '+rp(v.value)):'Gratis Ongkir'}${v.max_discount?'<br><small>Maks '+rp(v.max_discount)+'</small>':''}</td>
   <td>${rp(v.min_spend)}</td><td>${v.used_count}${v.usage_limit?' / '+v.usage_limit:''}</td>
   <td><span class="badge-status ${v.active?'ok':'neutral'}">${v.active?'Aktif':'Nonaktif'}</span></td>
   <td><div class="admin-actions">${v.active?`<button class="btn danger small" data-del-voucher="${v.id}">Nonaktifkan</button>`:`<button class="btn gold small" data-activate-voucher="${v.id}">Aktifkan</button>`}</div></td></tr>`).join('')}
  </table></div>`;
  $('#welcomeVoucherForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);
   const payload={active:fd.get('active')==='1',code:String(fd.get('code')||'').trim().toUpperCase(),days:Number(fd.get('days')||0),voucher_active:fd.get('voucher_active')==='1'};
   try{await api('/api/admin/welcome-voucher',{method:'PUT',body:JSON.stringify(payload)});
    toast('Pengaturan voucher akun baru disimpan');await loadBase();renderAdmin()}catch(x){toast(x.message)}};
  $('#voucherForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);
   const body={code:fd.get('code'),type:fd.get('type'),value:Number(fd.get('value')||0),min_spend:Number(fd.get('min_spend')||0),
    max_discount:Number(fd.get('max_discount')||0),usage_limit:Number(fd.get('usage_limit')||0),
    per_user_limit:Number(fd.get('per_user_limit')||0),applies_to:fd.get('applies_to'),description:fd.get('description'),
    starts_at:fd.get('starts_at')?new Date(fd.get('starts_at')).toISOString():null,
    ends_at:fd.get('ends_at')?new Date(fd.get('ends_at')).toISOString():null,active:fd.get('active')==='1'};
   try{await api('/api/admin/vouchers',{method:'POST',body:JSON.stringify(body)});toast('Voucher dibuat');renderAdmin()}catch(x){toast(x.message)}};
  document.querySelectorAll('[data-del-voucher]').forEach(b=>b.onclick=async()=>{await api('/api/admin/vouchers/'+b.dataset.delVoucher,{method:'DELETE'});renderAdmin()});
  document.querySelectorAll('[data-activate-voucher]').forEach(b=>b.onclick=async()=>{
   const v=d.vouchers.find(x=>x.id==b.dataset.activateVoucher);
   try{await api('/api/admin/vouchers/'+v.id,{method:'PUT',body:JSON.stringify({...v,active:true})});toast('Kupon '+v.code+' aktif');renderAdmin()}catch(x){toast(x.message)}});
 }
 if(adminTab==='promo'){
  const d=await api('/api/admin/promo');
  const toLocal=v=>v?new Date(new Date(v).getTime()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16):'';
  body.innerHTML=`
  <form class="admin-card form" id="bannerForm"><h2>Banner Pengumuman Promo</h2>
   <p class="card-desc">Tampil di garis pengumuman paling atas toko. Aktifkan hanya bila promo benar-benar berjalan.</p>
   <label>Teks Banner<input class="field" name="promo_banner_text" maxlength="200" value="${esc(d.banner.text||'')}" placeholder="Mis. Flash Sale hari ini — stok terbatas"></label>
   <label>Tautan Tujuan<input class="field" name="promo_banner_link" value="${esc(d.banner.link||'#koleksi')}" placeholder="#koleksi"></label>
   <label>Status<select class="field" name="promo_banner_active"><option value="1" ${d.banner.active?'selected':''}>Aktif</option><option value="0" ${d.banner.active?'':'selected'}>Nonaktif</option></select></label>
   <button class="btn gold">Simpan Banner</button></form>
  <div class="admin-card"><h2>Buat Flash Sale</h2>
   <p class="card-desc">Harga flash dihitung server saat checkout selama sesi berjalan dan kuota tersisa. Setelah sesi berakhir atau kuota habis, harga kembali normal otomatis.</p>
   <form class="form" id="flashForm">
   <label>Nama Sesi*<input class="field" name="name" required placeholder="Mis. Flash Sale Akhir Pekan"></label>
   <div class="two"><label>Mulai*<input class="field" name="starts_at" type="datetime-local" required></label>
   <label>Selesai*<input class="field" name="ends_at" type="datetime-local" required></label></div>
   <label>Produk<select class="field" name="product_id">${products.map(pr=>`<option value="${pr.id}">${esc(pr.name)} — ${rp(pr.price)}</option>`).join('')}</select></label>
   <div class="two"><label>Harga Flash (Rp)*<input class="field" name="flash_price" type="number" min="1" required></label>
   <label>Kuota Flash*<input class="field" name="quota" type="number" min="1" value="2" required></label></div>
   <label>Status<select class="field" name="active"><option value="0">Terjadwal / Nonaktif</option><option value="1">Aktif</option></select></label>
   <button class="btn gold">Buat Flash Sale</button></form></div>
  <div class="admin-card"><h2>Daftar Flash Sale (${d.flash_sales.length})</h2>
  ${d.flash_sales.length?`<table class="admin-table"><tr><th>Sesi</th><th>Waktu</th><th>Produk & Kuota</th><th>Status</th><th>Aksi</th></tr>
  ${d.flash_sales.map(sale=>`<tr><td><b>${esc(sale.name)}</b>${sale.is_example?' <span class="badge-status wait">Contoh</span>':''}</td>
   <td>${fmtDate(sale.starts_at)}<br>s.d. ${fmtDate(sale.ends_at)}</td>
   <td>${sale.items.map(it=>`${esc(it.product_name)}<br><small><span class="price-old">${rp(it.original_price)}</span> <b class="price-flash">${rp(it.flash_price)}</b> · terjual ${it.sold}/${it.quota}</small>`).join('<br>')}</td>
   <td><span class="badge-status ${sale.active?'ok':'neutral'}">${sale.active?'Aktif':'Nonaktif'}</span></td>
   <td><div class="admin-actions">${sale.active?`<button class="btn danger small" data-del-flash="${sale.id}">Nonaktifkan</button>`:`<button class="btn gold small" data-activate-flash="${sale.id}">Aktifkan</button>`}</div></td></tr>`).join('')}
  </table>`:'<p class="muted">Belum ada sesi flash sale.</p>'}
  <p class="muted">Sesi bertanda CONTOH masih nonaktif/terjadwal. Periksa harga dan waktunya, lalu aktifkan bila sudah sesuai.</p></div>`;
  $('#bannerForm').onsubmit=async e=>{e.preventDefault();
   try{await api('/api/admin/settings',{method:'PUT',body:new FormData(e.target)});toast('Banner promo disimpan');await loadBase();renderAdmin()}catch(x){toast(x.message)}};
  $('#flashForm').onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);
   const payload={name:fd.get('name'),starts_at:new Date(fd.get('starts_at')).toISOString(),ends_at:new Date(fd.get('ends_at')).toISOString(),
    active:fd.get('active')==='1',items:[{product_id:Number(fd.get('product_id')),flash_price:Number(fd.get('flash_price')),quota:Number(fd.get('quota'))}]};
   try{await api('/api/admin/flash-sales',{method:'POST',body:JSON.stringify(payload)});toast('Flash sale dibuat');await loadBase();renderAdmin()}catch(x){toast(x.message)}};
  document.querySelectorAll('[data-del-flash]').forEach(b=>b.onclick=async()=>{await api('/api/admin/flash-sales/'+b.dataset.delFlash,{method:'DELETE'});await loadBase();renderAdmin()});
  document.querySelectorAll('[data-activate-flash]').forEach(b=>b.onclick=async()=>{
   const sale=d.flash_sales.find(x=>x.id==b.dataset.activateFlash);
   try{await api('/api/admin/flash-sales/'+sale.id,{method:'PUT',body:JSON.stringify({active:true})});toast('Flash sale aktif');await loadBase();renderAdmin()}catch(x){toast(x.message)}});
 }
 if(adminTab==='reviews'){
  const d=await api('/api/admin/reviews');
  const unreplied=d.summary?.unreplied||0;
  body.innerHTML=`
  <div class="admin-kpis">
   <div class="admin-kpi"><span>Total Ulasan</span><b>${d.summary?.total||0}</b><small>Dari pesanan customer yang selesai</small></div>
   <div class="admin-kpi"><span>Belum Dibalas</span><b>${unreplied}</b><small>Balas agar customer merasa diperhatikan</small></div>
   <div class="admin-kpi"><span>Disembunyikan</span><b>${d.summary?.hidden_count||0}</b><small>Tidak tampil di halaman produk</small></div>
  </div>
  <div class="admin-toolbar"><input class="field" id="adminReviewSearch" type="search" placeholder="Cari produk, customer, atau isi ulasan">
  <select class="field" id="adminReviewFilter"><option value="">Semua ulasan</option><option value="unreplied">Belum dibalas</option><option value="replied">Sudah dibalas</option><option value="hidden">Disembunyikan</option></select></div>
  <div id="adminReviewsList">
  ${d.reviews.length?d.reviews.map(r=>`
  <article class="admin-card admin-review" data-state="${r.hidden?'hidden':(r.admin_reply?'replied':'unreplied')}" data-text="${esc((r.product_name+' '+r.customer_name+' '+r.customer_email+' '+(r.comment||'')+' '+(r.admin_reply||'')).toLowerCase())}">
   <div class="admin-review-head">
    <img class="admin-thumb" src="${esc(r.product_image||'/img/foto1.png')}" alt="">
    <div><b>${esc(r.product_name)}</b><br>
    <span class="stars-gold">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span>
    <small class="muted">oleh ${esc(r.customer_name)} (${esc(r.customer_email)}) · pesanan ${esc(r.order_code)} · ${fmtDay(r.created_at)}</small>
    ${r.hidden?'<span class="badge-status bad">Disembunyikan</span>':''}</div>
    <a class="btn outline small" href="#produk-${r.product_id}">Lihat Produk</a>
   </div>
   ${r.comment?`<p class="admin-review-comment">${esc(r.comment)}</p>`:'<p class="muted">Customer tidak menulis komentar.</p>'}
   ${r.image_path?`<a href="${esc(r.image_path)}" target="_blank" rel="noopener"><img class="review-photo" src="${esc(r.image_path)}" alt="Foto ulasan customer"></a>`:''}
   <form class="form reply-form" data-reply-form="${r.id}">
    <label>Balasan Meri Songket
     <textarea class="field" name="reply" rows="3" maxlength="1000" placeholder="Tulis balasan resmi toko untuk ulasan ini...">${esc(r.admin_reply||'')}</textarea></label>
    <div class="admin-actions">
     <button class="btn gold small">${r.admin_reply?'Simpan Perubahan Balasan':'Kirim Balasan'}</button>
     ${r.admin_reply?`<button type="button" class="btn danger small" data-delete-reply="${r.id}">Hapus Balasan</button>`:''}
     <button type="button" class="btn outline small" data-toggle-hide="${r.id}">${r.hidden?'Tampilkan Lagi':'Sembunyikan Ulasan'}</button>
    </div>
    ${r.admin_reply_at?`<small class="muted">Balasan terakhir ${fmtDate(r.admin_reply_at)}</small>`:''}
   </form>
  </article>`).join(''):'<div class="empty-admin">Belum ada ulasan customer. Ulasan muncul setelah customer menyelesaikan pesanan dan memberi penilaian.</div>'}
  <p class="muted hidden" id="adminReviewsEmpty">Tidak ada ulasan yang cocok.</p>
  </div>`;
  document.querySelectorAll('[data-reply-form]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();
   const reply=new FormData(f).get('reply');
   try{await api('/api/admin/reviews/'+f.dataset.replyForm+'/reply',{method:'POST',body:JSON.stringify({reply})});
    toast(String(reply).trim()?'Balasan ulasan tersimpan dan tampil di produk':'Balasan dihapus');renderAdmin()}catch(x){toast(x.message)}});
  document.querySelectorAll('[data-delete-reply]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Hapus balasan admin untuk ulasan ini?'))return;
   try{await api('/api/admin/reviews/'+b.dataset.deleteReply+'/reply',{method:'DELETE'});toast('Balasan dihapus');renderAdmin()}catch(x){toast(x.message)}});
  document.querySelectorAll('[data-toggle-hide]').forEach(b=>b.onclick=async()=>{
   try{await api('/api/admin/reviews/'+b.dataset.toggleHide+'/hide',{method:'POST',body:'{}'});toast('Status tampil ulasan diperbarui');renderAdmin()}catch(x){toast(x.message)}});
  const aSearch=$('#adminReviewSearch'),aFilter=$('#adminReviewFilter');
  const applyAdminReviewFilter=()=>{const q=(aSearch?.value||'').trim().toLowerCase(),f=aFilter?.value||'';let visible=0;
   document.querySelectorAll('.admin-review').forEach(el=>{
    const show=(!q||el.dataset.text.includes(q))&&(!f||el.dataset.state===f||(f==='unreplied'&&el.dataset.state==='unreplied'));
    el.classList.toggle('hidden',!show);if(show)visible++});
   const empty=$('#adminReviewsEmpty');if(empty)empty.classList.toggle('hidden',visible>0||!d.reviews.length)};
  if(aSearch)aSearch.oninput=applyAdminReviewFilter;
  if(aFilter)aFilter.onchange=applyAdminReviewFilter;
 }
 if(adminTab==='settings'){
  body.innerHTML=`<div class="two">
  <form class="admin-card form" id="settingsForm"><h2>Pembayaran Midtrans</h2>
   <p class="card-desc">Customer membayar hanya melalui payment gateway Midtrans: Virtual Account dan QRIS dengan nominal otomatis.</p>
   ${settings.midtrans_enabled?'<div class="alert">Midtrans aktif. Tagihan Virtual Account / QRIS tersedia di detail pesanan customer.</div>':'<div class="alert danger">Midtrans belum aktif. Customer melihat pesan pembayaran sedang disiapkan sampai Server Key Midtrans dipasang di environment server.</div>'}
   <h2 style="margin-top:14px">Batas Waktu</h2>
   <label>Batas pembayaran awal (jam)<input class="field" name="initial_payment_hours" type="number" min="1" value="${settings.initial_payment_hours}"></label>
   <label>Masa tenggang pelunasan setelah estimasi PO (hari)<input class="field" name="settlement_grace_days" type="number" min="0" value="${settings.settlement_grace_days}"></label>
   <button class="btn gold">Simpan Pengaturan</button></form>
  <div class="admin-card"><h2>Keamanan Admin</h2>
   <p class="card-desc">Ganti password awal admin agar panel ini aman. Password awal bawaan tidak boleh dipakai untuk penggunaan publik.</p>
   <a class="btn outline" href="#akun">Ganti Password</a>
   <h2 style="margin-top:30px">Aturan yang Berlaku</h2>
   <p class="muted">Pembayaran awal: ${settings.initial_payment_hours} jam sejak checkout.<br>
   Batas pelunasan: estimasi PO selesai + ${settings.settlement_grace_days} hari.<br>
   DP PO: bebas ditentukan customer.</p></div></div>`;
  $('#settingsForm').onsubmit=async e=>{e.preventDefault();
   try{settings=await api('/api/admin/settings',{method:'PUT',body:new FormData(e.target)});toast('Pengaturan disimpan');renderAdmin()}catch(x){toast(x.message)}};
 }
 if(adminTab==='notifications'){
  const d=await api('/api/notifications');
  body.innerHTML=d.notifications.length?d.notifications.map(n=>`
   <div class="admin-card" style="padding:20px 24px"><b>${esc(n.title)}</b>${n.is_read?'':' <span class="badge-status wait">Baru</span>'}
   <p class="muted" style="margin:8px 0">${esc(n.message)}</p><small>${fmtDate(n.created_at)}</small></div>`).join('')
  :'<div class="empty-admin">Belum ada notifikasi untuk admin.</div>';
  await api('/api/notifications/read',{method:'POST',body:'{}'});loadNotifBadge();
 }
 wireOrderButtons();
 setTimeout(initReveal,30);
}

async function showNotifications(){if(!user){openLoginDrawer();return}const d=await api('/api/notifications');
 openDrawer(`<span class="eyebrow">Notifikasi</span><h2 style="font-size:38px;font-weight:300">Kabar Terbaru</h2>${d.notifications.length?d.notifications.map(n=>`<div class="panel" style="padding:18px"><b>${esc(n.title)}</b><p class="muted">${esc(n.message)}</p><small>${fmtDate(n.created_at)}</small></div>`).join(''):'<p class="muted">Belum ada notifikasi.</p>'}`);
 await api('/api/notifications/read',{method:'POST',body:'{}'});loadNotifBadge()}

function route(){
 closeAccountMenu();
 let raw=location.hash||'';
 // URL bersih dari sitemap/tautan luar (/koleksi, /produk/1, /cerita, ...) tanpa hash:
 // petakan ke rute SPA yang sama. Bila hash ada, hash yang menang (navigasi internal).
 if(!raw||raw==='#'){
  const pm=/^\/produk\/(\d+)$/.exec(location.pathname);
  if(pm)raw='#produk-'+pm[1];
  else if(['/koleksi','/cerita','/penenun','/layanan','/studio'].includes(location.pathname))
   raw='#'+location.pathname.slice(1)+(location.search||'');
  else raw='#home';
 }
 const qi=raw.indexOf('?');
 const path=qi<0?raw:raw.slice(0,qi);
 const params=new URLSearchParams(qi<0?'':raw.slice(qi+1));
 // Meta/canonical per halaman; halaman akun/checkout/admin tidak diindeks.
 const seoPages={
  '#home':SEO_HOME,
  '#koleksi':{title:'Koleksi Songket Pandai Sikek — Ready & Pre-Order | Meri Songket',
   description:'Jelajahi koleksi songket asli Pandai Sikek di Meri Songket: karya Ready siap kirim dan Pre-Order ditenun khusus dengan DP bebas Anda tentukan.',path:'/koleksi'},
  '#cerita':{title:'Cerita Meri — Rumah Tenun Pandai Sikek | Meri Songket',
   description:'Cerita Meri Songket, rumah tenun di Nagari Pandai Sikek, Tanah Datar: tradisi menenun songket Minangkabau yang diwariskan antargenerasi.',path:'/cerita'},
  '#penenun':{title:'Para Penenun Pandai Sikek | Meri Songket',
   description:'Kenali para penenun songket di Nagari Pandai Sikek yang menjaga warisan motif Minangkabau tetap hidup, helai demi helai.',path:'/penenun'},
  '#studio':{title:'Studio Motif Meri — Rancang Songket Pandai Sikek Sendiri | Meri Songket',
   description:'Studio Motif Meri: rancang kain songket Pandai Sikek Anda sendiri. Pilih jenis Balapak Penuh atau Motif Tabur, motif tumpal dua ujung, motif tepi, warna, dan benang makau silver, gold, atau tembaga, lalu Pre-Order dengan DP bebas.',path:'/studio'},
  '#layanan':{title:'Layanan — Pengiriman, Perawatan & Pembayaran | Meri Songket',
   description:'Layanan Meri Songket: pengiriman terlacak dengan nomor resi, perawatan kain songket, pembayaran Midtrans Virtual Account & QRIS, dan concierge WhatsApp.',path:'/layanan'}};
 if(seoPages[path])updateSeo(seoPages[path]);
 else if(!path.startsWith('#produk-'))updateSeo({...SEO_HOME,robots:'noindex,nofollow'});
 window.scrollTo(0,0);
 closeMega();closeMobile();
 if(path==='#koleksi'){
  if(params.has('type'))catalogState.type=params.get('type')||'';
  if(params.has('category'))catalogState.category=params.get('category')||'';
  if(params.has('q'))catalogState.q=params.get('q')||'';
  renderCatalog();
 }
 else if(path.startsWith('#produk-'))renderProduct(path.slice(8));
 else if(path==='#checkout')renderCheckout();
 else if(path==='#akun')renderAccount();
 else if(path==='#daftar')renderRegister();
 else if(path==='#lupa-password')renderForgotPassword();
 else if(path==='#reset-password')renderResetPassword();
 else if(path==='#orders')renderOrders();
 else if(path.startsWith('#admin')){
  const map={'#admin':'stats','#admin-orders':'orders','#admin-verify':'verify','#admin-products':'products','#admin-studio':'studio','#admin-users':'users','#admin-settings':'settings','#admin-shipping':'shipping','#admin-vouchers':'vouchers','#admin-promo':'promo','#admin-reviews':'reviews','#admin-notifications':'notifications'};
  if(map[path])adminTab=map[path];
  if(user&&user.role!=='admin'){toast('Menu admin khusus administrator');location.hash='#home';return}
  renderAdmin()}
 else if(path==='#studio')renderStudio(params);
 else if(path==='#wishlist')renderWishlist();
 else if(path==='#cerita')renderStory();
 else if(path==='#penenun')renderWeavers();
 else if(path==='#layanan')renderServices();
 else renderHome();
 setTimeout(()=>{initReveal();initCountdowns()},30);
}
document.addEventListener('click',async e=>{
 const langBtn=e.target.closest('[data-lang]');
 if(langBtn){if(langBtn.dataset.lang!==LANG){try{localStorage.setItem('meri_lang',langBtn.dataset.lang)}catch(err){}location.reload()}return}
 const gBtn=e.target.closest('[data-google]');if(gBtn){handleGoogleClick(e);return}
 const add=e.target.closest('[data-add]');if(add){if(user&&user.role==='admin'){location.hash='#admin-products';return}const id=Number(add.dataset.add);const ex=cart.find(i=>i.product_id===id);const p=products.find(x=>x.id===id);
  if(ex){if(ex.qty>=p.stock)return toast('Stok/kuota tidak mencukupi');ex.qty++}else cart.push({product_id:id,qty:1});saveCart();toast(p.name+' masuk keranjang');showCart();return}
 const det=e.target.closest('[data-detail]');if(det){showDetail(det.dataset.detail);return}
 const wish=e.target.closest('[data-wish]');if(wish){e.stopPropagation();if(user&&user.role==='admin')return;if(!user){sessionStorage.setItem('meri_redirect',location.hash||'#wishlist');openLoginDrawer();toast('Masuk untuk memakai wishlist');return}
  const d=await api('/api/wishlist/'+wish.dataset.wish,{method:'POST',body:'{}'});d.wishlisted?wishlistIds.add(Number(wish.dataset.wish)):wishlistIds.delete(Number(wish.dataset.wish));toast(d.wishlisted?'Disimpan ke wishlist':'Dihapus dari wishlist');route();return}
 const q=e.target.closest('[data-qty]');if(q){const[id,delta]=q.dataset.qty.split('|');const item=cart.find(i=>cartLineKey(i)===id);if(item&&!item.design){item.qty+=Number(delta);if(item.qty<1)cart=cart.filter(i=>cartLineKey(i)!==id)}saveCart();showCart();return}
 const rem=e.target.closest('[data-remove]');if(rem){cart=cart.filter(i=>cartLineKey(i)!==rem.dataset.remove);saveCart();showCart();return}
 const ord=e.target.closest('[data-order]');if(ord){showOrder(ord.dataset.order);return}
 if(e.target.closest('[data-close-modal]'))closeModal();
 if(e.target.closest('[data-close-drawer]')||e.target.closest('[data-close-drawer-link]'))closeDrawer();
 if(e.target.closest('[data-close-mobile]'))closeMobile();
});

/* ---------- header: shrink, mega menu, mobile drawer, search ---------- */
const headerEl=$('#siteHeader');
window.addEventListener('scroll',()=>{headerEl.classList.toggle('scrolled',window.scrollY>60)},{passive:true});
const megaData={
 koleksi:{img:'/img/foto1.png',label:'Koleksi Meri',cols:[
  ['Jelajahi',[['Semua Koleksi','#koleksi'],['Koleksi Ready','#koleksi?type=ready'],['Pre-Order','#koleksi?type=po']]],
  ['Kategori',[]],
  ['Layanan',[['Concierge','#layanan'],['Perawatan','#layanan'],['Pengiriman & Retur','#layanan']]]]},
 ready:{img:'/img/generated-songket-hitam-emas.png',label:'Koleksi Ready',cols:[
  ['Ready',[['Semua Ready','#koleksi?type=ready'],['Edisi Terbatas','#koleksi?category='+encodeURIComponent('Edisi Terbatas')],['Selendang','#koleksi?category=Selendang']]],
  ['Kategori',[]],
  ['Bantuan',[['Cara Membeli','#layanan'],['Pembayaran Midtrans','#layanan'],['Pesanan Saya','#orders']]]]},
 po:{img:'/img/generated-songket-emas-merah.png',label:'Pre-Order',cols:[
  ['Pre-Order',[['Semua Pre-Order','#koleksi?type=po'],['Pesanan Khusus','#koleksi?category='+encodeURIComponent('Pesanan Khusus')],['Koleksi Bangsawan','#koleksi?category='+encodeURIComponent('Koleksi Bangsawan')]]],
  ['Cara PO',[['DP Bebas','#layanan'],['Estimasi & Pelunasan','#layanan'],['Concierge','#layanan']]],
  ['Kategori',[]]]},
 motif:{img:'/img/motif-pucuk-rebung.png',label:'Motif Pandai Sikek',cols:[
  ['Motif Pilihan',[['Studio Motif — Rancang Sendiri','#studio'],['Pucuk Rebung','#koleksi?q='+encodeURIComponent('Pucuk Rebung')],['Kaluak Limo','#koleksi?q='+encodeURIComponent('Kaluak Limo')],['Detail Emas','#koleksi?q='+encodeURIComponent('Detail Emas')]]],
  ['Kategori',[]],
  ['Cerita',[['Cerita Meri','#cerita'],['Para Penenun','#penenun'],['Proses Pembuatan','#cerita']]]]},
 layanan:{img:'/img/detail-songket-emas.png',label:'Layanan Meri',cols:[
  ['Layanan',[['Concierge','#layanan'],['Perawatan Songket','#layanan'],['Pengiriman','#layanan'],['Pengembalian','#layanan']]],
  ['Bantuan',[['Pertanyaan Umum','#layanan'],['Pesanan Saya','#orders'],['Akun Saya','#akun']]],
  ['Atelier',[['Cerita Meri','#cerita'],['Para Penenun','#penenun'],['Koleksi','#koleksi']]]]}
};
function megaCols(cols){
 return cols.map(([title,links])=>{
  const items=links.length?links:categories.map(c=>[c,'#koleksi?category='+encodeURIComponent(c)]);
  return`<div><h5>${esc(title)}</h5>${items.map(l=>`<a href="${l[1]}">${esc(l[0])}</a>`).join('')}</div>`}).join('');
}
let megaOpen=null;
function openMega(key){
 const d=megaData[key];if(!d)return;
 const el=$('#megaMenu');
 el.innerHTML=`<button class="mega-close" aria-label="Tutup menu">×</button>
 <div class="mega-photo"><img src="${d.img}" alt=""><span>${esc(d.label)}</span></div>
 <div class="mega-cols">${megaCols(d.cols)}</div>`;
 el.classList.remove('hidden');megaOpen=key;
 document.querySelectorAll('.nav-item[data-menu]').forEach(b=>b.classList.toggle('active',b.dataset.menu===key));
 el.querySelector('.mega-close').onclick=closeMega;
 el.querySelectorAll('a').forEach(a=>a.onclick=closeMega);
}
function closeMega(){const el=$('#megaMenu');if(el)el.classList.add('hidden');megaOpen=null;
 document.querySelectorAll('.nav-item[data-menu]').forEach(b=>b.classList.remove('active'))}
document.querySelectorAll('.nav-item[data-menu]').forEach(btn=>{
 btn.addEventListener('mouseenter',()=>openMega(btn.dataset.menu));
 btn.addEventListener('click',()=>{megaOpen===btn.dataset.menu?closeMega():openMega(btn.dataset.menu)});
});
headerEl.addEventListener('mouseleave',closeMega);
function closeMobile(){$('#mobileDrawerWrap').classList.add('hidden')}
$('#menuBtn').onclick=()=>$('#mobileDrawerWrap').classList.remove('hidden');
document.querySelectorAll('#mobileDrawerWrap a').forEach(a=>a.addEventListener('click',closeMobile));

function openSearch(){$('#searchOverlay').classList.remove('hidden');setTimeout(()=>$('#searchInput').focus(),50);runSearch('')}
function closeSearch(){$('#searchOverlay').classList.add('hidden')}
async function runSearch(q){
 const box=$('#searchResults');
 const query=q.trim().toLowerCase();
 const list=products.filter(p=>!query||(p.name+' '+p.category+' '+(p.type==='ready'?'ready':'pre-order po')).toLowerCase().includes(query)).slice(0,6);
 box.innerHTML=list.length?list.map(p=>`<div class="search-hit" data-search-hit="${p.id}">
  <img loading="lazy" src="${esc(p.image||'/img/foto1.png')}" alt="${esc(p.name)}">
  <b>${esc(p.name)}</b><span>${p.type==='ready'?'Ready':'Pre-Order'} · ${rp(p.price)}</span></div>`).join('')
  :'<p class="muted" style="grid-column:1/-1;text-align:center">Tidak ditemukan. Coba kata kunci lain.</p>';
 box.querySelectorAll('[data-search-hit]').forEach(el=>el.onclick=()=>{closeSearch();showDetail(el.dataset.searchHit)});
}
$('#searchBtn').onclick=openSearch;
$('#searchClose').onclick=closeSearch;
$('#searchInput').addEventListener('input',e=>runSearch(e.target.value));
$('#searchInput').addEventListener('keydown',e=>{
 if(e.key==='Enter'){const q=e.target.value.trim();closeSearch();
  catalogState={q,type:'',category:'',sort:'',min:'',max:''};location.hash='#koleksi';route()}});
document.querySelectorAll('[data-search-suggest]').forEach(b=>b.onclick=()=>{
 $('#searchInput').value=b.dataset.searchSuggest;runSearch(b.dataset.searchSuggest)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeSearch();closeMega();closeMobile();closeDrawer();closeModal();closeAccountMenu();closeLoginDrawer()}});

$('#cartBtn').onclick=showCart;
$('#wishBtn').onclick=()=>location.hash='#wishlist';
$('#notifBtn').onclick=showNotifications;
$('#accountBtn').onclick=e=>{e.stopPropagation();toggleAccountMenu()};
document.addEventListener('click',e=>{if(!e.target.closest('#accountMenu'))closeAccountMenu()});
$('#year').textContent=new Date().getFullYear();
document.querySelectorAll('[data-close-auth]').forEach(el=>el.addEventListener('click',closeLoginDrawer));
const goReg=$('#goRegister');if(goReg)goReg.addEventListener('click',closeLoginDrawer);
const forgot=$('#forgotBtn');
if(forgot)forgot.onclick=()=>{
 const f=$('#forgotForm');if(!f)return;
 f.classList.toggle('hidden');
 if(!f.classList.contains('hidden')){
  const loginEmail=document.querySelector('#loginForm input[name=email]');
  const fe=f.querySelector('input[name=email]');
  if(fe&&loginEmail&&loginEmail.value&&!fe.value)fe.value=loginEmail.value;
  const fb=$('#forgotFallback');
  if(fb&&settingsLoaded&&settings.email_reset_enabled===false)fb.classList.remove('hidden');
  f.scrollIntoView({behavior:'smooth',block:'nearest'});
  setTimeout(()=>fe&&fe.focus(),80);
 }};
const forgotFormEl=$('#forgotForm');
if(forgotFormEl)forgotFormEl.onsubmit=e=>{e.preventDefault();
 submitForgot(new FormData(e.target).get('email'),$('#forgotMsg'),$('#forgotFallback'),$('#forgotSubmit'),$('#resetCodeForm'))};
const resetCodeFormEl=$('#resetCodeForm');
if(resetCodeFormEl)resetCodeFormEl.onsubmit=e=>{e.preventDefault();submitResetCode(e.target,forgotEmail,$('#resetCodeError'),$('#resetCodeSubmit'))};
wireEyeButtons(document);
const loginFormEl=$('#loginForm');
if(loginFormEl)loginFormEl.onsubmit=async e=>{
 e.preventDefault();
 const err=$('#loginError');
 try{
  user=(await api('/api/auth/login',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(e.target)))})).user;
  const loginName=user&&user.name;await loadBase();closeLoginDrawer();if(user){toast('Selamat datang, '+(user.name||loginName||''));afterAuth('#home')}else toast('Sesi belum terbaca. Silakan coba masuk lagi.')
 }catch(x){err.textContent=x.message;err.classList.remove('hidden')}};
initI18n();
handleGoogleQuery();
window.addEventListener('hashchange',route);
loadBase().then(route).catch(e=>{app.innerHTML='<section class="page"><h1>Terjadi kesalahan</h1><p>'+esc(e.message)+'</p></section>'});
