// Ringo: el collar Seresto se pausa en los meses de frío y en su lugar tocan pipetas.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.claude={use:async()=>null}'}));
  await p.clock.setFixedTime(new Date('2026-12-22T12:00:00'));
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof petDue==='function'&&typeof render==='function');
  const at=d=>p.clock.setFixedTime(new Date(d+'T12:00:00')),txt=()=>p.locator('#app').innerText();
  const ringo=()=>p.evaluate(()=>{ui.me='yo';ui.view='ringo';ui.ringoTab='care';render()}),hoy=()=>p.evaluate(()=>{ui.view='hoy';render()});
  // Invierno: el Seresto (7 meses, puesto el 1 de mayo) tocaba el 1 de diciembre; sin configurar nada queda en pausa hasta marzo
  await p.evaluate(()=>{S.pet=[{id:'c',name:'Collar Seresto',kind:'collar',last:'2026-05-01',every:7,unit:'m',next:'',notes:'mi nota',log:['2026-05-01'],alerts:[0]},{id:'o',name:'Vacuna',kind:'vacuna',last:'2026-01-10',every:1,unit:'y',next:'',log:[]}]});
  const before=await p.evaluate(()=>JSON.stringify(S.pet));
  await ringo();let t=await txt();
  assert.match(t,/En pausa hasta el 1 de marzo/);assert.match(t,/No hace falta comprarlo hasta el 15 de febrero/);assert.match(t,/Ahora: pipetas/);assert.match(t,/de dic a feb/);
  assert.equal(await p.evaluate(()=>JSON.stringify(S.pet)),before,'verlo no cambia los datos');
  assert.equal(await p.evaluate(()=>petDue(S.pet[1])),'2027-01-10','los demás cuidados no cambian');
  assert.equal(await p.locator('[data-act=petDone][data-id=c]').count(),0);
  await hoy();assert(!/Collar Seresto/.test(await txt()),'el collar no molesta en Hoy');
  // Una próxima fecha guardada a mano en la pausa también espera, y no se trata como cita
  assert.deepEqual(await p.evaluate(()=>{const x={...S.pet[0],next:'2027-01-05',time:'10:00'};return[petDue(x),petCita(x)]}),['2027-03-01',false]);
  // Hoja: pipeta con su frecuencia, y noviembre también en pausa
  await ringo();await p.locator('[data-act=petSeason]').click();
  if(process.env.CASA_CAPTURAS_COLLAR)await p.screenshot({path:process.env.CASA_CAPTURAS_COLLAR+'/hoja.png'});
  await p.locator('[data-cold] [data-m="11"]').click();
  await p.locator('#f_pl').fill('2026-12-10');await p.locator('#f_pe').fill('4');await p.locator('#f_pu').selectOption('w');
  await p.locator('.overlay [data-s=ok]').click();
  assert.deepEqual(await p.evaluate(()=>S.pet[0].cold),[1,2,11,12]);
  assert.deepEqual(await p.evaluate(()=>{const c=S.pet[0];return[c.last,c.every,c.notes]}),['2026-05-01',7,'mi nota']);
  assert.equal(await p.evaluate(()=>petDue(petPipeta())),'2027-01-07');
  if(process.env.CASA_CAPTURAS_COLLAR){await ringo();await p.screenshot({path:process.env.CASA_CAPTURAS_COLLAR+'/ringo.png',fullPage:true})}
  // Volver a guardar no duplica la pipeta
  await p.locator('[data-act=petSeason]').click();await p.locator('.overlay [data-s=ok]').click();assert.equal(await p.evaluate(()=>S.pet.length),3);
  // «Editar cuidado» conserva los meses y explica la pausa
  await p.locator('[data-act=editPet][data-id=c]').click();assert.match(await p.locator('.overlay').innerText(),/En pausa: de nov a feb/);await p.locator('.overlay [data-s=ok]').click();
  assert.deepEqual(await p.evaluate(()=>S.pet[0].cold),[1,2,11,12]);
  // Febrero, a menos de dos semanas de volver: ahora sí hay que comprarlo, una sola vez
  await at('2027-02-20');await ringo();
  await p.locator('[data-act=petBuy][data-id=c]').click();
  assert.equal(await p.evaluate(()=>S.items.filter(i=>i.name==='Collar Seresto'&&i.listId===cartList()).length),1);
  await ringo();assert.equal(await p.locator('[data-act=petBuy]').count(),0);assert.match(await txt(),/En la lista/);
  await p.evaluate(()=>{S.items=[]});await hoy();assert.equal(await p.locator('[data-act=petBuy][data-id=c]').count(),1,'en Hoy sale una vez para comprarlo');
  // Marzo: toca el collar sin contar la pausa como retraso, y la pipeta para
  await at('2027-03-01');assert.deepEqual(await p.evaluate(()=>[petDue(petCollar()),petPaused(petPipeta())]),['2027-03-01',true]);
  await ringo();assert.match(await txt(),/Ahora: collar/);await p.locator('[data-act=petDone][data-id=c]').click();
  assert.equal(await p.evaluate(()=>petDue(petCollar())),'2027-10-01');
  // Un collar que aún dura al volver de la pausa no se adelanta
  assert.equal(await p.evaluate(()=>petDue({...petCollar(),last:'2026-10-15'})),'2027-05-15');
  // Noviembre siguiente: la pipeta vuelve el día 1, no con meses de retraso
  await at('2027-11-03');assert.equal(await p.evaluate(()=>petDue(petPipeta())),'2027-11-01');
  // Sin meses marcados, todo el año collar; con todos, nunca toca
  assert.deepEqual(await p.evaluate(()=>{const c=petCollar();c.cold=[];const a=petDue(c);c.cold=[1,2,3,4,5,6,7,8,9,10,11,12];return[a,petDue(c)]}),['2027-10-01','']);await ringo();
  assert.deepEqual(errors,[]);console.log('PASS: collar en pausa en los meses de frío, pipetas en su lugar y compra solo al acercarse el cambio. Sin Firebase.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
