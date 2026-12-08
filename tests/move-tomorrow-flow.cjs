// Pasar a mañana lo elegido para hoy: sale de «Para hoy» (⏭️ de la ficha y «Seleccionar varias → Mover a mañana»)
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const root=path.resolve('.'),server=http.createServer((q,r)=>{const f=path.join(root,new URL(q.url,'http://local').pathname);fs.readFile(f,(e,b)=>{if(e)return r.writeHead(404).end();r.setHeader('Content-Type',f.endsWith('.js')?'application/javascript':f.endsWith('.html')?'text/html':'application/json');r.end(b)})});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true});const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('https://**/*',r=>r.abort());await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.claude={use:async()=>null};'}));await p.goto(`http://127.0.0.1:${server.address().port}/casa/index.html`);await p.waitForFunction(()=>typeof vCleaning==='function');
await p.evaluate(()=>{S=fresh();const t=today();S.tasks=[{id:'c1',title:'Limpiar baño',repeat:'weekly',date:addDays(t,-2),who:'ambos'},{id:'c2',title:'Aspirar salón',repeat:'weekly',date:t,who:'ambos'},{id:'c3',title:'Fregar cocina',repeat:'weekly',date:t,who:'ambos'},{id:'n1',title:'Llamar al fontanero',repeat:'none',date:t,who:'ambos'}];S.cook={planDays:PLAN_DAYS_V,lightDay:t,lightKeep:['c1','c2','c3']};ui.view='tareas';ui.taskView='hoy';ui.personFilter='all';render()});
const hoy=()=>p.evaluate(()=>document.querySelector('#app .tz-list')?.innerText||'');
assert.match(await hoy(),/Aspirar salón/);
// ⏭️ en la ficha
await p.evaluate(()=>taskSheet(find(S.tasks,'c2')));await p.locator('.overlay [data-ts-tomorrow]').click();
assert.doesNotMatch(await hoy(),/Aspirar salón/);
assert(await p.evaluate(()=>find(S.tasks,'c2').date===addDays(today(),1)&&!dayPicks().includes('c2')&&picksFor(addDays(today(),1)).includes('c2')));
// Seleccionar varias → Mover a mañana
await p.evaluate(()=>{ui.taskView='todas';render()});await p.locator('[data-act=reorgStart]').first().click();
await p.locator('[data-act=reorgPick][data-id=c1]').first().click();await p.locator('[data-act=reorgPick][data-id=n1]').first().click();await p.locator('[data-act=reorgMove][data-v=tomorrow]').click();
await p.evaluate(()=>{reorgSel=null;ui.taskView='hoy';render()});const h=await hoy();
assert.doesNotMatch(h,/Limpiar baño/);assert.doesNotMatch(h,/Llamar al fontanero/);assert.match(h,/Fregar cocina/);
assert(await p.evaluate(()=>{const tm=picksFor(addDays(today(),1));return tm.includes('c1')&&tm.includes('c2')&&!tm.includes('n1')&&dayPicks().join()==='c3'}));
assert.deepEqual(errors,[]);console.log('Correcto: lo pasado a mañana sale de «Para hoy» y queda elegido para mañana.');}finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
