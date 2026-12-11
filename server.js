'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),url=require('url'),net=require('net'),tls=require('tls');
const ROOT=__dirname,PUBLIC=path.join(ROOT,'public');
// Di Vercel filesystem proyek read-only: uploads memakai /tmp (tidak permanen).
// Database permanen di Vercel memakai Postgres Neon lewat DATABASE_URL;
// tanpa DATABASE_URL (laptop/VPS) tetap SQLite di folder data/ seperti semula.
const RUNTIME_ROOT=process.env.VERCEL?path.join('/tmp','meri-marketplace'):ROOT;
const UPLOADS=path.join(RUNTIME_ROOT,'uploads'),DATA=path.join(RUNTIME_ROOT,'data');
const PRIVATE_UPLOADS=path.join(UPLOADS,'private');
fs.mkdirSync(PRIVATE_UPLOADS,{recursive:true});fs.mkdirSync(DATA,{recursive:true});
// --- Lapisan database: Postgres (Neon) bila DATABASE_URL tersedia, selain itu SQLite lokal ---
// Semua query ditulis sekali dengan placeholder '?' ala SQLite; untuk Postgres
// placeholder diubah ke $1..$n, INSERT OR IGNORE -> ON CONFLICT DO NOTHING,
// MAX(0,x) -> GREATEST(0,x), dan INSERT ke tabel ber-id ditambah RETURNING id
// agar lastInsertRowid tetap tersedia. Perilaku API tidak berubah.
const {AsyncLocalStorage}=require('async_hooks');
const DATABASE_URL=process.env.DATABASE_URL||'';
const USE_PG=!!DATABASE_URL;
let pgPool=null,sqliteDb=null;
if(USE_PG){
 const {Pool}=require('pg');
 pgPool=new Pool({connectionString:DATABASE_URL,max:3,
  ssl:/sslmode=disable/.test(DATABASE_URL)?false:{rejectUnauthorized:false}});
 pgPool.on('error',e=>console.error('Postgres pool error:',e.message));
}else{
 const {DatabaseSync}=require('node:sqlite');
 sqliteDb=new DatabaseSync(path.join(DATA,'meri-marketplace.db'));
}
const txStore=new AsyncLocalStorage();
const NO_ID_TABLES=new Set(['sessions','settings','wishlist','password_resets']);
function pgConvert(text){
 let t=text.replace(/INSERT OR IGNORE INTO/i,'INSERT INTO');
 const ignore=/INSERT OR IGNORE/i.test(text);
 t=t.replace(/\bMAX\(0,/g,'GREATEST(0,').replace(/COUNT\(\*\)/g,'COUNT(*)::int');
 let n=0;t=t.replace(/\?/g,()=>' $'.trim()+(++n));
 if(ignore)t+=' ON CONFLICT DO NOTHING';
 return t;
}
function normRow(r){
 if(!r||typeof r!=='object')return r;
 for(const k of['c','s','a','total','unreplied','hidden_count','count'])
  if(typeof r[k]==='string'&&/^-?\d+(\.\d+)?$/.test(r[k]))r[k]=Number(r[k]);
 return r;
}
async function rawQuery(text,params){
 const args=params.map(v=>v===undefined?null:v);
 if(USE_PG){
  let t=pgConvert(text);
  const ins=/^\s*INSERT INTO\s+(\w+)/i.exec(t);
  const wantId=ins&&!NO_ID_TABLES.has(ins[1].toLowerCase())&&!/RETURNING/i.test(t);
  if(wantId)t+=' RETURNING id';
  const client=txStore.getStore()||pgPool;
  const r=await client.query(t,args);
  return{rows:r.rows.map(normRow),rowCount:r.rowCount,
   lastInsertRowid:wantId&&r.rows[0]?r.rows[0].id:undefined};
 }
 const st=sqliteDb.prepare(text);
 if(/^\s*(SELECT|WITH)/i.test(text)){const rows=st.all(...args).map(normRow);return{rows,rowCount:rows.length}}
 const info=await st.run(...args);
 return{rows:[],rowCount:Number(info.changes),lastInsertRowid:Number(info.lastInsertRowid)};
}
async function qAll(text,...params){return (await rawQuery(text,params)).rows}
async function qGet(text,...params){return (await rawQuery(text,params)).rows[0]}
async function qRun(text,...params){const r=await rawQuery(text,params);
 return{lastInsertRowid:r.lastInsertRowid,changes:r.rowCount}}
function prep(text){return{get:(...a)=>qGet(text,...a),all:(...a)=>qAll(text,...a),run:(...a)=>qRun(text,...a)}}
async function withTx(fn){
 if(!USE_PG){
  sqliteDb.exec('BEGIN');
  try{const r=await fn();sqliteDb.exec('COMMIT');return r}
  catch(e){try{sqliteDb.exec('ROLLBACK')}catch{}throw e}
 }
 const client=await pgPool.connect();
 try{
  return await txStore.run(client,async()=>{
   await client.query('BEGIN');
   try{const r=await fn();await client.query('COMMIT');return r}
   catch(e){try{await client.query('ROLLBACK')}catch{}throw e}
  });
 }finally{client.release()}
}
const PG_DDL=[
`CREATE TABLE IF NOT EXISTS users(id SERIAL PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user',phone TEXT DEFAULT '',address TEXT DEFAULT '',created_at TEXT NOT NULL,title TEXT DEFAULT '',first_name TEXT DEFAULT '',last_name TEXT DEFAULT '',birth_date TEXT DEFAULT '',subscribe_info INTEGER NOT NULL DEFAULT 0,must_change_password INTEGER NOT NULL DEFAULT 0,google_sub TEXT)`,
`CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS products(id SERIAL PRIMARY KEY,name TEXT NOT NULL,category TEXT NOT NULL,description TEXT DEFAULT '',price INTEGER NOT NULL,type TEXT NOT NULL CHECK(type IN('ready','po')),stock INTEGER NOT NULL DEFAULT 0,po_days INTEGER NOT NULL DEFAULT 0,image TEXT DEFAULT '',active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,weight_grams INTEGER NOT NULL DEFAULT 500,compare_at_price INTEGER)`,
`CREATE TABLE IF NOT EXISTS orders(id SERIAL PRIMARY KEY,code TEXT UNIQUE NOT NULL,user_id INTEGER NOT NULL,status TEXT NOT NULL,ready_total INTEGER NOT NULL,po_total INTEGER NOT NULL,total INTEGER NOT NULL,dp_amount INTEGER NOT NULL,initial_due INTEGER NOT NULL,remaining INTEGER NOT NULL,initial_deadline TEXT,po_estimate_date TEXT,settlement_deadline TEXT,stock_reserved INTEGER NOT NULL DEFAULT 1,customer_name TEXT,customer_phone TEXT,customer_address TEXT,note TEXT DEFAULT '',history TEXT NOT NULL DEFAULT '[]',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,shipping_service_id INTEGER,shipping_courier TEXT DEFAULT '',shipping_service TEXT DEFAULT '',shipping_zone TEXT DEFAULT '',shipping_cost INTEGER NOT NULL DEFAULT 0,shipping_eta_min INTEGER DEFAULT 0,shipping_eta_max INTEGER DEFAULT 0,discount_amount INTEGER NOT NULL DEFAULT 0,voucher_code TEXT DEFAULT '',grand_total INTEGER NOT NULL DEFAULT 0,ship_label TEXT DEFAULT '',ship_province TEXT DEFAULT '',ship_city TEXT DEFAULT '',ship_district TEXT DEFAULT '',ship_village TEXT DEFAULT '',ship_postal TEXT DEFAULT '',ship_detail TEXT DEFAULT '',ship_note TEXT DEFAULT '',tracking_number TEXT DEFAULT '',shipped_at TEXT,shipment_proof_path TEXT DEFAULT '',delivery_proof_path TEXT DEFAULT '',promo_released INTEGER NOT NULL DEFAULT 0)`,
`CREATE TABLE IF NOT EXISTS order_items(id SERIAL PRIMARY KEY,order_id INTEGER NOT NULL,product_id INTEGER,name TEXT,type TEXT,price INTEGER,qty INTEGER,po_days INTEGER,weight_grams INTEGER DEFAULT 500,original_price INTEGER,flash_qty INTEGER NOT NULL DEFAULT 0,flash_sale_item_id INTEGER)`,
`CREATE TABLE IF NOT EXISTS payments(id SERIAL PRIMARY KEY,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,kind TEXT NOT NULL,amount INTEGER NOT NULL,proof_path TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending',note TEXT DEFAULT '',created_at TEXT NOT NULL,reviewed_at TEXT)`,
`CREATE TABLE IF NOT EXISTS notifications(id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL,title TEXT,message TEXT,link TEXT DEFAULT '',is_read INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS wishlist(user_id INTEGER,product_id INTEGER,PRIMARY KEY(user_id,product_id))`,
`CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT)`,
`CREATE TABLE IF NOT EXISTS addresses(id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL,label TEXT DEFAULT 'Rumah',recipient_name TEXT NOT NULL,phone TEXT NOT NULL,province TEXT NOT NULL,city TEXT NOT NULL,district TEXT NOT NULL,village TEXT DEFAULT '',postal_code TEXT DEFAULT '',detail TEXT NOT NULL,note TEXT DEFAULT '',is_main INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS shipping_services(id SERIAL PRIMARY KEY,courier TEXT NOT NULL,service_name TEXT NOT NULL,tier TEXT NOT NULL,rates_json TEXT NOT NULL,eta_min INTEGER NOT NULL DEFAULT 1,eta_max INTEGER NOT NULL DEFAULT 3,active INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS vouchers(id SERIAL PRIMARY KEY,code TEXT UNIQUE NOT NULL,type TEXT NOT NULL CHECK(type IN('percent','nominal','free_shipping')),value INTEGER NOT NULL DEFAULT 0,min_spend INTEGER NOT NULL DEFAULT 0,max_discount INTEGER NOT NULL DEFAULT 0,starts_at TEXT,ends_at TEXT,usage_limit INTEGER NOT NULL DEFAULT 0,used_count INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,per_user_limit INTEGER NOT NULL DEFAULT 0,applies_to TEXT NOT NULL DEFAULT 'all',description TEXT DEFAULT '',is_example INTEGER NOT NULL DEFAULT 0)`,
`CREATE TABLE IF NOT EXISTS reviews(id SERIAL PRIMARY KEY,order_id INTEGER NOT NULL,product_id INTEGER NOT NULL,user_id INTEGER NOT NULL,rating INTEGER NOT NULL,comment TEXT DEFAULT '',created_at TEXT NOT NULL,UNIQUE(order_id,product_id),admin_reply TEXT DEFAULT '',admin_reply_at TEXT,hidden INTEGER NOT NULL DEFAULT 0,image_path TEXT DEFAULT '')`,
`CREATE TABLE IF NOT EXISTS voucher_redemptions(id SERIAL PRIMARY KEY,voucher_id INTEGER NOT NULL,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,released INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS flash_sales(id SERIAL PRIMARY KEY,name TEXT NOT NULL,starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 0,is_example INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS flash_sale_items(id SERIAL PRIMARY KEY,sale_id INTEGER NOT NULL,product_id INTEGER NOT NULL,flash_price INTEGER NOT NULL,quota INTEGER NOT NULL DEFAULT 0,sold INTEGER NOT NULL DEFAULT 0)`,
`CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0)`,
`CREATE TABLE IF NOT EXISTS user_vouchers(id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL,voucher_id INTEGER NOT NULL,claimed_at TEXT NOT NULL,UNIQUE(user_id,voucher_id))`,
`CREATE TABLE IF NOT EXISTS payment_attempts(id SERIAL PRIMARY KEY,midtrans_order_id TEXT UNIQUE NOT NULL,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,stage TEXT NOT NULL,method TEXT NOT NULL,bank TEXT DEFAULT '',amount INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',va_number TEXT DEFAULT '',qr_string TEXT DEFAULT '',qr_url TEXT DEFAULT '',expiry_time TEXT,transaction_id TEXT DEFAULT '',raw_response TEXT DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,paid_at TEXT)`,
`CREATE TABLE IF NOT EXISTS motifs(id SERIAL PRIMARY KEY,name TEXT NOT NULL,pattern_key TEXT NOT NULL,complexity TEXT NOT NULL DEFAULT 'sedang',price_add INTEGER NOT NULL DEFAULT 0,days_add INTEGER NOT NULL DEFAULT 0,zones_json TEXT NOT NULL DEFAULT '[]',active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,image_url TEXT DEFAULT '')`,
`CREATE TABLE IF NOT EXISTS studio_templates(id SERIAL PRIMARY KEY,name TEXT NOT NULL,description TEXT DEFAULT '',design_json TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL)`,
`CREATE TABLE IF NOT EXISTS saved_designs(id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL,name TEXT NOT NULL,design_json TEXT NOT NULL,share_token TEXT UNIQUE,created_at TEXT NOT NULL,updated_at TEXT NOT NULL)`];
async function initDb(){
 if(USE_PG){
  for(const ddl of PG_DDL)await pgPool.query(ddl);
  // Neon lama: kolom Google ditambahkan tanpa mengubah data yang sudah ada.
  await pgPool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT');
  await pgPool.query('ALTER TABLE products ADD COLUMN IF NOT EXISTS compare_at_price INTEGER');
  await pgPool.query('ALTER TABLE order_items ADD COLUMN IF NOT EXISTS design_snapshot TEXT');
  await pgPool.query('ALTER TABLE order_items ADD COLUMN IF NOT EXISTS design_id INTEGER');
  await pgPool.query("ALTER TABLE motifs ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT ''");
  await pgPool.query('ALTER TABLE password_resets ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0');
  await pgPool.query("CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub_unique ON users(google_sub) WHERE google_sub IS NOT NULL AND google_sub<>''");
  await pgPool.query('UPDATE orders SET grand_total=total WHERE grand_total=0');
 }else{
  sqliteDb.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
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
   if(!sqliteDb.prepare('PRAGMA table_info(users)').all().some(c=>c.name===col))sqliteDb.exec('ALTER TABLE users ADD COLUMN '+col+' '+def);
  }

  // --- Migrasi aditif: alamat lengkap, ekspedisi/ongkir, voucher, resi, ulasan (data lama dipertahankan) ---
  function addCol(table,col,def){if(!sqliteDb.prepare('PRAGMA table_info('+table+')').all().some(c=>c.name===col))sqliteDb.exec('ALTER TABLE '+table+' ADD COLUMN '+col+' '+def)}
  addCol('products','weight_grams','INTEGER NOT NULL DEFAULT 500');
  addCol('products','compare_at_price','INTEGER');
  addCol('order_items','weight_grams','INTEGER DEFAULT 500');
  for(const [c,d] of [['shipping_service_id','INTEGER'],['shipping_courier',"TEXT DEFAULT ''"],['shipping_service',"TEXT DEFAULT ''"],['shipping_zone',"TEXT DEFAULT ''"],['shipping_cost','INTEGER NOT NULL DEFAULT 0'],['shipping_eta_min','INTEGER DEFAULT 0'],['shipping_eta_max','INTEGER DEFAULT 0'],['discount_amount','INTEGER NOT NULL DEFAULT 0'],['voucher_code',"TEXT DEFAULT ''"],['grand_total','INTEGER NOT NULL DEFAULT 0'],['ship_label',"TEXT DEFAULT ''"],['ship_province',"TEXT DEFAULT ''"],['ship_city',"TEXT DEFAULT ''"],['ship_district',"TEXT DEFAULT ''"],['ship_village',"TEXT DEFAULT ''"],['ship_postal',"TEXT DEFAULT ''"],['ship_detail',"TEXT DEFAULT ''"],['ship_note',"TEXT DEFAULT ''"],['tracking_number',"TEXT DEFAULT ''"],['shipped_at','TEXT'],['shipment_proof_path',"TEXT DEFAULT ''"],['delivery_proof_path',"TEXT DEFAULT ''"]])addCol('orders',c,d);
  sqliteDb.exec(`CREATE TABLE IF NOT EXISTS addresses(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,label TEXT DEFAULT 'Rumah',recipient_name TEXT NOT NULL,phone TEXT NOT NULL,province TEXT NOT NULL,city TEXT NOT NULL,district TEXT NOT NULL,village TEXT DEFAULT '',postal_code TEXT DEFAULT '',detail TEXT NOT NULL,note TEXT DEFAULT '',is_main INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS shipping_services(id INTEGER PRIMARY KEY AUTOINCREMENT,courier TEXT NOT NULL,service_name TEXT NOT NULL,tier TEXT NOT NULL,rates_json TEXT NOT NULL,eta_min INTEGER NOT NULL DEFAULT 1,eta_max INTEGER NOT NULL DEFAULT 3,active INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vouchers(id INTEGER PRIMARY KEY AUTOINCREMENT,code TEXT UNIQUE NOT NULL,type TEXT NOT NULL CHECK(type IN('percent','nominal','free_shipping')),value INTEGER NOT NULL DEFAULT 0,min_spend INTEGER NOT NULL DEFAULT 0,max_discount INTEGER NOT NULL DEFAULT 0,starts_at TEXT,ends_at TEXT,usage_limit INTEGER NOT NULL DEFAULT 0,used_count INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,order_id INTEGER NOT NULL,product_id INTEGER NOT NULL,user_id INTEGER NOT NULL,rating INTEGER NOT NULL,comment TEXT DEFAULT '',created_at TEXT NOT NULL,UNIQUE(order_id,product_id));`);
  sqliteDb.exec('UPDATE orders SET grand_total=total WHERE grand_total=0');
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
  sqliteDb.exec(`CREATE TABLE IF NOT EXISTS voucher_redemptions(id INTEGER PRIMARY KEY AUTOINCREMENT,voucher_id INTEGER NOT NULL,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,released INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS flash_sales(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,starts_at TEXT NOT NULL,ends_at TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 0,is_example INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS flash_sale_items(id INTEGER PRIMARY KEY AUTOINCREMENT,sale_id INTEGER NOT NULL,product_id INTEGER NOT NULL,flash_price INTEGER NOT NULL,quota INTEGER NOT NULL DEFAULT 0,sold INTEGER NOT NULL DEFAULT 0);`);
  // --- Migrasi ulasan: balasan admin, sembunyikan ulasan, foto ulasan ---
  addCol('reviews','admin_reply',"TEXT DEFAULT ''");
  addCol('reviews','admin_reply_at','TEXT');
  addCol('reviews','hidden','INTEGER NOT NULL DEFAULT 0');
  addCol('reviews','image_path',"TEXT DEFAULT ''");
  // --- Lupa password, voucher akun baru, login Google ---
  addCol('users','google_sub',"TEXT DEFAULT ''");
  sqliteDb.exec(`CREATE TABLE IF NOT EXISTS password_resets(token_hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL,expires_at TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS user_vouchers(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,voucher_id INTEGER NOT NULL,claimed_at TEXT NOT NULL,UNIQUE(user_id,voucher_id));
  CREATE TABLE IF NOT EXISTS payment_attempts(id INTEGER PRIMARY KEY AUTOINCREMENT,midtrans_order_id TEXT UNIQUE NOT NULL,order_id INTEGER NOT NULL,user_id INTEGER NOT NULL,stage TEXT NOT NULL,method TEXT NOT NULL,bank TEXT DEFAULT '',amount INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',va_number TEXT DEFAULT '',qr_string TEXT DEFAULT '',qr_url TEXT DEFAULT '',expiry_time TEXT,transaction_id TEXT DEFAULT '',raw_response TEXT DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL,paid_at TEXT);`);
  addCol('password_resets','attempts','INTEGER NOT NULL DEFAULT 0');
  // --- Studio Motif Meri: motif, templat, desain tersimpan, snapshot desain di pesanan ---
  addCol('order_items','design_snapshot','TEXT');
  addCol('order_items','design_id','INTEGER');
  sqliteDb.exec(`CREATE TABLE IF NOT EXISTS motifs(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,pattern_key TEXT NOT NULL,complexity TEXT NOT NULL DEFAULT 'sedang',price_add INTEGER NOT NULL DEFAULT 0,days_add INTEGER NOT NULL DEFAULT 0,zones_json TEXT NOT NULL DEFAULT '[]',active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL,image_url TEXT DEFAULT '');
  CREATE TABLE IF NOT EXISTS studio_templates(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,description TEXT DEFAULT '',design_json TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,is_example INTEGER NOT NULL DEFAULT 1,sort INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS saved_designs(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,name TEXT NOT NULL,design_json TEXT NOT NULL,share_token TEXT UNIQUE,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);`);
  addCol('motifs','image_url',"TEXT DEFAULT ''");
 }
}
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
async function seedShipping(){
 if((await qGet('SELECT COUNT(*) c FROM shipping_services')).c===0){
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
  const st=prep('INSERT INTO shipping_services(courier,service_name,tier,rates_json,eta_min,eta_max,active,sort,created_at) VALUES(?,?,?,?,?,?,1,?,?)');
  for(const r of rows)await st.run(r[0],r[1],r[2],JSON.stringify(r[3]),r[4],r[5],r[6],new Date().toISOString());
 }
 // Kupon CONTOH siap pakai tetapi NONAKTIF: Pak memilih mengaktifkannya di dashboard admin.
 if(!await setting('promo_examples_seeded')){
  const ins=prep('INSERT OR IGNORE INTO vouchers(code,type,value,min_spend,max_discount,usage_limit,per_user_limit,applies_to,description,is_example,active,created_at) VALUES(?,?,?,?,?,?,?,?,?,1,0,?)');
  const t=new Date().toISOString();
  await ins.run('CONTOH10','percent',10,1000000,300000,0,0,'all','CONTOH: diskon 10% maks Rp300.000, min. belanja Rp1.000.000',t);
  await ins.run('SELAMATDATANG10','percent',10,1000000,300000,100,1,'all','Sambutan pelanggan baru: diskon 10% maks Rp300.000, min. belanja Rp1.000.000, 1x per customer',t);
  await ins.run('GRATISONGKIR','free_shipping',0,2000000,50000,100,1,'all','CONTOH gratis ongkir maks Rp50.000, min. belanja Rp2.000.000, 1x per customer',t);
  await ins.run('PODPBEBAS','percent',5,3000000,500000,50,1,'po','CONTOH khusus Pre-Order: diskon 5% maks Rp500.000, min. PO Rp3.000.000, 1x per customer',t);
  await qRun("UPDATE vouchers SET is_example=1 WHERE code='CONTOH10'");
  // Voucher sambutan pelanggan baru adalah promo sungguhan, bukan data contoh.
  await qRun("UPDATE vouchers SET is_example=0 WHERE code='SELAMATDATANG10'");
  // Sesi flash sale CONTOH terjadwal + nonaktif: Pak tinggal mengaktifkan/mengubahnya.
  const prod=await qGet('SELECT * FROM products WHERE active=1 ORDER BY id LIMIT 1');
  if(prod){
   const start=new Date(Date.now()+864e5).toISOString(),end=new Date(Date.now()+2*864e5).toISOString();
   const info=await qRun('INSERT INTO flash_sales(name,starts_at,ends_at,active,is_example,created_at) VALUES(?,?,?,0,1,?)','Flash Sale Contoh (aktifkan di admin)',start,end,t);
   await prep('INSERT INTO flash_sale_items(sale_id,product_id,flash_price,quota,sold) VALUES(?,?,?,?,0)')
    .run(info.lastInsertRowid,prod.id,Math.round(prod.price*0.9/1000)*1000,2);
  }
  if(!await setting('promo_banner_text'))await setSetting('promo_banner_text','Promo Meri Songket — lihat koleksi Ready & Pre-Order DP bebas');
  if(!await setting('promo_banner_link'))await setSetting('promo_banner_link','#koleksi');
  if(!await setting('promo_banner_active'))await setSetting('promo_banner_active','0');
  await setSetting('promo_examples_seeded','1');
 }
}
async function shippingOptions(province,weightGrams,poDays){
 const zone=zoneOfProvince(province);const kg=Math.max(1,Math.ceil((weightGrams||0)/1000));
 const base=Date.now()+(poDays||0)*864e5;
 return (await qAll('SELECT * FROM shipping_services WHERE active=1 ORDER BY sort,id')).map(svc=>{
  let rates={};try{rates=JSON.parse(svc.rates_json)}catch{}
  const rate=zone?rates[zone]:undefined;
  const available=svc.tier==='pickup'||(rate!==null&&rate!==undefined);
  return{id:svc.id,courier:svc.courier,service_name:svc.service_name,tier:svc.tier,zone,zone_label:zone?ZONE_LABEL[zone]:'',weight_grams:weightGrams,weight_kg:kg,
   rate_per_kg:available?rate:null,cost:available?rate*kg:null,available,eta_min:svc.eta_min,eta_max:svc.eta_max,
   estimate_from:new Date(base+svc.eta_min*864e5).toISOString(),estimate_to:new Date(base+svc.eta_max*864e5).toISOString()};
 });
}

// --- Voucher akun baru (welcome voucher) ---
async function welcomeVoucherInfo(user){
 const settingActive=await setting('welcome_voucher_active','0')==='1';
 const code=(await setting('welcome_voucher_code','SELAMATDATANG10')||'SELAMATDATANG10').trim().toUpperCase();
 const daysRaw=Number(await setting('welcome_voucher_days','30'));
 const days=Number.isInteger(daysRaw)&&daysRaw>0?daysRaw:30;
 const voucher=code?await qGet('SELECT * FROM vouchers WHERE code=?',code):null;
 const voucherActive=!!(voucher&&voucher.active);
 const active=settingActive&&voucherActive;
 let claimed=false,used=false,ageOk=false;
 if(user&&voucher){
  claimed=!!await qGet('SELECT id FROM user_vouchers WHERE user_id=? AND voucher_id=?',user.id,voucher.id);
  used=!!await qGet('SELECT id FROM voucher_redemptions WHERE user_id=? AND voucher_id=? AND released=0',user.id,voucher.id);
 }
 if(user){
  const created=new Date(user.created_at).getTime();
  ageOk=Number.isFinite(created)&&(Date.now()-created)<=days*864e5&&(Date.now()-created)>=-864e5;
 }
 const description=voucher?(voucher.description||''):'';
 let terms='Voucher khusus akun baru, 1x per akun, diklaim maksimal '+days+' hari sejak pendaftaran.';
 if(voucher&&voucher.min_spend>0)terms+=' Minimal belanja Rp'+Number(voucher.min_spend).toLocaleString('id-ID')+'.';
 if(voucher&&voucher.per_user_limit>0)terms+=' Maksimal '+voucher.per_user_limit+'x penggunaan per customer.';
 return{active,setting_active:settingActive,voucher_active:voucherActive,code,description,terms,
  claimed,used,eligible:!!(user&&active&&ageOk&&!claimed&&!used),age_ok:ageOk,days,
  voucher_id:voucher?voucher.id:null,voucher:voucher||null};
}
async function claimWelcomeVoucher(user,opts={}){
 try{
  if(!user)throw new Error('Silakan masuk terlebih dahulu');
  const info=await welcomeVoucherInfo(user);
  if(!info.setting_active)throw new Error('Voucher akun baru belum diaktifkan');
  if(!info.voucher)throw new Error('Voucher akun baru tidak ditemukan');
  if(!info.voucher_active)throw new Error('Voucher akun baru belum aktif');
  if(info.claimed)throw new Error('Voucher akun baru sudah diklaim untuk akun ini');
  if(info.used)throw new Error('Voucher akun baru sudah digunakan untuk akun ini');
  if(!info.age_ok)throw new Error('Voucher akun baru hanya untuk akun berumur maksimal '+info.days+' hari');
  try{
   await qRun('INSERT INTO user_vouchers(user_id,voucher_id,claimed_at) VALUES(?,?,?)',user.id,info.voucher_id,now());
  }catch(e){
   if(await qGet('SELECT id FROM user_vouchers WHERE user_id=? AND voucher_id=?',user.id,info.voucher_id))
    throw new Error('Voucher akun baru sudah diklaim untuk akun ini');
   throw e;
  }
  await notify(user.id,'Voucher akun baru untuk Anda',
   'Selamat datang di Meri Songket. Voucher '+info.code+' sudah masuk ke akun Anda dan dapat dipakai saat checkout sesuai syarat yang berlaku.','#akun');
  return{claimed:true,code:info.code,welcome:await welcomeVoucherInfo(user)};
 }catch(e){
  if(opts.auto)return null;
  throw e;
 }
}
async function voucherDiscount(code,subtotal,shippingCost,opts={}){
 if(!code)return{discount:0,voucher:null};
 const fail=msg=>{throw new Error(msg||'Kode kupon tidak dapat digunakan')};
 const v=await qGet('SELECT * FROM vouchers WHERE code=?',String(code).trim().toUpperCase());
 if(!v)fail('Kode kupon tidak ditemukan');
 if(!v.active)fail('Kupon ini belum aktif');
 // Kode welcome hanya untuk akun yang benar-benar sudah mengklaimnya.
 const welcomeCode=(await setting('welcome_voucher_code','SELAMATDATANG10')||'').trim().toUpperCase();
 if(welcomeCode&&v.code===welcomeCode){
  if(!opts.userId)fail('Masuk untuk memakai voucher akun baru');
  if(!await qGet('SELECT id FROM user_vouchers WHERE user_id=? AND voucher_id=?',opts.userId,v.id))fail('Voucher akun baru belum diklaim. Klaim dulu di Akun Saya');
 }
 const t=Date.now();
 if(v.starts_at&&new Date(v.starts_at).getTime()>t)fail('Kupon ini belum berlaku');
 if(v.ends_at&&new Date(v.ends_at).getTime()<t)fail('Kupon ini sudah kedaluwarsa');
 if(v.usage_limit>0&&v.used_count>=v.usage_limit)fail('Kuota kupon ini sudah habis');
 if(opts.userId&&v.per_user_limit>0){
  const used=(await qGet('SELECT COUNT(*) c FROM voucher_redemptions WHERE voucher_id=? AND user_id=? AND released=0',v.id,opts.userId)).c;
  if(used>=v.per_user_limit)fail('Kupon ini sudah pernah Anda gunakan');}
 const eligible=v.applies_to==='ready'?(opts.readyTotal??subtotal):v.applies_to==='po'?(opts.poTotal??subtotal):subtotal;
 if(eligible<=0)fail(v.applies_to==='po'?'Kupon ini khusus produk Pre-Order':'Kupon ini khusus produk Ready');
 if(eligible<v.min_spend)fail('Belanja belum mencapai minimum kupon Rp'+Number(v.min_spend).toLocaleString('id-ID'));
 let d=0;
 if(v.type==='percent')d=Math.floor(eligible*v.value/100);
 else if(v.type==='nominal')d=v.value;
 else if(v.type==='free_shipping')d=shippingCost;
 if(v.max_discount>0)d=Math.min(d,v.max_discount);
 d=Math.max(0,Math.min(d,subtotal+shippingCost));
 if(d<=0)fail('Kupon ini tidak memberi diskon untuk pesanan ini');
 return{discount:d,voucher:v};
}
async function activeFlashFor(productId){
 const t=new Date().toISOString();
 const row=await qGet(`SELECT fi.*,fs.name sale_name,fs.starts_at,fs.ends_at FROM flash_sale_items fi JOIN flash_sales fs ON fs.id=fi.sale_id
  WHERE fi.product_id=? AND fs.active=1 AND fs.starts_at<=? AND fs.ends_at>? AND fi.sold<fi.quota ORDER BY fi.flash_price ASC LIMIT 1`,productId,t,t);
 return row||null;
}
function maskName(name){const n=String(name||'Customer').trim();const first=n.split(/\s+/)[0]||'Customer';
 return first.length<=2?first+'***':first.slice(0,2)+'***'}
async function productStats(productId){
 // Terjual = jumlah item pada pesanan berstatus selesai (completed) saja.
 const sold=(await qGet(`SELECT COALESCE(SUM(oi.qty),0) c FROM order_items oi JOIN orders o ON o.id=oi.order_id
  WHERE oi.product_id=? AND o.status='completed'`,productId)).c;
 const r=await qGet('SELECT COUNT(*) c,COALESCE(AVG(rating),0) a FROM reviews WHERE product_id=? AND hidden=0',productId);
 return{sold_count:sold,rating_count:r.c,rating_avg:r.c?Math.round(r.a*10)/10:null};
}
async function decorateProduct(p){
 if(!p)return p;
 Object.assign(p,await productStats(p.id));
 const f=await activeFlashFor(p.id);
 p.flash=f?{sale_id:f.sale_id,item_id:f.id,sale_name:f.sale_name,flash_price:f.flash_price,original_price:p.price,remaining_quota:f.quota-f.sold,ends_at:f.ends_at}:null;
 p.effective_price=f?f.flash_price:p.price;
 return p;
}
async function releasePromo(order){
 if(order.promo_released)return;
 const items=await qAll('SELECT * FROM order_items WHERE order_id=?',order.id);
 for(const i of items){if(i.flash_sale_item_id&&i.flash_qty>0)await qRun('UPDATE flash_sale_items SET sold=MAX(0,sold-?) WHERE id=?',i.flash_qty,i.flash_sale_item_id)}
 const reds=await qAll('SELECT * FROM voucher_redemptions WHERE order_id=? AND released=0',order.id);
 if(reds.length){for(const r of reds){await qRun('UPDATE vouchers SET used_count=MAX(0,used_count-1) WHERE id=?',r.voucher_id);
   await qRun('UPDATE voucher_redemptions SET released=1 WHERE id=?',r.id)}}
 else if(order.voucher_code){await qRun('UPDATE vouchers SET used_count=MAX(0,used_count-1) WHERE code=?',order.voucher_code)}
 await qRun('UPDATE orders SET promo_released=1 WHERE id=?',order.id);
}
const now=()=>new Date().toISOString();
const addMs=(d,ms)=>new Date(new Date(d).getTime()+ms).toISOString();
function hashPassword(p){const salt=crypto.randomBytes(16).toString('hex');const h=crypto.scryptSync(p,salt,64).toString('hex');return salt+':'+h}
function verifyPassword(p,stored){try{const[salt,h]=stored.split(':');const x=crypto.scryptSync(p,salt,64);return crypto.timingSafeEqual(x,Buffer.from(h,'hex'))}catch{return false}}
async function setting(k,def=''){const r=await qGet('SELECT value FROM settings WHERE key=?',k);return r?r.value:def}
async function setSetting(k,v){await qRun('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',k,String(v))}

/* ---------- Studio Motif Meri ----------
   Struktur mengikuti songket asli Pak: customer menentukan jenis kain dulu —
   (a) Balapak Penuh (motif full memenuhi badan) atau (b) Motif Tabur —
   keduanya tidak bisa digabungkan. Zona: Tumpal/Pucuk Atas, Tumpal/Pucuk
   Bawah, Tepi Kiri, Tepi Kanan, dan Badan Kain. Panjang kain 180 cm:
   badan Balapak Penuh terbagi 11 deret/pita motif bertumpuk yang dipilih
   satu-satu (boleh berulang berbeda, boleh 1 motif untuk semua deret);
   badan Motif Tabur tetap satu motif tabur (tidak dipaksa 11 deret).
   Motif punya peruntukan: tumpal, tepi, badan_balapak, badan_tabur
   (disimpan di zones_json). Desain lama 7 zona tetap bisa dibuka/dirender;
   saat divalidasi ulang desain lama dikonversi ke struktur baru.
   Harga & estimasi SELALU dihitung server. */
const STUDIO_TYPES=[
 {key:'balapak',label:'Songket Balapak Penuh'},
 {key:'tabur',label:'Songket Motif Tabur'}];
const STUDIO_TYPE_KEYS=STUDIO_TYPES.map(t=>t.key);
const STUDIO_ZONES=[
 {key:'tumpal_atas',label:'Tumpal/Pucuk Atas',purpose:'tumpal'},
 {key:'tumpal_bawah',label:'Tumpal/Pucuk Bawah',purpose:'tumpal'},
 {key:'tepi_kiri',label:'Tepi Kiri',purpose:'tepi'},
 {key:'tepi_kanan',label:'Tepi Kanan',purpose:'tepi'},
 {key:'badan',label:'Badan Kain',purpose:null}];
const STUDIO_ZONE_KEYS=STUDIO_ZONES.map(z=>z.key);
const STUDIO_PURPOSES=[
 {key:'tumpal',label:'Motif Tumpal/Pucuk'},
 {key:'tepi',label:'Motif Tepi'},
 {key:'badan_balapak',label:'Motif Badan Balapak Penuh'},
 {key:'badan_tabur',label:'Motif Badan Tabur'}];
const STUDIO_PURPOSE_KEYS=STUDIO_PURPOSES.map(x=>x.key);
const STUDIO_LEGACY_ZONE_KEYS=['kepala','tabur','tepi_atas','tepi_bawah','pinggir_kiri','pinggir_kanan'];
const STUDIO_PATTERNS=['pucuk-rebung','tanjak-lawang','bungo-tanjung','kaluak-paku','saik-galamai','bintang','itiak-pulang-patang','rangkiang',
 // Pola meniru komposisi balapak penuh pada foto songket asli Pak.
 'balapak-pandai-sikek','tumpal-pucuk-bunga','tepi-balapak',
 // Tiga motif badan balapak dari foto dekat motif badan Pak sendiri.
 'badan-kisi-belah-ketupat','badan-bunga-marun','badan-geometris-makau'];
const STUDIO_MAKAU=['silver','gold','tembaga'];
const STUDIO_BODY_ROWS=11;
const STUDIO_CLOTH_LENGTH_CM=180;
const STUDIO_COMPLEXITY=['ringan','sedang','rumit','sangat_rumit'];
async function studioPricing(){
 return{base_price:Number(await setting('studio_base_price','1800000')),
  base_days:Number(await setting('studio_base_days','30')),
  weight_grams:Number(await setting('studio_weight_grams','500')),
  makau:{silver:Number(await setting('studio_makau_silver','250000')),
   gold:Number(await setting('studio_makau_gold','450000')),
   tembaga:Number(await setting('studio_makau_tembaga','350000'))}};
}
function motifPurposes(m){let z=[];try{z=JSON.parse(m.zones_json||'[]')}catch{}
 // Nilai lama (zona 7 versi sebelumnya) dipetakan ke peruntukan baru.
 const map={kepala:'tumpal',tepi_atas:'tepi',tepi_bawah:'tepi',pinggir_kiri:'tepi',
  pinggir_kanan:'tepi',badan:'badan_balapak',tabur:'badan_tabur'};
 return[...new Set(z.map(x=>STUDIO_PURPOSE_KEYS.includes(x)?x:map[x]).filter(Boolean))]}
function motifPublic(m){const purposes=motifPurposes(m);
 return{id:m.id,name:m.name,pattern_key:m.pattern_key,image_url:m.image_url||'',complexity:m.complexity,
  price_add:m.price_add,days_add:m.days_add,zones:purposes,purposes,active:!!m.active,
  is_example:!!m.is_example,sort:m.sort}}
const validHexColor=v=>/^#[0-9a-fA-F]{6}$/.test(String(v||''));
function isLegacyDesign(d){const z=d&&d.zones;
 return!!(z&&typeof z==='object'&&!d.type&&STUDIO_LEGACY_ZONE_KEYS.some(k=>k in z))}
/* Konversi desain lama 7 zona ke struktur baru: kepala jadi tumpal dua ujung,
   pinggir jadi tepi, badan penuh jadi balapak (tabur lama tidak digabung),
   atau tabur bila badan lama kosong. */
function convertLegacyDesign(d){
 const z=d.zones||{};
 const type=z.badan?'balapak':'tabur';
 return{type,base_color:d.base_color,makau:d.makau,cloth_length_cm:STUDIO_CLOTH_LENGTH_CM,zones:{
  tumpal_atas:z.kepala||null,tumpal_bawah:z.kepala||null,
  tepi_kiri:z.pinggir_kiri||null,tepi_kanan:z.pinggir_kanan||null,
  badan:type==='tabur'?(z.tabur||null):null},
  body_rows:type==='balapak'&&z.badan?Array(STUDIO_BODY_ROWS).fill(z.badan):[]};
}
/* Validasi + normalisasi desain; mengembalikan snapshot lengkap (jenis kain,
   nama motif, pola, warna, makau, dan untuk balapak motif tiap deret
   badan 1-11) beserta harga & estimasi server. requireComplete=true
   untuk PO: jenis dipilih, tumpal/tepi terisi, dan badan lengkap
   (balapak: 11 deret terisi; tabur: motif tabur terisi).
   Aturan harga badan balapak (contoh, konsisten): tambahan harga motif
   adalah harga untuk badan penuh, jadi tiap deret dikenai
   round(price_add/11) dan tambahan hari tiap deret days_add/11
   (total hari dibulatkan). Satu motif di semua 11 deret berarti
   tambahan harga/hari motif itu secara penuh (selisih pembulatan kecil). */
async function validateDesign(input,requireComplete){
 let d=input&&typeof input==='object'?input:{};
 if(isLegacyDesign(d))d=convertLegacyDesign(d);
 const type=String(d.type||'').toLowerCase();
 if(!STUDIO_TYPE_KEYS.includes(type))
  throw new Error('Pilih jenis kain dulu: Songket Balapak Penuh atau Songket Motif Tabur');
 const baseColor=String(d.base_color||'').toLowerCase();
 if(!validHexColor(baseColor))throw new Error('Warna dasar kain tidak valid');
 const makau=String(d.makau||'').toLowerCase();
 if(!STUDIO_MAKAU.includes(makau))throw new Error('Benang makau harus silver, gold, atau tembaga');
 const zonesIn=d.zones&&typeof d.zones==='object'?d.zones:{};
 for(const k of Object.keys(zonesIn))
  if(!STUDIO_ZONE_KEYS.includes(k))throw new Error('Zona kain tidak dikenali: '+k);
 const pricing=await studioPricing();
 const zones={};let price=pricing.base_price+pricing.makau[makau];
 let days=pricing.base_days,filled=0;
 const validateSel=async(sel,purpose,label)=>{
  const motifId=Number(sel&&sel.motif_id);
  if(!Number.isInteger(motifId)||motifId<1)throw new Error('Motif pada '+label+' tidak valid');
  const color=String((sel&&sel.color)||'').toLowerCase();
  if(!validHexColor(color))throw new Error('Warna motif pada '+label+' tidak valid');
  const motif=await qGet('SELECT * FROM motifs WHERE id=? AND active=1',motifId);
  if(!motif)throw new Error('Motif pada '+label+' tidak ditemukan atau tidak aktif');
  if(!motifPurposes(motif).includes(purpose)){
   if(purpose==='badan_balapak'||purpose==='badan_tabur')
    throw new Error(type==='balapak'
     ?'Motif '+motif.name+' bukan motif badan balapak (motif tabur tidak bisa digabungkan dengan Balapak Penuh)'
     :'Motif '+motif.name+' bukan motif tabur (balapak penuh tidak bisa digabungkan dengan Motif Tabur)');
   throw new Error('Motif '+motif.name+' tidak diizinkan untuk '+label);
  }
  return{motif,color};
 };
 const selSnapshot=(motif,color,extra)=>({motif_id:motif.id,motif_name:motif.name,
  pattern_key:motif.pattern_key,image_url:motif.image_url||'',color,
  price_add:motif.price_add,days_add:motif.days_add,is_example:!!motif.is_example,...(extra||{})});
 for(const zone of STUDIO_ZONES){
  if(zone.key==='badan'&&type==='balapak'){zones.badan=null;continue}
  const sel=zonesIn[zone.key];
  if(!sel){zones[zone.key]=null;continue}
  const purpose=zone.key==='badan'?'badan_tabur':zone.purpose;
  const{motif,color}=await validateSel(sel,purpose,'zona '+zone.label);
  zones[zone.key]=selSnapshot(motif,color);
  price+=motif.price_add;days+=motif.days_add;filled++;
 }
 let bodyRows=[];
 if(type==='balapak'){
  let rowsIn=Array.isArray(d.body_rows)?d.body_rows:null;
  if(!rowsIn&&zonesIn.badan)rowsIn=Array(STUDIO_BODY_ROWS).fill(zonesIn.badan);
  if(!rowsIn)rowsIn=[];
  if(rowsIn.length>STUDIO_BODY_ROWS)
   throw new Error('Badan balapak tidak boleh lebih dari '+STUDIO_BODY_ROWS+' deret motif pada kain '+STUDIO_CLOTH_LENGTH_CM+' cm');
  bodyRows=Array(STUDIO_BODY_ROWS).fill(null);
  for(let i=0;i<rowsIn.length;i++){
   const sel=rowsIn[i];if(!sel)continue;
   const{motif,color}=await validateSel(sel,'badan_balapak','deret badan '+(i+1));
   const rowPrice=Math.round(motif.price_add/STUDIO_BODY_ROWS);
   bodyRows[i]=selSnapshot(motif,color,{row:i+1,price_add_row:rowPrice,
    days_add_row:+(motif.days_add/STUDIO_BODY_ROWS).toFixed(3)});
   price+=rowPrice;days+=motif.days_add/STUDIO_BODY_ROWS;filled++;
  }
 }
 const totalParts=type==='balapak'?4+STUDIO_BODY_ROWS:STUDIO_ZONES.length;
 if(requireComplete&&filled<totalParts){
  if(type==='balapak'){
   const missing=bodyRows.map((r,i)=>r?null:i+1).filter(Boolean);
   const zoneMissing=STUDIO_ZONES.filter(z=>z.key!=='badan'&&!zones[z.key]).map(z=>z.label);
   throw new Error('Lengkapi desain dulu sebelum Pre-Order: '
    +(zoneMissing.length?'zona '+zoneMissing.join(', ')+' kosong. ':'')
    +(missing.length?'Deret badan '+missing.join(', ')+' dari '+STUDIO_BODY_ROWS+' masih kosong.':''));
  }
  throw new Error('Isi kelima zona kain (tumpal atas, tumpal bawah, tepi kiri, tepi kanan, badan tabur) dulu sebelum Pre-Order desain ini');
 }
 days=Math.round(days);
 return{design:{type,base_color:baseColor,makau,cloth_length_cm:STUDIO_CLOTH_LENGTH_CM,zones,body_rows:bodyRows},
  price,days,filled,total_parts:totalParts,
  breakdown:{base_price:pricing.base_price,makau_price:pricing.makau[makau],
   motif_total:price-pricing.base_price-pricing.makau[makau],base_days:pricing.base_days,
   cloth_length_cm:STUDIO_CLOTH_LENGTH_CM,body_row_count:type==='balapak'?STUDIO_BODY_ROWS:0,
   body_rows_filled:bodyRows.filter(Boolean).length}};
}
/* Tekstur foto motif asli Pak untuk motif peniru foto. Nilai image_url
   bawaan di bawah adalah kunci pemetaan frontend ke data URI base64 yang
   disematkan di public/studio-textures.js (jalur push hanya menerima file
   teks, jadi tile JPG biner terpisah tidak ikut paket deploy). */
const STUDIO_SEED_TEXTURES={'Balapak Pandai Sikek':'/img/studio/badan-balapak-foto.jpg',
 'Badan Kisi Belah Ketupat':'/img/studio/badan-kisi-foto.jpg',
 'Badan Bunga Marun':'/img/studio/badan-bunga-foto.jpg',
 'Badan Geometris Makau':'/img/studio/badan-geometris-foto.jpg',
 'Tumpal Pucuk Bunga':'/img/studio/tumpal-foto.jpg','Tepi Balapak':'/img/studio/tepi-foto.jpg'};
const STUDIO_SEED_MOTIFS=[
 // Tiga motif pertama meniru motif balapak penuh pada foto songket asli Pak:
 // pita badan berulang, tumpal segitiga berisi bunga, lajur tepi bergaris.
 ['Balapak Pandai Sikek','balapak-pandai-sikek','sangat_rumit',650000,10,['badan_balapak']],
 // Tiga foto motif badan Pak sebagai pilihan Badan Balapak tersendiri,
 // bertekstur foto asli (bertanda contoh sampai harga asli diisi admin).
 ['Badan Kisi Belah Ketupat','badan-kisi-belah-ketupat','rumit',550000,8,['badan_balapak']],
 ['Badan Bunga Marun','badan-bunga-marun','rumit',500000,7,['badan_balapak']],
 ['Badan Geometris Makau','badan-geometris-makau','sangat_rumit',600000,9,['badan_balapak']],
 ['Tumpal Pucuk Bunga','tumpal-pucuk-bunga','rumit',450000,7,['tumpal']],
 ['Tepi Balapak','tepi-balapak','rumit',300000,4,['tepi']],
 ['Pucuk Rebung','pucuk-rebung','sedang',300000,5,['tumpal']],
 ['Tanjak Lawang','tanjak-lawang','rumit',450000,7,['tumpal','badan_balapak']],
 ['Rangkiang','rangkiang','sangat_rumit',550000,9,['tumpal','badan_balapak']],
 ['Kaluak Limo','kaluak-paku','sedang',300000,5,['tumpal','badan_tabur']],
 ['Saik Galamai','saik-galamai','ringan',150000,2,['tepi','badan_tabur']],
 ['Kaluak Paku','kaluak-paku','sedang',225000,3,['tepi','badan_tabur','badan_balapak']],
 ['Balah Ketupat','saik-galamai','rumit',400000,6,['tepi','badan_balapak']],
 ['Itiak Pulang Patang','itiak-pulang-patang','rumit',500000,8,['badan_balapak']],
 ['Bungo Tanjung','bungo-tanjung','sedang',275000,4,['badan_tabur','badan_balapak']],
 ['Bintang','bintang','ringan',175000,2,['badan_tabur']],
 ['Tampuk Manggih','bungo-tanjung','ringan',200000,3,['badan_tabur','tepi']]];
function studioSeedTemplates(ids){
 const z=(motif,color)=>({motif_id:ids[motif],color});
 const rows=(motifs,color)=>Array.from({length:STUDIO_BODY_ROWS},
  (_,i)=>z(motifs[i%motifs.length],color));
 return[
  ['Balapak Marun Gold','Tekstur foto motif balapak penuh asli Pak pada kain 180 cm: dasar marun, makau gold rapat, tumpal belah ketupat di dua ujung, lajur tepi berkolom motif, dan 11 deret motif badan berulang dari foto motif badan asli.',
   {type:'balapak',base_color:'#4a0f14',makau:'gold',zones:{
    tumpal_atas:z('Tumpal Pucuk Bunga','#7a1f1f'),tumpal_bawah:z('Tumpal Pucuk Bunga','#7a1f1f'),
    tepi_kiri:z('Tepi Balapak','#7a1f1f'),tepi_kanan:z('Tepi Balapak','#7a1f1f'),badan:null},
   body_rows:rows(['Badan Kisi Belah Ketupat','Badan Bunga Marun','Badan Geometris Makau'],'#7a1f1f')}],
  ['Balapak Klasik Hitam','Hitam dan marun dengan makau gold, badan motif penuh yang megah.',
   {type:'balapak',base_color:'#1a1512',makau:'gold',zones:{
    tumpal_atas:z('Rangkiang','#7a1f1f'),tumpal_bawah:z('Rangkiang','#7a1f1f'),
    tepi_kiri:z('Balah Ketupat','#7a1f1f'),tepi_kanan:z('Balah Ketupat','#7a1f1f'),badan:null},
   body_rows:rows(['Itiak Pulang Patang'],'#a83232')}],
  ['Tabur Pengantin Marun','Dasar marun dengan motif tabur bunga dan makau gold untuk hari istimewa.',
   {type:'tabur',base_color:'#4a0f14',makau:'gold',zones:{
    tumpal_atas:z('Kaluak Limo','#c9a84c'),tumpal_bawah:z('Kaluak Limo','#c9a84c'),
    tepi_kiri:z('Tampuk Manggih','#c9a84c'),tepi_kanan:z('Tampuk Manggih','#c9a84c'),
    badan:z('Bungo Tanjung','#c9a84c')}}],
  ['Tabur Modern Silver','Navy tenang dengan motif tabur geometris ringan dan makau silver.',
   {type:'tabur',base_color:'#16233f',makau:'silver',zones:{
    tumpal_atas:z('Pucuk Rebung','#2e4a7a'),tumpal_bawah:z('Pucuk Rebung','#2e4a7a'),
    tepi_kiri:z('Saik Galamai','#2e4a7a'),tepi_kanan:z('Saik Galamai','#2e4a7a'),
    badan:z('Bintang','#5b7fb8')}}]];
}
async function seedStudio(){
 const t=now();
 /* Migrasi v5: tiga foto motif badan Pak menjadi pilihan motif Badan
    Balapak tersendiri (sebelumnya hanya digabung dalam tekstur Balapak
    Pandai Sikek). Hanya menambah motif contoh yang belum ada dan
    memasang image_url foto pada motif contoh yang masih kosong; motif
    buatan admin (termasuk yang namanya sama) tidak ditimpa. Sekali jalan. */
 async function seedStudioV5(){
  if(await setting('studio_v5_seeded'))return;
  const names=['Badan Kisi Belah Ketupat','Badan Bunga Marun','Badan Geometris Makau'];
  const combined=await qGet("SELECT sort FROM motifs WHERE name='Balapak Pandai Sikek' ORDER BY id LIMIT 1");
  const sort=combined?combined.sort:1;
  for(const name of names){
   const r=STUDIO_SEED_MOTIFS.find(x=>x[0]===name);
   const ex=await qGet('SELECT * FROM motifs WHERE name=? ORDER BY id LIMIT 1',name);
   if(!ex)
    await qRun('INSERT INTO motifs(name,pattern_key,complexity,price_add,days_add,zones_json,active,is_example,sort,created_at,image_url) VALUES(?,?,?,?,?,?,1,1,?,?,?)',
     r[0],r[1],r[2],r[3],r[4],JSON.stringify(r[5]),sort,t,STUDIO_SEED_TEXTURES[name]||'');
   else if(ex.is_example&&(ex.image_url==null||ex.image_url===''))
    await qRun('UPDATE motifs SET image_url=? WHERE id=?',STUDIO_SEED_TEXTURES[name]||'',ex.id);
  }
  await setSetting('studio_v5_seeded','1');
 }
 /* Migrasi v6: badan balapak menjadi 11 deret motif pada kain 180 cm.
    Templat contoh balapak diperbarui ke body_rows; motif gabungan
    Balapak Pandai Sikek tetap aktif agar desain/snapshot lama tetap
    bisa dirender, tetapi disembunyikan dari picker customer (frontend).
    Desain tersimpan lama tidak disentuh; dikonversi saat dibuka. */
 async function seedStudioV6(){
  if(await setting('studio_v6_seeded'))return;
  const all=await qAll('SELECT id,name FROM motifs ORDER BY id');
  const ids={};for(const m of all)if(!(m.name in ids))ids[m.name]=m.id;
  if(ids['Badan Kisi Belah Ketupat']&&ids['Tumpal Pucuk Bunga']){
   for(const tp of studioSeedTemplates(ids).filter(x=>x[2].type==='balapak')){
    const ex=await qGet('SELECT * FROM studio_templates WHERE name=? ORDER BY id LIMIT 1',tp[0]);
    if(ex&&ex.is_example)
     await qRun('UPDATE studio_templates SET description=?,design_json=? WHERE id=?',
      tp[1],JSON.stringify(tp[2]),ex.id);
   }
  }
  await setSetting('studio_v6_seeded','1');
 }
 if(!await setting('studio_seeded')){
  const ids={};let sort=0;
  for(const r of STUDIO_SEED_MOTIFS){
   const info=await qRun('INSERT INTO motifs(name,pattern_key,complexity,price_add,days_add,zones_json,active,is_example,sort,created_at,image_url) VALUES(?,?,?,?,?,?,1,1,?,?,?)',
    r[0],r[1],r[2],r[3],r[4],JSON.stringify(r[5]),++sort,t,STUDIO_SEED_TEXTURES[r[0]]||'');
   ids[r[0]]=info.lastInsertRowid;
  }
  sort=0;
  for(const tp of studioSeedTemplates(ids))
   await qRun('INSERT INTO studio_templates(name,description,design_json,active,is_example,sort,created_at) VALUES(?,?,?,1,1,?,?)',
    tp[0],tp[1],JSON.stringify(tp[2]),++sort,t);
  await setSetting('studio_seeded','1');
 }
 /* Migrasi struktur baru untuk database yang sudah ter-seed versi 7 zona:
    peruntukan motif contoh disesuaikan, motif contoh baru ditambah, templat
    contoh lama dinonaktifkan dan diganti templat balapak/tabur. Motif &
    templat buatan admin (bukan contoh) tidak ditimpa; nilai zona lama pada
    motif admin dipetakan ke peruntukan baru. Sekali jalan. */
 if(!await setting('studio_v2_seeded')){
 const existing=await qAll('SELECT * FROM motifs ORDER BY sort,id');
 const byName={};
 for(const m of existing)byName[m.name]=m;
 let maxSort=existing.reduce((a,m)=>Math.max(a,m.sort||0),0);
 for(const r of STUDIO_SEED_MOTIFS){
  const ex=byName[r[0]];
  if(!ex){
   const info=await qRun('INSERT INTO motifs(name,pattern_key,complexity,price_add,days_add,zones_json,active,is_example,sort,created_at,image_url) VALUES(?,?,?,?,?,?,1,1,?,?,?)',
    r[0],r[1],r[2],r[3],r[4],JSON.stringify(r[5]),++maxSort,t,STUDIO_SEED_TEXTURES[r[0]]||'');
   byName[r[0]]={id:info.lastInsertRowid,name:r[0]};
  }else if(ex.is_example){
   await qRun('UPDATE motifs SET pattern_key=?,complexity=?,price_add=?,days_add=?,zones_json=? WHERE id=?',
    r[1],r[2],r[3],r[4],JSON.stringify(r[5]),ex.id);
  }else{
   await qRun('UPDATE motifs SET zones_json=? WHERE id=?',
    JSON.stringify(motifPurposes(ex)),ex.id);
  }
 }
 // Motif admin lain yang tidak ada di daftar contoh: petakan zona lamanya.
 for(const m of existing)
  if(!STUDIO_SEED_MOTIFS.some(r=>r[0]===m.name))
   await qRun('UPDATE motifs SET zones_json=? WHERE id=?',JSON.stringify(motifPurposes(m)),m.id);
 const ids={};for(const n of Object.keys(byName))ids[n]=byName[n].id;
 const templates=await qAll('SELECT * FROM studio_templates ORDER BY sort,id');
 let hasV2Example=false;
 for(const tp of templates){
  let d=null;try{d=JSON.parse(tp.design_json)}catch{}
  if(tp.is_example&&tp.active&&d&&STUDIO_TYPE_KEYS.includes(d.type))hasV2Example=true;
  else if(tp.is_example&&tp.active)
   await qRun('UPDATE studio_templates SET active=0 WHERE id=?',tp.id);
 }
 if(!hasV2Example){
  let sort=templates.reduce((a,x)=>Math.max(a,x.sort||0),0);
  for(const tp of studioSeedTemplates(ids))
   await qRun('INSERT INTO studio_templates(name,description,design_json,active,is_example,sort,created_at) VALUES(?,?,?,1,1,?,?)',
    tp[0],tp[1],JSON.stringify(tp[2]),++sort,t);
 }
 await setSetting('studio_v2_seeded','1');
 }
 /* Migrasi pola balapak meniru foto songket asli Pak untuk database yang
    sudah ter-seed: motif contoh Balapak Pandai Sikek, Tumpal Pucuk Bunga,
    dan Tepi Balapak ditambah bila belum ada, urutan tampil motif contoh
    mengikuti daftar seed, dan templat contoh Balapak Marun Gold memakai
    ketiganya. Motif/templat buatan admin (bukan contoh) tidak ditimpa;
    desain tersimpan dan snapshot pesanan lama tidak disentuh. Sekali jalan. */
 if(await setting('studio_v3_seeded')){
  /* Migrasi tekstur foto motif asli Pak: tiga motif contoh peniru foto
     diberi image_url tile foto; motif buatan admin tidak ditimpa. */
  if(!await setting('studio_v4_seeded')){
   for(const [nm,url] of Object.entries(STUDIO_SEED_TEXTURES))
    await qRun("UPDATE motifs SET image_url=? WHERE name=? AND is_example=1 AND (image_url IS NULL OR image_url='')",url,nm);
   await setSetting('studio_v4_seeded','1');
  }
  await seedStudioV5();
  await seedStudioV6();
  return;
 }
 const motifsNow=await qAll('SELECT * FROM motifs ORDER BY sort,id');
 const byNameNow={};
 for(const m of motifsNow)byNameNow[m.name]=m;
 let maxSortNow=motifsNow.reduce((a,m)=>Math.max(a,m.sort||0),0);
 for(const r of STUDIO_SEED_MOTIFS){
  if(byNameNow[r[0]])continue;
  const info=await qRun('INSERT INTO motifs(name,pattern_key,complexity,price_add,days_add,zones_json,active,is_example,sort,created_at,image_url) VALUES(?,?,?,?,?,?,1,1,?,?,?)',
   r[0],r[1],r[2],r[3],r[4],JSON.stringify(r[5]),++maxSortNow,t,STUDIO_SEED_TEXTURES[r[0]]||'');
  byNameNow[r[0]]={id:info.lastInsertRowid,name:r[0],is_example:1};
 }
 for(let i=0;i<STUDIO_SEED_MOTIFS.length;i++){
  const m=byNameNow[STUDIO_SEED_MOTIFS[i][0]];
  if(m&&m.is_example)await qRun('UPDATE motifs SET sort=? WHERE id=?',i+1,m.id);
 }
 const idsNow={};for(const n of Object.keys(byNameNow))idsNow[n]=byNameNow[n].id;
 const balapakTemplate=studioSeedTemplates(idsNow)[0];
 const existingTemplate=await qGet("SELECT * FROM studio_templates WHERE name='Balapak Marun Gold' ORDER BY id LIMIT 1");
 if(existingTemplate&&existingTemplate.is_example)
  await qRun('UPDATE studio_templates SET description=?,design_json=? WHERE id=?',
   balapakTemplate[1],JSON.stringify(balapakTemplate[2]),existingTemplate.id);
 await setSetting('studio_v3_seeded','1');
 await setSetting('studio_v4_seeded','1');
 await seedStudioV5();
 await seedStudioV6();
}
async function seed(){
 if(!await qGet("SELECT id FROM users WHERE email='admin@merisongket.local'")){
  const initial=process.env.ADMIN_INITIAL_PASSWORD||crypto.randomBytes(12).toString('base64url');
  await qRun('INSERT INTO users(name,email,password_hash,role,must_change_password,created_at) VALUES(?,?,?,?,1,?)','Admin Meri Songket','admin@merisongket.local',hashPassword(initial),'admin',now());
  if(!process.env.ADMIN_INITIAL_PASSWORD)console.log('Password awal admin (sekali tampil, segera ganti): '+initial);
 }
 // Admin lama yang masih memakai password awal bawaan wajib menggantinya (tetap bisa login).
 if(!await setting('admin_must_change_checked')){await qRun("UPDATE users SET must_change_password=1 WHERE role='admin'");await setSetting('admin_must_change_checked','1')}
 if(!await setting('initial_payment_hours'))await setSetting('initial_payment_hours','24');
 if(!await setting('settlement_grace_days'))await setSetting('settlement_grace_days','7');
 if(!await setting('qris_image'))await setSetting('qris_image','');
 if(!await setting('welcome_voucher_active'))await setSetting('welcome_voucher_active','0');
 if(!await setting('welcome_voucher_code'))await setSetting('welcome_voucher_code','SELAMATDATANG10');
 if(!await setting('welcome_voucher_days'))await setSetting('welcome_voucher_days','30');
 // Migrasi keterangan voucher sambutan lama yang masih bertanda CONTOH (mis. database demo):
 // hanya diubah bila teks lama masih mengandung kata CONTOH, keterangan hasil edit admin tidak disentuh.
 await qRun("UPDATE vouchers SET description='Sambutan pelanggan baru: diskon 10% maks Rp300.000, min. belanja Rp1.000.000, 1x per customer',is_example=0 WHERE code='SELAMATDATANG10' AND description LIKE '%CONTOH%'");
 if((await qGet('SELECT COUNT(*) c FROM products')).c===0){
  const items=[
   ['Motif Pucuk Rebung','Koleksi Klasik','Songket Pandai Sikek bermotif pucuk rebung. DATA CONTOH — ganti harga, stok, dan foto dengan data asli.',2850000,'ready',3,0,'/img/motif-pucuk-rebung.png',3400000],
   ['Motif Kaluak Limo','Edisi Terbatas','Motif kaluak limo dengan detail benang emas. DATA CONTOH.',3250000,'ready',2,0,'/img/motif-kaluak-limo.png',3900000],
   ['Songket Detail Emas','Koleksi Bangsawan','Tenun eksklusif dibuat berdasarkan pesanan. DATA CONTOH.',4500000,'po',5,45,'/img/generated-songket-hitam-emas.png',5600000],
   ['Kain Songket Warisan','Koleksi Klasik','Kain panjang songket untuk acara adat dan istimewa. DATA CONTOH.',3750000,'po',4,60,'/img/foto1.png',4500000],
   ['Selendang Songket Pandai Sikek','Selendang','Selendang tenun tangan dari Nagari Pandai Sikek. DATA CONTOH.',1450000,'ready',6,0,'/img/generated-selendang-songket.png',1800000],
   ['Songket Pesanan Khusus','Pesanan Khusus','Warna dan motif dapat didiskusikan dengan admin. DATA CONTOH.',5000000,'po',3,75,'/img/generated-songket-emas-merah.png',6000000],
   ['Kain Tenun Motif Tradisi','Kain Panjang','Kain tenun tradisi Minangkabau. DATA CONTOH.',2650000,'ready',4,0,'/img/meri_songket.png',3200000],
   ['Songket Atelier Meri','Edisi Terbatas','Edisi atelier dengan kuota penenunan terbatas. DATA CONTOH.',5500000,'po',2,90,'/img/proses-penatapan.png',6800000]];
  const st=prep('INSERT INTO products(name,category,description,price,type,stock,po_days,image,active,is_example,created_at,compare_at_price) VALUES(?,?,?,?,?,?,?,?,1,1,?,?)');
  for(const x of items)await st.run(...x.slice(0,8),now(),x[8]);
 }
 // Harga coret contoh untuk produk contoh lama: hanya yang masih bertanda contoh,
 // harga jualnya masih harga seed awal, dan harga coretnya masih kosong.
 // Produk yang pernah diedit admin (is_example=0) tidak disentuh; flag mencegah
 // pengisian ulang bila admin sengaja mengosongkan harga coretnya.
 if(!await setting('compare_at_example_seeded')){
  const contoh=[['Motif Pucuk Rebung',2850000,3400000],['Motif Kaluak Limo',3250000,3900000],
   ['Songket Detail Emas',4500000,5600000],['Kain Songket Warisan',3750000,4500000],
   ['Selendang Songket Pandai Sikek',1450000,1800000],['Songket Pesanan Khusus',5000000,6000000],
   ['Kain Tenun Motif Tradisi',2650000,3200000],['Songket Atelier Meri',5500000,6800000]];
  for(const [nm,pr,cp] of contoh)
   await qRun('UPDATE products SET compare_at_price=? WHERE name=? AND price=? AND is_example=1 AND compare_at_price IS NULL',cp,nm,pr);
  await setSetting('compare_at_example_seeded','1');
 }
}
/* seed dijalankan di initReady di bawah */
async function notify(userId,title,message,link=''){await qRun('INSERT INTO notifications(user_id,title,message,link,created_at) VALUES(?,?,?,?,?)',userId,title,message,link,now())}
async function notifyAdmins(title,message,link=''){for(const a of await qAll("SELECT id FROM users WHERE role='admin'"))await notify(a.id,title,message,link)}
function history(order,event){let h=[];try{h=JSON.parse(order.history||'[]')}catch{}h.push({event,at:now()});return JSON.stringify(h)}
async function restoreStock(order){if(!order.stock_reserved)return;const items=await qAll('SELECT * FROM order_items WHERE order_id=?',order.id);const up=prep('UPDATE products SET stock=stock+? WHERE id=?');for(const i of items){if(i.product_id)await up.run(i.qty,i.product_id)};await qRun('UPDATE orders SET stock_reserved=0 WHERE id=?',order.id)}
async function sweepExpired(){const rows=await qAll("SELECT * FROM orders WHERE (status='awaiting_payment' AND initial_deadline<?) OR (status='proof_uploaded' AND initial_deadline<?)",now(),addMs(now(),-72*36e5));for(const o of rows){await restoreStock(o);await releasePromo(o);await qRun("UPDATE payments SET status='rejected',note='Kedaluwarsa otomatis',reviewed_at=? WHERE order_id=? AND status='pending'",now(),o.id);await qRun("UPDATE orders SET status='cancelled',history=?,updated_at=? WHERE id=?",history(o,'Pesanan dibatalkan otomatis karena batas pembayaran awal terlewat'),now(),o.id);await notify(o.user_id,'Pesanan kedaluwarsa','Pesanan '+o.code+' dibatalkan karena pembayaran awal melewati batas waktu.','#orders')}
 // near settlement notifications once per day-ish: if deadline within 3 days and no similar today
 const soon=await qAll("SELECT * FROM orders WHERE remaining>0 AND settlement_deadline IS NOT NULL AND settlement_deadline<? AND status IN('processing','awaiting_settlement','verified')",addMs(now(),3*864e5));
 for(const o of soon){const today=now().slice(0,10);const exists=await qGet("SELECT id FROM notifications WHERE user_id=? AND title='Pengingat pelunasan' AND message LIKE ? AND created_at LIKE ?",o.user_id,'%'+o.code+'%',today+'%');if(!exists)await notify(o.user_id,'Pengingat pelunasan','Batas pelunasan pesanan '+o.code+' adalah '+o.settlement_deadline.slice(0,10)+'.','#orders')}}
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
// Inisialisasi database + seed sekali; handler API menunggu promise ini.
const initReady=(async()=>{
 for(let attempt=1;;attempt++){try{await initDb();await seed();await seedShipping();await seedStudio();break}catch(e){if(attempt>=3)throw e;await new Promise(r=>setTimeout(r,attempt*1000))}}
 if(!await setting('sessions_hashed')){
  for(const r of await qAll('SELECT token FROM sessions')){
   try{await qRun('UPDATE sessions SET token=? WHERE token=?',sessionHash(r.token),r.token)}catch{}}
  await setSetting('sessions_hashed','1');}
})().catch(e=>{console.error('Inisialisasi database gagal:',e);throw e});
async function currentUser(req){const t=parseCookies(req).session;if(!t)return null;const s=await qGet('SELECT * FROM sessions WHERE token=? AND expires_at>?',sessionHash(t),now());if(!s)return null;return await qGet('SELECT * FROM users WHERE id=?',s.user_id)}
const SECURITY_HEADERS={
 'Content-Security-Policy':"default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin',
 'Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
function send(res,code,obj,headers={}){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Content-Length':Buffer.byteLength(b),...SECURITY_HEADERS,...headers});res.end(b)}
const rateBuckets=new Map();
function tryRateLimit(req,bucket,limit,windowMs,keyExtra=''){
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
 const key=bucket+':'+ip+':'+keyExtra;const t=Date.now();
 let arr=(rateBuckets.get(key)||[]).filter(x=>t-x<windowMs);
 if(arr.length>=limit){rateBuckets.set(key,arr);return false}
 arr.push(t);rateBuckets.set(key,arr);
 if(rateBuckets.size>5000){for(const[k,v]of rateBuckets)if(!v.length||t-v[v.length-1]>windowMs)rateBuckets.delete(k)}
 return true;
}
function rateLimit(req,res,bucket,limit,windowMs,keyExtra=''){
 if(!tryRateLimit(req,bucket,limit,windowMs,keyExtra)){err(res,429,'Terlalu banyak percobaan. Coba lagi nanti.');return false}
 return true;
}
function isHttps(req){return process.env.COOKIE_SECURE==='1'||String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https'}
function sessionCookie(req,token,maxAge){return 'session='+token+'; HttpOnly; Path=/; SameSite=Lax; Max-Age='+maxAge+(isHttps(req)?'; Secure':'')}
function err(res,code,msg){send(res,code,{error:msg})}
function redirect(res,location,headers={}){
 res.writeHead(302,{Location:location,'Cache-Control':'no-store',...SECURITY_HEADERS,...headers});
 res.end();
}
function appBaseUrl(req){
 const configured=String(process.env.APP_BASE_URL||'').trim().replace(/\/+$/,'');
 if(configured){
  try{const u=new URL(configured);if(u.protocol==='https:'||u.protocol==='http:')return configured}catch{}
 }
 const proto=isHttps(req)?'https':'http';
 return proto+'://'+String(req.headers.host||'localhost');
}
function smtpConfig(){
 const cfg={host:String(process.env.SMTP_HOST||'').trim(),
  port:Number(process.env.SMTP_PORT||0),
  user:String(process.env.SMTP_USER||''),
  pass:String(process.env.SMTP_PASS||''),
  from:String(process.env.SMTP_FROM||'').trim(),
  secure:String(process.env.SMTP_SECURE||'').trim().toLowerCase()};
 cfg.configured=!!(cfg.host&&Number.isInteger(cfg.port)&&cfg.port>0&&cfg.port<65536&&cfg.user&&cfg.pass&&cfg.from);
 return cfg;
}
function smtpConfigured(){return smtpConfig().configured}
function googleConfigured(){
 return !!(String(process.env.GOOGLE_CLIENT_ID||'').trim()&&String(process.env.GOOGLE_CLIENT_SECRET||'').trim());
}
// SMTP murni node net/tls (tanpa dependensi): implicit TLS port 465,
// STARTTLS port 587, plain hanya port lain (mis. tes lokal SMTP_SECURE=0).
// SMTP_SECURE=1 memaksa implicit TLS di port selain 587.
async function sendSmtpMail({to,subject,text}){
 const cfg=smtpConfig();
 if(!cfg.configured)throw new Error('SMTP belum dikonfigurasi');
 const cleanHeader=v=>String(v||'').replace(/[\r\n]+/g,' ').trim();
 const fromHeader=cleanHeader(cfg.from);
 const fromMatch=/<([^<>\s]+@[^<>\s]+)>/.exec(fromHeader);
 const fromAddr=fromMatch?fromMatch[1]:fromHeader;
 const toAddr=cleanHeader(to);
 if(!/^[^\s@<>]+@[^\s@<>]+$/.test(fromAddr)||!/^[^\s@<>]+@[^\s@<>]+$/.test(toAddr))
  throw new Error('Alamat email pengirim/penerima tidak valid');
 const implicitTls=cfg.port===465||((cfg.secure==='1'||cfg.secure==='true')&&cfg.port!==587);
 const useStartTls=cfg.port===587;
 let socket=null,buffer='',waiters=[];
 const failAll=e=>{const w=waiters;waiters=[];for(const x of w)x.reject(e)};
 function onData(chunk){
  buffer+=chunk.toString('utf8');
  // Balasan SMTP selesai bila ada baris "NNN " (spasi, bukan strip multiline).
  let m;
  while(waiters.length&&(m=/(?:^|\r\n)(\d{3}) ([^\r\n]*)\r\n/.exec(buffer))){
   const end=m.index+m[0].length;
   const raw=buffer.slice(0,end);buffer=buffer.slice(end);
   const w=waiters.shift();w.resolve({code:Number(m[1]),text:raw});
  }
 }
 function attach(sock){
  socket=sock;buffer='';
  sock.setEncoding('utf8');sock.setTimeout(15000);
  sock.on('data',onData);
  sock.on('timeout',()=>{sock.destroy(new Error('SMTP timeout'))});
  sock.on('error',e=>failAll(e));
  sock.on('close',()=>failAll(new Error('Koneksi SMTP tertutup')));
 }
 function readReply(){
  return new Promise((resolve,reject)=>{
   const w={resolve,reject};waiters.push(w);
   // Data mungkin sudah tiba sebelum waiter terdaftar.
   let m;
   if((m=/(?:^|\r\n)(\d{3}) ([^\r\n]*)\r\n/.exec(buffer))){
    const end=m.index+m[0].length;const raw=buffer.slice(0,end);buffer=buffer.slice(end);
    waiters=waiters.filter(x=>x!==w);resolve({code:Number(m[1]),text:raw});
   }
  });
 }
 async function command(line,expected){
  if(line!==null)socket.write(line+'\r\n');
  const r=await readReply();
  if(expected&&!expected.includes(r.code))throw new Error('SMTP menolak perintah ('+r.code+')');
  return r;
 }
 try{
  const initial=implicitTls
   ?tls.connect({host:cfg.host,port:cfg.port,servername:cfg.host,rejectUnauthorized:true})
   :net.connect({host:cfg.host,port:cfg.port});
  attach(initial);
  await new Promise((resolve,reject)=>{
   const ev=implicitTls?'secureConnect':'connect';
   initial.once(ev,resolve);initial.once('error',reject);
  });
  await command(null,[220]);
  let ehlo=await command('EHLO merisongket.local',[250]);
  if(useStartTls){
   if(!/STARTTLS/i.test(ehlo.text))throw new Error('Server SMTP tidak menawarkan STARTTLS');
   await command('STARTTLS',[220]);
   const plain=socket;
   plain.removeAllListeners('data');plain.removeAllListeners('error');
   plain.removeAllListeners('close');plain.removeAllListeners('timeout');
   const upgraded=tls.connect({socket:plain,servername:cfg.host,rejectUnauthorized:true});
   attach(upgraded);
   await new Promise((resolve,reject)=>{
    upgraded.once('secureConnect',resolve);upgraded.once('error',reject);
   });
   ehlo=await command('EHLO merisongket.local',[250]);
  }
  if(cfg.user&&cfg.pass){
   await command('AUTH LOGIN',[334]);
   await command(Buffer.from(cfg.user,'utf8').toString('base64'),[334]);
   await command(Buffer.from(cfg.pass,'utf8').toString('base64'),[235]);
  }
  await command('MAIL FROM:<'+fromAddr+'>',[250]);
  await command('RCPT TO:<'+toAddr+'>',[250,251]);
  await command('DATA',[354]);
  const body=String(text||'').replace(/\r\n/g,'\n').replace(/\n/g,'\r\n')
   .split('\r\n').map(l=>l.startsWith('.')?'.'+l:l).join('\r\n');
  const message=[
   'From: '+fromHeader,
   'To: '+toAddr,
   'Subject: '+cleanHeader(subject),
   'Date: '+new Date().toUTCString(),
   'Message-ID: <'+crypto.randomBytes(16).toString('hex')+'@merisongket.local>',
   'MIME-Version: 1.0',
   'Content-Type: text/plain; charset=utf-8',
   'Content-Transfer-Encoding: 8bit',
   '',body,'.',''].join('\r\n');
  await command(message.replace(/\r\n$/,''),[250]);
  try{await command('QUIT',[221])}catch{}
 }finally{
  if(socket)socket.destroy();
 }
}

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
 if(u.startsWith('/img/')||u.startsWith('/uploads/produk-')||u.startsWith('/uploads/motif-')||u.startsWith('https://'))return u;
 throw new Error('URL gambar harus unggahan lokal atau https://')}
async function orderDetail(o){o.items=await qAll('SELECT oi.*,p.image FROM order_items oi LEFT JOIN products p ON p.id=oi.product_id WHERE oi.order_id=?',o.id);for(const i of o.items){i.design=null;if(i.design_snapshot){try{i.design=JSON.parse(i.design_snapshot)}catch{}}}o.reviews=await qAll('SELECT * FROM reviews WHERE order_id=?',o.id);o.payments=await qAll('SELECT * FROM payments WHERE order_id=? ORDER BY id DESC',o.id);o.payment_attempts=await qAll('SELECT id,midtrans_order_id,order_id,stage,method,bank,amount,status,va_number,qr_string,qr_url,expiry_time,created_at,paid_at FROM payment_attempts WHERE order_id=? ORDER BY id DESC',o.id);try{o.history=JSON.parse(o.history||'[]')}catch{o.history=[]}const u=await qGet('SELECT name,email,phone FROM users WHERE id=?',o.user_id);o.user=u;return o}

// --- Midtrans (Virtual Account + QRIS dinamis) ---
// Server Key HANYA dari env MIDTRANS_SERVER_KEY; tanpa env ini pembayaran
// nonaktif dan customer melihat pesan pembayaran sedang disiapkan (tanpa QRIS manual). Mode produksi dari
// MIDTRANS_IS_PRODUCTION=1/true; selain itu sandbox. MIDTRANS_API_BASE hanya
// untuk pengujian lokal (mock), jangan diisi di produksi.
// Signature Secret Key terpisah dari env MIDTRANS_SIGNATURE_SECRET_KEY dipakai
// memverifikasi signature_key notifikasi/respons Midtrans
// (SHA512 order_id+status_code+gross_amount+SignatureSecretKey); bila env itu
// kosong, fallback ke Server Key (kompatibilitas lama).
const MIDTRANS_BANKS=['bca','bni','bri','permata','mandiri'];
function midtransConfig(){
 const key=String(process.env.MIDTRANS_SERVER_KEY||'').trim();
 const signatureKey=String(process.env.MIDTRANS_SIGNATURE_SECRET_KEY||'').trim()||key;
 const prod=['1','true'].includes(String(process.env.MIDTRANS_IS_PRODUCTION||'').trim().toLowerCase());
 const override=String(process.env.MIDTRANS_API_BASE||'').trim().replace(/\/+$/,'');
 return{key,signatureKey,production:prod,base:override||(prod?'https://api.midtrans.com':'https://api.sandbox.midtrans.com')};
}
function midtransEnabled(){return !!midtransConfig().key}
function midtransSignature(orderId,statusCode,grossAmount,key){
 return crypto.createHash('sha512').update(String(orderId)+String(statusCode)+String(grossAmount)+key).digest('hex');
}
function midtransRawSummary(obj){
 if(!obj||typeof obj!=='object')return'';
 const keep={};
 for(const k of['status_code','status_message','transaction_id','transaction_status','fraud_status','payment_type','gross_amount','currency','expiry_time','settlement_time','va_numbers','permata_va_number','bill_key','biller_code','qr_string'])
  if(obj[k]!==undefined)keep[k]=obj[k];
 return JSON.stringify(keep).slice(0,4000);
}
function publicAttempt(a){
 if(!a)return null;
 return{id:a.id,midtrans_order_id:a.midtrans_order_id,order_id:a.order_id,stage:a.stage,
  method:a.method,bank:a.bank||'',amount:a.amount,status:a.status,va_number:a.va_number||'',
  qr_string:a.qr_string||'',qr_url:a.qr_url||'',expiry_time:a.expiry_time||null,
  created_at:a.created_at,paid_at:a.paid_at||null};
}
async function midtransRequest(pathname,options={}){
 const cfg=midtransConfig();
 const r=await fetch(cfg.base+pathname,{...options,
  headers:{'Content-Type':'application/json',Accept:'application/json',
   Authorization:'Basic '+Buffer.from(cfg.key+':').toString('base64'),...(options.headers||{})},
  signal:AbortSignal.timeout(20000)});
 let text='';try{text=await r.text()}catch{}
 let body=null;try{body=text?JSON.parse(text):null}catch{}
 return{httpStatus:r.status,body,text:String(text||'').slice(0,500)};
}
function logMidtransReject(label,resp){
 const body=(resp&&resp.body)||{};
 const msgs=Array.isArray(body.error_messages)?body.error_messages.join('; '):'';
 console.error(label,'httpStatus='+(resp?resp.httpStatus:'?'),
  'status_code='+(body.status_code!==undefined?body.status_code:'-'),
  'status_message='+(body.status_message||msgs||'-'),
  (!resp||!resp.body)&&resp&&resp.text?'body='+resp.text:'');
}
// Terapkan notifikasi/status Midtrans yang SUDAH terverifikasi signature-nya.
// Idempoten: settlement yang sama datang dua kali tidak menggandakan pembayaran.
async function applyMidtransResult(attempt,payload){
 const txStatus=String(payload.transaction_status||'');
 const fraud=String(payload.fraud_status||'');
 let mapped=null;
 if(txStatus==='settlement'||(txStatus==='capture'&&fraud!=='challenge'&&fraud!=='deny'))mapped='paid';
 else if(txStatus==='capture'&&fraud==='challenge')mapped='pending';
 else if(txStatus==='pending'||txStatus==='authorize')mapped='pending';
 else if(txStatus==='expire')mapped='expired';
 else if(['cancel','deny','failure'].includes(txStatus))mapped='failed';
 else if(['refund','partial_refund','chargeback','partial_chargeback'].includes(txStatus))mapped='refunded';
 if(!mapped)return{attempt:publicAttempt(attempt),ignored:true};
 if(attempt.status==='paid'&&mapped==='paid')return{attempt:publicAttempt(attempt),duplicate:true};
 if(mapped!=='paid'){
  if(attempt.status!=='paid')
   await qRun('UPDATE payment_attempts SET status=?,transaction_id=?,raw_response=?,updated_at=? WHERE id=?',
    mapped,String(payload.transaction_id||attempt.transaction_id||''),midtransRawSummary(payload),now(),attempt.id);
  if(mapped==='refunded')
   await notifyAdmins('Refund/chargeback Midtrans','Tagihan '+attempt.midtrans_order_id+' berstatus '+txStatus+'. Periksa dashboard Midtrans dan pesanan terkait.','#admin-orders');
  return{attempt:publicAttempt(await qGet('SELECT * FROM payment_attempts WHERE id=?',attempt.id))};
 }
 // mapped === 'paid': uang diterima. Catat pembayaran terverifikasi sekali saja.
 const o=await qGet('SELECT * FROM orders WHERE id=?',attempt.order_id);
 await qRun("UPDATE payment_attempts SET status='paid',paid_at=?,transaction_id=?,raw_response=?,updated_at=? WHERE id=?",
  attempt.paid_at||now(),String(payload.transaction_id||attempt.transaction_id||''),midtransRawSummary(payload),now(),attempt.id);
 const methodLabel=attempt.method==='qris'?'QRIS':'Virtual Account '+(attempt.bank||'').toUpperCase();
 const note='Midtrans '+methodLabel+' · '+attempt.midtrans_order_id;
 const already=await qGet('SELECT id FROM payments WHERE order_id=? AND kind=? AND status=? AND note=?',attempt.order_id,attempt.stage,'verified',note);
 if(!already)
  await qRun("INSERT INTO payments(order_id,user_id,kind,amount,proof_path,status,note,created_at,reviewed_at) VALUES(?,?,?,?,?,'verified',?,?,?)",
   attempt.order_id,attempt.user_id,attempt.stage,attempt.amount,'',note,now(),now());
 if(!o)return{attempt:publicAttempt(await qGet('SELECT * FROM payment_attempts WHERE id=?',attempt.id))};
 const payableInitial=attempt.stage==='initial'&&['awaiting_payment','proof_uploaded'].includes(o.status);
 const payableSettle=attempt.stage==='settlement'&&o.remaining>0&&['processing','awaiting_settlement','verified','packing'].includes(o.status);
 if(payableInitial||payableSettle){
  // Bukti manual yang masih pending untuk tahap ini tidak lagi perlu diverifikasi.
  await qRun("UPDATE payments SET status='rejected',note='Digantikan pembayaran Midtrans terverifikasi',reviewed_at=? WHERE order_id=? AND kind=? AND status='pending'",
   now(),o.id,attempt.stage);
  let st,event;
  if(attempt.stage==='initial'){
   st=o.remaining>0?'verified':'paid_in_full';
   event=o.remaining>0?'Pembayaran awal terverifikasi via Midtrans ('+methodLabel+'), pesanan siap diproses/ditenun'
    :'Pembayaran terverifikasi via Midtrans ('+methodLabel+') dan lunas';
  }else{
   st='paid_in_full';event='Pelunasan terverifikasi via Midtrans ('+methodLabel+'), pesanan lunas';
   await qRun('UPDATE orders SET remaining=0 WHERE id=?',o.id);
  }
  await qRun('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?',st,history(o,event),now(),o.id);
  await notify(o.user_id,'Pembayaran terverifikasi','Pesanan '+o.code+': '+event+'.','#orders');
  await notifyAdmins('Pembayaran Midtrans masuk','Pesanan '+o.code+' dibayar via '+methodLabel+' sebesar Rp'+Number(attempt.amount).toLocaleString('id-ID')+'.','#admin-orders');
 }else{
  // Uang masuk tetapi pesanan sudah tidak dalam status yang dapat dibayar
  // (mis. dibatalkan/kedaluwarsa/sudah lunas lewat jalur lain): jangan ubah
  // pesanan membabi buta, admin yang menindaklanjuti (refund/manual).
  await notifyAdmins('Pembayaran Midtrans perlu ditindaklanjuti',
   'Tagihan '+attempt.midtrans_order_id+' untuk pesanan '+o.code+' lunas di Midtrans, tetapi status pesanan saat ini '+o.status+'. Periksa dan tindak lanjuti manual (mis. refund).','#admin-orders');
 }
 return{attempt:publicAttempt(await qGet('SELECT * FROM payment_attempts WHERE id=?',attempt.id)),
  order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))};
}
function verifyMidtransPayload(payload){
 const cfg=midtransConfig();
 if(!cfg.key)return{ok:false,code:503,error:'Pembayaran Midtrans belum diaktifkan'};
 const orderId=String(payload.order_id||''),statusCode=String(payload.status_code||'');
 const gross=payload.gross_amount===undefined?'':String(payload.gross_amount);
 const sig=String(payload.signature_key||'').toLowerCase();
 if(!orderId||!statusCode||!gross||!sig)return{ok:false,code:400,error:'Notifikasi tidak lengkap'};
 const expected=midtransSignature(orderId,statusCode,gross,cfg.signatureKey);
 if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))
  return{ok:false,code:403,error:'Tanda tangan notifikasi tidak valid'};
 return{ok:true,orderId,gross};
}

async function api(req,res,pathname,query){
 await sweepExpired();
 const method=req.method,user=await currentUser(req);let m;
 const needUser=()=>{if(!user){err(res,401,'Silakan masuk terlebih dahulu');return false}return true};
 const needAdmin=()=>{if(!user||user.role!=='admin'){err(res,403,'Khusus admin');return false}
  if(user.must_change_password&&method!=='GET'){err(res,403,'Ganti password admin terlebih dahulu di menu Akun & Password');return false}return true};
 if(method!=='GET'&&req.headers.origin){try{const oh=new URL(req.headers.origin).host;if(oh!==req.headers.host)return err(res,403,'Permintaan ditolak')}catch{return err(res,403,'Permintaan ditolak')}}
 try{
  if(pathname==='/api/settings'&&method==='GET'){const welcome=await welcomeVoucherInfo(null);
   return send(res,200,{initial_payment_hours:Number(await setting('initial_payment_hours','24')),settlement_grace_days:Number(await setting('settlement_grace_days','7')),
   promo_banner:await setting('promo_banner_active')==='1'?{text:await setting('promo_banner_text'),link:await setting('promo_banner_link','#koleksi')}:null,
   google_enabled:googleConfigured(),email_reset_enabled:smtpConfigured(),midtrans_enabled:midtransEnabled(),
   welcome_voucher:welcome.active?{active:true,code:welcome.code,description:welcome.description}:null});}
  if(pathname==='/api/payments/midtrans/notification'&&method==='POST'){
   const payload=await jsonBody(req);
   const v=verifyMidtransPayload(payload);
   if(!v.ok)return err(res,v.code,v.error);
   const attempt=await qGet('SELECT * FROM payment_attempts WHERE midtrans_order_id=?',v.orderId);
   if(!attempt)return err(res,404,'Tagihan tidak ditemukan');
   if(Math.round(Number(v.gross))!==attempt.amount||!/^\d+(\.0+)?$/.test(v.gross))
    return err(res,400,'Nominal notifikasi tidak cocok dengan tagihan');
   await applyMidtransResult(attempt,payload);
   return send(res,200,{ok:true});
  }
  if(pathname==='/api/promo'&&method==='GET'){
   const t=now();
   const sales=await Promise.all((await qAll('SELECT * FROM flash_sales WHERE active=1 AND ends_at>? ORDER BY starts_at',t)).map(async sale=>({
    id:sale.id,name:sale.name,starts_at:sale.starts_at,ends_at:sale.ends_at,running:sale.starts_at<=t,
    items:await Promise.all((await qAll(`SELECT fi.id item_id,fi.flash_price,fi.quota,fi.sold,p.* FROM flash_sale_items fi JOIN products p ON p.id=fi.product_id WHERE fi.sale_id=? AND p.active=1`,sale.id))
     .map(async r=>{const prod=await decorateProduct({...r});return{product:prod,flash_price:r.flash_price,original_price:r.price,remaining_quota:Math.max(0,r.quota-r.sold)}}))})));
   const freeShip=(await qGet("SELECT COUNT(*) c FROM vouchers WHERE active=1 AND type='free_shipping' AND (starts_at IS NULL OR starts_at<=?) AND (ends_at IS NULL OR ends_at>?)",t,t)).c>0;
   return send(res,200,{banner:await setting('promo_banner_active')==='1'?{text:await setting('promo_banner_text'),link:await setting('promo_banner_link','#koleksi')}:null,
    flash_sales:sales,has_free_shipping_coupon:freeShip,
    has_active_coupon:(await qGet('SELECT COUNT(*) c FROM vouchers WHERE active=1')).c>0});
  }
  if((m=/^\/api\/private-files\/([A-Za-z0-9._-]+)$/.exec(pathname))&&method==='GET'){
   const name=path.basename(m[1]);
   const paths=['/uploads/'+name,'/api/private-files/'+name];
   // Foto ulasan yang tidak disembunyikan admin tampil publik di halaman produk.
   const rev=await qGet('SELECT * FROM reviews WHERE image_path IN (?,?)',paths[0],paths[1]);
   const publicReviewPhoto=rev&&!rev.hidden;
   if(!publicReviewPhoto&&!needUser())return;
   const pay=await qGet('SELECT p.*,o.user_id owner_id FROM payments p JOIN orders o ON o.id=p.order_id WHERE p.proof_path IN (?,?)',paths[0],paths[1]);
   const ord=await qGet('SELECT * FROM orders WHERE shipment_proof_path IN (?,?) OR delivery_proof_path IN (?,?)',paths[0],paths[1],paths[0],paths[1]);
   const ownerId=pay?pay.owner_id:(ord?ord.user_id:(rev?rev.user_id:null));
   if(!publicReviewPhoto&&(ownerId===null||(user.role!=='admin'&&ownerId!==user.id)))return err(res,404,'Berkas tidak ditemukan');
   let file=path.join(PRIVATE_UPLOADS,name);if(!fs.existsSync(file))file=path.join(UPLOADS,name);
   if(!path.resolve(file).startsWith(path.resolve(UPLOADS)))return err(res,403,'Dilarang');
   return fs.readFile(file,(e,data)=>{if(e)return err(res,404,'Berkas tidak ditemukan');
    res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream',
     'Cache-Control':'private, no-store','Content-Disposition':'inline; filename="'+name+'"',...SECURITY_HEADERS});res.end(data)});
  }

  /* ---------- Studio Motif Meri ---------- */
  if(pathname==='/api/studio'&&method==='GET'){
   const motifs=(await qAll('SELECT * FROM motifs WHERE active=1 ORDER BY sort,id')).map(motifPublic);
   const templates=(await qAll('SELECT * FROM studio_templates WHERE active=1 ORDER BY sort,id'))
    .map(t=>{let design=null;try{design=JSON.parse(t.design_json)}catch{}
     return{id:t.id,name:t.name,description:t.description,design,is_example:!!t.is_example}});
   return send(res,200,{types:STUDIO_TYPES,zones:STUDIO_ZONES,purposes:STUDIO_PURPOSES,motifs,templates,pricing:await studioPricing(),cloth_length_cm:STUDIO_CLOTH_LENGTH_CM,body_row_count:STUDIO_BODY_ROWS,
    patterns:STUDIO_PATTERNS,makau:STUDIO_MAKAU});
  }
  if(pathname==='/api/studio/quote'&&method==='POST'){
   if(!rateLimit(req,res,'studio-quote',60,6e4))return;
   const b=await jsonBody(req);
   const q=await validateDesign(b.design,!!b.require_complete);
   return send(res,200,{price:q.price,days:q.days,filled:q.filled,total_parts:q.total_parts,breakdown:q.breakdown,design:q.design});
  }
  if((m=/^\/api\/studio\/shared\/([A-Za-z0-9_-]{20,80})$/.exec(pathname))&&method==='GET'){
   const row=await qGet('SELECT * FROM saved_designs WHERE share_token=?',m[1]);
   if(!row)return err(res,404,'Tautan desain tidak ditemukan');
   let design=null;try{design=JSON.parse(row.design_json)}catch{}
   return send(res,200,{name:row.name,design});
  }
  if(pathname==='/api/studio/designs'&&method==='GET'){if(!needUser())return;
   const rows=await qAll('SELECT * FROM saved_designs WHERE user_id=? ORDER BY id DESC',user.id);
   return send(res,200,{designs:rows.map(r=>{let design=null;try{design=JSON.parse(r.design_json)}catch{}
    return{id:r.id,name:r.name,design,share_token:r.share_token,created_at:r.created_at,updated_at:r.updated_at}})});
  }
  if(pathname==='/api/studio/designs'&&method==='POST'){if(!needUser())return;
   if(user.role==='admin')return err(res,403,'Desain tersimpan khusus customer');
   if(!rateLimit(req,res,'studio-save',30,36e5,String(user.id)))return;
   const b=await jsonBody(req);
   const q=await validateDesign(b.design,false);
   const name=clean(b.name,80)||'Desain Saya';
   const count=(await qGet('SELECT COUNT(*) c FROM saved_designs WHERE user_id=?',user.id)).c;
   if(count>=50)return err(res,400,'Maksimal 50 desain tersimpan, hapus desain lama dulu');
   const info=await qRun('INSERT INTO saved_designs(user_id,name,design_json,created_at,updated_at) VALUES(?,?,?,?,?)',
    user.id,name,JSON.stringify(q.design),now(),now());
   return send(res,201,{design:{id:info.lastInsertRowid,name,design:q.design,price:q.price,days:q.days}});
  }
  if((m=/^\/api\/studio\/designs\/(\d+)$/.exec(pathname))&&(method==='PUT'||method==='DELETE')){if(!needUser())return;
   const row=await qGet('SELECT * FROM saved_designs WHERE id=? AND user_id=?',m[1],user.id);
   if(!row)return err(res,404,'Desain tidak ditemukan');
   if(method==='DELETE'){await qRun('DELETE FROM saved_designs WHERE id=?',row.id);return send(res,200,{ok:true})}
   const b=await jsonBody(req);
   const q=await validateDesign(b.design,false);
   const name=clean(b.name,80)||row.name;
   await qRun('UPDATE saved_designs SET name=?,design_json=?,updated_at=? WHERE id=?',
    name,JSON.stringify(q.design),now(),row.id);
   return send(res,200,{design:{id:row.id,name,design:q.design,price:q.price,days:q.days}});
  }
  if((m=/^\/api\/studio\/designs\/(\d+)\/share$/.exec(pathname))&&method==='POST'){if(!needUser())return;
   const row=await qGet('SELECT * FROM saved_designs WHERE id=? AND user_id=?',m[1],user.id);
   if(!row)return err(res,404,'Desain tidak ditemukan');
   let token=row.share_token;
   if(!token){token=crypto.randomBytes(24).toString('base64url');
    await qRun('UPDATE saved_designs SET share_token=? WHERE id=?',token,row.id);}
   return send(res,200,{share_token:token,path:'/#studio?share='+token});
  }
  if(pathname==='/api/products'&&method==='GET'){
   let rows=await qAll('SELECT * FROM products WHERE active=1');
   const q=(query.get('q')||'').toLowerCase(),type=query.get('type'),cat=query.get('category'),sort=query.get('sort');
   if(q)rows=rows.filter(p=>(p.name+' '+p.category+' '+p.description).toLowerCase().includes(q));
   if(type)rows=rows.filter(p=>p.type===type); if(cat)rows=rows.filter(p=>p.category===cat);
   if(sort==='price_asc')rows.sort((a,b)=>a.price-b.price); if(sort==='price_desc')rows.sort((a,b)=>b.price-a.price); if(sort==='newest')rows.sort((a,b)=>b.id-a.id);
   const cats=[...new Set((await qAll('SELECT category FROM products WHERE active=1')).map(x=>x.category))];
   return send(res,200,{products:await Promise.all(rows.map(async p=>await decorateProduct(p))),categories:cats});
  } 
  if((m=/^\/api\/products\/(\d+)$/.exec(pathname))&&method==='GET'){const p=await qGet('SELECT * FROM products WHERE id=? AND active=1',m[1]);if(!p)return err(res,404,'Produk tidak ditemukan');
   p.reviews=(await qAll(`SELECT r.id,r.rating,r.comment,r.created_at,r.admin_reply,r.admin_reply_at,r.image_path,u.name,
     oi.type item_type FROM reviews r JOIN users u ON u.id=r.user_id
     LEFT JOIN order_items oi ON oi.order_id=r.order_id AND oi.product_id=r.product_id
     WHERE r.product_id=? AND r.hidden=0 ORDER BY r.id DESC LIMIT 50`,p.id))
     .map(r=>({...r,name:maskName(r.name)}));
   const bd=await qAll('SELECT rating,COUNT(*) c FROM reviews WHERE product_id=? AND hidden=0 GROUP BY rating',p.id);
   p.rating_breakdown=[5,4,3,2,1].map(star=>({star,count:(bd.find(x=>x.rating===star)||{}).c||0}));
   return send(res,200,{product:await decorateProduct(p)})}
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
   if(await qGet('SELECT id FROM users WHERE email=?',email))return err(res,409,'Pendaftaran tidak dapat diproses. Jika Anda sudah punya akun, silakan masuk.');
   const info=await prep('INSERT INTO users(name,email,password_hash,role,phone,address,title,first_name,last_name,birth_date,subscribe_info,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(name,email,hashPassword(password),'user',phone,clean(b.address,500),clean(b.title,20),first,last,birth,b.subscribe_info?1:0,now());
   const u=await qGet('SELECT * FROM users WHERE id=?',info.lastInsertRowid);
   await claimWelcomeVoucher(u,{auto:true});
   return await login(req,res,u)}
  if(pathname==='/api/auth/login'&&method==='POST'){const b=await jsonBody(req);const email=clean(b.email,150).toLowerCase();
   if(!rateLimit(req,res,'login',10,15*6e4,email))return;
   const u=await qGet('SELECT * FROM users WHERE email=?',email);
   const pw=String(b.password||'');
   const ok=pw.length<=128&&verifyPassword(pw,u?u.password_hash:DUMMY_HASH);
   if(!u||!ok)return err(res,401,'Email atau password salah');return await login(req,res,u)}
  async function createSessionCookie(req,u){const token=crypto.randomBytes(32).toString('hex');
   const days=u.role==='admin'?7:30;
   await qRun('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,?)',sessionHash(token),u.id,addMs(now(),days*864e5));
   return sessionCookie(req,token,days*86400)}
  async function login(req,res,u){
   return send(res,200,{user:publicUser(u)},{'Set-Cookie':await createSessionCookie(req,u)})}
  if(pathname==='/api/auth/logout'&&method==='POST'){const t=parseCookies(req).session;if(t)await qRun('DELETE FROM sessions WHERE token=?',sessionHash(t));return send(res,200,{ok:true},{'Set-Cookie':sessionCookie(req,'',0)})}
  if(pathname==='/api/auth/forgot-password'&&method==='POST'){
   const b=await jsonBody(req);const email=clean(b.email,150).toLowerCase();
   const emailConfigured=smtpConfigured();
   const generic=()=>send(res,200,{ok:true,
    message:'Jika email terdaftar, kode verifikasi 6 digit akan dikirim ke email tersebut.',
    email_configured:emailConfigured});
   // Rate limit diam-diam: respons tetap generik agar tidak membocorkan akun.
   const allowed=tryRateLimit(req,'forgot-password',5,36e5,email)&&tryRateLimit(req,'forgot-password-ip',20,36e5);
   if(!allowed||!emailConfigured||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return generic();
   const u=await qGet('SELECT * FROM users WHERE email=?',email);
   if(!u)return generic();
   const code=String(crypto.randomInt(0,1000000)).padStart(6,'0');
   const tokenHash=crypto.createHash('sha256').update(u.id+':'+code).digest('hex');
   await qRun('DELETE FROM password_resets WHERE user_id=? AND used_at IS NULL',u.id);
   await qRun('INSERT INTO password_resets(token_hash,user_id,expires_at,used_at,created_at,attempts) VALUES(?,?,?,?,?,0)',
    tokenHash,u.id,addMs(now(),10*6e4),null,now());
   try{
    await sendSmtpMail({to:u.email,subject:'Kode verifikasi atur ulang password Meri Songket',
     text:'Halo '+String(u.name||'').replace(/[\r\n]+/g,' ')+',\n\n'+
      'Kami menerima permintaan untuk mengatur ulang password akun Meri Songket Anda.\n'+
      'Kode verifikasi Anda: '+code+'\n\nMasukkan kode ini di halaman lupa password dalam 10 menit untuk membuat password baru. Jangan berikan kode ini kepada siapa pun.\n\n'+
      'Jika Anda tidak meminta ini, abaikan email ini. Password Anda tidak berubah.\n\n'+
      'Meri Songket'});
   }catch(e){
    // Jangan pernah mencatat token/tautan; token yang gagal terkirim dibatalkan.
    console.error('Pengiriman email reset password gagal');
    try{await qRun('DELETE FROM password_resets WHERE token_hash=?',tokenHash)}catch{}
   }
   return generic();
  }
  if(pathname==='/api/auth/reset-password'&&method==='POST'){
   const b=await jsonBody(req);const email=clean(b.email,150).toLowerCase(),code=clean(b.code,10);
   const genericError=()=>err(res,400,'Kode verifikasi tidak valid atau sudah kedaluwarsa. Silakan minta kode baru.');
   if(!tryRateLimit(req,'reset-password',10,15*6e4,email))return genericError();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6}$/.test(code))return genericError();
   const u=await qGet('SELECT * FROM users WHERE email=?',email);
   if(!u)return genericError();
   const row=await qGet('SELECT * FROM password_resets WHERE user_id=? AND used_at IS NULL ORDER BY created_at DESC',u.id);
   if(!row||new Date(row.expires_at).getTime()<=Date.now()||Number(row.attempts||0)>=5)return genericError();
   const codeHash=crypto.createHash('sha256').update(u.id+':'+code).digest('hex');
   const match=row.token_hash.length===codeHash.length&&crypto.timingSafeEqual(Buffer.from(row.token_hash),Buffer.from(codeHash));
   if(!match){
    const attempts=Number(row.attempts||0)+1;
    await qRun('UPDATE password_resets SET attempts=?,used_at=? WHERE token_hash=?',attempts,attempts>=5?now():null,row.token_hash);
    return genericError();}
   const pwErr=passwordError(String(b.new_password||''),u.email);
   if(pwErr)return err(res,400,pwErr);
   await qRun('UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?',
    hashPassword(String(b.new_password)),u.id);
   await qRun('UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL',now(),u.id);
   await qRun('DELETE FROM sessions WHERE user_id=?',u.id);
   return send(res,200,{ok:true,message:'Password berhasil diubah. Silakan masuk dengan password baru.'});
  }
  if(pathname==='/api/auth/google'&&method==='GET'){
   if(!googleConfigured())return redirect(res,'/?google=unavailable#home');
   const state=crypto.randomBytes(32).toString('base64url');
   const params=new URLSearchParams({
    client_id:String(process.env.GOOGLE_CLIENT_ID).trim(),
    redirect_uri:appBaseUrl(req)+'/api/auth/google/callback',
    response_type:'code',scope:'openid email profile',state});
   const stateCookie='google_state='+state+'; HttpOnly; Path=/; SameSite=Lax; Max-Age=600'+(isHttps(req)?'; Secure':'');
   return redirect(res,'https://accounts.google.com/o/oauth2/v2/auth?'+params.toString(),
    {'Set-Cookie':stateCookie});
  }
  if(pathname==='/api/auth/google/callback'&&method==='GET'){
   const clearState='google_state=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'+(isHttps(req)?'; Secure':'');
   const failGoogle=()=>redirect(res,'/?google=error#home',{'Set-Cookie':clearState});
   try{
    if(!googleConfigured())return redirect(res,'/?google=unavailable#home',{'Set-Cookie':clearState});
    const code=String(query.get('code')||''),state=String(query.get('state')||'');
    const cookieState=String(parseCookies(req).google_state||'');
    const stateOk=!!code&&!!state&&state.length===cookieState.length&&
     crypto.timingSafeEqual(Buffer.from(state),Buffer.from(cookieState));
    if(!stateOk||query.get('error'))return failGoogle();
    const tokenRes=await fetch('https://oauth2.googleapis.com/token',{
     method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams({client_id:String(process.env.GOOGLE_CLIENT_ID).trim(),
      client_secret:String(process.env.GOOGLE_CLIENT_SECRET).trim(),code,
      grant_type:'authorization_code',
      redirect_uri:appBaseUrl(req)+'/api/auth/google/callback'}),
     signal:AbortSignal.timeout(10000)});
    if(!tokenRes.ok)return failGoogle();
    const tokenJson=await tokenRes.json();
    if(!tokenJson.access_token)return failGoogle();
    const infoRes=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{
     headers:{Authorization:'Bearer '+tokenJson.access_token},
     signal:AbortSignal.timeout(10000)});
    if(!infoRes.ok)return failGoogle();
    const profile=await infoRes.json();
    const sub=clean(profile.sub,200),email=clean(profile.email,150).toLowerCase();
    const verified=profile.email_verified===true||profile.email_verified==='true';
    if(!sub||!verified||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return failGoogle();
    let u=await qGet('SELECT * FROM users WHERE google_sub=?',sub);
    let isNew=false;
    if(!u){
     u=await qGet('SELECT * FROM users WHERE email=?',email);
     if(u){
      if(u.google_sub&&u.google_sub!==sub)return failGoogle();
      await qRun('UPDATE users SET google_sub=? WHERE id=?',sub,u.id);
      u=await qGet('SELECT * FROM users WHERE id=?',u.id);
     }else{
      const first=clean(profile.given_name,60),last=clean(profile.family_name,60);
      const name=clean(profile.name,100)||clean((first+' '+last).trim(),100)||email.split('@')[0];
      const info=await prep('INSERT INTO users(name,email,password_hash,role,first_name,last_name,google_sub,created_at) VALUES(?,?,?,?,?,?,?,?)')
       .run(name,email,hashPassword(crypto.randomBytes(32).toString('hex')),'user',first,last,sub,now());
      u=await qGet('SELECT * FROM users WHERE id=?',info.lastInsertRowid);
      isNew=true;
     }
    }
    if(isNew)await claimWelcomeVoucher(u,{auto:true});
    return redirect(res,'/#akun',{'Set-Cookie':[await createSessionCookie(req,u),clearState]});
   }catch(e){
    return failGoogle();
   }
  }
  if(pathname==='/api/me/welcome-voucher'&&method==='GET'){if(!needUser())return;
   const w=await welcomeVoucherInfo(user);
   return send(res,200,{welcome:{active:w.active,code:w.code,description:w.description,
    terms:w.terms,claimed:w.claimed,used:w.used,eligible:w.eligible}})}
  if(pathname==='/api/me/welcome-voucher/claim'&&method==='POST'){if(!needUser())return;
   try{
    await claimWelcomeVoucher(user);
    const w=await welcomeVoucherInfo(user);
    return send(res,200,{ok:true,welcome:{active:w.active,code:w.code,description:w.description,
     terms:w.terms,claimed:w.claimed,used:w.used,eligible:w.eligible}});
   }catch(e){return err(res,400,String(e.message||'Voucher akun baru tidak dapat diklaim'))}}
  if(pathname==='/api/me'&&method==='GET')return send(res,200,{user:publicUser(user)});
  if(pathname==='/api/me'&&method==='PUT'){if(!needUser())return;const b=await jsonBody(req);const first=b.first_name!==undefined?clean(b.first_name,60):(user.first_name||''),last=b.last_name!==undefined?clean(b.last_name,60):(user.last_name||'');
   const fullName=clean(b.name,100)||clean((first+' '+last).trim(),100)||user.name;
   await prep('UPDATE users SET name=?,phone=?,address=?,title=?,first_name=?,last_name=?,birth_date=?,subscribe_info=? WHERE id=?')
    .run(fullName,clean(b.phone,30),clean(b.address,500),b.title!==undefined?clean(b.title,20):(user.title||''),first,last,
     b.birth_date!==undefined?clean(b.birth_date,10):(user.birth_date||''),b.subscribe_info!==undefined?(b.subscribe_info?1:0):(user.subscribe_info||0),user.id);return send(res,200,{user:publicUser(await qGet('SELECT * FROM users WHERE id=?',user.id))})}
  if(pathname==='/api/me/change-password'&&method==='POST'){if(!needUser())return;const b=await jsonBody(req);if(!verifyPassword(String(b.current_password||''),user.password_hash))return err(res,400,'Password saat ini salah');const pwErr=passwordError(String(b.new_password||''),user.email);if(pwErr)return err(res,400,pwErr);await qRun('UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?',hashPassword(String(b.new_password)),user.id);
   const cur=parseCookies(req).session;if(cur)await qRun('DELETE FROM sessions WHERE user_id=? AND token<>?',user.id,sessionHash(cur));
   else await qRun('DELETE FROM sessions WHERE user_id=?',user.id);
   return send(res,200,{ok:true,user:publicUser(await qGet('SELECT * FROM users WHERE id=?',user.id))})}
  if(pathname==='/api/wishlist'&&method==='GET'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Wishlist khusus customer');const rows=await qAll('SELECT p.* FROM wishlist w JOIN products p ON p.id=w.product_id WHERE w.user_id=?',user.id);return send(res,200,{products:rows})}
  if((m=/^\/api\/wishlist\/(\d+)$/.exec(pathname))&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Wishlist khusus customer');const ex=await qGet('SELECT * FROM wishlist WHERE user_id=? AND product_id=?',user.id,m[1]);if(ex){await qRun('DELETE FROM wishlist WHERE user_id=? AND product_id=?',user.id,m[1]);return send(res,200,{wishlisted:false})}await qRun('INSERT INTO wishlist(user_id,product_id) VALUES(?,?)',user.id,m[1]);return send(res,200,{wishlisted:true})}
  if(pathname==='/api/notifications'&&method==='GET'){if(!needUser())return;return send(res,200,{notifications:await qAll('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50',user.id)})}
  if(pathname==='/api/notifications/read'&&method==='POST'){if(!needUser())return;await qRun('UPDATE notifications SET is_read=1 WHERE user_id=?',user.id);return send(res,200,{ok:true})}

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
  if(pathname==='/api/addresses'&&method==='GET'){if(!needUser())return;return send(res,200,{addresses:await qAll('SELECT * FROM addresses WHERE user_id=? ORDER BY is_main DESC,id DESC',user.id)})}
  if(pathname==='/api/addresses'&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Alamat khusus customer');const b=await jsonBody(req);
   const a=validateAddress(b);await validateRegionConsistency(a);const count=(await qGet('SELECT COUNT(*) c FROM addresses WHERE user_id=?',user.id)).c;
   if(a.is_main||count===0){await qRun('UPDATE addresses SET is_main=0 WHERE user_id=?',user.id);a.is_main=1}
   const info=await prep('INSERT INTO addresses(user_id,label,recipient_name,phone,province,city,district,village,postal_code,detail,note,is_main,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(user.id,a.label,a.recipient_name,a.phone,a.province,a.city,a.district,a.village,a.postal_code,a.detail,a.note,a.is_main,now(),now());
   return send(res,201,{address:await qGet('SELECT * FROM addresses WHERE id=?',info.lastInsertRowid)})}
  if((m=/^\/api\/addresses\/(\d+)$/.exec(pathname))&&method==='PUT'){if(!needUser())return;const ex=await qGet('SELECT * FROM addresses WHERE id=? AND user_id=?',m[1],user.id);if(!ex)return err(res,404,'Alamat tidak ditemukan');
   const a=validateAddress(await jsonBody(req));
   const regionUnchanged=normRegion(a.province)===normRegion(ex.province)&&normRegion(a.city)===normRegion(ex.city)
    &&normRegion(a.district)===normRegion(ex.district)&&normRegion(a.village)===normRegion(ex.village);
   if(!regionUnchanged)await validateRegionConsistency(a);
   if(a.is_main)await qRun('UPDATE addresses SET is_main=0 WHERE user_id=?',user.id);
   await prep('UPDATE addresses SET label=?,recipient_name=?,phone=?,province=?,city=?,district=?,village=?,postal_code=?,detail=?,note=?,is_main=?,updated_at=? WHERE id=?')
    .run(a.label,a.recipient_name,a.phone,a.province,a.city,a.district,a.village,a.postal_code,a.detail,a.note,a.is_main,now(),ex.id);
   return send(res,200,{address:await qGet('SELECT * FROM addresses WHERE id=?',ex.id)})}
  if((m=/^\/api\/addresses\/(\d+)$/.exec(pathname))&&method==='DELETE'){if(!needUser())return;
   const ex=await qGet('SELECT * FROM addresses WHERE id=? AND user_id=?',m[1],user.id);
   await qRun('DELETE FROM addresses WHERE id=? AND user_id=?',m[1],user.id);
   if(ex&&ex.is_main){const next=await qGet('SELECT id FROM addresses WHERE user_id=? ORDER BY id DESC LIMIT 1',user.id);
    if(next)await qRun('UPDATE addresses SET is_main=1 WHERE id=?',next.id)}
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
   return send(res,200,{zone:zoneOfProvince(province),options:await shippingOptions(province,weight,poDays)})}
  if(pathname==='/api/vouchers/validate'&&method==='POST'){if(!needUser())return;if(!rateLimit(req,res,'voucher',20,10*6e4,String(user.id)))return;const b=await jsonBody(req);
   const r=await voucherDiscount(clean(b.code,40),int(b.subtotal,0),int(b.shipping_cost,0),{userId:user.id,readyTotal:int(b.ready_total||0,0),poTotal:int(b.po_total||0,0)});
   return send(res,200,{discount:r.discount,code:r.voucher?r.voucher.code:''})}
  if((m=/^\/api\/orders\/(\d+)\/complete$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   if(o.status!=='shipped')return err(res,400,'Pesanan hanya dapat diselesaikan setelah dikirim');
   await qRun("UPDATE orders SET status='completed',history=?,updated_at=? WHERE id=?",history(o,'Pesanan diterima dan diselesaikan customer'),now(),o.id);
   await notifyAdmins('Pesanan selesai','Pesanan '+o.code+' telah diterima customer.','#admin-orders');
   return send(res,200,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
  if((m=/^\/api\/orders\/(\d+)\/reviews$/.exec(pathname))&&method==='POST'){if(!needUser())return;
   if(user.role==='admin')return err(res,403,'Penilaian khusus customer');
   if(!rateLimit(req,res,'review',10,36e5,String(user.id)))return;
   const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   if(o.status!=='completed')return err(res,400,'Penilaian hanya setelah pesanan selesai');
   let b={},photo=null;
   if(String(req.headers['content-type']||'').includes('multipart/form-data')){
    const parsed=parseMultipart(await readBody(req),req.headers['content-type']);b=parsed.fields;photo=parsed.files.photo||null;
   }else b=await jsonBody(req);
   const rating=int(b.rating,1);if(rating>5)return err(res,400,'Bintang 1 sampai 5');
   const item=await qGet('SELECT * FROM order_items WHERE order_id=? AND product_id=?',o.id,int(b.product_id,1));
   if(!item)return err(res,400,'Produk tidak ada di pesanan ini');
   let imagePath='';
   if(photo&&photo.data.length)imagePath=saveImage(photo,'ulasan');
   try{await prep('INSERT INTO reviews(order_id,product_id,user_id,rating,comment,created_at,image_path) VALUES(?,?,?,?,?,?,?)')
     .run(o.id,item.product_id,user.id,rating,clean(b.comment,500),now(),imagePath)}
   catch(e){if(imagePath){try{fs.unlinkSync(path.join(PRIVATE_UPLOADS,path.basename(imagePath)))}catch{}}
    return err(res,409,'Produk ini sudah dinilai untuk pesanan tersebut')}
   await notifyAdmins('Penilaian baru','Customer memberi penilaian '+rating+' bintang untuk '+item.name+'.','#admin-reviews');
   return send(res,201,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
  if(pathname==='/api/orders'&&method==='POST'){if(!needUser())return;if(user.role==='admin')return err(res,403,'Admin tidak membuat pesanan customer');
   if(!rateLimit(req,res,'checkout',10,36e5,String(user.id)))return;
   const unpaid=(await qGet("SELECT COUNT(*) c FROM orders WHERE user_id=? AND status IN('awaiting_payment','proof_uploaded')",user.id)).c;
   if(unpaid>=5)return err(res,429,'Terlalu banyak pesanan belum dibayar. Selesaikan atau batalkan pesanan sebelumnya.');
   const b=await jsonBody(req);if(!Array.isArray(b.items)||!b.items.length)return err(res,400,'Keranjang kosong');
   // Alamat: dari alamat tersimpan, objek alamat baru, atau format lama
   let addr=null;
   if(b.address_id){addr=await qGet('SELECT * FROM addresses WHERE id=? AND user_id=?',int(b.address_id,1),user.id);if(!addr)return err(res,400,'Alamat tidak ditemukan')}
   else if(b.address&&typeof b.address==='object'){addr=validateAddress(b.address);await validateRegionConsistency(addr);
    if(b.save_address!==false){const count=(await qGet('SELECT COUNT(*) c FROM addresses WHERE user_id=?',user.id)).c;
     if(addr.is_main||count===0){await qRun('UPDATE addresses SET is_main=0 WHERE user_id=?',user.id);addr.is_main=1}
     await prep('INSERT INTO addresses(user_id,label,recipient_name,phone,province,city,district,village,postal_code,detail,note,is_main,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(user.id,addr.label,addr.recipient_name,addr.phone,addr.province,addr.city,addr.district,addr.village,addr.postal_code,addr.detail,addr.note,addr.is_main,now(),now());}}
   else{const name=clean(b.customer_name,100),phone=clean(b.customer_phone,30),address=clean(b.customer_address,500);
    if(!name||!phone||!address)return err(res,400,'Alamat pengiriman wajib diisi lengkap');
    addr={label:'Rumah',recipient_name:name,phone,province:'Sumatera Barat',city:'',district:'',village:'',postal_code:'',detail:address,note:''}}
   const fullAddress=[addr.detail,addr.village,addr.district,addr.city,addr.province,addr.postal_code].filter(Boolean).join(', ');
   let readyTotal=0,poTotal=0,maxDays=0,totalWeight=0;const lines=[];
   return await withTx(async()=>{
    const merged=new Map();const designItems=[];
    for(const it of b.items){
     if(it&&it.design){designItems.push(it);continue}
     const pid=int(it.product_id,1),qty=int(it.qty,1);merged.set(pid,(merged.get(pid)||0)+qty)}
    if(merged.size+designItems.length>20)throw new Error('Terlalu banyak jenis produk dalam satu pesanan');
    if(designItems.length>5)throw new Error('Maksimal 5 desain Studio Motif dalam satu pesanan');
    let totalQty=0;
    for(const[pid,qty]of merged){totalQty+=qty;if(qty>20||totalQty>50)throw new Error('Jumlah produk dalam satu pesanan melebihi batas');
     const p=await qGet('SELECT * FROM products WHERE id=? AND active=1',pid);if(!p)throw new Error('Produk tidak ditemukan');if(p.stock<qty)throw new Error('Stok/kuota '+p.name+' tidak mencukupi');
     await qRun('UPDATE products SET stock=stock-? WHERE id=?',qty,p.id);
     totalWeight+=(p.weight_grams||500)*qty;
     const flash=await activeFlashFor(p.id);
     const flashQty=flash?Math.min(qty,flash.quota-flash.sold):0;
     const lineTotal=flashQty*(flash?flash.flash_price:p.price)+(qty-flashQty)*p.price;
     if(flash&&flashQty>0)await qRun('UPDATE flash_sale_items SET sold=sold+? WHERE id=?',flashQty,flash.id);
     if(p.type==='ready')readyTotal+=lineTotal;else{poTotal+=lineTotal;maxDays=Math.max(maxDays,p.po_days)}
     lines.push({p,qty,flash,flashQty,lineTotal,unitPrice:Math.round(lineTotal/qty)});}
    // Item desain Studio Motif: harga & estimasi dihitung ulang server dari
    // data motif/makau; nominal dari browser tidak pernah dipercaya.
    for(const it of designItems){
     totalQty+=1;if(totalQty>50)throw new Error('Jumlah produk dalam satu pesanan melebihi batas');
     const q=await validateDesign(it.design,true);
     let designId=null;
     if(it.design_id){
      const owned=await qGet('SELECT id FROM saved_designs WHERE id=? AND user_id=?',int(it.design_id,1),user.id);
      if(!owned)throw new Error('Desain tersimpan tidak ditemukan');
      designId=owned.id;
     }
     const pricing=await studioPricing();
     const snapshot={...q.design,price:q.price,days:q.days,breakdown:q.breakdown,
      design_name:clean(it.design_name,80)||'Desain Studio Motif'};
     const p={id:null,name:'Songket Desain Studio Motif — '+snapshot.design_name,
      type:'po',price:q.price,po_days:q.days,weight_grams:pricing.weight_grams};
     totalWeight+=p.weight_grams;
     poTotal+=q.price;maxDays=Math.max(maxDays,q.days);
     lines.push({p,qty:1,flash:null,flashQty:0,lineTotal:q.price,unitPrice:q.price,
      designSnapshot:snapshot,designId});
    }
    let dp=0;if(poTotal>0){dp=int(b.dp_amount,1);if(dp>poTotal)throw new Error('DP tidak boleh melebihi total PO')}
    const total=readyTotal+poTotal;
    // Ekspedisi & ongkir (dihitung ulang di server dari berat + zona provinsi)
    const options=await shippingOptions(addr.province,totalWeight,maxDays);
    let ship=options.find(o=>o.id===Number(b.shipping_service_id))||options.find(o=>o.tier==='pickup');
    if(!ship||!ship.available)throw new Error('Opsi pengiriman tidak tersedia untuk alamat tujuan');
    const shippingCost=ship.cost;
    // Voucher (diskon mengurangi pembayaran sekarang)
    const vd=await voucherDiscount(clean(b.voucher_code,40),total,shippingCost,{userId:user.id,readyTotal,poTotal});
    let discount=Math.min(vd.discount,readyTotal+dp+shippingCost);
    const grandTotal=total+shippingCost-discount;
    const initialDue=readyTotal+dp+shippingCost-discount,remaining=poTotal-dp;
    const code='MS-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomBytes(2).toString('hex').toUpperCase();
    const initialDeadline=addMs(now(),Number(await setting('initial_payment_hours','24'))*36e5);
    const poEstimate=poTotal?addMs(now(),maxDays*864e5):null;
    const settleDeadline=poEstimate&&remaining>0?addMs(poEstimate,Number(await setting('settlement_grace_days','7'))*864e5):null;
    const hist=JSON.stringify([{event:'Pesanan dibuat, menunggu pembayaran',at:now()}]);
    const info=await prep(`INSERT INTO orders(code,user_id,status,ready_total,po_total,total,dp_amount,initial_due,remaining,initial_deadline,po_estimate_date,settlement_deadline,customer_name,customer_phone,customer_address,note,history,created_at,updated_at,shipping_service_id,shipping_courier,shipping_service,shipping_zone,shipping_cost,shipping_eta_min,shipping_eta_max,discount_amount,voucher_code,grand_total,ship_label,ship_province,ship_city,ship_district,ship_village,ship_postal,ship_detail,ship_note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
     .run(code,user.id,'awaiting_payment',readyTotal,poTotal,total,dp,initialDue,remaining,initialDeadline,poEstimate,settleDeadline,addr.recipient_name,addr.phone,fullAddress,clean(b.note,500),hist,now(),now(),
      ship.id,ship.courier,ship.service_name,ship.zone||'',shippingCost,ship.eta_min,ship.eta_max,discount,vd.voucher?vd.voucher.code:'',grandTotal,
      addr.label||'Rumah',addr.province,addr.city,addr.district,addr.village||'',addr.postal_code||'',addr.detail,addr.note||'');
    const oid=info.lastInsertRowid;const st=prep('INSERT INTO order_items(order_id,product_id,name,type,price,qty,po_days,weight_grams,original_price,flash_qty,flash_sale_item_id,design_snapshot,design_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)');
    for(const line of lines){const{p,qty,flash,flashQty,unitPrice}=line;
     await st.run(oid,p.id,p.name,p.type,unitPrice,qty,p.po_days,p.weight_grams||500,p.price,flashQty,flash&&flashQty>0?flash.id:null,
      line.designSnapshot?JSON.stringify(line.designSnapshot):null,line.designId||null);}
    if(vd.voucher){await qRun('UPDATE vouchers SET used_count=used_count+1 WHERE id=?',vd.voucher.id);
     await qRun('INSERT INTO voucher_redemptions(voucher_id,order_id,user_id,created_at) VALUES(?,?,?,?)',vd.voucher.id,oid,user.id,now());}
    await notifyAdmins('Pesanan baru','Pesanan '+code+' menunggu pembayaran.','#admin-orders');
    await notify(user.id,'Pesanan dibuat','Pesanan '+code+' menunggu pembayaran sebelum '+initialDeadline.slice(0,16).replace('T',' ')+'.','#orders');
    return send(res,201,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',oid))});
   });
  }
  if(pathname==='/api/orders'&&method==='GET'){if(!needUser())return;const rows=user.role==='admin'?await qAll('SELECT * FROM orders ORDER BY id DESC'):await qAll('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC',user.id);return send(res,200,{orders:await Promise.all(rows.map(async o=>await orderDetail(o)))})}
  if((m=/^\/api\/orders\/(\d+)$/.exec(pathname))&&method==='GET'){if(!needUser())return;const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);if(!o||(user.role!=='admin'&&o.user_id!==user.id))return err(res,404,'Pesanan tidak ditemukan');return send(res,200,{order:await orderDetail(o)})}
  if((m=/^\/api\/orders\/(\d+)\/midtrans\/charge$/.exec(pathname))&&method==='POST'){if(!needUser())return;
   if(!midtransEnabled())return err(res,400,'Pembayaran Midtrans belum diaktifkan');
   if(!rateLimit(req,res,'midtrans-charge',20,36e5,String(user.id)))return;
   const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   const b=await jsonBody(req);
   const stage=b.stage,methodPay=b.method,bank=clean(b.bank,20).toLowerCase();
   if(!['initial','settlement'].includes(stage))return err(res,400,'Tahap pembayaran tidak valid');
   if(!['va','qris'].includes(methodPay))return err(res,400,'Metode pembayaran tidak valid');
   if(methodPay==='va'&&!MIDTRANS_BANKS.includes(bank))return err(res,400,'Bank Virtual Account tidak valid');
   let amount,deadline;
   if(stage==='initial'){
    if(o.status!=='awaiting_payment')return err(res,400,'Pembayaran awal tidak dapat dibuat pada status ini');
    deadline=o.initial_deadline;amount=o.initial_due;
   }else{
    if(!['processing','awaiting_settlement','verified','packing'].includes(o.status)||o.remaining<=0)
     return err(res,400,'Pelunasan belum dapat dibayar');
    deadline=o.settlement_deadline;amount=o.remaining;
   }
   if(deadline&&new Date(deadline).getTime()<=Date.now())
    return err(res,400,stage==='initial'?'Batas pembayaran awal sudah terlewat':'Batas pelunasan sudah terlewat. Hubungi admin melalui concierge.');
   if(await qGet("SELECT id FROM payments WHERE order_id=? AND kind=? AND status='pending'",o.id,stage))
    return err(res,409,'Bukti pembayaran manual sebelumnya masih menunggu verifikasi');
   if(!(amount>0))return err(res,400,'Nominal tagihan tidak valid');
   // Pakai ulang tagihan pending yang sama agar tidak menumpuk tagihan aktif.
   const existing=await qGet("SELECT * FROM payment_attempts WHERE order_id=? AND stage=? AND method=? AND bank=? AND amount=? AND status='pending' AND (expiry_time IS NULL OR expiry_time>?) ORDER BY id DESC",
    o.id,stage,methodPay,methodPay==='va'?bank:'',amount,now());
   if(existing)return send(res,200,{attempt:publicAttempt(existing),reused:true});
   const midOrderId=(o.code+'-'+(stage==='initial'?'AWAL':'LUNAS')+'-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomBytes(3).toString('hex').toUpperCase()).slice(0,50);
   // Batas bayar mengikuti aturan pesanan; dibatasi maks 7 hari per tagihan
   // (customer dapat membuat tagihan baru selama batas pesanan belum lewat).
   const expiryMs=Math.min(deadline?new Date(deadline).getTime():Date.now()+864e5,Date.now()+7*864e5);
   const expiryMinutes=Math.max(5,Math.ceil((expiryMs-Date.now())/6e4));
   const orderTime=new Date(Date.now()+7*36e5).toISOString().slice(0,19).replace('T',' ')+' +0700';
   const payload={
    transaction_details:{order_id:midOrderId,gross_amount:amount},
    customer_details:{first_name:clean(user.name,60)||'Customer',email:user.email,phone:clean(o.customer_phone||user.phone,30)},
    item_details:[{id:o.code.slice(0,50),price:amount,quantity:1,
     name:(stage==='initial'?'Pembayaran pesanan ':'Pelunasan pesanan ')+o.code}],
    custom_expiry:{order_time:orderTime,expiry_duration:expiryMinutes,unit:'minute'}};
   if(methodPay==='qris'){payload.payment_type='qris';payload.qris={acquirer:'gopay'}}
   else if(bank==='mandiri'){payload.payment_type='echannel';
    payload.echannel={bill_info1:'Pembayaran pesanan '+o.code,bill_info2:'Meri Songket'}}
   else{payload.payment_type='bank_transfer';payload.bank_transfer={bank}}
   const info=await qRun('INSERT INTO payment_attempts(midtrans_order_id,order_id,user_id,stage,method,bank,amount,status,expiry_time,created_at,updated_at) VALUES(?,?,?,?,?,?,?,? ,?,?,?)',
    midOrderId,o.id,user.id,stage,methodPay,methodPay==='va'?bank:'',amount,'pending',new Date(expiryMs).toISOString(),now(),now());
   let resp;
   try{resp=await midtransRequest('/v2/charge',{method:'POST',body:JSON.stringify(payload)})}
   catch(e){
    await qRun("UPDATE payment_attempts SET status='failed',raw_response=?,updated_at=? WHERE id=?",
     JSON.stringify({error:'Tidak dapat menghubungi Midtrans'}),now(),info.lastInsertRowid);
    return err(res,502,'Tidak dapat menghubungi Midtrans. Coba lagi beberapa saat.');}
   const body=resp.body||{};
   if(String(body.status_code)!=='201'){
    await qRun("UPDATE payment_attempts SET status='failed',raw_response=?,updated_at=? WHERE id=?",
     midtransRawSummary(body),now(),info.lastInsertRowid);
    logMidtransReject('Midtrans charge ditolak:',resp);
    return err(res,502,'Tagihan Midtrans tidak dapat dibuat. Coba lagi beberapa saat.');}
   let vaNumber='';
   if(Array.isArray(body.va_numbers)&&body.va_numbers[0])vaNumber=String(body.va_numbers[0].va_number||'');
   if(body.permata_va_number)vaNumber=String(body.permata_va_number);
   if(body.bill_key)vaNumber=(body.biller_code?String(body.biller_code)+' ':'')+String(body.bill_key);
   let qrUrl='';
   if(Array.isArray(body.actions)){
    const act=body.actions.find(a=>a.name==='generate-qr-code')||body.actions[0];
    if(act&&act.url)qrUrl=String(act.url);}
   await qRun('UPDATE payment_attempts SET status=?,va_number=?,qr_string=?,qr_url=?,expiry_time=?,transaction_id=?,raw_response=?,updated_at=? WHERE id=?',
    'pending',vaNumber,String(body.qr_string||''),qrUrl,
    body.expiry_time?new Date(String(body.expiry_time).replace(' ','T')+'+07:00').toISOString():new Date(expiryMs).toISOString(),
    String(body.transaction_id||''),midtransRawSummary(body),now(),info.lastInsertRowid);
   return send(res,201,{attempt:publicAttempt(await qGet('SELECT * FROM payment_attempts WHERE id=?',info.lastInsertRowid))});
  }
  if((m=/^\/api\/orders\/(\d+)\/midtrans\/check$/.exec(pathname))&&method==='POST'){if(!needUser())return;
   if(!midtransEnabled())return err(res,400,'Pembayaran Midtrans belum diaktifkan');
   if(!rateLimit(req,res,'midtrans-check',30,36e5,String(user.id)))return;
   const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);
   if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   const b=await jsonBody(req);
   const attempt=b.attempt_id
    ?await qGet('SELECT * FROM payment_attempts WHERE id=? AND order_id=?',int(b.attempt_id,1),o.id)
    :await qGet('SELECT * FROM payment_attempts WHERE order_id=? ORDER BY id DESC',o.id);
   if(!attempt)return err(res,404,'Tagihan tidak ditemukan');
   let resp;
   try{resp=await midtransRequest('/v2/'+encodeURIComponent(attempt.midtrans_order_id)+'/status',{method:'GET'})}
   catch(e){return err(res,502,'Tidak dapat menghubungi Midtrans. Coba lagi nanti.')}
   const payload=resp.body||{};
   const v=verifyMidtransPayload(payload);
   if(!v.ok){logMidtransReject('Midtrans cek status ditolak:',resp);
    return err(res,502,'Status pembayaran belum dapat diverifikasi');}
   if(v.orderId!==attempt.midtrans_order_id||Math.round(Number(v.gross))!==attempt.amount)
    return err(res,502,'Status pembayaran tidak cocok dengan tagihan');
   const result=await applyMidtransResult(attempt,payload);
   return send(res,200,{attempt:result.attempt,order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))});
  }
  if((m=/^\/api\/orders\/(\d+)\/payments$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);if(!o||o.user_id!==user.id)return err(res,404,'Pesanan tidak ditemukan');
   return err(res,410,'Pembayaran manual tidak lagi tersedia. Bayar melalui tagihan Midtrans (Virtual Account / QRIS) pada detail pesanan.');
   const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);const kind=fields.kind;
   let amount;if(kind==='initial'){if(o.status!=='awaiting_payment')return err(res,400,'Pembayaran awal tidak dapat diunggah pada status ini');
    if(o.initial_deadline&&new Date(o.initial_deadline).getTime()<Date.now())return err(res,400,'Batas pembayaran awal sudah terlewat');
    amount=o.initial_due}
   else if(kind==='settlement'){if(!['processing','awaiting_settlement','verified','packing'].includes(o.status)||o.remaining<=0)return err(res,400,'Pelunasan belum dapat diunggah');
    if(o.settlement_deadline&&new Date(o.settlement_deadline).getTime()<Date.now())return err(res,400,'Batas pelunasan sudah terlewat. Hubungi admin melalui concierge.');
    amount=o.remaining}
   else return err(res,400,'Jenis pembayaran tidak valid');
   if(await qGet("SELECT id FROM payments WHERE order_id=? AND kind=? AND status='pending'",o.id,kind))return err(res,409,'Bukti pembayaran sebelumnya masih menunggu verifikasi');
   const proof=saveImage(files.proof,'bukti');
   await qRun('INSERT INTO payments(order_id,user_id,kind,amount,proof_path,created_at) VALUES(?,?,?,?,?,?)',o.id,user.id,kind,amount,proof,now());
   const newStatus=kind==='initial'?'proof_uploaded':o.status;
   await qRun('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?',newStatus,history(o,kind==='initial'?'Bukti pembayaran awal diunggah':'Bukti pelunasan diunggah'),now(),o.id);
   await notifyAdmins('Bukti pembayaran masuk','Pesanan '+o.code+' mengunggah bukti '+(kind==='initial'?'pembayaran awal':'pelunasan')+'.','#admin-orders');
   return send(res,201,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
  if((m=/^\/api\/orders\/(\d+)\/cancel$/.exec(pathname))&&method==='POST'){if(!needUser())return;const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);if(!o||(user.role!=='admin'&&o.user_id!==user.id))return err(res,404,'Pesanan tidak ditemukan');
   if(['shipped','completed','cancelled'].includes(o.status))return err(res,400,'Pesanan yang sudah dikirim/selesai/batal tidak dapat dibatalkan');
   if(!['awaiting_payment','proof_uploaded'].includes(o.status)&&user.role!=='admin')return err(res,400,'Pesanan tidak dapat dibatalkan pada status ini');
   await restoreStock(o);await releasePromo(o);await qRun("UPDATE orders SET status='cancelled',history=?,updated_at=? WHERE id=?",history(o,'Pesanan dibatalkan'),now(),o.id);
   await notify(o.user_id,'Pesanan dibatalkan','Pesanan '+o.code+' telah dibatalkan.','#orders');await notifyAdmins('Pesanan dibatalkan','Pesanan '+o.code+' dibatalkan.','#admin-orders');
   return send(res,200,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
  // ADMIN
  if(pathname.startsWith('/api/admin/')){if(!needAdmin())return;
   if(pathname==='/api/admin/stats'&&method==='GET'){
    const revenue=(await qGet("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE status='verified'")).s;
    const byStatus=await qAll('SELECT status,COUNT(*) c FROM orders GROUP BY status');
    const near=await qAll("SELECT * FROM orders WHERE remaining>0 AND settlement_deadline IS NOT NULL AND settlement_deadline<? AND status NOT IN('completed','cancelled','paid_in_full','shipped') ORDER BY settlement_deadline",addMs(now(),7*864e5));
    return send(res,200,{revenue,orders:(await qGet('SELECT COUNT(*) c FROM orders')).c,products:(await qGet('SELECT COUNT(*) c FROM products')).c,users:(await qGet("SELECT COUNT(*) c FROM users WHERE role='user'")).c,by_status:byStatus,near_settlement:await Promise.all(near.map(async o=>await orderDetail(o)))});}

   if(pathname==='/api/admin/studio'&&method==='GET'){
    const motifs=(await qAll('SELECT * FROM motifs ORDER BY sort,id')).map(motifPublic);
    const templates=(await qAll('SELECT * FROM studio_templates ORDER BY sort,id'))
     .map(t=>{let design=null;try{design=JSON.parse(t.design_json)}catch{}
      return{id:t.id,name:t.name,description:t.description,design,active:!!t.active,is_example:!!t.is_example}});
    // Statistik motif & makau terlaris dari snapshot desain pada pesanan.
    const motifCount={},makauCount={},typeCount={};let designOrders=0;
    const snaps=await qAll(`SELECT oi.design_snapshot FROM order_items oi
     JOIN orders o ON o.id=oi.order_id WHERE oi.design_snapshot IS NOT NULL AND o.status<>'cancelled'`);
    for(const r of snaps){let d=null;try{d=JSON.parse(r.design_snapshot)}catch{}if(!d)continue;
     designOrders++;
     if(d.makau)makauCount[d.makau]=(makauCount[d.makau]||0)+1;
     const dtype=d.type||(isLegacyDesign(d)?'lama':'');if(dtype)typeCount[dtype]=(typeCount[dtype]||0)+1;
     for(const z of Object.values(d.zones||{}))if(z&&z.motif_name)
      motifCount[z.motif_name]=(motifCount[z.motif_name]||0)+1;
     for(const z of(d.body_rows||[]))if(z&&z.motif_name)
      motifCount[z.motif_name]=(motifCount[z.motif_name]||0)+1;}
    const top=obj=>Object.entries(obj).map(([name,count])=>({name,count}))
     .sort((a,b)=>b.count-a.count).slice(0,10);
    return send(res,200,{motifs,templates,pricing:await studioPricing(),
     types:STUDIO_TYPES,zones:STUDIO_ZONES,purposes:STUDIO_PURPOSES,patterns:STUDIO_PATTERNS,
     stats:{design_items:designOrders,top_motifs:top(motifCount),top_makau:top(makauCount),types:top(typeCount)}});
   }
   const parseMotifBody=b=>{
    const name=clean(b.name,80);if(!name)throw new Error('Nama motif wajib diisi');
    const pattern=clean(b.pattern_key,40);
    if(!STUDIO_PATTERNS.includes(pattern))throw new Error('Pola motif tidak dikenali');
    const complexity=clean(b.complexity,20)||'sedang';
    if(!STUDIO_COMPLEXITY.includes(complexity))throw new Error('Tingkat kerumitan tidak valid');
    let zonesIn=b.zones;
    if(typeof zonesIn==='string'){try{zonesIn=JSON.parse(zonesIn)}catch{zonesIn=[]}}
    const zones=Array.isArray(zonesIn)?zonesIn.filter(z=>STUDIO_PURPOSE_KEYS.includes(z)):[];
    if(!zones.length)throw new Error('Pilih minimal satu peruntukan motif (tumpal, tepi, badan balapak, atau badan tabur)');
    return{name,pattern_key:pattern,image_url:validImageUrl(b.image_url),complexity,
     price_add:int(b.price_add,0),days_add:int(b.days_add,0),
     zones_json:JSON.stringify([...new Set(zones)]),
     active:b.active===false||b.active===0||b.active==='0'?0:1,
     is_example:b.is_example&&b.is_example!=='0'?1:0,sort:int(b.sort||0,0)};
   };
   const motifBody=async()=>{
    const ct=String(req.headers['content-type']||'');
    if(ct.includes('multipart/form-data')){
     const {fields,files}=parseMultipart(await readBody(req),ct);
     const v=parseMotifBody(fields);
     if(files.image&&files.image.data.length)v.image_url=saveImage(files.image,'motif');
     return v;
    }
    return parseMotifBody(await jsonBody(req));
   };
   if(pathname==='/api/admin/studio/motifs'&&method==='POST'){
    const v=await motifBody();
    const info=await qRun('INSERT INTO motifs(name,pattern_key,complexity,price_add,days_add,zones_json,active,is_example,sort,created_at,image_url) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
     v.name,v.pattern_key,v.complexity,v.price_add,v.days_add,v.zones_json,v.active,v.is_example,v.sort,now(),v.image_url);
    return send(res,201,{motif:motifPublic(await qGet('SELECT * FROM motifs WHERE id=?',info.lastInsertRowid))});
   }
   if((m=/^\/api\/admin\/studio\/motifs\/(\d+)$/.exec(pathname))&&(method==='PUT'||method==='DELETE')){
    const ex=await qGet('SELECT * FROM motifs WHERE id=?',m[1]);
    if(!ex)return err(res,404,'Motif tidak ditemukan');
    if(method==='DELETE'){await qRun('UPDATE motifs SET active=0 WHERE id=?',ex.id);return send(res,200,{ok:true})}
    const v=await motifBody();
    await qRun('UPDATE motifs SET name=?,pattern_key=?,complexity=?,price_add=?,days_add=?,zones_json=?,active=?,is_example=?,sort=?,image_url=? WHERE id=?',
     v.name,v.pattern_key,v.complexity,v.price_add,v.days_add,v.zones_json,v.active,v.is_example,v.sort,v.image_url,ex.id);
    return send(res,200,{motif:motifPublic(await qGet('SELECT * FROM motifs WHERE id=?',ex.id))});
   }
   if(pathname==='/api/admin/studio/templates'&&method==='POST'){
    const b=await jsonBody(req);
    const name=clean(b.name,80);if(!name)return err(res,400,'Nama templat wajib diisi');
    const q=await validateDesign(b.design,true);
    const info=await qRun('INSERT INTO studio_templates(name,description,design_json,active,is_example,sort,created_at) VALUES(?,?,?,?,?,?,?)',
     name,clean(b.description,300),JSON.stringify(q.design),
     b.active===false||b.active===0?0:1,b.is_example?1:0,int(b.sort||0,0),now());
    return send(res,201,{template:{id:info.lastInsertRowid,name,design:q.design}});
   }
   if((m=/^\/api\/admin\/studio\/templates\/(\d+)$/.exec(pathname))&&(method==='PUT'||method==='DELETE')){
    const ex=await qGet('SELECT * FROM studio_templates WHERE id=?',m[1]);
    if(!ex)return err(res,404,'Templat tidak ditemukan');
    if(method==='DELETE'){await qRun('UPDATE studio_templates SET active=0 WHERE id=?',ex.id);return send(res,200,{ok:true})}
    const b=await jsonBody(req);
    const name=clean(b.name,80)||ex.name;
    const q=await validateDesign(b.design,true);
    await qRun('UPDATE studio_templates SET name=?,description=?,design_json=?,active=?,is_example=?,sort=? WHERE id=?',
     name,clean(b.description,300),JSON.stringify(q.design),
     b.active===false||b.active===0?0:1,b.is_example?1:0,int(b.sort||0,0),ex.id);
    return send(res,200,{template:{id:ex.id,name,design:q.design}});
   }
   if(pathname==='/api/admin/studio/pricing'&&method==='PUT'){
    const b=await jsonBody(req);
    const vals={studio_base_price:int(b.base_price,0),studio_base_days:int(b.base_days,1),
     studio_weight_grams:int(b.weight_grams||500,1),
     studio_makau_silver:int(b.makau_silver,0),studio_makau_gold:int(b.makau_gold,0),
     studio_makau_tembaga:int(b.makau_tembaga,0)};
    for(const[k,v]of Object.entries(vals))await setSetting(k,String(v));
    return send(res,200,{pricing:await studioPricing()});
   }
   if(pathname==='/api/admin/users'&&method==='GET')return send(res,200,{users:await qAll('SELECT id,name,email,role,phone,title,first_name,last_name,subscribe_info,created_at FROM users ORDER BY id DESC')});
   if(pathname==='/api/admin/reviews'&&method==='GET'){
    const reviews=await qAll(`SELECT r.*,p.name product_name,p.image product_image,u.name customer_name,u.email customer_email,o.code order_code
     FROM reviews r JOIN products p ON p.id=r.product_id JOIN users u ON u.id=r.user_id JOIN orders o ON o.id=r.order_id
     ORDER BY r.id DESC LIMIT 200`);
    const summary=await qGet('SELECT COUNT(*) total,SUM(CASE WHEN admin_reply IS NULL OR admin_reply=\'\' THEN 1 ELSE 0 END) unreplied,SUM(hidden) hidden_count FROM reviews');
    return send(res,200,{reviews,summary});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/reply$/.exec(pathname))&&method==='POST'){
    const r=await qGet('SELECT * FROM reviews WHERE id=?',m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    const b=await jsonBody(req);const reply=clean(b.reply,1000);
    if(reply){await qRun('UPDATE reviews SET admin_reply=?,admin_reply_at=? WHERE id=?',reply,now(),r.id);
     const prod=await qGet('SELECT name FROM products WHERE id=?',r.product_id);
     await notify(r.user_id,'Balasan dari Meri Songket','Admin membalas penilaian Anda untuk '+(prod?prod.name:'produk')+'.','#produk-'+r.product_id);}
    else await qRun("UPDATE reviews SET admin_reply='',admin_reply_at=NULL WHERE id=?",r.id);
    return send(res,200,{review:await qGet('SELECT * FROM reviews WHERE id=?',r.id)});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/reply$/.exec(pathname))&&method==='DELETE'){
    const r=await qGet('SELECT * FROM reviews WHERE id=?',m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    await qRun("UPDATE reviews SET admin_reply='',admin_reply_at=NULL WHERE id=?",r.id);
    return send(res,200,{ok:true});}
   if((m=/^\/api\/admin\/reviews\/(\d+)\/hide$/.exec(pathname))&&method==='POST'){
    const r=await qGet('SELECT * FROM reviews WHERE id=?',m[1]);if(!r)return err(res,404,'Ulasan tidak ditemukan');
    const b=await jsonBody(req);const hidden=b.hidden===undefined?(r.hidden?0:1):(b.hidden?1:0);
    await qRun('UPDATE reviews SET hidden=? WHERE id=?',hidden,r.id);
    return send(res,200,{review:await qGet('SELECT * FROM reviews WHERE id=?',r.id)});}
   const parseCompare=(raw,price)=>{const v=String(raw??'').trim();if(!v)return{value:null};
    const n=Number(v);if(!Number.isInteger(n)||n<=price)return{error:'Harga coret harus lebih besar dari harga jual (atau kosongkan bila tidak diskon)'};
    return{value:n}};
   if(pathname==='/api/admin/products'&&method==='GET')return send(res,200,{products:await qAll('SELECT * FROM products ORDER BY id DESC')});
   if(pathname==='/api/admin/products'&&method==='POST'){const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);
    const type=fields.type;if(!['ready','po'].includes(type))return err(res,400,'Tipe produk tidak valid');
    let image=validImageUrl(fields.image_url);if(files.image&&files.image.data.length)image=saveImage(files.image,'produk');
    const price=int(fields.price,1),cmp=parseCompare(fields.compare_at_price,price);
    if(cmp.error)return err(res,400,cmp.error);
    const info=await prep('INSERT INTO products(name,category,description,price,type,stock,po_days,image,active,is_example,created_at,weight_grams,compare_at_price) VALUES(?,?,?,?,?,?,?,?,?,0,?,?,?)')
     .run(clean(fields.name,150),clean(fields.category,100),clean(fields.description,1000),price,type,int(fields.stock,0),type==='po'?int(fields.po_days,1):0,image,fields.active==='0'?0:1,now(),Math.max(1,int(fields.weight_grams||500,0)),cmp.value);
    return send(res,201,{product:await qGet('SELECT * FROM products WHERE id=?',info.lastInsertRowid)})}
   if((m=/^\/api\/admin\/products\/(\d+)$/.exec(pathname))&&method==='PUT'){const p=await qGet('SELECT * FROM products WHERE id=?',m[1]);if(!p)return err(res,404,'Produk tidak ditemukan');
    const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);let image=validImageUrl(fields.image_url)||p.image;if(files.image&&files.image.data.length)image=saveImage(files.image,'produk');
    const type=fields.type||p.type;const price=int(fields.price,1),cmp=parseCompare(fields.compare_at_price,price);
    if(cmp.error)return err(res,400,cmp.error);
    await prep('UPDATE products SET name=?,category=?,description=?,price=?,type=?,stock=?,po_days=?,image=?,active=?,is_example=0,weight_grams=?,compare_at_price=? WHERE id=?')
     .run(clean(fields.name,150)||p.name,clean(fields.category,100)||p.category,clean(fields.description,1000),price,type,int(fields.stock,0),type==='po'?int(fields.po_days,1):0,image,fields.active==='0'?0:1,Math.max(1,int(fields.weight_grams||p.weight_grams||500,0)),cmp.value,p.id);
    return send(res,200,{product:await qGet('SELECT * FROM products WHERE id=?',p.id)})}
   if((m=/^\/api\/admin\/products\/(\d+)$/.exec(pathname))&&method==='DELETE'){await qRun('UPDATE products SET active=0 WHERE id=?',m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/settings'&&method==='PUT'){const {fields,files}=parseMultipart(await readBody(req),req.headers['content-type']);
    if(fields.initial_payment_hours!==undefined)await setSetting('initial_payment_hours',int(fields.initial_payment_hours,1));
    if(fields.settlement_grace_days!==undefined)await setSetting('settlement_grace_days',int(fields.settlement_grace_days,0));
    if(fields.promo_banner_text!==undefined)await setSetting('promo_banner_text',clean(fields.promo_banner_text,200));
    if(fields.promo_banner_link!==undefined){const link=clean(fields.promo_banner_link,300);
     if(link&&!(link.startsWith('#')||link.startsWith('https://')))return err(res,400,'Tautan banner harus halaman toko (#...) atau https://');
     await setSetting('promo_banner_link',link||'#koleksi')}
    if(fields.promo_banner_active!==undefined)await setSetting('promo_banner_active',fields.promo_banner_active==='1'?'1':'0');
    return send(res,200,{midtrans_enabled:midtransEnabled(),initial_payment_hours:Number(await setting('initial_payment_hours')),settlement_grace_days:Number(await setting('settlement_grace_days')),
     promo_banner:await setting('promo_banner_active')==='1'?{text:await setting('promo_banner_text'),link:await setting('promo_banner_link','#koleksi')}:null,
     promo_banner_text:await setting('promo_banner_text'),promo_banner_link:await setting('promo_banner_link','#koleksi'),promo_banner_active:await setting('promo_banner_active')==='1'})}
   if((m=/^\/api\/admin\/payments\/(\d+)\/(verify|reject)$/.exec(pathname))&&method==='POST'){const pay=await qGet('SELECT * FROM payments WHERE id=?',m[1]);if(!pay||pay.status!=='pending')return err(res,404,'Pembayaran pending tidak ditemukan');
    const b=await jsonBody(req);const o=await qGet('SELECT * FROM orders WHERE id=?',pay.order_id);
    if(!o||['cancelled','completed','shipped'].includes(o.status))return err(res,400,'Pembayaran pesanan dengan status ini tidak dapat diproses');
    if(pay.kind==='initial'&&o.status!=='proof_uploaded')return err(res,400,'Pembayaran awal tidak menunggu verifikasi');
    if(pay.kind==='settlement'&&(o.remaining<=0||!['processing','awaiting_settlement','verified','packing'].includes(o.status)))return err(res,400,'Pelunasan tidak menunggu verifikasi');
    if(m[2]==='reject'){await qRun("UPDATE payments SET status='rejected',note=?,reviewed_at=? WHERE id=?",clean(b.note,500),now(),pay.id);
     const back=pay.kind==='initial'?'awaiting_payment':(o.status==='proof_uploaded'?'awaiting_settlement':o.status);
     await qRun('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?',back,history(o,'Bukti '+(pay.kind==='initial'?'pembayaran awal':'pelunasan')+' ditolak: '+clean(b.note,200)),now(),o.id);
     await notify(o.user_id,'Bukti pembayaran ditolak','Pesanan '+o.code+': '+clean(b.note,200)+' Silakan bayar melalui tagihan Midtrans pada detail pesanan.','#orders');}
    else{await qRun("UPDATE payments SET status='verified',note=?,reviewed_at=? WHERE id=?",clean(b.note,500),now(),pay.id);
     let st,event;if(pay.kind==='initial'){st=o.remaining>0?'verified':'paid_in_full';event=o.remaining>0?'Pembayaran awal terverifikasi, pesanan siap diproses/ditenun':'Pembayaran terverifikasi dan lunas'}
     else{st='paid_in_full';event='Pelunasan terverifikasi, pesanan lunas'}
     if(pay.kind==='settlement')await qRun('UPDATE orders SET remaining=0 WHERE id=?',o.id);
     await qRun('UPDATE orders SET status=?,history=?,updated_at=? WHERE id=?',st,history(o,event),now(),o.id);
     await notify(o.user_id,'Pembayaran terverifikasi','Pesanan '+o.code+': '+event+'.','#orders');}
    return send(res,200,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
   if((m=/^\/api\/admin\/orders\/(\d+)\/status$/.exec(pathname))&&method==='POST'){const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);if(!o)return err(res,404,'Pesanan tidak ditemukan');const b=await jsonBody(req);const target=b.status;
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
    await qRun('UPDATE orders SET status=?,shipping_courier=?,tracking_number=?,shipped_at=?,history=?,updated_at=? WHERE id=?',target,courier,resi,shippedAt,history(o,labels[target]),now(),o.id);
    await notify(o.user_id,target==='shipped'?'Pesanan dikirim':'Status pesanan berubah','Pesanan '+o.code+': '+labels[target]+'.','#orders');
    return send(res,200,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
   if((m=/^\/api\/admin\/orders\/(\d+)\/shipment-proof$/.exec(pathname))&&method==='POST'){const o=await qGet('SELECT * FROM orders WHERE id=?',m[1]);if(!o)return err(res,404,'Pesanan tidak ditemukan');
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
     await qRun('UPDATE orders SET shipment_proof_path=?,history=?,updated_at=? WHERE id=?',proof,history(o,'Admin mengunggah screenshot bukti paket diterima ekspedisi'),now(),o.id);
     await notify(o.user_id,'Bukti pengiriman ditambahkan','Pesanan '+o.code+': screenshot bukti paket diterima ekspedisi sudah dapat dilihat di lacak pesanan.','#orders');}
    else{
     await qRun('UPDATE orders SET delivery_proof_path=?,status=?,history=?,updated_at=? WHERE id=?',proof,'completed',history(o,'Admin mengunggah screenshot bukti paket sudah diterima customer, pesanan ditandai selesai'),now(),o.id);
     await notify(o.user_id,'Paket terkonfirmasi diterima','Pesanan '+o.code+': bukti paket sudah diterima dapat dilihat di lacak pesanan.','#orders');}
    return send(res,201,{order:await orderDetail(await qGet('SELECT * FROM orders WHERE id=?',o.id))})}
   // --- Admin ekspedisi & voucher ---
   if(pathname==='/api/admin/shipping'&&method==='GET')return send(res,200,{services:(await qAll('SELECT * FROM shipping_services ORDER BY sort,id')).map(x=>({...x,rates:JSON.parse(x.rates_json)}))});
   if(pathname==='/api/admin/shipping'&&method==='POST'){const b=await jsonBody(req);
    const rates={};for(const z of ZONES){const v=b.rates&&b.rates[z];rates[z]=(v===null||v===''||v===undefined)?null:int(v,0)}
    const info=await prep('INSERT INTO shipping_services(courier,service_name,tier,rates_json,eta_min,eta_max,active,sort,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
     .run(clean(b.courier,80),clean(b.service_name,80),clean(b.tier,30)||'reguler',JSON.stringify(rates),int(b.eta_min,0),int(b.eta_max,0),b.active===false?0:1,int(b.sort||99,0),now());
    return send(res,201,{id:info.lastInsertRowid})}
   if((m=/^\/api\/admin\/shipping\/(\d+)$/.exec(pathname))&&method==='PUT'){const svc=await qGet('SELECT * FROM shipping_services WHERE id=?',m[1]);if(!svc)return err(res,404,'Layanan tidak ditemukan');const b=await jsonBody(req);
    const rates={};for(const z of ZONES){const v=b.rates&&b.rates[z];rates[z]=(v===null||v===''||v===undefined)?null:int(v,0)}
    await prep('UPDATE shipping_services SET courier=?,service_name=?,tier=?,rates_json=?,eta_min=?,eta_max=?,active=? WHERE id=?')
     .run(clean(b.courier,80)||svc.courier,clean(b.service_name,80)||svc.service_name,clean(b.tier,30)||svc.tier,JSON.stringify(rates),int(b.eta_min,0),int(b.eta_max,0),b.active===false?0:1,svc.id);
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/shipping\/(\d+)$/.exec(pathname))&&method==='DELETE'){await qRun('UPDATE shipping_services SET active=0 WHERE id=?',m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/welcome-voucher'&&method==='GET'){
    const w=await welcomeVoucherInfo(null);
    const payload={active:w.setting_active,code:w.code,days:w.days,
     voucher_active:w.voucher_active,description:w.description,terms:w.terms};
    return send(res,200,{welcome:payload,...payload});}
   if(pathname==='/api/admin/welcome-voucher'&&method==='PUT'){
    const b=await jsonBody(req);
    const active=b.active===true||b.active===1||b.active==='1'||b.active==='true';
    const code=clean(b.code,40).toUpperCase().replace(/\s+/g,'');
    if(!code)return err(res,400,'Kode voucher akun baru wajib diisi');
    const days=int(b.days,1);
    if(days>365)return err(res,400,'Batas umur akun maksimal 365 hari');
    const voucher=await qGet('SELECT * FROM vouchers WHERE code=?',code);
    if(active&&!voucher)return err(res,400,'Voucher '+code+' tidak ditemukan. Buat voucher tersebut terlebih dahulu.');
    // Sengaja TIDAK mengaktifkan voucher: admin mengatur status voucher secara terpisah.
    await setSetting('welcome_voucher_active',active?'1':'0');
    await setSetting('welcome_voucher_code',code);
    await setSetting('welcome_voucher_days',String(days));
    const w=await welcomeVoucherInfo(null);
    const payload={active:w.setting_active,code:w.code,days:w.days,
     voucher_active:w.voucher_active,description:w.description,terms:w.terms};
    return send(res,200,{ok:true,welcome:payload,...payload});}
   if(pathname==='/api/admin/vouchers'&&method==='GET')return send(res,200,{vouchers:await qAll('SELECT * FROM vouchers ORDER BY id DESC')});
   if(pathname==='/api/admin/vouchers'&&method==='POST'){const b=await jsonBody(req);const code=clean(b.code,40).toUpperCase().replace(/\s+/g,'');
    if(!code||!['percent','nominal','free_shipping'].includes(b.type))return err(res,400,'Kode dan jenis voucher wajib valid');
    if(b.type==='percent'&&(int(b.value||0,0)<1||int(b.value||0,0)>100))return err(res,400,'Diskon persen harus 1 sampai 100');
    try{const info=await prep('INSERT INTO vouchers(code,type,value,min_spend,max_discount,starts_at,ends_at,usage_limit,per_user_limit,applies_to,description,active,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
     .run(code,b.type,int(b.value||0,0),int(b.min_spend||0,0),int(b.max_discount||0,0),b.starts_at||null,b.ends_at||null,int(b.usage_limit||0,0),int(b.per_user_limit||0,0),
      ['all','ready','po'].includes(b.applies_to)?b.applies_to:'all',clean(b.description,300),b.active===false?0:1,now());
     return send(res,201,{id:info.lastInsertRowid})}catch(e){return err(res,409,'Kode voucher sudah dipakai')}}
   if((m=/^\/api\/admin\/vouchers\/(\d+)$/.exec(pathname))&&method==='PUT'){const v=await qGet('SELECT * FROM vouchers WHERE id=?',m[1]);if(!v)return err(res,404,'Voucher tidak ditemukan');const b=await jsonBody(req);
    await prep('UPDATE vouchers SET type=?,value=?,min_spend=?,max_discount=?,starts_at=?,ends_at=?,usage_limit=?,per_user_limit=?,applies_to=?,description=?,active=? WHERE id=?')
     .run(['percent','nominal','free_shipping'].includes(b.type)?b.type:v.type,int(b.value||0,0),int(b.min_spend||0,0),int(b.max_discount||0,0),b.starts_at||null,b.ends_at||null,int(b.usage_limit||0,0),
      int(b.per_user_limit||0,0),['all','ready','po'].includes(b.applies_to)?b.applies_to:(v.applies_to||'all'),
      b.description!==undefined?clean(b.description,300):(v.description||''),b.active===false?0:1,v.id);
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/vouchers\/(\d+)$/.exec(pathname))&&method==='DELETE'){await qRun('UPDATE vouchers SET active=0 WHERE id=?',m[1]);return send(res,200,{ok:true})}
   if(pathname==='/api/admin/promo'&&method==='GET'){
    const sales=await Promise.all((await qAll('SELECT * FROM flash_sales ORDER BY id DESC')).map(async sale=>({...sale,
     items:await qAll(`SELECT fi.*,p.name product_name,p.price original_price,p.image FROM flash_sale_items fi JOIN products p ON p.id=fi.product_id WHERE fi.sale_id=?`,sale.id)})));
    return send(res,200,{flash_sales:sales,banner:{text:await setting('promo_banner_text'),link:await setting('promo_banner_link','#koleksi'),active:await setting('promo_banner_active')==='1'}})}
   if(pathname==='/api/admin/flash-sales'&&method==='POST'){const b=await jsonBody(req);
    const name=clean(b.name,120),starts=b.starts_at,ends=b.ends_at;
    if(!name||!starts||!ends||new Date(ends)<=new Date(starts))return err(res,400,'Nama dan waktu flash sale wajib valid (selesai setelah mulai)');
    const items=Array.isArray(b.items)?b.items:[{product_id:b.product_id,flash_price:b.flash_price,quota:b.quota}];
    if(!items.length||items.length>20)return err(res,400,'Pilih 1 sampai 20 produk flash sale');
    return await withTx(async()=>{
     const info=await prep('INSERT INTO flash_sales(name,starts_at,ends_at,active,is_example,created_at) VALUES(?,?,?,?,0,?)')
      .run(name,new Date(starts).toISOString(),new Date(ends).toISOString(),b.active?1:0,now());
     const st=prep('INSERT INTO flash_sale_items(sale_id,product_id,flash_price,quota,sold) VALUES(?,?,?,?,0)');
     for(const it of items){const prod=await qGet('SELECT * FROM products WHERE id=?',int(it.product_id,1));
      if(!prod)throw new Error('Produk flash sale tidak ditemukan');
      const fp=int(it.flash_price,1);if(fp>=prod.price)throw new Error('Harga flash harus lebih rendah dari harga normal '+prod.name);
      await st.run(info.lastInsertRowid,prod.id,fp,int(it.quota,1));}
     return send(res,201,{id:info.lastInsertRowid});
    });}
   if((m=/^\/api\/admin\/flash-sales\/(\d+)$/.exec(pathname))&&method==='PUT'){const sale=await qGet('SELECT * FROM flash_sales WHERE id=?',m[1]);if(!sale)return err(res,404,'Flash sale tidak ditemukan');
    const b=await jsonBody(req);
    const starts=b.starts_at?new Date(b.starts_at).toISOString():sale.starts_at;
    const ends=b.ends_at?new Date(b.ends_at).toISOString():sale.ends_at;
    if(new Date(ends)<=new Date(starts))return err(res,400,'Waktu selesai harus setelah mulai');
    await prep('UPDATE flash_sales SET name=?,starts_at=?,ends_at=?,active=? WHERE id=?')
     .run(clean(b.name,120)||sale.name,starts,ends,b.active===undefined?sale.active:(b.active?1:0),sale.id);
    if(Array.isArray(b.items))for(const it of b.items){
     if(it.id)await qRun('UPDATE flash_sale_items SET flash_price=?,quota=? WHERE id=? AND sale_id=?',int(it.flash_price,1),int(it.quota,0),int(it.id,1),sale.id);}
    return send(res,200,{ok:true})}
   if((m=/^\/api\/admin\/flash-sales\/(\d+)$/.exec(pathname))&&method==='DELETE'){await qRun('UPDATE flash_sales SET active=0 WHERE id=?',m[1]);return send(res,200,{ok:true})}
  }
  return err(res,404,'Endpoint tidak ditemukan');
 }catch(e){console.error(e);
  const msg=String(e.message||'');
  const userFacing=/tidak|wajib|maksimal|minimal|harus|belum|sudah|habis|kedaluwarsa|valid|tersedia|mencukupi|melebihi|ditolak|khusus|silakan|terlalu|format|gambar|berkas|ukuran|jumlah|stok|kuota|dp |url|tautan|kode/i.test(msg)
   &&!/sqlite|database|constraint|syntax|enoent|eacces|postgres|relation|column|duplicate key/i.test(msg);
  return err(res,userFacing?400:500,userFacing?msg:'Terjadi kesalahan. Coba lagi nanti.')}
}
/* ---------- SEO bawaan: meta/canonical/JSON-LD, sitemap.xml, robots.txt ----------
   SPA memakai hash (#koleksi, #produk-1); untuk mesin pencari disediakan URL
   bersih yang setara (/koleksi, /produk/1) yang dilayani server dengan meta,
   canonical, dan data terstruktur yang benar. URL absolut memakai
   APP_BASE_URL bila terpasang, selain itu host permintaan. */
const SEO_PAGES={
 '/':{title:'Meri Songket — Songket Asli Pandai Sikek | Ready & Pre-Order DP Bebas',
  description:'Meri Songket: songket asli tenun tangan Nagari Pandai Sikek, Sumatera Barat. Koleksi Ready siap kirim dan Pre-Order ditenun khusus dengan DP bebas, pembayaran Midtrans Virtual Account & QRIS.'},
 '/koleksi':{title:'Koleksi Songket Pandai Sikek — Ready & Pre-Order | Meri Songket',
  description:'Jelajahi koleksi songket asli Pandai Sikek di Meri Songket: karya Ready siap kirim dan Pre-Order ditenun khusus dengan DP bebas Anda tentukan.'},
 '/cerita':{title:'Cerita Meri — Rumah Tenun Pandai Sikek | Meri Songket',
  description:'Cerita Meri Songket, rumah tenun di Nagari Pandai Sikek, Tanah Datar: tradisi menenun songket Minangkabau yang diwariskan antargenerasi.'},
 '/penenun':{title:'Para Penenun Pandai Sikek | Meri Songket',
  description:'Kenali para penenun songket di Nagari Pandai Sikek yang menjaga warisan motif Minangkabau tetap hidup, helai demi helai.'},
 '/studio':{title:'Studio Motif Meri — Rancang Songket Pandai Sikek Sendiri | Meri Songket',
  description:'Studio Motif Meri: rancang kain songket Pandai Sikek Anda sendiri. Pilih jenis Balapak Penuh atau Motif Tabur, motif tumpal dua ujung, motif tepi, warna, dan benang makau silver, gold, atau tembaga, lalu Pre-Order dengan DP bebas.'},
 '/layanan':{title:'Layanan — Pengiriman, Perawatan & Pembayaran | Meri Songket',
  description:'Layanan Meri Songket: pengiriman terlacak dengan nomor resi, perawatan kain songket, pembayaran Midtrans Virtual Account & QRIS, dan concierge WhatsApp.'}};
const escAttr=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const escXml=escAttr;
function absUrl(base,p){
 const s=String(p||'');
 if(/^https?:\/\//i.test(s))return s;
 return base+(s.startsWith('/')?s:'/'+s);
}
function orgGraph(base){
 return[
  {'@type':'Organization','@id':base+'/#organization',name:'Meri Songket',url:base+'/',logo:base+'/img/meri2.png',
   description:'Rumah tenun songket asli Nagari Pandai Sikek, Tanah Datar, Sumatera Barat. Koleksi Ready dan Pre-Order dengan DP bebas.',
   address:{'@type':'PostalAddress',streetAddress:'Kanang, Koto Tinggi, Nagari Pandai Sikek',addressLocality:'Tanah Datar',addressRegion:'Sumatera Barat',addressCountry:'ID'},
   contactPoint:{'@type':'ContactPoint',telephone:'+62-823-8336-7739',contactType:'customer service',areaServed:'ID',availableLanguage:['id','en']}},
  {'@type':'WebSite','@id':base+'/#website',name:'Meri Songket',url:base+'/',inLanguage:'id-ID',
   publisher:{'@id':base+'/#organization'},
   potentialAction:{'@type':'SearchAction',target:{'@type':'EntryPoint',urlTemplate:base+'/koleksi?q={search_term_string}'},'query-input':'required name=search_term_string'}}];
}
function productJsonLdNode(base,p){
 const url=base+'/produk/'+p.id;
 const node={'@type':'Product','@id':url+'#product',name:p.name,sku:'MERI-'+String(p.id).padStart(4,'0'),
  category:p.category||undefined,description:String(p.description||'').trim()||undefined,
  image:p.image?absUrl(base,p.image):undefined,url,
  brand:{'@type':'Brand',name:'Meri Songket'},
  offers:{'@type':'Offer',url,priceCurrency:'IDR',price:Number(p.effective_price??p.price),
   availability:Number(p.stock)>0?(p.type==='po'?'https://schema.org/PreOrder':'https://schema.org/InStock'):'https://schema.org/OutOfStock',
   seller:{'@id':base+'/#organization'}}};
 // Rating hanya dari ulasan nyata customer (pesanan selesai, tidak disembunyikan).
 if(Number(p.rating_count)>0&&p.rating_avg!=null)
  node.aggregateRating={'@type':'AggregateRating',ratingValue:Number(p.rating_avg),reviewCount:Number(p.rating_count),bestRating:5,worstRating:1};
 return node;
}
function productSeoText(p){
 const price='Rp'+Number(p.effective_price??p.price).toLocaleString('id-ID');
 const status=p.type==='po'
  ?(Number(p.stock)>0?'Pre-Order ditenun khusus ±'+p.po_days+' hari, DP bebas Anda tentukan':'Pre-Order, kuota saat ini penuh')
  :(Number(p.stock)>0?'Ready siap kirim':'Stok saat ini habis');
 return{title:p.name+' — Songket Pandai Sikek | Meri Songket',
  description:(p.name+' ('+p.category+'), songket asli tenun tangan Nagari Pandai Sikek. '+status+'. Harga '+price+', pembayaran Midtrans Virtual Account & QRIS.').slice(0,300)};
}
function injectSeo(html,{base,title,description,canonicalPath,image,type='website',robots='index,follow',extraNodes=[],extraMeta=''}){
 const canonical=base+canonicalPath,img=absUrl(base,image||'/img/foto1.png');
 const setMeta=(attr,val,content)=>{
  const re=new RegExp('(<meta[^>]+'+attr+'="'+val.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"[^>]*content=")[^"]*(")');
  html=re.test(html)?html.replace(re,'$1'+escAttr(content)+'$2')
   :html.replace('</head>','<meta '+attr+'="'+val+'" content="'+escAttr(content)+'">\n</head>');
 };
 html=html.replace(/<title>[\s\S]*?<\/title>/,'<title>'+escAttr(title)+'</title>');
 setMeta('name','description',description);
 setMeta('name','robots',robots);
 setMeta('property','og:type',type);
 setMeta('property','og:title',title);
 setMeta('property','og:description',description);
 setMeta('property','og:url',canonical);
 setMeta('property','og:image',img);
 setMeta('name','twitter:title',title);
 setMeta('name','twitter:description',description);
 setMeta('name','twitter:image',img);
 html=/<link rel="canonical"[^>]*>/.test(html)
  ?html.replace(/<link rel="canonical"[^>]*>/,'<link rel="canonical" href="'+escAttr(canonical)+'">')
  :html.replace('</head>','<link rel="canonical" href="'+escAttr(canonical)+'">\n</head>');
 const graph={'@context':'https://schema.org','@graph':[...orgGraph(base),...extraNodes]};
 const ld='<script type="application/ld+json" id="seo-jsonld">\n'
  +JSON.stringify(graph).replace(/</g,'\\u003c')+'\n</script>';
 html=/<script type="application\/ld\+json" id="seo-jsonld">[\s\S]*?<\/script>/.test(html)
  ?html.replace(/<script type="application\/ld\+json" id="seo-jsonld">[\s\S]*?<\/script>/,ld)
  :html.replace('</head>',ld+'\n</head>');
 if(extraMeta)html=html.replace('</head>',extraMeta+'\n</head>');
 return html;
}
async function serveSeoPage(req,res,pathname){
 const base=appBaseUrl(req);
 let status=200,seo;
 const pm=/^\/produk\/(\d+)$/.exec(pathname);
 if(pm){
  const row=await qGet('SELECT * FROM products WHERE id=? AND active=1',pm[1]);
  if(row){
   const p=await decorateProduct(row),t=productSeoText(p);
   seo={base,...t,canonicalPath:'/produk/'+p.id,image:p.image,type:'product',
    extraNodes:[productJsonLdNode(base,p)],
    extraMeta:'<meta property="product:price:amount" content="'+Number(p.effective_price??p.price)+'">'
     +'<meta property="product:price:currency" content="IDR">'};
  }else{
   status=404;
   seo={base,title:'Produk Tidak Ditemukan | Meri Songket',
    description:'Produk yang Anda cari tidak tersedia di Meri Songket. Jelajahi koleksi songket asli Pandai Sikek lainnya.',
    canonicalPath:pathname,robots:'noindex,follow'};
  }
 }else{
  const page=SEO_PAGES[pathname]||SEO_PAGES['/'];
  seo={base,...page,canonicalPath:pathname==='/index.html'?'/':pathname};
 }
 fs.readFile(path.join(PUBLIC,'index.html'),(e,data)=>{
  if(e)return err(res,404,'Tidak ditemukan');
  const body=injectSeo(data.toString('utf8'),seo);
  const headers={'Content-Type':MIME['.html'],'Cache-Control':'no-cache',...SECURITY_HEADERS};
  if(isHttps(req))headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';
  res.writeHead(status,headers);res.end(body)});
}
async function serveSitemap(req,res){
 const base=appBaseUrl(req);
 const products=await qAll('SELECT id,created_at FROM products WHERE active=1 ORDER BY id');
 const urls=[
  {loc:base+'/',priority:'1.0',changefreq:'weekly'},
  {loc:base+'/koleksi',priority:'0.9',changefreq:'weekly'},
  {loc:base+'/cerita',priority:'0.6',changefreq:'monthly'},
  {loc:base+'/penenun',priority:'0.6',changefreq:'monthly'},
  {loc:base+'/layanan',priority:'0.6',changefreq:'monthly'},
  {loc:base+'/studio',priority:'0.9',changefreq:'weekly'},
  ...products.map(p=>({loc:base+'/produk/'+p.id,priority:'0.8',changefreq:'weekly',
   lastmod:/^\d{4}-\d{2}-\d{2}/.test(String(p.created_at||''))?String(p.created_at).slice(0,10):null}))];
 const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  +urls.map(u=>'  <url><loc>'+escXml(u.loc)+'</loc>'
   +(u.lastmod?'<lastmod>'+u.lastmod+'</lastmod>':'')
   +'<changefreq>'+u.changefreq+'</changefreq><priority>'+u.priority+'</priority></url>').join('\n')
  +'\n</urlset>\n';
 const headers={'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=600',...SECURITY_HEADERS};
 if(isHttps(req))headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';
 res.writeHead(200,headers);res.end(xml);
}
function serveRobots(req,res){
 const base=appBaseUrl(req);
 const body='User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /uploads/private/\n\nSitemap: '+base+'/sitemap.xml\n';
 const headers={'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600',...SECURITY_HEADERS};
 if(isHttps(req))headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';
 res.writeHead(200,headers);res.end(body);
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
 if(pathname.startsWith('/api/'))initReady.then(()=>api(req,res,pathname,u.searchParams)).catch(()=>err(res,500,'Database belum siap. Coba lagi nanti.'));
 else if(pathname==='/robots.txt')serveRobots(req,res);
 else if(pathname==='/sitemap.xml')initReady.then(()=>serveSitemap(req,res)).catch(()=>err(res,500,'Sitemap belum siap. Coba lagi nanti.'));
 else if(SEO_PAGES[pathname]||pathname==='/index.html'||/^\/produk\/\d+$/.test(pathname))
  initReady.then(()=>serveSeoPage(req,res,pathname)).catch(()=>serveStatic(req,res,pathname));
 else serveStatic(req,res,pathname)}
const server=http.createServer(handler);
const PORT=Number(process.env.PORT||3000);
if(require.main===module)server.listen(PORT,'0.0.0.0',()=>console.log('Meri Songket Marketplace berjalan di http://127.0.0.1:'+PORT));
module.exports=handler;
module.exports.handler=handler;
module.exports.server=server;
