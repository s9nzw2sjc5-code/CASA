/* Avisos en el móvil (aunque Casa esté cerrada).
   Cada móvil calcula sus avisos de las próximas 48 h y los sube al servicio «casa-avisos» (Cloudflare),
   que los envía a su hora. Solo viajan los textos de los avisos; se borran al entregarse. */
(function(root){
 'use strict';
 const URL_AVISOS='https://casa-avisos.s9nzw2sjc5.workers.dev';
 const VAPID_PUBLIC='BBDg3erlCBsJ-_5HoF097o0zREX5rAiYY0I-IqXhHGg75q1X29q0El9wWlyopl-BhlAZy7JldNf7WHhilvqUPY4';
 const LSK='casa-avisos',hoursKey='casa-avisos-horas',pendKey='casa-avisos-pendiente';
 const post=(path,body)=>fetch(URL_AVISOS+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||('Error '+r.status));return d});
 const on=()=>{try{return localStorage.getItem(LSK)==='1'&&'Notification' in root&&Notification.permission==='granted'}catch(e){return false}};
 function hours(){try{return Object.assign({morning:'09:00',noon:'13:00',evening:'21:00'},JSON.parse(localStorage.getItem(hoursKey)||'{}'))}catch(e){return{morning:'09:00',noon:'13:00',evening:'21:00'}}}
 // Preferencias de este móvil (cada persona en el suyo): qué tipos de aviso y si solo lo suyo
 const prefsKey='casa-avisos-prefs',TYPES=['resumen','elegir','elegido','urgente','hora','citas','ringo','manana','timers','alarma','mensaje'];
 // De serie, un solo resumen al día: estos quedan apagados y cada uno los activa si los quiere
 const QUIET=['elegir','elegido','manana'],PREFS_V=2;
 function prefs(){const d={types:Object.fromEntries(TYPES.map(k=>[k,!QUIET.includes(k)])),mine:true,timersAll:true};try{const p=JSON.parse(localStorage.getItem(prefsKey)||'{}');
  // Ajustes guardados con la versión anterior (todo encendido de serie): esos tres pasan a apagados una vez
  const types={...(p.types||{})};if(p.v!==PREFS_V)for(const k of QUIET)delete types[k];
  return{...d,...p,types:{...d.types,...types}}}catch(e){return d}}
 // Texto del aviso al terminar un temporizador
 const timerBody=l=>/lavadora/i.test(l)?'Ya ha terminado. A tender antes de que coja olor.':/secadora/i.test(l)?'Ya ha terminado. Saca la ropa y dóblala ahora, que se arruga menos.':/lavavajillas/i.test(l)?'Ya ha terminado. Ábrelo para que se sequen los platos.':/horno/i.test(l)?'Ya está. Cuidado al sacarlo.':'Tiempo cumplido.';
 const at=(day,hm)=>{const [h,m]=String(hm||'09:00').split(':').map(Number);const d=new Date(day+'T00:00:00');d.setHours(h||0,m||0,0,0);return d};
 /* Avisos de hoy y mañana a partir de los datos de casa (sin cambiar nada) */
 function build(ctx){
  const out=[],now=Date.now(),H=hours(),P=prefs(),on=k=>P.types[k]!==false,days=[ctx.today,ctx.addDays(ctx.today,1)];
  const push=(d,title,body,tag,kind)=>{if(on(kind)&&d.getTime()>now+60e3)out.push({at:d.toISOString(),title,body:body||'',tag})};
  // «Solo lo mío»: las tareas de esta persona y las de los dos
  const owner=t=>ctx.owner?ctx.owner(t):t.who&&t.who!=='ambos'?t.who:'';
  const mine=t=>!P.mine||!ctx.me||!owner(t)||owner(t)==='ambos'||owner(t)===ctx.me;
  const pending=(ctx.tasks||[]).filter(t=>t&&!t.done&&typeof t.date==='string'&&mine(t));
  // Como en Hoy: la limpieza que no es básica solo cuenta si se ha elegido para ese día (las elecciones son de hoy)
  const soft=t=>!!(ctx.soft&&ctx.soft(t)),picks=new Set(ctx.picks||[]),fixed=pending.filter(t=>!soft(t));
  const picksTm=new Set(ctx.picksTomorrow||[]);
  const chosenFor=day=>day===ctx.today?pending.filter(t=>soft(t)&&picks.has(t.id)&&t.lastDone!==day):day===ctx.addDays(ctx.today,1)?pending.filter(t=>soft(t)&&picksTm.has(t.id)):[];
  const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  // ¿Tiene ya su propio aviso ese día? (con hora, avisos puestos a mano o urgente): entonces no se repite en el resumen
  const handOn=(t,day)=>(ctx.alerts||[]).some(a=>a.id===t.id&&(a.alerts||[]).some(m=>{const d=new Date(at(a.date,a.time||H.morning).getTime()-Number(m)*60e3);return at(day,'00:00')<=d&&d<at(ctx.addDays(day,1),'00:00')}));
  const timed=(t,day)=>on('hora')&&(handOn(t,day)||t.date===day&&!!t.time&&!(Array.isArray(t.alerts)&&t.alerts.length));
  const own=(t,day)=>timed(t,day)||on('urgente')&&!!t.urgent&&t.date<=day;
  const mins=list=>list.reduce((s,t)=>s+(ctx.minutes?ctx.minutes(t):15),0);
  const names=(list,k)=>{const seen=new Set(),u=list.map(t=>t.title).filter(x=>{const k=plain(x);return !seen.has(k)&&seen.add(k)});return u.slice(0,k).join(' · ')+(u.length>k?' y '+(u.length-k)+' más':'')};

  for(const day of days){
   const chosen=chosenFor(day),dayTasks=fixed.filter(t=>t.date===day).concat(chosen),late=fixed.filter(t=>t.date<day),urgent=fixed.filter(t=>t.urgent&&t.date<=day&&!timed(t,day));
   // Mañana: un solo resumen del día, sin lo que ya avisa por su cuenta (urgente, con hora, Ringo, citas)
   const rest=dayTasks.filter(t=>!own(t,day)),lateN=late.filter(t=>!own(t,day)).length;
   const extra=(ctx.nudges?ctx.nudges(day):[]).filter(x=>/^(🌧️|📅)$/.test(x.icon||'')).slice(0,1).map(x=>x.text);
   const food=(ctx.expiring?ctx.expiring(day):[]);
   const parts=[rest.length?names(rest,3)+' · unos '+mins(rest)+' min':'',lateN?(lateN===1?'1 pendiente de otros días':lateN+' pendientes de otros días'):'',food.length?'🥫 Caduca pronto: '+food.slice(0,3).join(', ')+(food.length>3?' y '+(food.length-3)+' más':''):'',...extra].filter(Boolean);
   if(parts.length)push(at(day,H.morning),'☀️ Hoy toca',parts.join(' · '),'casa-manana-'+day,'resumen');
   // Si se quiere (apagado de serie): qué limpieza hacer hoy cuando no hay ninguna puesta
   if(!chosen.length){const s=(ctx.suggest?ctx.suggest(day):[]).find(x=>x&&x.task&&mine(x.task));
    if(s)push(at(day,H.morning),'🧹 Elige qué haces hoy','Lo que más falta hace: «'+s.task.title+'»'+(s.since!=null&&s.since>0?' ('+s.since+(s.since===1?' día':' días')+' sin hacer)':s.late>0?' (tocaba hace '+s.late+(s.late===1?' día':' días')+')':''),'casa-elegir-'+day,'elegir')}
   // Tarde: lo elegido que siga sin hacer
   if(chosen.length)push(at(day,H.evening),'🧹 Te queda de lo elegido',names(chosen,4),'casa-elegido-'+day,'elegido');
   // Mediodía: lo urgente que siga sin hacer
   if(urgent.length)push(at(day,H.noon),'❗ Urgente',urgent.slice(0,3).map(t=>t.title).join(' · '),'casa-urgente-'+day,'urgente');
   // A su hora: tareas con hora y citas (30 min antes)
   for(const t of dayTasks.filter(t=>t.time&&!(Array.isArray(t.alerts)&&t.alerts.length)))push(at(day,t.time),'⏰ '+t.title,'Ahora: '+t.time,'casa-t-'+t.id+'-'+day,'hora');
   for(const e of (ctx.events||[]).filter(e=>e.date===day&&e.time&&!Array.isArray(e.alerts))){const d=at(day,e.time);d.setMinutes(d.getMinutes()-30);push(d,'📅 '+e.title,'A las '+e.time+(e.place?' · '+e.place:''),'casa-e-'+e.id+'-'+day,'citas')}
   // Con hora (cita en el veterinario): aviso 1 hora antes, para llegar a tiempo
   for(const p of (ctx.pets||[]).filter(p=>p.due===day&&!p.custom)){const d=at(day,p.time||H.morning);if(p.time)d.setMinutes(d.getMinutes()-60);push(d,'🐶 Ringo: '+p.name,p.time?'Cita a las '+p.time:'Toca hoy','casa-p-'+p.id+'-'+day,'ringo')}
   // Cita apuntada (veterinario, vacuna…): aviso 1 semana antes (por la mañana) y la víspera (por la noche)
   for(const p of (ctx.pets||[]).filter(p=>p.appt&&!p.custom&&typeof p.due==='string')){const when=p.due.split('-').reverse().slice(0,2).join('/')+(p.time?' a las '+p.time:'');
    if(ctx.addDays(day,7)===p.due)push(at(day,H.morning),'🐶 Ringo: '+p.name,'Cita dentro de 1 semana: '+when,'casa-pa7-'+p.id+'-'+p.due,'ringo');
    if(ctx.addDays(day,1)===p.due)push(at(day,H.evening),'🐶 Mañana, cita de Ringo: '+p.name,p.time?'A las '+p.time:'Mañana: '+when,'casa-pa1-'+p.id+'-'+p.due,'ringo')}
   // Aviso con antelación (vacuna anual…): un solo aviso, el día que se pidió («2 semanas antes»)
   for(const p of (ctx.pets||[]).filter(p=>!p.custom&&Number(p.warn)>0&&typeof p.due==='string'&&p.due>day&&ctx.addDays(day,Number(p.warn))===p.due)){const w=Number(p.warn);if(p.appt&&(w===7||w===1))continue;push(at(day,H.morning),'🐶 Ringo: '+p.name,'Toca '+(w>=30?'dentro de 1 mes':w%7?'en '+w+' días':w===7?'dentro de 1 semana':'dentro de '+w/7+' semanas')+' ('+p.due.split('-').reverse().slice(0,2).join('/')+'). Pide cita si hace falta.','casa-pw-'+p.id+'-'+p.due,'ringo')}
   // Noche: lo de mañana
   const next=fixed.filter(t=>t.date===ctx.addDays(day,1)&&!handOn(t,day));
   if(next.length)push(at(day,H.evening),'🌙 Mañana toca',next.slice(0,4).map(t=>t.title).join(' · ')+(next.length>4?' y '+(next.length-4)+' más':''),'casa-noche-'+day,'manana');
  }
  // Avisos elegidos a mano (varios por cosa: a la hora, 1 h antes, el día antes…), dentro de las próximas 48 h
  const end=at(ctx.addDays(ctx.today,2),'00:00').getTime();
  for(const a of (ctx.alerts||[])){const base=at(a.date,a.time||H.morning);
   for(const m of a.alerts||[]){const d=new Date(base.getTime()-Number(m)*60e3);if(d.getTime()>=end)continue;push(d,a.title,alertBody(m,a),'casa-al-'+a.id+'-'+a.date+'-'+m,a.kind||'hora')}}
  // Lo mismo apuntado en dos sitios (p. ej. la peluquería de Ringo como cita y como cuidado) avisa una sola vez a esa hora
  const seen=new Set();
  return out.sort((a,b)=>a.at.localeCompare(b.at)).filter(x=>{const k=x.at+'|'+plain(x.title);return !seen.has(k)&&seen.add(k)}).slice(0,80);
 }
 // Texto del aviso: cuánto falta y cuándo es
 function alertBody(m,a){
  const when=(a.time?'a las '+a.time:'')+(a.place?' · '+a.place:'');
  const dm=a.date.split('-').reverse().slice(0,2).join('/');
  if(!m)return a.time?'Ahora: '+a.time:'Hoy';
  if(m<60)return 'Dentro de '+m+' min'+(a.time?' ('+a.time+')':'');
  if(m<1440)return 'Dentro de '+(m/60)+(m===60?' hora':' horas')+(a.time?' ('+a.time+')':'');
  if(m===1440)return 'Mañana'+(when?' '+when:'');
  if(m<10080)return 'Dentro de '+(m/1440)+' días: '+dm+(when?' '+when:'');
  if(m<43200)return 'Dentro de '+(m/10080===1?'1 semana':m/10080+' semanas')+': '+dm+(when?' '+when:'');
  return 'Dentro de 1 mes: '+dm+(when?' '+when:'');
 }
 async function subscription(){const sw=await navigator.serviceWorker.ready;return sw.pushManager.getSubscription()}
 let timer=null,lastSent='';
 // Lo que el servicio necesita saber de este móvil: de quién es, de qué casa y qué avisos no quiere
 const meta=ctx=>({person:ctx.me||'',houseKey:ctx.houseKey||'',mute:TYPES.filter(k=>prefs().types[k]===false)});
 async function sync(ctx,force){
  if(!on())return;let sub=await subscription();
  // Si el móvil perdió la suscripción (pasa en iPhone), se renueva sola; si no se puede, se muestra otra vez el botón de activar
  if(!sub){try{await root.CasaPush.enable({publicKey:VAPID_PUBLIC,register:s=>post('/subscribe',{sub:s,items:build(ctx),...meta(ctx)})});lastSent='';sub=await subscription()}catch(e){try{localStorage.removeItem(LSK)}catch(_){}return}}
  if(!sub)return;
  // Guardar (o actualizar) la dirección de avisos de este móvil en los datos de Casa, para que el otro móvil pueda registrarla
  try{const mine=(ctx.devices||{})[ctx.me];if(ctx.me&&ctx.storeDevice&&(!mine||!mine.sub||mine.sub.endpoint!==sub.endpoint))ctx.storeDevice(sub.toJSON(),meta(ctx).mute)}catch(e){}
  const items=build(ctx),body={sub:sub.toJSON(),items,...meta(ctx)},sig=JSON.stringify(body);if(!force&&sig===lastSent)return;
  await post('/schedule',body);lastSent=sig;
  try{if(localStorage.getItem(pendKey)==='1'){localStorage.removeItem(pendKey);if(root.render)root.render()}}catch(e){}
 }
 const api={
  URL:URL_AVISOS,on,hours,build,alertBody,prefs,TYPES,timerBody,
  setPrefs(p){try{localStorage.setItem(prefsKey,JSON.stringify({...prefs(),...p,types:{...prefs().types,...(p.types||{})},v:PREFS_V}))}catch(e){}lastSent=''},
  // Subir ya (al poner o quitar un temporizador, o al cambiar preferencias)
  async syncNow(ctx){await sync(ctx,true)},
  setHours(h){try{localStorage.setItem(hoursKey,JSON.stringify(Object.assign(hours(),h)))}catch(e){}lastSent=''},
  async enable(ctx){
   // La dirección de avisos de este móvil se guarda también con los datos de Casa: si este móvil no llega al servicio, el otro la registra
   try{await root.CasaPush.enable({publicKey:VAPID_PUBLIC,register:sub=>{if(ctx.storeDevice)ctx.storeDevice(sub,meta(ctx).mute);return post('/subscribe',{sub,items:build(ctx),...meta(ctx)})}})}
   catch(e){if(e&&e.pending){localStorage.setItem(LSK,'1');localStorage.setItem(pendKey,'1');lastSent='';return {pending:true}}throw e}
   localStorage.setItem(LSK,'1');localStorage.removeItem(pendKey);lastSent='';return {pending:false};
  },
  // ¿Falta completar el alta en el servicio? (se reintenta sola)
  pending(){try{return localStorage.getItem(pendKey)==='1'}catch(e){return false}},
  async disable(){await root.CasaPush.disable(sub=>post('/unsubscribe',{endpoint:sub.endpoint})).catch(()=>{});try{localStorage.removeItem(LSK)}catch(e){}},
  // Avisos para una persona (o las dos): a una hora, «Mari dice…» o el fin de un temporizador
  send(ctx,o){if(!ctx.houseKey)return Promise.reject(Error('Activa los avisos en algún móvil primero.'));return post('/send',{houseKey:ctx.houseKey,...o})},
  // Qué personas de la casa tienen los avisos activados ({yo:1, juanma:1})
  status(ctx){if(!ctx.houseKey)return Promise.resolve({people:{}});return post('/status',{houseKey:ctx.houseKey}).catch(()=>({people:{}}))},
  cancel(ctx,id){if(!ctx.houseKey)return Promise.resolve();return post('/cancel',{houseKey:ctx.houseKey,id}).catch(()=>{})},
  async test(){const sub=await subscription();if(!sub)throw Error('Activa primero los avisos en este móvil.');const r=await post('/test',{endpoint:sub.endpoint});if(!r.ok)throw Error('El servicio de avisos no ha podido llegar a este móvil.');},
  // Al abrir Casa: dar de alta en el servicio los móviles de la otra persona guardados en los datos de Casa
  // (por si su móvil no consigue conectar). Solo una vez por apertura.
  relay(ctxFn){if(api._relayed)return;api._relayed=true;setTimeout(()=>{const ctx=ctxFn();if(!ctx.houseKey)return;
   for(const [who,d] of Object.entries(ctx.devices||{}))if(d&&d.sub&&who!==ctx.me)post('/subscribe',{sub:d.sub,person:who,houseKey:ctx.houseKey,mute:d.mute||[],relay:true}).catch(()=>{})},4000)},
  // Al abrir Casa: volver a dar de alta este móvil en el servicio (por si se perdió) y subir sus avisos
  heal(ctxFn){if(!on()||api._healed)return;api._healed=true;setTimeout(()=>{sync(ctxFn(),true).catch(e=>console.warn('avisos',e))},3000);
   // Si el alta quedó pendiente (sin conexión con el servicio), se reintenta cada 2 minutos mientras Casa esté abierta
   setInterval(()=>{if(on()&&api.pending())sync(ctxFn(),true).catch(()=>{})},120000)},
  // Se llama al pintar la app: sube los avisos un rato después del último cambio
  schedule(ctxFn){if(!on())return;clearTimeout(timer);timer=setTimeout(()=>{sync(ctxFn()).catch(e=>console.warn('avisos',e))},8000)},
 };
 root.CasaAvisos=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
