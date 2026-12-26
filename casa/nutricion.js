/* Información nutricional de cada producto (Compras, tiques, Lidl y Mercadona) con los datos de Open Food Facts.
   S.cook['nutri:<producto>'] guarda qué ficha es: {c: código de barras, g: Nutri-Score}. <producto> es «m» + su
   número en Mercadona o el nombre. Se elige una vez y vale para los dos móviles.
   A Open Food Facts solo le llegan el código o las palabras del nombre que se buscan. */
const NUTRI_SEARCH='code,product_name,product_name_es,brands,quantity,nutriscore_grade,image_front_small_url';
const NUTRI_NOFOOD=/mascota|maquillaje|limpieza|cuidado|cabello|parafarmacia|fitoterapia|bebe/;
const nutriKey=x=>'nutri:'+(x.mid?'m'+x.mid:norm(x.name));
const nutriName=x=>x.mid&&MC?.byId.get(String(x.mid))?.[1]||x.name||'';
// Las marcas propias de Mercadona llevan en el código su número de producto: 8480000 + número + control
function nutriOwnCode(mid){
 const m=MC?.byId.get(String(mid||''));if(!m||!/^\d{1,5}$/.test(m[0])||!SCAN_OWN.test(norm(m[1])))return'';
 const c='8480000'+String(m[0]).padStart(5,'0'),sum=[...c].reduce((n,x,i)=>n+x*(i%2?3:1),0);return c+(10-sum%10)%10;
}
function nutriOwnMid(code){const id=/^8480000\d{6}$/.test(code)?String(+code.slice(7,12)):'';return id&&nutriOwnCode(id)===code?id:''}
const nutriSaved=x=>{const s=S.cook?.[nutriKey(x)];return s&&scanValid(s.c)?s:x.ean&&scanValid(x.ean)?{c:x.ean}:null};
const nutriGrade=g=>/^[a-e]$/.test(g||'')?g:'';
function nutriSave(x,code,p){
 const g=nutriGrade(p?.nutriscore_grade),old=S.cook?.[nutriKey(x)];if(old&&old.c===code&&(old.g||'')===g)return;
 S.cook=S.cook||{};S.cook[nutriKey(x)]={c:code,...(g?{g}:{})};save();
}
const nutriMark=x=>{const g=nutriGrade(nutriSaved(x)?.g);return g?`<b class="nutri-mini ns-${g}" title="Nutri-Score ${g.toUpperCase()}">${g.toUpperCase()}</b>`:''};
const nutriData=x=>`data-act="nutri" data-mid="${esc(x.mid||'')}" data-name="${esc(x.name||'')}" data-store="${esc(x.store||'')}" data-ean="${esc(x.ean||'')}"`;
const nutriButton=x=>`<button type="button" class="btn sec nutri-btn" ${nutriData(x)}>🍏 Información nutricional ${nutriMark(x)}</button>`;
// Botón pequeño para las tarjetas. En las de Mercadona no sale en lo que no se come
function nutriChip(x){
 if(x.cat&&NUTRI_NOFOOD.test(norm(x.cat)))return'';
 return`<button type="button" class="nutri-chip" ${nutriData(x)} aria-label="Información nutricional de ${esc(x.name)}">${nutriMark(x)||'🍏'}</button>`;
}
const nutriBrand=b=>scanText((Array.isArray(b)?b[0]:b)||'').replace(/^[a-z]{2}:/,'').split(',')[0].replace(/-/g,' ');
async function nutriSearch(text,store){
 const want=[...new Set(words(text).filter(w=>/^[a-z0-9]{3,}$/.test(w)&&!/^\d+$/.test(w)&&!SCAN_OWN.test(w)))].slice(0,6);if(!want.length)return[];
 const ask=async q=>{
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),12000);
  try{const r=await fetch('https://search.openfoodfacts.org/search?'+new URLSearchParams({q,langs:'es',page_size:'15',fields:NUTRI_SEARCH}),{signal:stop.signal,referrerPolicy:'no-referrer',credentials:'omit'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();return Array.isArray(d.hits)?d.hits:[]}
  finally{clearTimeout(timer)}
 };
 const q='('+want.join(' OR ')+')',shop=/^[a-z]+$/.test(norm(store))?norm(store):'';
 const all=await Promise.allSettled([...(shop?[ask(q+' AND stores:'+shop)]:[]),ask(q)]);
 if(all.every(x=>x.status==='rejected'))throw Error('No se ha podido buscar en Open Food Facts. Espera un momento y vuelve a probar.');
 const seen=new Set(),out=[];
 for(const h of all.flatMap(x=>x.value||[])){
  if(!h||!scanValid(h.code)||seen.has(h.code))continue;seen.add(h.code);
  const name=scanText(h.product_name_es)||scanText(h.product_name);if(!name)continue;
  const have=words(name+' '+nutriBrand(h.brands)),hit=want.filter(w=>hasWord(have,w)).length;if(!hit)continue;
  // Primero lo que más palabras comparte; a igualdad, lo que menos palabras de más tiene
  out.push({code:h.code,name,brand:nutriBrand(h.brands),qty:scanText(h.quantity),g:nutriGrade(h.nutriscore_grade),img:scanImage(h),rank:hit-Math.max(0,have.length-hit)*.1});
 }
 return out.sort((a,b)=>b.rank-a.rank).slice(0,8);
}
function nutriSheet(x){
 let run=0;
 const name=nutriName(x),store=x.mid?'Mercadona':x.store||'';
 const ov=sheet(name||'Información nutricional','<p class="hint" role="status" aria-live="polite" data-nutri-status></p><div data-nutri-body></div>',{autoFocus:false}),box=ov.querySelector('[data-nutri-body]'),say=t=>ov.querySelector('[data-nutri-status]').textContent=t;
 ov.classList.add('nutri-sheet');ov.querySelector('[data-s="cancel"]').textContent='Cerrar';
 // «Volver» siempre a la vista: del buscador abierto con «No es este producto» vuelve a la ficha, y de la ficha, a donde estabas
 let before=null;
 ov.querySelector('h3').insertAdjacentHTML('beforebegin','<div class="nutri-top"><button type="button" class="btn sec" data-nutri-back>‹ Volver</button></div>');
 ov.querySelector('[data-nutri-back]').onclick=()=>{if(before)before();else ov.remove()};
 async function show(code,keep,sure){
  before=null;const mine=++run;say('Buscando su ficha…');box.replaceChildren();let p;
  try{p=await scanProduct(code)}catch(e){if(mine===run&&ov.isConnected){say(e.message);box.innerHTML='<button type="button" class="btn sec" data-nutri-retry>Reintentar</button>';box.firstChild.onclick=()=>show(code,keep,sure)}return}
  if(mine!==run||!ov.isConnected)return;
  if(!p){find(sure?'':'Open Food Facts no tiene ese código. Prueba a buscarlo por su nombre.');return}
  if(keep)nutriSave(x,code,p);
  const img=scanImage(p);say('');
  box.innerHTML=`<div class="scan-product">${img?`<img src="${esc(img)}" alt="">`:'<span aria-hidden="true">🛒</span>'}<div><b>${esc(scanName(p)||'Producto sin nombre')}</b><small>${esc(scanText(p.quantity))}</small></div></div>${scanNutrition(p,code)}<button type="button" class="btn sec nutri-btn" data-nutri-change>No es este producto</button>`;
  box.querySelector('[data-nutri-change]').onclick=()=>{find('');before=()=>show(code,keep,sure)};
 }
 async function find(note){
  ++run;say(note||'Elige cuál es y Casa lo recordará.');
  box.innerHTML=`<form class="quick" data-nutri-form><input class="field" data-nutri-q maxlength="80" autocomplete="off" value="${esc(name.replace(/\b(hacendado|deliplus|bosque verde|compy)\b/gi,'').replace(/\s+/g,' ').trim())}" aria-label="Buscar en Open Food Facts"><button class="btn">Buscar</button></form><div data-nutri-list></div><button type="button" class="btn sec nutri-btn" data-nutri-scan>📷 Escanear su código de barras</button><p class="hint">Fuente: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer">Open Food Facts</a>. Se busca por las palabras del nombre.</p>`;
  const list=box.querySelector('[data-nutri-list]'),input=box.querySelector('[data-nutri-q]');
  const look=async()=>{
   const mine=++run;list.innerHTML='<p class="hint">Buscando…</p>';let found;
   try{found=await nutriSearch(input.value,store)}catch(e){if(mine===run)list.innerHTML=`<p class="hint">${esc(e.message)}</p>`;return}
   if(mine!==run||!ov.isConnected)return;
   list.innerHTML=found.length?found.map(h=>`<button type="button" class="scan-idea" data-nutri-pick="${esc(h.code)}">${h.img?`<img src="${esc(h.img)}" alt="" loading="lazy">`:''}<span>${esc(h.name)}<small>${esc([h.brand,h.qty].filter(Boolean).join(' · '))}</small></span>${h.g?`<b class="nutri-mini ns-${h.g}">${h.g.toUpperCase()}</b>`:''}</button>`).join(''):'<p class="hint">No aparece con ese nombre. Prueba con menos palabras o escanea el código.</p>';
  };
  box.querySelector('[data-nutri-form]').onsubmit=e=>{e.preventDefault();look()};
  list.onclick=e=>{const b=e.target.closest('[data-nutri-pick]');if(b)show(b.dataset.nutriPick,true)};
  box.querySelector('[data-nutri-scan]').onclick=()=>scannerSheet(code=>show(code,true));
  look();
 }
 const saved=nutriSaved(x),own=nutriOwnCode(x.mid);
 if(saved)show(saved.c,true);else if(own)show(own,true,true);else find('');
 return ov;
}
Object.assign(CK_ACT,{nutri:d=>{const open=()=>nutriSheet({mid:d.mid,name:d.name,store:d.store,ean:d.ean});if(d.mid&&!MC)loadMC().then(open,open);else open()}});
// Dentro de una ficha abierta, los clics no llegan al manejador general de la página
document.addEventListener('click',e=>{const b=e.target.closest('.overlay [data-act="nutri"]');if(b)CK_ACT.nutri(b.dataset)});
