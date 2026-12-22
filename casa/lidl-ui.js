/* Compras › Lidl: lo que compráis allí (sale de vuestros tiques, con lo que pagasteis y su foto) y
   ofertas y productos de tienda con los precios de la provincia de la tienda.
   lidl-visto.json recuerda lo que la web de Lidl ha enseñado otros días: sirve para poner foto y buscar.
   Los datos vienen de casa/lidl.json, que una tarea de GitHub descarga cada día de la web de Lidl
   (provincia en tools/lidl-region.txt). Cada oferta dice si es de esta semana, del fin de semana
   o de la próxima, con sus fechas y el precio con Lidl Plus. Solo comida y limpieza. */
let LIDL=null,lidlLoading=null,lidlError='';
function lidlLoad(force){
 if(lidlLoading)return lidlLoading;if(LIDL&&!force)return Promise.resolve();lidlError='';
 const get=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()});
 return lidlLoading=Promise.all([get('lidl.json'),get('lidl-visto.json').catch(()=>null)])
  .then(([d,old])=>{const items=Array.isArray(d.items)?d.items:[],now=new Set(items.map(x=>x.c));LIDL={at:d.at||'',region:d.region||'',items,seen:(Array.isArray(old?.items)?old.items:[]).filter(x=>!now.has(x.c))}})
  .catch(()=>{lidlError='No se han podido cargar las ofertas de Lidl. Revisa la conexión.'})
  .finally(()=>{lidlLoading=null;if(ui.view==='compras')render()});
}
// Producto de la web de Lidl que corresponde a un nombre del tique. «sure»: solo hay uno y cuesta justo lo mismo.
function lidlFind(name,unit){
 const want=words(name).filter(w=>w.length>1);if(!LIDL||!want.some(w=>/[a-z]{3}/.test(w)))return{list:[],sure:null};
 const fits=x=>{const have=words(x.n);return want.every(w=>have.some(h=>same(h,w)||w.length>=3&&/[a-z]/.test(w)&&h.startsWith(w)))};
 const list=[...LIDL.items,...LIDL.seen].filter(x=>x.i&&fits(x)),priced=unit>0?list.filter(x=>[x.p,x.o,x.l].some(p=>Math.abs(p-unit)<.006)):[];
 return{list:[...priced,...list.filter(x=>!priced.includes(x))],sure:priced.length===1?priced[0]:null};
}
function lidlPhoto(name,unit){
 if(!LIDL)return null;const x=[...LIDL.items,...LIDL.seen].find(x=>x.i&&norm(x.n)===norm(name))||lidlFind(name,unit).sure;
 return x?{path:x.i,label:x.n}:null;
}
// Lo comprado en Lidl según los tiques guardados: último precio, precio anterior y cuántas veces
function lidlBought(){
 const by=new Map(),buys=(S.buys||[]).filter(b=>b&&!b.voided&&norm(b.store)==='lidl').sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.at||0)-(b.at||0));
 for(const b of buys){const off=new Map();let last='';for(const x of buyItems(b)){if(x.price<0&&/^descuento/i.test(x.name)){if(last)off.set(last,(off.get(last)||0)-x.price)}else last=norm(x.name)}
  for(const x of itemPhotoLines(buyItems(b))){
  const k=norm(x.name),old=by.get(k),per=x.price>0?Math.round(x.price/(x.kg||x.units||1)*100)/100:null;
  by.set(k,{name:x.name,kg:!!x.kg,price:per??old?.price??null,prev:per!==null&&old&&old.kg===!!x.kg?old.price:null,date:b.date,off:off.get(k)||0,times:(old?.times||0)+1});
 }}
 return[...by.values()].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||a.name.localeCompare(b.name,'es'));
}
function lidlMineCard(x){
 const ph=itemPhoto({name:x.name,store:'Lidl'}),dif=x.price!=null&&x.prev!=null?Math.round((x.price-x.prev)*100)/100:0;
 return`<li class="lidl-card lidl-mine"><button type="button" class="lidl-img" data-act="lidlPhoto" data-v="${esc(x.name)}" aria-label="${ph?'Cambiar':'Poner'} la foto de ${esc(x.name)}">${ph?`<img data-habit-img src="${esc(imgUrl(ph.path,192))}" alt="" loading="lazy">`:''}<span ${ph?'hidden':''} aria-hidden="true">📷</span></button><div class="lidl-info"><span class="lidl-name">${esc(x.name)}</span><span class="lidl-price">${x.price!=null?`<b>${lidlEur(x.price)}${x.kg?'/kg':''}</b>`:'<small>Sin precio</small>'}</span>${dif?`<small>${dif>0?'▲ Ha subido':'▼ Ha bajado'} ${lidlEur(Math.abs(dif))}</small>`:''}${x.off?`<small class="lidl-plus">Con ${lidlEur(x.off)} de descuento</small>`:''}<small class="lidl-when">${esc(relDate(x.date))}${x.times>1?` · ${x.times} veces`:''}</small><div class="lidl-buttons"><button class="btn sec" data-act="lidlAgain" data-v="${esc(x.name)}" aria-label="Añadir ${esc(x.name)} a la lista">+ Lista</button>${nutriChip({name:x.name,store:'Lidl'})}</div></div></li>`;
}
const LIDL_FILTERS=[['semana','🏷️ Esta semana'],['finde','🎉 Fin de semana'],['proxima','⏭️ Próxima semana'],['super','🛒 Comida'],['fruta','🥬 Fruta y verdura'],['limpieza','🧴 Limpieza']];
const LIDL_WHEN={semana:'Esta semana',finde:'Fin de semana',proxima:'Próxima semana','finde-proxima':'Fin de semana que viene'};
const LIDL_PERIODS=new Set(['semana','finde','proxima']);
// Sección de la lista de la compra según la sección del producto (las mismas que en Mercadona)
const LIDL_FRESH=new Set(['Carne','Marisco y pescado','Charcutería y quesos','Huevos, leche y mantequilla','Postres y yogures','Pizzas y platos preparados','Panadería y pastelería']);
const lidlListSection=x=>x.s==='Congelados'?'Congelados':x.g==='fruta'||x.s==='Fruta y verdura'?'Fruta y verdura':x.g==='limpieza'?'Limpieza':LIDL_FRESH.has(x.s)?'Frescos':'Despensa';
// Orden de las secciones: como en Mercadona (alfabético) y «Otros» al final
const lidlSecOrder=(a,b)=>(a==='Otros')-(b==='Otros')||a.localeCompare(b,'es');
const lidlEur=v=>typeof v==='number'?v.toFixed(2).replace('.',',')+' €':'';
const lidlDay=d=>{const x=new Date(d+'T12:00:00');return x.getDate()+'/'+(x.getMonth()+1)};
const lidlMatch=(x,f)=>f==='proxima'?x.w==='proxima'||x.w==='finde-proxima':LIDL_PERIODS.has(f)?x.w===f:x.g===f;
// Del 20/11 al 22/11, desde el 23/11 o hasta el 29/11
const lidlDates=x=>x.f&&x.e?(x.f===x.e?'el '+lidlDay(x.f):'del '+lidlDay(x.f)+' al '+lidlDay(x.e)):x.f?'desde el '+lidlDay(x.f):x.e?'hasta el '+lidlDay(x.e):'';
function lidlCard(x){
 const when=[LIDL_WHEN[x.w],lidlDates(x)].filter(Boolean).join(' ')||x.b||'';
 return`<li class="lidl-card"><a class="lidl-img" href="https://www.lidl.es${esc(x.u||'')}" target="_blank" rel="noopener" aria-label="Ver ${esc(x.n)} en lidl.es">${x.i?`<img src="${esc(x.i)}" alt="" loading="lazy" decoding="async">`:'<span aria-hidden="true">🛒</span>'}${x.d?`<b class="lidl-pct">-${esc(x.d)}%</b>`:''}</a><div class="lidl-info"><span class="lidl-name">${esc(x.n)}</span>${x.k?`<small>${esc(x.k)}</small>`:''}<span class="lidl-price">${x.p!=null?`<b>${lidlEur(x.p)}</b>`:'<small>Precio en tienda</small>'}${x.o&&x.o>x.p?`<s>${lidlEur(x.o)}</s>`:''}</span>${x.l!=null?`<small class="lidl-plus">Con Lidl Plus: <b>${lidlEur(x.l)}</b></small>`:''}${when?`<small class="lidl-when">${esc(when)}</small>`:''}<button class="btn sec" data-act="lidlAdd" data-c="${esc(x.c)}" aria-label="Añadir ${esc(x.n)} a la lista">+ Lista</button></div></li>`;
}
function vCkLidl(){
 lidlLoad();
 const mine=lidlBought(),q=norm(ui.lidlQ||''),f=LIDL_FILTERS.some(([k])=>k===ui.lidlF)?ui.lidlF:ui.lidlF==='mios'||mine.length?'mios':'semana',onlyMine=f==='mios'&&!q;
 const grid=l=>`<ul class="lidl-grid">${l.map(lidlMineCard).join('')}</ul>`;
 if(!LIDL&&onlyMine&&mine.length)return`<p class="hint">Lo que habéis comprado en Lidl, según vuestros tiques.</p>`+grid(mine);
 if(!LIDL)return`<p class="hint">${esc(lidlError||'Cargando las ofertas de Lidl…')}</p>${lidlError?'<button class="btn sec" data-act="lidlRetry">Reintentar</button>':''}`;
 const all=LIDL.items;
 let list=q?all.filter(x=>norm(x.n+' '+(x.s||'')).includes(q)):all.filter(x=>lidlMatch(x,f));
 list=list.slice().sort(LIDL_PERIODS.has(f)&&!q?(a,b)=>(b.d||0)-(a.d||0)||a.n.localeCompare(b.n,'es'):(a,b)=>(a.s||'').localeCompare(b.s||'','es')||a.n.localeCompare(b.n,'es'));
 const updated=LIDL.at?relDate(LIDL.at.slice(0,10)).toLowerCase():'';
 let h=`<p class="hint">Ofertas y precios de las tiendas Lidl${LIDL.region?' de '+esc(LIDL.region):''}, con el precio Lidl Plus cuando es distinto${updated?` · actualizado ${esc(updated)}`:''}.</p><p class="hint lidl-only-offers">ℹ️ Lidl no publica todos sus precios: aquí salen las ofertas y lo que enseña en su web. El precio de lo demás se aprende de vuestros tiques.</p>`;
 if(onlyMine)h='<p class="hint">Lo que habéis comprado en Lidl, con lo último que pagasteis. Toca la foto para ponerla o cambiarla.</p>';
 h+=`<input class="field" id="qLidl" type="search" autocomplete="off" placeholder="Buscar comida o limpieza (yogur, aceite, detergente…)" value="${esc(ui.lidlQ||'')}">`;
 h+=`<div class="chips lidl-filters"><button class="chip ${onlyMine?'on':''}" data-act="lidlFilter" data-v="mios">🧾 Lo que compráis <small>${mine.length}</small></button>${LIDL_FILTERS.map(([k,l])=>`<button class="chip ${!q&&f===k?'on':''}" data-act="lidlFilter" data-v="${k}">${l} <small>${all.filter(x=>lidlMatch(x,k)).length}</small></button>`).join('')}</div>`;
 if(onlyMine)return h+(mine.length?grid(mine):`<div class="empty">Sube un tique de Lidl y aquí se guardará cada artículo, con su precio y su foto.<br><button class="btn" data-act="ckTicket">🧾 Subir tique</button></div>`);
 // En «Comida», botones para ver una sola sección
 if(f==='super'&&!q){
  const secs=[...new Set(list.map(x=>x.s||'Otros'))].sort(lidlSecOrder),sec=secs.includes(ui.lidlSec)?ui.lidlSec:'';
  h+=`<div class="chips lidl-secs"><button class="chip ${sec?'':'on'}" data-act="lidlSec" data-v="">Todas</button>${secs.map(x=>`<button class="chip ${sec===x?'on':''}" data-act="lidlSec" data-v="${esc(x)}">${esc(x)} <small>${list.filter(y=>(y.s||'Otros')===x).length}</small></button>`).join('')}</div>`;
  if(sec)list=list.filter(x=>(x.s||'Otros')===sec);
 }
 const hits=q?mine.filter(x=>norm(x.name).includes(q)):[],seen=q?LIDL.seen.filter(x=>norm(x.n+' '+(x.s||'')).includes(q)).slice(0,40):[];
 if(hits.length)h+='<h4 class="lidl-sec">Lo que compráis</h4>'+grid(hits);
 const before=seen.length?`<h4 class="lidl-sec">De otras semanas <small>${seen.length}</small></h4><p class="hint">Ya no salen en la web de Lidl: el precio puede haber cambiado.</p><ul class="lidl-grid">${seen.map(x=>lidlCard({...x,b:x.a?'Visto el '+lidlDay(x.a):''})).join('')}</ul>`:'';
 if(!list.length&&(hits.length||seen.length))return h+before;
 if(!list.length)return h+`<div class="empty">${q?'No hay productos de Lidl con ese nombre.':'No hay productos en este apartado ahora mismo.'}</div>`;
 // Agrupado por secciones, como en Mercadona (congelados, carne, pescado…)
 const groups=new Map();for(const x of list){const k=x.s||'Otros';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 return h+[...groups.keys()].sort(lidlSecOrder).map(k=>`<h4 class="lidl-sec">${esc(k)} <small>${groups.get(k).length}</small></h4><ul class="lidl-grid">${groups.get(k).map(lidlCard).join('')}</ul>`).join('')+before;
}
// Lista propia para Lidl (id fijo: si los dos móviles la crean a la vez, es la misma)
const LIDL_LIST={id:'lidl',name:'Lidl'};
function lidlList(){if(!S.lists.some(l=>l.id===LIDL_LIST.id))S.lists.splice(S.lists.some(l=>l.id==='super')?S.lists.findIndex(l=>l.id==='super')+1:0,0,{...LIDL_LIST});return LIDL_LIST.id}
const lidlMisplaced=()=>S.items.filter(i=>i.listId!==LIDL_LIST.id&&(i.store==='Lidl'||/ \(Lidl\)$/.test(i.name||'')));
// Lo que se añadió de Lidl a la lista del súper (antes de la 115) pasa a la lista Lidl.
// Devuelve true si ha guardado (y, por tanto, ya se ha vuelto a pintar).
function lidlSeparate(){
 if(lidlSeparate.busy||(typeof canWrite!=='undefined'&&!canWrite)||syncState==='ro')return false;
 const wrong=lidlMisplaced();if(!wrong.length)return false;
 lidlSeparate.busy=true;
 try{const id=lidlList();for(const i of wrong){i.listId=id;i.name=String(i.name).replace(/ \(Lidl\)$/,'');i.store='Lidl'}save();setTimeout(()=>toast(`${wrong.length} ${wrong.length===1?'producto de Lidl pasado':'productos de Lidl pasados'} a su lista`),0);return true}
 finally{lidlSeparate.busy=false}
}
// El mercadillo ya no se usa: se quita cualquier lista que lo lleve en el nombre (aunque tenga emoji u
// otras palabras), con sus productos, y una sección «Mercadillo» si la hay. Con copia de seguridad antes.
// Devuelve true si ha guardado (y, por tanto, ya se ha vuelto a pintar).
const isMarket=name=>/mercadillo/.test(norm(name));
function marketListCleanup(){
 if(marketListCleanup.busy||(typeof canWrite!=='undefined'&&!canWrite)||syncState==='ro')return false;
 const gone=S.lists.filter(l=>isMarket(l.name)),secs=(S.sections||[]).filter(isMarket);
 if(!secs.length&&(!gone.length||S.lists.length<=gone.length))return false;
 marketListCleanup.busy=true;
 try{
  const bid='antes-quitar-mercadillo-'+Date.now(),before=clone(S);saveLocalBackup(bid,before,'Antes de quitar la lista Mercadillo');cloudBackup(bid,before,'Antes de quitar la lista Mercadillo');
  if(gone.length&&S.lists.length>gone.length){const ids=new Set(gone.map(l=>l.id));S.lists=S.lists.filter(l=>!ids.has(l.id));S.items=S.items.filter(i=>!ids.has(i.listId));S.staples=S.staples.filter(x=>!ids.has(x.listId));if(ids.has(ui.list))ui.list=S.lists[0].id}
  if(secs.length){const to=(S.sections||[]).includes('Fruta y verdura')?'Fruta y verdura':'Otros';S.sections=S.sections.filter(x=>!isMarket(x));for(const i of S.items)if(isMarket(i.section))i.section=to}
  save();setTimeout(()=>toast('Mercadillo quitado de Compras (hay copia de seguridad)'),0);return true;
 }finally{marketListCleanup.busy=false}
}
// Productos de Lidl de la lista sin foto (añadidos antes de la 118): se busca la suya en las ofertas
function lidlFillImages(){
 const missing=S.items.filter(i=>i.listId===LIDL_LIST.id&&!i.img&&!i.mid);if(!missing.length||(typeof canWrite!=='undefined'&&!canWrite)||syncState==='ro')return false;
 if(!LIDL){lidlLoad();return false}
 let n=0;for(const i of missing){const x=LIDL.items.find(x=>x.c===i.lidlCode)||LIDL.items.find(x=>norm(x.n)===norm(i.name));if(x&&x.i){i.img=x.i;i.lidlCode=x.c;n++}}
 if(!n||lidlFillImages.done===n+':'+missing.length)return false;
 lidlFillImages.done=n+':'+missing.length;save();return true;
}
// Buscar mientras se escribe, sin perder el cursor
document.addEventListener('input',e=>{if(e.target.id!=='qLidl')return;ui.lidlQ=e.target.value;clearTimeout(lidlLoad.t);lidlLoad.t=setTimeout(()=>{render();const el=$('#qLidl');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length)}},250)});
const LIDL_ACT={
 lidlFilter:d=>{ui.lidlF=d.v;ui.lidlQ='';ui.lidlSec='';render()},
 lidlSec:d=>{ui.lidlSec=d.v;render()},
 lidlPhoto:d=>{const x=lidlBought().find(x=>x.name===d.v);if(x)itemPhotosSheet([{name:x.name,price:x.price,unit:x.kg?0:x.price}],'Lidl')},
 lidlAgain:d=>{const x=lidlBought().find(x=>x.name===d.v);if(!x)return;if(addToList({name:x.name,qty:'',section:S.secMem[norm(x.name)]||'Otros',...(x.price!=null&&!x.kg?{price:x.price,uprice:x.price}:{}),store:'Lidl'},lidlList()))toast('«'+x.name+'» añadido a la lista Lidl')},
 lidlRetry:()=>{lidlLoad(true);render()},
 lidlAdd:d=>{
  const x=LIDL&&[...LIDL.items,...LIDL.seen].find(i=>i.c===d.c);if(!x)return;
  // A su propia lista «Lidl», no a la del súper (que es la cesta de Mercadona)
  if(addToList({name:x.n,qty:x.k||'',section:lidlListSection(x),...(x.p!=null?{price:x.p,uprice:x.p}:{}),...(x.i?{img:x.i}:{}),lidlCode:x.c,store:'Lidl'},lidlList()))toast('«'+x.n+'» añadido a la lista Lidl');
 }
};
