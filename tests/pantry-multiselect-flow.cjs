// En casa: seleccionar varios productos y quitarlos o marcarlos como agotados; la barra de la cesta
// queda pegada encima del menú (no a media pantalla); la peluquería de Ringo sin cita no sale en «Sin fecha».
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
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});
  await p.evaluate(async()=>{await loadMC();ui.view='compras';ui.ckTab='despensa';S.cook={...S.cook,homeTab:true};ui.me='yo';S.pantry=Array.from({length:20},(_,i)=>({id:'p'+i,name:'Producto '+i,n:1,u:'ud',loc:i<15?'Despensa':'Nevera'}));S.items=[];save();render()});
  // Barra de la cesta: pegada justo encima del menú mientras se desplaza
  const gap=await p.evaluate(()=>{const bar=document.querySelector('.ck-cartbar').getBoundingClientRect(),app=document.querySelector('#app').getBoundingClientRect();return app.bottom-bar.bottom});
  assert(gap>=0&&gap<12,'cesta a '+gap+'px del borde de abajo');
  // Selección: quitar tres
  await p.locator('[data-act=panSelStart]').click();assert.equal(await p.locator('[data-act=panRemove]').count(),0);assert(await p.locator('.pan-selbar [data-act=panSelRemove]').isDisabled());
  for(const id of ['p0','p1','p2'])await p.locator(`[data-act=panSelToggle][data-id=${id}]`).click();
  await p.locator(`[data-act=panSelToggle][data-id=p2]`).click();await p.locator(`[data-act=panSelToggle][data-id=p3]`).click();
  assert((await p.locator('.pan-selbar b').innerText()).includes('3 seleccionados'));
  await p.locator('.pan-selbar [data-act=panSelRemove]').click();await p.locator('.overlay [data-s=ok]').click();
  assert.deepEqual(await p.evaluate(()=>S.pantry.map(x=>x.id).filter(id=>['p0','p1','p2','p3'].includes(id))),['p2']);assert.equal(await p.evaluate(()=>S.pantry.length),17);
  assert.equal(await p.locator('.pan-selbar').count(),0);assert.equal(await p.locator('.ck-cartbar').count(),1);
  // Cancelar no cambia nada
  const before=await p.evaluate(()=>JSON.stringify(S.pantry));await p.locator('[data-act=panSelStart]').click();await p.locator('[data-act=panSelToggle][data-id=p4]').click();await p.locator('[data-act=panSelCancel]').click();assert.equal(await p.evaluate(()=>JSON.stringify(S.pantry)),before);
  // Todos (solo los del filtro Nevera) → se han acabado: agotados y a la compra
  await p.evaluate(()=>{ui.panF='Nevera';render()});await p.locator('[data-act=panSelStart]').click();await p.locator('[data-act=panSelAll]').click();assert((await p.locator('.pan-selbar b').innerText()).includes('5 seleccionados'));
  await p.locator('.pan-selbar [data-act=panSelFinished]').click();
  assert(await p.evaluate(()=>S.pantry.filter(x=>x.loc==='Nevera').every(x=>x.n===0)));assert(await p.evaluate(()=>S.pantry.filter(x=>x.loc==='Despensa').every(x=>x.n===1)));assert.equal(await p.evaluate(()=>S.items.filter(i=>i.listId===cartList()).length),5);
  // Cambiar de pestaña sale del modo selección
  await p.locator('[data-act=panSelStart]').click();await p.evaluate(()=>{CK_ACT.ckTab({v:'productos'});CK_ACT.ckTab({v:'despensa'})});assert.equal(await p.locator('.pan-selbar').count(),0);
  // Ringo: «Peluquería» sin fecha ya no se lista; el resto de cuidados sin fecha sí
  await p.evaluate(()=>{S.pet=[{id:'g',name:'Peluquería',kind:'higiene'},{id:'c',name:'Collar nuevo',kind:'collar'}];ui.view='ringo';ui.ringoTab='care';render()});
  const ringo=await p.locator('#app').innerText();assert(ringo.includes('Collar nuevo'));assert(!/Sin fecha[\s\S]*Peluquería\n/.test(ringo.split('Citas de peluquería')[1]||''));assert.equal(await p.locator('[data-act=editPet][data-id=g]').count(),0);assert.equal(await p.locator('[data-act=editPet][data-id=c]').count(),1);
  await p.evaluate(()=>{ui.view='hoy';render()});assert.equal(await p.locator('[data-act=editPet][data-id=g]').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS: En casa multiselect remove/finished/cancel/all-in-filter, cart bar just above the menu, Ringo grooming without date hidden. No Firebase.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
