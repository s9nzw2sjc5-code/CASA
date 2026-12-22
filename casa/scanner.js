/* Escáner de códigos de barras: ver la información nutricional o meter el producto en la lista.
   El código se lee en el móvil (casa/vendor/zxing; Safari no trae lector propio activado) y la imagen no sale de él.
   A Open Food Facts solo se le envía el número del código (nutricion.js, además, busca por nombre). Sus datos son abiertos (ODbL), los ponen
   voluntarios y hay que citarlos: la ficha lleva siempre el enlace.
   S.cook['ean:<código>'] recuerda lo que elegisteis para un código: {mid} de Mercadona o {name} escrito a mano. */
const SCAN_FORMATS={formats:['EAN13','EAN8','UPCA'],tryHarder:true,maxNumberOfSymbols:1};
const SCAN_FIELDS='code,product_name,product_name_es,brands,quantity,product_quantity_unit,nutriscore_grade,nova_group,additives_tags,allergens_tags,traces_tags,nutrient_levels,nutriments,image_front_small_url,ingredients_text_es,ingredients_text';
const SCAN_OWN=/hacendado|deliplus|bosque verde|compy/;
const scanInfo=new Map();let scanReader=null;
function scanValid(code){
 if(!/^(\d{8}|\d{12,13})$/.test(code||''))return false;
 const d=[...code].map(Number),check=d.pop(),sum=d.reverse().reduce((n,x,i)=>n+x*(i%2?1:3),0);return(10-sum%10)%10===check;
}
// 02 y 20-29: etiquetas que imprime la propia tienda (carne, fruta al peso…); cambian con cada bandeja
const scanInStore=code=>code.length===13&&/^(02|2)/.test(code);
function scanLoad(){
 if(!scanReader)scanReader=(async()=>{
  await loadJS('vendor/zxing/zxing-reader-3.1.9.js');
  const wasmUrl=new URL('vendor/zxing/zxing_reader-3.1.9.wasm',location.href).href;
  await ZXingWASM.prepareZXingModule({overrides:{locateFile:()=>wasmUrl},fireImmediately:true});return ZXingWASM;
 })().catch(e=>{scanReader=null;if(typeof ZXingWASM==='undefined')document.querySelector('script[src*="zxing-reader"]')?.remove();throw Error('No se ha podido preparar el lector. Comprueba la conexión o escribe el número.')});
 return scanReader;
}
async function scanRead(image){const reader=await scanLoad(),found=await reader.readBarcodes(image,SCAN_FORMATS);return found.map(x=>x.text).find(scanValid)||''}
async function scanProduct(code){
 if(scanInfo.has(code))return scanInfo.get(code);
 const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),12000);let r,d;
 try{r=await fetch(`https://world.openfoodfacts.org/api/v3/product/${code}.json?lc=es&fields=${SCAN_FIELDS}`,{signal:stop.signal,referrerPolicy:'no-referrer',credentials:'omit'});if(r.ok||r.status===404)d=await r.json()}
 catch(e){throw Error('No se ha podido consultar Open Food Facts. Comprueba la conexión.')}
 finally{clearTimeout(timer)}
 if(!d)throw Error(r.status===429||r.status===503?'Open Food Facts está saturado. Espera un minuto y vuelve a probar.':'Open Food Facts no responde ahora mismo.');
 const p=d.product&&typeof d.product==='object'?d.product:null;scanInfo.set(code,p);return p;
}
const scanText=x=>typeof x==='string'?x.replace(/\s+/g,' ').trim():'';
function scanName(p){
 const name=scanText(p?.product_name_es)||scanText(p?.product_name),brand=scanText(p?.brands).split(',')[0].trim();
 return(name&&brand&&!norm(name).includes(norm(brand))?name+' '+brand:name||brand).slice(0,90);
}
const scanImage=p=>/^https:\/\/images\.openfoodfacts\.org\//.test(p?.image_front_small_url||'')?p.image_front_small_url:'';
const SCAN_ALLERGENS={milk:'leche',gluten:'gluten',eggs:'huevo',nuts:'frutos de cáscara',peanuts:'cacahuete',soybeans:'soja',fish:'pescado',crustaceans:'crustáceos',molluscs:'moluscos',celery:'apio',mustard:'mostaza','sesame-seeds':'sésamo','sulphur-dioxide-and-sulphites':'sulfitos',lupin:'altramuces'};
const scanTags=l=>(Array.isArray(l)?l:[]).filter(x=>typeof x==='string').map(x=>x.replace(/^[a-z]{2}:/,''));
const scanAllergens=l=>scanTags(l).map(x=>SCAN_ALLERGENS[x]||x.replace(/-/g,' ')).join(', ');
const SCAN_NOVA={1:'Sin procesar o poco procesado',2:'Ingrediente de cocina procesado',3:'Procesado',4:'Ultraprocesado'};
const SCAN_ROWS=[['energy-kcal','Energía','kcal'],['fat','Grasas','g','fat'],['saturated-fat','de ellas, saturadas','g','saturated-fat'],['carbohydrates','Hidratos','g'],['sugars','de ellos, azúcares','g','sugars'],['fiber','Fibra','g'],['proteins','Proteínas','g'],['salt','Sal','g','salt']];
const SCAN_LEVEL={low:['bajo','🟢'],moderate:['medio','🟡'],high:['alto','🔴']};
function scanNutrition(p,code){
 const grade=/^[a-e]$/.test(p.nutriscore_grade||'')?p.nutriscore_grade:'',nova=SCAN_NOVA[p.nova_group],n=p.nutriments||{},levels=p.nutrient_levels||{},text=scanText(p.ingredients_text_es)||scanText(p.ingredients_text);
 const adds=scanTags(p.additives_tags).map(x=>x.replace(/^e/,'E')),all=scanAllergens(p.allergens_tags),traces=scanAllergens(p.traces_tags),unit=/^(ml|cl|l)$/i.test(p.product_quantity_unit||'')?'ml':'g';
 const rows=SCAN_ROWS.map(([k,label,u,level])=>{const raw=n[k+'_100g'],v=Number(raw);if(raw===undefined||raw===null||raw===''||!Number.isFinite(v))return'';const l=SCAN_LEVEL[levels[level]];
  return`<tr><th scope="row">${label}</th><td>${(u==='kcal'?Math.round(v):Math.round(v*100)/100).toLocaleString('es-ES')} ${u}</td><td>${l?`${l[1]} ${l[0]}`:''}</td></tr>`}).join('');
 return`<section class="scan-facts" aria-label="Información nutricional">
  <div class="scan-score">${grade?`<span class="scan-ns" role="img" aria-label="Nutri-Score ${grade.toUpperCase()}">${[...'abcde'].map(x=>`<i class="ns-${x} ${x===grade?'on':''}">${x.toUpperCase()}</i>`).join('')}</span><small>Nutri-Score</small>`:'<small>Sin Nutri-Score</small>'}</div>
  <p><b>Procesado:</b> ${nova?`${nova} <small>(NOVA ${Number(p.nova_group)} de 4)</small>`:'sin datos'}</p>
  <p><b>Aditivos:</b> ${adds.length?`${adds.length} · ${esc(adds.join(', '))}`:text?'ninguno anotado':'sin datos'}</p>
  <p><b>Alérgenos:</b> ${all?esc(all):'ninguno anotado'}${traces?`. <b>Trazas:</b> ${esc(traces)}`:''}</p>
  ${rows?`<table><caption>Por 100 ${unit}</caption><tbody>${rows}</tbody></table>`:'<p class="hint">Aún no tiene la tabla nutricional.</p>'}
  ${text?`<details><summary>Ingredientes</summary><p>${esc(text)}</p></details>`:''}
  <p class="hint">Datos de <a href="https://world.openfoodfacts.org/product/${esc(code)}" target="_blank" rel="noopener noreferrer">Open Food Facts</a> (licencia ODbL), puestos por voluntarios: pueden faltar o tener errores. Si hay una alergia, mira siempre el envase.</p></section>`;
}
// onCode: solo se quiere el código (para ligarlo a un producto); se cierra y se entrega
function scannerSheet(onCode=null){
 let stream=null,loop=0,code='',product=null,chosen='',last='';
 const ov=sheet('Escanear producto',`<div data-scan-camera><div class="scan-view"><video playsinline muted autoplay aria-label="Cámara"></video><span aria-hidden="true"></span></div>
  <div class="ck-actions"><button type="button" class="btn sec" data-scan-torch hidden aria-pressed="false">🔦 Luz</button><label class="btn sec scan-file">🖼️ Usar una foto<input type="file" accept="image/*" data-scan-file></label></div>
  <form class="quick" data-scan-form><input class="field" data-scan-code inputmode="numeric" autocomplete="off" maxlength="20" placeholder="O escribe el número" aria-label="Número del código de barras"><button class="btn">Buscar</button></form></div>
  <p class="hint" role="status" aria-live="polite" data-scan-status></p><div data-scan-result></div>`,{autoFocus:false});
 ov.classList.add('scan-sheet');ov.querySelector('[data-s="cancel"]').textContent='Cerrar';
 const $1=s=>ov.querySelector(s),video=$1('video'),camera=$1('[data-scan-camera]'),result=$1('[data-scan-result]'),say=t=>$1('[data-scan-status]').textContent=t;
 function stop(){loop++;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;$1('[data-scan-torch]').hidden=true}
 const hidden=()=>{if(document.hidden)stop();else if(!camera.hidden)start()};document.addEventListener('visibilitychange',hidden);
 const watch=new MutationObserver(()=>{if(!ov.isConnected){stop();document.removeEventListener('visibilitychange',hidden);watch.disconnect()}});watch.observe(document.body,{childList:true});
 async function start(){
  stop();const run=loop;result.replaceChildren();camera.hidden=false;last='';say('Preparando la cámara…');
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('no-camera');
   const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
   if(run!==loop||!ov.isConnected){s.getTracks().forEach(t=>t.stop());return}
   stream=s;video.srcObject=s;await video.play().catch(()=>{});
   if(s.getVideoTracks()[0]?.getCapabilities?.().torch)$1('[data-scan-torch]').hidden=false;
  }catch(e){if(run===loop&&ov.isConnected)say(e.name==='NotAllowedError'?'Casa no tiene permiso para usar la cámara. Dáselo en los ajustes del móvil, haz una foto al código o escribe el número.':'No se puede abrir la cámara. Haz una foto al código o escribe el número.');return}
  try{await scanLoad()}catch(e){if(run===loop)say(e.message);return}
  if(run===loop)say('Acerca el código de barras al recuadro.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
  while(run===loop&&ov.isConnected){
   if(video.videoWidth){
    // Solo la franja central, que es la que se ve en el recuadro
    const w=video.videoWidth,h=video.videoHeight,sh=Math.min(h,Math.round(w*.75)),k=Math.min(1,1000/w);canvas.width=Math.round(w*k);canvas.height=Math.round(sh*k);
    ctx.drawImage(video,0,(h-sh)/2,w,sh,0,0,canvas.width,canvas.height);
    const found=await scanRead(ctx.getImageData(0,0,canvas.width,canvas.height)).catch(()=>'');if(run!==loop)return;
    // Dos lecturas seguidas iguales, para no dar por bueno un número mal leído
    if(found&&found===last){navigator.vibrate?.(60);show(found);return}
    last=found||last;
   }
   await new Promise(r=>setTimeout(r,120));
  }
 }
 // Lo que ya elegisteis para este código o, si es una marca de Mercadona, el producto que dice el propio código
 const scanOwn=()=>S.cook?.['ean:'+code]||(nutriOwnMid(code)?{mid:nutriOwnMid(code)}:{});
 const target=()=>S.lists.find(l=>l.id===result.querySelector('[data-scan-list]')?.value)||curList();
 function draw(){
  const own=scanOwn(),p=product,mine=chosen||own.mid,m=mine&&MC?.byId.get(String(mine)),name=own.name||scanName(p),img=m?m[9]:scanImage(p);
  const ideas=!m&&name&&MC&&(p?SCAN_OWN.test(norm(p.brands)):!!own.name)?searchProducts(scanText(p?.product_name_es)||scanText(p?.product_name)||own.name,3):[];
  const list=result.querySelector('[data-scan-list]')?.value||curList().id,bought=m?[]:lidlBought();
  result.innerHTML=`<div class="scan-product">${img?`<img src="${esc(imgUrl(img,192))}" alt="">`:'<span aria-hidden="true">🛒</span>'}<div><b>${esc(m?m[1]:name||'Producto sin nombre')}</b><small>${esc([m?eur(m[3])+' en Mercadona':'',scanText(p?.quantity)].filter(Boolean).join(' · '))}</small></div></div>
   ${name||m?'':`<label for="scanName">Nombre del producto</label><input class="field" id="scanName" maxlength="90" autocomplete="off" placeholder="Ej.: Galletas María">`}
   <label for="scanList">Lista</label><select class="field" id="scanList" data-scan-list>${opt(shownLists().map(l=>[l.id,listName(l)]),list)}</select><div class="ck-actions"><button type="button" class="btn" data-scan-add>🛒 Añadir a la lista</button><button type="button" class="btn sec" data-scan-again>Escanear otro</button></div>
   ${ideas.length?`<details class="scan-ideas" open><summary>¿Es uno de estos de Mercadona?</summary><p class="hint">Si lo eliges, entra con su precio y Casa lo recuerda.</p>${ideas.map(x=>`<button type="button" class="scan-idea" data-scan-mid="${esc(x.id)}">${x.img?`<img src="${esc(imgUrl(x.img,96))}" alt="">`:''}<span>${esc(x.name)}<small>${esc(prodSize(x))} · ${eur(x.price)}</small></span></button>`).join('')}</details>`:''}
   ${p&&bought.length?`<label for="scanBought">¿Ya lo compráis? Guarda esta ficha en él</label><select class="field" id="scanBought" data-scan-bought><option value="">Elige el producto…</option>${bought.map(x=>`<option value="${esc(x.name)}">${esc(x.name)}</option>`).join('')}</select>`:''}
   ${p?scanNutrition(p,code):''}`;
 }
 async function show(found){
  stop();if(onCode){ov.remove();onCode(found);return}
  const run=loop;code=found;product=null;chosen='';camera.hidden=true;result.replaceChildren();say('Buscando el producto…');
  if(!MC)await loadMC().catch(()=>{});
  let note='';
  try{product=await scanProduct(code);if(!product)note=scanInStore(code)?'Es una etiqueta de peso de la tienda: no tiene ficha. Puedes añadirlo escribiendo su nombre.':'Open Food Facts no tiene este producto. Escribe su nombre y Casa lo recordará.'}
  catch(e){note=e.message+' Puedes añadirlo igualmente.'}
  if(run!==loop||!ov.isConnected)return;say(note);draw();
 }
 ov.addEventListener('click',async e=>{
  if(e.target.closest('[data-scan-again]')){start();return}
  const pick=e.target.closest('[data-scan-mid]');if(pick){chosen=pick.dataset.scanMid;S.cook=S.cook||{};S.cook['ean:'+code]={mid:chosen};save();draw();return}
  const torch=e.target.closest('[data-scan-torch]');if(torch&&stream){const on=torch.getAttribute('aria-pressed')!=='true';try{await stream.getVideoTracks()[0].applyConstraints({advanced:[{torch:on}]});torch.setAttribute('aria-pressed',String(on))}catch(e){torch.hidden=true}return}
  if(!e.target.closest('[data-scan-add]'))return;
  const own=scanOwn(),m=own.mid&&MC?.byId.get(String(own.mid)),typed=result.querySelector('#scanName')?.value.trim(),name=m?m[1]:own.name||scanName(product)||typed,list=target();
  if(!name){say('Escribe el nombre del producto.');result.querySelector('#scanName')?.focus();return}
  if(typed&&!scanInStore(code)){S.cook=S.cook||{};S.cook['ean:'+code]={name}}
  const img=scanImage(product),keep=product?{ean:code}:{};
  const added=addToList(m?{mid:String(own.mid),name,...keep}:{name,...(img?{img}:{}),...(list.id==='lidl'?{store:'Lidl'}:{}),...keep},list.id);
  if(added){const i=S.items.find(i=>i.listId===list.id&&!i.done&&(m?i.mid===String(own.mid):norm(i.name)===norm(name)));if(i&&m&&product){i.ean=code;save()}if(product)nutriSave(m?{mid:String(own.mid)}:{name},code,product);toast('«'+name+'» añadido a '+listName(list));say('Añadido a «'+listName(list)+'».');draw()}
 });
 ov.addEventListener('change',e=>{if(!e.target.matches('[data-scan-bought]')||!e.target.value||!product)return;nutriSave({name:e.target.value},code,product);say('Guardado: ya sale en «'+e.target.value+'».')});
 $1('[data-scan-form]').addEventListener('submit',e=>{e.preventDefault();const value=$1('[data-scan-code]').value.replace(/\D/g,'');if(!scanValid(value)){say('Ese número no es un código de barras completo. Revisa las cifras.');return}show(value)});
 $1('[data-scan-file]').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;stop();const run=loop;say('Leyendo la foto…');
  try{const picture=await CasaDocumentPhoto.load(file),k=Math.min(1,2000/Math.max(picture.naturalWidth,picture.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(picture.naturalWidth*k);c.height=Math.round(picture.naturalHeight*k);const x=c.getContext('2d');x.drawImage(picture,0,0,c.width,c.height);
   const found=await scanRead(x.getImageData(0,0,c.width,c.height));if(run!==loop||!ov.isConnected)return;if(found)show(found);else say('No se ve ningún código en la foto. Hazla más cerca y sin reflejos.')}
  catch(error){if(run===loop)say(error.message||'No se ha podido leer la foto.')}
 });
 start();
 return ov;
}
