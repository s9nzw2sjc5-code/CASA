/* Tareas con dos vistas, «Por zonas» y «Todas» (lo de hoy está en Hoy): las mismas tareas de siempre, más fáciles de encontrar.
   Nada se guarda aparte: solo cambia cómo se enseñan. «Todas» es la vista completa de antes. */
'use strict';
// Zonas agrupadas como en casa (las del plan de limpieza) y, para las tareas propias, por su título
const TASK_ZONES=[
 {id:'banos',icon:'🛁',name:'Baños',plan:['banoPrincipal','banoInvitados','aseo'],re:/\b(bano|banos|aseo|inodoro|ducha|lavabo|mampara|espejo|vater|water)\b/},
 {id:'cocina',icon:'🍳',name:'Cocina',plan:['cocina'],re:/\b(cocina|nevera|frigorifico|horno|microondas|campana|vitro|vitroceramica|fregadero|lavavajillas|encimera)\b/},
 {id:'salon',icon:'🛋️',name:'Salón y entrada',plan:['salon','estarSotano','entrada'],re:/\b(salon|sofa|recibidor|entrada|sotano)\b/},
 {id:'dormitorios',icon:'🛏️',name:'Dormitorios',plan:['dormitorio','invitados'],re:/\b(dormitorio|habitacion|sabanas|cama|colchon|colchones|invitados)\b/},
 {id:'colada',icon:'🧺',name:'Colada',plan:['ropa','lavadero','secadora'],re:/\b(ropa|lavadora|lavadoras|colada|tender|doblar|plancha|planchar|secadora|lavadero)\b/},
 {id:'ventanas',icon:'🪟',name:'Ventanas y persianas',plan:['ventanas'],re:/\b(ventana|ventanas|cristal|cristales|persiana|persianas|cortina|cortinas|rieles)\b/},
 {id:'exterior',icon:'🌿',name:'Patio y terraza',plan:['patio','terraza'],re:/\b(patio|terraza|plantas|jardin|regar|canaletas)\b/},
 {id:'estancias',icon:'🧰',name:'Escaleras, garaje y almacén',plan:['escaleras','garaje','almacen','taller','gimnasio'],re:/\b(escalera|escaleras|garaje|almacen|taller|gimnasio|trastero)\b/},
 {id:'ringo',icon:'🐶',name:'Ringo',plan:['mascota'],re:/\b(ringo|fuente|perro|pienso)\b/},
 {id:'casa',icon:'🏠',name:'Toda la casa',plan:['radiadores','aire','chimenea',null],re:/\b(radiador|radiadores|caldera|aire acondicionado|chimenea|polvo|aspirar|fregar|barrer|limpiar|limpieza|humedad|humedades|interruptores|zocalos|lamparas)\b/},
 {id:'otras',icon:'📋',name:'Otras tareas',plan:[],re:null},
];
// Iconos de línea para las zonas (como en la maqueta); heredan el color del texto
const TZ_SVG={
 banos:'<path d="M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M6 12V6a2 2 0 0 1 4 0"/><path d="M8 19l-1 2M16 19l1 2"/>',
 cocina:'<path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 10h2M20 10h2M9 6c0-1 1-1 1-2M13 6c0-1 1-1 1-2"/>',
 salon:'<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v4H3z"/><path d="M5 17v2M19 17v2"/>',
 dormitorios:'<path d="M3 18V7M3 14h18v4M21 18v-4a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="11" r="1.6"/>',
 colada:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="13" r="4"/><path d="M8 6.5h.01M11 6.5h4"/>',
 ventanas:'<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M12 4v16M4 12h16"/>',
 exterior:'<path d="M12 21v-8"/><path d="M12 13c-4 0-6-3-6-7 4 0 6 3 6 7z"/><path d="M12 13c4 0 6-3 6-7-4 0-6 3-6 7z"/><path d="M7 21h10"/>',
 estancias:'<path d="M4 20h4v-4h4v-4h4V8h4"/><path d="M4 20h16"/>',
 ringo:'<circle cx="7" cy="9" r="1.6"/><circle cx="17" cy="9" r="1.6"/><circle cx="10" cy="5.5" r="1.6"/><circle cx="14" cy="5.5" r="1.6"/><path d="M12 12c-3 0-5 3-5 5a2 2 0 0 0 3 2h4a2 2 0 0 0 3-2c0-2-2-5-5-5z"/>',
 casa:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
 otras:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
};
const tzIcon=id=>`<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TZ_SVG[id]||TZ_SVG.otras}</svg>`;
const taskNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
function taskZone(t){
 // Zona elegida a mano en la ficha («Vincular a»): manda sobre la automática
 if(t&&t.tzZone){const z=TASK_ZONES.find(z=>z.id===t.tzZone);if(z)return z}
 const item=t&&t.plan==='casa'&&t.planKey&&CasaHousePlan.ITEMS.find(i=>i.key===String(t.planKey).split(':')[0]);
 if(item){const z=TASK_ZONES.find(z=>z.plan.includes(item.zone));if(z)return z}
 const title=taskNorm(t&&t.title);
 return TASK_ZONES.find(z=>z.re&&z.re.test(title))||TASK_ZONES[TASK_ZONES.length-1];
}
// Solo fechas «AAAA-MM-DD» válidas: lo guardado en otros formatos (versiones antiguas) cuenta como sin fecha
const tzDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T12:00:00Z'))?d:'';
const taskDoneDay=t=>tzDate(t.done?t.doneAt:t.lastDone);
const taskWeekday=d=>(new Date(d+'T12:00:00').getDay()+6)%7;
function taskWeek(){const t=today(),start=addDays(t,-taskWeekday(t));return{t,start,end:addDays(start,6)}}
const taskMine=()=>(S.tasks||[]).filter(x=>x&&forTask(x)).map(x=>x.date&&!tzDate(x.date)?{...x,date:''}:x);
// «Mañana», «Sábado»… para lo de esta semana y la próxima; si no, la fecha
const tzDay=d=>{const n=Math.round((new Date(d+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5);if(n===0)return'Hoy';if(n===1)return'Mañana';if(n>1&&n<7){const w=new Date(d+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long'});return w.charAt(0).toUpperCase()+w.slice(1)}return relDate(d)};
// ¿Llueve hoy según la última previsión guardada?
const tzWetToday=()=>{try{const pl=houseWxPlace(),c=pl&&houseWxFor(pl),d=c&&c.days.find(d=>d.date===today());return !!(d&&CasaHousePlan.isWet(d))}catch(e){return false}};
const plural=(n,a,b)=>n+' '+(n===1?a:b);
const progressBar=(done,total,label)=>`<div class="tz-bar" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${total?Math.round(done/total*100):100}%"></span></div>`;

// Fila con casilla: hecha, por hacer o solo informativa (lo repetido ya hecho no se desmarca desde aquí)
// Hora a la que se hizo (si está guardada y es del mismo día)
const tzDoneTime=t=>{const e=typeof taskDoneLog==='function'&&taskDoneLog(t)[0];return e&&e.day===taskDoneDay(t)&&e.at>1e12&&ds(new Date(e.at))===e.day?' a las '+clock(e.at):''};
function tzRow(t,{done=false,showDate=false,simple=false,unpick=false}={}){
 const z=taskZone(t),min=CasaHousePlan.minutesFor(t),late=!done&&!unpick&&t.date&&t.date<today(),canToggle=done?canUndoDone(t):true;
 const wet=!done&&!t.urgent&&t.date&&t.date<=today()&&CasaHousePlan.isOutdoor(t)&&tzWetToday();
 const meta=[t.urgent&&!done?'<span class="urgent-tag" title="Urgente">❗</span>':'',wet?'<span class="tz-wet">🌧️ mejor en día seco</span>':'',`<span>${esc(z.name)}</span>`,min?`<span class="tz-min">${min} min</span>`:'',
  unpick&&!done?'<span class="tz-picked">Elegida para hoy</span>':late?`<span>${esc(relDate(t.date))}</span>`:showDate&&t.date&&!done?`<span>${esc(relDate(t.date))}</span>`:'',
  done?`<span>Hecha ${taskDoneDay(t)===today()?'hoy':esc(relDate(taskDoneDay(t)).toLowerCase())}${tzDoneTime(t)}</span>`:'',
  !done&&!unpick&&lastDoneLabel(t)?`<span class="last-done">🕒 ${esc(lastDoneLabel(t))}</span>`:'',
  remindLabel(t)?`<span class="tz-remind">${esc(remindLabel(t))}</span>`:'',
  ].filter(Boolean).join('<i aria-hidden="true">·</i>');
 const check=`<button class="check round ${done?'on':''}" ${canToggle?`data-act="${done&&!t.done?'undoDone':'toggleTask'}" data-id="${esc(t.id)}" aria-label="${esc((done?'Desmarcar ':'Completar ')+t.title)}"`:`disabled aria-label="Hecha"`}></button>`;
 return`<li class="row tz-row ${done?'is-done':''} ${t.urgent&&!done?'is-urgent':''}">${check}<button class="tz-main" data-act="editTask" data-id="${esc(t.id)}"><span class="tz-title">${esc(t.title)}</span>${simple&&!(t.urgent&&!done)&&!late&&!(!done&&lastDoneLabel(t))?'':`<span class="tz-meta">${meta}</span>`}</button>${unpick?`<button class="tz-unpick" data-act="unpickToday" data-id="${esc(t.id)}" aria-label="${esc('Quitar de hoy: '+t.title)}">Quitar</button>`:late?`<button class="day-btn tz-today" data-act="toToday" data-id="${esc(t.id)}" aria-label="${esc('Pasar a hoy: '+t.title)}">Hoy</button>`:'<span class="tz-go" aria-hidden="true">›</span>'}</li>`;
}
const tzList=rows=>`<ul class="list tz-list">${rows.join('')}</ul>`;
// Debajo de la lista, sin menús: cada botón hace directamente lo que dice (un toque y su hoja de confirmar)
function lateCleaningCount(){try{return priorityPlan().plan.filter(p=>p.from<today()).length}catch(e){return 0}}
function organizeButton(){
 const late=lateCleaningCount(),b=(act,i,t,d)=>`<button type="button" data-act="${act}"><span aria-hidden="true">${i}</span><span><b>${t}</b><small>${d}</small></span><span aria-hidden="true">›</span></button>`;
 return foldSec('t-plans','✈️','¿Cambio de planes?',`<div class="tz-org">${late?b('taskPriority','⚡','Repartir lo atrasado',`${plural(late,'tarea atrasada','tareas atrasadas')}, ${late===1?'repartida':'repartidas'} sin cargar ningún día`):''}${b('awaySheet','✈️','Me voy unos días','La limpieza se reparte desde la vuelta')}</div>
 <p class="tz-links"><button class="link" data-act="taskMode" data-v="routines">🧽 Plan y rutinas</button> · <button class="link" data-act="repartoToggle" aria-pressed="${repartoOn()}">📅 Recolocar limpieza atrasada: ${repartoOn()?'sí':'no'}</button></p>`,{pv:'Me voy unos días, repartir…',color:'var(--c-recordar)',cls:'tz-tools',def:false});
}
const personNote=()=>ui.personFilter==='all'?'':`<p class="hint tz-person">Viendo solo lo de ${esc((person(ui.personFilter)||{name:'Conjunto'}).name)} · <button class="link" data-act="pFilter" data-v="all">Ver de todos</button></p>`;

// Lo elegido para hoy y para mañana (se guarda en la casa). «Mañana» se guarda aparte y al día siguiente cuenta como elegido.
const picksLegacy=day=>{const c=S.cook||{},out=[];if(c.lightDay===day)out.push(...(c.lightKeep||[]));if(c.nextPicks&&c.nextPicks.day===day)out.push(...(c.nextPicks.ids||[]));return [...new Set(out.filter(Boolean))]};
// «Elegir para hoy/mañana» ya no existe aparte: Hoy y Mañana cambian la fecha de la tarea, también en limpieza.
// Lo que estuviera elegido con la versión anterior pasa a tener esa fecha (picksToDates) y estas listas quedan vacías.
const picksFor=()=>[];
const dayPicks=()=>[];
// Mueve tareas a una fecha a mano. Se apunta para que el ajuste automático de repeticiones no la devuelva a su sitio.
function tasksToDay(ids,date){const out=[];for(const id of ids){const x=find(S.tasks,id);if(!x||x.done)continue;x.date=date;x.manualDate=date;x.manualOn=today();delete x.manualFirm;out.push(x)}return out}
function picksToDates(){
 const c=S.cook||{},td=today(),tm=addDays(td,1);if(!(c.lightKeep||[]).length&&!c.nextPicks)return false;
 const now=c.lightDay===td?c.lightKeep||[]:[],next=c.nextPicks&&c.nextPicks.day===tm?c.nextPicks.ids||[]:[],nextToday=c.nextPicks&&c.nextPicks.day===td?c.nextPicks.ids||[]:[];
 tasksToDay([...now,...nextToday].filter(id=>{const x=find(S.tasks,id);return x&&x.lastDone!==td&&(!x.date||x.date<=td)}),td);
 tasksToDay(next.filter(id=>{const x=find(S.tasks,id);return x&&!x.urgent}),tm);
 S.cook={...c,lightKeep:[],nextPicks:null};save();return true;
}
// Una tarea suelta apuntada a mano (marcada «own» al crearla; «Limpiar el coche», «Recoger un paquete») no es limpieza flexible aunque lo diga el nombre:
// es algo concreto para ese día y tiene que verse en Hoy y en Para hoy, no esconderse entre las sugerencias
const oneOffTask=x=>!!x&&!!x.own&&x.plan!=='casa'&&!x.mamaKey&&(!x.repeat||x.repeat==='none');
const softClean=x=>CasaCleaningPace.cleaning(x)&&!CasaCleaningPace.basic(x)&&!oneOffTask(x);
// Lo que entra en sugerencias y repartos de limpieza: sin las tareas sueltas
const flexMine=()=>taskMine().filter(x=>!(oneOffTask(x)&&CasaCleaningPace.cleaning(x)));
// Lo elegido ayer «para mañana» pasa a ser lo elegido hoy, para poder guardar lo de mañana sin perderlo
function picksSettle(){const t=today(),c=S.cook||{};if(c.nextPicks&&c.nextPicks.day<=t){const keep=c.nextPicks.day===t?dayPicks():(c.lightDay===t?c.lightKeep||[]:[]);S.cook={...c,lightDay:t,lightKeep:keep,nextPicks:null}}}
// Elegir o quitar varias de una vez (un solo guardado). day: 'hoy' o 'manana'
function setPicks(ids,day,on,label){
 if(on===false)return;const td=today(),to=day==='hoy'?td:addDays(td,1);
 const list=ids.map(id=>find(S.tasks,id)).filter(x=>x&&!x.done);if(!list.length)return;
 if(day!=='hoy'&&list.some(x=>CasaHousePlan.blocksPostpone(x,to,td))){toast('Es urgente ❗: no se puede posponer');return}
 tasksToDay(list.map(x=>x.id),to);save();toastUndo(`${label||'«'+list[0].title+'»'} para ${day==='hoy'?'hoy':'mañana'}`);
}
// Al cambiar la fecha de tareas (⏭️, «Mover a…», responder a un aviso): dejan de estar elegidas para hoy si se van a otro día.
// La limpieza elegida que pasa a mañana queda elegida para mañana, y la que pasa a hoy, elegida para hoy. Sin guardar (lo hace quien llama).
function picksAfterMove(){}
const pickToday=(id,on)=>setPicks([id],'hoy',on);
const pickTomorrow=(id,on)=>setPicks([id],'manana',on);
// Botones «Hoy» y «Mañana», uno al lado del otro: siempre cambian la fecha de la tarea
function dayButtons(t){
 if(!t||t.done||taskDoneDay(t)===today())return '';
 const td=today(),tm=addDays(td,1),soft=softClean(t);
 const onToday=t.date===td,onTomorrow=t.date===tm;
 const lockTomorrow=CasaHousePlan.blocksPostpone(t,tm,td);
 const b=(k,l,on,dis)=>`<button class="day-btn ${on?'on':''}" data-act="dayBtn" data-day="${k}" data-id="${esc(t.id)}" aria-pressed="${on}" ${dis?'disabled':''} aria-label="${esc(l+': '+t.title)}">${on?'✓ ':''}${l}</button>`;
 return `<span class="day-btns">${b('hoy','Hoy',onToday,onToday)}${b('manana','Mañana',onTomorrow,onTomorrow||lockTomorrow)}</span>`;
}
function dayBtn(id,day){
 const t=find(S.tasks,id);if(!t)return;const td=today(),tm=addDays(td,1);
 if(day==='hoy'){tasksToDay([id],td);save();toastUndo('Pasada a hoy');return}
 if(CasaHousePlan.blocksPostpone(t,tm,td)){toast('Es urgente ❗: no se puede posponer');return}
 tasksToDay([id],tm);save();toastUndo('Pasada a mañana');
}
// Tareas duplicadas (mismo nombre) pendientes a la vez: se enseñan una vez y al marcarla se marcan todas
const taskDups=new Map();
function collapseDups(list){const seen=new Map(),out=[];for(const x of list){const k=x.done?'':CasaCleaningPace.dupKey(x);if(k&&seen.has(k)){const lead=seen.get(k);taskDups.set(lead.id,[...(taskDups.get(lead.id)||[]),x.id]);continue}if(k){seen.set(k,x);taskDups.set(x.id,[])}out.push(x)}return out}
// Cuándo se hizo por última vez (lo más reciente del grupo) y cuándo tocaba
function sugLast(items){const d=items.map(s=>s.task.lastDone).filter(x=>tzDate(x)&&x<=today()).sort().pop();if(!d)return 'Última vez: sin registrar';const n=Math.round((new Date(today()+'T12:00:00')-new Date(d+'T12:00:00'))/864e5);return 'Última vez: '+(n===0?'hoy':n===1?'ayer':`hace ${n} días`)+' · '+relDate(d).toLowerCase()}
function sugDue(s){const x=s.task,parts=[s.late>0?`Tocaba hace ${plural(s.late,'día','días')}`:s.late===0?'Toca hoy':`Toca ${tzDay(x.date).toLowerCase()}`];if(x.repeat&&x.repeat!=='none')parts.push(repLabel(x).toLowerCase());return parts.join(' · ')}
// Una sugerencia por grupo: lo repetido o lo que se solapa (toallas, sábanas, lavadora…) va junto y se elige junto
function tzSugRow(g){
 const x=g.lead.task,ids=g.items.map(s=>s.task.id),z=taskZone(x),min=prioMinutes(x),wet=g.items.some(s=>CasaHousePlan.isOutdoor(s.task))&&tzWetToday();
 const tmd=addDays(today(),1),tmIds=ids.filter(id=>(find(S.tasks,id)||{}).date===tmd),onTm=tmIds.length>0,pick=g.same&&g.same.length?g.same:[x.id];
 const meta=[`<span>${esc(z.name)}</span>`,`<span class="tz-min">${min} min</span>`,wet?'<span class="tz-wet">🌧️ mejor en día seco</span>':''].filter(Boolean).join('<i aria-hidden="true">·</i>');
 const rel=g.others.filter(s=>!pick.includes(s.task.id)),dup=pick.length-1;
 const also=(dup?`<span class="tz-also">Repetida ${dup===1?'2 veces':(dup+1)+' veces'}: se elige y se marca una sola vez</span>`:'')+(rel.length?`<span class="tz-also">Parecidas (se ocultan mientras eliges esta): ${esc([...new Set(rel.map(s=>s.task.title.split(':').pop().trim()))].join(' · '))}</span>`:'');
 const b=(k,l,on)=>`<button class="day-btn ${on?'on':''}" data-act="sugDay" data-day="${k}" data-ids="${esc((k==='manana'&&on?tmIds:pick).join(','))}" aria-pressed="${on}" aria-label="${esc(l+': '+x.title)}">${on?'✓ ':''}${l}</button>`;
 return`<li class="row tz-row tz-sug-row"><button class="tz-main" data-act="editTask" data-id="${esc(x.id)}"><span class="tz-title">${esc(x.title)}</span><span class="tz-meta">${meta}</span>${also}<span class="tz-last">🕒 ${esc(sugLast(g.items))}</span><span class="tz-why ${g.lead.late>=g.lead.period?'late':''}">${esc(sugDue(g.lead))}</span></button><span class="day-btns tz-sug-btns">${b('hoy','Hoy',false)}${b('manana','Mañana',onTm)}</span></li>`;
}
// «¿Te sobra un rato?» (en Hoy): limpieza que más falta hace y no está puesta para hoy, plegada para no cargar la pantalla.
// Se agrupa contando lo de hoy: si ya hay una de un grupo, el grupo entero deja de sugerirse
function daySuggestions(){
 const t=today(),all=(S.tasks||[]).filter(Boolean).map(x=>x.date&&!tzDate(x.date)?{...x,date:''}:x);
 const chosen=all.filter(x=>!x.done&&x.date===t&&taskDoneDay(x)!==t&&softClean(x)).map(CasaCleaningPace.overlapKey);
 return CasaCleaningPace.group(CasaCleaningPace.suggest(all.filter(x=>!(oneOffTask(x)&&CasaCleaningPace.cleaning(x))&&x.date!==t),t,nextOcc)).filter(g=>!chosen.includes(CasaCleaningPace.overlapKey(g.lead.task)));
}
function suggestFold(){
 let sug=[];try{sug=daySuggestions()}catch(e){console.error(e)}
 const time=[5,15,30].includes(ui.sugMinutes)?ui.sugMinutes:0;
 const filtered=time?CasaCleaningPace.fit(sug.filter(g=>!(g.items.some(s=>CasaHousePlan.isOutdoor(s.task))&&tzWetToday())),prioMinutes,time):{groups:sug,total:0};
 const chosen=filtered.groups,shown=ui.tzSugAll?chosen:chosen.slice(0,6);
 const chips=`<div class="chips sug-time" role="group" aria-label="Tiempo disponible">${[0,5,15,30].map(m=>`<button type="button" class="chip${time===m?' on':''}" data-act="sugMinutes" data-v="${m}" aria-pressed="${time===m}">${m?m+' min':'Todas'}</button>`).join('')}</div>`;
 const msg=time?(chosen.length?`Unos ${filtered.total} min de limpieza. Elige por separado lo que quieres hacer.`:'No hay sugerencias que encajen en ese tiempo. Prueba otro tramo.'):'Lo que más falta hace, primero. Elige lo que te apetezca: lo demás espera en su sitio.';
 return`<section class="spare">${sug.length?`<details class="la-fold sug-fold"${ui.sugOpen?' open':''}><summary><b>🧹 ¿Te sobra un rato?</b><span class="la-fold-n">${sug.length}</span><span class="tz-caret" aria-hidden="true">⌄</span></summary>${chips}<p class="hint" aria-live="polite">${msg}</p>${tzList(shown.map(tzSugRow))}${chosen.length>shown.length?`<button class="btn sec tz-more" data-act="tzSugAll">Ver todas (${chosen.length})</button>`:''}</details>`:''}</section>`;
}
document.addEventListener('toggle',e=>{if(e.target.matches&&e.target.matches('details.sug-fold'))ui.sugOpen=e.target.open},true);
// Estado de cada zona en esta semana (de lunes a domingo; lo atrasado cuenta como pendiente)
function zoneStats(){
 const {t,start,end}=taskWeek(),by=new Map(TASK_ZONES.map(z=>[z.id,{zone:z,pending:[],done:[],later:[]}]));
 for(const x of taskMine()){
  const s=by.get(taskZone(x).id),d=taskDoneDay(x);
  if(d&&d>=start&&d<=t)s.done.push(x);
  if(x.done)continue;
  if(x.date&&x.date<=end)s.pending.push(x);else if(x.date)s.later.push(x);
 }
 return [...by.values()].filter(s=>s.pending.length||s.done.length||s.later.length);
}
// 1 · Por zonas: toda la casa de un vistazo
const ZONE_SHORT={ventanas:'Ventanas',estancias:'Escaleras y garaje'};
function vTasksZones(){
 const stats=zoneStats(),t=today(),{end}=taskWeek();
 let h=personNote();
 if(!stats.length)h+=`<div class="empty tz-empty">Todavía no hay tareas. Crea el plan de limpieza desde «Plan y rutinas».</div>`;
 // Todas las zonas sin bajar: arriba las que tienen algo esta semana, abajo y en pequeño las que están al día
 const tile=s=>{const p=s.pending.length,d=s.done.length,name=ZONE_SHORT[s.zone.id]||s.zone.name,status=p?`${plural(p,'pendiente','pendientes')}${d?' · '+plural(d,'hecha','hechas'):''}`:d?'Al día':'Nada esta semana';
  return`<button class="tz-zone ${p?'zt':'zt-ok'}" style="--zc:${(typeof LA_ZC!=='undefined'&&LA_ZC[s.zone.id])||'#6B7489'}" data-act="taskZone" data-v="${s.zone.id}" aria-label="${esc(name)}: ${status}"><span class="zt-em" aria-hidden="true">${s.zone.icon}</span><b>${esc(name)}</b>${p?`<span class="zt-n ${s.pending.some(x=>x.date&&x.date<t)?'hot':''}">${p}</span>`:''}</button>`};
 const todo=stats.filter(s=>s.pending.length),ok=stats.filter(s=>!s.pending.length);
 if(stats.length)h+=`<div class="tz-zones zt-all">${todo.length?`<h2>Por hacer esta semana</h2><div class="zt-grid">${todo.map(tile).join('')}</div>`:''}${ok.length?`<h2>Al día ✓</h2><div class="zt-grid ok">${ok.map(tile).join('')}</div>`:''}</div>`;
 const soon=taskMine().filter(x=>!x.done&&x.date>t&&x.date<=addDays(end,7)).sort(byDateTime).slice(0,4);
 h+=similarNote();
 if(soon.length)h+=foldSec('t-soon','📆','Próximos días',`<div class="tz-soon la-chips">${soon.map(x=>{const z=taskZone(x);return`<button class="tz-soon-row la-chip" style="--zc:${(typeof LA_ZC!=='undefined'&&LA_ZC[z.id])||'#6B7489'}" data-act="editTask" data-id="${esc(x.id)}"><span aria-hidden="true">${typeof laIcon==='function'?laIcon(x,z):z.icon}</span><b>${esc(x.title)}</b><span class="la-chip-d">${esc(tzDay(x.date).toLowerCase())}</span></button>`}).join('')}</div>`,{n:soon.length,pv:soon[0].title,color:'var(--c-evento)',def:false});
 return h+organizeButton();
}
// 2 · Una zona, como una rutina: lo de esta semana y lo que viene (para mover cosas, el mismo «Reorganizar» de siempre)
function vTaskZonePage(id){
 const s=zoneStats().find(s=>s.zone.id===id),z=TASK_ZONES.find(z=>z.id===id);
 if(!z){ui.taskZone=null;return vTareas()}
 const pend=(s?s.pending:[]).sort(byDateTime),done=(s?s.done:[]),doneIds=new Set(done.map(x=>x.id)),later=(s?s.later:[]).filter(x=>!doneIds.has(x.id)).sort(byDateTime),total=pend.length+done.length,t=today();
 const late=pend.some(x=>x.date<=t&&!x.urgent);
 let h=`<div class="tz-page"><button class="tz-back" data-act="taskZone" data-v=""><span aria-hidden="true">←</span> Tareas</button>
  <h1 class="tz-ptitle">${esc(z.name)}</h1><p class="tz-count">Esta semana · ${done.length} de ${total} hechas</p>${progressBar(done.length,total,z.name)}`;
 h+=total?tzList([...pend.map(x=>tzRow(x,{simple:true})),...done.map(x=>tzRow(x,{done:true,simple:true}))]):`<div class="empty tz-empty">Nada para esta semana en ${esc(z.name.toLowerCase())}.</div>`;
 if(later.length)h+=`<h2 class="tz-h2">Más adelante</h2>`+tzList(later.slice(0,6).map(x=>tzRow(x,{showDate:true})));
 if(late)h+=`<p class="hint tz-center">¿No te da tiempo? Lo que quede se reparte sin amontonarse.</p><button class="btn sec tz-wide" data-act="taskPriority">⚡ Repartir lo atrasado</button>`;
 h+=z.id==='otras'?'':`<button class="link tz-center tz-edit" data-act="housePlan">Editar rutina</button>`;
 return h+'</div>';
}
// Pantalla de Tareas: pestañas arriba y su contenido (la vista completa de antes queda en «Todas»)
function vTareas(){
 // Rutinas y Reorganizar: si fallaran, se vuelve a la vista nueva en lugar de dejar la pestaña sin abrir
 if(ui.taskMode==='routines'||reorgSel!==null){
  try{return ui.taskMode==='routines'?vCleaning():vTareasAll()}catch(e){console.error(e);ui.taskMode='tasks';reorgSel=null;taskErrorNote=String(e&&e.message||e)}
 }
 // Si algo de la vista nueva fallara con los datos de casa, Tareas sigue funcionando con la vista completa de siempre
 try{const h=vTareasNew();if(taskErrorNote){const n=taskErrorNote;taskErrorNote='';return h.replace('<div class="tz-seg"',`<p class="hint tz-error">No se ha podido abrir esa parte de Tareas. Detalle: ${esc(n.slice(0,140))}</p><div class="tz-seg"`)}return h}
 catch(e){console.error(e);ui.taskZone=null;try{return`<h1>Limpieza</h1><p class="sub">Paso a paso, a tu ritmo</p><p class="hint tz-error">No se ha podido mostrar «Por zonas». Te enseño todas las tareas. Detalle: ${esc(String(e&&e.message||e).slice(0,140))}</p>`+vTareasAll(true)}catch(e2){console.error(e2);return`<h1>Limpieza</h1><p class="hint tz-error">No se pueden mostrar las tareas. Detalle: ${esc(String(e2&&e2.message||e2).slice(0,140))}</p>`}}
}
let taskErrorNote='';
function vTareasNew(){
 if(ui.taskZone)return vTaskZonePage(ui.taskZone);
 const view=ui.taskView==='todas'?'todas':'zonas';
 const {end:wEnd}=taskWeek(),wPend=taskMine().filter(x=>!x.done&&x.date&&x.date<=wEnd).length;
 const head=`<div class="la-head"><div><h1 class="la-hi">Tareas</h1><p class="la-sub">${wPend?plural(wPend,'pendiente','pendientes')+' esta semana':'Todo al día esta semana 🎉'}</p></div><div class="la-avs">${(S.people||[]).slice(0,2).map((x,i)=>`<span class="la-av" style="--pc:${typeof laPersonColor==='function'?laPersonColor(x.id,i):'#888'}" title="${esc(x.name)}">${esc((x.name||'?').charAt(0).toUpperCase())}</span>`).join('')}</div></div><div class="tz-seg" role="tablist">${[['zonas','Por zonas'],['todas','Todas']].map(([k,l])=>`<button role="tab" aria-selected="${view===k}" class="${view===k?'on':''}" data-act="taskView" data-v="${k}">${l}</button>`).join('')}</div>`;
 return head+(view==='todas'?vTareasAll(true):vTasksZones());
}
// «Estoy fuera N días» (antes dentro de «Reorganizar pendientes»)
function awaySheet(){
 const ov=sheet('✈️ Me voy unos días',`<p class="hint">Lo que toca mientras estás fuera se corre esos días. La limpieza no se amontona: se reparte desde el día de la vuelta. Solo cambia lo de la persona que estés viendo.</p><label class="reorg-days"><input class="field" type="number" inputmode="numeric" min="1" max="90" id="reorgAway" value="7" aria-label="Días fuera"><span>días</span></label>`,{saveLabel:'Reprogramar',autoFocus:false,onSave:()=>{
  const days=Math.round(Number(ov.querySelector('#reorgAway')?.value));
  if(!(days>=1&&days<=90)){toast('Pon cuántos días vas a estar fuera (1 a 90)');return false}
  const{moved:n,blocked,back,spread}=awayTasks(days);
  const note=blocked?` · ${blocked} urgente${blocked===1?'':'s'} ❗ sin posponer`:'';
  if(!n){toast(blocked?`Solo hay urgentes ❗ y no se posponen`:'No hay nada pendiente en esos días');return}
  save();toastUndo(`✈️ ${n} ${n===1?'tarea reprogramada':'tareas reprogramadas'} · vuelves ${relDate(back).toLowerCase()}${spread?` · limpieza repartida desde la vuelta`:''}${note}`,8000);
 }});
 return ov;
}
const TASKS_ACT={
 taskView:d=>{ui.taskView=d.v;ui.taskZone=null;render();$('#app').scrollTop=0},
 taskZone:d=>{ui.taskZone=d.v||null;render();$('#app').scrollTop=0},
 taskPriority:()=>taskPrioritySheet(),
 awaySheet:()=>awaySheet(),
 pickToday:d=>pickToday(d.id,true),
 dayBtn:d=>dayBtn(d.id,d.day),
 sugDay:d=>{const ids=String(d.ids||'').split(',').filter(Boolean);setPicks(ids,d.day,true)},
 unpickToday:d=>setPicks([d.id],'manana',true),
 tzSugAll:()=>{ui.tzSugAll=!ui.tzSugAll;render()},
 sugMinutes:d=>{const n=Number(d.v);ui.sugMinutes=[5,15,30].includes(n)?n:0;ui.sugOpen=true;ui.tzSugAll=false;render()},
};
// Fechas de tareas guardadas como número (versiones antiguas): se pasan a «AAAA-MM-DD», con copia antes.
// Sin esto, ordenar por fecha fallaba y la pestaña Tareas no se abría.
function taskDatesRepair(){
 if(taskDatesRepair.busy||(typeof canWrite!=='undefined'&&!canWrite)||syncState==='ro')return false;
 const fix=v=>{if(v==null||v===''||typeof v==='string')return undefined;if(typeof v==='number'&&v>1e11&&v<1e14){const d=new Date(v);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}return ''};
 const changes=[];for(const t of S.tasks||[])for(const k of ['date','doneAt','lastDone','time']){const v=k==='time'?(t.time==null||typeof t.time==='string'?undefined:''):fix(t[k]);if(v!==undefined)changes.push([t,k,v])}
 if(!changes.length)return false;
 taskDatesRepair.busy=true;
 try{const id='antes-de-arreglar-fechas-'+Date.now(),before=clone(S);saveLocalBackup(id,before,'Antes de arreglar fechas de tareas');cloudBackup(id,before,'Antes de arreglar fechas de tareas');
  for(const [t,k,v] of changes)t[k]=v;save();
  const n=new Set(changes.map(c=>c[0].id)).size;setTimeout(()=>toast(`Arregladas las fechas antiguas de ${n} tarea${n===1?'':'s'} (hay copia de seguridad)`),0);return true}
 finally{taskDatesRepair.busy=false}
}

/* ---------- Al añadir una tarea: ¿se parece a alguna que ya tienes? ---------- */
// Palabras que cuentan para comparar (sin artículos ni preposiciones); se compara por la raíz (5 primeras letras)
const TZ_STOP=new Set(['de','la','el','los','las','del','al','y','a','en','con','por','para','un','una','que','mi','tu','su','lo','le','se','o','todo','toda','todos','todas','hacer','poner','bien','muy','hoy','otra','otro']);
const tzWords=s=>taskNorm(s).split(/[^a-z0-9ñ]+/).filter(w=>w.length>=3&&!TZ_STOP.has(w)).map(w=>/^(aseos?|banos?|vater|water)$/.test(w)?'bano':w.slice(0,5)); // aseo y baño son lo mismo
// Zona concreta de lo escrito (salón, baños, cocina, colada…); «Toda la casa» y «Otras» no cuentan como zona
const tzSpecificZone=t=>{const z=taskZone(t);return z.id==='otras'||z.id==='casa'?null:z.id};
// Parecidas: por palabras o, si lo escrito es de una zona, las tareas de esa misma zona
function taskSimilar(q,limit=5){
 const qw=new Set(tzWords(q));if(!qw.size)return[];
 const qz=tzSpecificZone({title:q});
 return (S.tasks||[]).filter(t=>t&&!t.done&&t.title).map(t=>{const tw=tzWords(t.title);const hits=tw.filter(w=>qw.has(w)).length;const words=hits/Math.max(1,Math.min(qw.size,tw.length));const zone=qz&&tzSpecificZone(t)===qz;return{t,hits,score:Math.max(words,zone?.5:0)}})
  .filter(x=>x.score>=.5).sort((a,b)=>b.hits-a.hits||b.score-a.score||String(a.t.date||'9').localeCompare(String(b.t.date||'9'))).slice(0,limit).map(x=>x.t);
}
// Rutinas de limpieza que encajan con lo escrito: por su nombre o porque tienen tareas de esa zona
function tzRoutinesFor(q){
 const qw=new Set(tzWords(q)),qz=tzSpecificZone({title:q});if(!qw.size)return[];
 return (S.routines||[]).filter(r=>r.linkedTasks&&!r.archived).map(r=>{const ts=(r.taskIds||[]).map(id=>find(S.tasks,id)).filter(Boolean);const byName=tzWords(r.title).some(w=>qw.has(w));const zoneN=qz?ts.filter(t=>tzSpecificZone(t)===qz).length:0;return{r,n:(byName?100:0)+zoneN}}).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,2).map(x=>x.r);
}
const tzRoutineOf=t=>(S.routines||[]).find(r=>r.linkedTasks&&!r.archived&&(r.taskIds||[]).includes(t.id));
/* Lo que ya está hecho, escrito tal cual: «he limpiado el aseo de la entrada» se apunta como HECHO, no como pendiente. */
const TZ_PART={hecho:'hacer',puesto:'poner',visto:'ver',escrito:'escribir',abierto:'abrir',vuelto:'volver',devuelto:'devolver',resuelto:'resolver',cubierto:'cubrir',descubierto:'descubrir',frito:'freír',roto:'romper',repuesto:'reponer',deshecho:'deshacer',ido:'ir',traído:'traer',traido:'traer',subido:'subir',pedido:'pedir',salido:'salir',repartido:'repartir',servido:'servir',medido:'medir',reñido:'reñir',vestido:'vestir',cosido:'coser',sacudido:'sacudir',pulido:'pulir',despedido:'despedir',dividido:'dividir',añadido:'añadir',decidido:'decidir',cumplido:'cumplir',conseguido:'conseguir',seguido:'seguir',recibido:'recibir',asistido:'asistir',corregido:'corregir',elegido:'elegir',imprimido:'imprimir',impreso:'imprimir',freído:'freír',reunido:'reunir',discutido:'discutir',batido:'batir',dado:'dar',oído:'oír',oido:'oír',exprimido:'exprimir',escurrido:'escurrir',hervido:'hervir',sustituido:'sustituir',construido:'construir',teñido:'teñir',dormido:'dormir',unido:'unir'};
const TZ_PRET={'limpié':'limpiar','limpie':'limpiar','fregué':'fregar','fregue':'fregar','barrí':'barrer','barri':'barrer','hice':'hacer','puse':'poner','saqué':'sacar','saque':'sacar','lavé':'lavar','recogí':'recoger','recogi':'recoger','tendí':'tender','tendi':'tender','planché':'planchar','aspiré':'aspirar','cambié':'cambiar','ordené':'ordenar','compré':'comprar','llamé':'llamar','pagué':'pagar','llevé':'llevar'};
// «Ayer he fregado la cocina» → {title:'Fregar la cocina',day:ayer}; null si no está escrito en pasado
function tzPast(q){
 let s=String(q||'').normalize('NFC').trim().replace(/\s+/g,' ').replace(/[.!]+$/,''),day=today();
 const take=(re,d)=>{if(re.test(s)){s=s.replace(re,'').trim();if(d)day=addDays(today(),-d)}};
 take(/^(?:antes de ayer|anteayer)[ ,]+/i,2);take(/[ ,]+(?:antes de ayer|anteayer)$/i,2);take(/^ayer[ ,]+/i,1);take(/^(hoy|ya)[ ,]+/i);take(/^(hoy|ya|yo)[ ,]+/i);take(/[ ,]+ayer$/i,1);take(/[ ,]+hoy$/i);
 const m=s.match(/^(?:he|hemos)\s+(?:ya\s+)?(\S+)(.*)$/i);let verb='',rest='';
 if(m){const w=m[1].toLowerCase();rest=m[2];
  verb=TZ_PART[w]||(/..ado$/.test(w)?w.slice(0,-3)+'ar':/..[ií]do$/.test(w)?w.slice(0,-3)+'er':'');
  if(!verb)return null}
 else{const w=(s.match(/^\S+/)||[''])[0].toLowerCase();if(!Object.hasOwn(TZ_PRET,w))return null;verb=TZ_PRET[w];rest=s.slice(w.length)}
 const title=verb+rest;return {title:title.charAt(0).toUpperCase()+title.slice(1),day};
}
// La misma cosa dicha de otra manera: «Limpiar el aseo de la entrada» = «Aseo de la entrada: repaso rápido»
const TZ_GENERIC=new Set(['limpi','repas','rapid','cuart']);
const tzCore=s=>[...new Set(tzWords(s).filter(w=>!TZ_GENERIC.has(w)))].sort().join(' ');
// Limpiar la lavadora no es ponerla: si las dos dicen qué se hace y no coincide, son tareas distintas
const tzVerb=s=>{const w=taskNorm(s).split(/[^a-z0-9ñ]+/);if(w.some(x=>/^(limpi|repas)/.test(x)))return'limpiar';
 return w.includes('poner')||w.includes('hacer')&&w.some(x=>/^(lavador|lavavaj|colada)/.test(x))?'poner':''};
function tzSameTasks(title){
 const verb=tzVerb(title),clash=t=>{const v=tzVerb(t.title);return!!(verb&&v&&v!==verb)};
 const k=CasaCleaningPace.dupKey({title}),core=tzCore(title),rows=new Map();
 for(const t of S.tasks||[]){if(!t||t.done||!t.title)continue;const tk=CasaCleaningPace.dupKey(t);if(tk!==k&&!(core&&tzCore(t.title)===core&&!clash(t)))continue;if(rows.has(tk))rows.get(tk).ids.push(t.id);else rows.set(tk,{t,ids:[t.id]})}
 return rows.has(k)?[rows.get(k)]:[...rows.values()];
}
// Apunta como hecho algo que no estaba en la lista
function taskLogDone(title,day=today(),extra={}){
 const repeat=extra.repeat||'none',x={...extra,id:uid(),title,date:day,who:'ambos',repeat,notes:extra.notes||'',done:false,...(repeat==='none'?{own:true}:{})};
 S.tasks.push(CasaCleaningLinks.advanceTask(x,day,Date.now(),meName(),nextOcc));
 save();toastUndo(`«${title}» apuntada como hecha ${tzDoneDay(day)}`,6000);return true;
}
const tzDoneDay=day=>day===today()?'hoy':day===addDays(today(),-1)?'ayer':relDate(day).toLowerCase();
// Añadir (o Intro) con algo escrito en pasado. Devuelve null si no es pasado, true si queda apuntado y false si hay
// varias tareas que podrían ser: entonces se pregunta cuál, sin apuntar nada por su cuenta.
function taskAddPast(q,extra){
 const p=tzPast(q);if(!p)return null;const day=extra&&extra.day||p.day,same=tzSameTasks(p.title);
 if(same.length>1){toast('¿Cuál de estas has hecho? Márcala aquí debajo');return false}
 if(same.length)return taskDoneToday(same[0].ids[0],same[0].ids.slice(1),day);
 return taskLogDone(p.title,day,extra&&extra.fields);
}
// Marcar hecha hoy una tarea que estaba para otro día: queda en «Hechas hoy»; si se repite, la siguiente vez cuenta desde aquí
function taskDoneToday(id,copies=[],day=today()){
 const x=find(S.tasks,id);if(!x||x.done)return false;
 if(x.lastDone&&x.lastDone>=day){toast(`«${x.title}» ya estaba apuntada como hecha ${tzDoneDay(x.lastDone)}`);return true}
 markTaskDone(x,day);
 // Sus copias exactas (mismo nombre) se marcan a la vez
 for(const cid of copies){const c=find(S.tasks,cid);if(c&&c!==x&&!c.done&&!(c.lastDone>=day))markTaskDone(c,day)}
 save();if(!(typeof lateRepeatToast==='function'&&lateRepeatToast(x)))toastUndo(`«${x.title}» hecha ${tzDoneDay(day)}${x.done?'':' · próxima: '+relDate(x.date).toLowerCase()}`,6000);return true;
}
// Añadir la tarea nueva a la rutina de la parecida (con su misma repetición, desde hoy)
function taskAddToRoutineId(title,routineId){
 const r=(S.routines||[]).find(x=>x.id===routineId&&x.linkedTasks&&!x.archived);if(!r)return false;
 const model=(r.taskIds||[]).map(id=>find(S.tasks,id)).find(t=>t&&!t.done&&t.repeat&&t.repeat!=='none');
 return taskAddToRoutine(title,null,r,model);
}
function taskAddToRoutine(title,similarId,rIn,modelIn){
 const sim=modelIn||find(S.tasks,similarId)||{repeat:'none'},r=rIn||(sim.id&&tzRoutineOf(sim));if(!r)return false;
 // Si ya hay una tarea pendiente con ese mismo nombre (fuera de rutinas), se usa esa en vez de crear otra igual
 const same=(S.tasks||[]).find(x=>!x.done&&taskNorm(x.title)===taskNorm(title)&&!tzRoutineOf(x));
 const rep=sim.repeat&&sim.repeat!=='none'?{repeat:sim.repeat,...(sim.repeat==='custom'?{every:sim.every,unit:sim.unit}:{})}:{};
 let nt,created=false,backup=null;
 if(same){backup={...same};nt=same;Object.assign(nt,{date:nt.date||today()},nt.repeat&&nt.repeat!=='none'?{}:rep)}
 else{nt={id:uid(),title,date:today(),who:'ambos',repeat:'none',notes:'',done:false,...rep};S.tasks.push(nt);created=true}
 try{const next=CasaCleaningLinks.link(S,r,r.id,r.title,[...r.taskIds,nt.id],Date.now());S.routines=S.routines.map(x=>x.id===r.id?next:x)}
 catch(e){if(created)S.tasks=S.tasks.filter(x=>x.id!==nt.id);else Object.keys(nt).forEach(k=>{if(!(k in backup))delete nt[k]}),Object.assign(nt,backup);toast(String(e.message||e));return false}
 save();toastUndo(`Añadida a la rutina «${r.title}»`,6000);return true;
}
// Tareas que ya existen y se parecen a lo escrito: las copias exactas van juntas y las parecidas, por grupos
// (primero el grupo de la que más se parece)
function taskSimilarGrouped(q){
 const seen=new Map(),rows=[];
 for(const t of taskSimilar(q,12)){const k=CasaCleaningPace.dupKey(t);if(seen.has(k)){seen.get(k).ids.push(t.id);continue}const r={t,ids:[t.id],g:CasaCleaningPace.overlapKey(t)};seen.set(k,r);rows.push(r)}
 const order=[];for(const r of rows)if(!order.includes(r.g))order.push(r.g);
 // Delante, la que es la misma cosa dicha de otra manera («limpiar aseo entrada» = «Aseo de la entrada: repaso rápido»)
 const same=new Set(tzSameTasks(q).flatMap(r=>r.ids)),list=order.flatMap(g=>rows.filter(r=>r.g===g)),first=r=>r.ids.some(id=>same.has(id));
 return [...list.filter(first),...list.filter(r=>!first(r))].slice(0,6);
}
// «Hoy» o «Mañana» desde lo escrito: la limpieza se elige (sin cambiar su fecha); lo demás cambia de fecha
function taskSugDay(ids,day){
 const lead=find(S.tasks,ids[0]);if(!lead)return false;const td=today(),tm=addDays(td,1);
 const to=day==='hoy'?td:tm,list=ids.map(id=>find(S.tasks,id)).filter(Boolean);
 if(day==='manana'&&list.some(x=>CasaHousePlan.blocksPostpone(x,tm,td))){toast('Es urgente ❗: no se puede posponer');return false}
 tasksToDay(list.map(x=>x.id),to);save();toastUndo(`«${lead.title}» para ${day==='hoy'?'hoy':'mañana'}`);return true;
}
function tzSuggestHtml(q,list,routines,past){
 // Escrito en pasado: solo se pregunta cuál es, con un botón; nada de «Hoy» o «Mañana»
 if(past)return`<div class="tz-sug" role="listbox" aria-label="Tareas parecidas">${list.length?'<p class="tz-sug-h">¿Cuál has hecho?</p>':''}${list.map(({t,ids})=>{const was=t.lastDone&&t.lastDone>=past.day;return`<div class="tz-sug-row tz-sug-past"><span class="tz-sug-t"><b>${esc(t.title)}</b><small>${esc(t.date?relDate(t.date)+(t.repeat&&t.repeat!=='none'?' · '+repLabel(t).toLowerCase():''):'Sin fecha')}</small></span><button type="button" class="day-btn${was?' on':''}" data-sug="done" data-id="${esc(t.id)}" data-ids="${esc(ids.join(','))}"${was?' disabled':''}>${was?'✓ Hecha '+tzDoneDay(t.lastDone):'✓ Es esta'}</button></div>`}).join('')}
  <button type="button" class="btn sec tz-sug-log" data-sug="log">✓ ${list.length?'Es otra: apuntar':'Apuntar'} «${esc(past.title)}» como hecha ${tzDoneDay(past.day)}</button></div>`;
 const td=today(),tm=addDays(td,1);
 const row=({t,ids})=>{const r=tzRoutineOf(t),soft=softClean(t),when=t.date?relDate(t.date)+(t.repeat&&t.repeat!=='none'?' · '+repLabel(t).toLowerCase():''):'Sin fecha';
  const onHoy=t.date===td,onTm=t.date===tm,doneToday=t.lastDone===td;
  const lockTm=CasaHousePlan.blocksPostpone(t,tm,td),all=esc(ids.join(','));
  const b=(k,l,on,dis)=>`<button type="button" class="day-btn ${on?'on':''}" data-sug="${k}" data-id="${esc(t.id)}" data-ids="${all}" aria-pressed="${on}" ${dis?'disabled':''}>${on?'✓ ':''}${l}</button>`;
  return`<div class="tz-sug-row tz-sug-match"><span class="tz-sug-t"><b>${esc(t.title)}</b><small>${esc(when)}${ids.length>1?' · repetida '+ids.length+' veces':''}${r?' · rutina «'+esc(r.title)+'»':''}</small></span><span class="tz-sug-b day-btns">${b('hoy','Hoy',onHoy,onHoy)}${b('manana','Mañana',onTm,onTm||lockTm)}${doneToday?'<button type="button" class="day-btn on" disabled>✓ Hecha hoy</button>':b('done','✓ Hecha',false,false)}</span>${r?`<button type="button" class="link tz-sug-rt" data-sug="routine" data-id="${esc(t.id)}">+ Añadir lo escrito a su rutina</button>`:''}</div>`};
 return`<div class="tz-sug" role="listbox" aria-label="Tareas parecidas">${list.length?'<p class="tz-sug-h">¿Es alguna de estas? Elígela o márcala, sin duplicar</p>':''}${list.map(row).join('')}${routines.length?`<p class="tz-sug-h">🧹 Rutinas de limpieza</p>${routines.map(r=>`<div class="tz-sug-row"><span class="tz-sug-t"><b>${esc(r.title)}</b><small>${(r.taskIds||[]).length} tareas</small></span><span class="tz-sug-b"><button type="button" class="btn sec" data-sug="toRoutine" data-id="${esc(r.id)}">+ Añadir a esta rutina</button></span></div>`).join('')}`:''}
  ${list.length||routines.length?`<button type="button" class="tz-sug-apart" data-sug="apart">No es ninguna: añadir «${esc(q)}» como tarea nueva</button>`:''}
  <button type="button" class="btn sec tz-sug-log" data-sug="log">✓ ${list.length?'No es ninguna y ya':'Ya'} está hecha: apuntarla</button></div>`;
}
// Lo demás que se ha rellenado en la ficha, para no perderlo al apuntarla como hecha; null si la repetición está a medias
function taskSheetExtra(ov){
 const v=id=>ov.querySelector('#'+id)?.value||'',on=id=>!!ov.querySelector('#'+id)?.checked,repeat=v('f_r')||'none',cus=customOf(ov,repeat);if(cus===false)return null;
 return{notes:v('f_n').trim(),tzZone:v('f_zone'),assigned:v('f_who'),repeat,...(v('f_h')?{time:v('f_h')}:{}),...(on('f_u')?{urgent:true}:{}),...(on('f_imp')?{important:true}:{}),...cus};
}
// Con fecha u hora por venir, o con aviso, es algo pendiente aunque esté escrito en pasado («Hemos quedado con la gestora»)
function taskSheetAhead(ov){
 const d=ov.querySelector('#f_d')?.value||'',h=ov.querySelector('#f_h')?.value||'',n=new Date(),now=String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0');
 return d>today()||(!d||d===today())&&h>now||!!ov.querySelector('[data-alerts] input:checked');
}
// Cuadros donde se escribe una tarea nueva: Hoy (para hoy), Sin fecha y la ficha de tarea nueva
const TZ_ADD_INPUTS={qTask:{add:()=>quickTask()},qNoDate:{add:()=>quickNoDate()},f_t:{sheet:true}};
function tzSuggestFor(input){
 const cfg=TZ_ADD_INPUTS[input.id];if(!cfg)return;
 const ov=input.closest('.overlay');if(cfg.sheet&&!(ov&&ov.dataset.newTask))return;
 const anchor=cfg.sheet?input:(input.closest('.quick')||input);
 let box=anchor.nextElementSibling&&anchor.nextElementSibling.matches('.tz-sug-box')?anchor.nextElementSibling:null;
 const q=input.value.trim(),past=tzPast(q),same=past?tzSameTasks(past.title):[],list=q.length<3?[]:same.length?same:taskSimilarGrouped(past?past.title:q),routines=q.length>=3&&!past?tzRoutinesFor(q):[];
 if(q.length<3){if(box)box.remove();return}
 if(!box){box=document.createElement('div');box.className='tz-sug-box';anchor.after(box);
  box.addEventListener('click',e=>{const b=e.target.closest('[data-sug]');if(!b)return;e.stopPropagation();const title=input.value.trim(),past=tzPast(title);let ok=false;
   // El día: «ayer» si se ha escrito, o la fecha pasada puesta en la ficha
   const fd=cfg.sheet&&ov.querySelector('#f_d')?.value,day=fd&&fd<today()?fd:past?past.day:today();
   const ids=String(b.dataset.ids||b.dataset.id||'').split(',').filter(Boolean);
   // Se vacía antes de guardar: al volver a pintar, la app conserva lo escrito en el cuadro
   if(['done','hoy','manana'].includes(b.dataset.sug)){input.value='';ok=b.dataset.sug==='done'?taskDoneToday(ids[0],ids.slice(1),day):taskSugDay(ids,b.dataset.sug);if(!ok)input.value=title}
   else if(b.dataset.sug==='log'){if(!title)return;const extra=cfg.sheet?taskSheetExtra(ov):{};if(!extra)return;input.value='';ok=taskLogDone(past?past.title:title,day,extra)}
   else if(b.dataset.sug==='routine')ok=title&&taskAddToRoutine(title,b.dataset.id);
   else if(b.dataset.sug==='toRoutine')ok=title&&taskAddToRoutineId(title,b.dataset.id);
   else{box.remove();if(cfg.add)cfg.add();return}
   if(ok){input.value='';box.remove();if(cfg.sheet&&ov)ov.remove()}})}
 box.innerHTML=tzSuggestHtml(q,list,routines,past);
}
document.addEventListener('input',e=>{if(e.target&&TZ_ADD_INPUTS[e.target.id])tzSuggestFor(e.target)});

// Desplegable «Vincular a» de la ficha: Automático (según el nombre) o una zona; la tarea entra en la rutina de esa zona (Por zonas)
function tzZoneSelectHtml(t){
 const auto=taskZone({...t,tzZone:''});
 return`<div class="ts-full"><label for="f_zone">Vincular a</label><select class="field" id="f_zone"><option value="">Automático · ${esc(auto.name)}</option>${TASK_ZONES.map(z=>`<option value="${z.id}" ${t.tzZone===z.id?'selected':''}>${z.icon} ${esc(z.name)}</option>`).join('')}</select></div>`;
}

/* ---------- Repartir lo atrasado (Reorganizar): repartir lo acumulado sin sobrecargar ningún día ---------- */
// Minutos por día: entre semana poco, el fin de semana más (como el plan de limpieza)
const PRIO_CAP=()=>25;
const prioMinutes=x=>CasaHousePlan.minutesFor(x)||(x&&x.mamaKey&&(CasaMama.ROUTINES.find(r=>r.key===x.mamaKey)||{}).min)||15;
function priorityPlan(){return CasaCleaningPace.plan(flexMine(),today(),nextOcc,prioMinutes,{avoid:rainOn,start:S.cook?.lightDay===today()?addDays(today(),1):today(),keep:[...taskMine().filter(CasaCleaningPace.basic).map(t=>t.id),...taskMine().filter(t=>t.date===today()).map(t=>t.id)]})}
function taskPrioritySheet(){
 let result;try{result=priorityPlan()}catch(e){toast(e.message);return}const {plan,load}=result,t=today();
 if(!plan.length){toast('No hay tareas acumuladas que reorganizar');return}
 const days=[...new Set(plan.map(p=>p.to))].sort(),moved=plan.filter(p=>p.to!==p.from).length;
 const body=`<p class="hint">Lo importante y lo más atrasado, primero. Reparto suave: unos 25 min extra entre semana y 60 el sábado y el domingo, además de lo básico y contando la limpieza ya programada. Si una tarea que se repite vuelve a tocar pronto, se salta la vez perdida y sigue su ritmo. Los avisos importantes no se mueven.</p>
  <div class="prio-days">${days.map(d=>`<div class="prio-day"><h4>${esc(tzDay(d))} <small>· ${load[d]||0} min</small></h4><ul>${plan.filter(p=>p.to===d).map(p=>`<li>${p.important?'📅 ':''}${esc(p.title)} <small>${p.min} min${p.skip?' · salta la vez perdida':p.from<t?' · de '+esc(relDate(p.from).toLowerCase()):''}</small></li>`).join('')}</ul></div>`).join('')}</div>`;
 const ov=sheet('⚡ Repartir lo atrasado',body,{saveLabel:moved?`Aplicar (${moved})`:'Aplicar',autoFocus:false,onSave:()=>{
  if(plan.some(p=>{const x=find(S.tasks,p.id);return !x||x.done||x.date!==p.from||!CasaCleaningPace.cleaning(x)})){toast('Las tareas han cambiado. Abre de nuevo el reparto.');return false}const by=new Map(plan.map(p=>[p.id,p.to]));let n=0;
  for(const x of S.tasks)if(by.has(x.id)&&x.date!==by.get(x.id)){x.date=by.get(x.id);n++}
  (S.routines||[]).forEach(r=>{if(r.linkedTasks&&!r.archived&&(r.taskIds||[]).some(id=>by.has(id)))r.date=CasaCleaningLinks.effectiveDate(S,r)});
  save();toastUndo(n?`${n} ${n===1?'tarea reorganizada':'tareas reorganizadas'} por prioridad`:'Ya estaba todo en su sitio',7000);
 }});
 return ov;
}

/* ---------- Recordatorios: qué toca, en tono neutro (en Hoy, dentro de «Pronto», y en los avisos del móvil) ---------- */
// Datos para los recordatorios de un día (los mismos para la tarjeta y para los avisos del móvil)
function mamaInput(day,hour){
 const place=houseWxPlace(),c=place&&houseWxFor(place);
 return {today:day,hour,tasks:taskMine().filter(x=>!CasaCleaningPace.cleaning(x)||CasaCleaningPace.basic(x)),
  pets:(S.pet||[]).map(x=>({name:x.name,due:petDue(x),warn:petBuyNow(x)?0:x.warn||0,appt:petCita(x),time:petCita(x)&&x.time||''})),
  listPending:(S.items||[]).filter(i=>!i.done&&i.listId===cartList()).length,
  lowPantry:typeof pantryLow==='function'?(S.pantry||[]).filter(pantryLow).length:0,
  forecast:c?c.days:[],isWash:CasaHousePlan.isWash,isWet:CasaHousePlan.isWet,isImportant:isImportantTask,minutes:prioMinutes,dayName:tzDay,
  hasRoutines:(S.tasks||[]).some(t=>t.mamaKey)||!!(S.cook&&S.cook.mamaNoRoutines)};
}
// Lo que necesitan los avisos del móvil para calcularse
const avisosCtx=()=>({today:today(),addDays,me:ui.me||'',houseKey:(S.cook&&S.cook.avisosKey)||'',
 devices:(S.cook&&S.cook.avisosDevices)||{},
 storeDevice:(sub,mute)=>{if(!ui.me)return;S.cook=S.cook||{};S.cook.avisosDevices={...(S.cook.avisosDevices||{}),[ui.me]:{sub,mute:mute||[],at:Date.now()}};save()},timers:(S.cook&&S.cook.timers)||[],tasks:S.tasks||[],events:(S.events||[]).filter(e=>e&&!e.done),
 pets:(S.pet||[]).map(x=>({id:x.id,name:x.name,due:petDue(x),time:petCita(x)&&x.time||'',warn:x.warn||0,appt:petCita(x),custom:Array.isArray(x.alerts)})),
 // Avisos elegidos a mano (varios por cosa): próximas fechas de cada evento, recordatorio, tarea o cuidado
 alerts:avisosAlerts(),
 soft:softClean,picks:taskMine().filter(x=>!x.done&&softClean(x)&&x.date===today()).map(x=>x.id),picksTomorrow:taskMine().filter(x=>!x.done&&softClean(x)&&x.date===addDays(today(),1)).map(x=>x.id),suggest:day=>CasaCleaningPace.suggest(flexMine().filter(t=>!t.done),day,nextOcc,{picked:day===today()?dayPicks():[],ahead:0}).filter(s=>s.late>=0),
 nudges:day=>CasaMama.nudges({...mamaInput(day,9),tasks:(S.tasks||[]).filter(t=>t&&!t.done&&(!CasaCleaningPace.cleaning(t)||CasaCleaningPace.basic(t)))}),minutes:prioMinutes,
 // Caducidades en el resumen: solo dos veces por producto (3 días antes y la víspera)
 expiring:day=>pantryExpiring(day).filter(x=>[1,3].includes(diff(day,x.exp))).map(x=>x.name),owner:t=>taskOwner(t)});
function avisosAlerts(){
 const t=today(),days=Array.from({length:46},(_,i)=>addDays(t,i)),out=[];
 const add=(kind,x,title,dates,time)=>{if(!Array.isArray(x.alerts)||!x.alerts.length)return;for(const d of dates)out.push({kind,id:x.id,title,date:d,time:time||'',alerts:x.alerts})};
 const occ=x=>x.repeat&&x.repeat!=='none'?days.filter(d=>occursOn(x,d)).slice(0,3):(x.date&&x.date>=t?[x.date]:[]);
 (S.events||[]).filter(e=>e&&!e.done).forEach(e=>add('citas',e,'📅 '+e.title,occ(e),e.time));
 (S.reminders||[]).filter(r=>r&&!r.done).forEach(r=>add('hora',r,'🔔 '+r.title,occ(r),r.time));
 (S.tasks||[]).filter(x=>x&&!x.done&&x.date).forEach(x=>add('hora',x,'✅ '+x.title,x.date>=t?[x.date]:[],x.time));
 (S.pet||[]).forEach(x=>{const d=petDue(x);add('ringo',x,'🐶 Ringo: '+x.name,d&&d>=t?[d]:[],petCita(x)?x.time:'')});
 return out;
}
// Lo que «Pronto» añade a las citas y a Ringo: solo lo que no se ve ya en otra parte de Hoy
function soonNudges(){
 const lim=addDays(today(),3);let list=[];
 try{list=CasaMama.nudges({...mamaInput(today(),new Date().getHours()),all:true})}catch(e){console.error(e);return[]}
 const btn=a=>!a?'':a.kind==='task'?`<button class="btn sec" data-act="toToday" data-id="${esc(a.id)}">Pasar a hoy</button>`:a.kind==='routines'?`<button class="btn sec" data-act="mamaRoutines">Añadir rutina</button>`:a.kind==='ringo'?`<button class="btn sec" data-act="tab" data-v="ringo">Ver</button>`:'';
 // Lo de Ringo de los próximos 3 días ya sale con su propia fila
 return list.filter(n=>n.key&&!(n.key==='ringo'&&n.due<=lim)).map(n=>`<li class="row soon-tip"><span class="soon-ic" aria-hidden="true">${n.icon}</span><div class="row-main"><div class="row-title">${esc(n.text)}</div></div>${btn(n.action)}</li>`);
}
// Rutina de mañana y noche: tareas diarias cortas (se pueden borrar o cambiar como cualquier tarea)
function mamaAddRoutines(){
 const have=new Set((S.tasks||[]).filter(t=>t.mamaKey).map(t=>t.mamaKey)),add=CasaMama.ROUTINES.filter(r=>!have.has(r.key));
 if(!add.length){toast('Ya tienes la rutina de mañana y noche');return}
 for(const r of add)S.tasks.push({id:uid(),title:r.title,date:today(),who:'ambos',repeat:r.repeat,...(r.every?{every:r.every,unit:r.unit}:{}),notes:'',done:false,mamaKey:r.key});
 save();toastUndo(`Añadida la rutina de mañana y noche (${add.length} tareas cortas)`,7000);
}
Object.assign(TASKS_ACT,{mamaRoutines:()=>mamaAddRoutines(),ajustes:()=>settingsSheet()});

/* ---------- Ajustes (engranaje de Hoy): todo lo que no es del día a día ---------- */
function settingsSheet(){
 const row=(act,ic,t,s,v)=>`<li><button type="button" class="set-row" data-set="${act}"${v?` data-v="${v}"`:''}><span class="set-ic" aria-hidden="true">${ic}</span><span class="set-t"><b>${t}</b>${s?`<small>${s}</small>`:''}</span><span aria-hidden="true">›</span></button></li>`;
 const ov=sheet('⚙️ Ajustes',`<ul class="list set-list">${typeof CasaAvisos!=='undefined'?row('avisosBell','🔔','Avisos','Qué te avisa este móvil y a qué hora'):''}${row('ckTab','🛒','Supermercados y precios','Dónde compráis, código postal y ofertas de Lidl','ajustes')}${row('backups','💾','Copias de seguridad','Hacer, descargar o recuperar una copia')}${row('refreshApp','🔄','Actualizar Casa','Versión '+APP_VERSION)}${window.casaLogout?row('logout','🚪','Cerrar sesión',''):''}</ul>`,{autoFocus:false});
 ov.querySelector('[data-s=cancel]').textContent='Cerrar';
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-set]');if(!b)return;const act=b.dataset.set;
  // Cerrar sesión pide confirmar en el mismo botón
  if(act==='logout'){const t=b.querySelector('b');ACT.logout(t.dataset,t);return}
  ov.remove();if(act==='ckTab')ui.view='compras';ACT[act]({v:b.dataset.v||''},b)});
 return ov;
}

/* ---------- Avisos en el móvil: activar, ajustar horas, probar y desactivar ---------- */
// Estado de los avisos en este móvil, siempre a la vista (fuera de la tarjeta plegable) y explicando qué falta
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isAndroid=()=>/Android/i.test(navigator.userAgent);
// Navegadores dentro de otras apps (WhatsApp, Instagram, Facebook…): no permiten avisos
const isInApp=()=>/(FBAN|FBAV|Instagram|WhatsApp|; wv\)|Line\/)/i.test(navigator.userAgent);
const isStandalone=()=>!!(navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches));
function avisosState(){
 if(typeof CasaAvisos==='undefined')return'none';
 if(isInApp())return'inapp';
 if(!('serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window))return isIOS()&&!isStandalone()?'ios-browser':'unsupported';
 if(Notification.permission==='denied')return'blocked';
 return CasaAvisos.on()?'on':'off';
}
// Campanita en la tarjeta de arriba de Hoy (al lado de la fecha): 🔔 activados (abre los ajustes) · 🔕 sin activar
function avisosBell(){
 const st=avisosState();if(st==='none')return'';
 const on=st==='on',warn=!on&&st!=='off'||on&&CasaAvisos.pending();
 const label=on?(warn?'Avisos activados, pendientes de conectar':'Avisos en el móvil: activados. Ajustes'):'Avisos en el móvil: sin activar';
 return`<button class="avisos-bell ${on?'on':'off'} ${warn?'warn':''}" data-act="avisosBell" aria-label="${label}" title="${label}">${on?'🔔':'🔕'}</button>`;
}
function avisosBellTap(){
 const st=avisosState();
 if(st==='on'&&!CasaAvisos.pending())return avisosSheet();
 if(st==='off'&&!ui.avisosError)return avisosOn();
 // Algo impide los avisos (o falta conectar): explicarlo en una ventanita, con lo que se puede hacer
 const ov=sheet('🔕 Avisos en este móvil',`<div class="avisos-sheet-msg">${avisosBox()}</div>`,{autoFocus:false});
 ov.querySelector('[data-s=ok]')?.remove();ov.querySelector('[data-s=cancel]').textContent='Cerrar';
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;e.stopPropagation();ov.remove();const f=TASKS_ACT[b.dataset.act];if(f)f(b.dataset)});
 return ov;
}
function avisosBox(){
 const st=avisosState();
 if(st==='none')return'';
 if(st==='on'&&CasaAvisos.pending())return`<div class="avisos-box warn"><p>🔔 Avisos activados en este móvil, pero todavía no se ha podido conectar con el servicio de avisos (puede ser la red o la compañía: en España algunas bloquean Cloudflare durante el fútbol). Se reintenta solo cada vez que abres Casa, y también se registra a través del otro móvil de la casa cuando abra Casa.</p><button class="link" data-act="avisosRetry">Reintentar ahora</button></div>`;
 if(st==='on')return`<div class="avisos-box on"><span>🔔 Avisos en este móvil: activados</span><button class="link" data-act="avisosSheet">Ajustar</button></div>`;
 if(st==='off')return`<div class="avisos-box"><button class="btn avisos-on" data-act="avisosOn">📲 Recibir avisos en este móvil</button>${ui.avisosError?`<p class="avisos-err">${esc(ui.avisosError)}</p>`:''}</div>`;
 const msg={'ios-browser':'Para recibir avisos en el iPhone, abre Casa desde su icono de la pantalla de inicio (en Safari: Compartir › «Añadir a pantalla de inicio»). Desde Safari el iPhone no permite avisos.',
  inapp:'Casa está abierta dentro de otra app (WhatsApp, Instagram…), y ahí no hay avisos. Ábrela en Chrome'+(isIOS()?' o desde el icono de la pantalla de inicio':'')+'.',
  unsupported:isAndroid()?'Este navegador no permite avisos. Abre Casa en Chrome.':'Este navegador no permite avisos. En iPhone, abre Casa desde el icono de la pantalla de inicio.',
  blocked:isAndroid()?'Los avisos están bloqueados para Casa. En Chrome: toca el candado (o ⋮ › Ajustes del sitio) junto a la dirección › Notificaciones › Permitir. Si sigue sin ir: Ajustes del móvil › Aplicaciones › Chrome › Notificaciones › activadas. Luego vuelve a abrir Casa.':'Los avisos están bloqueados en este móvil. Actívalos en Ajustes › Notificaciones › Casa (permitir notificaciones) y vuelve a abrir Casa.'}[st];
 return`<div class="avisos-box warn"><p>⚠️ ${esc(msg)}</p></div>`;
}
// Clave privada de la casa (para que solo vuestros móviles puedan mandaros avisos); se guarda con los datos de Casa
function avisosHouseKey(){
 S.cook=S.cook||{};if(S.cook.avisosKey)return S.cook.avisosKey;
 const b=new Uint8Array(24);crypto.getRandomValues(b);S.cook.avisosKey=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');save();return S.cook.avisosKey;
}
async function avisosOn(){
 if(!ui.me){whoAmI(()=>avisosOn());return}
 ui.avisosError='';
 avisosHouseKey();
 toast('Activando los avisos… acepta el permiso si te lo pide');
 try{const r=await CasaAvisos.enable(avisosCtx());ui.avisosError='';toast(r&&r.pending?'Avisos activados. Falta conectar con el servicio: se reintenta solo.':'✅ Avisos activados en este móvil');render()}
 catch(e){ui.avisosError=(/failed to fetch|networkerror|load failed/i.test(String(e&&e.message))?'No se ha podido conectar con el servicio de avisos. Prueba con otra red (wifi o datos) o más tarde.':(String(e&&e.message||e)||'No se han podido activar los avisos.'))+(isAndroid()&&/permiso|bloquead/i.test(String(e&&e.message))?' En Chrome: candado junto a la dirección › Notificaciones › Permitir, y vuelve a pulsar.':'');toast(ui.avisosError);render()}
}
const AVISO_TYPES=[['resumen','Resumen del día'],['elegir','Elegir qué limpio hoy (por la mañana)'],['elegido','Lo elegido que queda (por la noche)'],['urgente','Lo urgente'],['hora','Tareas con hora'],['citas','Citas (30 min antes)'],['ringo','Ringo'],['manana','Lo de mañana'],['timers','Temporizadores (lavadora, secadora…)'],['alarma','Avisos a una hora'],['mensaje','Mensajes del otro («… dice»)']];
function avisosSheet(){
 const h=CasaAvisos.hours(),P=CasaAvisos.prefs(),me=meName(),on=k=>P.types[k]!==false?'checked':'';
 // Vista previa del resumen de la mañana con lo de hoy
 const t=today(),todo=(S.tasks||[]).filter(x=>!x.done&&x.date===t&&forTask(x)),evs=(S.events||[]).filter(e=>occursOn(e,t)&&e.time);
 const prev=todo.length||evs.length?`${plural(todo.length+evs.length,'cosa','cosas')} hoy: ${[...todo.slice(0,3).map(x=>x.title.toLowerCase()),...evs.slice(0,1).map(e=>e.title.toLowerCase()+' a las '+e.time)].join(', ')}${todo.length>3?'…':''}`:'Hoy no tienes nada pendiente 🌿';
 const sw=k=>`<input type="checkbox" class="la-sw" data-av-type="${k}" ${on(k)} aria-label="${esc((AVISO_TYPES.find(a=>a[0]===k)||[k,k])[1])}">`;
 const tile=(k,ic,l,extra,c)=>`<label class="la-atile" style="--zc:${c}"><span class="la-atop"><span class="la-em" aria-hidden="true">${ic}</span>${sw(k)}</span><b>${l}</b>${extra}</label>`;
 const time=(id,v,l)=>`<input class="la-time" type="time" id="${id}" value="${esc(v)}" aria-label="${l}">`;
 const row=(k,ic,l,sub)=>`<label class="la-arow"><span class="la-arow-ic" aria-hidden="true">${ic}</span><span><b>${l}</b>${sub?`<small>${sub}</small>`:''}</span>${sw(k)}</label>`;
 const ov=sheet(`🔔 Avisos${me?' de '+esc(me):''}`,`<div class="la-lock"><span class="la-lock-ap" aria-hidden="true">🏠</span><span><b>Casa · Tu día</b><span>${esc(prev)}</span></span><small>${esc(h.morning)}</small></div>
  <div class="la-avstat" data-av-status><span>Comprobando quién los tiene activados…</span></div>
  <p class="la-h">¿Qué quieres que te avise?</p>
  <div class="la-agrid">${tile('resumen','☀️','Resumen del día',time('av_m',h.morning,'Hora del resumen del día'),'#FF6B3D')}${tile('urgente','🚨','Lo urgente',time('av_n',h.noon,'Hora de lo urgente'),'#F43F5E')}${tile('citas','📅','Citas','<small>30 min antes</small>','#2B9BFF')}${tile('hora','⏰','Tareas con hora','<small>A su hora</small>','#1FAF7A')}${tile('ringo','🐶','Ringo','<small>Vacunas, pastillas…</small>','#F08A24')}</div>
  <div class="la-arows"><label class="la-arow"><span class="la-arow-ic" aria-hidden="true">👤</span><span><b>Sin lo asignado al otro</b><small>Lo que asignes a una persona, solo a su móvil</small></span><input type="checkbox" class="la-sw" id="av_mine" ${P.mine?'checked':''}></label></div>
  <details class="av-more"><summary><b>Más avisos</b><span class="tz-caret" aria-hidden="true">⌄</span></summary>
  <div class="la-agrid">${tile('manana','🌙','Lo de mañana',time('av_e',h.evening,'Hora de lo de mañana'),'#7A5CFF')}</div>
  <div class="la-arows">${row('timers','⏲️','Lavadora y temporizadores','Cuando terminan')}${row('alarma','🔔','Avisos a una hora','Los que pones a mano')}${row('mensaje','💬','Mensajes del otro','«… dice»')}${row('elegir','🧹','Elegir qué limpio hoy','Por la mañana')}${row('elegido','🌙','Lo elegido que queda','Por la noche')}</div></details>
  <div data-av-list></div>
  <p class="hint">Cada persona los activa o quita en su móvil. Llegan aunque Casa esté cerrada.</p>
  <div class="avisos-actions"><button type="button" class="btn sec" data-av-test>Enviar una prueba</button><button type="button" class="btn sec" data-av-off>Desactivar en este móvil</button></div>`,
  {saveLabel:'Guardar',autoFocus:false,onSave:ov=>{CasaAvisos.setHours({morning:val(ov,'av_m')||'09:00',noon:val(ov,'av_n')||'13:00',evening:val(ov,'av_e')||'21:00'});CasaAvisos.setPrefs({types:Object.fromEntries([...ov.querySelectorAll('[data-av-type]')].map(i=>[i.dataset.avType,i.checked])),mine:ov.querySelector('#av_mine').checked});CasaAvisos.syncNow(avisosCtx()).catch(()=>{});toast('Avisos de este móvil guardados')}});
 const box2=ov.querySelector('[data-av-list]');if(box2)box2.innerHTML=remindersListHtml();
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-rm-cancel]');if(!b)return;e.preventDefault();remindCancel(b.dataset.rmCancel);const bx=ov.querySelector('[data-av-list]');if(bx)bx.innerHTML=remindersListHtml()});
 CasaAvisos.status(avisosCtx()).then(r=>{const box=ov.querySelector('[data-av-status]');if(!box)return;const ids=[...new Set([(ui.me||'yo'),((partner()||{}).id||'juanma')])];box.innerHTML=ids.map((id,i)=>{const ok=(r.people||{})[id];return`<span class="la-avp ${ok?'ok':'warn'}"><span class="la-av" style="--pc:${typeof laPersonColor==='function'?laPersonColor(id,i):'#888'}">${esc((personName(id)||'?').charAt(0).toUpperCase())}</span><span><b>${esc(personName(id))}</b><small>${ok?'✅ Activados':'⚠️ Sin activar'}</small></span></span>`}).join('')});
 ov.querySelector('[data-av-test]').onclick=async()=>{try{await CasaAvisos.test();toast('Prueba enviada: debería llegar en unos segundos')}catch(e){toast(String(e&&e.message||e))}};
 ov.querySelector('[data-av-off]').onclick=async()=>{await CasaAvisos.disable();ov.remove();toast('Avisos desactivados en este móvil');render()};
 return ov;
}
Object.assign(TASKS_ACT,{avisosBell:()=>avisosBellTap(),avisosOn:()=>avisosOn(),avisosSheet:()=>avisosSheet(),avisosRetry:()=>{toast('Reintentando…');CasaAvisos.syncNow(avisosCtx()).then(()=>{toast(CasaAvisos.pending()?'Sigue sin conexión con el servicio. Prueba con otra red.':'✅ Conectado: los avisos ya llegan a este móvil');render()}).catch(()=>toast('Sigue sin conexión con el servicio. Prueba con otra red (wifi o datos) o más tarde.'))}});

/* ---------- Temporizadores y avisos a una hora (se comparten entre los dos móviles) ---------- */
// Programas habituales de cada aparato (minutos); siempre se puede poner otro tiempo
const TIMER_PROGRAMS={
 lavadora:[['Rápido',30],['Delicado',60],['Diario',90],['Mixto',105],['Algodón',150],['Eco',210]],
 secadora:[['Rápido',45],['Sintético',75],['Algodón',120],['Armario',150]],
 lavavajillas:[['Rápido',30],['Diario',90],['Intensivo',150],['Eco',210]],
 horno:[['30 min',30],['45 min',45],['1 h',60]],
};
const timerKind=l=>/lavadora/i.test(l)?'lavadora':/secadora/i.test(l)?'secadora':/lavavajillas/i.test(l)?'lavavajillas':/horno/i.test(l)?'horno':'';
function timerPresets(){
 const L=(S.cook&&S.cook.houseLaundry)||{},washers=L.twoWashers?CasaHousePlan.washerNames(L):['Lavadora'];
 return [...washers,...(L.dryer!==false?['Secadora']:[])];
}
// ¿Toca hoy lavadora o secadora? (pendiente hoy o atrasada, o hecha hoy)
const isLaundryTask=t=>!!t&&(CasaHousePlan.isWash(t)||/\b(lavadora|lavadoras|secadora|colada)\b/i.test(taskNorm(t.title)));
function laundryToday(){const d=today();return (S.tasks||[]).some(t=>isLaundryTask(t)&&(!t.done&&t.date&&t.date<=d||t.lastDone===d||t.done&&t.doneAt===d))}
const timerMins=l=>Number((S.cook&&S.cook.timerMins||{})[l])||({lavadora:90,secadora:120,lavavajillas:150,horno:45}[timerKind(l)])||30;
const timersActive=()=>((S.cook&&S.cook.timers)||[]).filter(t=>t&&t.end>Date.now()-15*60e3);
const alarmsActive=()=>((S.cook&&S.cook.alarms)||[]).filter(a=>a&&a.at>Date.now()-5*60e3);
const hm=m=>m>=60?`${Math.floor(m/60)} h${m%60?' '+(m%60)+' min':''}`:`${m} min`;
const timerLeft=t=>{const m=Math.ceil((t.end-Date.now())/60e3);return m<=0?'✅ Lista':'quedan '+hm(m)};
const clock=ms=>new Date(ms).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
// Fecha local «AAAA-MM-DD» (no la universal: cerca de medianoche cambia de día)
const localDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const personName=id=>id==='ambos'?'los dos':((S.people||[]).find(p=>p.id===id)||{name:id}).name;
// Para quién: yo, el otro o los dos (personas de la casa)
function whoOptions(sel){const me=ui.me||'yo',other=(partner()||{}).id||'juanma';return[[me,'Para mí'],[other,'Para '+personName(other)],['ambos','Para los dos']].map(([v,l])=>`<option value="${v}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('')}
const whoTo=v=>v==='ambos'?[...new Set([(ui.me||'yo'),((partner()||{}).id||'juanma')])]:[v];
function timerCard(){
 const ts=timersActive(),as=alarmsActive();
 // Solo se enseña si hay alguno en marcha
 if(!ts.length&&!as.length)return'';
 return`<section class="timers">${ts.map(t=>`<div class="timer-row ${t.end<=Date.now()?'done':''}"><span aria-hidden="true">⏲️</span><span class="timer-t"><b>${esc(t.label)}${t.program?' · '+esc(t.program):''}</b><small>${esc(timerLeft(t))} · a las ${clock(t.end)}</small></span><button class="timer-x" data-act="timerStop" data-id="${esc(t.id)}" aria-label="Quitar temporizador ${esc(t.label)}">✕</button></div>`).join('')}
  ${as.map(a=>`<div class="timer-row alarm"><span aria-hidden="true">${a.to.length>1||a.to[0]!==(ui.me||'yo')?'💬':'🔔'}</span><span class="timer-t"><b>${esc(a.text)}</b><small>${new Date(a.at).toDateString()===new Date().toDateString()?'Hoy':new Date(a.at).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'})} a las ${clock(a.at)} · ${esc(a.to.length>1?'para los dos':'para '+(a.to[0]===(ui.me||'yo')?'mí':personName(a.to[0])))}</small></span>${canControlRemind(a)?`<button class="timer-x" data-act="alarmStop" data-id="${esc(a.id)}" aria-label="Quitar aviso">✕</button>`:''}</div>`).join('')}</section>`;
}
function timerSheet(){
 const ap=timerPresets();
 const ov=sheet('⏲️ Temporizador',`<label for="tm_ap">Aparato</label><select class="field" id="tm_ap">${ap.map(l=>`<option>${esc(l)}</option>`).join('')}</select>
  <div class="tm-progs" data-tm-progs></div>
  <div class="grid2"><div><label for="tm_h">Horas</label><input class="field" type="number" inputmode="numeric" min="0" max="12" id="tm_h"></div><div><label for="tm_m">Minutos</label><input class="field" type="number" inputmode="numeric" min="0" max="59" id="tm_m"></div></div>
  <label for="tm_to">Avisar</label><select class="field" id="tm_to">${whoOptions(ui.me||'yo')}</select>`,{saveLabel:'Empezar',autoFocus:false,onSave:ov=>{
  const ap=val(ov,'tm_ap'),label=ap||'Lavadora',mins=(Number(val(ov,'tm_h'))||0)*60+(Number(val(ov,'tm_m'))||0);
  if(!(mins>=1&&mins<=720)){toast('Pon cuánto dura (horas y minutos)');return false}
  timerStart(label,mins,!!ap,ov.dataset.prog||'',whoTo(val(ov,'tm_to')));
 }});
 const setT=m=>{ov.querySelector('#tm_h').value=Math.floor(m/60);ov.querySelector('#tm_m').value=m%60};
 const draw=()=>{const l=val(ov,'tm_ap'),k=timerKind(l);
  ov.querySelector('[data-tm-progs]').innerHTML=(TIMER_PROGRAMS[k]||[]).map(([n,m])=>`<button type="button" class="chip" data-tm-prog="${m}" data-name="${esc(n)}">${esc(n)} · ${hm(m)}</button>`).join('');
  delete ov.dataset.prog;setT(l?timerMins(l):30)};
 ov.querySelector('#tm_ap').onchange=draw;
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-tm-prog]');if(!b)return;ov.querySelectorAll('[data-tm-prog]').forEach(x=>x.classList.toggle('on',x===b));ov.dataset.prog=b.dataset.name;setT(Number(b.dataset.tmProg))});
 draw();return ov;
}
function timerStart(label,mins,remember,program,to){
 S.cook=S.cook||{};
 if(remember)S.cook.timerMins={...(S.cook.timerMins||{}),[label]:mins};
 const t={id:uid(),label,program,end:Date.now()+mins*60e3,by:ui.me||'',to};
 S.cook.timers=[...timersActive(),t];save();timerLocal(t);
 CasaAvisos.send(avisosCtx(),{to,id:'tm-'+t.id,at:new Date(t.end).toISOString(),title:'⏲️ '+label+' lista',body:CasaAvisos.timerBody(label),tag:'casa-timer-'+t.id,type:'timers'})
  .then(r=>toast(r.devices?`⏲️ ${label}: aviso a las ${clock(t.end)}`:`⏲️ ${label} en marcha hasta las ${clock(t.end)}. Para que avise al móvil, activa «Recibir avisos» en él.`))
  .catch(()=>toast(`⏲️ ${label} en marcha hasta las ${clock(t.end)} (aviso al móvil: activa «Recibir avisos»).`));
}
function timerStop(id){S.cook.timers=timersActive().filter(t=>t.id!==id);save();CasaAvisos.cancel(avisosCtx(),'tm-'+id)}
function alarmSheet(){
 const now=new Date(Date.now()+30*60e3),d=localDay(now),h=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const ov=sheet('🔔 Aviso',`<input class="field" id="al_t" placeholder="¿De qué aviso? Ej.: sacar el pollo del congelador" maxlength="200" aria-label="Texto del aviso">
  <label for="al_to">Para</label><select class="field" id="al_to">${whoOptions(ui.me||'yo')}</select>
  <label class="av-type"><input type="checkbox" id="al_now"><span>Ahora mismo</span></label>
  <div class="grid2" data-al-when><div><label for="al_d">Día</label><input class="field" type="date" id="al_d" value="${d}"></div><div><label for="al_h">Hora</label><input class="field" type="time" id="al_h" value="${h}"></div></div>`,{saveLabel:'Enviar',autoFocus:false,onSave:ov=>{
  const text=val(ov,'al_t');if(!text){toast('Escribe de qué es el aviso');return false}
  const now=ov.querySelector('#al_now').checked,at=now?Date.now():new Date(val(ov,'al_d')+'T'+(val(ov,'al_h')||'09:00')).getTime();
  if(!now&&!(at>Date.now()+30e3)){toast('Elige un día y una hora que aún no hayan pasado');return false}
  const to=whoTo(val(ov,'al_to')),forOther=to.some(p=>p!==(ui.me||'yo')),me=meName()||'Casa';
  const a={id:'al-'+uid(),text,at,to,by:ui.me||''};
  if(!now){S.cook=S.cook||{};S.cook.alarms=[...alarmsActive(),a];save()}
  CasaAvisos.send(avisosCtx(),{to,id:a.id,at:new Date(at).toISOString(),title:forOther?'💬 '+me+' dice':'🔔 Aviso',body:text,tag:'casa-'+a.id,type:forOther?'mensaje':'alarma'})
   .then(r=>toast(!r.devices?`Aviso guardado, pero ${forOther?personName(to.find(p=>p!==(ui.me||'yo'))):'este móvil'} aún no tiene activados los avisos.`:now?'Aviso enviado':`Aviso programado para las ${clock(at)}`))
   .catch(e=>toast(String(e&&e.message||e)));
 }});
 const sync=()=>{ov.querySelector('[data-al-when]').style.display=ov.querySelector('#al_now').checked?'none':''};ov.querySelector('#al_now').onchange=sync;
 ov.querySelector('#al_to').onchange=()=>{if(val(ov,'al_to')!==(ui.me||'yo')&&!val(ov,'al_t'))ov.querySelector('#al_now').checked=true;sync()};
 sync();return ov;
}
function alarmStop(id){const a=alarmsActive().find(a=>a.id===id);if(a&&!canControlRemind(a)){toast('Solo '+personName(avisosAdmin())+' puede quitar este aviso');return}S.cook.alarms=alarmsActive().filter(a=>a.id!==id);save();CasaAvisos.cancel(avisosCtx(),id)}
// Con Casa abierta: aviso en pantalla al terminar y la cuenta atrás se actualiza sola
const timerLocalSet=new Set();
function timerLocal(t){
 if(!t||timerLocalSet.has(t.id)||t.end<=Date.now())return;timerLocalSet.add(t.id);
 setTimeout(()=>{if(!timersActive().some(x=>x.id===t.id))return;toast(`⏲️ ${t.label} lista`);if(ui.view==='hoy')render()},t.end-Date.now());
}
setInterval(()=>{try{if(ui.view!=='hoy'||document.querySelector('.overlay')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement&&document.activeElement.tagName))return;if(timersActive().length||alarmsActive().length)render();timersActive().forEach(timerLocal)}catch(e){}},30000);
Object.assign(TASKS_ACT,{timerSheet:()=>{if(!ui.me){whoAmI(()=>timerSheet());return}timerSheet()},timerStop:d=>timerStop(d.id),alarmSheet:()=>{if(!ui.me){whoAmI(()=>alarmSheet());return}alarmSheet()},alarmStop:d=>alarmStop(d.id)});

/* ---------- Recordatorio de una tarea: a quién (Mari, Juanma o los dos) y cuándo ---------- */
// Quién manda en los recordatorios: Mari (persona «yo») controla todos; el otro solo los que se pone a sí mismo
const avisosAdmin=()=>(S.cook&&S.cook.avisosAdmin)||'yo';
const isAvisosAdmin=()=>(ui.me||'yo')===avisosAdmin();
const canControlRemind=r=>!r||isAvisosAdmin()||(r.by===(ui.me||'')&&!(r.to||[]).includes(avisosAdmin()));
const remindWho=to=>to&&to.length>1?'los dos':personName((to||[])[0]||'');
function remindLabel(t){
 const r=t&&t.remind;if(!r||!(r.at>Date.now()-3600e3))return'';
 const d=new Date(r.at),day=d.toDateString()===new Date().toDateString()?'hoy':d.toDateString()===new Date(Date.now()+864e5).toDateString()?'mañana':d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric'});
 return `🔔 ${day} ${clock(r.at)} · ${remindWho(r.to)}`;
}
function taskRemindHtml(t,alerts){
 const on=new Set((alerts||[]).map(Number));
 const r=t.remind&&t.remind.at>Date.now()-3600e3?t.remind:null,d=r?new Date(r.at):null;
 // Recordatorio puesto por Mari (o para ella): el otro lo ve, pero no lo puede cambiar
 if(r&&!canControlRemind(r))return alertsHtml([...on],'Avisos antes de la fecha y hora de la tarea. Puedes marcar varios.')+`<div class="ts-remind locked" data-rm-locked><p>${esc(remindLabel(t))} · puesto por ${esc(personName(r.by||avisosAdmin()))}<br><small>Solo ${esc(personName(avisosAdmin()))} puede cambiarlo o quitarlo.</small></p></div>`;
 let day=d?localDay(d):(t.date||today()),hour=d?String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'):(t.time||'09:00');
 // Sin recordatorio aún: si la hora propuesta ya ha pasado (p. ej. hoy a las 9:00 por la tarde), se propone la próxima hora en punto con margen; si no, no se podría guardar
 if(!d&&!(new Date(day+'T'+hour).getTime()>Date.now()+60e3)){const n=new Date(Date.now()+30*60e3);n.setMinutes(0,0,0);n.setHours(n.getHours()+1);day=localDay(n);hour=String(n.getHours()).padStart(2,'0')+':00'}
 const sel=r?(r.to.length>1?'ambos':r.to[0]):(ui.me||'yo');
 // Un solo bloque «Avisos»: los chips de antes de la tarea y, como un chip más, «Otro día y hora…» (el recordatorio, que puede ser para otra persona)
 return`<label>🔔 Avisos</label><div class="al-chips" data-alerts>${ALERT_OPTS.map(([m,l])=>`<label class="chip ${on.has(m)?'on':''}"><input type="checkbox" value="${m}" ${on.has(m)?'checked':''}>${l}</label>`).join('')}<label class="chip rm-chip ${r?'on':''}"><input type="checkbox" id="f_rm" aria-label="Avisar otro día y hora" ${r?'checked':''}>🕑 ${r?esc(remindLabel(t).replace(/^🔔 /,'')):'Otro día y hora…'}</label></div>
  <p class="hint" style="margin-top:2px">Avisos antes de la fecha y hora de la tarea. Con «Otro día y hora» eliges cuándo y para quién.</p>
  <div class="ts-remind"><div class="ts-rm-f" ${r?'':'hidden'}><div class="grid2"><div><label for="f_rm_d">Día</label><input class="field" type="date" id="f_rm_d" value="${day}"></div><div><label for="f_rm_h">Hora</label><input class="field" type="time" id="f_rm_h" value="${hour}"></div></div>
  <label for="f_rm_to">Para</label><select class="field" id="f_rm_to">${isAvisosAdmin()?whoOptions(sel):`<option value="${esc(ui.me||'')}">Para mí</option>`}</select></div></div>`;
}
// «Para» en la ficha: dice a quién avisará y si a alguien le faltan los avisos (solo si el servicio contesta)
function taskWhoWire(ov){
 const s=ov.querySelector('#f_who'),box=ov.querySelector('[data-who-av]');if(!s||!box)return;let n=0;
 const draw=()=>{const v=s.value,k=++n;box.hidden=v!=='ambos';box.textContent=v==='ambos'?'🔔 Los avisos de esta tarea son para los dos.':'';
  if(!v||typeof CasaAvisos==='undefined')return;const ids=v==='ambos'?S.people.map(p=>p.id):[v];
  CasaAvisos.status(avisosCtx()).then(r=>{if(k!==n||!r||!r.ok)return;const off=ids.filter(id=>!(r.people||{})[id]).map(personName),m=off.length>1;if(!off.length)return;
   box.hidden=false;box.textContent=`⚠️ ${off.join(' y ')} no ${m?'tienen':'tiene'} los avisos activados: no le${m?'s':''} llegarán. Se activan en su móvil, en Hoy › ⚙️ › Avisos.`}).catch(()=>{})};
 s.addEventListener('change',draw);if(s.value)draw();
}
function taskRemindWire(ov){const c=ov.querySelector('#f_rm'),f=ov.querySelector('.ts-rm-f');if(c&&f)c.onchange=()=>{f.hidden=!c.checked}}
// Lee el recordatorio de la ficha: {at,to} o null si está quitado; false si la hora no vale
function taskRemindRead(ov){
 if(ov.querySelector('[data-rm-locked]'))return 'keep';
 const c=ov.querySelector('#f_rm');if(!c||!c.checked)return null;
 const at=new Date(val(ov,'f_rm_d')+'T'+(val(ov,'f_rm_h')||'09:00')).getTime();
 if(!(at>Date.now()+30e3)){toast('El recordatorio tiene que ser para un día y hora que aún no hayan pasado');return false}
 return {at,to:whoTo(val(ov,'f_rm_to')),by:ui.me||''};
}
// Programa (o quita) el aviso del recordatorio en el servicio
function taskRemindSync(t,prev){
 const ctx=avisosCtx(),id='tr-'+t.id,r=t.remind;
 const same=prev&&r&&prev.at===r.at&&String(prev.to)===String(r.to);
 if(prev&&!same)CasaAvisos.cancel(ctx,id);
 if(!r||same||typeof CasaAvisos==='undefined')return;
 const forOther=r.to.some(p=>p!==(ui.me||'yo')),me=meName()||'Casa';
 CasaAvisos.send(ctx,{to:r.to,id,at:new Date(r.at).toISOString(),title:'🔔 '+String(t.title).slice(0,100),body:forOther?`${me} te lo recuerda`+(t.notes?' · '+t.notes:''):(t.notes||'Recordatorio de tarea'),tag:'casa-'+id,type:forOther?'mensaje':'alarma'})
  .then(x=>{if(!x.devices)toast('Recordatorio guardado, pero '+remindWho(r.to)+' no tiene los avisos activados en su móvil.')}).catch(()=>toast('Recordatorio guardado; se avisará cuando haya conexión con el servicio de avisos.'));
}

// Todos los recordatorios programados (de tareas y avisos a una hora), con quién los puso y para quién
function remindersAll(){
 const now=Date.now()-60e3,out=[];
 for(const t of S.tasks||[])if(t&&!t.done&&t.remind&&t.remind.at>now)out.push({key:'t:'+t.id,text:t.title,at:t.remind.at,to:t.remind.to||[],by:t.remind.by||''});
 for(const a of alarmsActive())if(a.at>now)out.push({key:'a:'+a.id,text:a.text,at:a.at,to:a.to||[],by:a.by||''});
 return out.sort((x,y)=>x.at-y.at);
}
function remindersListHtml(){
 // Mari los ve todos; el otro, solo los suyos (para él o puestos por él)
 const me=ui.me||'yo',list=remindersAll().filter(r=>isAvisosAdmin()||r.to.includes(me)||r.by===me);
 if(!list.length)return'<p class="hint">No hay recordatorios programados.</p>';
 return`<h4 class="av-h">Recordatorios programados</h4><ul class="av-list">${list.map(r=>{const d=new Date(r.at),day=d.toDateString()===new Date().toDateString()?'Hoy':d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
  return`<li><span><b>${esc(r.text)}</b><small>${esc(day)} ${clock(r.at)} · para ${esc(remindWho(r.to))}${r.by?' · puesto por '+esc(personName(r.by)):''}</small></span>${canControlRemind(r)?`<button type="button" class="timer-x" data-rm-cancel="${esc(r.key)}" aria-label="Quitar recordatorio">✕</button>`:''}</li>`}).join('')}</ul>`;
}
function remindCancel(key){
 const [kind,id]=[key.slice(0,1),key.slice(2)];
 if(kind==='a')return alarmStop(id);
 const t=find(S.tasks,id);if(!t||!t.remind)return;
 if(!canControlRemind(t.remind)){toast('Solo '+personName(avisosAdmin())+' puede quitar este recordatorio');return}
 CasaAvisos.cancel(avisosCtx(),'tr-'+t.id);t.remind=null;save();toast('Recordatorio quitado');
}

function cleaningDatesRepair(){
 if(cleaningDatesRepair.busy||!canWrite||syncState==='ro')return false;
 const fixes=CasaCleaningPace.repairs(S.tasks,today(),nextOcc).filter(p=>{const x=find(S.tasks,p.id);return !(x&&x.manualDate&&x.manualDate===x.date)});if(!fixes.length)return false;
 cleaningDatesRepair.busy=true;try{saveLocalBackup('antes-frecuencias-limpieza-'+Date.now(),clone(S),'Antes de corregir repeticiones de limpieza');for(const p of fixes)find(S.tasks,p.id).date=p.to;(S.routines||[]).filter(r=>r.linkedTasks&&!r.archived).forEach(r=>r.date=CasaCleaningLinks.effectiveDate(S,r));save();return true}finally{cleaningDatesRepair.busy=false}
}
// Reutiliza el día ligero y su motor de reparto: solo cambia las fechas flexibles.
const dayRhythms={normal:{label:'Normal',desc:'Mantiene la planificación actual.'},busy:{label:'Día ocupado',desc:'Hasta 25 min estimados de limpieza flexible, además de lo básico.'},rest:{label:'Descanso',desc:'Solo lo básico y lo que decidas mantener.'}};
function dayRhythmLabel(day=today()){const selected=S.cook?.dayRhythm;return selected?.day===day?dayRhythms[selected.mode]?.label||'':''}
function skipCleaningDay(){
 const td=today();let mode=S.cook?.dayRhythm?.day===td?S.cook.dayRhythm.mode:'rest';if(!dayRhythms[mode])mode='rest';
 const dueNow=()=>flexMine().filter(t=>!t.done&&taskDoneDay(t)!==td&&CasaCleaningPace.cleaning(t)&&tzDate(t.date)&&t.date<=td);
 const firm=t=>!!t.manualFirm&&t.manualDate===t.date;
 const basics=t=>CasaCleaningPace.basic(t)||firm(t)||t.manualDate===td&&t.date===td;
 let due=dueNow(),selected=new Set(),shownPlan=null;
 function chooseDefaults(){
  selected=new Set(due.filter(t=>mode==='normal'||basics(t)).map(t=>t.id));
  if(mode==='busy'){
   const used=due.filter(t=>selected.has(t.id)&&!CasaCleaningPace.basic(t)).reduce((n,t)=>n+prioMinutes(t),0);
   const busy=CasaCleaningPace.group(CasaCleaningPace.suggest(due.filter(t=>!selected.has(t.id)&&!rainOn(t,td)),td,nextOcc,{ahead:0}));
   for(const g of CasaCleaningPace.fit(busy,prioMinutes,Math.max(0,25-used)).groups)for(const id of (g.same?.length?g.same:[g.lead.task.id]))selected.add(id);
  }
 }
 function result(){
  if(mode==='normal')return {plan:[]};
  const listed=new Set(due.map(t=>t.id));
  const keep=[...selected,...flexMine().filter(x=>!x.done&&(!listed.has(x.id)||firm(x)||taskDoneDay(x)===td)).map(x=>x.id)];
  return CasaCleaningPace.plan(flexMine(),td,nextOcc,prioMinutes,{keep,avoid:rainOn});
 }
 function stateKey(){return JSON.stringify({day:today(),tasks:taskMine().map(t=>[t.id,t.title,t.date,t.repeat,t.every,t.unit,t.done,t.lastDone,t.urgent,t.important,t.time,t.manualDate,t.manualFirm,t.manualOn,t.remind,t.assigned,t.own,t.plan,t.mamaKey,t.doneAt,prioMinutes(t)])})}
 let shownState=stateKey();chooseDefaults();
 const ov=sheet('Hoy, un día ligero',`<p class="hint">Elige tu ritmo para hoy. Las citas, urgentes, recordatorios, Ringo y fechas fijadas en su ficha no se cambian.</p><div class="rhythm-modes" role="group" aria-label="Ritmo de limpieza">${Object.entries(dayRhythms).map(([m,{label,desc}])=>`<button type="button" class="rhythm-mode" data-rhythm="${m}" aria-pressed="false"><b>${label}</b><small>${desc}</small></button>`).join('')}</div><h2>Qué se queda hoy</h2><div class="home-checklist" data-rhythm-keep></div><h2>Qué se reparte</h2><div data-rhythm-preview aria-live="polite"></div><p class="hint">Solo cambia la limpieza pendiente. Las tareas hechas y sus frecuencias no se modifican. Mañana vuelve el modo normal.</p>`,{saveLabel:'Saltar hoy y repartir',autoFocus:false,onSave:()=>{
  if(!canWrite||syncState==='ro'){toast('No se puede guardar en modo solo lectura');return false}
  if(today()!==td){toast('Ha cambiado el día. Abre de nuevo el día ligero.');return false}
  if(stateKey()!==shownState){due=dueNow();chooseDefaults();draw();toast('Han cambiado las tareas. Revisa el reparto antes de aplicar.');return false}
  let r;try{r=result()}catch(e){toast(e.message);return false}
  if(JSON.stringify(r.plan)!==JSON.stringify(shownPlan)){draw();toast('El reparto ha cambiado. Revisa las nuevas fechas.');return false}
  if(mode!=='normal'){
   for(const row of r.plan){const task=find(S.tasks,row.id);if(!task||task.done||firm(task)||!CasaCleaningPace.cleaning(task)||oneOffTask(task))continue;task.date=row.to;task.skippedCount=(Number(task.skippedCount)||0)+1;task.lastSkipped=td}
   tasksToDay([...selected].filter(id=>{const x=find(S.tasks,id);return x&&softClean(x)&&!firm(x)&&x.date<td}),td);
   (S.routines||[]).filter(r=>r.linkedTasks&&!r.archived).forEach(r=>r.date=CasaCleaningLinks.effectiveDate(S,r));
  }
  S.cook={...S.cook,dayRhythm:{day:td,mode},lightDay:mode==='normal'?null:td,lightKeep:[]};
  save();toastUndo(mode==='normal'?'Ritmo normal: fechas actuales conservadas':`${dayRhythms[mode].label}: ${r.plan.length} tareas repartidas, ninguna marcada como hecha.`,8000);
 }});
 function draw(){
  ov.querySelectorAll('[data-rhythm]').forEach(b=>{b.classList.toggle('on',b.dataset.rhythm===mode);b.setAttribute('aria-pressed',String(b.dataset.rhythm===mode))});
  ov.querySelector('[data-rhythm-keep]').innerHTML=due.length?due.map(t=>`<label class="rhythm-task"><input type="checkbox" data-light-keep="${esc(t.id)}" ${selected.has(t.id)?'checked':''} ${firm(t)||mode==='normal'?'disabled':''}><span>${esc(t.title)}<small>${firm(t)?'Fecha fijada':CasaCleaningPace.basic(t)?'Básica':prioMinutes(t)+' min estimados'}</small></span></label>`).join(''):'<p class="hint">No hay limpieza pendiente.</p>';
  const box=ov.querySelector('[data-rhythm-preview]');try{shownPlan=result().plan;box.innerHTML=shownPlan.length?`<ul class="list rhythm-preview">${shownPlan.map(p=>`<li class="row"><div class="row-main"><b>${esc(p.title)}</b><div class="row-meta">${esc(tzDay(p.from))} → ${esc(tzDay(p.to))}${p.skip?' · próxima vez':''}</div></div></li>`).join('')}</ul>`:`<p class="hint">${mode==='normal'?'Se mantiene la planificación actual, sin deshacer repartos anteriores.':'No se movería ninguna tarea.'}</p>`}catch(e){shownPlan=null;box.textContent='No se ha podido calcular el reparto.'}
  ov.querySelector('[data-s=ok]').textContent=mode==='normal'?'Mantener ritmo normal':'Saltar hoy y repartir';ov.querySelector('[data-s=ok]').disabled=!shownPlan;shownState=stateKey();
 }
 ov.addEventListener('click',e=>{const b=e.target.closest('[data-rhythm]');if(!b)return;mode=b.dataset.rhythm;due=dueNow();chooseDefaults();draw()});
 ov.addEventListener('change',e=>{const b=e.target.closest('[data-light-keep]');if(!b)return;if(b.checked)selected.add(b.dataset.lightKeep);else selected.delete(b.dataset.lightKeep); const key=stateKey();if(key!==shownState){due=dueNow();chooseDefaults();toast('Han cambiado las tareas. Revisa la selección.')}draw()});draw();return ov;
}
