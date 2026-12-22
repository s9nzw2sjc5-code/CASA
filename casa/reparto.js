/* Reparto con calma: qué limpieza va cada día, sin amontonar. No asigna tareas a nadie.
   - Solo mueve limpieza flexible. Citas, pagos, urgentes, Ringo, lo básico de cada día, la colada (sábanas, toallas…)
     y lo que se haya puesto a mano en una fecha se quedan donde están.
   - Como mucho MAX tareas al día por cada persona de la casa (contando también lo que no es limpieza).
   - Lo atrasado va al primer día con hueco; si la tarea vuelve a tocar antes, se salta la vez perdida. Nunca se marca como hecha.
   Funciones puras: no cambian lo que reciben. Sin datos personales en el código. */
(function(root){
 'use strict';
 const P=root.CasaCleaningPace||(typeof require!=='undefined'?require('./cleaning-pace.js'):null);
 const MAX=3,HORIZON=35,SPREAD=7,SKIP_DAYS=3;
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
 const plus=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const days=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // La colada tiene su día (y la ropa se dobla después): no se adelanta ni se retrasa para igualar días
 const laundry=t=>/\b(sabanas?|toallas?|colada|lavadoras?|secadora|tender|doblar)\b/.test(norm(t.title));
 const movable=(t,flexible)=>!t.done&&valid(t.date)&&P.cleaning(t)&&!P.basic(t)&&(!flexible||flexible(t));
 const pinned=t=>t.manualDate===t.date||laundry(t);
 const perPerson=d=>{const w=new Date(d+'T12:00:00Z').getUTCDay();return w===0||w===6?60:25};
 // ¿Cuánto suele pasar entre una vez y la siguiente? (0 = no se repite)
 function period(t,next){if(!t.repeat||t.repeat==='none')return 0;const n=next(t.date,t);return valid(n)&&n>t.date?days(t.date,n):0}
 /* input: {tasks,today,people:[ids],next,minutes,flexible(t),start} → [{id,title,from,to,skip,late}] */
 function plan(input){
  const {today,next}=input,tasks=(input.tasks||[]).filter(t=>t&&!t.done&&valid(t.date)),minutes=input.minutes||(()=>15);
  const people=Math.max(1,(input.people||[]).length),start=input.start&&input.start>today?input.start:today,end=plus(today,HORIZON);
  const count={},load={},rows=[],add=(d,t,k)=>{count[d]=(count[d]||0)+k;load[d]=(load[d]||0)+k*minutes(t)};
  const isLate=t=>movable(t,input.flexible)&&t.date<today;
  // Todas las veces que toca cada tarea en las próximas semanas (no solo la primera)
  const each=(t,k)=>{let d=t.date,n=0;if(d<today&&!isLate(t))add(today,t,k);while(d<=end&&n++<200){if(d>=today)add(d,t,k);if(!t.repeat||t.repeat==='none')break;const x=next(d,t);if(!valid(x)||x<=d)break;d=x}};
  for(const t of tasks)if(!isLate(t))each(t,1);
  const fits=(d,t)=>(count[d]||0)<people*MAX&&(!(load[d]>0)||load[d]+minutes(t)<=people*perPerson(d));
  const over=d=>(count[d]||0)>people*MAX||(load[d]||0)>people*perPerson(d)&&(count[d]||0)>1;
  // 1) Días demasiado llenos de esta semana: lo que menos prisa tiene pasa al siguiente día con hueco
  for(let i=0;i<SPREAD;i++){
   const day=plus(today,i);
   const list=tasks.filter(t=>t.date===day&&movable(t,input.flexible)&&!pinned(t)&&!rows.some(r=>r.id===t.id)).map(t=>({t,p:period(t,next)}))
    .filter(x=>!x.p||x.p>=7).sort((a,b)=>(b.p||30)-(a.p||30)||minutes(b.t)-minutes(a.t)||String(a.t.id).localeCompare(String(b.t.id)));
   for(const {t,p} of list){
    if(!over(day))break;
    each(t,-1);let to='';
    for(let n=1;n<=Math.min(p?p-1:14,14);n++){const d=plus(day,n);if(fits(d,t)){to=d;break}}
    if(to){rows.push({id:t.id,title:t.title,from:t.date,to,late:false});each({...t,date:to},1)}else each(t,1);
   }
  }
  // 2) Lo atrasado, lo que más falta hace primero
  const late=tasks.filter(isLate).map(t=>({t,score:days(t.date,today)/(period(t,next)||7)})).sort((a,b)=>b.score-a.score||String(a.t.id).localeCompare(String(b.t.id)));
  for(const {t} of late){
   let natural=P.nextOn(t,today,next);const floor=P.earliest(t,next);if(natural&&floor>natural)natural=floor;
   let to='',skip=false;
   if(natural&&days(start,natural)<=SKIP_DAYS){to=natural;skip=true}
   else{
    for(let d=floor>start?floor:start;d<=end&&(!natural||d<natural);d=plus(d,1))if(fits(d,t)){to=d;break}
    if(!to&&natural){to=natural;skip=true}
    // Ningún día con hueco: el menos cargado de las dos próximas semanas
    if(!to){to=start;for(let n=0;n<14;n++){const d=plus(start,n);if((count[d]||0)<(count[to]||0)||(count[d]||0)===(count[to]||0)&&(load[d]||0)<(load[to]||0))to=d}}
   }
   rows.push({id:t.id,title:t.title,from:t.date,to,skip,late:true});each({...t,date:to},1);
  }
  return rows;
 }
 // Tareas casi iguales («Limpiar baño» / «Limpiar el baño»): se proponen, nunca se juntan solas
 const STOP=new Set(['de','la','el','los','las','del','al','y','a','en','con','por','para','un','una','que','mi','tu','su','lo']);
 const words=t=>[...new Set(norm(t.title).replace(/[^a-z0-9ñ ]/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.length>4?w.replace(/s$/,''):w))].sort().join(' ');
 const pairKey=(a,b)=>[words(a)].concat([P.dupKey(a),P.dupKey(b)].sort()).join('|');
 function similar(tasks,ignored=[]){
  const no=new Set(ignored),by=new Map(),out=[];
  for(const t of (tasks||[]).filter(t=>t&&!t.done&&t.title)){const k=words(t);if(!k)continue;if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
  for(const g of by.values())for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){const a=g[i],b=g[j];if(P.dupKey(a)===P.dupKey(b)||a.planKey&&b.planKey)continue;const key=pairKey(a,b);if(!no.has(key)){no.add(key);out.push({key,a,b})}}
  return out;
 }
 // Juntar dos: se queda la primera con la última vez y el historial de las dos
 function join(a,b){
  const last=[a,b].filter(t=>valid(t.lastDone)).sort((x,y)=>x.lastDone.localeCompare(y.lastDone)||(x.lastDoneAt||0)-(y.lastDoneAt||0)).pop(),out={...a};
  if(last)for(const k of ['lastDone','lastDoneAt','lastDoneBy'])if(last[k]!==undefined)out[k]=last[k];
  const log=[...(a.doneLog||[]),...(b.doneLog||[])].filter(e=>e&&valid(e.day)).sort((x,y)=>x.day.localeCompare(y.day)||(x.at||0)-(y.at||0)).slice(-20);if(log.length)out.doneLog=log;
  if(!out.notes&&b.notes)out.notes=b.notes;return out;
 }
 const api={MAX,plan,laundry,similar,join};root.CasaReparto=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
