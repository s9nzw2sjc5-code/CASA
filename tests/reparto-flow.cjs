// Con una nube de mentira (sin Firebase): la copia diaria solo se da por hecha si la nube responde y avisa si lleva días fallando;
// el reparto se hace una vez al día con los datos ya sincronizados, se puede deshacer y no se repite; caducidades y tareas casi iguales.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}),errors=[];await p.addInitScript(()=>{window.CASA_FOLDS_OPEN=true});p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());
  // La nube de mentira: un documento con la casa y una colección de copias que puede fallar
  await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:`(()=>{const C=x=>JSON.parse(JSON.stringify(x)),iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
   const tasks=Array.from({length:16},(_,i)=>({id:'t'+i,title:'Limpiar rincón '+i,date:iso(-3-i),who:'ambos',repeat:'monthly',notes:'',done:false}));
   tasks.push({id:'cita',title:'Llamar al seguro',date:iso(0),who:'yo',repeat:'none',notes:'',done:false},{id:'b1',title:'Limpiar baño',date:iso(9),who:'ambos',repeat:'none',done:false,lastDone:iso(-9)},{id:'b2',title:'Limpiar el baño',date:iso(10),who:'ambos',repeat:'none',done:false,lastDone:iso(-2)});
   const F=window.fake={doc:JSON.parse(sessionStorage.fake||'null')||{v:1,rev:1,people:[{id:'yo',name:'Mari'},{id:'juanma',name:'Juanma'}],lists:[{id:'super',name:'Mercadona'}],tasks,cook:{}},copies:{},fail:sessionStorage.fail==='1'};
   const snap=d=>({exists:!!d,metadata:{},data:()=>C(d)}),keep=()=>sessionStorage.fake=JSON.stringify(F.doc);
   const db={doc:()=>({get:async()=>snap(F.doc),onSnapshot:()=>()=>{}}),transact:async(_,f)=>{F.doc=C(f(C(F.doc)));keep();return C(F.doc)},
    collection:n=>({doc:id=>({get:async()=>snap(null),set:async d=>{if(F.fail)throw Error('sin red');F.copies[id]=C(d)},delete:async()=>{delete F.copies[id]}}),get:async()=>({docs:Object.entries(F.copies).map(([id,d])=>({id,data:()=>d}))})})};
   window.claude={use:async k=>k==='db'?db:k==='user'?{can:async()=>true,id:async()=>'u1'}:null}})()`}));
  const url=`http://127.0.0.1:${server.address().port}/casa/`,open=async()=>{await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>syncState==='ok'&&lastSyncAt)};
  await p.addInitScript(()=>{if(!sessionStorage.started){sessionStorage.started='1';sessionStorage.fail='1'}});
  await open();await p.evaluate(()=>dailyBackup(clone(S)));
  // La nube falla: no se da por hecha, hay copia en el móvil y todavía no se molesta
  assert.equal(await p.evaluate(()=>localStorage.getItem(BKOK)),null);assert.equal(await p.evaluate(()=>localBackups().length),1);assert.equal(await p.locator('.bk-warn').count(),0,'el primer día no se avisa');
  // Lleva 3 días fallando: aviso en Hoy (solo en Hoy)
  await p.evaluate(()=>{localStorage.setItem(BKFAIL,addDays(today(),-3));render()});assert.match(await p.locator('.bk-warn').innerText(),/3 días sin hacerse/);
  await p.evaluate(()=>{ui.view='ringo';render()});assert.equal(await p.locator('.bk-warn').count(),0);await p.evaluate(()=>{ui.view='hoy';render()});
  // «Hacerla ahora» con la nube bien: copia hecha y aviso fuera
  await p.evaluate(()=>{fake.fail=false;sessionStorage.fail='0'});await p.locator('.bk-warn [data-act=backupNow]').click();await p.waitForFunction(()=>localStorage.getItem(BKOK)===today());
  await p.waitForFunction(()=>!document.querySelector('.bk-warn'));assert.deepEqual(await p.evaluate(()=>Object.keys(fake.copies)),['d-'+await p.evaluate(()=>today())]);
  // Reparto: una vez, con los datos sincronizados
  await p.waitForFunction(()=>S.cook.repartoDay===today()&&S.tasks.filter(t=>/rincón/.test(t.title)).every(t=>t.date>=today()),null,{timeout:30000});
  const st=await p.evaluate(()=>{const n={};S.tasks.forEach(t=>n[t.date]=(n[t.date]||0)+1);return{max:Math.max(...Object.values(n)),assigned:S.tasks.filter(t=>t.assigned||t.turn).length,cita:find(S.tasks,'cita').date===today(),done:S.tasks.some(t=>t.done)}});
  assert(st.max<=5,'día con '+st.max);assert.equal(st.assigned,0,'no asigna a nadie');assert(st.cita&&!st.done);
  // Deshacer devuelve las fechas y no se vuelve a repartir hoy
  await p.locator('.toast-undo').click();assert(await p.evaluate(()=>S.tasks.some(t=>t.date<today())));await p.waitForFunction(()=>syncState==='ok'&&!dirty());
  assert.equal(await p.evaluate(()=>repartoAuto()),false);
  // Al día siguiente (marca de otro día) sí, y se puede apagar
  await p.evaluate(()=>{S.cook.repartoDay='2000-01-01';S.cook.repartoOff=true;save()});await p.waitForFunction(()=>syncState==='ok'&&!dirty());assert.equal(await p.evaluate(()=>repartoAuto()),false,'apagado');
  await p.evaluate(()=>{S.cook.repartoOff=false;save()});await p.waitForFunction(()=>syncState==='ok'&&!dirty());assert.equal(await p.evaluate(()=>repartoAuto()),true);
  await p.waitForFunction(()=>syncState==='ok'&&!dirty());assert(await p.evaluate(()=>fake.doc.tasks.filter(t=>/rincón/.test(t.title)).every(t=>t.date>=today())),'también en la nube');
  // Con lluvia prevista, la entrada pasa a un día seco y se explica
  const wx=await p.evaluate(()=>{const e=n=>addDays(today(),n),keep=S.tasks,place={lat:37,lon:-3};S.cook.homeWeather=place;localStorage.setItem(HOUSE_WX_CACHE,JSON.stringify({...place,at:Date.now(),days:Array.from({length:7},(_,i)=>({date:e(i),code:i<2?63:0,rain:i<2?90:0,mm:i<2?6:0,max:15,min:5,wind:5}))}));
   S.tasks=[{id:'ent',title:'Entrada: barrer y quitar el polvo del recibidor',plan:'casa',planKey:'entrada',date:today(),repeat:'weekly',done:false,notes:''},{id:'ban',title:'Limpiar baño',date:today(),repeat:'weekly',done:false,notes:''}];const rows=repartoApply(),out=[find(S.tasks,'ent').date===e(2),find(S.tasks,'ban').date===today(),rows[0].rain];S.tasks=keep;delete S.cook.homeWeather;return out});
  assert.deepEqual(wx,[true,true,true]);
  // Hoy con 13 puestas a mano: el botón deja el tope y se puede deshacer
  await p.evaluate(()=>{window.keepT=clone(S.tasks);S.tasks=Array.from({length:13},(_,i)=>({id:'h'+i,title:'Limpiar mueble '+i,date:today(),manualDate:today(),manualOn:today(),repeat:'weekly',done:false,notes:''}));ui.view='hoy';save()});
  assert.match(await p.locator('[data-act=repartoHoy]').innerText(),/Son muchas para un día/);await p.locator('[data-act=repartoHoy]').click();
  assert(await p.evaluate(()=>S.tasks.length===13&&S.tasks.filter(t=>t.date===today()).length<=CasaReparto.capFor(today()).count));assert.equal(await p.locator('[data-act=repartoHoy]').count(),0);
  await p.locator('.toast-undo').click();assert.equal(await p.evaluate(()=>S.tasks.filter(t=>t.date===today()).length),13);await p.evaluate(()=>{S.tasks=keepT;save()});
  // 9 recados (no los mueve sola): se elige cuáles se quedan · repetidas: se queda una
  const rec=await p.evaluate(()=>{const T=(id,title,o={})=>({id,title,date:today(),repeat:'none',done:false,notes:'',...o});window.keepT=clone(S.tasks);S.tasks=Array.from({length:9},(_,i)=>T('q'+i,'Recado '+i));ui.view='hoy';save();return CasaReparto.capFor(today()).count});
  await p.locator('[data-act=repartoHoy]').click();await p.locator('.overlay [data-s=ok]').click();assert.equal(await p.evaluate(()=>S.tasks.filter(t=>t.date===today()).length),rec);
  assert.deepEqual(await p.evaluate(()=>{const T=(id,o={})=>({id,title:'Sábanas y toallas: Poner la lavadora',date:addDays(today(),1),repeat:'weekly',done:false,notes:'',...o});S.tasks=[T('s1'),T('s2',{lastDone:addDays(today(),-6)})];S.routines=[{id:'ru',title:'Colada',linkedTasks:true,taskIds:['s1','s2'],sourceBaseline:{},archived:false}];const n=repartoJoinRepeated(true),out=[n,S.tasks.length,S.tasks[0].lastDone===addDays(today(),-6),S.routines[0].taskIds];S.tasks=keepT;S.routines=[];save();return out}),[1,1,true,['s1']]);
  // La luna de «Hoy no puedo», arriba y sin texto
  assert.equal((await p.locator('.la-head [data-act=skipCleaningDay]').innerText()).trim(),'🌙');assert.equal(await p.locator('#app [data-act=skipCleaningDay]').count(),1);
  // Casi iguales: preguntar y juntar sin perder la última vez
  await p.evaluate(()=>TASKS_ACT.similarTasks());assert.match(await p.locator('.overlay').innerText(),/Limpiar el baño/);await p.locator('[data-same=a]').click();
  assert.deepEqual(await p.evaluate(()=>[S.tasks.filter(t=>/baño/.test(t.title)).map(t=>t.id),find(S.tasks,'b1').lastDone===addDays(today(),-2),repartoSimilar().length]),[['b1'],true,0]);
  // Caducidades: solo lo que hay en casa y caduca pronto; al acabarse se olvida la fecha
  const exp=await p.evaluate(()=>{const e=n=>addDays(today(),n);S.pantry=[{id:'y',name:'Yogures',n:4,u:'ud',exp:e(1)},{id:'l',name:'Leche',n:1,u:'ud',exp:e(20)},{id:'q',name:'Queso',n:0,u:'ud',exp:e(0)},{id:'v',name:'Pan',n:1,u:'ud',exp:e(-30)},{id:'s',name:'Sin fecha',n:1,u:'ud'}];const a=pantryExpiring().map(x=>x.name+': '+expLabel(x)),n=avisosCtx().expiring(today());markPantryFinished('y','Yogures');return{a,n,left:pantryExpiring().length,exp:find(S.pantry,'y').exp}});
  assert.deepEqual(exp,{a:['Yogures: Caduca mañana'],n:['Yogures'],left:0,exp:''});
  // Caducidades: una vez en Hoy («Pronto») y, si se muestra, en «En casa»
  await p.evaluate(()=>{S.cook.repartoOff=false;find(S.pantry,'y').n=4;find(S.pantry,'y').exp=addDays(today(),1);ui.me='yo';ui.view='hoy';save()});
  assert.equal((await p.locator('#app').innerText()).split('Yogures').length-1,1);assert.match(await p.locator('details.acuerdate').innerText(),/Yogures\s+Caduca mañana/);
  await p.evaluate(()=>{S.cook.homeTab=true;ui.view='compras';ui.ckTab='despensa';render()});assert.match(await p.locator('.pan-exp').innerText(),/Yogures/);assert.doesNotMatch(await p.locator('.pan-exp').innerText(),/Leche/);
  // Asignar: lo que la app rellenaba sola no se ve; solo lo elegido en «Para»
  await p.evaluate(()=>{const T=(id,title,who)=>({id,title,who,date:today(),repeat:'none',notes:'',done:false,turn:{day:today(),who:'juanma'}});S.tasks=[T('j','Llamar al banco','juanma'),T('m','Comprar sellos','yo')];ui.view='hoy';save()});
  assert.equal(await p.locator('#app .la-who').count(),0);assert.doesNotMatch(await p.locator('#app').innerText(),/toca a|Entre los dos|Juanma/);assert.deepEqual(await p.evaluate(()=>S.tasks.map(t=>avisosCtx().owner(t))),['','']);
  await p.evaluate(()=>taskFilters());assert.equal(await p.locator('#taskPerson').count(),0,'sin nada asignado no hay filtro');await p.locator('.overlay [data-s=cancel]').click();
  await p.locator('.la-tile-main[data-id=j]').click();assert.equal(await p.locator('#f_who').inputValue(),'');await p.locator('#f_who').selectOption('juanma');await p.locator('.overlay [data-s=ok]').click();
  assert.equal(await p.locator('#app .la-who').count(),1);assert.equal(await p.locator('#app .la-who').getAttribute('title'),'Para Juanma');assert.equal(await p.evaluate(()=>avisosCtx().owner(find(S.tasks,'j'))),'juanma');
  await p.evaluate(()=>{ui.view='tareas';ui.taskView='todas';render()});assert.deepEqual(await p.locator('#app .task-row .who').allInnerTexts(),['Para Juanma']);
  await p.evaluate(()=>taskFilters());await p.locator('#taskPerson').selectOption('juanma');await p.locator('.overlay [data-s=ok]').click();assert.equal(await p.locator('#app .task-row').count(),1);await p.evaluate(()=>{ui.personFilter='all';taskSheet(find(S.tasks,'j'))});
  // «Los dos»: sale con las dos iniciales, avisa a ambos y aparece al filtrar por cualquiera; si a alguien le faltan los avisos, se dice
  await p.evaluate(()=>{window.stKeep=CasaAvisos.status;CasaAvisos.status=()=>Promise.resolve({ok:true,people:{yo:1}})});
  await p.locator('#f_who').selectOption('ambos');await p.waitForFunction(()=>/Juanma no tiene los avisos/.test(document.querySelector('[data-who-av]').textContent));
  await p.evaluate(()=>{CasaAvisos.status=()=>Promise.resolve({people:{}})});await p.locator('#f_who').selectOption('');assert.equal(await p.locator('[data-who-av]').isHidden(),true);
  await p.locator('#f_who').selectOption('ambos');assert.match(await p.locator('[data-who-av]').innerText(),/son para los dos/,'sin respuesta del servicio no se acusa a nadie');await p.evaluate(()=>{CasaAvisos.status=stKeep});await p.locator('.overlay [data-s=ok]').click();
  assert.deepEqual(await p.locator('#app .task-row .who').allInnerTexts(),['Para los dos']);assert.equal(await p.evaluate(()=>avisosCtx().owner(find(S.tasks,'j'))),'ambos');
  assert.deepEqual(await p.evaluate(()=>['yo','juanma'].map(id=>{ui.personFilter=id;const r=forTask(find(S.tasks,'j'));ui.personFilter='all';return r})),[true,true]);
  await p.evaluate(()=>{ui.view='hoy';render()});assert.equal(await p.locator('#app .la-who.both').innerText(),'M+J');await p.evaluate(()=>{ui.view='tareas';render();taskSheet(find(S.tasks,'j'))});assert.equal(await p.locator('#f_who').inputValue(),'ambos');
  await p.locator('#f_who').selectOption('');await p.locator('.overlay [data-s=ok]').click();assert.equal(await p.locator('#app .who').count(),0,'se puede quitar');
  // Añadir deprisa no asigna
  await p.evaluate(()=>{ui.view='hoy';render()});await p.locator('#qTask').fill('Regar');await p.locator('[data-act=quickTask]').click();assert.deepEqual(await p.evaluate(()=>{const t=S.tasks.find(t=>t.title==='Regar');return[t.who,taskOwner(t)]}),['ambos','']);
  // Tareas → Todas: avisa de las casi iguales solo si las hay; el reparto automático se apaga y se enciende
  await p.evaluate(()=>{ui.view='tareas';ui.taskView='todas';render()});assert.equal(await p.locator('[data-act=similarTasks]').count(),0);
  await p.evaluate(()=>{S.tasks.push({...S.tasks[0],id:'x1',title:'Limpiar horno'},{...S.tasks[0],id:'x2',title:'Limpiar el horno'});save()});await p.locator('[data-act=similarTasks]').click();await p.locator('[data-same=no]').click();assert.equal(await p.locator('[data-act=similarTasks]').count(),0);
  await p.evaluate(()=>{ui.taskView='zonas';render()});await p.locator('[data-act=repartoToggle]').click();assert.equal(await p.evaluate(()=>repartoOn()),false);await p.locator('[data-act=repartoToggle]').click();assert.equal(await p.evaluate(()=>repartoOn()),true);
  assert.deepEqual(errors,[]);console.log('PASS: copia en la nube con aviso, reparto diario con deshacer, asignar solo a mano, tareas casi iguales y caducidades. Sin Firebase.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
