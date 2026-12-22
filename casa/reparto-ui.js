/* Reparto en la app: una vez al día, al abrir Casa ya sincronizada, coloca la limpieza y da los turnos (reparto.js). */
const repartoPeople=()=>(S.people||[]).slice(0,2);
const repartoOn=()=>repartoPeople().length===2&&!(S.cook&&S.cook.repartoOff);
// Lo pendiente de un día: lo de esa fecha y lo básico o fijo que viene de antes (lo que se ve en Hoy)
const repartoDay=day=>(S.tasks||[]).filter(x=>x&&!x.done&&x.lastDone!==day&&tzDate(x.date)&&(x.date===day||day===today()&&x.date<day&&!softClean(x)));
// De quién es una tarea hoy (o el día que se diga): id de la persona, o '' si es de los dos
const taskOwner=(x,day=today())=>repartoOn()?CasaReparto.ownerOf(x,day):(x.who&&x.who!=='ambos'?x.who:'');
/* Para pintar «Hoy»: {people:[{id,name,tasks,done,minutes}],both:[tareas de los dos]} */
function repartoToday(){
 const t=today(),pend=collapseDups(repartoDay(t).sort(byDateTime)),done=(S.tasks||[]).filter(x=>x&&taskDoneDay(x)===t);
 const people=repartoPeople().map(p=>{const tasks=pend.filter(x=>taskOwner(x,t)===p.id);return{id:p.id,name:p.name,tasks,done:done.filter(x=>(x.done?x.doneBy:x.lastDoneBy)===p.name||!(x.done?x.doneBy:x.lastDoneBy)&&taskOwner(x,t)===p.id),minutes:tasks.reduce((n,x)=>n+prioMinutes(x),0)}});
 return{people,both:pend.filter(x=>!people.some(p=>p.id===taskOwner(x,t)))};
}
function repartoTurns(day){
 let n=0;const done=(S.tasks||[]).filter(x=>x&&taskDoneDay(x)===day&&x.turn&&x.turn.day===day).map(x=>({...x,done:true}));
 const got=CasaReparto.turns({tasks:[...repartoDay(day),...done],day,people:repartoPeople(),minutes:prioMinutes});
 for(const [id,who] of Object.entries(got)){const x=find(S.tasks,id);if(x&&!x.done){x.turn={day,who};n++}}
 return n;
}
// Coloca la limpieza y da los turnos de hoy y mañana. Devuelve lo que ha movido (sin guardar: lo hace quien llama)
function repartoApply(){
 const t=today(),rows=CasaReparto.plan({tasks:S.tasks,today:t,people:repartoPeople(),next:nextOcc,minutes:prioMinutes,flexible:softClean,start:S.cook?.lightDay===t?addDays(t,1):t}).filter(r=>r.to!==r.from);
 for(const r of rows){const x=find(S.tasks,r.id);if(x)x.date=r.to}
 if(rows.length){const ids=new Set(rows.map(r=>r.id));(S.routines||[]).forEach(r=>{if(r.linkedTasks&&!r.archived&&(r.taskIds||[]).some(id=>ids.has(id)))r.date=CasaCleaningLinks.effectiveDate(S,r)})}
 repartoTurns(t);repartoTurns(addDays(t,1));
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
Object.assign(TASKS_ACT,{similarTasks:()=>repartoSimilarSheet(),repartoToggle:()=>{S.cook={...(S.cook||{}),repartoOff:!(S.cook&&S.cook.repartoOff)};save();toastUndo(S.cook.repartoOff?'La limpieza ya no se reparte sola':'La limpieza se reparte sola cada día')}});
