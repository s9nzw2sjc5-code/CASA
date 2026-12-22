/* Reparto con calma: qué limpieza va cada día, sin amontonar y sin tareas de fuera los días de lluvia. No asigna tareas a nadie.
   - Solo mueve limpieza flexible. Citas, pagos, urgentes, Ringo, lo básico de cada día y las fechas elegidas en la ficha se quedan
     donde están. La colada (sábanas, toallas…) tiene su día: solo se mueve si ese día se pasa del tope, y siempre se quedan dos.
   - Para toda la casa: 3 tareas al día entre semana y 4 el sábado y el domingo, contando también lo que no es limpieza
     y lo de 5 minutos. Solo lo básico diario va aparte. Lo de media hora o más, mejor en fin de semana.
   - El tope manda: si el plan entero no cabe, la limpieza se hace más de tarde en tarde, pero no se amontona.
     «Hoy»/«Mañana» fijan la tarea ese rato (manualOn); una fecha elegida en la ficha (manualFirm), siempre. El resto de
     fechas antiguas puestas a mano solo se mueven si ese día se pasa del tope, y las últimas.
   - Lo atrasado va al primer día con hueco; si la tarea vuelve a tocar antes, se salta la vez perdida. Nunca se marca como hecha.
   Funciones puras: no cambian lo que reciben. Sin datos personales en el código. */
(function(root){
 'use strict';
 const P=root.CasaCleaningPace||(typeof require!=='undefined'?require('./cleaning-pace.js'):null);
 const HORIZON=35,SPREAD=14,SKIP_DAYS=3,LONG=30,BUSY=90;
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'');
 const plus=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const days=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 // La colada tiene su día (y la ropa se dobla después). Limpiar la propia máquina (filtro, goma…) no es colada
 const laundry=t=>/\b(sabanas?|toallas?|colada|lavadoras?|secadora|tender|doblar)\b/.test(norm(t.title))&&!/\b(filtro|goma|condensador)\b/.test(norm(t.title));
 const movable=(t,flexible)=>!t.done&&valid(t.date)&&P.cleaning(t)&&!P.basic(t)&&(!flexible||flexible(t));
 const chosen=t=>t.manualDate===t.date;
 const soft=t=>chosen(t)||laundry(t); // con su día, pero cede si hay demasiado
 const fixed=(t,today)=>chosen(t)&&(!!t.manualFirm||t.manualOn===today);
 const weekend=d=>{const w=new Date(d+'T12:00:00Z').getUTCDay();return w===0||w===6};
 const capFor=d=>weekend(d)?{count:4,min:90}:{count:3,min:45};
 // ¿Cuánto suele pasar entre una vez y la siguiente? (0 = no se repite)
 function period(t,next){if(!t.repeat||t.repeat==='none')return 0;const n=next(t.date,t);return valid(n)&&n>t.date?days(t.date,n):0}
 // Cuánta falta hace (1 = le toca justo ese día). calmSince: día en que tocaba antes de aplazarla, para que no se aplace siempre la misma
 const waiting=t=>valid(t.calmSince)&&!(valid(t.lastDone)&&t.lastDone>=t.calmSince);
 const need=(t,p,day)=>{p=p||30;return waiting(t)?days(t.calmSince,day)/p+1:valid(t.lastDone)?days(t.lastDone,day)/p:1};
 /* input: {tasks,today,next,minutes,flexible(t),start,force: mover también lo puesto hoy con «Hoy»,rain(t,día): ¿es de fuera y ese día llueve?} → [{id,title,from,to,skip,late,rain}] */
 function plan(input){
  const {today,next}=input,tasks=(input.tasks||[]).filter(t=>t&&!t.done&&valid(t.date)),minutes=input.minutes||(()=>15),rain=input.rain||(()=>false);
  const start=input.start&&input.start>today?input.start:today,end=plus(today,HORIZON);
  const all={count:{},load:{}},real={count:{},load:{}},{count,load}=all,rows=[]; // all: con todas las repeticiones previstas · real: solo la fecha que tiene cada tarea
  const put=(b,d,t,k)=>{b.count[d]=(b.count[d]||0)+k;b.load[d]=(b.load[d]||0)+k*minutes(t)},add=(d,t,k)=>{if(!P.basic(t))put(all,d,t,k)};
  const isLate=t=>movable(t,input.flexible)&&t.date<today;
  // Todas las veces que toca cada tarea en las próximas semanas (no solo la primera)
  const each=(t,k)=>{let d=t.date,n=0;if(!P.basic(t))put(real,d<today?today:d,t,k);if(d<today&&!isLate(t))add(today,t,k);while(d<=end&&n++<200){if(d>=today)add(d,t,k);if(!t.repeat||t.repeat==='none')break;const x=next(d,t);if(!valid(x)||x<=d)break;d=x}};
  for(const t of tasks)if(!isLate(t))each(t,1);
  const room=(b,d,t)=>{const c=capFor(d);return(b.count[d]||0)<c.count&&(!(b.load[d]>0)||b.load[d]+minutes(t)<=c.min)};
  const over=(b,d)=>{const c=capFor(d);return(b.count[d]||0)>c.count||(b.load[d]||0)>c.min&&(b.count[d]||0)>1};
  // Primer día con hueco entre dos fechas: sin lluvia si es de fuera y, si es larga, mejor en fin de semana
  const find=(t,from,to,b=all)=>{
   for(const strict of minutes(t)>=LONG?[true,false]:[false])for(let d=from;d<=to;d=plus(d,1))if(room(b,d,t)&&!rain(t,d)&&(!strict||weekend(d)))return d;
   // Lo largo que no cabe en ningún fin de semana: un día con pocas tareas, aunque ese día pase del tiempo previsto
   if(minutes(t)>=LONG)for(let d=from;d<=to;d=plus(d,1))if((b.count[d]||0)<capFor(d).count&&(b.load[d]||0)+minutes(t)<=BUSY&&!rain(t,d))return d;
   return'';
  };
  // El menos cargado (sin lluvia si es de fuera), para cuando no hay ningún hueco
  const lightest=(t,from)=>{let best='';for(let d=from;d<=end;d=plus(d,1)){if(rain(t,d))continue;const c=real.count[d]||0,m=real.count[best]||0;if(!best||c<m||c===m&&(real.load[d]||0)<(real.load[best]||0))best=d}return best};
  // Hueco antes de que vuelva a tocar; si no cabe, el primero que haya después: mejor hacerla más tarde que amontonarla
  const place=(t,from,to)=>find(t,from,to)||find(t,from,end,real)||lightest(t,from);
  const free=t=>movable(t,input.flexible)&&!(input.force?!!t.manualFirm&&chosen(t):fixed(t,today))&&!rows.some(r=>r.id===t.id);
  // 1) Lo de fuera que cae en un día de lluvia pasa al siguiente día seco con hueco
  for(const t of tasks){
   if(t.date<today||t.date>plus(today,SPREAD)||!free(t)||soft(t)||!rain(t,t.date))continue;
   each(t,-1);const from=plus(t.date,1),to=place(t,from,plus(from,13));
   if(to){rows.push({id:t.id,title:t.title,from:t.date,to,late:false,rain:true});each({...t,date:to},1)}else each(t,1);
  }
  // 2) Días demasiado llenos: lo que menos prisa tiene pasa al siguiente día con hueco
  for(let i=0;i<SPREAD;i++){
   const day=plus(today,i);if(!over(all,day))continue;
   const list=tasks.filter(t=>t.date===day&&free(t)).map(t=>({t,p:period(t,next)}))
    .filter(x=>!x.p||x.p>=2).sort((a,b)=>laundry(a.t)-laundry(b.t)||chosen(a.t)-chosen(b.t)||(need(a.t,a.p,day)>=1.5)-(need(b.t,b.p,day)>=1.5)||(need(a.t,a.p,day)>=1.5?need(a.t,a.p,day)-need(b.t,b.p,day):0)||(b.p||30)-(a.p||30)||minutes(b.t)-minutes(a.t)||String(a.t.id).localeCompare(String(b.t.id)));
   for(const {t,p} of list){
    if(!over(all,day))break;
    // Lo que se puso a mano solo se toca si de verdad hay demasiado ese día (sin contar repeticiones previstas)
    const full=over(real,day);if(soft(t)&&!full)continue;
    if(laundry(t)&&tasks.filter(x=>x.date===day&&laundry(x)&&!rows.some(r=>r.id===x.id)).length<=2)continue;
    each(t,-1);const from=plus(day,1),until=plus(day,Math.min(p?p-1:14,27)),to=full?place(t,from,until):find(t,from,until);
    if(to&&(!full||(real.count[to]||0)<=(real.count[day]||0))){rows.push({id:t.id,title:t.title,from:t.date,to,late:false});each({...t,date:to},1)}else each(t,1);
   }
  }
  // 3) Lo atrasado, lo que más falta hace primero
  const late=tasks.filter(isLate).map(t=>({t,score:Math.max(days(t.date,today)/(period(t,next)||7),waiting(t)?need(t,period(t,next),today)-1:0)})).sort((a,b)=>b.score-a.score||String(a.t.id).localeCompare(String(b.t.id)));
  for(const {t} of late){
   let natural=P.nextOn(t,today,next);const floor=P.earliest(t,next);if(natural&&floor>natural)natural=floor;
   if(natural&&rain(t,natural))natural='';
   let to='',skip=false;
   if(natural&&days(start,natural)<=SKIP_DAYS&&room(real,natural,t)){to=natural;skip=true}
   else{
    to=find(t,floor>start?floor:start,natural?plus(natural,-1):end);
    if(!to&&natural&&room(real,natural,t)){to=natural;skip=true}
    if(!to)to=place(t,floor>start?floor:start,end)||start;
   }
   rows.push({id:t.id,title:t.title,from:t.date,to,skip,late:true});each({...t,date:to},1);
  }
  return rows;
 }
 // Pasar a otros días las tareas que se elijan (sean o no de limpieza), cada una al primer día con hueco desde mañana
 function spread({tasks,today,ids,minutes=()=>15,rain=()=>false}){
  const on=new Set(ids),count={},load={},rows=[],put=(d,t)=>{count[d]=(count[d]||0)+1;load[d]=(load[d]||0)+minutes(t)},list=(tasks||[]).filter(t=>t&&!t.done&&valid(t.date)&&!P.basic(t));
  for(const t of list)if(!on.has(t.id))put(t.date,t);
  for(const t of list.filter(t=>on.has(t.id))){
   let best='';for(let i=1;i<=HORIZON;i++){const d=plus(today,i),c=capFor(d);if(rain(t,d))continue;if((count[d]||0)<c.count&&(!load[d]||load[d]+minutes(t)<=c.min)){best=d;break}if(!best||(count[d]||0)<(count[best]||0))best=d}
   best=best||plus(today,1);put(best,t);rows.push({id:t.id,title:t.title,from:t.date,to:best});
  }
  return rows;
 }
 // La misma tarea dos veces (mismo nombre y mismo día): grupos con la que se queda primero (la que toca más a menudo)
 function repeated(tasks,period=()=>0){
  const by=new Map();for(const t of (tasks||[]).filter(t=>t&&!t.done&&valid(t.date)&&P.cleaning(t))){const k=[P.dupKey(t),t.date,t.assigned||''].join('|');if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
  return [...by.values()].filter(g=>g.length>1).map(g=>g.slice().sort((a,b)=>(period(a)||1e6)-(period(b)||1e6)||!!b.planKey-!!a.planKey||String(a.id).localeCompare(String(b.id))));
 }
 // Tareas casi iguales («Limpiar baño» / «Limpiar el baño»): se proponen, nunca se juntan solas
 const STOP=new Set(['de','la','el','los','las','del','al','y','a','en','con','por','para','un','una','que','mi','tu','su','lo']);
 const words=t=>[...new Set(norm(t.title).replace(/[^a-z0-9ñ ]/g,' ').split(/\s+/).filter(w=>w&&!STOP.has(w)).map(w=>w.length>4?w.replace(/s$/,''):w))].sort().join(' ');
 const pairKey=(a,b)=>[words(a)].concat([P.dupKey(a),P.dupKey(b)].sort()).join('|');
 function similar(tasks,ignored=[]){
  const no=new Set(ignored),by=new Map(),out=[];
  for(const t of (tasks||[]).filter(t=>t&&!t.done&&t.title)){const k=words(t);if(!k)continue;if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
  for(const g of by.values())for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){const a=g[i],b=g[j];if(P.dupKey(a)===P.dupKey(b)&&(a.date===b.date||!P.cleaning(a))||a.planKey&&b.planKey)continue;const key=pairKey(a,b);if(!no.has(key)){no.add(key);out.push({key,a,b})}}
  // Colada antigua («Sábanas y toallas: poner la lavadora») que ya está en el plan («Poner la lavadora de toallas»)
  const wash=(tasks||[]).filter(t=>t&&!t.done&&t.title&&laundry(t)).map(t=>({t,w:new Set(words(t).split(' '))}));
  for(const x of wash.filter(x=>x.t.planKey))for(const y of wash.filter(y=>!y.t.planKey)){if(x.w.size<3||y.w.size<=x.w.size||![...x.w].every(w=>y.w.has(w)))continue;const key=pairKey(x.t,y.t);if(!no.has(key)){no.add(key);out.push({key,a:x.t,b:y.t})}}
  return out;
 }
 // Juntar dos: se queda la primera con la última vez y el historial de las dos
 function join(a,b){
  const last=[a,b].filter(t=>valid(t.lastDone)).sort((x,y)=>x.lastDone.localeCompare(y.lastDone)||(x.lastDoneAt||0)-(y.lastDoneAt||0)).pop(),out={...a};
  if(last)for(const k of ['lastDone','lastDoneAt','lastDoneBy'])if(last[k]!==undefined)out[k]=last[k];
  const log=[...(a.doneLog||[]),...(b.doneLog||[])].filter(e=>e&&valid(e.day)).sort((x,y)=>x.day.localeCompare(y.day)||(x.at||0)-(y.at||0)).slice(-20);if(log.length)out.doneLog=log;
  if(!out.notes&&b.notes)out.notes=b.notes;return out;
 }
 const api={spread,repeated,capFor,waiting,plan,laundry,similar,join};root.CasaReparto=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
