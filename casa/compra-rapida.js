/* Modo compra: lista a pantalla completa con fotos reales, progreso y
   estimaciones. Usa la lista y las acciones existentes, sin duplicar datos. */
let shopLock=null;
const shopModeEl=()=>document.querySelector('.shop-mode');
function shopModeHTML(){
 const L=curList(),items=S.items.filter(i=>i.listId===L.id),pend=items.filter(i=>!i.done),done=items.filter(i=>i.done).sort((a,b)=>(b.doneAt||0)-(a.doneAt||0));
 const prices=shoppingPrices(items),all=shoppingPriceSummary(items,prices),cart=shoppingPriceSummary(done,prices);
 const row=i=>{
  const u=i.units||1,sub=[u>1?`<b>${u} unidades</b>`:'',i.qty?esc(i.qty.replace(/^\d+ × /,'')):''].filter(Boolean).join(' · ');
  const ph=itemPhoto(i),pic=`<span class="shop-ph">${ph?`<img data-habit-img src="${esc(imgUrl(ph.path,192))}" alt="" title="${esc(ph.label)}" loading="eager">`:''}<span ${ph?'hidden':''} aria-hidden="true">🛒</span></span>`;
  return`<li class="shop-line ${i.done?'is-done':''}"><button type="button" class="shop-row ${i.done?'on':''}" data-act="toggleItem" data-id="${esc(i.id)}" aria-pressed="${!!i.done}"><span class="shop-ck" aria-hidden="true">${i.done?'✓':''}</span>${pic}<span class="shop-t">${esc(i.name)}${sub?`<small>${sub}</small>`:''}</span></button><div class="shop-line-price"><b>${shoppingPriceLabel(prices.get(i.id))}</b>${i.done?'':`<div class="ck-qty"><button type="button" class="ck-st sm" data-act="itemStep" data-id="${esc(i.id)}" data-v="-1" aria-label="${u>1?'Una unidad menos de ':'Quitar '}${esc(i.name)}">${u>1?'−':'🗑'}</button><span class="ck-u2">${u}</span><button type="button" class="ck-st sm plus" data-act="itemStep" data-id="${esc(i.id)}" data-v="1" aria-label="Una unidad más de ${esc(i.name)}">+</button></div>`}</div></li>`;
 };
 const secs=[...S.sections,...new Set(pend.map(i=>i.section||'Otros').filter(s=>!S.sections.includes(s)))];
 const groups=secs.map(s=>[s,pend.filter(i=>(i.section||'Otros')===s)]).filter(g=>g[1].length);
 const body=!items.length?'<p class="shop-empty">La lista está vacía.</p>':(pend.length?groups.map(([s,l])=>`<h3>${esc(s)}</h3><ul>${l.map(row).join('')}</ul>`).join(''):'<p class="shop-empty">🎉 ¡Lo llevas todo!</p>')+(done.length?`<h3>En el carro · ${done.length}</h3><ul>${done.map(row).join('')}</ul>`:'');
 return`<header><b>${esc(listName(L))}</b><button type="button" class="btn sec" data-act="shopModeClose">Salir</button><span role="status">${pend.length?`Quedan ${pend.length}`:'Todo cogido'}</span></header>
   <div class="shop-progress"><div><strong>${done.length} de ${items.length} en el carro</strong><small>${shoppingEstimateNote(cart)}</small></div><progress max="${Math.max(1,items.length)}" value="${done.length}" aria-label="Progreso de la compra"></progress><div class="shop-progress-money"><span><small>Carro ahora</small><b>${shoppingEstimateText(cart)}</b></span><span><small>Cesta prevista</small><b>${shoppingEstimateText(all)}</b></span></div>${shoppingEstimateNote(all)?`<small class="shop-price-note">${shoppingEstimateNote(all)}</small>`:''}</div>
   <form class="shop-add" aria-label="Añadir algo al vuelo"><input class="field" id="shopQuickItem" aria-label="Añadir producto" placeholder="Añadir algo al vuelo…" autocomplete="off" enterkeyhint="done" maxlength="160"><button type="submit" class="btn" aria-label="Añadir a la lista">+</button></form>
   <div class="shop-body">${body}</div><footer><button type="button" class="btn sec shop-scan" data-act="scanProduct" aria-label="Escanear código de barras">🔎 Escanear</button>${done.length?`<button type="button" class="btn" data-act="shopModeEnd">Terminar (${done.length})</button>`:''}</footer>`;
}
// Se vuelve a pintar con cada cambio (también los de la otra persona), sin mover la lista de sitio ni perder lo que se escribe.
function shopModeDraw(){
 const el=shopModeEl();if(!el)return;
 const y=el.querySelector('.shop-body')?.scrollTop||0,active=document.activeElement,focus=active?.closest?.('.shop-mode [data-act]')?.dataset,field=el.querySelector('#shopQuickItem');
 const next=document.createElement('template');next.innerHTML=shopModeHTML();
 if(!field)replaceProductResults(el,next.content);
 else{
  // No sustituir el formulario: conserva el nodo real, teclado, selección e IME.
  for(const selector of ['header','.shop-progress','footer'])el.querySelector(selector).replaceWith(next.content.querySelector(selector));
  replaceProductResults(el.querySelector('.shop-body'),next.content.querySelector('.shop-body'));
 }
 el.querySelector('.shop-body').scrollTop=y;
 if(focus&&document.activeElement!==field)[...el.querySelectorAll('[data-act]')].find(b=>b.dataset.id===focus.id&&b.dataset.act===focus.act&&b.dataset.v===focus.v)?.focus({preventScroll:true});
}
function shopQuickAdd(el){
 const q=el.querySelector('#shopQuickItem'),name=q.value.trim();if(!name)return;
 // No se marca como comprado hasta que el usuario tache: el alta normal mantiene
 // la categoría, foto orientativa y control de duplicados.
 q.value='';
 if(addToList({name,section:autoSection(name)},curList().id)){toast(name+' a la lista');el.querySelector('#shopQuickItem')?.focus({preventScroll:true})}
 else if(el.isConnected){el.querySelector('#shopQuickItem').value=name}
}
// La pantalla no se apaga mientras se compra (si el móvil lo permite).
async function shopModeAwake(){
 if(!shopModeEl()||document.hidden||shopLock||!navigator.wakeLock)return;
 try{const lock=await navigator.wakeLock.request('screen');if(!shopModeEl()){lock.release();return}shopLock=lock;lock.addEventListener('release',()=>{if(shopLock===lock)shopLock=null})}catch(e){}
}
function shopModeOpen(){
 if(shopModeEl())return;
 const el=document.createElement('section');el.className='shop-mode';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Modo compra');
 el.addEventListener('keydown',e=>{if(e.key==='Escape')shopModeClose()});
 el.addEventListener('submit',e=>{if(e.target.matches('.shop-add')){e.preventDefault();shopQuickAdd(el)}});
 document.body.appendChild(el);document.body.classList.add('shopping-now');shopModeDraw();el.querySelector('[data-act=shopModeClose]').focus({preventScroll:true});shopModeAwake();
}
function shopModeClose(){
 shopModeEl()?.remove();document.body.classList.remove('shopping-now');
 if(shopLock){shopLock.release().catch(()=>{});shopLock=null}
 document.querySelector('#app [data-act=shopMode]')?.focus({preventScroll:true});
}
document.addEventListener('visibilitychange',shopModeAwake);
Object.assign(CK_ACT,{shopMode:shopModeOpen,shopModeClose,shopModeEnd:()=>{shopModeClose();CK_ACT.clearDone()}});
