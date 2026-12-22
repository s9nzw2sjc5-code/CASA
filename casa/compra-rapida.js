/* Modo compra: la lista a pantalla completa, con letra grande, para tachar con el pulgar en la tienda.
   Usa las mismas acciones que la lista normal (toggleItem, clearDone): no guarda nada propio. */
let shopLock=null;
const shopModeEl=()=>document.querySelector('.shop-mode');
function shopModeHTML(){
 const L=curList(),items=S.items.filter(i=>i.listId===L.id),pend=items.filter(i=>!i.done),done=items.filter(i=>i.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
 const row=i=>{const u=i.units||1,sub=[u>1?`<b>${u} unidades</b>`:'',!i.mid&&i.qty?esc(i.qty):''].filter(Boolean).join(' · ');
  const ph=itemPhoto(i),pic=`<span class="shop-ph">${ph?`<img data-habit-img src="${esc(imgUrl(ph.path,192))}" alt="" title="${esc(ph.label)}" loading="eager">`:''}<span ${ph?'hidden':''} aria-hidden="true">🛒</span></span>`;
  return`<li><button type="button" class="shop-row ${i.done?'on':''}" data-act="toggleItem" data-id="${esc(i.id)}" aria-pressed="${!!i.done}"><span class="shop-ck" aria-hidden="true">${i.done?'✓':''}</span>${pic}<span class="shop-t">${esc(i.name)}${sub?`<small>${sub}</small>`:''}</span></button></li>`};
 const secs=[...S.sections,...new Set(pend.map(i=>i.section||'Otros').filter(s=>!S.sections.includes(s)))];
 const groups=secs.map(s=>[s,pend.filter(i=>(i.section||'Otros')===s)]).filter(g=>g[1].length);
 const body=!items.length?'<p class="shop-empty">La lista está vacía.</p>':(pend.length?groups.map(([s,l])=>`<h3>${esc(s)}</h3><ul>${l.map(row).join('')}</ul>`).join(''):'<p class="shop-empty">🎉 ¡Lo llevas todo!</p>')+(done.length?`<h3>En el carro · ${done.length}</h3><ul>${done.map(row).join('')}</ul>`:'');
 return`<header><b>${esc(listName(L))}</b><span role="status">${pend.length?`Quedan ${pend.length}`:'Todo cogido'}</span></header><div class="shop-body">${body}</div><footer><button type="button" class="btn sec" data-act="shopModeClose">Salir</button><button type="button" class="btn sec shop-scan" data-act="scanProduct" aria-label="Escanear código de barras">🔎 Escanear</button>${done.length?`<button type="button" class="btn" data-act="shopModeEnd">Terminar (${done.length})</button>`:''}</footer>`;
}
// Se vuelve a pintar con cada cambio (también los de la otra persona), sin mover la lista de sitio
function shopModeDraw(){
 const el=shopModeEl();if(!el)return;
 const y=el.querySelector('.shop-body')?.scrollTop||0,focus=document.activeElement?.closest?.('.shop-mode [data-id]')?.dataset.id;
 // Las fotos ya cargadas se reutilizan: al tachar no parpadean
 const next=document.createElement('template');next.innerHTML=shopModeHTML();replaceProductResults(el,next.content);el.querySelector('.shop-body').scrollTop=y;
 if(focus)[...el.querySelectorAll('[data-id]')].find(b=>b.dataset.id===focus)?.focus({preventScroll:true});
}
// La pantalla no se apaga mientras se compra (si el móvil lo permite)
async function shopModeAwake(){
 if(!shopModeEl()||document.hidden||shopLock||!navigator.wakeLock)return;
 try{const lock=await navigator.wakeLock.request('screen');if(!shopModeEl()){lock.release();return}shopLock=lock;lock.addEventListener('release',()=>{if(shopLock===lock)shopLock=null})}catch(e){}
}
function shopModeOpen(){
 if(shopModeEl())return;
 const el=document.createElement('section');el.className='shop-mode';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Modo compra');
 el.addEventListener('keydown',e=>{if(e.key==='Escape')shopModeClose()});
 document.body.appendChild(el);document.body.classList.add('shopping-now');shopModeDraw();el.querySelector('footer .btn').focus({preventScroll:true});shopModeAwake();
}
function shopModeClose(){
 shopModeEl()?.remove();document.body.classList.remove('shopping-now');
 if(shopLock){shopLock.release().catch(()=>{});shopLock=null}
}
document.addEventListener('visibilitychange',shopModeAwake);
Object.assign(CK_ACT,{shopMode:shopModeOpen,shopModeClose,shopModeEnd:()=>{shopModeClose();CK_ACT.clearDone()}});
