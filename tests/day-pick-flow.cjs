const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const root=path.resolve('.'),server=http.createServer((q,r)=>{const f=path.join(root,new URL(q.url,'http://local').pathname);fs.readFile(f,(e,b)=>{if(e)return r.writeHead(404).end();r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html':'application/json');r.end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.claude={use:async()=>null};'}));await p.goto(`http://127.0.0.1:${server.address().port}/casa/index.html`);await p.waitForFunction(()=>typeof vCleaning==='function');
// Elegir qué hacer hoy: sugerencias con cuánto lleva sin hacerse; solo lo elegido sale en Hoy; nada se acumula.
await p.evaluate(()=>{const t=today(),a=n=>addDays(t,n),b={who:'ambos',notes:'',done:false};S=fresh();S.cook={planDays:PLAN_DAYS_V};
 S.tasks=[{...b,id:'k',title:'Cocina recogida',mamaKey:'mama-noche',repeat:'daily',date:t},
  {...b,id:'bano',title:'Limpiar baño',repeat:'weekly',date:a(-9),lastDone:a(-16)},
  {...b,id:'horno',title:'Limpiar el horno',repeat:'none',date:a(-20)},
  {...b,id:'sab',title:'Cambiar sábanas',repeat:'weekly',date:a(2),lastDone:a(-5)},
  {...b,id:'vent',title:'Limpiar ventanas',repeat:'monthly',date:a(20)},
  {...b,id:'cita',title:'Llamar al seguro',repeat:'none',date:t},
  {...b,id:'u',title:'Fuente de Ringo',urgent:true,date:a(-1)}];
 ui.view='hoy';ui.sugOpen=true;ui.personFilter='all';render()});
const sugIds=()=>p.$$eval('.tz-sug-row [data-act=sugDay][data-day=hoy]',b=>b.map(x=>x.dataset.ids));
assert.deepEqual(await sugIds(),['horno','bano','sab'],'lo que más falta hace primero; nada lejano ni básico');
assert.match(await p.locator('.tz-sug-row',{hasText:'Limpiar baño'}).innerText(),/🕒 Última vez: hace 16 días[\s\S]*Tocaba hace 9 días · cada semana/);
assert.match(await p.locator('.tz-sug-row',{hasText:'Limpiar el horno'}).innerText(),/Última vez: sin registrar/);
assert.equal(await p.locator('.tz-sug-row',{hasText:'Limpiar baño'}).locator('.day-btn').count(),2,'Hoy y Mañana');
assert.match(await p.locator('.tz-sug-row',{hasText:'Cambiar sábanas'}).innerText(),/Toca /);
const forToday=()=>p.$$eval('.la-tile:not(.is-done) .la-tile-main,.hsec.imp:not(.acuerdate) .row-main[data-id]',b=>b.map(x=>x.dataset.id));
assert.deepEqual((await forToday()).sort(),['cita','k','u'].sort(),'sin elegir: solo lo fijo');
// Elegir el baño y adelantar las sábanas
await p.locator('.tz-sug-row [data-day=hoy][data-ids=bano]').click();
await p.locator('.tz-sug-row [data-day=hoy][data-ids=sab]').click();
assert.deepEqual(await sugIds(),['horno']);
assert((await forToday()).includes('bano')&&(await forToday()).includes('sab'));
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='sab').date),await p.evaluate(()=>today()),'«Hoy» cambia la fecha a hoy, también en limpieza');
if(process.env.SHOT){await p.evaluate(()=>{$('#app').scrollTop=0;scrollTo(0,0)});await p.waitForTimeout(300);await p.screenshot({path:process.env.SHOT})}
// En Hoy sale lo elegido; lo no elegido no aparece ni como atrasado
await p.evaluate(()=>{ui.sugOpen=false;render()});
const hoy=await p.locator('#app').innerText();
assert(hoy.includes('Limpiar baño')&&hoy.includes('Cambiar sábanas'),'lo elegido sale en Hoy');
assert(!hoy.includes('Limpiar el horno'),'lo no elegido no se amontona en Hoy');
// Hacer las sábanas: desaparece de pendientes y su próxima vez cuenta desde hoy
await p.locator('[data-act=toggleTask][data-id=sab]').first().click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='sab').lastDone),await p.evaluate(()=>today()));
await p.evaluate(()=>{ui.view='hoy';render()});
assert(!(await forToday()).includes('sab'),'hecha: ya no está pendiente');
// Pasar el baño a mañana: sale de Para hoy y vuelve a sugerencias
await p.evaluate(()=>dayBtn('bano','manana'));
assert.deepEqual(await sugIds(),['horno','bano']);
// El reparto automático no se lleva lo elegido
await p.evaluate(()=>{ui.sugOpen=true;render()});
await p.locator('.tz-sug-row [data-day=hoy][data-ids=horno]').click();
assert(await p.evaluate(()=>!priorityPlan().plan.some(r=>r.id==='horno')),'el reparto respeta lo elegido');
// Avisos del móvil con lo elegido: el baño quitado y el horno elegido
{const items=await p.evaluate(()=>{const c=avisosCtx();c.today=addDays(today(),0);return CasaAvisos.build(c).map(x=>x.tag+'|'+x.title+'|'+x.body)});
 const hoyDia=await p.evaluate(()=>today());// el baño se ha pasado a mañana: en el resumen de mañana sí sale
 const any=items.join('\n');assert(!/Limpiar baño/.test(any.split('\n').filter(x=>/casa-noche/.test(x)||x.startsWith('casa-manana-'+hoyDia)).join('')),'lo no elegido no entra en el resumen');}
assert.deepEqual(await p.evaluate(()=>{const c=avisosCtx();return [c.picks,c.soft({title:'Limpiar baño'}),c.soft({title:'Llamar al seguro'})]}),[['horno'],true,false]);
// Tocar el aviso «Elige qué haces hoy» abre las sugerencias de Hoy
await p.evaluate(()=>{ui.view='hoy';render()});
await p.goto(p.url().split('?')[0]+'?open=elegir');await p.waitForFunction(()=>typeof vCleaning==='function'&&ui.view==='hoy'&&!!document.querySelector('.sug-fold[open]'));
assert.equal(await p.evaluate(()=>[ui.view,location.search].join(',')),'hoy,');
// Repetidas y parecidas (como en casa): sin encadenar grupos; «Hoy» elige solo la que ves y sus copias exactas
await p.evaluate(()=>{const t=today(),a=n=>addDays(t,n),b={who:'ambos',notes:'',done:false,repeat:'weekly'};S.cook={...S.cook,lightDay:'',lightKeep:[],nextPicks:null};
 S.tasks=[{...b,id:'f1',title:'Fregar piso arriba',date:a(-2)},{...b,id:'f2',title:'Fregar piso arriba',date:a(-1)},
  {...b,id:'lt',title:'Lavar toallas',date:a(-4),lastDone:a(-11)},{...b,id:'pl',title:'Sábanas y toallas: Poner la lavadora',date:a(-4)},
  {...b,id:'ct1',title:'Sábanas y toallas: Cambiar las toallas',date:a(-4)},{...b,id:'ct2',title:'Sábanas y toallas: Cambiar las toallas',date:a(-4)},
  {...b,id:'cm',title:'Cuartos de baño: Cambiar toallas mano',date:a(-4)},{...b,id:'sb',title:'Sábanas: Cambiar las sábanas',date:t},
  {...b,id:'lv',title:'Lavadoras',date:a(1)},{...b,id:'dr',title:'Doblar y guardar la ropa limpia',date:a(-3)}];
 ui.view='hoy';ui.sugOpen=true;ui.tzSugAll=true;render()});
const groups=await p.$$eval('.tz-sug-row',r=>r.map(x=>x.querySelector('[data-day=hoy]').dataset.ids));
assert.equal(groups.length,4,'toallas · lavadora · fregar · ropa (las sábanas ya tocan hoy y están en Para hoy): '+groups.join(' | '));
assert(groups.includes('f1,f2'),'la repetida se elige junta');
assert(groups.some(g=>g==='pl'||g==='lv'),'lavadora aparte de toallas');
if(process.env.SHOT4){await p.locator('.tz-sug-row').first().scrollIntoViewIfNeeded();await p.screenshot({path:process.env.SHOT4})}
const toallas=groups.find(g=>/ct1|lt|cm/.test(g));
await p.locator(`.tz-sug-row [data-day=hoy][data-ids="${toallas}"]`).click();
assert.deepEqual(await p.evaluate(()=>S.tasks.filter(t=>t.date===today()&&t.id!=='sb').map(t=>t.id)),toallas.split(','),'solo la que ves (y sus copias) pasa a hoy');
assert(!(await p.$$eval('.tz-sug-row .tz-title',r=>r.map(x=>x.textContent).join('|'))).match(/toallas mano|Lavar toallas|Cambiar las toallas/),'las parecidas se ocultan mientras está elegida');
await p.locator('.tz-sug-row [data-day=hoy][data-ids="f1,f2"]').click();
// En Hoy: la repetida sale una vez; nada atrasado ni de mañana
await p.evaluate(()=>{ui.sugOpen=false;render()});
const hoyTxt=await p.locator('#app').innerText();
assert.equal((hoyTxt.match(/Fregar piso arriba/g)||[]).length,1,'una sola vez');
assert(!/Lavadoras|Poner la lavadora|Doblar/.test(hoyTxt),'solo lo elegido');
assert(!/Atrasada/.test(await p.locator('.la-tile',{hasText:'Fregar piso arriba'}).innerText()));
await p.locator('.la-tile',{hasText:'Fregar piso arriba'}).locator('[data-act=toggleTask]').click();
assert.deepEqual(await p.evaluate(()=>S.tasks.filter(t=>/^f/.test(t.id)).map(t=>t.lastDone===today())),[true,true],'al marcarla se marcan las dos');
await p.locator('.la-tile',{hasText:/Toallas|toallas/}).first().locator('[data-act=toTomorrow]').click();
assert.equal(await p.evaluate(()=>S.tasks.filter(t=>/^(lt|ct|cm)/.test(t.id)&&t.date===today()).length),0,'⏭️ desde Hoy la pasa a mañana');
await p.evaluate(()=>{ui.view='hoy';ui.taskMode='tasks';ui.tzSugAll=false;render()});
// La otra pantalla (Tareas → 🧹 Limpieza → Mostrar «Para hoy») enseña lo mismo y no lista lo atrasado
await p.evaluate(()=>{const t=today(),a=n=>addDays(t,n),b={who:'ambos',notes:'',done:false};S.cook={...S.cook,lightDay:'',lightKeep:[]};
 S.tasks=[{...b,id:'foto',title:'Echar foto papeles altea',urgent:true,date:a(-3),time:'17:45'},{...b,id:'toallas',title:'Lavar toallas',repeat:'weekly',date:a(-3)},{...b,id:'inv',title:'Cuarto de invitados: ventilar y quitar el polvo',repeat:'custom',every:2,unit:'w',date:a(-3)}];
 ui.view='hoy';ui.taskMode='tasks';render()});
assert.deepEqual(await forToday(),['foto'],'solo lo fijo (urgente)');
assert.deepEqual((await sugIds()).sort(),['inv','toallas']);
assert.deepEqual(await p.$$eval('#app [data-act=toToday]',b=>b.map(x=>x.dataset.id)),['foto'],'«Pasar a hoy» solo en lo fijo atrasado');
assert.equal(await p.locator('#tabs [data-v=tareas] .badge').innerText(),'1','el número de Tareas no cuenta la limpieza sin elegir');
if(process.env.SHOT2){await p.evaluate(()=>{$('#app').scrollTop=0});await p.screenshot({path:process.env.SHOT2})}
// En Plan y rutinas, «Hoy» de una tarea de limpieza la pasa a hoy (cambia su fecha) y sale en Hoy
await p.evaluate(()=>{ui.view='tareas';ui.taskMode='routines';render();document.querySelectorAll('details.cleaning-group').forEach(d=>d.open=true)});
await p.locator('.task-row',{hasText:'Lavar toallas'}).locator('[data-day=hoy]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='toallas').date),await p.evaluate(()=>today()));
await p.evaluate(()=>{ui.view='hoy';render()});assert((await p.locator('#app').innerText()).includes('Lavar toallas'),'sale en Hoy');
await p.evaluate(()=>{ui.view='hoy';ui.taskMode='tasks';render()});
// Por frecuencia: botones «Hoy» y «Mañana» juntos en cada tarea; los dos cambian la fecha, sea limpieza o no
await p.evaluate(()=>{S.tasks.push({id:'luz',title:'Pagar la luz',date:addDays(today(),-1),who:'ambos',repeat:'none',notes:'',done:false});ui.view='tareas';ui.taskMode='routines';render();document.querySelectorAll('details.cleaning-group').forEach(d=>d.open=true)});
const row=(title)=>p.locator('.task-row',{hasText:title});
assert.equal(await row('Lavar toallas').locator('.day-btns .day-btn').count(),2,'Hoy y Mañana juntos');
assert.equal(await p.locator('text=Pasar a hoy').count(),0,'sin «Pasar a hoy»');
assert.equal(await row('Echar foto papeles altea').locator('[data-day=manana]').isDisabled(),true,'urgente: no se pasa a mañana');
await row('Lavar toallas').locator('[data-day=manana]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='toallas').date),await p.evaluate(()=>addDays(today(),1)),'mañana: cambia la fecha a mañana');
assert.equal(await row('Lavar toallas').locator('[data-day=manana]').getAttribute('aria-pressed'),'true');
await row('Lavar toallas').locator('[data-day=hoy]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='toallas').date),await p.evaluate(()=>today()),'hoy: vuelve a hoy');
assert.equal(await row('Lavar toallas').locator('[data-day=hoy]').isDisabled(),true,'ya está en hoy');
await row('Pagar la luz').locator('[data-day=manana]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='luz').date),await p.evaluate(()=>addDays(today(),1)),'lo que no es limpieza cambia de fecha');
await row('Cuarto de invitados').locator('[data-day=hoy]').click();
if(process.env.SHOT3){await p.evaluate(()=>{const r=document.querySelector('.task-row');r&&r.scrollIntoView({block:'start'})});await p.screenshot({path:process.env.SHOT3})}
// Lo que estaba elegido con la versión anterior pasa a tener esa fecha
await p.evaluate(()=>{S.tasks.push({id:'old1',title:'Aspirar pasillo',repeat:'weekly',date:addDays(today(),-5),who:'ambos',notes:'',done:false},{id:'old2',title:'Fregar terraza',repeat:'weekly',date:addDays(today(),4),who:'ambos',notes:'',done:false});S.cook={...S.cook,lightDay:today(),lightKeep:['old1'],nextPicks:{day:addDays(today(),1),ids:['old2']}};render()});
assert.deepEqual(await p.evaluate(()=>[find(S.tasks,'old1').date===today(),find(S.tasks,'old2').date===addDays(today(),1),(S.cook.lightKeep||[]).length,S.cook.nextPicks]),[true,true,0,null]);
await p.evaluate(()=>{ui.view='hoy';render()});assert((await p.locator('#app').innerText()).includes('Cuarto de invitados'),'sale en Hoy');
await p.evaluate(()=>{ui.view='tareas';ui.taskMode='routines';ui.cleaningView='frequency';render()});
// Escribir lo que vas a hacer (o lo que has hecho): elige o marca tareas que ya existen, sin duplicar
await p.evaluate(()=>{const t=today(),a=n=>addDays(t,n),b={who:'ambos',notes:'',done:false,repeat:'weekly'};S.cook={...S.cook,lightDay:'',lightKeep:[],nextPicks:null};S.routines=[];
 S.tasks=[{...b,id:'ct1',title:'Sábanas y toallas: Cambiar las toallas',date:a(-4)},{...b,id:'ct2',title:'Sábanas y toallas: Cambiar las toallas',date:a(-4)},
  {...b,id:'lt',title:'Lavar toallas',date:a(-4)},{...b,id:'pl',title:'Sábanas y toallas: Poner la lavadora',date:a(-4)},{...b,id:'luz',title:'Pagar la luz',repeat:'none',date:a(-1)}];
 ui.view='hoy';render()});
const n0=await p.evaluate(()=>S.tasks.length);
await p.locator('#qTask').fill('cambiar toallas');await p.locator('#qTask').dispatchEvent('input');
const match=()=>p.$$eval('.tz-sug-match',r=>r.map(x=>x.querySelector('b').textContent+' | '+x.querySelector('[data-sug=hoy]').dataset.ids));
const m1=await match();
assert.equal(m1.filter(x=>/Cambiar las toallas/.test(x)).length,1,'la repetida, una vez: '+m1.join(' / '));
assert(m1[0].endsWith('ct1,ct2'),'primero la que más se parece, con sus copias');
assert.match(await p.locator('.tz-sug-match').first().innerText(),/repetida 2 veces/);
if(process.env.SHOT5)await p.screenshot({path:process.env.SHOT5});
await p.locator('.tz-sug-match [data-sug=hoy][data-ids="ct1,ct2"]').click();
assert.deepEqual(await p.evaluate(()=>[S.tasks.filter(t=>t.date===today()).map(t=>t.id).sort(),S.tasks.length,$('#qTask').value,!!document.querySelector('.tz-sug-box')]),[['ct1','ct2'],n0,'',false],'pasada a hoy sin crear nada');
await p.locator('#qTask').fill('lavar toallas');await p.locator('#qTask').dispatchEvent('input');
await p.locator('.tz-sug-match [data-sug=done][data-ids=lt]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='lt').lastDone),await p.evaluate(()=>today()),'escribo lo que he hecho y la marco');
await p.locator('#qTask').fill('pagar luz');await p.locator('#qTask').dispatchEvent('input');
await p.locator('.tz-sug-match [data-sug=manana][data-ids=luz]').click();
assert.equal(await p.evaluate(()=>S.tasks.find(t=>t.id==='luz').date),await p.evaluate(()=>addDays(today(),1)),'lo que no es limpieza cambia de fecha');
assert.equal(await p.evaluate(()=>S.tasks.length),n0,'sin tareas nuevas');
await p.locator('#qTask').fill('Sábanas y toallas: cambiar las toallas');await p.locator('[data-act=quickTask]').click();
assert.equal(await p.evaluate(()=>S.tasks.length),n0,'«Añadir» no duplica una que ya existe');
assert.match(await p.locator('#toast').innerText(),/Ya tienes/);
await p.locator('#qTask').fill('Regar el limonero');await p.locator('[data-act=quickTask]').click();
assert.equal(await p.evaluate(()=>S.tasks.length),n0+1,'lo nuevo sí se añade');
for(const width of [320,390]){await p.setViewportSize({width,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'sin desbordar a '+width);}
assert.deepEqual(errors,[]);console.log('Correcto: elegir qué hacer hoy con sugerencias, sin acumular.');}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
