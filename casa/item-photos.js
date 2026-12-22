/* Foto propia de cada artículo que no viene del catálogo de Mercadona (sobre todo, lo de Lidl).
   La foto va reducida (unos 40 KB) a los archivos privados de la casa, igual que los documentos, para
   que la vean los dos móviles; en S.cook['foto:<nombre>'] solo se guarda su referencia:
   {h: huella del archivo} o {u: dirección de la foto en la web de Lidl}. */
const ITEM_PHOTO_BLANK='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const itemPhotoUrls=new Map(),itemPhotoLoading=new Set(),itemPhotoFailed=new Map();
const itemPhotoKey=name=>'foto:'+norm(name);
function itemPhotoSaved(name){
 const x=S.cook?.[itemPhotoKey(name)];if(!x)return null;
 if(/^[a-f0-9]{64}$/.test(x.h||''))return Date.now()-(itemPhotoFailed.get(x.h)||0)<30000?null:{path:'propia:'+x.h,label:name};
 return/^https:\/\/www\.lidl\.es\//.test(x.u||'')?{path:x.u,label:name}:null;
}
// Mientras llega la foto se pone una imagen vacía marcada con su huella, y luego se cambia por la buena
function itemPhotoSrc(hash){const url=itemPhotoUrls.get(hash);if(url)return url;itemPhotoLoad(hash);return ITEM_PHOTO_BLANK+'#'+hash}
async function itemPhotoLoad(hash){
 if(itemPhotoLoading.has(hash))return;itemPhotoLoading.add(hash);
 const waiting=()=>document.querySelectorAll(`img[src$="#${hash}"]`);
 try{
  let file=await ReceiptArchive.get(hash).catch(()=>null);
  if(!file){if(!dbRef)throw Error('Sin conexión');file=await CasaDocumentFiles.read(dbRef,hash);ReceiptArchive.put(hash,file).catch(()=>{})}
  const url=URL.createObjectURL(file);itemPhotoUrls.set(hash,url);itemPhotoFailed.delete(hash);waiting().forEach(img=>img.src=url);
 }catch(e){itemPhotoFailed.set(hash,Date.now());waiting().forEach(img=>img.dispatchEvent(new Event('error')))}
 finally{itemPhotoLoading.delete(hash)}
}
async function itemPhotoSmall(file){
 if(!CasaDocumentPhoto.isPhoto(file)||!file.size||file.size>CasaDocumentPhoto.MAX_INPUT)throw Error('Elige una foto de hasta 30 MB.');
 const picture=await CasaDocumentPhoto.load(file),k=Math.min(1,480/Math.max(picture.naturalWidth,picture.naturalHeight)),canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.round(picture.naturalWidth*k));canvas.height=Math.max(1,Math.round(picture.naturalHeight*k));
 const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(picture,0,0,canvas.width,canvas.height);
 const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.82));if(!blob)throw Error('No se ha podido preparar la foto.');
 return new File([blob],'articulo.jpg',{type:'image/jpeg'});
}
function itemPhotoSet(name,value){S.cook=S.cook||{};S.cook[itemPhotoKey(name)]=value;save()}
async function itemPhotoStore(name,file){
 const small=await itemPhotoSmall(file),bundle=await CasaDocumentFiles.prepare(small);
 if(!dbRef?.createDocumentAsset||!canWrite)throw Error('Necesitas conexión con la casa para guardar la foto.');
 await receiptDeadline(dbRef.createDocumentAsset(bundle.entries),30000,'La subida tarda demasiado. Vuelve a intentarlo.');
 await ReceiptArchive.put(bundle.hash,small).catch(()=>{});
 if(!itemPhotoUrls.has(bundle.hash))itemPhotoUrls.set(bundle.hash,URL.createObjectURL(small));
 itemPhotoFailed.delete(bundle.hash);itemPhotoSet(name,{h:bundle.hash});
}
// Artículos de una compra que pueden llevar foto: sin descuentos, sin bolsas y sin los de Mercadona (ya la tienen)
function itemPhotoLines(lines){
 const seen=new Set();
 return(lines||[]).filter(x=>{const k=norm(x?.name);if(!k||seen.has(k)||x.mid||x.plan?.mid||x.price<0||/\b(bolsas? (de )?(plastico|papel|rafia|compra)|descuento|cupon)\b/.test(k))return false;seen.add(k);return true})
  .map(x=>({...x,unit:x.kg?0:x.price>0?Math.round(x.price/(x.units||1)*100)/100:0}));
}
// Tras guardar un tique de Lidl: las fotos seguras se ponen solas y se piden las que falten
async function itemPhotosAfterTicket(ticket,result){
 if(result?.duplicate||norm(ticket.store)!=='lidl')return;
 await lidlLoad();let auto=false;const lines=itemPhotoLines(ticket.lines);
 for(const x of lines)if(!itemPhotoSaved(x.name)){const sure=lidlFind(x.name,x.unit).sure;if(sure){S.cook=S.cook||{};S.cook[itemPhotoKey(x.name)]={u:sure.i};auto=true}}
 if(auto)save();
 if(lines.some(x=>!S.cook?.[itemPhotoKey(x.name)])&&!document.querySelector('.overlay'))itemPhotosSheet(lines,ticket.store);
}
function itemPhotosSheet(lines,store){
 const lidl=norm(store)==='lidl';let busy=-1,message='';
 const one=lines.length===1,ov=sheet(one?lines[0].name:'Fotos de los artículos',`<p class="hint">${one?'La veréis en los dos móviles.':'Haz una foto a cada artículo: se guarda para las próximas compras. Puedes dejar alguno para otro día.'}</p><p role="status" class="hint" data-photo-status></p><div data-photo-rows></div>`,{autoFocus:false}),box=ov.querySelector('[data-photo-rows]');
 ov.querySelector('[data-s="cancel"]').textContent='Listo';
 const hint=x=>lidl&&!S.cook?.[itemPhotoKey(x.name)]?lidlFind(x.name,x.unit).list[0]:null;
 function draw(){
  ov.querySelector('[data-photo-status]').textContent=message;
  const row=(x,i)=>{const ph=itemPhoto({name:x.name,store}),idea=hint(x);
   return`<div class="item-photo-row" data-photo-row="${i}"><div class="item-photo-main"><span class="item-photo-pic">${ph?`<img data-habit-img src="${esc(imgUrl(ph.path,192))}" alt="">`:''}<span ${ph?'hidden':''} aria-hidden="true">🛒</span></span><span><b>${esc(x.name)}</b>${x.price>0?`<small>${eur(x.price)}</small>`:''}</span><label class="btn ${ph?'sec':''}">${busy===i?'Guardando…':ph?'Cambiar':'📷 Foto'}<input type="file" accept="image/*" data-photo-file="${i}" aria-label="Foto de ${esc(x.name)}" ${busy>=0?'disabled':''}></label></div>${idea?`<div class="item-photo-hint"><img src="${esc(idea.i)}" alt="" loading="lazy"><span>¿Es este? ${esc(idea.n)}</span><button type="button" class="btn sec" data-photo-yes="${i}">Sí</button></div>`:''}</div>`};
  box.innerHTML=lines.map(row).join('');
 }
 box.addEventListener('click',e=>{const b=e.target.closest('[data-photo-yes]');if(!b)return;const x=lines[+b.dataset.photoYes],idea=hint(x);if(idea){itemPhotoSet(x.name,{u:idea.i});message='';draw()}});
 box.addEventListener('change',async e=>{
  if(!e.target.matches('[data-photo-file]')||busy>=0)return;const file=e.target.files[0],i=+e.target.dataset.photoFile;if(!file)return;
  busy=i;message='';draw();
  try{await itemPhotoStore(lines[i].name,file);message='Foto guardada.'}catch(error){message=error.message||'No se ha podido guardar la foto. Vuelve a intentarlo.'}
  busy=-1;if(ov.isConnected)draw();else if(message!=='Foto guardada.')toast(message);
 });
 draw();if(lidl&&!LIDL)lidlLoad().then(()=>{if(ov.isConnected&&busy<0)draw()});
 return ov;
}
