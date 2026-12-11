'use strict';
/* ============================================================
   Studio Motif Meri — rancang songket Pandai Sikek sendiri.
   Struktur mengikuti songket asli: customer menentukan jenis kain
   dulu (Balapak Penuh atau Motif Tabur, tidak bisa digabungkan),
   lalu mengisi Tumpal/Pucuk Atas, Tumpal/Pucuk Bawah, Tepi Kiri,
   Tepi Kanan, dan Badan Kain. Motif contoh digambar prosedural
   (SVG pattern) dari pattern_key. Desain lama 7 zona tetap bisa
   dibuka/dirender dan dikonversi saat diedit. Harga final PO
   selalu dihitung ulang server saat checkout.
   ============================================================ */
const ST_T=(id,en)=>LANG==='en'?en:id;
const ST_TYPES=[
 {key:'balapak',id:'Songket Balapak Penuh',en:'Full Balapak Songket',
  descId:'Motif penuh memenuhi badan kain dalam pita-pita motif berulang, seperti songket balapak asli.',
  descEn:'Motifs fully cover the cloth body in repeating motif bands, like true balapak songket.'},
 {key:'tabur',id:'Songket Motif Tabur',en:'Scattered Motif Songket',
  descId:'Motif bertabur di atas warna dasar badan kain, lebih ringan dan lapang.',
  descEn:'Motifs scattered over the body base colour, lighter and airier.'}];
const ST_TYPE_LABEL=k=>{const t=ST_TYPES.find(x=>x.key===k);return t?ST_T(t.id,t.en):k};
const ST_ZONES=[
 {key:'tumpal_atas',id:'Tumpal/Pucuk Atas',en:'Top Tumpal/Pucuk',purpose:'tumpal',x:52,y:0,w:536,h:170},
 {key:'tumpal_bawah',id:'Tumpal/Pucuk Bawah',en:'Bottom Tumpal/Pucuk',purpose:'tumpal',x:52,y:750,w:536,h:170},
 {key:'tepi_kiri',id:'Tepi Kiri',en:'Left Border',purpose:'tepi',x:0,y:0,w:52,h:920},
 {key:'tepi_kanan',id:'Tepi Kanan',en:'Right Border',purpose:'tepi',x:588,y:0,w:52,h:920},
 {key:'badan',id:'Badan Kain',en:'Cloth Body',purpose:null,x:52,y:170,w:536,h:580}];
const ST_ZONE_LABEL=k=>{const z=ST_ZONES.find(x=>x.key===k);return z?ST_T(z.id,z.en):k};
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
 return{type:z.badan?'balapak':'tabur',base_color:d.base_color,makau:d.makau,zones:{
  tumpal_atas:z.kepala||null,tumpal_bawah:z.kepala||null,
  tepi_kiri:z.pinggir_kiri||null,tepi_kanan:z.pinggir_kanan||null,
  badan:z.badan||z.tabur||null}};
}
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
let stData=null,stDesign=null,stZone='tumpal_atas',stColor='#7a1f1f',
 stSavedId=null,stName='',stZoom=1,stMyDesigns=null,stUid=0;

function stEmptyDesign(){return{type:null,base_color:'#4a0f14',makau:'gold',
 zones:Object.fromEntries(ST_ZONES.map(z=>[z.key,null]))}}
function stLoadDraft(){
 try{const d=JSON.parse(localStorage.getItem('meri_studio_draft')||'null');
  if(d&&d.design&&d.design.zones){stDesign=stIsLegacy(d.design)?stConvertLegacy(d.design):d.design;
   stSavedId=d.saved_id||null;stName=d.name||'';return}}catch(e){}
 stDesign=stEmptyDesign();stSavedId=null;stName='';
}
function stSaveDraft(){try{localStorage.setItem('meri_studio_draft',
 JSON.stringify({design:stDesign,saved_id:stSavedId,name:stName}))}catch(e){}}
function stMotif(id){return stData?stData.motifs.find(m=>m.id===Number(id)):null}
function stFilled(d){return ST_ZONES.filter(z=>d.zones[z.key]).length}
function stCalc(d){
 if(!stData)return{price:0,days:0,breakdown:{base_price:0,makau_price:0,motif_total:0,base_days:0}};
 const pr=stData.pricing;let price=pr.base_price+(pr.makau[d.makau]||0),days=pr.base_days,motifTotal=0;
 for(const z of ST_ZONES){const sel=d.zones[z.key];if(!sel)continue;
  const m=stMotif(sel.motif_id);if(!m)continue;
  price+=m.price_add;days+=m.days_add;motifTotal+=m.price_add}
 return{price,days,breakdown:{base_price:pr.base_price,makau_price:pr.makau[d.makau]||0,
  motif_total:motifTotal,base_days:pr.base_days}};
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
 return [`<linearGradient id="${uid}-metal" x1="0" y1="0" x2="1" y2="1">${stMetalStops(makau)}</linearGradient>`,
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
function designClothSVG(design,opts={}){
 if(stIsLegacy(design))return designClothSVGLegacy(design,opts);
 const uid='st'+(++stUid),makau=ST_MAKAU[design.makau]?design.makau:'gold';
 const metal=`url(#${uid}-metal)`;
 const defs=stClothDefs(uid,makau);
 const labelFill=stLuminance(design.base_color)>.55?'rgba(20,16,10,.75)':'rgba(255,248,230,.85)';
 const zoneInner=z=>{
  const sel=design.zones?design.zones[z.key]:null;
  if(!sel){
   let t=`<rect x="${z.x+3}" y="${z.y+3}" width="${z.w-6}" height="${z.h-6}" fill="rgba(255,255,255,.045)"
     stroke="${labelFill}" stroke-opacity=".45" stroke-dasharray="5 5"/>`;
   if(z.w>90)t+=`<text x="${z.x+z.w/2}" y="${z.y+z.h/2+4}" text-anchor="middle"
     font-size="15" letter-spacing="3" fill="${labelFill}" font-family="Jost,sans-serif">${esc(ST_ZONE_LABEL(z.key).toUpperCase())}</text>`;
   else t+=`<text transform="rotate(-90 ${z.x+z.w/2} ${z.y+z.h/2})" x="${z.x+z.w/2}" y="${z.y+z.h/2+4}"
     text-anchor="middle" font-size="14" letter-spacing="3" fill="${labelFill}"
     font-family="Jost,sans-serif">${esc(ST_ZONE_LABEL(z.key).toUpperCase())}</text>`;
   return t;
  }
  const pattern=stSelPattern(sel),pid=uid+'-'+z.key;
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
  // Badan kain: balapak penuh (pita motif berulang) atau motif tabur.
  if(design.type==='tabur'){
   defs.push(`<pattern id="${pid}" width="134" height="145" patternUnits="userSpaceOnUse">
     <g transform="translate(39 44)">${stPatternInner(pattern,sel.color,metal)}</g>
     <circle cx="10" cy="12" r="3" fill="${metal}"/><circle cx="124" cy="133" r="3" fill="${metal}"/>
     <circle cx="124" cy="12" r="2" fill="${esc(sel.color)}"/><circle cx="10" cy="133" r="2" fill="${esc(sel.color)}"/></pattern>`);
   return `<rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="url(#${pid})"/>`;
  }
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
   <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" fill="none"
    stroke="${selected?'#c9a84c':'rgba(0,0,0,.35)'}" stroke-width="${selected?3.5:1}" ${selected?'stroke-dasharray="9 6"':''}/>
   ${opts.interactive?`<rect class="st-zone-hit" data-st-zone="${z.key}" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}"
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
  if(sel){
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
 return `<svg class="st-swatch" viewBox="0 0 56 56" aria-hidden="true"><defs>
  <linearGradient id="${uid}-m" x1="0" y1="0" x2="1" y2="1">${stMetalStops(makau)}</linearGradient></defs>
  <rect width="56" height="56" fill="#241c15"/>${stPatternInner(motif.pattern_key,color||'#a83232',`url(#${uid}-m)`)}</svg>`;
}
function designSummaryHTML(design){
 const legacy=stIsLegacy(design);
 const zoneList=legacy?ST_LEGACY_ZONES:ST_ZONES;
 const rows=zoneList.map(z=>{
  const sel=design.zones?design.zones[z.key]:null;
  const m=sel?stMotif(sel.motif_id):null;
  const name=sel?(sel.motif_name||(m?m.name:'Motif')):ST_T('— kosong —','— empty —');
  return `<div class="row"><span>${esc(legacy?ST_T(z.id,z.en):ST_ZONE_LABEL(z.key))}</span>
   <b>${sel?`<span class="st-dot" style="background:${esc(sel.color)}"></span>`:''}${esc(name)}</b></div>`}).join('');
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
   ?ST_T('Desain lama (7 zona)','Legacy design (7 zones)'):esc(ST_TYPE_LABEL(d.type))}</b></p>
  <div class="st-production-cloth">${designClothSVG(d,{})}</div>
  ${designSummaryHTML(d)}
  ${d.price?`<p class="muted">${ST_T('Harga desain terkunci','Locked design price')}: <b>${rp(d.price)}</b>
   · ${ST_T('estimasi penenunan','weaving estimate')} ${d.days} ${ST_T('hari','days')}</p>`:''}
 </div>`;
}

/* ---------- halaman Studio ---------- */
async function renderStudio(params){
 params=params||new URLSearchParams();
 app.innerHTML=`<section class="page st-page"><span class="eyebrow dark">Studio Motif Meri</span>
  <h1>${ST_T('Rancang Songket Anda Sendiri','Design Your Own Songket')}</h1>
  <p class="muted st-lead">${ST_T(
   'Tentukan dulu jenis kainnya: Songket Balapak Penuh atau Songket Motif Tabur — keduanya tidak bisa digabungkan. Lalu isi tumpal/pucuk di dua ujung, motif tepi kiri-kanan, dan badan kain. Atur warna dasar, warna motif, dan benang makau silver, gold, atau tembaga — harga dan estimasi penenunan terhitung langsung.',
   'First choose the cloth type: Full Balapak Songket or Scattered Motif Songket — the two cannot be combined. Then fill the tumpal/pucuk at both ends, the left and right borders, and the cloth body. Set colours and silver, gold, or copper makau thread — price and weaving estimate update instantly.')}</p>
  <div id="stRoot"><p class="muted">${ST_T('Memuat studio…','Loading the studio…')}</p></div></section>`;
 try{
  if(!stData)stData=await api('/api/studio');
 }catch(x){$('#stRoot').innerHTML='<p class="muted">'+esc(x.message)+'</p>';return}
 if(!stDesign)stLoadDraft();
 const share=params.get('share');
 if(share){
  try{const d=await api('/api/studio/shared/'+encodeURIComponent(share));
   if(d.design){stDesign=stIsLegacy(d.design)?stConvertLegacy(d.design):d.design;stSavedId=null;stName=d.name||'';stSaveDraft();
    toast(ST_T('Desain bersama dimuat — Anda bisa mengubah dan menyimpannya sebagai desain Anda.',
     'Shared design loaded — you can change it and save it as your own.'))}}
  catch(x){toast(x.message)}
 }
 const root=$('#stRoot');if(!root)return;
 root.innerHTML=`
 <div class="st-block st-type-block"><h3>${ST_T('Langkah 1 — Tentukan Jenis Kain','Step 1 — Choose the Cloth Type')}</h3>
  <p class="muted">${ST_T('Balapak penuh dan motif tabur tidak bisa digabungkan dalam satu kain. Mengganti jenis akan mengosongkan pilihan motif badan yang tidak sesuai.',
   'Full balapak and scattered motifs cannot be combined in one cloth. Switching type clears the body motif that no longer fits.')}</p>
  <div class="st-types" id="stTypes"></div></div>
 <div class="st-templates" id="stTemplates"></div>
 <div class="st-layout">
  <div class="st-cloth-col">
   <div class="st-cloth-tools">
    <span class="muted" id="stFilled"></span>
    <span class="st-zoom">
     <button type="button" class="btn outline small" id="stZoomOut" aria-label="Zoom out">−</button>
     <button type="button" class="btn outline small" id="stZoomIn" aria-label="Zoom in">+</button>
    </span>
   </div>
   <div class="st-cloth-scroll" id="stClothScroll"><div id="stCloth"></div></div>
   <p class="muted st-hint">${ST_T('Klik zona pada kain untuk memilih motifnya.','Tap a zone on the cloth to choose its motif.')}</p>
  </div>
  <div class="st-panel">
   <div class="st-block"><h3>${ST_T('Zona Terpilih','Selected Zone')}</h3>
    <div class="st-zone-tabs" id="stZoneTabs"></div>
    <div id="stMotifPicker"></div>
    <div class="st-row-btns">
     <button type="button" class="btn outline small" id="stSameTumpal">${ST_T('Samakan Tumpal Bawah dengan Atas','Match Bottom Tumpal to Top')}</button>
     <button type="button" class="btn outline small" id="stSameTepi">${ST_T('Samakan Tepi Kanan dengan Kiri','Match Right Border to Left')}</button>
     <button type="button" class="btn outline small" id="stClearZone">${ST_T('Kosongkan Zona','Clear Zone')}</button>
     <button type="button" class="btn outline small" id="stRandom">${ST_T('Acak Kombinasi Serasi','Random Harmonious Mix')}</button>
     <button type="button" class="btn outline small" id="stClearAll">${ST_T('Mulai dari Kain Kosong','Start from Empty Cloth')}</button>
    </div>
   </div>
   <div class="st-block"><h3>${ST_T('Warna Dasar Kain','Cloth Base Colour')}</h3>
    <div class="st-swatches" id="stBaseColors"></div></div>
   <div class="st-block"><h3>${ST_T('Warna Motif','Motif Colour')}</h3>
    <div class="st-swatches" id="stMotifColors"></div>
    <button type="button" class="btn outline small" id="stSameColor">${ST_T('Samakan Warna Semua Motif','Apply Colour to All Motifs')}</button>
   </div>
   <div class="st-block"><h3>${ST_T('Benang Makau','Makau Thread')}</h3>
    <div class="st-makau" id="stMakau"></div></div>
   <div class="st-block"><h3>${ST_T('Ringkasan Desain','Design Summary')}</h3>
    <div id="stSummary"></div><div id="stPrice"></div>
    <p class="muted st-note">${ST_T('Motif dan harga bertanda contoh — akan diganti motif dan harga asli Meri Songket. Harga final dihitung server saat checkout.',
     'Motifs and prices are marked as examples — they will be replaced with real Meri Songket motifs and prices. The final price is calculated by the server at checkout.')}</p>
   </div>
   <div class="st-block"><h3>${ST_T('Simpan & Bagikan','Save & Share')}</h3>
    <label>${ST_T('Nama desain','Design name')}
     <input class="field" id="stNameInput" maxlength="80" placeholder="${ST_T('Mis. Songket untuk Ibu','E.g. Songket for Mother')}" value="${esc(stName)}"></label>
    <div class="st-row-btns">
     <button type="button" class="btn outline small" id="stSave">${ST_T('Simpan Desain','Save Design')}</button>
     <button type="button" class="btn outline small" id="stShare">${ST_T('Bagikan Tautan','Share Link')}</button>
    </div>
    <div id="stMyDesigns"></div>
   </div>
   <button type="button" class="btn gold st-po" id="stPo">${ST_T('PO Desain Ini — DP Bebas','Pre-Order This Design — Free-Choice Deposit')}</button>
  </div>
 </div>`;
 stDrawTemplates();stDraw();stWire();stLoadMyDesigns();
}
function stDrawTemplates(){
 const el=$('#stTemplates');if(!el)return;
 el.innerHTML=`<span class="eyebrow dark">${ST_T('Templat Siap Pakai','Ready-Made Templates')}</span>
  <div class="st-template-row">${stData.templates.map(t=>`
   <button type="button" class="st-template" data-st-template="${t.id}">
    <span class="st-template-cloth">${designClothSVG(t.design,{})}</span>
    <b>${esc(t.name)}</b>${t.design&&t.design.type?`<span class="st-chip">${esc(ST_TYPE_LABEL(t.design.type))}</span>`:''}${t.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}
    <small>${esc(t.description||'')}</small></button>`).join('')}</div>`;
 el.querySelectorAll('[data-st-template]').forEach(b=>b.onclick=()=>{
  const t=stData.templates.find(x=>x.id==b.dataset.stTemplate);if(!t)return;
  stDesign=stIsLegacy(t.design)?stConvertLegacy(stClone(t.design)):stClone(t.design);stSavedId=null;stName=t.name;
  const ni=$('#stNameInput');if(ni)ni.value=stName;
  stSaveDraft();stDraw('badan');
  toast(ST_T('Templat diterapkan. Silakan ubah motif dan warnanya.','Template applied. Feel free to change motifs and colours.'));
 });
}
function stTypePreview(type){
 const sel=(pattern_key,color)=>({motif_id:0,pattern_key,color});
 return designClothSVG({type,base_color:'#4a0f14',makau:'gold',zones:{
  tumpal_atas:sel('pucuk-rebung','#7a1f1f'),tumpal_bawah:sel('pucuk-rebung','#7a1f1f'),
  tepi_kiri:sel('saik-galamai','#7a1f1f'),tepi_kanan:sel('saik-galamai','#7a1f1f'),
  badan:sel(type==='balapak'?'tanjak-lawang':'bungo-tanjung',type==='balapak'?'#7a1f1f':'#c9a84c')}},{});
}
function stDraw(changedZone){
 const cloth=$('#stCloth');if(!cloth)return;
 const typesEl=$('#stTypes');
 if(typesEl){
  typesEl.innerHTML=ST_TYPES.map(t=>`
   <button type="button" class="st-type${stDesign.type===t.key?' active':''}" data-st-type="${t.key}"
    aria-pressed="${stDesign.type===t.key}">
    <span class="st-type-cloth">${stTypePreview(t.key)}</span>
    <span class="st-type-text"><b>${esc(ST_T(t.id,t.en))}</b>
    <small>${esc(ST_T(t.descId,t.descEn))}</small></span></button>`).join('');
  typesEl.querySelectorAll('[data-st-type]').forEach(b=>b.onclick=()=>{
   const next=b.dataset.stType;
   if(stDesign.type===next)return;
   if(stDesign.type&&stDesign.zones.badan&&!confirm(ST_T(
    'Mengganti jenis kain akan mengosongkan motif badan yang sudah dipilih, karena balapak penuh dan motif tabur tidak bisa digabungkan. Lanjutkan?',
    'Switching cloth type will clear the chosen body motif, because full balapak and scattered motifs cannot be combined. Continue?')))return;
   const hadBody=!!stDesign.zones.badan;
   stDesign.type=next;stDesign.zones.badan=null;stZone='badan';stSaveDraft();stDraw('badan');
   toast(hadBody?ST_T('Jenis diganti dan motif badan dikosongkan. Silakan pilih motif badan yang sesuai jenis baru.',
     'Type switched and the body motif was cleared. Please choose a body motif for the new type.')
    :ST_T('Jenis kain dipilih. Sekarang isi zona-zonanya.','Cloth type chosen. Now fill its zones.'));
  });
 }
 cloth.innerHTML=designClothSVG(stDesign,{interactive:true,selectedZone:stZone,changedZone});
 cloth.style.width=(stZoom*100)+'%';
 cloth.querySelectorAll('[data-st-zone]').forEach(r=>{
  const pick=()=>{stZone=r.dataset.stZone;stDraw()};
  r.addEventListener('click',pick);
  r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick()}});
 });
 $('#stFilled').textContent=(stDesign.type?ST_TYPE_LABEL(stDesign.type)+' · ':'')
  +ST_T(`${stFilled(stDesign)} dari 5 zona terisi`,`${stFilled(stDesign)} of 5 zones filled`);
 $('#stZoneTabs').innerHTML=ST_ZONES.map(z=>`<button type="button"
   class="st-zone-tab${stZone===z.key?' active':''}${stDesign.zones[z.key]?' filled':''}"
   data-st-tab="${z.key}">${esc(ST_ZONE_LABEL(z.key))}</button>`).join('');
 document.querySelectorAll('[data-st-tab]').forEach(b=>b.onclick=()=>{stZone=b.dataset.stTab;stDraw()});
 const purpose=stZonePurpose(stZone,stDesign.type);
 const allowed=purpose?stData.motifs.filter(m=>(m.purposes||m.zones).includes(purpose)):[];
 const current=stDesign.zones[stZone];
 $('#stMotifPicker').innerHTML=(!purpose
  ?`<p class="muted">${ST_T('Tentukan jenis kain dulu di Langkah 1 — badan kain balapak penuh tidak bisa digabungkan dengan motif tabur, dan sebaliknya.',
     'Choose the cloth type first in Step 1 — a full balapak body cannot be combined with scattered motifs, and vice versa.')}</p>`
  :`<p class="muted">${ST_T('Motif untuk','Motifs for')} <b>${esc(ST_ZONE_LABEL(stZone))}</b>
   <small>(${esc(ST_PURPOSE_LABEL(purpose))})</small></p>`)
  +`<div class="st-motif-grid">${allowed.map(m=>`
   <button type="button" class="st-motif${current&&current.motif_id===m.id?' active':''}" data-st-motif="${m.id}">
    ${stSwatchSVG(m,stDesign.makau,current&&current.motif_id===m.id?current.color:stColor)}
    <b>${esc(m.name)}</b>${m.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}
    <small>${esc(ST_T(ST_COMPLEXITY[m.complexity][0],ST_COMPLEXITY[m.complexity][1]))}
     · +${rp(m.price_add)} · +${m.days_add} ${ST_T('hari','days')}</small>
   </button>`).join('')||(purpose?`<p class="muted">${ST_T('Belum ada motif untuk zona ini.','No motifs for this zone yet.')}</p>`:'')}</div>`;
 document.querySelectorAll('[data-st-motif]').forEach(b=>b.onclick=()=>{
  stDesign.zones[stZone]={motif_id:Number(b.dataset.stMotif),color:stColor};
  stSaveDraft();stDraw(stZone);
 });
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
  if(stDesign.zones[stZone])stDesign.zones[stZone].color=c;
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
  <div class="row"><span>${ST_T('Motif 5 zona','Motifs in 5 zones')}</span><span>${rp(q.breakdown.motif_total)}</span></div>
  <div class="row"><span>${ST_T('Benang makau','Makau thread')} ${esc(ST_T(ST_MAKAU[stDesign.makau].id,ST_MAKAU[stDesign.makau].en))}</span><span>${rp(q.breakdown.makau_price)}</span></div>
  <div class="row total"><span>${ST_T('Total PO (harga contoh)','Pre-order total (example price)')}</span><span>${rp(q.price)}</span></div>
  <div class="row"><span>${ST_T('Estimasi penenunan','Weaving estimate')}</span><b>±${q.days} ${ST_T('hari','days')}</b></div></div>`;
}
function stWire(){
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
 $('#stClearZone').onclick=()=>{stDesign.zones[stZone]=null;stSaveDraft();stDraw(stZone)};
 $('#stClearAll').onclick=()=>{const keep={type:stDesign.type,base_color:stDesign.base_color,makau:stDesign.makau};
  stDesign=Object.assign(stEmptyDesign(),keep);stSavedId=null;stSaveDraft();stDraw()};
 $('#stSameColor').onclick=()=>{ST_ZONES.forEach(z=>{
   if(stDesign.zones[z.key])stDesign.zones[z.key].color=stColor});
  stSaveDraft();stDraw();toast(ST_T('Warna semua motif disamakan.','All motif colours matched.'))};
 $('#stRandom').onclick=()=>{
  if(!stDesign.type){window.scrollTo({top:0,behavior:stReducedMotion()?'auto':'smooth'});
   return toast(ST_T('Tentukan jenis kain dulu di Langkah 1.','Choose the cloth type first in Step 1.'))}
  const palettes=[
   {base:'#1a1512',colors:['#7a1f1f','#a83232','#c9a84c'],makau:'gold'},
   {base:'#16233f',colors:['#2e4a7a','#5b7fb8','#e8ddc8'],makau:'silver'},
   {base:'#123524',colors:['#1f5c3d','#c9a84c','#e8ddc8'],makau:'gold'},
   {base:'#4a0f14',colors:['#8c2b2b','#c25e2e','#c9a84c'],makau:'tembaga'},
   {base:'#2d1b3d',colors:['#6b2d5b','#a83232','#e8ddc8'],makau:'silver'}];
  const p=palettes[Math.floor(Math.random()*palettes.length)];
  stDesign.base_color=p.base;stDesign.makau=p.makau;stSavedId=null;
  for(const z of ST_ZONES){
   const allowed=stData.motifs.filter(m=>(m.purposes||m.zones).includes(stZonePurpose(z.key,stDesign.type)));
   if(!allowed.length){stDesign.zones[z.key]=null;continue}
   const m=allowed[Math.floor(Math.random()*allowed.length)];
   stDesign.zones[z.key]={motif_id:m.id,color:p.colors[Math.floor(Math.random()*p.colors.length)]};
  }
  stSaveDraft();stDraw('badan');
 };
 $('#stZoomIn').onclick=()=>{stZoom=Math.min(2.4,stZoom+0.3);stDraw()};
 $('#stZoomOut').onclick=()=>{stZoom=Math.max(0.7,stZoom-0.3);stDraw()};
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
  if(!stDesign.type){window.scrollTo({top:0,behavior:stReducedMotion()?'auto':'smooth'});
   return toast(ST_T('Tentukan jenis kain dulu: Balapak Penuh atau Motif Tabur.','Choose the cloth type first: Full Balapak or Scattered Motif.'))}
  if(stFilled(stDesign)<5){
   const empty=ST_ZONES.find(z=>!stDesign.zones[z.key]);
   if(empty){stZone=empty.key;stDraw()}
   return toast(ST_T('Isi kelima zona kain dulu sebelum PO: tumpal atas, tumpal bawah, tepi kiri, tepi kanan, dan badan.',
    'Fill all five cloth zones before pre-ordering: top tumpal, bottom tumpal, left border, right border, and body.'));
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
   stDesign=wasLegacy?stConvertLegacy(stClone(d.design)):stClone(d.design);stSavedId=d.id;stName=d.name;
   if(wasLegacy)toast(ST_T('Desain lama dibuka dalam struktur baru: kepala menjadi tumpal dua ujung, pinggir menjadi tepi, dan jenis kain mengikuti badan lama.',
    'Legacy design opened in the new structure: the head became both tumpal ends, edges became borders, and the type follows the old body.'));
   $('#stNameInput').value=stName;stSaveDraft();stDraw('badan');
   window.scrollTo({top:0,behavior:stReducedMotion()?'auto':'smooth'});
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
   </div>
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
    ${m.is_example?`<span class="st-chip">${ST_T('Contoh','Example')}</span>`:''}<br><small class="muted">${esc(m.pattern_key)}</small></td>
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
   <label>${ST_T('Desain (JSON: type balapak/tabur, base_color, makau, zones tumpal_atas/tumpal_bawah/tepi_kiri/tepi_kanan/badan)','Design (JSON: type balapak/tabur, base_color, makau, zones tumpal_atas/tumpal_bawah/tepi_kiri/tepi_kanan/badan)')}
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
  const payload={name:fd.get('name'),pattern_key:fd.get('pattern_key'),
   complexity:fd.get('complexity'),price_add:Number(fd.get('price_add')),
   days_add:Number(fd.get('days_add')),sort:Number(fd.get('sort')||0),
   zones:ST_PURPOSES.filter(z=>fd.get('zone_'+z.key)).map(z=>z.key),
   active:!!fd.get('active'),is_example:!!fd.get('is_example')};
  try{await api(id?'/api/admin/studio/motifs/'+id:'/api/admin/studio/motifs',
   {method:id?'PUT':'POST',body:JSON.stringify(payload)});
   toast(ST_T('Motif disimpan.','Motif saved.'));renderAdmin()}
  catch(x){toast(x.message)}};
 $('#stMotifReset').onclick=()=>{motifForm.reset();motifForm.elements.id.value=''};
 body.querySelectorAll('[data-st-edit-motif]').forEach(b=>b.onclick=()=>{
  const m=d.motifs.find(x=>x.id==b.dataset.stEditMotif);if(!m)return;
  const f=motifForm;f.elements.id.value=m.id;f.elements.name.value=m.name;
  f.elements.pattern_key.value=m.pattern_key;f.elements.complexity.value=m.complexity;
  f.elements.price_add.value=m.price_add;f.elements.days_add.value=m.days_add;
  f.elements.sort.value=m.sort;f.elements.active.checked=m.active;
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
