/* Reparto en la app: una vez al día, al abrir Casa ya sincronizada, coloca la limpieza en días con hueco (reparto.js).
   Solo cambia fechas: nunca asigna tareas a nadie (eso se hace a mano, en «Para», dentro de la ficha). */
const repartoOn=()=>!(S.cook&&S.cook.repartoOff);
// Coloca la limpieza. Devuelve lo que ha movido (sin guardar: lo hace quien llama)
function repartoApply(){
 const t=today(),rows=CasaReparto.plan({tasks:S.tasks,today:t,people:(S.people||[]).slice(0,2),next:nextOcc,minutes:prioMinutes,flexible:softClean,start:S.cook?.lightDay===t?addDays(t,1):t}).filter(r=>r.to!==r.from);
 for(const r of rows){const x=find(S.tasks,r.id);if(x)x.date=r.to}
 if(rows.length){const ids=new Set(rows.map(r=>r.id));(S.routines||[]).forEach(r=>{if(r.linkedTasks&&!r.archived&&(r.taskIds||[]).some(id=>ids.has(id)))r.date=CasaCleaningLinks.effectiveDate(S,r)})}
 return rows;
}
// Una vez al día y solo con los datos al día (nunca con datos viejos de este móvil ni mientras se escribe)
function repartoAuto(){
 const t=today(),a=document.activeElement;
 if(!repartoOn()||(S.cook&&S.cook.repartoDay===t)||!canWrite||syncState!=='ok'||!lastSyncAt||dirty())return false;
 if(document.querySelector('.overlay')||a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return false;
 // La marca del día se guarda aparte: «Deshacer» devuelve las fechas, pero no hace que se vuelva a repartir
 S.cook={...(S.cook||{}),repartoDay:t};save();
 const rows=repartoApply();save();
 if(rows.length)toastUndo(rows.length===1?`«${rows[0].title}» pasa al ${relDate(rows[0].to).toLowerCase()} para no cargar el día`:`He repartido ${rows.length} tareas de limpieza para no cargar ningún día`,7000);
 return true;
}
{const run=()=>{try{repartoAuto()}catch(e){console.error(e)}};setInterval(run,20000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(run,2500)});setTimeout(run,4000)}
// Tareas casi iguales: preguntar si son la misma
const repartoSimilar=()=>CasaReparto.similar(S.tasks,(S.cook&&S.cook.distintas)||[]);
function repartoSimilarSheet(){
 const list=repartoSimilar();if(!list.length){toast('No hay tareas casi iguales');return}
 const {key,a,b}=list[0],line=x=>`<li><b>${esc(x.title)}</b><br><small>${esc([x.date?relDate(x.date):'Sin fecha',x.repeat&&x.repeat!=='none'?repLabel(x).toLowerCase():'',lastDoneLabel(x)].filter(Boolean).join(' · '))}</small></li>`;
 const ov=sheet('¿Son la misma tarea?',`<ul class="same-tasks">${line(a)}${line(b)}</ul><p class="hint">Si son la misma, elige cuál se queda: conserva el historial de las dos. Si no, no te lo vuelvo a preguntar.</p>
  <button type="button" class="btn" data-same="a" style="width:100%;margin-top:8px">Dejar «${esc(a.title)}»</button><button type="button" class="btn" data-same="b" style="width:100%;margin-top:8px">Dejar «${esc(b.title)}»</button><button type="button" class="btn sec" data-same="no" style="width:100%;margin-top:8px">Son distintas</button>`,{autoFocus:false});
 ov.addEventListener('click',e=>{const k=e.target.closest('[data-same]')?.dataset.same;if(!k)return;const x=find(S.tasks,a.id),y=find(S.tasks,b.id);ov.remove();if(!x||!y)return;
  if(k==='no'){S.cook={...(S.cook||{}),distintas:[...((S.cook&&S.cook.distintas)||[]),key].slice(-200)};save();toast('Apuntado: son distintas')}
  else{const keep=k==='a'?x:y,drop=k==='a'?y:x;Object.assign(keep,CasaReparto.join(keep,drop));S.tasks=S.tasks.filter(t=>t.id!==drop.id);
   (S.routines||[]).forEach(r=>{if((r.taskIds||[]).includes(drop.id)){r.taskIds=r.taskIds.filter(id=>id!==drop.id);if(r.linkedTasks&&!r.archived&&r.taskIds.length)r.date=CasaCleaningLinks.effectiveDate(S,r);if(r.linkedTasks&&!r.taskIds.length)r.archived=true}});
   if(drop.remind)CasaAvisos.cancel(avisosCtx(),'tr-'+drop.id);save();toastUndo(`Se queda «${keep.title}»`)}
  if(repartoSimilar().length)repartoSimilarSheet()});
 return ov;
}
// En Tareas → Todas, solo si las hay
function similarNote(){const n=repartoSimilar().length;return n?`<button type="button" class="late-note" data-act="similarTasks"><span aria-hidden="true">👯</span><span><b>${n===1?'Hay dos tareas casi iguales':`Hay ${n} parejas de tareas casi iguales`}</b><small>Dime si son la misma</small></span><span aria-hidden="true">›</span></button>`:''}
Object.assign(TASKS_ACT,{similarTasks:()=>repartoSimilarSheet(),repartoToggle:()=>{S.cook={...(S.cook||{}),repartoOff:!(S.cook&&S.cook.repartoOff)};save();toastUndo(S.cook.repartoOff?'La limpieza atrasada se queda donde está':'La limpieza atrasada se recoloca sola')}});
