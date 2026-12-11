'use strict';
/* ============================================================
   Studio Motif Meri — rancang songket Pandai Sikek sendiri.
   Struktur mengikuti songket asli: customer menentukan jenis kain
   dulu (Balapak Penuh atau Motif Tabur, tidak bisa digabungkan),
   lalu mengisi Tumpal/Pucuk Atas, Tumpal/Pucuk Bawah, Tepi Kiri, dan
   Tepi Kanan. Kain panjang 180 cm: badan Balapak Penuh terbagi 11
   deret motif yang dipilih satu-satu (boleh berulang berbeda, boleh
   1 motif untuk semua deret); badan Tabur tetap satu motif tabur.
   Motif badan memakai tekstur
   foto motif asli Pak; motif lain digambar prosedural (SVG pattern)
   dari pattern_key, dan admin bisa mengunggah foto motif sendiri. Desain lama 7 zona tetap bisa
   dibuka/dirender dan dikonversi saat diedit. Harga final PO
   selalu dihitung ulang server saat checkout.
   ============================================================ */
const ST_T=(id,en)=>LANG==='en'?en:id;
const ST_TYPES=[
 {key:'balapak',id:'Songket Balapak Penuh',en:'Full Balapak Songket',
  descId:'Badan kain 180 cm terbagi 11 deret motif penuh yang bisa dipilih satu-satu.',
  descEn:'The 180 cm cloth body is split into 11 full-motif rows you choose one by one.'},
 {key:'tabur',id:'Songket Motif Tabur',en:'Scattered Motif Songket',
  descId:'Motif bertabur di atas warna dasar badan kain, lebih ringan dan lapang.',
  descEn:'Motifs scattered over the body base colour, lighter and airier.'}];
const ST_TYPE_LABEL=k=>{const t=ST_TYPES.find(x=>x.key===k);return t?ST_T(t.id,t.en):k};
/* Geometri zona mengikuti proporsi foto kain asli Pak: lajur tepi lebar,
   tumpal setinggi ~42% lebar badan di kedua ujung. */
const ST_ZONES=[
 {key:'tumpal_atas',id:'Tumpal/Pucuk Atas',en:'Top Tumpal/Pucuk',purpose:'tumpal',x:90,y:0,w:460,h:195},
 {key:'tumpal_bawah',id:'Tumpal/Pucuk Bawah',en:'Bottom Tumpal/Pucuk',purpose:'tumpal',x:90,y:725,w:460,h:195},
 {key:'tepi_kiri',id:'Tepi Kiri',en:'Left Border',purpose:'tepi',x:0,y:0,w:90,h:920},
 {key:'tepi_kanan',id:'Tepi Kanan',en:'Right Border',purpose:'tepi',x:550,y:0,w:90,h:920},
 {key:'badan',id:'Badan Kain',en:'Cloth Body',purpose:null,x:90,y:195,w:460,h:530}];
/* Tekstur foto motif asli Pak (tile mirror-seamless dari foto tumpal, tepi,
   dan badan balapak) untuk tiga motif peniru foto. Tile disematkan sebagai
   data URI base64 di public/studio-textures.js (dimuat sebelum file ini)
   karena jalur push hanya menerima file teks; image_url bawaan
   /img/studio/... di database dipetakan ke data URI itu di sini. Foto
   unggahan admin (URL lain) diteruskan apa adanya. Ukuran tile dalam
   satuan SVG dipilih menyerupai skala motif pada kain asli. */
const stTextureSrc=url=>(globalThis.STUDIO_TEXTURE_DATA||{})[url]||url;
const ST_TEXTURE_URLS={
 '/img/studio/badan-balapak-foto.jpg':'balapak-pandai-sikek',
 '/img/studio/badan-kisi-foto.jpg':'badan-kisi-belah-ketupat',
 '/img/studio/badan-bunga-foto.jpg':'badan-bunga-marun',
 '/img/studio/badan-geometris-foto.jpg':'badan-geometris-makau',
 '/img/studio/tumpal-foto.jpg':'tumpal-pucuk-bunga',
 '/img/studio/tepi-foto.jpg':'tepi-balapak'};
const ST_TEXTURES={
 'balapak-pandai-sikek':{src:stTextureSrc('/img/studio/badan-balapak-foto.jpg'),w:460,h:530},
 'badan-kisi-belah-ketupat':{src:stTextureSrc('/img/studio/badan-kisi-foto.jpg'),w:230,h:265},
 'badan-bunga-marun':{src:stTextureSrc('/img/studio/badan-bunga-foto.jpg'),w:230,h:265},
 'badan-geometris-makau':{src:stTextureSrc('/img/studio/badan-geometris-foto.jpg'),w:230,h:265},
 'tumpal-pucuk-bunga':{src:stTextureSrc('/img/studio/tumpal-foto.jpg'),w:394,h:195},
 'tepi-balapak':{src:stTextureSrc('/img/studio/tepi-foto.jpg'),w:90,h:164}};
const ST_ZONE_LABEL=k=>{const z=ST_ZONES.find(x=>x.key===k);return z?ST_T(z.id,z.en):k};
const ST_BODY_ROWS=11,ST_CLOTH_LENGTH_CM=180;
/* Motif gabungan lama tidak lagi ditawarkan di picker customer agar
   tidak membingungkan; desain/snapshot lama yang memakainya tetap
   dirender dan terkonversi menjadi 11 deret bermotif sama. */
const ST_HIDDEN_PICKER_PATTERNS=['balapak-pandai-sikek'];
const ST_PURPOSES=[
 {key:'tumpal',id:'Motif Tumpal/Pucuk',en:'Tumpal/Pucuk Motif'},
 {key:'tepi',id:'Motif Tepi',en:'Border Motif'},
 {key:'badan_balapak',id:'Motif Badan Balapak Penuh',en:'Full Balapak Body Motif'},
 {key:'badan_tabur',id:'Motif Badan Tabur',en:'Scattered Body Motif'}];
const ST_PURPOSE_LABEL=k=>{const x=ST_PURPOSES.find(y=>y.key===k);return x?ST_T(x.id,x.en):k};
const ST_LEGACY_ZONES=[
 {key:'kepala',id:'Kepala Kain',en:'Cloth Head',x:44,y:58,w:552,h:196,tile:64},
 {key:'badan',id:'Badan Kain',en:'Cloth Body',x:44,y:254,w:552,h:420,tile:64},
 {key:'tabur',id:'Motif Tabur',en:'Scattered Motifs',x:44,y:674,w:552,h:168,tile:48},
 {key:'tepi_atas',id:'Tepi Atas',en:'Top Border',x:44,y:0,w:552,h:58,tile:36},
 {key:'tepi_bawah',id:'Tepi Bawah',en:'Bottom Border',x:44,y:842,w:552,h:58,tile:36},
 {key:'pinggir_kiri',id:'Pinggir Kiri',en:'Left Edge',x:0,y:0,w:44,h:900,tile:36},
 {key:'pinggir_kanan',id:'Pinggir Kanan',en:'Right Edge',x:596,y:0,w:44,h:900,tile:36}];
const stIsLegacy=d=>!!(d&&d.zones&&!d.type&&
 ['kepala','tabur','tepi_atas','tepi_bawah','pinggir_kiri','pinggir_kanan'].some(k=>k in d.zones));
function stConvertLegacy(d){
 const z=d.zones||{};
 const type=z.badan?'balapak':'tabur';
 return{type,base_color:d.base_color,makau:d.makau,cloth_length_cm:ST_CLOTH_LENGTH_CM,zones:{
  tumpal_atas:z.kepala||null,tumpal_bawah:z.kepala||null,
  tepi_kiri:z.pinggir_kiri||null,tepi_kanan:z.pinggir_kanan||null,
  badan:type==='tabur'?(z.tabur||null):null},
  body_rows:type==='balapak'&&z.badan?Array(ST_BODY_ROWS).fill(stClone(z.badan)):[]};
}
/* Normalisasi desain untuk editor: desain balapak lama berbadan tunggal
   menjadi 11 deret bermotif sama; body_rows selalu 11 slot untuk
   balapak dan kosong untuk tabur. Snapshot lama tidak diubah di sini
   (render snapshot memakai data apa adanya). */
function stNormalizeDesign(d){
 if(!d||typeof d!=='object')return stEmptyDesign();
 if(stIsLegacy(d))return stConvertLegacy(stClone(d));
 const out=stClone(d);
 out.zones=Object.assign(Object.fromEntries(ST_ZONES.map(z=>[z.key,null])),out.zones||{});
 out.cloth_length_cm=ST_CLOTH_LENGTH_CM;
 if(out.type==='balapak'){
  let rows=Array.isArray(out.body_rows)?out.body_rows.slice(0,ST_BODY_ROWS):null;
  if(!rows&&out.zones.badan)rows=Array(ST_BODY_ROWS).fill(stClone(out.zones.badan));
  out.body_rows=Array.from({length:ST_BODY_ROWS},(_,i)=>(rows&&rows[i])||null);
  out.zones.badan=null;
 }else out.body_rows=[];
 return out;
}
const stBodyRows=d=>d&&d.type==='balapak'&&Array.isArray(d.body_rows)?d.body_rows:[];
const stRowsFilled=d=>stBodyRows(d).filter(Boolean).length;
const stZonePurpose=(zoneKey,type)=>zoneKey==='badan'
 ?(type==='balapak'?'badan_balapak':type==='tabur'?'badan_tabur':null)
 :(ST_ZONES.find(z=>z.key===zoneKey)||{}).purpose;
const ST_MAKAU={
 silver:{id:'Silver',en:'Silver',stops:['#f7f7fa','#a7adb8','#e9ebef','#767d89','#dfe3e9']},
 gold:{id:'Gold',en:'Gold',stops:['#fff3c4','#c9a84c','#8a6d1f','#f0d98c','#b08a2e']},
 tembaga:{id:'Tembaga',en:'Copper',stops:['#ffd9c2','#b87333','#7c4520','#eda06a','#9c5a2a']}};
const ST_BASE_COLORS=['#1a1512','#4a0f14','#16233f','#123524','#2d1b3d','#5a3317','#e8ddc8','#7a1f1f'];
const ST_MOTIF_COLORS=['#7a1f1f','#c9a84c','#e8ddc8','#2e4a7a','#1f5c3d','#6b2d5b','#c25e2e','#a83232'];
const ST_COMPLEXITY={ringan:['Ringan','Light'],sedang:['Sedang','Medium'],
 rumit:['Rumit','Intricate'],sangat_rumit:['Sangat Rumit','Very Intricate']};
const stReducedMotion=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const stClone=o=>JSON.parse(JSON.stringify(o));
let stData=null,stDesign=null,stZone='tumpal_atas',stColor='#7a1f1f',stRow=0,stLastBodyMotif=null,
 stSavedId=null,stName='',stZoom=1,stMyDesigns=null,stUid=0,stTab='motif';

function stEmptyDesign(){return{type:null,base_color:'#4a0f14',makau:'gold',
 cloth_length_cm:ST_CLOTH_LENGTH_CM,
 zones:Object.fromEntries(ST_ZONES.map(z=>[z.key,null])),
 body_rows:Array(ST_BODY_ROWS).fill(null)}}
function stLoadDraft(){
 try{const d=JSON.parse(localStorage.getItem('meri_studio_draft')||'null');
  if(d&&d.design&&d.design.zones){stDesign=stNormalizeDesign(d.design);
   stSavedId=d.saved_id||null;stName=d.name||'';return}}catch(e){}
 stDesign=stEmptyDesign();stSavedId=null;stName='';
}
function stSaveDraft(){try{localStorage.setItem('meri_studio_draft',
 JSON.stringify({design:stDesign,saved_id:stSavedId,name:stName}))}catch(e){}}
function stMotif(id){return stData?stData.motifs.find(m=>m.id===Number(id)):null}
function stFilled(d){
 if(d.type==='balapak')
  return ST_ZONES.filter(z=>z.key!=='badan'&&d.zones[z.key]).length+stRowsFilled(d);
 return ST_ZONES.filter(z=>d.zones[z.key]).length;
}
const stTotalParts=d=>d.type==='balapak'?4+ST_BODY_ROWS:5;
const stIsComplete=d=>!!d.type&&stFilled(d)>=stTotalParts(d);
function stCalc(d){
 if(!stData)return{price:0,days:0,breakdown:{base_price:0,makau_price:0,motif_total:0,base_days:0}};
 const pr=stData.pricing;let price=pr.base_price+(pr.makau[d.makau]||0),days=pr.base_days,motifTotal=0;
 for(const z of ST_ZONES){if(z.key==='badan'&&d.type==='balapak')continue;
  const sel=d.zones[z.key];if(!sel)continue;
  const m=stMotif(sel.motif_id);if(!m)continue;
  price+=m.price_add;days+=m.days_add;motifTotal+=m.price_add}
 /* Harga deret badan proporsional: price_add motif = badan penuh,
    tiap deret round(price_add/11), hari days_add/11 (total dibulatkan),
    sama persis dengan hitungan server. */
 for(const sel of stBodyRows(d)){if(!sel)continue;
  const m=stMotif(sel.motif_id);if(!m)continue;
  const rowPrice=Math.round(m.price_add/ST_BODY_ROWS);
  price+=rowPrice;days+=m.days_add/ST_BODY_ROWS;motifTotal+=rowPrice}
 return{price,days:Math.round(days),breakdown:{base_price:pr.base_price,makau_price:pr.makau[d.makau]||0,
  motif_total:motifTotal,base_days:pr.base_days,cloth_length_cm:ST_CLOTH_LENGTH_CM,
  body_rows_filled:stRowsFilled(d)}};
}

/* Bunga kecil 8 kelopak seperti motif bunga pada foto songket Pak. */
function stFlower(cx,cy,r,petal,center){
 let s='';
 for(let i=0;i<8;i++)
  s+=`<ellipse cx="${cx}" cy="${(cy-r*.55).toFixed(1)}" rx="${(r*.33).toFixed(1)}" ry="${(r*.58).toFixed(1)}" fill="${petal}" transform="rotate(${i*45} ${cx} ${cy})"/>`;
 return s+`<circle cx="${cx}" cy="${cy}" r="${(r*.3).toFixed(1)}" fill="${center}"/>`
  +`<circle cx="${cx}" cy="${cy}" r="${(r*.13).toFixed(1)}" fill="${petal}"/>`;
}
/* ---------- pola motif prosedural (tile 56x56) ---------- */
function stPatternInner(key,color,metal){
 const c=color,m=metal;
 switch(key){
 case 'pucuk-rebung':return `<path d="M28 3 L50 50 H6 Z" fill="none" stroke="${c}" stroke-width="3.4"/>
  <path d="M28 15 L41 44 H15 Z" fill="none" stroke="${m}" stroke-width="2.6"/>
  <path d="M28 27 L34 40 H22 Z" fill="${c}"/><circle cx="28" cy="8" r="2.4" fill="${m}"/>
  <path d="M6 52 H50" stroke="${m}" stroke-width="2"/>`;
 case 'tanjak-lawang':return `<path d="M7 50 V27 L18 11 L28 29 L38 11 L49 27 V50" fill="none" stroke="${c}" stroke-width="3.4"/>
  <path d="M7 42 H49" stroke="${m}" stroke-width="2.6"/><path d="M7 50 H49" stroke="${c}" stroke-width="2.6"/>
  <path d="M28 34 l5 6 -5 6 -5 -6 Z" fill="${m}"/><circle cx="18" cy="8" r="2.2" fill="${m}"/><circle cx="38" cy="8" r="2.2" fill="${m}"/>`;
 case 'bungo-tanjung':{
  let petals='';for(let i=0;i<8;i++)petals+=`<ellipse cx="28" cy="13" rx="6" ry="12" fill="${c}" opacity=".9" transform="rotate(${i*45} 28 28)"/>`;
  return petals+`<circle cx="28" cy="28" r="7" fill="${m}"/><circle cx="28" cy="28" r="3" fill="${c}"/>`;}
 case 'kaluak-paku':return `<path d="M12 50 C12 26 26 12 40 14 C50 15.5 52 27 45 32 C39 36 32 32 34 25 C35.5 20 41 20 42 24" fill="none" stroke="${c}" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M14 42 L4 36 M17 32 L7 25 M23 23 L15 14 M32 16 L27 6" stroke="${m}" stroke-width="2.6" stroke-linecap="round"/>
  <circle cx="47" cy="45" r="3" fill="${m}"/><circle cx="9" cy="50" r="2.4" fill="${c}"/>`;
 case 'saik-galamai':return `<path d="M-6 42 L42 -6 M8 56 L56 8 M-6 14 L14 -6 M42 56 L56 42" stroke="${c}" stroke-width="5"/>
  <path d="M-6 28 L28 -6 M28 56 L56 28" stroke="${m}" stroke-width="2.4"/>
  <path d="M14 14 l6 6 -6 6 -6 -6 Z M42 30 l6 6 -6 6 -6 -6 Z" fill="${m}"/>`;
 case 'bintang':return `<path d="M28 3 L34 20 L50 12 L39 26 L53 33 L37 36 L42 52 L28 41 L14 52 L19 36 L3 33 L17 26 L6 12 L22 20 Z" fill="${c}"/>
  <path d="M28 17 L31.5 25 L40 22 L33.5 29 L40 35 L31.5 34 L33 43 L28 36 L23 43 L24.5 34 L16 35 L22.5 29 L16 22 L24.5 25 Z" fill="${m}"/>`;
 case 'itiak-pulang-patang':return `<path d="M8 40 C14 30 30 27 40 32 L50 22 L53 27 L44 35 C46 43 38 49 27 49 C16 49 7 46 8 40 Z" fill="${c}"/>
  <circle cx="49" cy="24" r="2" fill="${m}"/><path d="M16 41 C24 35 34 35 41 39" fill="none" stroke="${m}" stroke-width="2.6"/>
  <path d="M6 54 q6 -4 11 0 q6 4 11 0 q6 -4 11 0 q6 4 11 0" fill="none" stroke="${m}" stroke-width="2.2"/>`;
 case 'balapak-pandai-sikek':{
  // Mini pita balapak seperti foto: rantai belah ketupat + pita bunga
  // di atas dasar makau rapat.
  let s=`<rect width="56" height="56" fill="${m}"/><rect width="56" height="56" fill="#000" opacity=".14"/>`;
  for(let i=0;i<3;i++){const cx=2+i*26;
   s+=`<path d="M${cx} 16 L${cx+13} 4 L${cx+26} 16 L${cx+13} 28 Z" fill="none" stroke="${c}" stroke-width="4.4"/>
    <path d="M${cx+6} 16 L${cx+13} 10 L${cx+20} 16 L${cx+13} 22 Z" fill="none" stroke="${c}" stroke-width="1.8"/>
    <circle cx="${cx+13}" cy="16" r="2.6" fill="${c}"/>`;}
  s+=`<path d="M0 31 H56" stroke="${c}" stroke-width="2"/>`;
  for(let i=0;i<4;i++)s+=stFlower(7+i*14,44,6.4,c,m);
  return s;}
 case 'tumpal-pucuk-bunga':return `<rect width="56" height="56" fill="${m}"/>
  <rect width="56" height="56" fill="#000" opacity=".14"/>
  <path d="M0 56 L28 0 M0 0 L28 56 M28 56 L56 0 M28 0 L56 56" stroke="${c}" stroke-opacity=".3" stroke-width="1.4" fill="none"/>`
  +stTumpalDiamond(28,28,16,25,c,m);
 case 'tepi-balapak':{
  let s=`<rect x="6" width="44" height="56" fill="${m}"/><rect x="6" width="44" height="56" fill="#000" opacity=".14"/>
   <rect x="6" width="7" height="56" fill="${c}" opacity=".45"/>
   <path d="M15 0 V56 M17.5 0 V56 M31 0 V56 M33.5 0 V56 M41 0 V56 M43.5 0 V56" stroke="${c}" stroke-width="1.4"/>`;
  s+=`<path d="M24 4 L30 15 L24 26 L18 15 Z M24 30 L30 41 L24 52 L18 41 Z" fill="none" stroke="${c}" stroke-width="2.2"/>`
   +stPixelDiamond(24,15,2.6,c)+stPixelDiamond(24,41,2.6,c);
  let zig='';for(let y=0,i=0;y<=56;y+=8,i++)zig+=`${i?'L':'M'}${37+(i%2?2.4:-2.4)} ${y} `;
  s+=`<path d="${zig}" fill="none" stroke="${c}" stroke-width="1.8"/>`
   +stSteppedDiamond(46.5,15,3.4,11,c,1.8)+stSteppedDiamond(46.5,41,3.4,11,c,1.8);
  return s;}
 case 'badan-kisi-belah-ketupat':return stPatternInner('balapak-pandai-sikek',c,m);
 case 'badan-bunga-marun':return `<rect width="56" height="56" fill="${c}"/>`
  +stFlower(14,14,9,m,c)+stFlower(42,42,9,m,c)+stFlower(42,14,5.5,m,c)+stFlower(14,42,5.5,m,c);
 case 'badan-geometris-makau':return stPatternInner('saik-galamai',c,m);
 case 'rangkiang':return `<path d="M4 24 C14 10 22 16 28 8 C34 16 42 10 52 24 C42 19 36 22 28 19 C20 22 14 19 4 24 Z" fill="${c}"/>
  <path d="M13 27 H43 L39 46 H17 Z" fill="none" stroke="${c}" stroke-width="3"/>
  <path d="M17 46 V54 M28 46 V54 M39 46 V54" stroke="${m}" stroke-width="2.8"/>
  <path d="M28 30 l5 6 -5 6 -5 -6 Z" fill="${m}"/>`;
 default:return `<path d="M28 6 L50 28 L28 50 L6 28 Z" fill="none" stroke="${c}" stroke-width="3"/>
  <circle cx="28" cy="28" r="5" fill="${m}"/>`;
 }
}
function stMetalStops(makau){
 return ST_MAKAU[makau].stops.map((s,i,a)=>
  `<stop offset="${(i/(a.length-1)).toFixed(2)}" stop-color="${s}"/>`).join('');
}
function stLuminance(hex){
 const n=parseInt(String(hex).slice(1),16);
 return(0.299*(n>>16&255)+0.587*(n>>8&255)+0.114*(n&255))/255;
}
/* Render kain dari desain/snapshot menyerupai foto songket asli Pak:
   kain panjang, tumpal/pucuk segitiga besar di kedua ujung, lajur tepi
   sempit bermotif di sisi kiri-kanan, badan di tengah (balapak penuh
   berupa pita motif berulang, atau motif tabur di atas warna dasar).
   Snapshot pesanan membawa pattern_key sendiri, jadi lembar produksi
   tetap benar walau motif diubah admin. Desain lama 7 zona dirender
   dengan geometri lamanya. */
function stClothDefs(uid,makau){
 /* Pewarnaan makau di atas tekstur foto: silver mengdesaturasi rona emas,
    tembaga menggeser rona ke merah-tembaga, gold mempertahankan foto.
    Tekstur benang asli tetap terlihat. */
 const texFilter=makau==='silver'
  ?`<feColorMatrix type="saturate" values="0.12"/><feComponentTransfer><feFuncR type="linear" slope="1.06" intercept="0.03"/><feFuncG type="linear" slope="1.06" intercept="0.03"/><feFuncB type="linear" slope="1.09" intercept="0.04"/></feComponentTransfer>`
  :makau==='tembaga'
  ?`<feColorMatrix type="hueRotate" values="-16"/><feColorMatrix type="saturate" values="1.18"/>`
  :`<feColorMatrix type="saturate" values="1.04"/>`;
 return [`<filter id="${uid}-tex" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${texFilter}</filter>`,
  `<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2="1">${stMetalStops(makau)}</linearGradient>`,
  `<linearGradient id="${uid}-fold" x1="0" y1="0" x2="1" y2="0">
   <stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".14" stop-color="#fff" stop-opacity=".10"/>
   <stop offset=".30" stop-color="#000" stop-opacity=".16"/><stop offset=".48" stop-color="#fff" stop-opacity=".07"/>
   <stop offset=".66" stop-color="#000" stop-opacity=".18"/><stop offset=".84" stop-color="#fff" stop-opacity=".09"/>
   <stop offset="1" stop-color="#000" stop-opacity=".30"/></linearGradient>`,
  `<linearGradient id="${uid}-sheen" x1="0" y1="0" x2="1" y2="0">
   <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".20"/>
   <stop offset="1" stop-color="#fff" stop-opacity="0"/>${
   stReducedMotion()?'':`<animateTransform attributeName="gradientTransform" type="translate" from="-1.2 0" to="1.2 0" dur="7s" repeatCount="indefinite"/>`}</linearGradient>`,
  `<pattern id="${uid}-weave" width="4" height="4" patternUnits="userSpaceOnUse">
   <path d="M0 1 H4 M1 0 V4" stroke="#000" stroke-opacity=".16" stroke-width=".7"/>
   <path d="M0 3 H4" stroke="#fff" stroke-opacity=".07" stroke-width=".7"/></pattern>`];
}
function stSelPattern(sel){
 const m=sel?stMotif(sel.motif_id):null;
 return sel?(sel.pattern_key||(m?m.pattern_key:'pucuk-rebung')):null;
}
/* Tekstur foto untuk pilihan zona: foto unggahan admin (image_url pada motif
   atau snapshot) menang; image_url bawaan /img/studio/... dipetakan ke
   data URI tekstur foto Pak; bila kosong, tiga pola peniru foto memakai
   tile foto asli Pak. */
function stSelTexture(sel){
 if(!sel)return null;
 const m=stMotif(sel.motif_id);
 const url=sel.image_url||(m&&m.image_url)||'';
 if(url&&ST_TEXTURE_URLS[url])return ST_TEXTURES[ST_TEXTURE_URLS[url]];
 if(url)return{src:url,custom:true};
 return ST_TEXTURES[stSelPattern(sel)]||null;
}
function stMotifTexture(m){
 if(!m)return null;
 if(m.image_url&&ST_TEXTURE_URLS[m.image_url])
  return ST_TEXTURES[ST_TEXTURE_URLS[m.image_url]];
 if(m.image_url)return{src:m.image_url,custom:true};
 return ST_TEXTURES[m.pattern_key]||null;
}
/* Isi zona dengan tile tekstur foto berulang (mirror-seamless), tumpal bawah
   dan tepi kanan bercermin, lalu rona warna motif/dasar pilihan customer
   sebagai lapisan blend halus di atas tekstur benang asli. */
function stTextureZone(z,sel,design,defs,pid,uid,opts={}){
 const tex=stSelTexture(sel);
 /* Deret badan: tile foto selebar setengah badan pada skala alami,
    dipotong tengahnya setinggi satu deret (tidak digepengkan), seperti
    pita motif pada kain 180 cm. */
 const tw=opts.rowMode?z.w/2:(tex.w||(z.key.startsWith('tepi')?z.w:z.key.startsWith('tumpal')?230:300));
 const th=opts.rowMode?Math.round(tw*((tex.h||tex.w||300)/(tex.w||300)))
  :(tex.h||(z.key.startsWith('tepi')?180:z.key.startsWith('tumpal')?z.h:300));
 defs.push(`<clipPath id="${pid}-texclip"><rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}"/></clipPath>`);
 /* Tekstur data URI hanya disematkan sekali per kain di <defs>, tile
    berikutnya memakai <use> agar DOM tidak membengkak di mobile. */
 const texIds=defs._texIds||(defs._texIds={});
 const texKey=(sel.image_url||stSelPattern(sel)||tex.src.slice(0,64))+':'+tw+'x'+th;
 if(!texIds[texKey]){
  texIds[texKey]=uid+'-teximg'+Object.keys(texIds).length;
  defs.push(`<image id="${texIds[texKey]}" href="${esc(tex.src)}" width="${tw}" height="${th}" preserveAspectRatio="none"/>`);
 }
 const flipX=z.key==='tepi_kanan',flipY=z.key==='tumpal_bawah';
 let tiles='';
 for(let ty=z.y;ty<z.y+z.h;ty+=th)
  for(let tx=z.x;tx<z.x+z.w;tx+=tw){
   const tr=flipX||flipY
    ?` transform="translate(${flipX?tx+tw:tx} ${flipY?ty+th:ty}) scale(${flipX?-1:1} ${flipY?-1:1})"`:'';
   const tileY=opts.rowMode?ty-(th-z.h)/2:ty;
   tiles+=`<use href="#${texIds[texKey]}" x="${flipX||flipY?0:tx}" y="${flipX||flipY?0:tileY}"
     filter="url(#${uid}-tex)"${tr}/>`;
  }
 return `<g clip-path="url(#${pid}-texclip)">${tiles}
  <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="${esc(sel.color)}" opacity=".13" style="mix-blend-mode:multiply"/>
  <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="${esc(design.base_color)}" opacity=".10" style="mix-blend-mode:soft-light"/></g>`;
}
/* ---------- pola balapak penuh meniru foto songket asli Pak ----------
   Dasar marun dengan makau rapat sehingga kain tampak keemasan; badan
   berupa pita horizontal berulang (rantai belah ketupat terkait, pita
   bunga kecil rapat, kisi belah ketupat halus, deretan oval terkait),
   tumpal segitiga runcing berisi bunga kecil, lajur tepi bergaris
   dengan motif kecil rapat. Warna mengikuti pilihan customer: motif
   = warna zona, dasar keemasan = gradien makau, bayangan = warna dasar. */
function stLatticePatternDef(id,base,color){
 return `<pattern id="${id}" width="34" height="34" patternUnits="userSpaceOnUse">
  <path d="M17 1 L33 17 L17 33 L1 17 Z" fill="none" stroke="${base}" stroke-opacity=".38" stroke-width="1.6"/>
  <path d="M17 8 L26 17 L17 26 L8 17 Z" fill="none" stroke="${base}" stroke-opacity=".26" stroke-width="1.2"/>
  <circle cx="17" cy="17" r="1.7" fill="${color}" fill-opacity=".55"/>
  <circle cx="0" cy="0" r="1.4" fill="${base}" fill-opacity=".4"/><circle cx="34" cy="0" r="1.4" fill="${base}" fill-opacity=".4"/>
  <circle cx="0" cy="34" r="1.4" fill="${base}" fill-opacity=".4"/><circle cx="34" cy="34" r="1.4" fill="${base}" fill-opacity=".4"/></pattern>`;
}
function stGoldGround(x,y,w,h,metal,base,latticeId){
 return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${metal}"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${base}" opacity=".12"/>
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${latticeId})"/>`;
}
function stBandDiamondChain(z,y,h,color,metal){
 const n=7,cell=z.w/n,cy=y+h/2;let s='';
 for(let i=0;i<n;i++){
  const cx=z.x+cell*(i+.5),rx=cell*.54,ry=h*.44;
  const d=`M${(cx-rx).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy-ry).toFixed(1)} L${(cx+rx).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy+ry).toFixed(1)} Z`;
  s+=`<path d="${d}" fill="none" stroke="${color}" stroke-width="7"/>
   <path d="${d}" fill="none" stroke="${metal}" stroke-width="2.2" stroke-dasharray="0.1 6.5" stroke-linecap="round"/>
   <path d="M${(cx-rx*.6).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy-ry*.6).toFixed(1)} L${(cx+rx*.6).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy+ry*.6).toFixed(1)} Z"
    fill="none" stroke="${color}" stroke-width="2.4" opacity=".85"/>`
   +stFlower(cx,cy,Math.min(10,h*.2),metal,color);
 }
 return s;
}
function stBandOvalChain(z,y,h,color,metal){
 const n=8,cell=z.w/n,cy=y+h/2;let s='';
 for(let i=0;i<n;i++){
  const cx=z.x+cell*(i+.5),rx=cell*.54,ry=h*.42;
  s+=`<ellipse cx="${cx.toFixed(1)}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="none" stroke="${color}" stroke-width="6"/>
   <ellipse cx="${cx.toFixed(1)}" cy="${cy}" rx="${(rx*.66).toFixed(1)}" ry="${(ry*.62).toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.2" opacity=".85"/>
   <path d="M${cx.toFixed(1)} ${(cy-7).toFixed(1)} L${(cx+7).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy+7).toFixed(1)} L${(cx-7).toFixed(1)} ${cy} Z" fill="${color}"/>
   <circle cx="${cx.toFixed(1)}" cy="${cy}" r="2.2" fill="${metal}"/>`;
 }
 return s;
}
function stBandFlower(z,y,h,color,metal){
 const n=13,cell=z.w/n,cy=y+h/2;let s='';
 for(let i=0;i<n;i++){
  const cx=z.x+cell*(i+.5);
  s+=stFlower(cx,cy,Math.min(13.5,h*.3),color,metal);
  if(i<n-1){
   const gx=cx+cell/2;
   s+=`<path d="M${gx.toFixed(1)} ${(cy-6).toFixed(1)} L${(gx+6).toFixed(1)} ${cy} L${gx.toFixed(1)} ${(cy+6).toFixed(1)} L${(gx-6).toFixed(1)} ${cy} Z"
     fill="none" stroke="${color}" stroke-width="2"/>
    <circle cx="${gx.toFixed(1)}" cy="${(y+7).toFixed(1)}" r="2" fill="${color}"/>
    <circle cx="${gx.toFixed(1)}" cy="${(y+h-7).toFixed(1)}" r="2" fill="${color}"/>`;
  }
 }
 return s;
}
function stBandLattice(z,y,h,color,metal,base){
 const n=9,cell=z.w/n,cy=y+h/2;let s='';
 for(let i=0;i<n;i++){
  const cx=z.x+cell*(i+.5),rx=cell*.5,ry=h*.46;
  s+=`<path d="M${(cx-rx).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy-ry).toFixed(1)} L${(cx+rx).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy+ry).toFixed(1)} Z"
    fill="none" stroke="${base}" stroke-opacity=".55" stroke-width="2.6"/>
   <path d="M${(cx-rx*.62).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy-ry*.62).toFixed(1)} L${(cx+rx*.62).toFixed(1)} ${cy} L${cx.toFixed(1)} ${(cy+ry*.62).toFixed(1)} Z"
    fill="none" stroke="${color}" stroke-opacity=".55" stroke-width="2"/>`
   +stFlower(cx,cy,7.5,color,metal);
 }
 return s;
}
function stBalapakBody(z,sel,metal,base,defs,pid){
 defs.push(stLatticePatternDef(pid+'-lat',base,sel.color));
 const seq=[['lattice',58],['oval',46],['flower',50],['diamond',66],['flower',50],
  ['lattice',62],['oval',46],['flower',50],['diamond',66],['lattice',42],['flower',44]];
 let s=stGoldGround(z.x,z.y,z.w,z.h,metal,base,pid+'-lat'),y=z.y;
 for(const[kind,h]of seq){
  if(kind==='diamond')s+=stBandDiamondChain(z,y,h,sel.color,metal);
  else if(kind==='oval')s+=stBandOvalChain(z,y,h,sel.color,metal);
  else if(kind==='flower')s+=stBandFlower(z,y,h,sel.color,metal);
  else s+=stBandLattice(z,y,h,sel.color,metal,base);
  s+=`<rect x="${z.x}" y="${y}" width="${z.w}" height="2.4" fill="${sel.color}" opacity=".8"/>
   <rect x="${z.x}" y="${y+4}" width="${z.w}" height="1.4" fill="${metal}"/>`;
  y+=h;
 }
 return s;
}

/* ---------- tumpal/pucuk meniru foto dekat motif asli Pak ----------
   Belah ketupat marun memanjang (di ujung kain tampil vertikal, ujung
   runcing ke badan dan ke tepi kain), di tengahnya bunga/bintang makau
   berujung runcing dengan titik pendamping, menuju kedua ujung ada
   ornamen bertingkat simetris (piksel tenun bertumpuk mengecil) yang
   diakhiri belah ketupat kecil berlubang dekat ujung. Bidang makau di
   antaranya bertekstur tenun dengan garis diagonal mengikuti sisi
   belah ketupat. */
function stStarFlower(cx,cy,r,petal,center){
 let s='';
 for(let i=0;i<8;i++){
  const len=r*(i%2?.76:1),w=r*.21;
  s+=`<path d="M${cx} ${(cy-len).toFixed(1)} L${(cx+w).toFixed(1)} ${(cy-len*.36).toFixed(1)} L${(cx+w*.42).toFixed(1)} ${(cy-len*.14).toFixed(1)} L${(cx-w*.42).toFixed(1)} ${(cy-len*.14).toFixed(1)} L${(cx-w).toFixed(1)} ${(cy-len*.36).toFixed(1)} Z" fill="${petal}" transform="rotate(${i*45} ${cx} ${cy})"/>`;
  const a=(i*45+22.5)*Math.PI/180;
  s+=`<circle cx="${(cx+Math.sin(a)*r*1.22).toFixed(1)}" cy="${(cy-Math.cos(a)*r*1.22).toFixed(1)}" r="${Math.max(.8,r*.1).toFixed(1)}" fill="${petal}"/>`;
 }
 return s+`<path d="M${cx} ${(cy-r*.34).toFixed(1)} L${(cx+r*.24).toFixed(1)} ${cy} L${cx} ${(cy+r*.34).toFixed(1)} L${(cx-r*.24).toFixed(1)} ${cy} Z" fill="${center}"/>`
  +`<circle cx="${cx}" cy="${cy}" r="${Math.max(.7,r*.09).toFixed(1)}" fill="${petal}"/>`;
}
function stPixelDiamond(cx,cy,r,fill){
 return `<path d="M${cx.toFixed(1)} ${(cy-r).toFixed(1)} L${(cx+r*.78).toFixed(1)} ${cy.toFixed(1)} L${cx.toFixed(1)} ${(cy+r).toFixed(1)} L${(cx-r*.78).toFixed(1)} ${cy.toFixed(1)} Z" fill="${fill}"/>`;
}
/* Ornamen bertingkat dari bunga tengah menuju ujung belah ketupat:
   piksel tenun bertumpuk melebar lalu mengecil, diakhiri belah ketupat
   kecil berlubang dan titik dekat ujung, seperti foto dekat Pak. */
function stTieredOrnament(cx,cy,dir,hh,metal){
 const u=hh/79;let s='';
 const rows=[[23,0],[28,1],[33,1],[38,2],[43,1],[48,1],[53,0]];
 for(const[d,half]of rows)
  for(let k=-half;k<=half;k++)
   s+=stPixelDiamond(cx+k*4.9*u,cy+dir*d*u,2.9*u,metal);
 const hy=cy+dir*64*u;
 s+=`<path d="M${cx} ${(hy-7.5*u).toFixed(1)} L${(cx+4.6*u).toFixed(1)} ${hy.toFixed(1)} L${cx} ${(hy+7.5*u).toFixed(1)} L${(cx-4.6*u).toFixed(1)} ${hy.toFixed(1)} Z" fill="none" stroke="${metal}" stroke-width="${Math.max(.8,2*u).toFixed(1)}"/>`
  +`<circle cx="${cx}" cy="${(cy+dir*74*u).toFixed(1)}" r="${Math.max(.6,1.7*u).toFixed(1)}" fill="${metal}"/>`;
 return s;
}
function stTumpalDiamond(cx,cy,hw,hh,color,metal){
 const u=hh/79;
 const dia=(a,b)=>`M${cx.toFixed(1)} ${(cy-b).toFixed(1)} L${(cx+a).toFixed(1)} ${cy.toFixed(1)} L${cx.toFixed(1)} ${(cy+b).toFixed(1)} L${(cx-a).toFixed(1)} ${cy.toFixed(1)} Z`;
 let s=`<path d="${dia(hw,hh)}" fill="${color}" stroke="${metal}" stroke-width="${Math.max(1,3*u).toFixed(1)}"/>`
  +`<path d="${dia(hw-4.5*u,hh-8*u)}" fill="none" stroke="${metal}" stroke-width="${Math.max(.7,1.9*u).toFixed(1)}" stroke-dasharray="0.1 ${(5*u).toFixed(1)}" stroke-linecap="round"/>`;
 s+=stStarFlower(cx,cy,16.5*u,metal,color);
 s+=stTieredOrnament(cx,cy,-1,hh,metal)+stTieredOrnament(cx,cy,1,hh,metal);
 for(const sx of[-1,1]){
  s+=`<circle cx="${(cx+sx*24*u).toFixed(1)}" cy="${cy}" r="${Math.max(.6,2*u).toFixed(1)}" fill="${metal}"/>`
   +`<circle cx="${(cx+sx*18*u).toFixed(1)}" cy="${(cy-14*u).toFixed(1)}" r="${Math.max(.5,1.6*u).toFixed(1)}" fill="${metal}"/>`
   +`<circle cx="${(cx+sx*18*u).toFixed(1)}" cy="${(cy+14*u).toFixed(1)}" r="${Math.max(.5,1.6*u).toFixed(1)}" fill="${metal}"/>`;
 }
 return s;
}
function stTumpalBunga(z,sel,metal,base,defs,pid,top){
 defs.push(stLatticePatternDef(pid+'-lat',base,sel.color),
  `<pattern id="${pid}-diag" width="16" height="34" patternUnits="userSpaceOnUse">
   <path d="M0 34 L16 0 M0 0 L16 34" stroke="${base}" stroke-opacity=".2" stroke-width="1.5" fill="none"/>
   <circle cx="8" cy="17" r="1.3" fill="${sel.color}" fill-opacity=".5"/></pattern>`,
  `<clipPath id="${pid}-clip"><rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}"/></clipPath>`);
 let s=stGoldGround(z.x,z.y,z.w,z.h,metal,base,pid+'-lat')
  +`<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid}-diag)"/>`
  +`<g clip-path="url(#${pid}-clip)">`;
 /* Deretan belah ketupat memanjang seperti foto: 6 utuh dan sepasang
    separuh di kedua sisi, saling berdekatan di titik sampingnya. */
 const spacing=z.w/7,cy=z.y+z.h/2,hh=z.h/2-7,hw=spacing/2-2.5;
 for(let i=0;i<=7;i++)
  s+=stTumpalDiamond(z.x+spacing*i,cy,hw,hh,sel.color,metal);
 s+=`</g>`;
 /* Strip marun polos sempit di tepi ujung kain + garis makau. */
 const oy=top?z.y:z.y+z.h-8;
 s+=`<rect x="${z.x}" y="${oy}" width="${z.w}" height="8" fill="${sel.color}"/>
  <rect x="${z.x}" y="${top?z.y+9:z.y+z.h-12}" width="${z.w}" height="3" fill="${metal}"/>`;
 return s;
}
/* Tepi full meniru foto dekat Pak: lajur tersusun kolom vertikal yang
   dipisahkan garis marun tipis berpasangan — dari luar ke dalam: kolom
   makau rapat bertekstur, kolom belah ketupat/kisi marun samar di atas
   makau, kolom zigzag marun kecil, dan kolom motif geometris bertingkat
   seperti tangga/gerigi marun di atas makau. Kiri-kanan saling bercermin. */
function stSteppedDiamond(cx,cy,rx,ry,stroke,w){
 const steps=4;let pts=[`${cx} ${cy-ry}`];
 for(let i=1;i<=steps;i++){
  const y=cy-ry+ry*i/steps,x=cx+rx*i/steps;
  pts.push(`${x.toFixed(1)} ${(y-ry/steps).toFixed(1)}`,`${x.toFixed(1)} ${y.toFixed(1)}`);
 }
 for(let i=steps-1;i>=0;i--){
  const y=cy+ry-ry*i/steps,x=cx+rx*i/steps;
  pts.push(`${x.toFixed(1)} ${(y-ry/steps).toFixed(1)}`,`${x.toFixed(1)} ${y.toFixed(1)}`);
 }
 for(let i=1;i<=steps;i++){
  const y=cy+ry-ry*i/steps,x=cx-rx*i/steps;
  pts.push(`${x.toFixed(1)} ${(y+ry/steps).toFixed(1)}`,`${x.toFixed(1)} ${y.toFixed(1)}`);
 }
 for(let i=steps-1;i>=1;i--){
  const y=cy-ry+ry*i/steps,x=cx-rx*i/steps;
  pts.push(`${x.toFixed(1)} ${(y+ry/steps).toFixed(1)}`,`${x.toFixed(1)} ${y.toFixed(1)}`);
 }
 return `<path d="M${pts.join(' L')} Z" fill="none" stroke="${stroke}" stroke-width="${w}"/>`;
}
function stTepiBalapak(z,sel,metal,base,defs,pid){
 defs.push(stLatticePatternDef(pid+'-lat',base,sel.color));
 const left=z.x<320,sc=z.w/52,X=u=>left?z.x+u*sc:z.x+z.w-u*sc;
 const col=(u1,u2,fill,op)=>`<rect x="${Math.min(X(u1),X(u2)).toFixed(1)}" y="${z.y}" width="${(Math.abs(u2-u1)*sc).toFixed(1)}" height="${z.h}" fill="${fill}"${op?` opacity="${op}"`:''}/>`;
 const vline=(u,stroke,w,op)=>`<path d="M${X(u).toFixed(1)} ${z.y} V${z.y+z.h}" stroke="${stroke}" stroke-width="${w}"${op?` opacity="${op}"`:''}/>`;
 let s=stGoldGround(z.x,z.y,z.w,z.h,metal,base,pid+'-lat');
 /* Kolom terluar: makau rapat bertekstur, lebih gelap. */
 s+=col(0,7,base,.42);
 for(let y=z.y+4;y<z.y+z.h;y+=7)
  s+=`<circle cx="${X(3.5).toFixed(1)}" cy="${y}" r="1.25" fill="${metal}"/>`;
 /* Kolom belah ketupat/kisi marun samar di atas makau. */
 for(let cy=z.y+17;cy<z.y+z.h;cy+=34){
  const cx=X(18);
  s+=`<path d="M${cx.toFixed(1)} ${cy-13} L${(cx+6.5).toFixed(1)} ${cy} L${cx.toFixed(1)} ${cy+13} L${(cx-6.5).toFixed(1)} ${cy} Z" fill="none" stroke="${sel.color}" stroke-width="2.3" opacity=".82"/>`
   +`<path d="M${cx.toFixed(1)} ${cy-7} L${(cx+3.6).toFixed(1)} ${cy} L${cx.toFixed(1)} ${cy+7} L${(cx-3.6).toFixed(1)} ${cy} Z" fill="none" stroke="${sel.color}" stroke-width="1.4" opacity=".7"/>`
   +`<circle cx="${cx.toFixed(1)}" cy="${cy}" r="1.7" fill="${sel.color}"/>`;
  if(cy+17<z.y+z.h)
   s+=stPixelDiamond(cx,cy+17,3,sel.color);
 }
 /* Kolom zigzag marun kecil. */
 let zig='',zig2='';
 for(let y=z.y,i=0;y<=z.y+z.h;y+=11,i++){
  zig+=`${i?'L':'M'}${X(33+(i%2?3:-3)).toFixed(1)} ${y} `;
  zig2+=`${i?'L':'M'}${X(33+(i%2?-3:3)).toFixed(1)} ${y} `;
 }
 s+=`<path d="${zig}" fill="none" stroke="${sel.color}" stroke-width="2.1"/>`
  +`<path d="${zig2}" fill="none" stroke="${sel.color}" stroke-width="1.2" opacity=".55"/>`;
 /* Kolom motif geometris bertingkat seperti tangga/gerigi. */
 for(let cy=z.y+23;cy<z.y+z.h;cy+=46){
  const cx=X(44.5);
  s+=stSteppedDiamond(cx,cy,6.8,20,sel.color,2.4)
   +stSteppedDiamond(cx,cy,3.8,12,sel.color,1.5)
   +stPixelDiamond(cx,cy,2.8,sel.color);
  if(cy+23<z.y+z.h)
   s+=`<path d="M${(cx-5).toFixed(1)} ${cy+23} H${(cx+5).toFixed(1)}" stroke="${sel.color}" stroke-width="2.2"/>`;
 }
 /* Garis marun tipis berpasangan memisahkan kolom-kolom. */
 for(const u of[7,10,26,29,37,40])
  s+=vline(u,sel.color,u%3===1?1.7:1.1);
 s+=vline(1.2,base,2.4,.8)+vline(50.8,sel.color,1.8);
 return s;
}
function designClothSVG(design,opts={}){
 if(stIsLegacy(design))return designClothSVGLegacy(design,opts);
 const uid='st'+(++stUid),makau=ST_MAKAU[design.makau]?design.makau:'gold';
 const metal=`url(#${uid}-metal)`;
 const defs=stClothDefs(uid,makau);
 const labelFill=stLuminance(design.base_color)>.55?'rgba(20,16,10,.75)':'rgba(255,248,230,.85)';
 const zoneInner=z=>{
  const sel=design.zones?design.zones[z.key]:null;
  const isRowBody=z.key==='badan'&&design.type==='balapak'&&Array.isArray(design.body_rows);
  if(!sel&&!isRowBody){
   let t=`<rect x="${z.x+3}" y="${z.y+3}" width="${z.w-6}" height="${z.h-6}" fill="rgba(255,255,255,.045)"
     stroke="${labelFill}" stroke-opacity=".45" stroke-dasharray="5 5"/>`;
   /* Di studio interaktif penanda HTML melayang yang memberi label area,
      jadi teks di dalam kain dikosongkan agar tidak ramai. */
   if(!opts.interactive){
    if(z.w>90)t+=`<text x="${z.x+z.w/2}" y="${z.y+z.h/2+4}" text-anchor="middle"
     font-size="15" letter-spacing="3" fill="${labelFill}" font-family="Jost,sans-serif">${esc(ST_ZONE_LABEL(z.key).toUpperCase())}</text>`;
    else t+=`<text transform="rotate(-90 ${z.x+z.w/2} ${z.y+z.h/2})" x="${z.x+z.w/2}" y="${z.y+z.h/2+4}"
     text-anchor="middle" font-size="14" letter-spacing="3" fill="${labelFill}"
     font-family="Jost,sans-serif">${esc(ST_ZONE_LABEL(z.key).toUpperCase())}</text>`;
   }
   return t;
  }
  const pattern=stSelPattern(sel),pid=uid+'-'+z.key;
  if(stSelTexture(sel))return stTextureZone(z,sel,design,defs,pid,uid);
  if((z.key==='tumpal_atas'||z.key==='tumpal_bawah')&&pattern==='tumpal-pucuk-bunga')
   return stTumpalBunga(z,sel,metal,design.base_color,defs,pid,z.key==='tumpal_atas');
  if((z.key==='tepi_kiri'||z.key==='tepi_kanan')&&pattern==='tepi-balapak')
   return stTepiBalapak(z,sel,metal,design.base_color,defs,pid);
  if(z.key==='tumpal_atas'||z.key==='tumpal_bawah'){
   const top=z.key==='tumpal_atas',n=7,tw=z.w/n;
   const baseY=top?z.y:z.y+z.h,apexY=top?z.y+z.h-18:z.y+18;
   let tris='';
   for(let i=0;i<n;i++){
    const x0=z.x+i*tw,x1=x0+tw,xc=x0+tw/2;
    tris+=`<path d="M${x0.toFixed(1)} ${baseY} L${xc.toFixed(1)} ${apexY} L${x1.toFixed(1)} ${baseY} Z"/>`;
   }
   defs.push(`<pattern id="${pid}-bg" width="44" height="44" patternUnits="userSpaceOnUse"
     patternTransform="scale(.8)">${stPatternInner(pattern,metal,sel.color)}</pattern>`,
    `<pattern id="${pid}" width="44" height="44" patternUnits="userSpaceOnUse"
     patternTransform="scale(.8)">${stPatternInner(pattern,sel.color,metal)}</pattern>`,
    `<clipPath id="${pid}-clip">${tris}</clipPath>`);
   return `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid}-bg)"/>
    <g clip-path="url(#${pid}-clip)">
     <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="${esc(sel.color)}"/>
     <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid})"/></g>
    <g fill="none" stroke="${metal}" stroke-width="3">${tris}</g>
    <rect x="${z.x}" y="${top?z.y:z.y+z.h-12}" width="${z.w}" height="12" fill="${esc(sel.color)}"/>
    <rect x="${z.x}" y="${top?z.y+12:z.y+z.h-15}" width="${z.w}" height="3" fill="${metal}"/>`;
  }
  if(z.key==='tepi_kiri'||z.key==='tepi_kanan'){
   defs.push(`<pattern id="${pid}" width="56" height="56" patternUnits="userSpaceOnUse"
     patternTransform="scale(.93)">${stPatternInner(pattern,sel.color,metal)}</pattern>`);
   return `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="${esc(sel.color)}" opacity=".35"/>
    <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid})"/>
    <path d="M${z.x+5} 0 V920 M${z.x+z.w-5} 0 V920" stroke="${metal}" stroke-width="2.4"/>
    <path d="M${z.x+10} 0 V920 M${z.x+z.w-10} 0 V920" stroke="${esc(sel.color)}" stroke-width="1.6"/>`;
  }
  // Badan kain balapak: 11 deret motif bertumpuk sepanjang kain 180 cm,
  // tiap deret motifnya sendiri (boleh berulang, boleh 1 motif semua).
  if(z.key==='badan'&&design.type==='balapak'&&Array.isArray(design.body_rows)){
   const rh=z.h/ST_BODY_ROWS;let rows='';
   for(let i=0;i<ST_BODY_ROWS;i++){
    const rsel=design.body_rows[i],rz={key:'badan_row',x:z.x,y:z.y+i*rh,w:z.w,h:rh};
    if(rsel){
     if(stSelTexture(rsel))rows+=stTextureZone(rz,rsel,design,defs,pid+'-row'+i,uid,{rowMode:true});
     else{
      const rpid=pid+'-row'+i;
      defs.push(`<pattern id="${rpid}" width="56" height="56" patternUnits="userSpaceOnUse"
       patternTransform="scale(.86)">${stPatternInner(stSelPattern(rsel),rsel.color,metal)}</pattern>`);
      rows+=`<rect x="${rz.x}" y="${rz.y}" width="${rz.w}" height="${rz.h}" fill="${esc(rsel.color)}" opacity=".22"/>
       <rect x="${rz.x}" y="${rz.y}" width="${rz.w}" height="${rz.h}" fill="url(#${rpid})"/>`;
     }
    }else{
     rows+=`<rect x="${rz.x+2}" y="${rz.y+2}" width="${rz.w-4}" height="${rz.h-4}" fill="rgba(255,255,255,.045)"
      stroke="${labelFill}" stroke-opacity=".4" stroke-dasharray="5 5"/>`;
     if(!opts.interactive)
      rows+=`<text x="${z.x+z.w/2}" y="${rz.y+rh/2+4}" text-anchor="middle" font-size="12"
       letter-spacing="2" fill="${labelFill}" font-family="Jost,sans-serif">${i+1}</text>`;
    }
    rows+=`<rect x="${z.x}" y="${rz.y}" width="${z.w}" height="2.2" fill="${metal}" opacity=".85"/>
     <rect x="${z.x}" y="${rz.y+3.4}" width="${z.w}" height="1.2" fill="rgba(0,0,0,.35)"/>`;
    if(opts.interactive&&opts.selectedZone==='badan'){
     const activeRow=opts.selectedRow===i;
     rows+=`<g pointer-events="none"><circle cx="${z.x+17}" cy="${rz.y+rh/2}" r="11"
       fill="${activeRow?'#c9a84c':'rgba(17,17,16,.78)'}" stroke="#fff" stroke-width="1.6"/>
      <text x="${z.x+17}" y="${rz.y+rh/2+4}" text-anchor="middle" font-size="11.5" font-weight="600"
       fill="#fff" font-family="Jost,sans-serif">${i+1}</text></g>
      ${activeRow?`<rect x="${z.x+2}" y="${rz.y+2}" width="${z.w-4}" height="${rh-4}" fill="none"
       stroke="#c9a84c" stroke-width="3.4" stroke-dasharray="8 5" pointer-events="none"/>`:''}`;
    }
    if(opts.interactive)
     rows+=`<rect class="st-zone-hit st-row-hit" data-st-row="${i}" x="${rz.x}" y="${rz.y}"
      width="${rz.w}" height="${rz.h}" fill="transparent" tabindex="0" role="button"
      aria-label="${ST_T('Deret badan','Body row')} ${i+1}"><title>${ST_T('Deret','Row')} ${i+1}</title></rect>`;
   }
   return rows;
  }
  // Badan kain tabur: motif bertabur di atas warna dasar.
  if(design.type==='tabur'){
   defs.push(`<pattern id="${pid}" width="134" height="145" patternUnits="userSpaceOnUse">
     <g transform="translate(39 44)">${stPatternInner(pattern,sel.color,metal)}</g>
     <circle cx="10" cy="12" r="3" fill="${metal}"/><circle cx="124" cy="133" r="3" fill="${metal}"/>
     <circle cx="124" cy="12" r="2" fill="${esc(sel.color)}"/><circle cx="10" cy="133" r="2" fill="${esc(sel.color)}"/></pattern>`);
   return `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid})"/>`;
  }
  if(pattern==='balapak-pandai-sikek')
   return stBalapakBody(z,sel,metal,design.base_color,defs,pid);
  defs.push(`<pattern id="${pid}" width="112" height="112" patternUnits="userSpaceOnUse"
    patternTransform="scale(1.2)">${stPatternInner(pattern,sel.color,metal)}</pattern>`,
   `<pattern id="${pid}-b" width="112" height="112" x="67" patternUnits="userSpaceOnUse"
    patternTransform="scale(1.2)">${stPatternInner(pattern,metal,sel.color)}</pattern>`);
  let bands='';const rows=5,bh=z.h/rows;
  for(let i=0;i<rows;i++){
   const y=z.y+i*bh;
   bands+=`<rect x="${z.x}" y="${y}" width="${z.w}" height="${bh}" fill="${esc(sel.color)}" opacity="${i%2?.28:.16}"/>
    <rect x="${z.x}" y="${y}" width="${z.w}" height="${bh}" fill="url(#${pid}${i%2?'-b':''})"/>
    <rect x="${z.x}" y="${y}" width="${z.w}" height="4" fill="${metal}"/>
    <rect x="${z.x}" y="${y+8}" width="${z.w}" height="2" fill="${esc(sel.color)}"/>
    <rect x="${z.x}" y="${y+bh-6}" width="${z.w}" height="2" fill="${metal}"/>`;
  }
  return bands;
 };
 const zoneEls=ST_ZONES.map(z=>{
  const selected=opts.interactive&&opts.selectedZone===z.key;
  const changed=opts.changedZone===z.key;
  return `<g class="st-zone-g${changed?' st-zone-changed':''}">${zoneInner(z)}
   ${selected?`<rect x="${z.x+2}" y="${z.y+2}" width="${z.w-4}" height="${z.h-4}" fill="rgba(201,168,76,.13)" pointer-events="none"/>`:''}
   <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none"
    stroke="${selected?'#c9a84c':'rgba(0,0,0,.35)'}" stroke-width="${selected?5:1}" ${selected?'stroke-dasharray="11 7"':''}/>
   ${opts.interactive&&!(z.key==='badan'&&design.type==='balapak'&&Array.isArray(design.body_rows))
     ?`<rect class="st-zone-hit" data-st-zone="${z.key}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}"
     fill="transparent" tabindex="0" role="button" aria-label="${esc(ST_ZONE_LABEL(z.key))}"><title>${esc(ST_ZONE_LABEL(z.key))}</title></rect>`:''}
  </g>`;
 }).join('');
 let fringe='';for(let x=8;x<640;x+=14)fringe+=`<path d="M${x} 920 v20" stroke="${metal}" stroke-width="2.4"/>`;
 return `<svg class="st-cloth" viewBox="0 0 640 946" role="img"
   aria-label="${ST_T('Kain songket hasil rancangan','Designed songket cloth')}">
  <defs>${defs.join('')}</defs>
  <rect x="0" y="0" width="640" height="920" fill="${esc(design.base_color)}"/>
  ${zoneEls}
  <rect x="0" y="0" width="640" height="920" fill="url(#${uid}-weave)" pointer-events="none"/>
  <rect x="0" y="0" width="640" height="920" fill="url(#${uid}-fold)" pointer-events="none"/>
  <rect x="0" y="0" width="640" height="920" fill="url(#${uid}-sheen)" pointer-events="none"/>
  <rect x="1" y="1" width="638" height="918" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="2" pointer-events="none"/>
  ${fringe}</svg>`;
}
function designClothSVGLegacy(design,opts={}){
 const uid='st'+(++stUid),makau=ST_MAKAU[design.makau]?design.makau:'gold';
 const defs=stClothDefs(uid,makau);
 const zoneEls=ST_LEGACY_ZONES.map(z=>{
  const sel=design.zones?design.zones[z.key]:null;
  const labelFill=stLuminance(design.base_color)>.55?'rgba(20,16,10,.75)':'rgba(255,248,230,.85)';
  let inner='';
  if(sel&&stSelTexture(sel)){
   inner=stTextureZone(z,sel,design,defs,uid+'-'+z.key,uid);
  }else if(sel){
   const pid=uid+'-'+z.key;
   defs.push(`<pattern id="${pid}" width="${z.tile}" height="${z.tile}" patternUnits="userSpaceOnUse"
     patternTransform="scale(${z.tile/56})">${stPatternInner(stSelPattern(sel),sel.color,`url(#${uid}-metal)`)}</pattern>`);
   inner=`<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid})"/>`;
  }else{
   inner=`<rect x="${z.x+3}" y="${z.y+3}" width="${z.w-6}" height="${z.h-6}" fill="rgba(255,255,255,.045)"
     stroke="${labelFill}" stroke-opacity=".45" stroke-dasharray="5 5"/>`;
   if(z.w>90&&z.h>40)inner+=`<text x="${z.x+z.w/2}" y="${z.y+z.h/2+4}" text-anchor="middle"
     font-size="15" letter-spacing="3" fill="${labelFill}" font-family="Jost,sans-serif">${esc(ST_T(z.id,z.en).toUpperCase())}</text>`;
  }
  return `<g>${inner}<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none"
   stroke="rgba(0,0,0,.35)" stroke-width="1"/></g>`;
 }).join('');
 let fringe='';for(let x=8;x<640;x+=14)fringe+=`<path d="M${x} 900 v20" stroke="url(#${uid}-metal)" stroke-width="2.4"/>`;
 return `<svg class="st-cloth" viewBox="0 0 640 926" role="img"
   aria-label="${ST_T('Kain songket desain lama','Legacy design songket cloth')}">
  <defs>${defs.join('')}</defs>
  <rect x="0" y="0" width="640" height="900" fill="${esc(design.base_color)}"/>
  ${zoneEls}
  <rect x="0" y="0" width="640" height="900" fill="url(#${uid}-weave)" pointer-events="none"/>
  <rect x="0" y="0" width="640" height="900" fill="url(#${uid}-fold)" pointer-events="none"/>
  <rect x="0" y="0" width="640" height="900" fill="url(#${uid}-sheen)" pointer-events="none"/>
  ${fringe}</svg>`;
}
function stSwatchSVG(motif,makau,color){
 const uid='sw'+(++stUid);
 const tex=stMotifTexture(motif);
 if(tex){
  const f=makau==='silver'?'saturate(.12) brightness(1.08)':makau==='tembaga'?'hue-rotate(-16deg) saturate(1.18)':'saturate(1.04)';
  return `<svg class="st-swatch" viewBox="0 0 56 56" aria-hidden="true">
   <image href="${esc(tex.src)}" width="56" height="56" preserveAspectRatio="xMidYMid slice" style="filter:${f}"/>
   <rect width="56" height="56" fill="${esc(color||'#a83232')}" opacity=".13" style="mix-blend-mode:multiply"/></svg>`;
 }
 return `<svg class="st-swatch" viewBox="0 0 56 56" aria-hidden="true"><defs>
  <linearGradient id="${uid}-m" x1="0" y1="0" x2="1" y2="1">${stMetalStops(makau)}</linearGradient></defs>
  <rect width="56" height="56" fill="#241c15"/>${stPatternInner(motif.pattern_key,color||'#a83232',`url(#${uid}-m)`)}</svg>`;
}
function designSummaryHTML(design){
 const legacy=stIsLegacy(design);
 const zoneList=legacy?ST_LEGACY_ZONES:ST_ZONES;
 const selName=sel=>{const m=sel?stMotif(sel.motif_id):null;
  return sel?(sel.motif_name||(m?m.name:'Motif')):ST_T('— kosong —','— empty —')};
 const selRow=(label,sel)=>`<div class="row"><span>${esc(label)}</span>
   <b>${sel?`<span class="st-dot" style="background:${esc(sel.color)}"></span>`:''}${esc(selName(sel))}</b></div>`;
 let rows=zoneList.filter(z=>!(z.key==='badan'&&design.type==='balapak'&&Array.isArray(design.body_rows)))
  .map(z=>selRow(legacy?ST_T(z.id,z.en):ST_ZONE_LABEL(z.key),
   design.zones?design.zones[z.key]:null)).join('');
 if(design.type==='balapak'&&Array.isArray(design.body_rows)){
  rows+=`<div class="row"><span>${ST_T('Badan Balapak','Balapak Body')}</span>
   <b>${ST_CLOTH_LENGTH_CM} cm · ${ST_BODY_ROWS} ${ST_T('deret motif','motif rows')}</b></div>`
   +design.body_rows.map((sel,i)=>
    selRow(ST_T('Deret','Row')+' '+(i+1),sel)).join('');
 }
 return `<div class="summary st-summary">
  <div class="row"><span>${ST_T('Jenis kain','Cloth type')}</span>
   <b>${legacy?ST_T('Desain lama (7 zona)','Legacy design (7 zones)'):esc(design.type?ST_TYPE_LABEL(design.type):ST_T('— belum dipilih —','— not chosen yet —'))}</b></div>
  <div class="row"><span>${ST_T('Warna dasar','Base colour')}</span>
   <b><span class="st-dot" style="background:${esc(design.base_color)}"></span>${esc(design.base_color)}</b></div>
  <div class="row"><span>${ST_T('Benang makau','Makau thread')}</span>
   <b>${esc(ST_T(ST_MAKAU[design.makau].id,ST_MAKAU[design.makau].en))}</b></div>${rows}</div>`;
}
function studioProductionHTML(item,isAdmin){
 if(!item.design)return'';
 const d=item.design;
 return `<div class="st-production">
  <h3>${isAdmin?ST_T('Lembar Produksi — Desain Studio Motif','Production Sheet — Motif Studio Design')
   :ST_T('Desain Anda — Studio Motif','Your Design — Motif Studio')}</h3>
  ${d.design_name?`<p><b>${esc(d.design_name)}</b></p>`:''}
  <p>${ST_T('Jenis kain','Cloth type')}: <b>${stIsLegacy(d)
   ?ST_T('Desain lama (7 zona)','Legacy design (7 zones)'):esc(ST_TYPE_LABEL(d.type))}</b>
   ${d.type==='balapak'?`· ${ST_T('panjang kain','cloth length')} <b>${ST_CLOTH_LENGTH_CM} cm</b>
   · ${ST_BODY_ROWS} ${ST_T('deret motif badan','body motif rows')}`:''}</p>
  <div class="st-production-cloth">${designClothSVG(d,{})}</div>
  ${designSummaryHTML(d)}
  ${d.price?`<p class="muted">${ST_T('Harga desain terkunci','Locked design price')}: <b>${rp(d.price)}</b>
   · ${ST_T('estimasi penenunan','weaving estimate')} ${d.days} ${ST_T('hari','days')}</p>`:''}
 </div>`;
}

/* ---------- halaman Studio ---------- */
async function renderStudio(params){
 params=params||new URLSearchParams();
 app.innerHTML=`<section class="page st-page">
  <div class="st-head"><div><span class="eyebrow dark">Studio Motif Meri</span>
   <h1>${ST_T('Rancang Songket Anda','Design Your Songket')}</h1></div>
   <p class="muted st-lead">${ST_T(
    'Ketuk penanda area pada kain, lalu pilih motifnya — hasilnya langsung terlihat.',
    'Tap an area marker on the cloth, then pick its motif — the result shows instantly.')}</p></div>
  <div id="stRoot"><p class="muted">${ST_T('Memuat studio…','Loading the studio…')}</p></div></section>`;
 try{
  if(!stData)stData=await api('/api/studio');
 }catch(x){$('#stRoot').innerHTML='<p class="muted">'+esc(x.message)+'</p>';return}
 if(!stDesign)stLoadDraft();
 const share=params.get('share');
 if(share){
  try{const d=await api('/api/studio/shared/'+encodeURIComponent(share));
   if(d.design){stDesign=stNormalizeDesign(d.design);stSavedId=null;stName=d.name||'';stSaveDraft();
    toast(ST_T('Desain bersama dimuat — Anda bisa mengubah dan menyimpannya sebagai desain Anda.',
     'Shared design loaded — you can change it and save it as your own.'))}}
  catch(x){toast(x.message)}
 }
 const root=$('#stRoot');if(!root)return;
 root.innerHTML=`
 <div class="st-types" id="stTypes" role="group" aria-label="${ST_T('Jenis kain','Cloth type')}"></div>
 <div class="st-layout">
  <div class="st-stage">
   <div class="st-cloth-scroll" id="stClothScroll">
    <div class="st-cloth-frame" id="stClothFrame">
     <div id="stCloth"></div>
     <div class="st-markers" id="stMarkers"></div>
    </div>
   </div>
   <span class="st-filled-pill" id="stFilled"></span>
   <span class="st-zoom">
    <button type="button" id="stZoomOut" aria-label="Zoom out">−</button>
    <button type="button" id="stZoomIn" aria-label="Zoom in">+</button>
   </span>
   <span class="st-hint">${ST_T('Ketuk penanda area pada kain','Tap an area marker on the cloth')}</span>
  </div>
  <div class="st-sheet">
   <div class="st-sheet-grip" aria-hidden="true"></div>
   <div class="st-tabs" role="tablist">
    ${[['motif',ST_T('Motif','Motif')],['warna',ST_T('Warna','Colour')],
       ['makau',ST_T('Makau','Makau')],['lainnya',ST_T('Lainnya','More')]].map(([k,label])=>`
     <button type="button" role="tab" class="st-tab" data-st-tabbtn="${k}">${label}</button>`).join('')}
   </div>
   <div class="st-tabpanels">
    <div class="st-tabpanel" data-st-panel="motif">
     <div class="st-zone-tabs" id="stZoneTabs"></div>
     <div id="stMotifPicker"></div>
    </div>
    <div class="st-tabpanel" data-st-panel="warna">
     <div class="st-color-row"><span>${ST_T('Warna dasar','Base colour')}</span>
      <div class="st-swatches" id="stBaseColors"></div></div>
     <div class="st-color-row"><span>${ST_T('Warna motif','Motif colour')}</span>
      <div class="st-swatches" id="stMotifColors"></div></div>
     <button type="button" class="btn outline small st-wide-btn" id="stSameColor">${ST_T('Samakan Warna Semua Motif','Apply Colour to All Motifs')}</button>
    </div>
    <div class="st-tabpanel" data-st-panel="makau">
     <p class="st-panel-note">${ST_T('Benang makau silver, gold, atau tembaga.','Silver, gold, or copper makau thread.')}</p>
     <div class="st-makau" id="stMakau"></div>
    </div>
    <div class="st-tabpanel" data-st-panel="lainnya">
     <div class="st-action-grid">
      <button type="button" class="btn outline small" id="stSameTumpal">${ST_T('Samakan Tumpal Bawah = Atas','Match Bottom Tumpal = Top')}</button>
      <button type="button" class="btn outline small" id="stSameTepi">${ST_T('Samakan Tepi Kanan = Kiri','Match Right Border = Left')}</button>
      <button type="button" class="btn outline small" id="stClearZone">${ST_T('Kosongkan Area Ini','Clear This Area')}</button>
      <button type="button" class="btn outline small" id="stRandom">${ST_T('Acak Kombinasi Serasi','Random Harmonious Mix')}</button>
      <button type="button" class="btn outline small" id="stClearAll">${ST_T('Mulai dari Kain Kosong','Start from Empty Cloth')}</button>
     </div>
     <label class="st-name-label">${ST_T('Nama desain','Design name')}
      <input class="field" id="stNameInput" maxlength="80" placeholder="${ST_T('Mis. Songket untuk Ibu','E.g. Songket for Mother')}" value="${esc(stName)}"></label>
     <div id="stMyDesigns"></div>
     <details class="st-details"><summary>${ST_T('Rincian desain & harga','Design & price details')}</summary>
      <div id="stSummary"></div><div id="stPrice"></div>
      <p class="muted st-note">${ST_T('Motif bertanda Foto Asli memakai tekstur foto songket asli Meri Songket. Harga bertanda contoh akan diganti harga asli; harga final dihitung server saat checkout.',
       'Motifs marked Real Photo use texture from real Meri Songket cloth photos. Example prices will be replaced with real prices; the final price is calculated by the server at checkout.')}</p>
     </details>
    </div>
   </div>
  </div>
 </div>
 <div class="st-stickybar" id="stStickyBar">
  <div class="st-sticky-price"><b id="stBarPrice"></b><small id="stBarMeta"></small></div>
  <button type="button" class="btn outline small st-bar-btn" id="stSave">${ST_T('Simpan','Save')}</button>
  <button type="button" class="btn outline small st-bar-btn" id="stShare">${ST_T('Bagi','Share')}</button>
  <button type="button" class="btn gold st-bar-po" id="stPo">${ST_T('PO — DP Bebas','Pre-Order')}</button>
 </div>`;
 stTab='motif';stDraw();stWire();stLoadMyDesigns();
}
/* Posisi penanda area di atas kain (% dari bingkai kain 640x946). */
const ST_MARKERS={
 tumpal_atas:{x:50,y:10.5},tumpal_bawah:{x:50,y:89.5},
 tepi_kiri:{x:7,y:50,side:'left'},tepi_kanan:{x:93,y:50,side:'right'},
 badan:{x:50,y:48}};
const ST_SHORT_LABEL=k=>({
 tumpal_atas:ST_T('Tumpal Atas','Top Tumpal'),tumpal_bawah:ST_T('Tumpal Bawah','Bottom Tumpal'),
 tepi_kiri:ST_T('Tepi Kiri','Left Border'),tepi_kanan:ST_T('Tepi Kanan','Right Border'),
 badan:ST_T('Badan 11 Deret','Body · 11 Rows')}[k]||ST_ZONE_LABEL(k));
function stPickZone(key){stZone=key;stTab='motif';stDraw()}
function stDraw(changedZone){
 const cloth=$('#stCloth');if(!cloth)return;
 /* Pertahankan posisi geser baris motif/chip agar tidak melompat. */
 const motifScroll=($('.st-motif-row')||{}).scrollLeft||0;
 const chipScroll=($('.st-zone-tabs')||{}).scrollLeft||0;
 const typesEl=$('#stTypes');
 if(typesEl){
  typesEl.innerHTML=ST_TYPES.map(t=>`
   <button type="button" class="st-type${stDesign.type===t.key?' active':''}" data-st-type="${t.key}"
    aria-pressed="${stDesign.type===t.key}">
    <b>${esc(ST_T(t.id,t.en))}</b>
    <small>${t.key==='balapak'
     ?ST_T('180 cm · 11 deret motif badan','180 cm · 11 body motif rows')
     :ST_T('Motif bertabur di badan kain','Motifs scattered on the body')}</small></button>`).join('');
  typesEl.querySelectorAll('[data-st-type]').forEach(b=>b.onclick=()=>{
   const next=b.dataset.stType;
   if(stDesign.type===next)return;
   const hadBody=stDesign.type==='balapak'?stRowsFilled(stDesign)>0:!!stDesign.zones.badan;
   if(stDesign.type&&hadBody&&!confirm(ST_T(
    'Mengganti jenis kain akan mengosongkan motif badan yang sudah dipilih, karena balapak penuh dan motif tabur tidak bisa digabungkan. Lanjutkan?',
    'Switching cloth type will clear the chosen body motif, because full balapak and scattered motifs cannot be combined. Continue?')))return;
   stDesign.type=next;stDesign.zones.badan=null;
   stDesign.body_rows=next==='balapak'?Array(ST_BODY_ROWS).fill(null):[];
   stRow=0;stZone='badan';stTab='motif';stSaveDraft();stDraw('badan');
   toast(hadBody?ST_T('Jenis diganti dan motif badan dikosongkan. Silakan pilih motif badan yang sesuai jenis baru.',
     'Type switched and the body motif was cleared. Please choose a body motif for the new type.')
    :ST_T('Jenis kain dipilih. Ketuk penanda area pada kain.','Cloth type chosen. Tap an area marker on the cloth.'));
  });
 }
 cloth.innerHTML=designClothSVG(stDesign,{interactive:true,selectedZone:stZone,selectedRow:stRow,changedZone});
 const frame=$('#stClothFrame');
 if(frame)frame.style.setProperty('--st-zoom',stZoom);
 cloth.querySelectorAll('[data-st-zone]').forEach(r=>{
  const pick=()=>stPickZone(r.dataset.stZone);
  r.addEventListener('click',pick);
  r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}});
 });
 cloth.querySelectorAll('[data-st-row]').forEach(r=>{
  const pick=()=>{stZone='badan';stRow=Number(r.dataset.stRow);stTab='motif';stDraw()};
  r.addEventListener('click',pick);
  r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}});
 });
 /* Penanda area melayang di atas foto/tekstur kain. */
 const markers=$('#stMarkers');
 if(markers){
  markers.innerHTML=ST_ZONES.map(z=>{
   const pos=ST_MARKERS[z.key],active=stZone===z.key;
   const filled=z.key==='badan'&&stDesign.type==='balapak'
    ?stRowsFilled(stDesign)===ST_BODY_ROWS:!!stDesign.zones[z.key];
   const label=z.key==='badan'&&stDesign.type==='balapak'
    ?ST_T(`Badan ${stRowsFilled(stDesign)}/${ST_BODY_ROWS}`,`Body ${stRowsFilled(stDesign)}/${ST_BODY_ROWS}`)
    :ST_SHORT_LABEL(z.key);
   return `<button type="button" class="st-marker${pos.side?' side '+pos.side:''}${filled?' filled':' empty'}${active?' active':''}"
    style="left:${pos.x}%;top:${pos.y}%" data-st-marker="${z.key}"
    aria-label="${esc(ST_ZONE_LABEL(z.key))}${filled?'':ST_T(' (kosong)',' (empty)')}" aria-pressed="${active}">
    <span class="st-marker-dot" aria-hidden="true">${filled?'✓':'+'}</span>
    <span class="st-marker-label">${esc(label)}</span></button>`;
  }).join('');
  markers.querySelectorAll('[data-st-marker]').forEach(b=>b.onclick=()=>stPickZone(b.dataset.stMarker));
 }
 $('#stFilled').textContent=stDesign.type==='balapak'
  ?ST_T(`${stFilled(stDesign)}/${stTotalParts(stDesign)} bagian · ${ST_CLOTH_LENGTH_CM} cm`,
        `${stFilled(stDesign)}/${stTotalParts(stDesign)} parts · ${ST_CLOTH_LENGTH_CM} cm`)
  :ST_T(`${stFilled(stDesign)}/5 area terisi`,`${stFilled(stDesign)}/5 areas filled`);
 /* Tab lembar pilihan. */
 document.querySelectorAll('[data-st-tabbtn]').forEach(b=>{
  const active=b.dataset.stTabbtn===stTab;
  b.classList.toggle('active',active);b.setAttribute('aria-selected',active);
 });
 document.querySelectorAll('[data-st-panel]').forEach(el=>{
  el.classList.toggle('active',el.dataset.stPanel===stTab);
 });
 $('#stZoneTabs').innerHTML=ST_ZONES.map(z=>{
   const filled=z.key==='badan'&&stDesign.type==='balapak'
    ?stRowsFilled(stDesign)===ST_BODY_ROWS:!!stDesign.zones[z.key];
   const label=z.key==='badan'&&stDesign.type==='balapak'
    ?ST_T(`Badan ${stRowsFilled(stDesign)}/${ST_BODY_ROWS}`,`Body ${stRowsFilled(stDesign)}/${ST_BODY_ROWS}`)
    :ST_SHORT_LABEL(z.key);
   return `<button type="button"
   class="st-zone-tab${stZone===z.key?' active':''}${filled?' filled':''}"
   data-st-tab="${z.key}"><span aria-hidden="true">${filled?'✓':'+'}</span> ${esc(label)}</button>`}).join('');
 document.querySelectorAll('[data-st-tab]').forEach(b=>b.onclick=()=>stPickZone(b.dataset.stTab));
 const purpose=stZonePurpose(stZone,stDesign.type);
 const isBodyRows=stZone==='badan'&&stDesign.type==='balapak';
 const allowed=(purpose?stData.motifs.filter(m=>(m.purposes||m.zones).includes(purpose)) :[])
  .filter(m=>!ST_HIDDEN_PICKER_PATTERNS.includes(m.pattern_key));
 const current=isBodyRows?stDesign.body_rows[stRow]:stDesign.zones[stZone];
 const rowList=isBodyRows?`
  <div class="st-body-head">
   <p class="st-picker-label">${ST_T('Badan Balapak','Balapak Body')} · ${ST_CLOTH_LENGTH_CM} cm ·
    ${ST_BODY_ROWS} ${ST_T('deret motif','motif rows')} · <b>${stRowsFilled(stDesign)}/${ST_BODY_ROWS}</b>
    ${ST_T('terisi','filled')}</p>
   <p class="st-panel-note st-body-note">${ST_T(
    'Ketuk nomor deret pada kain atau daftar ini, lalu ketuk motifnya. Motif boleh diulang berbeda-beda, atau satu motif untuk semua deret.',
    'Tap a row number on the cloth or in this list, then tap a motif. Rows may repeat different motifs, or use one motif for every row.')}</p>
   <div class="st-body-actions">
    <button type="button" class="btn outline small" id="stOneMotifAll">${ST_T('Pakai 1 Motif untuk Semua Deret','Use 1 Motif for All Rows')}</button>
    <button type="button" class="btn outline small" id="stRepeatPattern">${ST_T('Ulangi Pola','Repeat Pattern')}</button>
   </div>
  </div>
  <div class="st-row-list" role="listbox" aria-label="${ST_T('Deret motif badan','Body motif rows')}">
   ${stDesign.body_rows.map((sel,i)=>{
    const m=sel?stMotif(sel.motif_id):null;
    return `<button type="button" role="option" aria-selected="${stRow===i}"
     class="st-row-item${stRow===i?' active':''}${sel?' filled':' empty'}" data-st-rowitem="${i}">
     <span class="st-row-num">${i+1}</span>
     <span class="st-row-thumb">${m?stSwatchSVG(m,stDesign.makau,sel.color)
      :'<span class="st-row-empty-thumb">+</span>'}</span>
     <span class="st-row-name">${esc(sel?(sel.motif_name||(m?m.name:'Motif')):ST_T('Kosong','Empty'))}</span>
     ${sel?'<span class="st-row-check">✓</span>':''}</button>`}).join('')}
  </div>`:'';
 $('#stMotifPicker').innerHTML=rowList+(!purpose
  ?`<p class="st-panel-note">${ST_T('Pilih jenis kain dulu di atas — balapak penuh tidak bisa digabungkan dengan motif tabur.',
     'Choose the cloth type above first — full balapak cannot be combined with scattered motifs.')}</p>`
  :`<p class="st-picker-label">${ST_T('Motif untuk','Motifs for')} <b>${isBodyRows
     ?ST_T('Deret','Row')+' '+(stRow+1):esc(ST_ZONE_LABEL(stZone))}</b></p>`)
  +`<div class="st-motif-row">${allowed.map(m=>`
   <button type="button" class="st-motif${current&&current.motif_id===m.id?' active':''}" data-st-motif="${m.id}"
    title="${esc(m.name)} · ${esc(ST_T(ST_COMPLEXITY[m.complexity][0],ST_COMPLEXITY[m.complexity][1]))}">
    ${stSwatchSVG(m,stDesign.makau,current&&current.motif_id===m.id?current.color:stColor)}
    <b>${esc(m.name)}</b>
    <small>${isBodyRows
     ?`+${rp(Math.round(m.price_add/ST_BODY_ROWS))} / ${ST_T('deret','row')}`
     :`+${rp(m.price_add)} · +${m.days_add} ${ST_T('hari','days')}`}</small>
    ${stMotifTexture(m)?`<span class="st-chip">${ST_T('Foto Asli','Real Photo')}</span>`:''}${m.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}
   </button>`).join('')||(purpose?`<p class="st-panel-note">${ST_T('Belum ada motif untuk area ini.','No motifs for this area yet.')}</p>`:'')}</div>`;
 document.querySelectorAll('[data-st-rowitem]').forEach(b=>b.onclick=()=>{
  stRow=Number(b.dataset.stRowitem);stDraw();
 });
 const oneBtn=$('#stOneMotifAll');
 if(oneBtn)oneBtn.onclick=()=>{
  const sel=stDesign.body_rows[stRow]||stLastBodyMotif;
  if(!sel)return toast(ST_T('Pilih motif untuk satu deret dulu, lalu pakai untuk semua deret.',
   'Choose a motif for one row first, then apply it to all rows.'));
  stDesign.body_rows=Array.from({length:ST_BODY_ROWS},()=>stClone(sel));
  stSaveDraft();stDraw('badan');
  toast(ST_T('Satu motif dipakai untuk semua 11 deret.','One motif applied to all 11 rows.'));
 };
 const repeatBtn=$('#stRepeatPattern');
 if(repeatBtn)repeatBtn.onclick=()=>{
  const filled=stDesign.body_rows.filter(Boolean);
  if(!filled.length)return toast(ST_T('Isi deret pertama dulu, lalu ulangi polanya.',
   'Fill the first rows first, then repeat the pattern.'));
  /* Pola = deret terisi berurutan dari deret 1; bila deret 1 kosong,
     pakai motif terisi yang ada sebagai pola. */
  let pattern=[];
  for(const sel of stDesign.body_rows){if(!sel)break;pattern.push(sel)}
  if(!pattern.length)pattern=filled;
  stDesign.body_rows=Array.from({length:ST_BODY_ROWS},
   (_,i)=>stClone(pattern[i%pattern.length]));
  stSaveDraft();stDraw('badan');
  toast(ST_T(`Pola ${pattern.length} motif diulang sampai 11 deret.`,
   `${pattern.length}-motif pattern repeated across 11 rows.`));
 };
 document.querySelectorAll('[data-st-motif]').forEach(b=>b.onclick=()=>{
  const sel={motif_id:Number(b.dataset.stMotif),color:stColor};
  if(isBodyRows){
   stDesign.body_rows[stRow]=sel;stLastBodyMotif=stClone(sel);
   const nextEmpty=stDesign.body_rows.findIndex((r,i)=>i>stRow&&!r);
   if(nextEmpty>=0)stRow=nextEmpty;
   else if(stRow<ST_BODY_ROWS-1)stRow++;
  }else stDesign.zones[stZone]=sel;
  stSaveDraft();stDraw(stZone);
 });
 const row=$('.st-motif-row');if(row)row.scrollLeft=motifScroll;
 const chips=$('.st-zone-tabs');if(chips)chips.scrollLeft=chipScroll;
 const swatchRow=(el,colors,currentVal,onPick)=>{
  el.innerHTML=colors.map(c=>`<button type="button" class="st-color${currentVal===c?' active':''}"
    data-st-color="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')
   +`<label class="st-color-custom" title="${ST_T('Warna lain','Custom colour')}">
     <input type="color" value="${esc(currentVal)}"></label>`;
  el.querySelectorAll('[data-st-color]').forEach(b=>b.onclick=()=>onPick(b.dataset.stColor));
  el.querySelector('input[type=color]').oninput=e=>onPick(e.target.value);
 };
 swatchRow($('#stBaseColors'),ST_BASE_COLORS,stDesign.base_color,c=>{
  stDesign.base_color=c;stSaveDraft();stDraw()});
 swatchRow($('#stMotifColors'),ST_MOTIF_COLORS,current?current.color:stColor,c=>{
  stColor=c;
  if(isBodyRows){if(stDesign.body_rows[stRow])stDesign.body_rows[stRow].color=c}
  else if(stDesign.zones[stZone])stDesign.zones[stZone].color=c;
  stSaveDraft();stDraw(stZone)});
 $('#stMakau').innerHTML=Object.keys(ST_MAKAU).map(k=>`
  <button type="button" class="st-makau-btn${stDesign.makau===k?' active':''}" data-st-makau="${k}">
   <span class="st-makau-swatch" style="background:linear-gradient(120deg,${ST_MAKAU[k].stops.join(',')})"></span>
   ${esc(ST_T(ST_MAKAU[k].id,ST_MAKAU[k].en))}<small>+${rp(stData.pricing.makau[k])}</small>
  </button>`).join('');
 document.querySelectorAll('[data-st-makau]').forEach(b=>b.onclick=()=>{
  stDesign.makau=b.dataset.stMakau;stSaveDraft();stDraw()});
 $('#stSummary').innerHTML=designSummaryHTML(stDesign);
 const q=stCalc(stDesign);
 $('#stPrice').innerHTML=`<div class="summary">
  <div class="row"><span>${ST_T('Harga dasar kain','Base cloth price')}</span><span>${rp(q.breakdown.base_price)}</span></div>
  <div class="row"><span>${stDesign.type==='balapak'?ST_T('Motif tumpal, tepi & 11 deret badan','Tumpal, border & 11 body rows'):ST_T('Motif 5 area','Motifs in 5 areas')}</span><span>${rp(q.breakdown.motif_total)}</span></div>
  <div class="row"><span>${ST_T('Benang makau','Makau thread')} ${esc(ST_T(ST_MAKAU[stDesign.makau].id,ST_MAKAU[stDesign.makau].en))}</span><span>${rp(q.breakdown.makau_price)}</span></div>
  <div class="row total"><span>${ST_T('Total PO (harga contoh)','Pre-order total (example price)')}</span><span>${rp(q.price)}</span></div>
  <div class="row"><span>${ST_T('Estimasi penenunan','Weaving estimate')}</span><b>±${q.days} ${ST_T('hari','days')}</b></div></div>`;
 const barPrice=$('#stBarPrice'),barMeta=$('#stBarMeta');
 if(barPrice)barPrice.textContent=rp(q.price);
 if(barMeta)barMeta.textContent=`±${q.days} ${ST_T('hari','days')} · ${stFilled(stDesign)}/${stTotalParts(stDesign)} ${ST_T('bagian','parts')}`;
}
function stWire(){
 document.querySelectorAll('[data-st-tabbtn]').forEach(b=>b.onclick=()=>{
  stTab=b.dataset.stTabbtn;stDraw();
 });
 const bar=$('#stStickyBar'),page=$('.st-page');
 if(bar&&page&&'IntersectionObserver' in window){
  new IntersectionObserver(es=>es.forEach(e=>
   bar.classList.toggle('st-bar-hidden',!e.isIntersecting)),{threshold:0}).observe(page);
 }
 $('#stSameTumpal').onclick=()=>{
  if(!stDesign.zones.tumpal_atas)return toast(ST_T('Pilih motif tumpal atas dulu.','Choose the top tumpal motif first.'));
  stDesign.zones.tumpal_bawah=stClone(stDesign.zones.tumpal_atas);
  stSaveDraft();stDraw('tumpal_bawah');
  toast(ST_T('Tumpal bawah disamakan dengan tumpal atas.','Bottom tumpal matched to the top.'))};
 $('#stSameTepi').onclick=()=>{
  if(!stDesign.zones.tepi_kiri)return toast(ST_T('Pilih motif tepi kiri dulu.','Choose the left border motif first.'));
  stDesign.zones.tepi_kanan=stClone(stDesign.zones.tepi_kiri);
  stSaveDraft();stDraw('tepi_kanan');
  toast(ST_T('Tepi kanan disamakan dengan tepi kiri.','Right border matched to the left.'))};
 $('#stClearZone').onclick=()=>{
  if(stZone==='badan'&&stDesign.type==='balapak')stDesign.body_rows[stRow]=null;
  else stDesign.zones[stZone]=null;
  stSaveDraft();stDraw(stZone)};
 $('#stClearAll').onclick=()=>{const keep={type:stDesign.type,base_color:stDesign.base_color,makau:stDesign.makau};
  stDesign=Object.assign(stEmptyDesign(),keep);
  if(stDesign.type==='tabur')stDesign.body_rows=[];
  stRow=0;stSavedId=null;stSaveDraft();stDraw()};
 $('#stSameColor').onclick=()=>{ST_ZONES.forEach(z=>{
   if(stDesign.zones[z.key])stDesign.zones[z.key].color=stColor});
  stBodyRows(stDesign).forEach(sel=>{if(sel)sel.color=stColor});
  stSaveDraft();stDraw();toast(ST_T('Warna semua motif disamakan.','All motif colours matched.'))};
 $('#stRandom').onclick=()=>{
  if(!stDesign.type)return toast(ST_T('Pilih jenis kain dulu di atas kain.','Choose the cloth type above the cloth first.'))
  const palettes=[
   {base:'#1a1512',colors:['#7a1f1f','#a83232','#c9a84c'],makau:'gold'},
   {base:'#16233f',colors:['#2e4a7a','#5b7fb8','#e8ddc8'],makau:'silver'},
   {base:'#123524',colors:['#1f5c3d','#c9a84c','#e8ddc8'],makau:'gold'},
   {base:'#4a0f14',colors:['#8c2b2b','#c25e2e','#c9a84c'],makau:'tembaga'},
   {base:'#2d1b3d',colors:['#6b2d5b','#a83232','#e8ddc8'],makau:'silver'}];
  const p=palettes[Math.floor(Math.random()*palettes.length)];
  stDesign.base_color=p.base;stDesign.makau=p.makau;stSavedId=null;
  const pickMotif=purpose=>{
   const allowed=stData.motifs.filter(m=>(m.purposes||m.zones).includes(purpose)
    &&!ST_HIDDEN_PICKER_PATTERNS.includes(m.pattern_key));
   return allowed.length?allowed[Math.floor(Math.random()*allowed.length)]:null;
  };
  for(const z of ST_ZONES){
   if(z.key==='badan'&&stDesign.type==='balapak')continue;
   const m=pickMotif(stZonePurpose(z.key,stDesign.type));
   stDesign.zones[z.key]=m?{motif_id:m.id,
    color:p.colors[Math.floor(Math.random()*p.colors.length)]}:null;
  }
  if(stDesign.type==='balapak'){
   const pattern=[pickMotif('badan_balapak'),pickMotif('badan_balapak'),pickMotif('badan_balapak')]
    .filter(Boolean);
   stDesign.body_rows=Array.from({length:ST_BODY_ROWS},(_,i)=>{
    const m=pattern.length?pattern[i%pattern.length]:null;
    return m?{motif_id:m.id,color:p.colors[i%p.colors.length]}:null});
  }
  stTab='motif';stSaveDraft();stDraw('badan');
 };
 $('#stZoomIn').onclick=()=>{stZoom=Math.min(1.9,+(stZoom+0.25).toFixed(2));stDraw()};
 $('#stZoomOut').onclick=()=>{stZoom=Math.max(0.8,+(stZoom-0.25).toFixed(2));stDraw()};
 const needLogin=()=>{
  stName=$('#stNameInput').value.trim();stSaveDraft();
  sessionStorage.setItem('meri_redirect','#studio');
  openLoginDrawer();
  toast(ST_T('Masuk atau daftar dulu — desain Anda tetap tersimpan di halaman ini.',
   'Sign in or register first — your design stays saved on this page.'));
 };
 $('#stSave').onclick=async()=>{
  if(!user)return needLogin();
  if(user.role==='admin')return toast(ST_T('Desain tersimpan khusus customer.','Saved designs are for customers.'));
  stName=$('#stNameInput').value.trim()||ST_T('Desain Saya','My Design');
  try{
   const d=stSavedId
    ?await api('/api/studio/designs/'+stSavedId,{method:'PUT',body:JSON.stringify({name:stName,design:stDesign})})
    :await api('/api/studio/designs',{method:'POST',body:JSON.stringify({name:stName,design:stDesign})});
   stSavedId=d.design.id;stSaveDraft();
   toast(ST_T('Desain tersimpan di akun Anda.','Design saved to your account.'));
   stLoadMyDesigns(true);
  }catch(x){toast(x.message)}
 };
 $('#stShare').onclick=async()=>{
  if(!user)return needLogin();
  if(!stSavedId){toast(ST_T('Simpan desainnya dulu, lalu bagikan tautannya.','Save the design first, then share its link.'));return}
  try{
   const d=await api('/api/studio/designs/'+stSavedId+'/share',{method:'POST',body:'{}'});
   const link=location.origin+d.path;
   try{await navigator.clipboard.writeText(link);
    toast(ST_T('Tautan desain tersalin.','Design link copied.'))}
   catch(e){prompt(ST_T('Salin tautan desain ini:','Copy this design link:'),link)}
  }catch(x){toast(x.message)}
 };
 $('#stPo').onclick=async()=>{
  if(user&&user.role==='admin')
   return toast(ST_T('Admin mengelola Studio Motif dari dashboard.','Admins manage the Motif Studio from the dashboard.'));
  if(!stDesign.type)return toast(ST_T('Pilih jenis kain dulu: Balapak Penuh atau Motif Tabur.','Choose the cloth type first: Full Balapak or Scattered Motif.'))
  if(!stIsComplete(stDesign)){
   if(stDesign.type==='balapak'&&stRowsFilled(stDesign)<ST_BODY_ROWS){
    stRow=stDesign.body_rows.findIndex(r=>!r);stPickZone('badan');
    return toast(ST_T(`Isi semua ${ST_BODY_ROWS} deret motif badan dulu sebelum PO (${stRowsFilled(stDesign)}/${ST_BODY_ROWS} terisi).`,
     `Fill all ${ST_BODY_ROWS} body motif rows before pre-ordering (${stRowsFilled(stDesign)}/${ST_BODY_ROWS} filled).`));
   }
   const empty=ST_ZONES.find(z=>!(z.key==='badan'&&stDesign.type==='balapak')&&!stDesign.zones[z.key]);
   if(empty)stPickZone(empty.key);
   return toast(ST_T('Lengkapi tumpal atas, tumpal bawah, tepi kiri, tepi kanan, dan badan dulu sebelum PO.',
    'Complete the top tumpal, bottom tumpal, left border, right border, and body before pre-ordering.'));
  }
  stName=$('#stNameInput').value.trim()||ST_T('Desain Saya','My Design');
  stSaveDraft();
  try{
   const q=await api('/api/studio/quote',{method:'POST',
    body:JSON.stringify({design:stDesign,require_complete:true})});
   cart.push({design_key:'d'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),
    design:stClone(stDesign),design_id:stSavedId,design_name:stName,
    price:q.price,po_days:q.days,qty:1,selected:true});
   saveCart();
   toast(ST_T('Desain masuk keranjang sebagai Pre-Order. Tentukan DP bebas Anda di checkout.',
    'Design added to cart as a pre-order. Set your free-choice deposit at checkout.'));
   location.hash='#checkout';
  }catch(x){toast(x.message)}
 };
}
async function stLoadMyDesigns(force){
 const el=$('#stMyDesigns');if(!el)return;
 if(!user){el.innerHTML=`<p class="muted">${ST_T('Tamu boleh merancang. Masuk untuk menyimpan desain, membagikan tautan, dan PO.',
  'Guests may design freely. Sign in to save designs, share links, and pre-order.')}</p>`;return}
 if(user.role==='admin'){el.innerHTML='';return}
 try{
  if(force||!stMyDesigns)stMyDesigns=(await api('/api/studio/designs')).designs;
  el.innerHTML=stMyDesigns.length?`<h4>${ST_T('Desain Saya','My Designs')}</h4>
   <div class="st-my-grid">${stMyDesigns.map(d=>`
    <div class="st-my-card"><span class="st-my-cloth">${designClothSVG(d.design,{})}</span>
     <b>${esc(d.name)}</b>
     <span class="st-row-btns">
      <button type="button" class="btn outline small" data-st-open="${d.id}">${ST_T('Buka','Open')}</button>
      <button type="button" class="btn outline small" data-st-del="${d.id}">${ST_T('Hapus','Delete')}</button>
     </span></div>`).join('')}</div>`
   :`<p class="muted">${ST_T('Belum ada desain tersimpan.','No saved designs yet.')}</p>`;
  el.querySelectorAll('[data-st-open]').forEach(b=>b.onclick=()=>{
   const d=stMyDesigns.find(x=>x.id==b.dataset.stOpen);if(!d)return;
   const wasLegacy=stIsLegacy(d.design);
   stDesign=stNormalizeDesign(d.design);stRow=0;stSavedId=d.id;stName=d.name;
   if(wasLegacy)toast(ST_T('Desain lama dibuka dalam struktur baru: kepala menjadi tumpal dua ujung, pinggir menjadi tepi, dan jenis kain mengikuti badan lama.',
    'Legacy design opened in the new structure: the head became both tumpal ends, edges became borders, and the type follows the old body.'));
   $('#stNameInput').value=stName;stTab='motif';stSaveDraft();stDraw('badan');
   const stage=$('.st-stage');if(stage)stage.scrollIntoView({behavior:stReducedMotion()?'auto':'smooth',block:'start'});
  });
  el.querySelectorAll('[data-st-del]').forEach(b=>b.onclick=async()=>{
   if(!confirm(ST_T('Hapus desain ini?','Delete this design?')))return;
   try{await api('/api/studio/designs/'+b.dataset.stDel,{method:'DELETE'});
    if(stSavedId==b.dataset.stDel)stSavedId=null;
    stSaveDraft();stLoadMyDesigns(true);toast(ST_T('Desain dihapus.','Design deleted.'))}
   catch(x){toast(x.message)}
  });
 }catch(x){el.innerHTML='<p class="muted">'+esc(x.message)+'</p>'}
}

/* ---------- admin Studio Motif ---------- */
async function renderAdminStudio(body){
 const d=await api('/api/admin/studio');
 stData={motifs:d.motifs.filter(m=>m.active),templates:d.templates.filter(t=>t.active),
  pricing:d.pricing,zones:d.zones,patterns:d.patterns};
 if(!stDesign)stLoadDraft();
 const pr=d.pricing;
 body.innerHTML=`
 <div class="admin-card"><h3>${ST_T('Statistik Desain','Design Statistics')}</h3>
  <p>${ST_T('Item desain pada pesanan','Design items in orders')}: <b>${d.stats.design_items}</b>
   ${(d.stats.types||[]).map(x=>`· ${esc(x.name==='lama'?ST_T('Desain lama','Legacy'):ST_TYPE_LABEL(x.name))}: <b>${x.count}</b>`).join(' ')}</p>
  <div class="two"><div><h4>${ST_T('Motif Terlaris','Best-selling Motifs')}</h4>
   ${d.stats.top_motifs.length?d.stats.top_motifs.map(x=>`<p>${esc(x.name)} — ${x.count}×</p>`).join('')
    :`<p class="muted">${ST_T('Belum ada pesanan desain.','No design orders yet.')}</p>`}</div>
  <div><h4>${ST_T('Benang Makau Terlaris','Best-selling Makau Thread')}</h4>
   ${d.stats.top_makau.length?d.stats.top_makau.map(x=>`<p>${esc(ST_T(ST_MAKAU[x.name]?.id||x.name,ST_MAKAU[x.name]?.en||x.name))} — ${x.count}×</p>`).join('')
    :`<p class="muted">${ST_T('Belum ada pesanan desain.','No design orders yet.')}</p>`}</div></div>
 </div>
 <div class="admin-card"><h3>${ST_T('Harga Dasar & Benang Makau','Base Price & Makau Thread')}</h3>
  <form class="form" id="stPricingForm"><div class="two">
   <label>${ST_T('Harga dasar kain (Rp)','Base cloth price (Rp)')}<input class="field" name="base_price" type="number" min="0" required value="${pr.base_price}"></label>
   <label>${ST_T('Estimasi dasar (hari)','Base estimate (days)')}<input class="field" name="base_days" type="number" min="1" required value="${pr.base_days}"></label>
   <label>${ST_T('Makau silver (Rp)','Silver makau (Rp)')}<input class="field" name="makau_silver" type="number" min="0" required value="${pr.makau.silver}"></label>
   <label>${ST_T('Makau gold (Rp)','Gold makau (Rp)')}<input class="field" name="makau_gold" type="number" min="0" required value="${pr.makau.gold}"></label>
   <label>${ST_T('Makau tembaga (Rp)','Copper makau (Rp)')}<input class="field" name="makau_tembaga" type="number" min="0" required value="${pr.makau.tembaga}"></label>
   <label>${ST_T('Berat kain (gram)','Cloth weight (grams)')}<input class="field" name="weight_grams" type="number" min="1" required value="${pr.weight_grams}"></label>
  </div><button class="btn gold small">${ST_T('Simpan Harga Studio','Save Studio Prices')}</button></form>
 </div>
 <div class="admin-card"><h3>${ST_T('Perpustakaan Motif','Motif Library')}</h3>
  <p class="muted">${ST_T('Motif bertanda contoh mudah diganti: ubah nama, pola, kerumitan, tambahan harga/hari, dan peruntukannya (tumpal, tepi, badan balapak penuh, atau badan tabur), lalu hilangkan tanda contohnya. Motif badan balapak dan tabur tidak bisa digabungkan dalam satu kain.',
   'Example motifs are easy to replace: change the name, pattern, complexity, extra price/days, and purpose (tumpal, border, full balapak body, or scattered body), then clear the example mark. Balapak and scattered body motifs cannot be combined in one cloth.')}</p>
  <form class="form" id="stMotifForm"><input type="hidden" name="id">
   <div class="two">
    <label>${ST_T('Nama motif','Motif name')}<input class="field" name="name" required maxlength="80"></label>
    <label>${ST_T('Pola prosedural','Procedural pattern')}<select class="field" name="pattern_key">
     ${d.patterns.map(p=>`<option value="${p}">${p}</option>`).join('')}</select></label>
    <label>${ST_T('Tingkat kerumitan','Complexity')}<select class="field" name="complexity">
     ${Object.keys(ST_COMPLEXITY).map(k=>`<option value="${k}">${ST_T(ST_COMPLEXITY[k][0],ST_COMPLEXITY[k][1])}</option>`).join('')}</select></label>
    <label>${ST_T('Tambahan harga (Rp)','Extra price (Rp)')}<input class="field" name="price_add" type="number" min="0" required value="0"></label>
    <label>${ST_T('Tambahan hari penenunan','Extra weaving days')}<input class="field" name="days_add" type="number" min="0" required value="0"></label>
    <label>${ST_T('Urutan tampil','Display order')}<input class="field" name="sort" type="number" min="0" value="0"></label>
    <label>${ST_T('Foto motif asli (tekstur zona)','Real motif photo (zone texture)')}
     <input class="field" name="image_file" type="file" accept="image/png,image/jpeg,image/webp"></label>
    <label>${ST_T('atau URL foto motif','or motif photo URL')}
     <input class="field" name="image_url" maxlength="1000" placeholder="/img/studio/… atau https://…"></label>
   </div>
   <p class="muted">${ST_T('Foto motif yang diunggah dipakai sebagai tekstur berulang pada zona sesuai peruntukan motif, menggantikan pola prosedural. Kosongkan untuk memakai pola prosedural / tekstur foto bawaan. Foto tegak lurus dan dekat memberi hasil paling nyata.',
    'An uploaded motif photo is used as a repeating texture in zones matching the motif purpose, replacing the procedural pattern. Leave empty to use the procedural pattern / built-in photo texture. Straight-on close-up photos look most real.')}</p>
   <fieldset class="st-admin-zones"><legend>${ST_T('Peruntukan motif','Motif purpose')}</legend>
    ${ST_PURPOSES.map(z=>`<label class="check-row"><input type="checkbox" name="zone_${z.key}"> ${esc(ST_PURPOSE_LABEL(z.key))}</label>`).join('')}
   </fieldset>
   <label class="check-row"><input type="checkbox" name="active" checked> ${ST_T('Aktif','Active')}</label>
   <label class="check-row"><input type="checkbox" name="is_example"> ${ST_T('Tanda contoh','Example mark')}</label>
   <div class="st-row-btns"><button class="btn gold small">${ST_T('Simpan Motif','Save Motif')}</button>
   <button type="button" class="btn outline small" id="stMotifReset">${ST_T('Motif Baru','New Motif')}</button></div>
  </form>
  <div class="table-wrap"><table class="table"><thead><tr>
   <th>${ST_T('Motif','Motif')}</th><th>${ST_T('Kerumitan','Complexity')}</th>
   <th>+${ST_T('Harga','Price')}</th><th>+${ST_T('Hari','Days')}</th>
   <th>${ST_T('Peruntukan','Purpose')}</th><th>${ST_T('Status','Status')}</th><th></th></tr></thead>
  <tbody>${d.motifs.map(m=>`<tr>
   <td><span class="st-admin-swatch">${stSwatchSVG(m,'gold')}</span> <b>${esc(m.name)}</b>
    ${stMotifTexture(m)?`<span class="st-chip">${ST_T('Foto Asli','Real Photo')}</span>`:''}${m.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}<br><small class="muted">${esc(m.pattern_key)}${m.image_url?' · '+esc(m.image_url):''}</small></td>
   <td>${esc(ST_T(ST_COMPLEXITY[m.complexity][0],ST_COMPLEXITY[m.complexity][1]))}</td>
   <td>${rp(m.price_add)}</td><td>${m.days_add}</td>
   <td><small>${(m.purposes||m.zones).map(z=>esc(ST_PURPOSE_LABEL(z))).join(', ')}</small></td>
   <td>${m.active?ST_T('Aktif','Active'):ST_T('Nonaktif','Inactive')}</td>
   <td><button type="button" class="text-link" data-st-edit-motif="${m.id}">${ST_T('Ubah','Edit')}</button>
    ${m.active?`<button type="button" class="text-link danger-link" data-st-del-motif="${m.id}">${ST_T('Nonaktifkan','Deactivate')}</button>`:''}</td>
  </tr>`).join('')}</tbody></table></div>
 </div>
 <div class="admin-card"><h3>${ST_T('Templat Siap Pakai','Ready-Made Templates')}</h3>
  <p class="muted">${ST_T('Rancang dulu di halaman Studio Motif, lalu simpan rancangan terakhir Anda sebagai templat dari sini. Desain templat juga bisa diubah lewat JSON.',
   'Design first on the Motif Studio page, then save your latest design as a template here. Template designs can also be edited as JSON.')}</p>
  <form class="form" id="stTemplateForm"><input type="hidden" name="id">
   <div class="two">
    <label>${ST_T('Nama templat','Template name')}<input class="field" name="name" required maxlength="80"></label>
    <label>${ST_T('Urutan tampil','Display order')}<input class="field" name="sort" type="number" min="0" value="0"></label>
   </div>
   <label>${ST_T('Keterangan','Description')}<input class="field" name="description" maxlength="300"></label>
   <label>${ST_T('Desain (JSON: type balapak/tabur, base_color, makau, zones tumpal/tepi, body_rows 11 deret untuk balapak, zones.badan untuk tabur)','Design (JSON: type balapak/tabur, base_color, makau, tumpal/border zones, 11 body_rows for balapak, zones.badan for scattered)')}
    <textarea class="field" name="design_json" rows="6" required>${esc(JSON.stringify(stDesign,null,1))}</textarea></label>
   <label class="check-row"><input type="checkbox" name="active" checked> ${ST_T('Aktif','Active')}</label>
   <label class="check-row"><input type="checkbox" name="is_example"> ${ST_T('Tanda contoh','Example mark')}</label>
   <div class="st-row-btns"><button class="btn gold small">${ST_T('Simpan Templat','Save Template')}</button>
   <button type="button" class="btn outline small" id="stTemplateReset">${ST_T('Templat Baru dari Rancangan Terakhir','New Template from Latest Design')}</button></div>
  </form>
  ${d.templates.map(t=>`<div class="st-admin-template">
    <span class="st-my-cloth">${designClothSVG(t.design,{})}</span>
    <div><b>${esc(t.name)}</b>${t.design&&t.design.type?`<span class="st-chip">${esc(ST_TYPE_LABEL(t.design.type))}</span>`:''}${t.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}
     <br><small class="muted">${esc(t.description||'')} · ${t.active?ST_T('Aktif','Active'):ST_T('Nonaktif','Inactive')}</small>
     <div class="st-row-btns">
      <button type="button" class="text-link" data-st-edit-template="${t.id}">${ST_T('Ubah','Edit')}</button>
      ${t.active?`<button type="button" class="text-link danger-link" data-st-del-template="${t.id}">${ST_T('Nonaktifkan','Deactivate')}</button>`:''}
     </div></div></div>`).join('')}
 </div>`;
 $('#stPricingForm').onsubmit=async e=>{e.preventDefault();
  const fd=new FormData(e.target);
  try{await api('/api/admin/studio/pricing',{method:'PUT',body:JSON.stringify(
   Object.fromEntries([...fd.entries()].map(([k,v])=>[k,Number(v)])))});
   toast(ST_T('Harga Studio Motif disimpan.','Motif Studio prices saved.'));renderAdmin()}
  catch(x){toast(x.message)}};
 const motifForm=$('#stMotifForm');
 motifForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);
  const id=fd.get('id');
  const body=new FormData();
  body.append('name',fd.get('name'));body.append('pattern_key',fd.get('pattern_key'));
  body.append('complexity',fd.get('complexity'));body.append('price_add',fd.get('price_add'));
  body.append('days_add',fd.get('days_add'));body.append('sort',fd.get('sort')||'0');
  body.append('zones',JSON.stringify(ST_PURPOSES.filter(z=>fd.get('zone_'+z.key)).map(z=>z.key)));
  body.append('active',fd.get('active')?'1':'0');
  body.append('is_example',fd.get('is_example')?'1':'0');
  body.append('image_url',fd.get('image_url')||'');
  const imgFile=fd.get('image_file');
  if(imgFile&&imgFile.size)body.append('image',imgFile);
  try{await api(id?'/api/admin/studio/motifs/'+id:'/api/admin/studio/motifs',
   {method:id?'PUT':'POST',body});
   toast(ST_T('Motif disimpan.','Motif saved.'));renderAdmin()}
  catch(x){toast(x.message)}};
 $('#stMotifReset').onclick=()=>{motifForm.reset();motifForm.elements.id.value=''};
 body.querySelectorAll('[data-st-edit-motif]').forEach(b=>b.onclick=()=>{
  const m=d.motifs.find(x=>x.id==b.dataset.stEditMotif);if(!m)return;
  const f=motifForm;f.elements.id.value=m.id;f.elements.name.value=m.name;
  f.elements.pattern_key.value=m.pattern_key;f.elements.complexity.value=m.complexity;
  f.elements.price_add.value=m.price_add;f.elements.days_add.value=m.days_add;
  f.elements.sort.value=m.sort;f.elements.image_url.value=m.image_url||'';
  f.elements.image_file.value='';f.elements.active.checked=m.active;
  f.elements.is_example.checked=m.is_example;
  ST_PURPOSES.forEach(z=>{f.elements['zone_'+z.key].checked=(m.purposes||m.zones).includes(z.key)});
  f.scrollIntoView({behavior:stReducedMotion()?'auto':'smooth',block:'start'});
 });
 body.querySelectorAll('[data-st-del-motif]').forEach(b=>b.onclick=async()=>{
  if(!confirm(ST_T('Nonaktifkan motif ini?','Deactivate this motif?')))return;
  try{await api('/api/admin/studio/motifs/'+b.dataset.stDelMotif,{method:'DELETE'});renderAdmin()}
  catch(x){toast(x.message)}});
 const tplForm=$('#stTemplateForm');
 tplForm.onsubmit=async e=>{e.preventDefault();const fd=new FormData(e.target);
  let design;try{design=JSON.parse(fd.get('design_json'))}
  catch(err){toast(ST_T('JSON desain tidak valid.','Invalid design JSON.'));return}
  const id=fd.get('id');
  const payload={name:fd.get('name'),description:fd.get('description'),design,
   sort:Number(fd.get('sort')||0),active:!!fd.get('active'),is_example:!!fd.get('is_example')};
  try{await api(id?'/api/admin/studio/templates/'+id:'/api/admin/studio/templates',
   {method:id?'PUT':'POST',body:JSON.stringify(payload)});
   toast(ST_T('Templat disimpan.','Template saved.'));renderAdmin()}
  catch(x){toast(x.message)}};
 $('#stTemplateReset').onclick=()=>{tplForm.reset();tplForm.elements.id.value='';
  tplForm.elements.design_json.value=JSON.stringify(stDesign,null,1)};
 body.querySelectorAll('[data-st-edit-template]').forEach(b=>b.onclick=()=>{
  const t=d.templates.find(x=>x.id==b.dataset.stEditTemplate);if(!t)return;
  const f=tplForm;f.elements.id.value=t.id;f.elements.name.value=t.name;
  f.elements.description.value=t.description||'';
  f.elements.design_json.value=JSON.stringify(t.design,null,1);
  f.elements.active.checked=t.active;f.elements.is_example.checked=t.is_example;
  f.scrollIntoView({behavior:stReducedMotion()?'auto':'smooth',block:'start'});
 });
 body.querySelectorAll('[data-st-del-template]').forEach(b=>b.onclick=async()=>{
  if(!confirm(ST_T('Nonaktifkan templat ini?','Deactivate this template?')))return;
  try{await api('/api/admin/studio/templates/'+b.dataset.stDelTemplate,{method:'DELETE'});renderAdmin()}
  catch(x){toast(x.message)}});
}
