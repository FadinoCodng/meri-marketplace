'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),url=require('url');
const {DatabaseSync}=require('node:sqlite');
const ROOT=__dirname,PUBLIC=path.join(ROOT,'public');
// Di Vercel filesystem proyek read-only: database & uploads demo memakai /tmp
// (tidak permanen, bisa hilang saat instance berganti/redeploy). Lokal/VPS tetap
// memakai folder data/ dan uploads/ di samping server.js seperti semula.
const RUNTIME_ROOT=process.env.VERCEL?path.join('/tmp','meri-marketplace'):ROOT;
const UPLOADS=path.join(RUNTIME_ROOT,'uploads'),DATA=path.join(RUNTIME_ROOT,'data');
const PRIVATE_UPLOADS=path.join(UPLOADS,'private');
fs.mkdirSync(PRIVATE_UPLOADS,{recursive:true});fs.mkdirSync(DATA,{recursive:true});
const db=new DatabaseSync(path.join(DATA,'meri-marketplace.db'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',phone TEXT DEFAULT '',address TEXT DEFAULT '',created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,category TEXT NOT NULL,description TEXT DEFAULT '',price INTEGER NOT NULL,type TEXT NOT NULL CHECK(type IN('ready','po')),stock INTEGER NOT NULL DEFAULT 0,po_days INTEGER NOT NULL DEFAULT 0,image TEXT DEFAULT '',active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE NOT NULL,user_id INTEGER NOT NULL,status TEXT NOT NULL,ready_total INTEGER NOT NULL,po_total INTEGER NOT NULL,total INTEGER NOT NULL,dp_amount INTEGER NOT NULL,initial_due INTEGER NOT NULL,remaining INTEGER NOT NULL,initial_deadline TEXT,po_estimate_date TEXT,settlement_deadline TEXT,stock_reserved INTEGER NOT NULL DEFAULT 1,customer_name TEXT,customer_phone TEXT,customer_address TEXT,note TEXT DEFAULT '',history TEXT NOT NULL DEFAULT '[]',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS order_items(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,product_id INTEGER,name TEXT,type TEXT,price INTEGER,qty INTEGER,po_days INTEGER);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,proof_path TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',note TEXT DEFAULT '',created_at TEXT NOT NULL,reviewed_at TEXT);
CREATE TABLE IF NOT EXISTS notifications(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,title TEXT,message TEXT,link TEXT DEFAULT '',is_read INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS wishlist(user_id INTEGER,product_id INTEGER,PRIMARY KEY(user_id,product_id));
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT);`);
for(const [col,def] of [['title',"TEXT DEFAULT ''"],['first_name',"TEXT DEFAULT ''"],['last_name',"TEXT DEFAULT ''"],['birth_date',"TEXT DEFAULT ''"],['subscribe_info','INTEGER NOT NULL DEFAULT 0']]){
 if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name===col))db.exec('ALTER TABLE users ADD COLUMN '+col+' '+def);
}

// --- Migrasi aditif: alamat lengkap, ekspedisi/ongkir, voucher, resi, ulasan (data lama dipertahankan) ---
function addCol(table,col,def){if(!db.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name===col))db.exec('ALTER TABLE '+table+' ADD COLUMN '+col+' '+def)}
addCol('products','weight_grams','INTEGER NOT NULL DEFAULT 500');
addCol('order_items','weight_grams','INTEGER DEFAULT 500');
for(const [c,d] of [['shipping_service_id','INTEGER'],['shipping_courier',"TEXT DEFAULT ''"],['shipping_service',"TEXT DEFAULT ''"],['shipping_zone',"TEXT DEFAULT ''"],['shipping_cost','INTEGER NOT NULL DEFAULT 0'],['shipping_eta_min','INTEGER DEFAULT 0'],['shipping_eta_max','INTEGER DEFAULT 0'],['discount_amount','INTEGER NOT NULL DEFAULT 0'],['voucher_code',"TEXT DEFAULT ''"],['grand_total','INTEGER NOT NULL DEFAULT 0'],['ship_label',"TEXT DEFAULT ''"],['ship_province',"TEXT DEFAULT ''"],['ship_city',"TEXT DEFAULT ''"],['ship_district',"TEXT DEFAULT ''"],['ship_village',"TEXT DEFAULT ''"],['ship_postal',"TEXT DEFAULT ''"],['ship_detail',"TEXT DEFAULT ''"],['ship_note',"TEXT DEFAULT ''"],['tracking_number',"TEXT DEFAULT ''"],['shipped_at','TEXT'],['shipment_proof_path',"TEXT DEFAULT ''"],['delivery_proof_path',"TEXT DEFAULT ''"]])addCol('orders',c,d);
db.exec(`CREATE TABLE IF NOT EXISTS addresses(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,label TEXT DEFAULT 'Rumah',recipient_name TEXT NOT NULL,phone TEXT NOT NULL,province TEXT NOT NULL,city TEXT NOT NULL,district TEXT NOT NULL,village TEXT DEFAULT '',postal_code TEXT DEFAULT '',detail TEXT NOT NULL,note TEXT DEFAULT '',is_main INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shipping_services(id INTEGER PRIMARY KEY AUTOINCREMENT,courier TEXT NOT NULL,service_name TEXT NOT NULL,tier TEXT NOT NULL,rates_json TEXT NOT NULL,eta_min INTEGER NOT NULL DEFAULT 1,eta_max INTEGER NOT NULL DEFAULT 3,active INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vouchers(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE NOT NULL,type TEXT NOT NULL CHECK(type IN('percent','nominal','free_shipping')),value INTEGER NOT NULL DEFAULT 0,min_spend INTEGER NOT NULL DEFAULT 0,max_discount INTEGER NOT NULL DEFAULT 0,starts_at TEXT,ends_at TEXT,usage_limit INTEGER NOT NULL DEFAULT 0,used_count INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,product_id INTEGER NOT NULL,user_id INTEGER NOT NULL,rating INTEGER NOT NULL,comment TEXT DEFAULT '',created_at TEXT NOT NULL,UNIQUE(order_id,product_id));`);
db.exec('UPDATE orders SET grand_total=total WHERE grand_total=0');
// --- Migrasi promo: kupon per-user/scope, flash sale, banner; keamanan: wajib ganti password ---
addCol('vouchers','per_user_limit','INTEGER NOT NULL DEFAULT 0');
addCol('vouchers','applies_to',"TEXT NOT NULL DEFAULT 'all'");
addCol('vouchers','description',"TEXT DEFAULT ''");
addCol('vouchers','is_example','INTEGER NOT NULL DEFAULT 0');
addCol('users','must_change_password','INTEGER NOT NULL DEFAULT 0');
addCol('orders','promo_released','INTEGER NOT NULL DEFAULT 0');
addCol('order_items','original_price','INTEGER');
addCol('order_items','flash_qty','INTEGER NOT NULL DEFAULT 0');
addCol('order_items','flash_sale_item_id','INTEGER');
db.exec(`CREATE TABLE IF NOT EXISTS voucher_redemptions(id INTEGER PRIMARY KEY AUTOINCREMENT,voucher_id INTEGER NOT NULL,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,released INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS flash_sales(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 0,is_example INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS flash_sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL,product_id INTEGER NOT NULL,flash_price INTEGER NOT NULL,quota INTEGER NOT NULL DEFAULT 0,sold INTEGER NOT NULL DEFAULT 0);`);
// --- Migrasi ulasan: balasan admin, sembunyikan ulasan, foto ulasan ---
addCol('reviews','admin_reply',"TEXT DEFAULT ''");
addCol('reviews','admin_reply_at','TEXT');
addCol('reviews','hidden','INTEGER NOT NULL DEFAULT 0');
addCol('reviews','image_path',"TEXT DEFAULT ''");
const ZONES=['sumatera_barat','sumatera','jawa','kalimantan_sulawesi','indonesia_timur'];
const ZONE_LABEL={sumatera_barat:'Sumatera Barat',sumatera:'Sumatera',jawa:'Jawa',kalimantan_sulawesi:'Kalimantan & Sulawesi',indonesia_timur:'Indonesia Timur'};
const PROVINCE_ZONE={'Sumatera Barat':'sumatera_barat',
 'Aceh':'sumatera','Sumatera Utara':'sumatera','Riau':'sumatera','Kepulauan Riau':'sumatera','Jambi':'sumatera','Sumatera Selatan':'sumatera','Kepulauan Bangka Belitung':'sumatera','Bengkulu':'sumatera','Lampung':'sumatera',
 'DKI Jakarta':'jawa','Daerah Khusus Ibukota Jakarta':'jawa','Jawa Barat':'jawa','Banten':'jawa','Jawa Tengah':'jawa','DI Yogyakarta':'jawa','Daerah Istimewa Yogyakarta':'jawa','Jawa Timur':'jawa',
 'Kalimantan Barat':'kalimantan_sulawesi','Kalimantan Tengah':'kalimantan_sulawesi','Kalimantan Selatan':'kalimantan_sulawesi','Kalimantan Timur':'kalimantan_sulawesi','Kalimantan Utara':'kalimantan_sulawesi','Sulawesi Utara':'kalimantan_sulawesi','Gorontalo':'kalimantan_sulawesi','Sulawesi Tengah':'kalimantan_sulawesi','Sulawesi Barat':'kalimantan_sulawesi','Sulawesi Selatan':'kalimantan_sulawesi','Sulawesi Tenggara':'kalimantan_sulawesi','Bali':'kalimantan_sulawesi','Nusa Tenggara Barat':'kalimantan_sulawesi',
 'Nusa Tenggara Timur':'indonesia_timur','Maluku':'indonesia_timur','Maluku Utara':'indonesia_timur','Papua':'indonesia_timur','Papua Barat':'indonesia_timur','Papua Selatan':'indonesia_timur','Papua Tengah':'indonesia_timur','Papua Pegunungan':'indonesia_timur','Papua Barat Daya':'indonesia_timur'};
function zoneOfProvince(prov){return PROVINCE_ZONE[String(prov||'').trim()]||null}
// Data wilayah Indonesia: API statis gratis emsifa (provinsi/kab-kota/kecamatan/kelurahan/kode pos).
// Di-cache di server; bila API tidak terjangkau, alamat manual tetap diterima (checkout tidak gagal total),
// tetapi bila data wilayah berhasil diambil, kombinasi yang tidak cocok ditolak.
const REGION_API=process.env.REGION_API_BASE||'https://www.emsifa.com/api-wilayah-indonesia/v2';
const regionCache=new Map();
const normRegion=v=>String(v||'').toLowerCase().replace(/^kab\.\s+/,'kabupaten ').replace(/^kec\.\s+/,'kecamatan ').replace(/^kel\.\s+/,'kelurahan ').replace(/[^a-z0-9]+/g,' ').trim();
const stripRegionPrefix=v=>normRegion(v).replace(/^(kabupaten|kota|kecamatan|kelurahan|desa)\s+/,'');
function findRegion(rows,name){
 const exact=rows.find(x=>normRegion(x.name)===normRegion(name));
 if(exact)return exact;
 const loose=rows.filter(x=>stripRegionPrefix(x.name)===stripRegionPrefix(name));
 return loose.length===1?loose[0]:null;
}
const titleRegion=v=>String(v||'').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())
 .replace(/\bDki\b/g,'DKI').replace(/\bDi\b/g,'DI')
 .replace('Daerah Khusus Ibukota Jakarta','DKI Jakarta')
 .replace('Daerah Istimewa Yogyakarta','DI Yogyakarta');
async function fetchRegions(path){
 const hit=regionCache.get(path);
 if(hit&&Date.now()-hit.at<864e5)return hit.data;
 const r=await fetch(REGION_API+path,{signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
 if(!r.ok)throw new Error('Data wilayah tidak tersedia');
 const j=await r.json();const rows=Array.isArray(j)?j:(j.data||[]);
 const data=rows.map(x=>({id:String(x.id),name:titleRegion(x.name),postal_code:x.postal_code||''}));
 regionCache.set(path,{at:Date.now(),data});
 return data;
}
async function validateRegionConsistency(a){
 let provinces;
 try{provinces=await fetchRegions('/provinces.json')}catch{return} // API down: fallback manual
 const prov=findRegion(provinces,a.province);
 if(!prov)throw new Error('Provinsi tidak dikenali, pilih dari daftar');
 let regencies;
 try{regencies=await fetchRegions('/regencies/'+prov.id+'.json')}catch{return}
 const reg=findRegion(regencies,a.city);
 if(!reg)throw new Error('Kabupaten/Kota tidak sesuai dengan provinsi yang dipilih');
 if(a.district){
  let districts;try{districts=await fetchRegions('/districts/'+reg.id+'.json')}catch{return}
  const dist=findRegion(districts,a.district);
  if(!dist)throw new Error('Kecamatan tidak sesuai dengan kabupaten/kota yang dipilih');
  if(a.village){
   let villages;try{villages=await fetchRegions('/villages/'+dist.id+'.json')}catch{return}
   if(villages.length&&!findRegion(villages,a.village))
    throw new Error('Kelurahan/Desa tidak sesuai dengan kecamatan yang dipilih');
  }
 }
}
function seedShipping(){
 if(db.prepare('SELECT COUNT(*) c FROM shipping_services').get().c===0){
  // Tarif seed = ESTIMASI AWAL per kg, wajib disesuaikan admin dengan tarif ekspedisi sebenarnya.
  const rows=[
   ['Ambil di Atelier','Ambil Sendiri','pickup',{sumatera_barat:0,sumatera:0,jawa:0,kalimantan_sulawesi:0,indonesia_timur:0},0,0,0],
   ['SiCepat','Hemat','hemat',{sumatera_barat:12000,sumatera:18000,jawa:28000,kalimantan_sulawesi:45000,indonesia_timur:70000},4,7,1],
   ['Pos Indonesia','Hemat','hemat',{sumatera_barat:11000,sumatera:17000,jawa:26000,kalimantan_sulawesi:42000,indonesia_timur:65000},5,8,2],
   ['JNE','Reguler','reguler',{sumatera_barat:15000,sumatera:22000,jawa:32000,kalimantan_sulawesi:52000,indonesia_timur:80000},2,4,3],
   ['J&T Express','Reguler','reguler',{sumatera_barat:14000,sumatera:21000,jawa:30000,kalimantan_sulawesi:50000,indonesia_timur:78000},2,4,4],
   ['AnterAja','Reguler','reguler',{sumatera_barat:14000,sumatera:20000,jawa:30000,kalimantan_sulawesi:48000,indonesia_timur:75000},2,5,5],
   ['JNE','Next Day','nextday',{sumatera_barat:30000,sumatera:45000,jawa:60000,kalimantan_sulawesi:90000,indonesia_timur:140000},1,2,6],
   ['GoSend / Grab','Instant (Sumatera Barat)','instant',{sumatera_barat:25000,sumatera:null,jawa:null,kalimantan_sulawesi:null,indonesia_timur:null},0,1,7]];
  const st=db.prepare('INSERT INTO shipping_services(courier,service_name,tier,rates_json,eta_min,eta_max,active,sort,created_at) VALUES(?,?,?,?,?,?,1,?,?)');
  rows.forEach(r=>st.run(r[0],r[1],r[2],JSON.stringify(r[3]),r[4],r[5],r[6],new Date().toISOString()));
 }
 // Kupon CONTOH siap pakai tetapi NONAKTIF: Pak memilih mengaktifkannya di dashboard admin.
 if(!setting('promo_examples_seeded')){
  const ins=db.prepare('INSERT OR IGNORE INTO vouchers(code,type,value,min_spend,max_discount,usage_limit,per_user_limit,applies_to,description,is_example,active,created_at) VALUES(?,?,?,?,?,?,?,?,?,1,0,?)');
  const t=new Date().toISOString();
  ins.run('CONTOH10','percent',10,1000000,300000,0,0,'all','CONTOH: diskon 10% maks Rp300.000, min. belanja Rp1.000.000',t);
  ins.run('SELAMATDATANG10','percent',10,1000000,300000,100,1,'all','CONTOH sambutan pelanggan baru: diskon 10% maks Rp300.000, min. Rp1.000.000, 1x per customer',t);
  ins.run('GRATISONGKIR','free_shipping',0,2000000,50000,100,1,'all','CONTOH gratis ongkir maks Rp50.000, min. belanja Rp2.000.000, 1x per customer',t);
  ins.run('PODPBEBAS','percent',5,3000000,500000,50,1,'po','CONTOH khusus Pre-Order: diskon 5% maks Rp500.000, min. PO Rp3.000.000, 1x per customer',t);
  db.prepare("UPDATE vouchers SET is_example=1 WHERE code='CONTOH10'").run();
  // Sesi flash sale CONTOH terjadwal + nonaktif: Pak tinggal mengaktifkan/mengubahnya.
  const prod=db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id LIMIT 1').get();
  if(prod){
   const start=new Date(Date.now()+864e5).toISOString(),end=new Date(Date.now()+2*864e5).toISOString();
   const info=db.prepare('INSERT INTO flash_sales(name,starts_at,ends_at,active,is_example,created_at) VALUES(?,?,?,0,1,?)').run('Flash Sale Contoh (aktifkan di admin)',start,end,t);
   db.prepare('INSERT INTO flash_sale_items(sale_id,product_id,flash_price,quota,sold) VALUES(?,?,?,?,0)')
    .run(info.lastInsertRowid,prod.id,Math.round(prod.price*0.9/1000)*1000,2);
  }
  if(!setting('promo_banner_text'))setSetting('promo_banner_text','Promo Meri Songket — lihat koleksi Ready & Pre-Order DP bebas');
  if(!setting('promo_banner_link'))setSetting('promo_banner_link','#koleksi');
  if(!setting('promo_banner_active'))setSetting('promo_banner_active','0');
  setSetting('promo_examples_seeded','1');
 }
}
function shippingOptions(province,weightGrams,poDays){
 const zone=zoneOfProvince(province);const kg=Math.max(1,Math.ceil((weightGrams||0)/1000));
 const base=Date.now()+(poDays||0)*864e5;
 return db.prepare('SELECT * FROM shipping_services WHERE active=1 ORDER BY sort,id').all().map(svc=>{
  let rates={};try{rates=JSON.parse(svc.rates_json)}catch{}
  const rate=zone?rates[zone]:undefined;
  const available=svc.tier==='pickup'||(rate!==null&&rate!==undefined);
  return{id:svc.id,courier:svc.courier,service_name:svc.service_name,tier:svc.tier,zone,zone_label:zone?ZONE_LABEL[zone]:'',weight_grams:weightGrams,weight_kg:kg,
   rate_per_kg:available?rate:null,cost:available?rate*kg:null,available,eta_min:svc.eta_min,eta_max:svc.eta_max,
   estimate_from:new Date(base+svc.eta_min*864e5).toISOString(),estimate_to:new Date(base+svc.eta_max*864e5).toISOString()};
 });
}
function voucherDiscount(code,subtotal,shippingCost,opts={}){
 if(!code)return{discount:0,voucher:null};
 const fail=()=>{throw new Error('Kode kupon tidak dapat digunakan')};
 const v=db.prepare('SELECT * FROM vouchers WHERE code=?').get(String(code).trim().toUpperCase());
 if(!v||!v.active)fail();
 const t=Date.now();
 if(v.starts_at&&new Date(v.starts_at).getTime()>t)fail();
 if(v.ends_at&&new Date(v.ends_at).getTime()<t)fail();
 if(v.usage_limit>0&&v.used_count>=v.usage_limit)fail();
 if(opts.userId&&v.per_user_limit>0){
  const used=db.prepare('SELECT COUNT(*) c FROM voucher_redemptions WHERE voucher_id=? AND user_id=? AND released=0').get(v.id,opts.userId).c;
  if(used>=v.per_user_limit)fail();}
 const eligible=v.applies_to==='ready'?(opts.readyTotal??subtotal):v.applies_to==='po'?(opts.poTotal??subtotal):subtotal;
 if(eligible<=0||eligible<v.min_spend)fail();
 let d=0;
 if(v.type==='percent')d=Math.floor(eligible*v.value/100);
 else if(v.type==='nominal')d=v.value;
 else if(v.type==='free_shipping')d=shippingCost;
 if(v.max_discount>0)d=Math.min(d,v.max_discount);
 d=Math.max(0,Math.min(d,subtotal+shippingCost));
 if(d<=0)fail();
 return{discount:d,voucher:v};
}
function activeFlashFor(productId){
 const t=new Date().toISOString();
 const row=db.prepare(`SELECT fi.*,fs.name sale_name,fs.starts_at,fs.ends_at FROM flash_sale_items fi JOIN flash_sales fs ON fs.id=fi.sale_id
  WHERE fi.product_id=? AND fs.active=1 AND fs.starts_at<=? AND fs.ends_at>? AND fi.sold<fi.quota ORDER BY fi.flash_price ASC LIMIT 1`).get(productId,t,t);
 return row||null;
}
function maskName(name){const n=String(name||'Customer').trim();const first=n.split(/\s+/)[0]||'Customer';
 return first.length<=2?first+'***':first.slice(0,2)+'***'}
function productStats(productId){
 // Terjual = jumlah item pada pesanan berstatus selesai (completed) saja.
 const sold=db.prepare(`SELECT COALESCE(SUM(oi.qty),0) c FROM order_items oi JOIN orders o ON o.id=oi.order_id
  WHERE oi.product_id=? AND o.status='completed'`).get(productId).c;
 const r=db.prepare('SELECT COUNT(*) c,COALESCE(AVG(rating),0) a FROM reviews WHERE product_id=? AND hidden=0').get(productId);
 return{sold_count:sold,rating_count:r.c,rating_avg:r.c?Math.round(r.a*10)/10:null};
}
function decorateProduct(p){
 if(!p)return p;
 Object.assign(p,productStats(p.id));
 const f=activeFlashFor(p.id);
 p.flash=f?{sale_id:f.sale_id,item_id:f.id,sale_name:f.sale_name,flash_price:f.flash_price,original_price:p.price,remaining_quota:f.quota-f.sold,ends_at:f.ends_at}:null;
 p.effective_price=f?f.flash_price:p.price;
 return p;
}
function releasePromo(order){
 if(order.promo_released)return;
 const items=db.prepare('SELECT * FROM order_items WHERE order_id=?').all(order.id);
 items.forEach(i=>{if(i.flash_sale_item_id&&i.flash_qty>0)db.prepare('UPDATE flash_sale_items SET sold=MAX(0,sold-?) WHERE id=?').run(i.flash_qty,i.flash_sale_item_id)});
 const reds=db.prepare('SELECT * FROM voucher_redemptions WHERE order_id=? AND released=0').all(order.id);
 if(reds.length){reds.forEach(r=>{db.prepare('UPDATE vouchers SET used_count=MAX(0,used_count-1) WHERE id=?').run(r.voucher_id);
   db.prepare('UPDATE voucher_redemptions SET released=1 WHERE id=?').run(r.id)});}
 else if(order.voucher_code){db.prepare('UPDATE vouchers SET used_count=MAX(0,used_count-1) WHERE code=?').run(order.voucher_code)}
 db.prepare('UPDATE orders SET promo_released=1 WHERE id=?').run(order.id);
}
const now=()=>new Date().toISOString();
const addMs=(d,ms)=>new Date(new Date(d).getTime()+ms).toISOString();
function hashPassword(p){const salt=crypto.randomBytes(16).toString('hex');const h=crypto.scryptSync(p,salt,64).toString('hex');return salt+':'+h}
function verifyPassword(p,stored){try{const[salt,h]=stored.split(':');const x=crypto.scryptSync(p,salt,64);return crypto.timingSafeEqual(x,Buffer.from(h,'hex'))}catch{return false}}
function setting(k,def=''){const r=db.prepare('SELECT value FROM settings WHERE key=?').get(k);return r?r.value:def}
function setSetting(k,v){db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,String(v))}
function seed(){
 if(!db.prepare("SELECT id FROM users WHERE email='admin@merisongket.local'").get()){
  const initial=process.env.ADMIN_INITIAL_PASSWORD||crypto.randomBytes(12).toString('base64url');
  db.prepare('INSERT INTO users(name,email,password_hash,role,must_change_password,created_at) VALUES(?,?,?,?,1,?)').run('Admin Meri Songket','admin@merisongket.local',hashPassword(initial),'admin',now());
  if(!process.env.ADMIN_INITIAL_PASSWORD)console.log('Password awal admin (sekali tampil, segera ganti): '+initial);
 }
 // Admin lama yang masih memakai password awal bawaan wajib menggantinya (tetap bisa login).
 if(!setting('admin_must_change_checked')){db.prepare("UPDATE users SET must_change_password=1 WHERE role='admin'").run();setSetting('admin_must_change_checked','1')}
 if(!setting('initial_payment_hours'))setSetting('initial_payment_hours','24');
 if(!setting('settlement_grace_days'))setSetting('settlement_grace_days','7');
 if(!setting('qris_image'))setSetting('qris_image','');
 if(db.prepare('SELECT COUNT(*) c FROM products').get().c===0){
  const items=[
   ['Motif Pucuk Rebung','Koleksi Klasik','Songket Pandai Sikek bermotif pucuk rebung. DATA CONTOH — ganti harga, stok, dan foto dengan data asli.',2850000,'ready',3,0,'/img/motif-pucuk-rebung.png'],
   ['Motif Kaluak Limo','Edisi Terbatas','Motif kaluak limo dengan detail benang emas. DATA CONTOH.',3250000,'ready',2,0,'/img/motif-kaluak-limo.png'],
   ['Songket Detail Emas','Koleksi Bangsawan','Tenun eksklusif dibuat berdasarkan pesanan. DATA CONTOH.',4500000,'po',5,45,'/img/generated-songket-hitam-emas.png'],
   ['Kain Songket Warisan','Koleksi Klasik','Kain panjang songket untuk acara adat dan istimewa. DATA CONTOH.',3750000,'po',4,60,'/img/foto1.png'],
   ['Selendang Songket Pandai Sikek','Selendang','Selendang tenun tangan dari Nagari Pandai Sikek. DATA CONTOH.',1450000,'ready',6,0,'/img/generated-selendang-songket.png'],
   ['Songket Pesanan Khusus','Pesanan Khusus','Warna dan motif dapat didiskusikan dengan admin. DATA CONTOH.',5000000,'po',3,75,'/img/generated-songket-emas-merah.png'],
   ['Kain Tenun Motif Tradisi','Kain Panjang','Kain tenun tradisi Minangkabau. DATA CONTOH.',2650000,'ready',4,0,'/img/meri_songket.png'],
   ['Songket Atelier Meri','Edisi Terbatas','Edisi atelier dengan kuota penenunan terbatas. DATA CONTOH.',5500000,'po',2,90,'/img/proses-penatapan.png']];
  const st=db.prepare('INSERT INTO products(name,category,description,price,type,stock,po_days,image,active,is_example,created_at) VALUES(?,?,?,?,?,?,?,?,1,1,?)');
  items.forEach(x=>st.run(...x,now()));
 }
}
seed();seedShipping();
function notify(userId,title,message,link=''){db.prepare('INSERT INTO notifications(user_id,title,message,link,created_at) VALUES(?,?,?,?,?)').run(userId,title,message,link,now())}
function notifyAdmins(title,message,link=''){db.prepare("SELECT id FROM users WHERE role='admin'").all().forEach(a=>notify(a.id,title,message,link))}
function history(order,event){let h=[];try{h=JSON.parse(order.history||'[]')}catch{}h.push({event,at:now()});return JSON.stringify(h)}
function restoreStock(order){if(!order.stock_reserved)return;const items=db.prepare('SELECT * FROM order_items WHERE order_id=?').all(order.id);const up=db.prepare('UPDATE products SET stock=stock+? WHERE id=?');items.forEach(i=>{if(i.product_id)up.run(i.qty,i.product_id)});db.prepare('UPDATE orders SET stock_reserved=0 WHERE id=?').run(order.id)}
function sweepExpired(){const rows=db.prepare("SELECT * FROM orders WHERE (status='awaiting_payment' AND initial_deadline<?) OR (status='proof_uploaded' AND initial_deadline<?)").all(now(),addMs(now(),-72*36e5));rows.forEach(o=>{restoreStock(o);releasePromo(o);db.prepare("UPDATE payments SET status='rejected',note='Kedaluwarsa otomatis',reviewed_at=? WHERE order_id=? AND status='pending'").run(now(),o.id);db.prepare("UPDATE orders SET status='cancelled',history=?,updated_at=? WHERE id=?").run(history(o,'Pesanan dibatalkan otomatis karena batas pembayaran awal terlewat'),now(),o.id);notify(o.user_id,'Pesanan kedaluwarsa','Pesanan '+o.code+' dibatalkan karena pembayaran awal melewati batas waktu.','#orders')});
 // near settlement notifications once per day-ish: if deadline within 3 days and no similar today
 const soon=db.prepare("SELECT * FROM orders WHERE remaining>0 AND settlement_deadline IS NOT NULL AND settlement_deadline<? AND status IN('processing','awaiting_settlement','verified')").all(addMs(now(),3*864e5));
 soon.forEach(o=>{const today=now().slice(0,10);const exists=db.prepare("SELECT id FROM notifications WHERE user_id=? AND title='Pengingat pelunasan' AND message LIKE ? AND created_at LIKE ?").get(o.user_id,'%'+o.code+'%',today+'%');if(!exists)notify(o.user_id,'Pengingat pelunasan','Batas pelunasan pesanan '+o.code+' adalah '+o.settlement_deadline.slice(0,10)+'.','#orders')});}
function passwordError(pw,email){
 if(String(pw).length>128)return 'Password maksimal 128 karakter';
 if(String(pw).length<8)return 'Password minimal 8 karakter';
 if(!/[0-9]/.test(pw))return 'Password harus mengandung minimal 1 angka';
 if(!/[A-Z]/.test(pw))return 'Password harus mengandung minimal 1 huruf kapital';
 if(!/[a-z]/.test(pw))return 'Password harus mengandung minimal 1 huruf kecil';
 if(!/[^A-Za-z0-9]/.test(pw))return 'Password harus mengandung minimal 1 karakter spesial';
 if(email&&String(pw).toLowerCase()===String(email).toLowerCase())return 'Password tidak boleh sama dengan email';
 return null}
function publicUser(u){return u?{id:u.id,name:u.name,email:u.email,role:u.role,phone:u.phone,address:u.address,title:u.title||'',first_name:u.first_name||'',last_name:u.last_name||'',birth_date:u.birth_date||'',subscribe_info:!!u.subscribe_info,must_change_password:!!u.must_change_password}:null}
function parseCookies(req){const o={};(req.headers.cookie||'').split(';').forEach(p=>{const i=p.indexOf('=');if(i>0)o[p.slice(0,i).trim()]=decodeURIComponent(p.slice(i+1).trim())});return o}
const DUMMY_HASH=hashPassword(crypto.randomBytes(16).toString('hex'));
const sessionHash=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
if(!setting('sessions_hashed')){db.prepare('SELECT token FROM sessions').all().forEach(r=>{try{db.prepare('UPDATE sessions SET token=? WHERE token=?').run(sessionHash(r.token),r.token)}catch{}});setSetting('sessions_hashed','1')}
function currentUser(req){const t=parseCookies(req).session;if(!t)return null;const s=db.prepare('SELECT * FROM sessions WHERE token=? AND expires_at>?').get(sessionHash(t),now());if(!s)return null;return db.prepare('SELECT * FROM users WHERE id=?').get(s.user_id)}
const SECURITY_HEADERS={
 'Content-Security-Policy':"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function send(res,code,obj,headers={}){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(b),...SECURITY_HEADERS,...headers});res.end(b)}
const rateBuckets=new Map();
function rateLimit(req,res,bucket,limit,windowMs,keyExtra=''){
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 const key=bucket+':'+ip+':'+keyExtra;const t=Date.now();
 let arr=(rateBuckets.get(key)||[]).filter(x=>t-x<windowMs);
 if(arr.length>=limit){rateBuckets.set(key,arr);err(res,429,'Terlalu banyak percobaan. Coba lagi nanti.');return false}
 arr.push(t);rateBuckets.set(key,arr);
 if(rateBuckets.size>5000){for(const[k,v]of rateBuckets)if(!v.length||t-v[v.length-1]>windowMs)rateBuckets.delete(k)}
 return true;
}
function isHttps(req){return process.env.COOKIE_SECURE==='1'||String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https'}
function sessionCookie(req,token,maxAge){return 'session='+token+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+maxAge+(isHttps(req)?'; Secure':'')}
function err(res,code,msg){send(res,code,{error:msg})}
function readBody(req,limit=8*1024*1024){return new Promise((resolve,reject)=>{let chunks=[],size=0;req.on('data',c=>{size+=c.length;if(size>limit){reject(new Error('Ukuran data terlalu besar'));req.destroy()}else chunks.push(c)});req.on('end',()=>resolve(Buffer.concat(chunks)));req.on('error',reject)})}
async function jsonBody(req){const ct=String(req.headers['content-type']||'');if(ct&&!ct.includes('application/json'))throw new Error('Format data tidak valid');
 const b=await readBody(req,1024*1024);if(!b.length)return{};try{return JSON.parse(b.toString('utf8'))}catch{throw new Error('Format data tidak valid')}}
function parseMultipart(buf,contentType){const m=/boundary=(.+)$/.exec(contentType||'');if(!m)throw new Error('Format unggahan tidak valid');const boundary=Buffer.from('--'+m[1].trim());const fields={},files={};let start=buf.indexOf(boundary);
 while(start!==-1){let partStart=start+boundary.length;if(buf[partStart]===45&&buf[partStart+1]===45)break;if(buf[partStart]===13)partStart+=2;const headerEnd=buf.indexOf('\r\n\r\n',partStart);if(headerEnd===-1)break;const headers=buf.slice(partStart,headerEnd).toString('utf8');let dataStart=headerEnd+4;let next=buf.indexOf(boundary,dataStart);if(next===-1)break;let dataEnd=next-2;const data=buf.slice(dataStart,dataEnd);const nameM=/name="([^"]+)"/.exec(headers);const fileM=/filename="([^"]*)"/.exec(headers);if(nameM){if(fileM&&fileM[1])files[nameM[1]]={filename:fileM[1],data};else fields[nameM[1]]=data.toString('utf8')}start=next}
 return{fields,files}}
function saveImage(file,prefix){if(!file||!file.data.length)throw new Error('Berkas gambar wajib diunggah');if(file.data.length>5*1024*1024)throw new Error('Gambar maksimal 5 MB');const d=file.data;let ext=null;
 if(d[0]===0x89&&d[1]===0x50&&d[2]===0x4e&&d[3]===0x47)ext='.png';else if(d[0]===0xff&&d[1]===0xd8&&d[2]===0xff)ext='.jpg';else if(d.slice(0,4).toString()==='RIFF'&&d.slice(8,12).toString()==='WEBP')ext='.webp';else throw new Error('Hanya gambar PNG, JPG, atau WEBP yang diterima');
 const name=prefix+'-'+Date.now()+'-'+crypto.randomBytes(16).toString('hex')+ext;
 const priv=prefix.startsWith('bukti')||prefix.startsWith('ulasan');
 fs.writeFileSync(path.join(priv?PRIVATE_UPLOADS:UPLOADS,name),d);
 return priv?'/api/private-files/'+name:'/uploads/'+name}
const int=(v,min=0)=>{const n=Number(v);if(!Number.isInteger(n)||n<min)throw new Error('Nilai angka tidak valid');return n};
const clean=(v,max=500)=>String(v||'').trim().slice(0,max);
function validImageUrl(v){const u=clean(v,1000);if(!u)return'';
 if(u.startsWith('/img/')||u.startsWith('/uploads/produk-')||u.startsWith('https://'))return u;
 throw new Error('URL gambar harus unggahan lokal atau https://')}
function orderDetail(o){o.items=db.prepare('SELECT oi.*,p.image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?').all(o.id);o.reviews=db.prepare('SELECT * FROM reviews WHERE order_id=?').all(o.id);o.payments=db.prepare('SELECT * FROM payments WHERE order_id=? ORDER BY id DESC').all(o.id);try{o.history=JSON.parse(o.history||'[]')}catch{o.history=[]}const u=db.prepare('SELECT name,email,phone FROM users WHERE id=?').get(o.user_id);o.user=u;return o}

async function api(req,res,pathname,query){
 sweepExpired();
 const method=req.method,user=currentUser(req);let m;
 const needUser=()=>{if(!user){err(res,401,'Silakan masuk terlebih dahulu');return false}return true};
 const needAdmin=()=>{if(!user||user.role!=='admin'){err(res,403,'Khusus admin');return false}
  if(user.must_change_password&&method!=='GET'){err(res,403,'Ganti password admin terlebih dahulu di menu Akun & Password');return false}return true};
 if(method!=='GET'&&req.headers.origin){try{const oh=new URL(req.headers.origin).host;if(oh!==req.headers.host)return err(res,403,'Permintaan ditolak')}catch{return err(res,403,'Permintaan ditolak')}}
 try{
  if(pathname==='/api/settings'&&method==='GET')return send(res,200,{qris_image:setting('qris_image'),initial_payment_hours:Number(setting('initial_payment_hours','24')),settlement_grace_days:Number(setting('settlement_grace_days','7')),
   promo_banner:setting('promo_banner_active')==='1'?{text:setting('promo_banner_text'),link:setting('promo_banner_link','#koleksi')}:null});
  if(pathname==='/api/promo'&&method==='GET'){
   const t=now();
   const sales=db.prepare('SELECT * FROM flash_sales WHERE active=1 AND ends_at>? ORDER BY starts_at').all(t).map(sale=>({
    id:sale.id,name:sale.name,starts_at:sale.starts_at,ends_at:sale.ends_at,running:sale.starts_at<=t,
    items:db.prepare(`SELECT fi.id item_id,fi.flash_price,fi.quota,fi.sold,p.* FROM flash_sale_items fi JOIN products p ON p.id=fi.product_id WHERE fi.sale_id=? AND p.active=1`).all(sale.id)
     .map(r=>{const prod=decorateProduct({...r});return{product:prod,flash_price:r.flash_price,original_price:r.price,remaining_quota:Math.max(0,r.quota-r.sold)}})}));
   const freeShip=db.prepare("SELECT COUNT(*) c FROM vouchers WHERE active=1 AND type='free_shipping' AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>?)").get(t,t).c>0;
   return send(res,200,{banner:setting('promo_banner_active')==='1'?{text:setting('promo_banner_text'),link:setting('promo_banner_link','#koleksi')}:null,
    flash_sales:sales,has_free_shipping_coupon:freeShip,
    has_active_coupon:db.prepare('SELECT COUNT(*) c FROM vouchers WHERE active=1').get().c>0});
  }
  if((m=/^\/api\/private-files\/([A-Za-z0-9._-]+)$/.exec(pathname))&&method==='GET'){
   const name=path.basename(m[1]);
   const paths=['/uploads/'+name,'/api/private-files/'+name];
   // Foto ulasan yang tidak disembunyikan admin tampil publik di halaman produk.
   const rev=db.prepare('SELECT * FROM reviews WHERE image_path IN (?,?)').get(paths[0],paths[1]);
   const publicReviewPhoto=rev&&!rev.hidden;
   if(!publicReviewPhoto&&!needUser())return;
   const pay=db.prepare('SELECT p.*,o.user_id owner_id FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.proof_path IN (?,?)').get(paths[0],paths[1]);
   const ord=db.prepare('SELECT * FROM orders WHERE shipment_proof_path IN (?,?) OR delivery_proof_path IN (?,?)').get(paths[0],paths[1],paths[0],paths[1]);
   const ownerId=pay?pay.owner_id:(ord?ord.user_id:(rev?rev.user_id:null));
   if(!publicReviewPhoto&&(ownerId===null||(user.role!=='admin'&&ownerId!==user.id)))return err(res,404,'Berkas tidak ditemukan');
   let file=path.join(PRIVATE_UPLOADS,name);if(!fs.existsSync(file))file=path.join(UPLOADS,name);
   if(!path.resolve(file).startsWith(path.resolve(UPLOADS)))return err(res,403,'Dilarang');
   return fs.readFile(file,(e,data)=>{if(e)return err(res,404,'Berkas tidak ditemukan');
    res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream',
     'Cache-Control':'private, no-store','Content-Disposition':'inline; filename="'+name+'"',...SECURITY_HEADERS});res.end(data)});
  }
  if(pathname==='/api/products'&&method==='GET'){
   let rows=db.prepare('SELECT * FROM products WHERE active=1').all();
   const q=(query.get('q')||'').toLowerCase(),type=query.get('type'),cat=query.get('category'),sort=query.get('sort');
   if(q)rows=rows.filter(p=>(p.name+' '+p.category+' '+p.description).toLowerCase().includes(q));
   if(type)rows=rows.filter(p=>p.type===type); if(cat)rows=rows.filter(p=>p.category===cat);
   if(sort==='price_asc')rows.sort((a,b)=>a.price-b.price); if(sort==='price_desc')rows.sort((a,b)=>b.price-a.price); if(sort==='newest')rows.sort((a,b)=>b.id-a.id);
   const cats=[...new Set(db.prepare('SELECT category FROM products WHERE active=1').all().map(x=>x.category))];
   return send(res,200,{products:rows.map(decorateProduct),categories:cats});
  } 
  if((m=/^\/api\/products\/(\d+)$/.exec(pathname))&&method==='GET'){const p=db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(m[1]);if(!p)return err(res,404,'Produk tidak ditemukan');
   p.reviews=db.prepare(`SELECT r.id,r.rating,r.comment,r.created_at,r.admin_reply,r.admin_reply_at,r.image_path,u.name,
     oi.type item_type FROM reviews r JOIN users u ON u.id=r.user_id
     LEFT JOIN order_items oi ON oi.order_id=r.order_id AND oi.product_id=r.product_id
     WHERE r.product_id=? AND r.hidden=0 ORDER BY r.id DESC LIMIT 50`).all(p.id)
     .map(r=>({...r,name:maskName(r.name)}));
   const bd=db.prepare('SELECT rating,COUNT(*) c FROM reviews WHERE product_id=? AND hidden=0 GROUP BY rating').all(p.id);
   p.rating_breakdown=[5,4,3,2,1].map(star=>({star,count:(bd.find(x=>x.rating===star)||{}).c||0}));
   return send(res,200,{product:decorateProduct(p)})}
  if(pathname==='/api/auth/register'&&method==='POST'){if(!rateLimit(req,res,'register',5,36e5))return;const b=await jsonBody(req);
   const first=clean(b.first_name,60),last=clean(b.last_name,60);
   const name=clean(b.name,100)||clean((first+' '+last).trim(),100);
   const email=clean(b.email,150).toLowerCase(),password=String(b.password||'');
   if(b.email_confirmation!==undefined&&clean(b.email_confirmation,150).toLowerCase()!==email)return err(res,400,'Konfirmasi email tidak sama dengan email');
   if(name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return err(res,400,'Nama dan email valid wajib diisi');
   const pwErr=passwordError(password,email);if(pwErr)return err(res,400,pwErr);
   const birth=clean(b.birth_date,10);
   if(birth&&!/^\d{4}-\d{2}-\d{2}$/.test(birth))return err(res,400,'Tanggal lahir tidak valid');
   let phone=clean(b.phone,30).replace(/[^+0-9]/g,'');
   if(phone&&!phone.startsWith('+'))phone='+62'+phone.replace(/^0/,'');
   if(db.prepare('SELECT id FROM users WHERE email=?').get(email))return err(res,409,'Pendaftaran tidak dapat diproses. Jika Anda sudah punya akun, silakan masuk.');
   const info=db.prepare('INSERT INTO users(name,email,password_hash,role,phone,address,title,first_name,last_name,birth_date,subscribe_info,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(name,email,hashPassword(password),'user',phone,clean(b.address,500),clean(b.title,20),first,last,birth,b.subscribe_info?1:0,now());
   const u=db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);return login(req,res,u)}
  if(pathname==='/api/auth/login'&&method==='POST'){const b=await jsonBody(req);const email=clean(b.email,150).toLowerCase();
   if(!rateLimit(req,res,'login',10,15*6e4,email))return;
   const u=db.prepare('SELECT * FROM users WHERE email=?').get(email);
   const pw=String(b.password||'');
   const ok=pw.length<=128&&verifyPassword(pw,u?u.password_hash:DUMMY_HASH);
   if(!u||!ok)return err(res,401,'Email atau password salah');return login(req,res,u)}
  function login(req,res,u){const token=crypto.randomBytes(32).toString('hex');
   const days=u.role==='admin'?7:30;
   db.prepare('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)').run(sessionHash(token),u.id,addMs(now(),days*864e5));
   return send(res,200,{user:publicUser(u)},{'Set-Cookie':sessionCookie(req,token,days*86400)})}
  if(pathname==='/api/auth/logout'&&method==='POST'){const t=parseCookies(req).session;if(t)db.prepare('DELETE FROM sessions WHERE token=?').run(sessionHash(t));return send(res,200,{ok:true},{'Set-Cookie':sessionCookie(req,'',0)})}
  if(pathname==='/api/me'&&method==='GET')return send(res,200,{user:publicUser(user)});
  if(pathname==='/api/me'&&method==='PUT'){if(!needUser())return;const b=await jsonBody(req);const first=b.first_name!==undefined?clean(b.first_name,60):(user.first_name||''),last=b.last_name!==undefined?clean(b.last_name,60):(user.last_name||'');
   const fullName=clean(b.name,100)||clean((first+' '+last).trim(),100)||user.name;
   db.prepare('UPDATE users SET name=?,phone=?,address=?,title=?,first_name=?,last_name=?,birth_date=?,subscribe_info=? WHERE id=?')
    .run(fullName,clean(b.phone,30),clean(b.address,500),b.title!==undefined?clean(b.title,20):(user.title||''),first,last,
     b.birth_date!==undefined?clean(b.birth_date,10):(user.birth_date||''),b.subscribe_info!==undefined?(b.subscribe_info?1:0):(user.subscribe_info||0),user.id);return send(res,200,{user:publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(user.id))})}
  if(pathname==='/api/me/change-password'&&method==='POST'){if(!needUser())return;const b=await jsonBody(req);if(!verifyPassword(String(b.current_password||''),user.password_hash))return err(res,400,'Password saat ini salah');const pwErr=passwordError(String(b.new_password||''),user.email);if(pwErr)return err(res,400,pwErr);db.prepare('UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?').run(hashPassword(String(b.new_password)),user.id);
   const cur=parseCookies(req).session;if(cur)db.prepare('DELETE FROM sessions WHERE user_id=? AND token<>?').run(user.id,sessionHash(cur));
   else db.prepare('DELETE FROM sessions WHERE user_id=?').run(user.id);
   return send(res,200,{ok:true,user:publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(user.id))})}
  if(pathname==='/api/wishlist'&&method==='GET'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Wishlist khusus customer');const rows=db.prepare('SELECT p.* FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=?').all(user.id);return send(res,200,{products:rows})}
  if((m=/^\/api\/wishlist\/(\d+)$/.exec(pathname))&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Wishlist khusus customer');const ex=db.prepare('SELECT * FROM wishlist WHERE user_id=? AND product_id=?').get(user.id,m[1]);if(ex){db.prepare('DELETE FROM wishlist WHERE user_id=? AND product_id=?').run(user.id,m[1]);return send(res,200,{wishlisted:false})}db.prepare('INSERT INTO wishlist(user_id,product_id) VALUES(?,?)').run(user.id,m[1]);return send(res,200,{wishlisted:true})}
  if(pathname==='/api/notifications'&&method==='GET'){if(!needUser())return;return send(res,200,{notifications:db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(user.id)})}
  if(pathname==='/api/notifications/read'&&method==='POST'){if(!needUser())return;db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=?').run(user.id);return send(res,200,{ok:true})}

  if(pathname.startsWith('/api/regions/')&&method==='GET'){
   const kind=pathname.slice('/api/regions/'.length);
   const parent=String(query.get('parent_id')||'');
   const validId=/^[0-9.]+$/.test(parent);
   try{
    if(kind==='provinces')return send(res,200,{regions:await fetchRegions('/provinces.json')});
    if(kind==='regencies'&&validId)return send(res,200,{regions:await fetchRegions('/regencies/'+parent+'.json')});
    if(kind==='districts'&&validId)return send(res,200,{regions:await fetchRegions('/districts/'+parent+'.json')});
    if(kind==='villages'&&validId)return send(res,200,{regions:await fetchRegions('/villages/'+parent+'.json')});
   }catch{return err(res,502,'Data wilayah sedang tidak terjangkau, silakan isi manual')}
   return err(res,400,'Permintaan data wilayah tidak valid')}
  if(pathname==='/api/addresses'&&method==='GET'){if(!needUser())return;return send(res,200,{addresses:db.prepare('SELECT * FROM addresses WHERE user_id=? ORDER BY is_main DESC,id DESC').all(user.id)})}
  if(pathname==='/api/addresses'&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Alamat khusus customer');const b=await jsonBody(req);
   const a=validateAddress(b);await validateRegionConsistency(a);const count=db.prepare('SELECT COUNT(*) c FROM addresses WHERE user_id=?').get(user.id).c;
   if(a.is_main||count===0){db.prepare('UPDATE addresses SET is_main=0 WHERE user_id=?').run(user.id);a.is_main=1}
   const info=db.prepare('INSERT INTO addresses(user_id,label,recipient_name,phone,province,city,district,village,postal_code,detail,note,is_main,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(user.id,a.label,a.recipient_name,a.phone,a.province,a.city,a.district,a.village,a.postal_code,a.detail,a.note,a.is_main,now(),now());
   return send(res,201,{address:db.prepare('SELECT * FROM addresses WHERE id=?').get(info.lastInsertRowid)})}
  if((m=/^\/api\/addresses\/(\d+)$/.exec(pathname))&&method==='PUT'){if(!needUser())return;const ex=db.prepare('SELECT * FROM addresses WHERE id=? AND user_id=?').get(m[1],user.id);if(!ex)return err(res,404,'Alamat tidak ditemukan');
   const a=validateAddress(await jsonBody(req));
   const regionUnchanged=normRegion(a.province)===normRegion(ex.province)&&normRegion(a.city)===normRegion(ex.city)
    &&normRegion(a.district)===normRegion(ex.district)&&normRegion(a.village)===normRegion(ex.village);
   if(!regionUnchanged)await validateRegionConsistency(a);
   if(a.is_main)db.prepare('UPDATE addresses SET is_main=0 WHERE user_id=?').run(user.id);
   db.prepare('UPDATE addresses SET label=?,recipient_name=?,phone=?,province=?,city=?,district=?,village=?,postal_code=?,detail=?,note=?,is_main=?,updated_at=? WHERE id=?')
    .run(a.label,a.recipient_name,a.phone,a.province,a.city,a.district,a.village,a.postal_code,a.detail,a.note,a.is_main,now(),ex.id);
   return send(res,200,{address:db.prepare('SELECT * FROM addresses WHERE id=?').get(ex.id)})}
  if((m=/^\/api\/addresses\/(\d+)$/.exec(pathname))&&method==='DELETE'){if(!needUser())return;
   const ex=db.prepare('SELECT * FROM addresses WHERE id=? AND user_id=?').get(m[1],user.id);
   db.prepare('DELETE FROM addresses WHERE id=? AND user_id=?').run(m[1],user.id);
   if(ex&&ex.is_main){const next=db.prepare('SELECT id FROM addresses WHERE user_id=? ORDER BY id DESC LIMIT 1').get(user.id);
    if(next)db.prepare('UPDATE addresses SET is_main=1 WHERE id=?').run(next.id)}
   return send(res,200,{ok:true})}
  function validateAddress(b){
   const a={label:clean(b.label,40)||'Rumah',recipient_name:clean(b.recipient_name||b.customer_name,100),phone:clean(b.phone||b.customer_phone,30),
    province:clean(b.province,60),city:clean(b.city,80),district:clean(b.district,80),village:clean(b.village,80),
    postal_code:clean(b.postal_code,10),detail:clean(b.detail||b.customer_address,500),note:clean(b.note,300),is_main:b.is_main?1:0};
   if(!a.recipient_name||!a.phone||!a.province||!a.city||!a.district||!a.detail)throw new Error('Nama penerima, nomor HP, provinsi, kabupaten/kota, kecamatan, dan alamat lengkap wajib diisi');
   if(a.postal_code&&!/^\d{5}$/.test(a.postal_code))throw new Error('Kode pos harus 5 angka');
   if(!zoneOfProvince(a.province))throw new Error('Provinsi tidak dikenali, pilih dari daftar');
   return a}
  if(pathname==='/api/shipping/quote'&&method==='GET'){
   const province=query.get('province')||'',weight=Number(query.get('weight_grams')||0),poDays=Number(query.get('po_days')||0);
   return send(res,200,{zone:zoneOfProvince(province),options:shippingOptions(province,weight,poDays)})}
  if(pathname==='/api/vouchers/validate'&&method==='POST'){if(!needUser())return;if(!rateLimit(req,res,'voucher',20,10*6e4,String(user.id)))return;const b=await jsonBody(req);
   const r=voucherDiscount(clean(b.code,40),int(b.subtotal,0),int(b.shipping_cost,0),{userId:user.id,readyTotal:int(b.ready_total||0,0),poTotal:int(b.po_total||0,0)});
   return send(res,200,{discount:r.discount,code:r.voucher?r.voucher.code:''})}
  if((m=/^\/api\/orders\/(\d+)\/complete$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   if(o.status!=='shipped')return err(res,400,'Pesanan hanya dapat diselesaikan setelah dikirim');
   db.prepare("UPDATE orders SET status='completed',history=?,updated_at=? WHERE id=?").run(history(o,'Pesanan diterima dan diselesaikan customer'),now(),o.id);
   notifyAdmins('Pesanan selesai','Pesanan '+o.code+' telah diterima customer.','#admin-orders');
   return send(res,200,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
  if((m=/^\/api\/orders\/(\d+)\/reviews$/.exec(pathname))&&method==='POST'){if(!needUser())return;
   if(user.role==='admin')return err(res,403,'Penilaian khusus customer');
   if(!rateLimit(req,res,'review',10,36e5,String(user.id)))return;
   const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   if(o.status!=='completed')return err(res,400,'Penilaian hanya setelah pesanan selesai');
   let b={},photo=null;
   if(String(req.headers['content-type']||'').includes('multipart/form-data')){
    const parsed=parseMultipart(await readBody(req),req.headers['content-type']);b=parsed.fields;photo=parsed.files.photo||null;
   }else b=await jsonBody(req);
   const rating=int(b.rating,1);if(rating>5)return err(res,400,'Bintang 1 sampai 5');
   const item=db.prepare('SELECT * FROM order_items WHERE order_id=? AND product_id=?').get(o.id,int(b.product_id,1));
   if(!item)return err(res,400,'Produk tidak ada di pesanan ini');
   let imagePath='';
   if(photo&&photo.data.length)imagePath=saveImage(photo,'ulasan');
   try{db.prepare('INSERT INTO reviews(order_id,product_id,user_id,rating,comment,created_at,image_path) VALUES(?,?,?,?,?,?,?)')
     .run(o.id,item.product_id,user.id,rating,clean(b.comment,500),now(),imagePath)}
   catch(e){if(imagePath){try{fs.unlinkSync(path.join(PRIVATE_UPLOADS,path.basename(imagePath)))}catch{}}
    return err(res,409,'Produk ini sudah dinilai untuk pesanan tersebut')}
   notifyAdmins('Penilaian baru','Customer memberi penilaian '+rating+' bintang untuk '+item.name+'.','#admin-reviews');
   return send(res,201,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
  if(pathname==='/api/orders'&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Admin tidak membuat pesanan customer');
   if(!rateLimit(req,res,'checkout',10,36e5,String(user.id)))return;
   const unpaid=db.prepare("SELECT COUNT(*) c FROM orders WHERE user_id=? AND status IN('awaiting_payment','proof_uploaded')").get(user.id).c;
   if(unpaid>=5)return err(res,429,'Terlalu banyak pesanan belum dibayar. Selesaikan atau batalkan pesanan sebelumnya.');
   const b=await jsonBody(req);if(!Array.isArray(b.items)||!b.items.length)return err(res,400,'Keranjang kosong');
   // Alamat: dari alamat tersimpan, objek alamat baru, atau format lama
   let addr=null;
   if(b.address_id){addr=db.prepare('SELECT * FROM addresses WHERE id=? AND user_id=?').get(int(b.address_id,1),user.id);if(!addr)return err(res,400,'Alamat tidak ditemukan')}
   else if(b.address&&typeof b.address==='object'){addr=validateAddress(b.address);await validateRegionConsistency(addr);
    if(b.save_address!==false){const count=db.prepare('SELECT COUNT(*) c FROM addresses WHERE user_id=?').get(user.id).c;
     if(addr.is_main||count===0){db.prepare('UPDATE addresses SET is_main=0 WHERE user_id=?').run(user.id);addr.is_main=1}
     db.prepare('INSERT INTO addresses(user_id,label,recipient_name,phone,province,city,district,village,postal_code,detail,note,is_main,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(user.id,addr.label,addr.recipient_name,addr.phone,addr.province,addr.city,addr.district,addr.village,addr.postal_code,addr.detail,addr.note,addr.is_main,now(),now());}}
   else{const name=clean(b.customer_name,100),phone=clean(b.customer_phone,30),address=clean(b.customer_address,500);
    if(!name||!phone||!address)return err(res,400,'Alamat pengiriman wajib diisi lengkap');
    addr={label:'Rumah',recipient_name:name,phone,province:'Sumatera Barat',city:'',district:'',village:'',postal_code:'',detail:address,note:''}}
   const fullAddress=[addr.detail,addr.village,addr.district,addr.city,addr.province,addr.postal_code].filter(Boolean).join(', ');
   let readyTotal=0,poTotal=0,maxDays=0,totalWeight=0;const lines=[];
   db.exec('BEGIN');
   try{
    const merged=new Map();
    for(const it of b.items){const pid=int(it.product_id,1),qty=int(it.qty,1);merged.set(pid,(merged.get(pid)||0)+qty)}
    if(merged.size>20)throw new Error('Terlalu banyak jenis produk dalam satu pesanan');
    let totalQty=0;
    for(const[pid,qty]of merged){totalQty+=qty;if(qty>20||totalQty>50)throw new Error('Jumlah produk dalam satu pesanan melebihi batas');
     const p=db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(pid);if(!p)throw new Error('Produk tidak ditemukan');if(p.stock<qty)throw new Error('Stok/kuota '+p.name+' tidak mencukupi');
     db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(qty,p.id);
     totalWeight+=(p.weight_grams||500)*qty;
     const flash=activeFlashFor(p.id);
     const flashQty=flash?Math.min(qty,flash.quota-flash.sold):0;
     const lineTotal=flashQty*(flash?flash.flash_price:p.price)+(qty-flashQty)*p.price;
     if(flash&&flashQty>0)db.prepare('UPDATE flash_sale_items SET sold=sold+? WHERE id=?').run(flashQty,flash.id);
     if(p.type==='ready')readyTotal+=lineTotal;else{poTotal+=lineTotal;maxDays=Math.max(maxDays,p.po_days)}
     lines.push({p,qty,flash,flashQty,lineTotal,unitPrice:Math.round(lineTotal/qty)});}
    let dp=0;if(poTotal>0){dp=int(b.dp_amount,1);if(dp>poTotal)throw new Error('DP tidak boleh melebihi total PO')}
    const total=readyTotal+poTotal;
    // Ekspedisi & ongkir (dihitung ulang di server dari berat + zona provinsi)
    const options=shippingOptions(addr.province,totalWeight,maxDays);
    let ship=options.find(o=>o.id===Number(b.shipping_service_id))||options.find(o=>o.tier==='pickup');
    if(!ship||!ship.available)throw new Error('Opsi pengiriman tidak tersedia untuk alamat tujuan');
    const shippingCost=ship.cost;
    // Voucher (diskon mengurangi pembayaran sekarang)
    const vd=voucherDiscount(clean(b.voucher_code,40),total,shippingCost,{userId:user.id,readyTotal,poTotal});
    let discount=Math.min(vd.discount,readyTotal+dp+shippingCost);
    const grandTotal=total+shippingCost-discount;
    const initialDue=readyTotal+dp+shippingCost-discount,remaining=poTotal-dp;
    const code='MS-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomBytes(2).toString('hex').toUpperCase();
    const initialDeadline=addMs(now(),Number(setting('initial_payment_hours','24'))*36e5);
    const poEstimate=poTotal?addMs(now(),maxDays*864e5):null;
    const settleDeadline=poEstimate&&remaining>0?addMs(poEstimate,Number(setting('settlement_grace_days','7'))*864e5):null;
    const hist=JSON.stringify([{event:'Pesanan dibuat, menunggu pembayaran',at:now()}]);
    const info=db.prepare(`INSERT INTO orders(code,user_id,status,ready_total,po_total,total,dp_amount,initial_due,remaining,initial_deadline,po_estimate_date,settlement_deadline,customer_name,customer_phone,customer_address,note,history,created_at,updated_at,shipping_service_id,shipping_courier,shipping_service,shipping_zone,shipping_cost,shipping_eta_min,shipping_eta_max,discount_amount,voucher_code,grand_total,ship_label,ship_province,ship_city,ship_district,ship_village,ship_postal,ship_detail,ship_note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
     .run(code,user.id,'awaiting_payment',readyTotal,poTotal,total,dp,initialDue,remaining,initialDeadline,poEstimate,settleDeadline,addr.recipient_name,addr.phone,fullAddress,clean(b.note,500),hist,now(),now(),
      ship.id,ship.courier,ship.service_name,ship.zone||'',shippingCost,ship.eta_min,ship.eta_max,discount,vd.voucher?vd.voucher.code:'',grandTotal,
      addr.label||'Rumah',addr.province,addr.city,addr.district,addr.village||'',addr.postal_code||'',addr.detail,addr.note||'');
    const oid=info.lastInsertRowid;const st=db.prepare('INSERT INTO order_items(order_id,product_id,name,type,price,qty,po_days,weight_grams,original_price,flash_qty,flash_sale_item_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
    lines.forEach(({p,qty,flash,flashQty,unitPrice})=>st.run(oid,p.id,p.name,p.type,unitPrice,qty,p.po_days,p.weight_grams||500,p.price,flashQty,flash&&flashQty>0?flash.id:null));
    if(vd.voucher){db.prepare('UPDATE vouchers SET used_count=used_count+1 WHERE id=?').run(vd.voucher.id);
     db.prepare('INSERT INTO voucher_redemptions(voucher_id,order_id,user_id,created_at) VALUES(?,?,?,?)').run(vd.voucher.id,oid,user.id,now());}
    db.exec('COMMIT');
    notifyAdmins('Pesanan baru','Pesanan '+code+' menunggu pembayaran.','#admin-orders');
    notify(user.id,'Pesanan dibuat','Pesanan '+code+' menunggu pembayaran sebelum '+initialDeadline.slice(0,16).replace('T',' ')+'.','#orders');
    return send(res,201,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(oid))});
   }catch(e){db.exec('ROLLBACK');throw e}
  }
  if(pathname==='/api/orders'&&method==='GET'){if(!needUser())return;const rows=user.role==='admin'?db.prepare('SELECT * FROM orders ORDER BY id DESC').all():db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(user.id);return send(res,200,{orders:rows.map(orderDetail)})}
  if((m=/^\/api\/orders\/(\d+)$/.exec(pathname))&&method==='GET'){if(!needUser())return;const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);if(!o||(user.role!=='admin'&&o.user_id!==user.id))return err(res,404,'Pesanan tidak ditemukan');return send(res,200,{order:orderDetail(o)})}
  if((m=/^\/api\/orders\/(\d+)\/payments$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);const kind=fields.kind;
   let amount;if(kind==='initial'){if(o.status!=='awaiting_payment')return err(res,400,'Pembayaran awal tidak dapat diunggah pada status ini');
    if(o.initial_deadline&&new Date(o.initial_deadline).getTime()<Date.now())return err(res,400,'Batas pembayaran awal sudah terlewat');
    amount=o.initial_due}
   else if(kind==='settlement'){if(!['processing','awaiting_settlement','verified','packing'].includes(o.status)||o.remaining<=0)return err(res,400,'Pelunasan belum dapat diunggah');
    if(o.settlement_deadline&&new Date(o.settlement_deadline).getTime()<Date.now())return err(res,400,'Batas pelunasan sudah terlewat. Hubungi admin melalui concierge.');
    amount=o.remaining}
   else return err(res,400,'Jenis pembayaran tidak valid');
   if(db.prepare("SELECT id FROM payments WHERE order_id=? AND kind=? AND status='pending'").get(o.id,kind))return err(res,409,'Bukti pembayaran sebelumnya masih menunggu verifikasi');
   const proof=saveImage(files.proof,'bukti');
   db.prepare('INSERT INTO payments(order_id,user_id,kind,amount,proof_path,created_at) VALUES(?,?,?,?,?,?)').run(o.id,user.id,kind,amount,proof,now());
   const newStatus=kind==='initial'?'proof_uploaded':o.status;
   db.prepare('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?').run(newStatus,history(o,kind==='initial'?'Bukti pembayaran awal diunggah':'Bukti pelunasan diunggah'),now(),o.id);
   notifyAdmins('Bukti pembayaran masuk','Pesanan '+o.code+' mengunggah bukti '+(kind==='initial'?'pembayaran awal':'pelunasan')+'.','#admin-orders');
   return send(res,201,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
  if((m=/^\/api\/orders\/(\d+)\/cancel$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);if(!o||(user.role!=='admin'&&o.user_id!==user.id))return err(res,404,'Pesanan tidak ditemukan');
   if(['shipped','completed','cancelled'].includes(o.status))return err(res,400,'Pesanan yang sudah dikirim/selesai/batal tidak dapat dibatalkan');
   if(!['awaiting_payment','proof_uploaded'].includes(o.status)&&user.role!=='admin')return err(res,400,'Pesanan tidak dapat dibatalkan pada status ini');
   restoreStock(o);releasePromo(o);db.prepare("UPDATE orders SET status='cancelled',history=?,updated_at=? WHERE id=?").run(history(o,'Pesanan dibatalkan'),now(),o.id);
   notify(o.user_id,'Pesanan dibatalkan','Pesanan '+o.code+' telah dibatalkan.','#orders');notifyAdmins('Pesanan dibatalkan','Pesanan '+o.code+' dibatalkan.','#admin-orders');
   return send(res,200,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
  // ADMIN
  if(pathname.startsWith('/api/admin/')){if(!needAdmin())return;
   if(pathname==='/api/admin/stats'&&method==='GET'){
    const revenue=db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE status='verified'").get().s;
    const byStatus=db.prepare('SELECT status,COUNT(*) c FROM orders GROUP BY status').all();
    const near=db.prepare("SELECT * FROM orders WHERE remaining>0 AND settlement_deadline IS NOT NULL AND settlement_deadline<? AND status NOT IN('completed','cancelled','paid_in_full','shipped') ORDER BY settlement_deadline").all(addMs(now(),7*864e5)).map(orderDetail);
    return send(res,200,{revenue,orders:db.prepare('SELECT COUNT(*) c FROM orders').get().c,products:db.prepare('SELECT COUNT(*) c FROM products').get().c,users:db.prepare("SELECT COUNT(*) c FROM users WHERE role='user'").get().c,by_status:byStatus,near_settlement:near});}
   if(pathname==='/api/admin/users'&&method==='GET')return send(res,200,{users:db.prepare('SELECT id,name,email,role,phone,title,first_name,last_name,subscribe_info,created_at FROM users ORDER BY id DESC').all()});
   if(pathname==='/api/admin/reviews'&&method==='GET'){
    const reviews=db.prepare(`SELECT r.*,p.name product_name,p.image product_image,u.name customer_name,u.email customer_email,o.code order_code
     FROM reviews r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.user_id JOIN orders o ON o.id=r.order_id
     ORDER BY r.id DESC LIMIT 200`).all();
    const summary=db.prepare('SELECT COUNT(*) total,SUM(CASE WHEN admin_reply IS NULL OR admin_reply=\'\' THEN 1 ELSE 0 END) unreplied,SUM(hidden) hidden_count FROM reviews').get();
    return send(res,200,{reviews,summary});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/reply$/.exec(pathname))&&method==='POST'){
    const r=db.prepare('SELECT * FROM reviews WHERE id=?').get(m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    const b=await jsonBody(req);const reply=clean(b.reply,1000);
    if(reply){db.prepare('UPDATE reviews SET admin_reply=?,admin_reply_at=? WHERE id=?').run(reply,now(),r.id);
     const prod=db.prepare('SELECT name FROM products WHERE id=?').get(r.product_id);
     notify(r.user_id,'Balasan dari Meri Songket','Admin membalas penilaian Anda untuk '+(prod?prod.name:'produk')+'.','#produk-'+r.product_id);}
    else db.prepare("UPDATE reviews SET admin_reply='',admin_reply_at=NULL WHERE id=?").run(r.id);
    return send(res,200,{review:db.prepare('SELECT * FROM reviews WHERE id=?').get(r.id)});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/reply$/.exec(pathname))&&method==='DELETE'){
    const r=db.prepare('SELECT * FROM reviews WHERE id=?').get(m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    db.prepare("UPDATE reviews SET admin_reply='',admin_reply_at=NULL WHERE id=?").run(r.id);
    return send(res,200,{ok:true});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/hide$/.exec(pathname))&&method==='POST'){
    const r=db.prepare('SELECT * FROM reviews WHERE id=?').get(m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    const b=await jsonBody(req);const hidden=b.hidden===undefined?(r.hidden?0:1):(b.hidden?1:0);
    db.prepare('UPDATE reviews SET hidden=? WHERE id=?').run(hidden,r.id);
    return send(res,200,{review:db.prepare('SELECT * FROM reviews WHERE id=?').get(r.id)});}
   if(pathname==='/api/admin/products'&&method==='GET')return send(res,200,{products:db.prepare('SELECT * FROM products ORDER BY id DESC').all()});
   if(pathname==='/api/admin/products'&&method==='POST'){const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);
    const type=fields.type;if(!['ready','po'].includes(type))return err(res,400,'Tipe produk tidak valid');
    let image=validImageUrl(fields.image_url);if(files.image&&files.image.data.length)image=saveImage(files.image,'produk');
    const info=db.prepare('INSERT INTO products(name,category,description,price,type,stock,po_days,image,active,is_example,created_at,weight_grams) VALUES(?,?,?,?,?,?,?,?,?,0,?,?)')
     .run(clean(fields.name,150),clean(fields.category,100),clean(fields.description,1000),int(fields.price,1),type,int(fields.stock,0),type==='po'?int(fields.po_days,1):0,image,fields.active==='0'?0:1,now(),Math.max(1,int(fields.weight_grams||500,0)));
    return send(res,201,{product:db.prepare('SELECT * FROM products WHERE id=?').get(info.lastInsertRowid)})}
   if((m=/^\/api\/admin\/products\/(\d+)$/.exec(pathname))&&method==='PUT'){const p=db.prepare('SELECT * FROM products WHERE id=?').get(m[1]);if(!p)return err(res,404,'Produk tidak ditemukan');
    const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);let image=validImageUrl(fields.image_url)||p.image;if(files.image&&files.image.data.length)image=saveImage(files.image,'produk');
    const type=fields.type||p.type;db.prepare('UPDATE products SET name=?,category=?,description=?,price=?,type=?,stock=?,po_days=?,image=?,active=?,is_example=0,weight_grams=? WHERE id=?')
     .run(clean(fields.name,150)||p.name,clean(fields.category,100)||p.category,clean(fields.description,1000),int(fields.price,1),type,int(fields.stock,0),type==='po'?int(fields.po_days,1):0,image,fields.active==='0'?0:1,Math.max(1,int(fields.weight_grams||p.weight_grams||500,0)),p.id);
    return send(res,200,{product:db.prepare('SELECT * FROM products WHERE id=?').get(p.id)})}
   if((m=/^\/api\/admin\/products\/(\d+)$/.exec(pathname))&&method==='DELETE'){db.prepare('UPDATE products SET active=0 WHERE id=?').run(m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/settings'&&method==='PUT'){const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);
    if(fields.initial_payment_hours!==undefined)setSetting('initial_payment_hours',int(fields.initial_payment_hours,1));
    if(fields.settlement_grace_days!==undefined)setSetting('settlement_grace_days',int(fields.settlement_grace_days,0));
    if(files.qris&&files.qris.data.length)setSetting('qris_image',saveImage(files.qris,'qris'));
    if(fields.promo_banner_text!==undefined)setSetting('promo_banner_text',clean(fields.promo_banner_text,200));
    if(fields.promo_banner_link!==undefined){const link=clean(fields.promo_banner_link,300);
     if(link&&!(link.startsWith('#')||link.startsWith('https://')))return err(res,400,'Tautan banner harus halaman toko (#...) atau https://');
     setSetting('promo_banner_link',link||'#koleksi')}
    if(fields.promo_banner_active!==undefined)setSetting('promo_banner_active',fields.promo_banner_active==='1'?'1':'0');
    return send(res,200,{qris_image:setting('qris_image'),initial_payment_hours:Number(setting('initial_payment_hours')),settlement_grace_days:Number(setting('settlement_grace_days')),
     promo_banner:setting('promo_banner_active')==='1'?{text:setting('promo_banner_text'),link:setting('promo_banner_link','#koleksi')}:null,
     promo_banner_text:setting('promo_banner_text'),promo_banner_link:setting('promo_banner_link','#koleksi'),promo_banner_active:setting('promo_banner_active')==='1'})}
   if((m=/^\/api\/admin\/payments\/(\d+)\/(verify|reject)$/.exec(pathname))&&method==='POST'){const pay=db.prepare('SELECT * FROM payments WHERE id=?').get(m[1]);if(!pay||pay.status!=='pending')return err(res,404,'Pembayaran pending tidak ditemukan');
    const b=await jsonBody(req);const o=db.prepare('SELECT * FROM orders WHERE id=?').get(pay.order_id);
    if(!o||['cancelled','completed','shipped'].includes(o.status))return err(res,400,'Pembayaran pesanan dengan status ini tidak dapat diproses');
    if(pay.kind==='initial'&&o.status!=='proof_uploaded')return err(res,400,'Pembayaran awal tidak menunggu verifikasi');
    if(pay.kind==='settlement'&&(o.remaining<=0||!['processing','awaiting_settlement','verified','packing'].includes(o.status)))return err(res,400,'Pelunasan tidak menunggu verifikasi');
    if(m[2]==='reject'){db.prepare("UPDATE payments SET status='rejected',note=?,reviewed_at=? WHERE id=?").run(clean(b.note,500),now(),pay.id);
     const back=pay.kind==='initial'?'awaiting_payment':(o.status==='proof_uploaded'?'awaiting_settlement':o.status);
     db.prepare('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?').run(back,history(o,'Bukti '+(pay.kind==='initial'?'pembayaran awal':'pelunasan')+' ditolak: '+clean(b.note,200)),now(),o.id);
     notify(o.user_id,'Bukti pembayaran ditolak','Pesanan '+o.code+': '+clean(b.note,200)+' Silakan unggah ulang.','#orders');}
    else{db.prepare("UPDATE payments SET status='verified',note=?,reviewed_at=? WHERE id=?").run(clean(b.note,500),now(),pay.id);
     let st,event;if(pay.kind==='initial'){st=o.remaining>0?'verified':'paid_in_full';event=o.remaining>0?'Pembayaran awal terverifikasi, pesanan siap diproses/ditenun':'Pembayaran terverifikasi dan lunas'}
     else{st='paid_in_full';event='Pelunasan terverifikasi, pesanan lunas'}
     if(pay.kind==='settlement')db.prepare('UPDATE orders SET remaining=0 WHERE id=?').run(o.id);
     db.prepare('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?').run(st,history(o,event),now(),o.id);
     notify(o.user_id,'Pembayaran terverifikasi','Pesanan '+o.code+': '+event+'.','#orders');}
    return send(res,200,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
   if((m=/^\/api\/admin\/orders\/(\d+)\/status$/.exec(pathname))&&method==='POST'){const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);if(!o)return err(res,404,'Pesanan tidak ditemukan');const b=await jsonBody(req);const target=b.status;
    const allowed={verified:['processing','packing'],processing:['awaiting_settlement','packing'],awaiting_settlement:[],paid_in_full:['processing','packing'],packing:['shipped'],shipped:['completed']};
    if(!(allowed[o.status]||[]).includes(target))return err(res,400,'Perubahan status tidak valid dari '+o.status+' ke '+target);
    if(target==='awaiting_settlement'&&o.remaining<=0)return err(res,400,'Tidak ada sisa pelunasan');
    if(target==='packing'&&o.remaining>0)return err(res,400,'Pesanan belum lunas (sisa pelunasan PO masih ada), belum dapat dikemas. Minta dan verifikasi pelunasan dulu.');
    let courier=o.shipping_courier,resi=o.tracking_number,shippedAt=o.shipped_at;
    if(target==='shipped'){
     if(o.remaining>0)return err(res,400,'Pesanan belum lunas, belum dapat dikirim');
     courier=clean(b.courier,80)||courier;resi=clean(b.tracking_number,80);
     if(!courier||courier==='Ambil di Atelier')return err(res,400,'Pilih ekspedisi pengiriman');
     if(!resi)return err(res,400,'Nomor resi wajib diisi admin saat pesanan dikirim');
     shippedAt=now();}
    const labels={processing:'Pesanan diproses / ditenun',packing:'Pesanan sedang dikemas',awaiting_settlement:'Menunggu pelunasan',paid_in_full:'Pesanan lunas',shipped:'Pesanan dikirim via '+courier+' · resi '+resi,completed:'Pesanan selesai'};
    db.prepare('UPDATE orders SET status=?,shipping_courier=?,tracking_number=?,shipped_at=?,history=?,updated_at=? WHERE id=?').run(target,courier,resi,shippedAt,history(o,labels[target]),now(),o.id);
    notify(o.user_id,target==='shipped'?'Pesanan dikirim':'Status pesanan berubah','Pesanan '+o.code+': '+labels[target]+'.','#orders');
    return send(res,200,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
   if((m=/^\/api\/admin\/orders\/(\d+)\/shipment-proof$/.exec(pathname))&&method==='POST'){const o=db.prepare('SELECT * FROM orders WHERE id=?').get(m[1]);if(!o)return err(res,404,'Pesanan tidak ditemukan');
    const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);const kind=fields.kind;
    if(!['expedition','received'].includes(kind))return err(res,400,'Jenis bukti pengiriman tidak valid');
    // Penegakan urutan status: bukti ekspedisi hanya setelah pesanan benar-benar dikirim (lunas + resi).
    if(o.status!=='shipped'){
     const langkah={'awaiting_payment':'pembayaran customer belum masuk. Tunggu bukti pembayaran, lalu verifikasi dulu.','proof_uploaded':'pembayaran masih menunggu verifikasi. Verifikasi pembayaran dulu, lalu proses, kemas, dan kirim dengan resi.','verified':'DP terverifikasi tetapi pesanan belum lunas/diproses. Selesaikan pelunasan, lalu kemas dan kirim dengan resi.','processing':'pesanan masih diproses/ditenun dan belum lunas. Selesaikan pelunasan, lalu kemas dan kirim dengan resi.','awaiting_settlement':'pesanan menunggu pelunasan. Verifikasi pelunasan sampai lunas, lalu kemas dan kirim dengan resi.','paid_in_full':'pesanan sudah lunas tetapi belum dikirim. Kemas pesanan, lalu kirim dan isi nomor resi dulu.','packing':'pesanan sedang dikemas tetapi belum dikirim. Kirim paket dan isi nomor resi dulu.','completed':'pesanan sudah selesai.','cancelled':'pesanan sudah dibatalkan.'}[o.status]||'pesanan belum dikirim.';
     return err(res,400,(kind==='expedition'?'Bukti diterima ekspedisi belum dapat diunggah: ':'Bukti diterima customer belum dapat diunggah: ')+langkah)}
    if(o.remaining>0)return err(res,400,'Pesanan belum lunas, bukti pengiriman belum dapat diunggah.');
    if(!o.tracking_number)return err(res,400,'Nomor resi belum diisi, bukti pengiriman belum dapat diunggah.');
    const proof=saveImage(files.proof,'bukti-kirim');
    if(kind==='expedition'){
     db.prepare('UPDATE orders SET shipment_proof_path=?,history=?,updated_at=? WHERE id=?').run(proof,history(o,'Admin mengunggah screenshot bukti paket diterima ekspedisi'),now(),o.id);
     notify(o.user_id,'Bukti pengiriman ditambahkan','Pesanan '+o.code+': screenshot bukti paket diterima ekspedisi sudah dapat dilihat di lacak pesanan.','#orders');}
    else{
     db.prepare('UPDATE orders SET delivery_proof_path=?,status=?,history=?,updated_at=? WHERE id=?').run(proof,'completed',history(o,'Admin mengunggah screenshot bukti paket sudah diterima customer, pesanan ditandai selesai'),now(),o.id);
     notify(o.user_id,'Paket terkonfirmasi diterima','Pesanan '+o.code+': bukti paket sudah diterima dapat dilihat di lacak pesanan.','#orders');}
    return send(res,201,{order:orderDetail(db.prepare('SELECT * FROM orders WHERE id=?').get(o.id))})}
   // --- Admin ekspedisi & voucher ---
   if(pathname==='/api/admin/shipping'&&method==='GET')return send(res,200,{services:db.prepare('SELECT * FROM shipping_services ORDER BY sort,id').all().map(x=>({...x,rates:JSON.parse(x.rates_json)}))});
   if(pathname==='/api/admin/shipping'&&method==='POST'){const b=await jsonBody(req);
    const rates={};for(const z of ZONES){const v=b.rates&&b.rates[z];rates[z]=(v===null||v===''||v===undefined)?null:int(v,0)}
    const info=db.prepare('INSERT INTO shipping_services(courier,service_name,tier,rates_json,eta_min,eta_max,active,sort,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
     .run(clean(b.courier,80),clean(b.service_name,80),clean(b.tier,30)||'reguler',JSON.stringify(rates),int(b.eta_min,0),int(b.eta_max,0),b.active===false?0:1,int(b.sort||99,0),now());
    return send(res,201,{id:info.lastInsertRowid})}
   if((m=/^\/api\/admin\/shipping\/(\d+)$/.exec(pathname))&&method==='PUT'){const svc=db.prepare('SELECT * FROM shipping_services WHERE id=?').get(m[1]);if(!svc)return err(res,404,'Layanan tidak ditemukan');const b=await jsonBody(req);
    const rates={};for(const z of ZONES){const v=b.rates&&b.rates[z];rates[z]=(v===null||v===''||v===undefined)?null:int(v,0)}
    db.prepare('UPDATE shipping_services SET courier=?,service_name=?,tier=?,rates_json=?,eta_min=?,eta_max=?,active=? WHERE id=?')
     .run(clean(b.courier,80)||svc.courier,clean(b.service_name,80)||svc.service_name,clean(b.tier,30)||svc.tier,JSON.stringify(rates),int(b.eta_min,0),int(b.eta_max,0),b.active===false?0:1,svc.id);
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/shipping\/(\d+)$/.exec(pathname))&&method==='DELETE'){db.prepare('UPDATE shipping_services SET active=0 WHERE id=?').run(m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/vouchers'&&method==='GET')return send(res,200,{vouchers:db.prepare('SELECT * FROM vouchers ORDER BY id DESC').all()});
   if(pathname==='/api/admin/vouchers'&&method==='POST'){const b=await jsonBody(req);const code=clean(b.code,40).toUpperCase().replace(/\s+/g,'');
    if(!code||!['percent','nominal','free_shipping'].includes(b.type))return err(res,400,'Kode dan jenis voucher wajib valid');
    if(b.type==='percent'&&(int(b.value||0,0)<1||int(b.value||0,0)>100))return err(res,400,'Diskon persen harus 1 sampai 100');
    try{const info=db.prepare('INSERT INTO vouchers(code,type,value,min_spend,max_discount,starts_at,ends_at,usage_limit,per_user_limit,applies_to,description,active,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
     .run(code,b.type,int(b.value||0,0),int(b.min_spend||0,0),int(b.max_discount||0,0),b.starts_at||null,b.ends_at||null,int(b.usage_limit||0,0),int(b.per_user_limit||0,0),
      ['all','ready','po'].includes(b.applies_to)?b.applies_to:'all',clean(b.description,300),b.active===false?0:1,now());
     return send(res,201,{id:info.lastInsertRowid})}catch(e){return err(res,409,'Kode voucher sudah dipakai')}}
   if((m=/^\/api\/admin\/vouchers\/(\d+)$/.exec(pathname))&&method==='PUT'){const v=db.prepare('SELECT * FROM vouchers WHERE id=?').get(m[1]);if(!v)return err(res,404,'Voucher tidak ditemukan');const b=await jsonBody(req);
    db.prepare('UPDATE vouchers SET type=?,value=?,min_spend=?,max_discount=?,starts_at=?,ends_at=?,usage_limit=?,per_user_limit=?,applies_to=?,description=?,active=? WHERE id=?')
     .run(['percent','nominal','free_shipping'].includes(b.type)?b.type:v.type,int(b.value||0,0),int(b.min_spend||0,0),int(b.max_discount||0,0),b.starts_at||null,b.ends_at||null,int(b.usage_limit||0,0),
      int(b.per_user_limit||0,0),['all','ready','po'].includes(b.applies_to)?b.applies_to:(v.applies_to||'all'),
      b.description!==undefined?clean(b.description,300):(v.description||''),b.active===false?0:1,v.id);
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/vouchers\/(\d+)$/.exec(pathname))&&method==='DELETE'){db.prepare('UPDATE vouchers SET active=0 WHERE id=?').run(m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/promo'&&method==='GET'){
    const sales=db.prepare('SELECT * FROM flash_sales ORDER BY id DESC').all().map(sale=>({...sale,
     items:db.prepare(`SELECT fi.*,p.name product_name,p.price original_price,p.image FROM flash_sale_items fi JOIN products p ON p.id=fi.product_id WHERE fi.sale_id=?`).all(sale.id)}));
    return send(res,200,{flash_sales:sales,banner:{text:setting('promo_banner_text'),link:setting('promo_banner_link','#koleksi'),active:setting('promo_banner_active')==='1'}})}
   if(pathname==='/api/admin/flash-sales'&&method==='POST'){const b=await jsonBody(req);
    const name=clean(b.name,120),starts=b.starts_at,ends=b.ends_at;
    if(!name||!starts||!ends||new Date(ends)<=new Date(starts))return err(res,400,'Nama dan waktu flash sale wajib valid (selesai setelah mulai)');
    const items=Array.isArray(b.items)?b.items:[{product_id:b.product_id,flash_price:b.flash_price,quota:b.quota}];
    if(!items.length||items.length>20)return err(res,400,'Pilih 1 sampai 20 produk flash sale');
    db.exec('BEGIN');
    try{
     const info=db.prepare('INSERT INTO flash_sales(name,starts_at,ends_at,active,is_example,created_at) VALUES(?,?,?,?,0,?)')
      .run(name,new Date(starts).toISOString(),new Date(ends).toISOString(),b.active?1:0,now());
     const st=db.prepare('INSERT INTO flash_sale_items(sale_id,product_id,flash_price,quota,sold) VALUES(?,?,?,?,0)');
     for(const it of items){const prod=db.prepare('SELECT * FROM products WHERE id=?').get(int(it.product_id,1));
      if(!prod)throw new Error('Produk flash sale tidak ditemukan');
      const fp=int(it.flash_price,1);if(fp>=prod.price)throw new Error('Harga flash harus lebih rendah dari harga normal '+prod.name);
      st.run(info.lastInsertRowid,prod.id,fp,int(it.quota,1));}
     db.exec('COMMIT');return send(res,201,{id:info.lastInsertRowid});
    }catch(e){db.exec('ROLLBACK');throw e}}
   if((m=/^\/api\/admin\/flash-sales\/(\d+)$/.exec(pathname))&&method==='PUT'){const sale=db.prepare('SELECT * FROM flash_sales WHERE id=?').get(m[1]);if(!sale)return err(res,404,'Flash sale tidak ditemukan');
    const b=await jsonBody(req);
    const starts=b.starts_at?new Date(b.starts_at).toISOString():sale.starts_at;
    const ends=b.ends_at?new Date(b.ends_at).toISOString():sale.ends_at;
    if(new Date(ends)<=new Date(starts))return err(res,400,'Waktu selesai harus setelah mulai');
    db.prepare('UPDATE flash_sales SET name=?,starts_at=?,ends_at=?,active=? WHERE id=?')
     .run(clean(b.name,120)||sale.name,starts,ends,b.active===undefined?sale.active:(b.active?1:0),sale.id);
    if(Array.isArray(b.items))for(const it of b.items){
     if(it.id)db.prepare('UPDATE flash_sale_items SET flash_price=?,quota=? WHERE id=? AND sale_id=?').run(int(it.flash_price,1),int(it.quota,0),int(it.id,1),sale.id);}
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/flash-sales\/(\d+)$/.exec(pathname))&&method==='DELETE'){db.prepare('UPDATE flash_sales SET active=0 WHERE id=?').run(m[1]);return send(res,200,{ok:true})}
  }
  return err(res,404,'Endpoint tidak ditemukan');
 }catch(e){console.error(e);
  const msg=String(e.message||'');
  const userFacing=/tidak|wajib|maksimal|minimal|harus|belum|sudah|habis|kedaluwarsa|valid|tersedia|mencukupi|melebihi|ditolak|khusus|silakan|terlalu|format|gambar|berkas|ukuran|jumlah|stok|kuota|dp |url|tautan|kode/i.test(msg)
   &&!/sqlite|database|constraint|syntax|enoent|eacces/i.test(msg);
  return err(res,userFacing?400:500,userFacing?msg:'Terjadi kesalahan. Coba lagi nanti.')}
}
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
function serveStatic(req,res,pathname){
 if(pathname.startsWith('/uploads/private/')||/^\/uploads\/(bukti|bukti-kirim)-/.test(pathname))return err(res,404,'Tidak ditemukan');
 let file;
 if(pathname.startsWith('/uploads/'))file=path.join(UPLOADS,path.basename(pathname));
 else file=path.join(PUBLIC,pathname==='/'?'index.html':pathname);
 const base=pathname.startsWith('/uploads/')?UPLOADS:PUBLIC;
 if(!path.resolve(file).startsWith(path.resolve(base)))return err(res,403,'Dilarang');
 fs.readFile(file,(e,data)=>{if(e){ // SPA fallback
   if(!path.extname(pathname)){fs.readFile(path.join(PUBLIC,'index.html'),(e2,d2)=>{if(e2)return err(res,404,'Tidak ditemukan');res.writeHead(200,{'Content-Type':MIME['.html'],...SECURITY_HEADERS});res.end(d2)});return}
   return err(res,404,'Tidak ditemukan')}
  const headers={'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream',
   'Cache-Control':pathname.startsWith('/uploads/')?'public, max-age=86400':'no-cache',...SECURITY_HEADERS};
  if(isHttps(req))headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';
  res.writeHead(200,headers);res.end(data)});
}
// Handler bersama untuk server lokal/VPS dan fungsi serverless Vercel (api/index.js).
// Rewrite Vercel meneruskan path asli lewat query __meri_path agar routing API tetap sama.
function handler(req,res){const u=new URL(req.url,'http://localhost');
 const forwarded=u.searchParams.get('__meri_path');
 const pathname=decodeURIComponent(forwarded||u.pathname);
 u.searchParams.delete('__meri_path');
 if(pathname.startsWith('/api/'))api(req,res,pathname,u.searchParams);else serveStatic(req,res,pathname)}
const server=http.createServer(handler);
const PORT=Number(process.env.PORT||3000);
if(require.main===module)server.listen(PORT,'0.0.0.0',()=>console.log('Meri Songket Marketplace berjalan di http://127.0.0.1:'+PORT));
module.exports=handler;
module.exports.handler=handler;
module.exports.server=server;
