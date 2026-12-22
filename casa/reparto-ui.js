/* Reparto en la app: una vez al día, al abrir Casa ya sincronizada, coloca la limpieza en días con hueco (reparto.js).
   Solo cambia fechas: nunca asigna tareas a nadie (eso se hace a mano, en «Para», dentro de la ficha). */
const repartoOn=()=>!(S.cook&&S.cook.repartoOff);
// ¿Es una tarea de fuera (terraza, patio, entrada…) y ese día dan lluvia? Sin previsión, no se sabe: no
const rainOn=(x,day)=>{if(!CasaHousePlan.isOutdoor(x))return false;const c=houseWxFor(houseWxPlace()),d=c&&c.days.find(d=>d.date===day);return !!(d&&CasaHousePlan.isWet(d))};
// Antes de repartir se espera un momento a tener la previsión de hoy (si no llega, se reparte sin ella)
const REPARTO_V=4,repartoOpened=Date.now();
let repartoNone='';
function repartoWaitWeather(){
 const place=houseWxPlace();if(!place)return false;
 const c=houseWxFor(place);if(c&&c.days.some(d=>d.date===today())&&Date.now()-c.at<6*3600e3)return false;
 houseWxRefresh(false);return Date.now()-repartoOpened<8e3;
}
// Qué se movería hoy (no cambia nada) · repartoApply lo aplica y devuelve lo movido (sin guardar: lo hace quien llama)
const repartoRows=(force=false)=>{const t=today();return CasaReparto.plan({tasks:S.tasks,force,today:t,rain:rainOn,next:nextOcc,minutes:prioMinutes,flexible:softClean,start:S.cook?.lightDay===t?addDays(t,1):t}).filter(r=>r.to!==r.from)};
function repartoApply(rows=repartoRows()){
 for(const r of rows){const x=find(S.tasks,r.id);if(x){if(!CasaReparto.waiting(x))x.calmSince=r.from;x.date=r.to;delete x.manualDate;delete x.manualOn;delete x.manualFirm}}
 if(rows.length){const ids=new Set(rows.map(r=>r.id));(S.routines||[]).forEach(r=>{if(r.linkedTasks&&!r.archived&&(r.taskIds||[]).some(id=>ids.has(id)))r.date=CasaCleaningLinks.effectiveDate(S,r)})}
 return rows;
}
// En Hoy, si hay más tareas del tope (sin contar lo básico diario): un botón que reparte la limpieza y, si aun así
// son muchas, deja elegir cuáles se quedan
const repartoToday=()=>repartoRows(true).filter(r=>r.from===today());
const repartoPending=()=>S.tasks.filter(x=>!x.done&&x.date===today()&&x.lastDone!==today()&&!CasaCleaningPace.basic(x));
function repartoTodayNote(){
 const n=repartoToday().length,all=repartoPending().filter(x=>!x.urgent).length;if(!n&&all<=CasaReparto.capFor(today()).count)return'';
 return `<button type="button" class="late-note" style="margin-top:12px" data-act="repartoHoy"><span aria-hidden="true">🍃</span><span><b>Son muchas para un día</b><small>${n?`Pasar ${n===1?'1 tarea de limpieza':n+' tareas de limpieza'} a otros días`:'Elegir cuáles dejo para hoy'}</small></span><span aria-hidden="true">›</span></button>`;
}
function repartoHoy(){
 const all=repartoRows(true),rows=all.filter(r=>r.from===today());if(!rows.length)return repartoChoose();
 repartoApply(all);save();toastUndo(rows.length===1?`«${rows[0].title}» pasa al ${relDate(rows[0].to).toLowerCase()}`:`${rows.length} tareas repartidas en otros días`,7000);
}
function repartoChoose(){
 const list=repartoPending().sort((a,b)=>(b.urgent?1:0)-(a.urgent?1:0)||(b.time?1:0)-(a.time?1:0)),cap=CasaReparto.capFor(today()).count;
 return sheet('¿Cuáles dejas para hoy?',`<p class="hint">Lo que no marques pasa a otros días con hueco. No se borra nada.</p><div class="home-checklist">${list.map((t,i)=>`<label><input type="checkbox" data-hoy-keep="${esc(t.id)}" ${i<cap||t.urgent||t.time?'checked':''} ${t.urgent?'disabled':''}><span>${esc(t.title)}</span></label>`).join('')}</div>`,{saveLabel:'Repartir el resto',autoFocus:false,onSave:ov=>{
  const ids=[...ov.querySelectorAll('[data-hoy-keep]:not(:checked)')].map(el=>el.dataset.hoyKeep);if(!ids.length)return;
  const rows=CasaReparto.spread({tasks:S.tasks,today:today(),ids,minutes:prioMinutes,rain:rainOn});repartoApply(rows);save();toastUndo(rows.length===1?`«${rows[0].title}» pasa al ${relDate(rows[0].to).toLowerCase()}`:`${rows.length} tareas repartidas en otros días`,7000);
 }});
}
// Junta dos tareas en una: se queda «keep» con el historial de las dos, y las rutinas dejan de apuntar a la otra
function repartoJoin(keep,drop){
 Object.assign(keep,CasaReparto.join(keep,drop));S.tasks=S.tasks.filter(t=>t.id!==drop.id);
 (S.routines||[]).forEach(r=>{if((r.taskIds||[]).includes(drop.id)){r.taskIds=r.taskIds.filter(id=>id!==drop.id);if(r.linkedTasks&&!r.archived&&r.taskIds.length)r.date=CasaCleaningLinks.effectiveDate(S,r);if(r.linkedTasks&&!r.taskIds.length)r.archived=true}});
}
// La misma tarea dos veces el mismo día (mismo nombre): se queda una. Sin «true» solo dice cuántas sobran
function repartoJoinRepeated(apply=false){
 const groups=CasaReparto.repeated(S.tasks,CasaMama.period).map(g=>g.filter((t,i)=>!i||!t.remind)).filter(g=>g.length>1),n=groups.reduce((n,g)=>n+g.length-1,0);
 if(apply&&n){saveLocalBackup('antes-de-quitar-repetidas-'+Date.now(),clone(S),'Antes de quitar tareas repetidas');for(const [keep,...rest] of groups)rest.forEach(d=>repartoJoin(keep,d))}
 return n;
}
// Una vez al día y solo con los datos al día (nunca con datos viejos de este móvil ni mientras se escribe)
function repartoAuto(){
 const t=today(),a=document.activeElement;
 if(!repartoOn()||(S.cook&&S.cook.repartoDay===t&&S.cook.repartoV===REPARTO_V)||!canWrite||syncState!=='ok'||!lastSyncAt||pushing)return false;
 if(document.querySelector('.overlay')||a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return false;
 if(repartoWaitWeather())return false;
 const joined=repartoJoinRepeated();
 // Si no hay nada que mover, no se guarda nada (ni se molesta a quien esté haciendo otra cosa)
 if(repartoNone===t)return false;
 let rows=repartoRows();if(!rows.length&&!joined){repartoNone=t;return false}
 // La marca del día se guarda aparte: «Deshacer» devuelve las fechas, pero no hace que se vuelva a repartir
 S.cook={...(S.cook||{}),repartoDay:t,repartoV:REPARTO_V};save();
 if(joined){repartoJoinRepeated(true);rows=repartoRows()}
 repartoApply(rows);save();
 const twice=joined?` · ${joined===1?'Quitada 1 tarea repetida':`Quitadas ${joined} tareas repetidas`}`:'';
 if(!rows.length)toastUndo(twice.slice(3),7000);
 else toastUndo((rows.length===1?`«${rows[0].title}» pasa al ${relDate(rows[0].to).toLowerCase()} ${rows[0].rain?'porque dan lluvia':'para no cargar el día'}`:`He movido ${rows.length} tareas de limpieza para no juntar muchas el mismo día${rows.some(r=>r.rain)?' ni limpiar fuera con lluvia':''}`)+twice,7000);
 return true;
}
{const run=()=>{try{repartoAuto()}catch(e){console.error(e)}};setInterval(run,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(run,2500)});setTimeout(run,4000);setTimeout(run,9000)}
// Tareas casi iguales: preguntar si son la misma
const repartoSimilar=()=>CasaReparto.similar(S.tasks,(S.cook&&S.cook.distintas)||[]);
function repartoSimilarSheet(){
 const list=repartoSimilar();if(!list.length){toast('No hay tareas casi iguales');return}
 const {key,a,b}=list[0],line=x=>`<li><b>${esc(x.title)}</b><br><small>${esc([x.date?relDate(x.date):'Sin fecha',x.repeat&&x.repeat!=='none'?repLabel(x).toLowerCase():'',lastDoneLabel(x)].filter(Boolean).join(' · '))}</small></li>`;
 const ov=sheet('¿Son la misma tarea?',`<ul class="same-tasks">${line(a)}${line(b)}</ul><p class="hint">Si son la misma, elige cuál se queda: conserva el historial de las dos. Si no, no te lo vuelvo a preguntar.</p>
  <button type="button" class="btn" data-same="a" style="width:100%;margin-top:8px">Dejar «${esc(a.title)}»</button><button type="button" class="btn" data-same="b" style="width:100%;margin-top:8px">Dejar «${esc(b.title)}»</button><button type="button" class="btn sec" data-same="no" style="width:100%;margin-top:8px">Son distintas</button>`,{autoFocus:false});
 ov.addEventListener('click',e=>{const k=e.target.closest('[data-same]')?.dataset.same;if(!k)return;const x=find(S.tasks,a.id),y=find(S.tasks,b.id);ov.remove();if(!x||!y)return;
  if(k==='no'){S.cook={...(S.cook||{}),distintas:[...((S.cook&&S.cook.distintas)||[]),key].slice(-200)};save();toast('Apuntado: son distintas')}
  else{const keep=k==='a'?x:y,drop=k==='a'?y:x;repartoJoin(keep,drop);
   if(drop.remind)CasaAvisos.cancel(avisosCtx(),'tr-'+drop.id);save();toastUndo(`Se queda «${keep.title}»`)}
  if(repartoSimilar().length)repartoSimilarSheet()});
 return ov;
}
// En Tareas → Todas, solo si las hay
function similarNote(){const n=repartoSimilar().length;return n?`<button type="button" class="late-note" data-act="similarTasks"><span aria-hidden="true">👯</span><span><b>${n===1?'Hay dos tareas casi iguales':`Hay ${n} parejas de tareas casi iguales`}</b><small>Dime si son la misma</small></span><span aria-hidden="true">›</span></button>`:''}
Object.assign(TASKS_ACT,{similarTasks:()=>repartoSimilarSheet(),repartoHoy:()=>repartoHoy(),repartoToggle:()=>{S.cook={...(S.cook||{}),repartoOff:!(S.cook&&S.cook.repartoOff)};save();toastUndo(S.cook.repartoOff?'La limpieza atrasada se queda donde está':'La limpieza atrasada se recoloca sola')}});
