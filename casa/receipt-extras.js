/* Archivo privado de fotos en este dispositivo, separado de Firestore. */
const ReceiptArchive={
  async db(){return new Promise((resolve,reject)=>{const request=indexedDB.open('casa-receipt-photos',1);request.onupgradeneeded=()=>request.result.createObjectStore('photos');let failed=false;request.onblocked=()=>{failed=true;reject(Error('El archivo de fotos está ocupado en otra ventana.'))};request.onerror=()=>{failed=true;reject(Error('No se puede abrir el archivo de fotos de este dispositivo.'))};request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result)}})},
  async run(mode,key,value){const db=await this.db();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('photos',mode),store=tx.objectStore('photos'),request=mode==='readwrite'?store.put(value,key):store.get(key);let result;request.onsuccess=()=>result=request.result;tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(Error('No se pudo conservar la foto. Comprueba el espacio libre del dispositivo.'))})}finally{db.close()}},
  key(hash){return (window.CASA_FIREBASE?.projectId||'casa')+':'+hash},
  // Se guardan los bytes y no el archivo: Safari no siempre deja guardar archivos en IndexedDB
  async put(hash,file){return this.run('readwrite',this.key(hash),{bytes:await file.arrayBuffer(),type:file.type,name:file.name||'ticket'})},
  // Las fotos de versiones anteriores están guardadas como archivo y se devuelven tal cual
  async get(hash){const saved=await this.run('readonly',this.key(hash));return saved?.bytes?new File([saved.bytes],saved.name,{type:saved.type}):saved}
};
async function receiptHistoryPhoto(b,ov){
  const target=ov.querySelector('[data-receipt-photo]');if(!target)return;
  try{const file=b.imageHash&&await ReceiptArchive.get(b.imageHash);if(!ov.isConnected)return;
    if(!file){target.textContent='La foto no está guardada en este dispositivo.';return}
    const url=URL.createObjectURL(file),observer=new MutationObserver(()=>{if(!ov.isConnected){URL.revokeObjectURL(url);observer.disconnect()}});observer.observe(document.body,{childList:true,subtree:true});
    if(file.type==='application/pdf'){const link=document.createElement('a');link.href=url;link.target='_blank';link.textContent='Abrir PDF del ticket';target.replaceChildren(link)}else{const img=new Image();img.alt='Foto del ticket guardado';img.style='width:100%;height:auto';img.src=url;target.replaceChildren(img)}
  }catch(e){target.textContent=e.message}
}
async function undoReceipt(b,ov){
  const dialog=sheet('Deshacer importación',`<p>Se retirará el gasto de ${eur(b.total)} y se restaurarán las existencias y la lista de Compras afectadas por este ticket.</p><p class="hint">Si esos datos han cambiado después, se detendrá la operación. La foto seguirá en el historial de este dispositivo.</p><p data-undo-status role="status"></p>`,{saveLabel:'Deshacer compra',onSave:()=>{run();return false}});let busy=false;
  async function run(){if(busy)return;busy=true;const button=dialog.querySelector('[data-s=ok]');button.disabled=true;
    try{await receiptRemoteState();if(pushing||dirty())throw Error('Espera a que termine la sincronización.');clearTimeout(saveTimer);
      const operation=await dbRef.transactPatch('hogar/estado',state=>CasaReceipts.undo(state,b.id));const verified=await docRef.getServer(),current=verified.data().buys.find(x=>x.id===b.id);
      if(!current||(!current.voided&&!operation.result.restored))throw Error('Falta verificar el resultado. Reintenta deshacer este mismo ticket.');
      applyRemote(verified);mcCache.clear();dialog.remove();ov.remove();toast('Compra deshecha y verificada.');buysSheet();
    }catch(e){dialog.querySelector('[data-undo-status]').textContent=e.message}finally{busy=false;button.disabled=false}
  }
}
async function receiptDoubtPreviews(t,file,ov){
  if(!file)return;const url=URL.createObjectURL(file),image=new Image();
  try{await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url});if(!ov.isConnected)return;
    for(const canvas of ov.querySelectorAll('[data-doubt-preview]')){const line=t.lines[Number(canvas.dataset.doubtPreview)],box=line.readBox;if(!box)continue;const [x,y,r,b]=box,margin=.008,left=Math.max(0,x-margin),top=Math.max(0,y-margin),width=Math.min(1,r+margin)-left,height=Math.min(1,b+margin)-top;canvas.width=800;canvas.height=Math.max(40,Math.round(height*image.naturalHeight/(width*image.naturalWidth)*800));canvas.getContext('2d').drawImage(image,left*image.naturalWidth,top*image.naturalHeight,width*image.naturalWidth,height*image.naturalHeight,0,0,canvas.width,canvas.height)}
  }catch(e){/* La foto completa sigue disponible para revisar. */}finally{URL.revokeObjectURL(url)}
}

function pendingReceiptsHTML(){
  const pending=(S.buys||[]).filter(b=>b.receiptPending&&!b.voided);
  const drafts=receiptDrafts(),draftHTML=drafts.length?`<section class="ck-box" style="margin-top:12px;padding:14px;border:2px solid var(--accent)"><b>🧾 Tickets por terminar</b><p class="hint">La transcripción está conservada en este dispositivo. Continúa la revisión o el guardado sin repetir la lectura.</p>${drafts.map(d=>`<div style="display:flex;gap:8px;margin-top:6px"><button type="button" class="btn sec" style="flex:1;min-width:0;white-space:normal" data-act="ckReceiptDraft" data-id="${esc(d.id)}">${esc([d.ticket.store||'Sin comercio',d.ticket.date?relDate(d.ticket.date):'sin fecha',eur(d.ticket.total||0)].join(' · '))} · Retomar</button><button type="button" class="btn sec" style="flex:none;min-width:48px" data-act="ckReceiptDraftDrop" data-id="${esc(d.id)}" aria-label="Quitar este ticket pendiente">🗑️</button></div>`).join('')}</section>`:'';
  return draftHTML+(pending.length?`<section class="ck-box" style="margin-top:12px;padding:14px;border:2px solid var(--accent)"><b>📷 Tickets pendientes de comprobar</b><p class="hint">Comprueba también lo que compraste sin apuntarlo en la lista.</p>${pending.map(b=>`<button class="btn sec" style="width:100%;margin-top:6px" data-act="ckPendingReceipt" data-id="${esc(b.id)}">${esc(b.store)} · ${esc(b.date)} · Añadir ticket</button>`).join('')}</section>`:'');
}

function receiptDraftPrefix(){return 'casa-app-v1-ticket-draft:'+(window.CASA_FIREBASE?.projectId||'casa')+':'}
function receiptDrafts(){
  try{return Object.keys(localStorage).filter(key=>key.startsWith(receiptDraftPrefix())).map(key=>{try{return {...JSON.parse(localStorage.getItem(key)),key}}catch(e){return null}}).filter(d=>d?.id&&d.ticket&&Array.isArray(d.ticket.lines)).sort((a,b)=>b.at-a.at)}catch(e){return []}
}
async function receiptKeepDraft(ticket,options={},preferredKey=''){
  try{const identity=await CasaReceipts.identify(ticket),key=preferredKey&&preferredKey.startsWith(receiptDraftPrefix())?preferredKey:receiptDraftPrefix()+identity.id,id=key.slice(receiptDraftPrefix().length);
    localStorage.setItem(key,JSON.stringify({id,at:Date.now(),ticket:{...ticket,ocrLines:[]},options:{removePurchased:options.removePurchased!==false,matchId:options.matchId||'',confirmNew:!!options.confirmNew}}));return key;
  }catch(e){return ''}
}
function receiptDropDraft(key){try{if(key&&key.startsWith(receiptDraftPrefix()))localStorage.removeItem(key)}catch(e){}}
// Solo borra la lectura pendiente de este dispositivo: ni compras guardadas ni la foto
function discardReceiptDraft(id){
  const draft=receiptDrafts().find(d=>d.id===id);if(!draft)return;
  const saved=localStorage.getItem(draft.key);receiptDropDraft(draft.key);render();
  toast('Ticket pendiente quitado',()=>{try{localStorage.setItem(draft.key,saved)}catch(e){}render()});
}
async function resumeReceiptDraft(id){
  const draft=receiptDrafts().find(d=>d.id===id);if(!draft)return toast('No se encuentra la transcripción pendiente.');
  let file;try{if(draft.ticket.imageHash)file=await receiptDeadline(ReceiptArchive.get(draft.ticket.imageHash),1000,'Foto no disponible')}catch(e){}
  const ov=ticketReview(draft.ticket,draft.text||draft.ticket.lines.map(l=>l.sourceText||`${l.units} ${l.name} ${eur(l.price)}`).join('\n'),{file,draftKey:draft.key,filter:draft.options?.filter||'all',reasons:['Retoma el guardado. Si esta compra ya llegó a la casa, se reconocerá sin repetir el gasto ni sus productos.']});
  ov.querySelector('#f_rm').checked=draft.options?.removePurchased!==false;
  const choice=draft.options?.confirmNew?'__new':draft.options?.matchId||'';if([...ov.querySelector('#f_as').options].some(o=>o.value===choice))ov.querySelector('#f_as').value=choice;
}
// La foto ya se guardó con otra lectura: se ofrece sustituir esa compra y se deja elegida.
function receiptOfferReplace(ov,buy){
  const select=ov.querySelector('#f_as');if(!select||!buy?.id)return;
  const value='__replace:'+buy.id;
  if(![...select.options].some(o=>o.value===value)){const option=document.createElement('option');option.value=value;option.textContent=`Sustituir la compra guardada con esta foto: ${buy.store||'compra'} · ${buy.date} · ${eur(buy.total)}`;select.insertBefore(option,select.querySelector('option[value="__new"]'))}
  select.value=value;const details=select.closest('details');if(details)details.open=true;
  const status=ov.querySelector('[data-receipt-save-status]');if(status)status.textContent+=' Ya está elegido: pulsa «Guardar compra» para sustituirla.';
}
function receiptSaveError(e){return (e.message||'No se ha podido guardar. Reintenta este mismo ticket.')+(e.draftSaved?' La transcripción queda pendiente en Compras para retomarla sin repetir la foto.':'')}
function receiptDeadline(promise,ms,message){
  return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error(message)),ms);Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value)},error=>{clearTimeout(timer);reject(error)})});
}
function receiptSaveStatus(ov,message,error=false){
  let status=ov.querySelector('[data-receipt-save-status]');
  if(!status){status=document.createElement('p');status.dataset.receiptSaveStatus='';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style='flex-basis:100%;margin:0;font-weight:600';const actions=ov.querySelector('.actions');actions.style.flexWrap='wrap';actions.prepend(status)}
  status.style.color=error?'var(--danger)':'var(--ink)';status.textContent=message;
  const existing=ov.querySelector('#tkStatus');if(existing)existing.textContent=message;
  status.scrollIntoView({block:'nearest'});
}
async function saveReceiptPurchase(ticket,file,options={},progress=()=>{},previousDraft=''){
  const draftKey=await receiptKeepDraft(ticket,options,previousDraft);
  // El archivo local no bloquea la transacción; conserva también la foto de un
  // envío fallido para poder retomarlo después de cerrar la aplicación.
  const photoTask=file&&ticket.imageHash?receiptDeadline(ReceiptArchive.put(ticket.imageHash,file),2500,'El archivo de la foto no responde.').then(()=>'',()=> 'Compra guardada; no se ha podido conservar la foto en este dispositivo.'):Promise.resolve('');
  let result;
  try{result=await commitTicket(ticket,options,progress)}catch(e){e.draftSaved=!!draftKey;render();throw e}
  receiptDropDraft(draftKey);if(previousDraft!==draftKey)receiptDropDraft(previousDraft);
  // Otras lecturas pendientes de esta misma foto ya no hacen falta
  if(ticket.imageHash)for(const d of receiptDrafts())if(d.ticket.imageHash===ticket.imageHash)receiptDropDraft(d.key);
  render();
  if(file&&ticket.imageHash){
    progress('Compra verificada. Conservando la foto en este dispositivo…');
    const warning=await photoTask;if(warning)result.photoWarning=warning;
  }
  return result;
}
// Prepara la confirmación conjunta para comprobarla; solo se guarda después de
// pulsar Confirmar lectura y guardar. No rellena cantidades ni importes ausentes.
function receiptConfirmReading(t){
  return {...t,lines:t.lines.map(a=>({...a,...(a.reviewRequired||a.readConfidence<.9||a.plan?.associationReview?{lineValidated:true}:{})}))};
}
function receiptQuickPlan(t){
  const pending=(S.buys||[]).find(b=>b.id===t.pendingBuyId&&b.receiptPending),reasons=[...CasaReceipts.validate(receiptConfirmReading(t)).reasons];
  let confirmationRequired=t.ocrConfidence<85||t.lines.some(a=>!a.lineValidated&&(a.reviewRequired||a.readConfidence<.9));
  const ticket={...t,lines:t.lines.map(a=>{
    const defaults=receiptLineDefaults(a,t,pending),{plan,matches,credits,prior}=defaults;
    if(plan.associationReview&&!a.lineValidated)confirmationRequired=true;
    if(a.quantityObserved===false)reasons.push('Confirma las cantidades sin leer');
    if(plan.ambiguous||matches.length>1)reasons.push('Hay coincidencias que necesitan confirmación');
    if(pending&&!prior&&(a.safeImport&&credits.length&&plan.associationReview||credits.some(p=>(plan.mid&&p.mid===plan.mid)||receiptNameMatches(p.name,a.name))))reasons.push('Confirma lo ya registrado en casa');
    const existing=(S.pantry||[]).find(p=>p.id===plan.inventory);
    if(homeTabOn()&&existing&&existing.u!==plan.unit)reasons.push('Confirma la cantidad y unidad que añadir a casa');
    if(a.kg&&matches.length)reasons.push('Confirma las unidades de Compras del producto por peso');
    return {...a,plan};
  })};
  if(pending&&(pending.items||[]).some(i=>!ticket.lines.some(l=>(i.mid&&l.plan.mid===i.mid)||(l.safeImport?receiptMatchKey(i.name)===receiptMatchKey(l.name):receiptNameMatches(i.name,l.name)))))reasons.push('Hay productos del carro que no se han detectado');
  return {ok:reasons.length===0,confirmationRequired,reasons:[...new Set(reasons)],ticket};
}
function receiptSaving(ov,saving){
  ov.dataset.receiptSaving=String(saving);const cancel=ov.querySelector('[data-s="cancel"]');if(cancel)cancel.disabled=saving;
  ov.querySelector('[data-s="ok"]')?.setAttribute('aria-busy',String(saving));
  const hint=ov.querySelector('#tkActionHint');if(hint)hint.hidden=saving;
  if(ov.classList.contains('receipt-review-sheet')){if(saving){ov.receiptDisabled=new Map([...ov.querySelectorAll('.receipt-review-body input,.receipt-review-body select,.receipt-review-body textarea,.receipt-review-body button')].map(el=>[el,el.disabled]));ov.receiptDisabled.forEach((disabled,el)=>el.disabled=true)}else if(ov.receiptDisabled){ov.receiptDisabled.forEach((disabled,el)=>el.disabled=disabled);ov.receiptDisabled=null}}
  if(!ov.receiptBusyGuard){ov.receiptBusyGuard=true;ov.addEventListener('click',e=>{if(ov.dataset.receiptSaving==='true'&&(e.target===ov||e.target.closest('[data-s="cancel"]'))){e.preventDefault();e.stopImmediatePropagation()}},true)}
}

const receiptFieldNumber=field=>{let value=field?.value.trim();if(!value)return NaN;if(value.includes(','))value=value.replace(/\./g,'').replace(',','.');return Number(value)};
function receiptIssueField(ov,issue){
  if(issue?.row!==undefined){if(issue.field==='confirmation')return ov.querySelector(`[data-validate-line="${issue.row}"]`);const attribute={name:'nm',price:'pr',units:'units',unitPrice:'unitpr',stock:'stockqty',inventory:'pn',shopping:'shopping'}[issue.field];return attribute?ov.querySelector(`[data-${attribute}="${issue.row}"]`):null}
  return ov.querySelector(({store:'#f_sto',date:'#f_dt',total:'#f_tot'})[issue?.field]||'#f_tot');
}
function receiptFocusIssue(ov,issue){
  const field=receiptIssueField(ov,issue);if(!field)return;
  for(let parent=field.parentElement;parent&&parent!==ov;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
  field.focus({preventScroll:true});field.scrollIntoView({block:'center'});
}
function receiptRowFingerprint(ov,row){
  const i=row.dataset.receiptRow,values=['nm','pr','units','measure','unitpr','pn','stockqty','stockunit','shopping','purchased','credit','on'].map(key=>{const field=ov.querySelector(`[data-${key}="${i}"]`);if(!field)return null;if(key==='on')return field.checked;if(key==='unitpr'&&row.dataset.unitObserved!=='true')return null;if(key==='nm')return CasaReceipts.norm(field.value);if(['pr','units','unitpr','stockqty','purchased'].includes(key))return receiptFieldNumber(field);return field.value.trim()});return JSON.stringify(values);
}
function receiptKeepReviewDraft(ticket,text,options={}){
  try{const key=options.draftKey||receiptDraftPrefix()+'review-'+(ticket.imageHash?ticket.imageHash.slice(0,32):uid()),id=key.slice(receiptDraftPrefix().length);localStorage.setItem(key,JSON.stringify({id,at:Date.now(),kind:'review',text,ticket:{...ticket,ocrLines:[]},options:{removePurchased:options.removePurchased!==false,matchId:options.matchId==='__new'?'':options.matchId||'',confirmNew:options.matchId==='__new',filter:options.filter||'all'}}));return key}catch(e){return ''}
}
function receiptTextForEdit(t){
  const money=n=>Number.isFinite(n)?n.toFixed(2).replace('.',','):'',rows=t.lines.filter(l=>!l.excluded).map(l=>{
    if(l.kg)return l.name+'\n'+String(l.kg).replace('.',',')+' kg '+money(l.unit)+' '+money(l.price);
    return (l.quantityObserved&&Number.isFinite(l.units)?l.units+' ':'')+l.name+' '+(l.unitObserved?money(l.unit)+' ':'')+money(l.price);
  });return [t.store,t.date?t.date.split('-').reverse().join('/'):'','Descripción',...rows,'TOTAL '+money(t.total)].filter(Boolean).join('\n');
}
function receiptMergeCorrections(previous,next){
  const key=l=>CasaReceipts.norm(l.originalName||l.name),used=new Set(),lines=next.lines.map(line=>{
    const matches=previous.lines.filter(old=>[key(old),CasaReceipts.norm(old.name)].includes(key(line))),unique=next.lines.filter(l=>key(l)===key(line)).length===1;
    if(matches.length!==1||!unique)return line;const old=matches[0];used.add(old);
    if(!old.lineValidated&&!old.editedFields?.length)return line;
    const fields=new Set(old.editedFields||[]),result={...line,originalName:old.originalName||old.name,editedFields:[...fields],confirmedKey:old.confirmedKey||'',lineValidated:!!old.lineValidated,excluded:!!old.excluded};
    if(old.lineValidated||fields.has('nm')){result.name=old.name;result.nice=old.name}
    if(old.lineValidated||fields.has('pr'))result.price=old.price;
    if(old.lineValidated||fields.has('units')||fields.has('measure')){result.units=old.units;result.quantityObserved=old.quantityObserved;if(old.kg!==undefined)result.kg=old.kg;else delete result.kg}
    if(old.lineValidated||fields.has('unitpr')){result.unit=old.unit;result.unitObserved=old.unitObserved}
    else if(!result.unitObserved)result.unit=result.price/(result.kg||result.units);
    if(old.lineValidated||[...fields].some(f=>['units','measure','pn','stockqty','stockunit','shopping','purchased','credit'].includes(f))){result.plan=old.plan;result.reviewForm=old.reviewForm}
    return result;
  });
  for(const old of previous.lines)if(!used.has(old)&&(old.lineValidated||old.editedFields?.length))lines.push({...old,readBox:undefined,unmatchedCorrection:true});
  const result={...next,store:next.store||previous.store,date:next.date||previous.date,total:next.total>0?next.total:previous.total,lines,pendingBuyId:next.pendingBuyId||previous.pendingBuyId||'',editedHeaderFields:previous.editedHeaderFields||[]};for(const field of result.editedHeaderFields)result[field]=previous[field];return result;
}
function receiptShowPhoto(file){
  const url=URL.createObjectURL(file),pdf=/pdf/i.test((file.type||'')+' '+(file.name||'')),ov=sheet(pdf?'PDF del ticket':'Foto del ticket',pdf?`<p class="hint">Abre el PDF original para comprobar los artículos y el total.</p><a class="btn sec" href="${url}" target="_blank" rel="noopener">Abrir PDF original</a>`:`<p class="hint">Amplía la foto para comprobar los importes.</p><img class="receipt-full-photo" alt="Foto del ticket" src="${url}">`,{autoFocus:false});ov.classList.add('receipt-photo-sheet');const observer=new MutationObserver(()=>{if(!ov.isConnected){URL.revokeObjectURL(url);observer.disconnect()}});observer.observe(document.body,{childList:true,subtree:true});return ov;
}
function receiptReviewIssues(ov,t,source){
  const check=CasaReceipts.validate(receiptConfirmReading(t)),active=[...ov.querySelectorAll('[data-on]')].filter(el=>el.checked).map(el=>Number(el.dataset.on));
  check.issues=check.issues.map(issue=>({...issue,...(issue.index===undefined?{}:{row:active[issue.index]})}));
  const addIssue=issue=>{if(!check.issues.some(i=>i.row===issue.row&&i.field===issue.field&&i.message===issue.message))check.issues.push(issue);check.ok=false};
  if(t.date>today())addIssue({field:'date',message:'La fecha no puede ser posterior a hoy'});
  for(let index=0;index<active.length;index++){
    const row=active[index],line=t.lines[index];
    for(const [attribute,field,message] of [['pn','inventory','Elige el producto en casa o «No va a la despensa»'],['shopping','shopping','Elige qué quitar de Compras o «No quitar ninguno»']])if(ov.querySelector(`[data-${attribute}="${row}"]`).value==='__choose')addIssue({row,index,field,message});
    if(line.unitObserved&&!Number.isFinite(line.unit))addIssue({row,index,field:'unitPrice',message:'Falta el precio por unidad que aparece en el ticket'});
    if(Number.isFinite(line.price)&&Math.abs(line.price*100-Math.round(line.price*100))>1e-6)addIssue({row,index,field:'price',message:'El importe debe tener como máximo dos decimales'});
    if(line.unmatchedCorrection)addIssue({row,index,field:'name',message:'Esta corrección anterior no se ha encontrado en la nueva lectura. Comprueba si se repite y pulsa Listo para conservarla.'});
    if(line.unitObserved&&Number.isFinite(line.unit)&&Number.isFinite(line.kg||line.units)){
      const expected=Math.round(line.unit*(line.kg||line.units)*100)/100;
      for(const issue of check.issues)if(issue.row===row&&issue.message.includes('precio unitario')){issue.field='price';issue.message=`${line.kg||line.units} × ${eur(line.unit)} = ${eur(expected)}. Comprueba el importe de esta línea.`}
    }
  }
  ov.querySelectorAll('[aria-invalid="true"]').forEach(el=>{el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby')});
  const groups=[];let reviewCount=0,visibleRows=0;
  for(const row of ov.querySelectorAll('[data-receipt-row]')){
    const index=Number(row.dataset.receiptRow),problems=check.issues.filter(x=>x.row===index),note=ov.querySelector(`[data-line-issue="${index}"]`),label=ov.querySelector(`[data-review-label="${index}"]`),selected=active.includes(index),validated=row.dataset.lineValidated==='true';
    const messages=[...new Set(problems.map(x=>x.message))],signature=messages.join(' ');row.classList.toggle('receipt-row-error',problems.length>0);row.classList.toggle('receipt-excluded',!selected);
    if(problems.length&&signature!==row.dataset.issueSignature)row.open=true;row.dataset.issueSignature=signature;note.textContent=signature;note.hidden=!problems.length;
    const line=selected?t.lines[active.indexOf(index)]:null,association=!!line?.plan?.associationReview&&!line?.plan?.inventory,correction=source.lines[index]?.readCorrection,doubtful=(source.lines[index]?.readConfidence<.9||!!correction||association)&&!validated,needsReview=selected&&(problems.length>0||doubtful);if(needsReview)reviewCount++;
    row.hidden=ov.dataset.receiptFilter==='issues'&&!needsReview;if(!row.hidden)visibleRows++;
    const labels={units:'Revisar cantidad',price:'Revisar importe',unitPrice:'Revisar precio por unidad',stock:'Revisar cantidad para casa',inventory:'Elegir destino',shopping:'Elegir producto',name:'Revisar nombre'};
    label.textContent=!selected?'No se incluirá':problems.length?labels[problems[0].field]:validated?'✓ Revisado':doubtful?(association?'Sin vínculo seguro':correction==='quantity'?'Cantidad calculada':correction==='name'?'Nombre corregido':correction?'Importe ajustado':'Texto dudoso'):JSON.parse(row.dataset.editedFields).length?'Editado':'';
    const qty=receiptFieldNumber(ov.querySelector(`[data-units="${index}"]`)),price=receiptFieldNumber(ov.querySelector(`[data-pr="${index}"]`));
    const byKg=ov.querySelector(`[data-measure="${index}"]`).value==='kg';ov.querySelector(`[data-row-quantity="${index}"]`).textContent=qty>0?String(qty).replace('.',',')+(byKg?' kg':' ud'):'Sin cantidad';ov.querySelectorAll(`[data-qty-row="${index}"]`).forEach(b=>{b.hidden=byKg;if(b.dataset.qtyStep==='-1')b.disabled=!(qty>1)});
    ov.querySelector(`[data-quantity-label="${index}"]`).textContent=qty>0?'Cantidad':'Cantidad sin leer';
    ov.querySelector(`[data-row-price="${index}"]`).textContent=Number.isFinite(price)?eur(price):'Sin leer';ov.querySelector(`[data-row-name="${index}"]`).textContent=ov.querySelector(`[data-nm="${index}"]`).value||'Artículo '+(index+1);
    // Si se corrige el nombre, la foto de antes ya no vale
    const photo=ov.querySelector(`[data-row-photo="${index}"]`);if(photo&&photo.dataset.name!==ov.querySelector(`[data-nm="${index}"]`).value){photo.nextElementSibling.hidden=false;photo.remove()}
    const button=ov.querySelector(`[data-validate-line="${index}"]`);button.disabled=!selected;button.setAttribute('aria-label','Listo: '+ov.querySelector(`[data-nm="${index}"]`).value);ov.querySelector(`[data-line-validation="${index}"]`).textContent=validated?'Cambios revisados':'';
    ov.querySelector(`label[for="tkUnitPrice${index}"]`).textContent=ov.querySelector(`[data-measure="${index}"]`).value==='kg'?'Precio por kg':'Precio por unidad';
    const unit=receiptFieldNumber(ov.querySelector(`[data-unitpr="${index}"]`)),expected=Math.round(qty*unit*100)/100,calculated=ov.querySelector(`[data-use-calculated="${index}"]`);
    ov.querySelector(`[data-line-math="${index}"]`).textContent=qty>0&&Number.isFinite(unit)?qty+' × '+eur(unit)+' = '+eur(expected):'Comprueba la cantidad y el precio por unidad.';
    calculated.hidden=!(selected&&row.dataset.unitObserved==='true'&&qty>0&&Number.isFinite(unit)&&(!Number.isFinite(price)||Math.abs(CasaReceipts.cents(expected)-CasaReceipts.cents(price))>1));calculated.textContent='Usar importe calculado: '+eur(expected);
    if(problems.length)groups.push({row: index,issues:problems});
  }
  const panel=ov.querySelector('#tkIssues');panel.replaceChildren();
  const globalIssues=check.issues.filter(i=>i.row===undefined);for(const issue of globalIssues)groups.push({issues:[issue]});
  if(groups.length){const title=document.createElement('strong');title.textContent=groups.length===1?'Falta un dato por completar':'Datos por completar';panel.append(title)}
  for(const group of groups){const issue=group.issues[0],button=document.createElement('button');button.type='button';button.className='receipt-issue-link';button.dataset.receiptIssue=issue.row===undefined?issue.field:String(issue.row);const name=issue.row===undefined?'':ov.querySelector(`[data-nm="${issue.row}"]`).value||'Artículo '+(issue.row+1);button.textContent=name?name+' · '+group.issues.map(i=>i.message).join(' '):issue.message;button.onclick=()=>receiptFocusIssue(ov,issue);panel.append(button)}
  for(const issue of check.issues){const field=receiptIssueField(ov,issue);if(field){field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',issue.row===undefined?'tkIssues':'tkLineIssue'+issue.row)}}
  const delta=check.totalCents-check.sumCents,balanced=Number.isFinite(delta)&&delta===0&&check.totalCents>0;
  ov.querySelector('#tkBalance').classList.toggle('needs-review',!balanced);ov.querySelector('#tkTotalDisplay').textContent=check.totalCents>0?eur(check.totalCents/100):'Sin leer';ov.querySelector('#tkSumDisplay').textContent=eur(check.sumCents/100);ov.querySelector('#tkDeltaLabel').textContent=delta>0?'Falta por cuadrar':delta<0?'Sobra en los artículos':'Diferencia';ov.querySelector('#tkDeltaDisplay').textContent=Number.isFinite(delta)?eur(Math.abs(delta)/100):'—';
  ov.querySelector('#tkBalanceState').textContent=balanced?'✓ Importes iguales':Number.isFinite(delta)&&check.totalCents>0?'Pendiente de cuadrar':'Falta el total';
  ov.querySelector('#f_sum').textContent=balanced?'La suma coincide con el total del ticket.':delta>0?'Faltan '+eur(delta/100)+' en los artículos.':delta<0?'Sobran '+eur(-delta/100)+' en los artículos.':'Introduce el total que aparece en la foto.';
  ov.querySelector('#tkDifferenceHelp').hidden=balanced||!Number.isFinite(delta)||check.totalCents<=0;
  ov.querySelector('#tkAllCount').textContent=ov.querySelectorAll('[data-receipt-row]').length;ov.querySelector('#tkIssueCount').textContent=reviewCount;ov.querySelector('#tkLineCount').textContent='('+active.length+')';ov.querySelector('#tkFilterEmpty').hidden=visibleRows>0||ov.dataset.receiptFilter!=='issues';
  for(const filter of ov.querySelectorAll('[data-receipt-filter]')){const on=filter.dataset.receiptFilter===(ov.dataset.receiptFilter||'all');filter.classList.toggle('on',on);filter.setAttribute('aria-pressed',String(on))}
  ov.querySelector('#tkStoreLabel').textContent=t.store||'Añade el comercio';ov.querySelector('#tkDateLabel').textContent=CasaReceipts.validDate(t.date)?new Date(t.date+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'}):'Añade la fecha';
  ov.querySelector('#tkActionHint').textContent=check.ok?'Al guardar se confirman los artículos y se comprueba que no estén duplicados.':!balanced&&check.totalCents>0?(delta>0?'Faltan ':'Sobran ')+eur(Math.abs(delta)/100)+'. Corrige los importes o añade la línea que falte.':'Completa los campos señalados para guardar la compra.';
  // Solo si cambia: al tocar el botón tras editar un importe, reescribir su texto a mitad del toque hace que Safari lo ignore
  const okLabel=check.ok?'Guardar compra':check.issues.length?'Completar datos':ov.querySelector('#tkPhoto')?'Revisar con la foto':'Revisar importes';const okButton=ov.querySelector('[data-s="ok"]');if(okButton.textContent!==okLabel)okButton.textContent=okLabel;
  return check;
}
