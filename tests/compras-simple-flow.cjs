// Compras sencilla: presupuesto del mes arriba, botón de subir tique en lugar de «En casa» y fotos en la lista, el modo compra y el tique. Sin Firebase.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(pathname==='/casa/config.js'){res.setHeader('Content-Type','application/javascript');return res.end('window.claude={use:async()=>null}')}
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  let broken=false;const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
  await p.route('https://**/*',r=>r.abort());await p.route('https://prod-mercadona.imgix.net/**',r=>broken?r.abort():r.fulfill({contentType:'image/png',body:png}));
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof shopModeOpen==='function'&&typeof ACT!=='undefined');
  await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='despensa';ui.list='super';
   S.cook={...S.cook,budgetM:300};S.buys=[{id:'b',date:today(),store:'Mercadona',total:120.5,items:[]},{id:'v',date:addInterval(today(),-2,'m'),store:'Mercadona',total:99,items:[]}];
   S.pantry=[{id:'y',name:'Yogures',n:2,u:'ud',exp:addDays(today(),1)},{id:'auto',name:'Sal gorda',n:0,u:'ud',auto:true}];
   S.items=[{id:'mid',name:MC.byId.get('5044')[1],mid:'5044'},{id:'mano',name:'Leche semidesnatada'},{id:'raro',name:'Xyzzy <b>'}].map(i=>({listId:'super',section:'Otros',qty:'',units:1,done:false,...i}));save()});
  // «En casa» no se ve, aunque el móvil la tuviera abierta; en su sitio, subir tique
  assert.deepEqual(await p.locator('.ck-tabs button').evaluateAll(b=>b.map(x=>x.dataset.v||x.dataset.act)),['lista','productos','lidl','ckTicket']);
  assert.equal(await p.locator('.pantry-card,.ck-home,.ck-home-b').count(),0);
  let chooser=p.waitForEvent('filechooser');await p.locator('.ck-tabs [data-act=ckTicket]').click();await chooser;
  await p.locator('.ck-tabs [data-v=lista]').click();chooser=p.waitForEvent('filechooser');await p.locator('.ck-tabs [data-act=ckTicket]').click();await chooser;
  // Presupuesto y gasto del mes, arriba y una sola vez
  const card=p.locator('[data-month-budget]');assert.match(await card.innerText(),/120,50\s€\s+de 300\s€[\s\S]*Quedan 179,50/);
  assert((await card.boundingBox()).y<(await p.locator('.shop-current').boundingBox()).y);assert.equal((await p.locator('#app').innerText()).split('120,50').length-1,1);
  await p.evaluate(()=>{S.cook.budgetM=100;save()});assert.match(await card.innerText(),/Os pasáis 20,50/);
  await p.evaluate(()=>{S.cook.budgetM=0;save()});await card.getByRole('button',{name:'Poner presupuesto'}).click();await p.locator('#ckBudgetM').fill('250');await p.locator('.overlay [data-s=ok]').click();assert.match(await card.innerText(),/de 250/);
  // Fotos: la del producto, la orientativa si se escribió a mano y un dibujo si no hay ninguna
  const pics=sel=>p.evaluate(sel=>['mid','mano','raro'].map(id=>!!document.querySelector(sel.replace('ID',id))),sel);
  assert.equal(await p.locator('.shop-product-list img.ck-ith').count(),2);
  await p.locator('[data-act=shopMode]').click();assert.deepEqual(await pics('.shop-row[data-id=ID] img:not([hidden])'),[true,true,false]);assert(await p.locator('.shop-row[data-id=raro] .shop-ph>span').isVisible());
  // Al tachar, la foto es la misma (no se vuelve a cargar) y sin conexión sale el dibujo
  await p.evaluate(()=>window.kept=document.querySelector('.shop-row[data-id=mano] img'));await p.locator('.shop-row[data-id=mano]').click();assert(await p.evaluate(()=>kept===document.querySelector('.shop-row[data-id=mano] img')));
  broken=true;await p.locator('.shop-row[data-id=mid] img').evaluate(i=>i.src+='&otra');await p.locator('.shop-row[data-id=mid] .shop-ph>span').waitFor();broken=false;
  for(const width of [320,390]){await p.setViewportSize({width,height:740});assert(await p.locator('.shop-body').evaluate(e=>e.scrollWidth<=e.clientWidth))}
  await p.locator('[data-act=shopModeClose]').click();
  for(const width of [320,390]){await p.setViewportSize({width,height:740});assert(await p.locator('#app').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  // Lo guardado en «En casa» sigue ahí: avisa de lo que caduca, pero no añade nada solo a la lista
  assert.deepEqual(await p.evaluate(()=>[S.pantry.length,pantryExpiring().map(x=>x.id)]),[2,['y']]);
  await p.locator('#tabs [data-v=hoy]').click();await p.locator('#tabs [data-v=compras]').click();assert.equal(await p.evaluate(()=>S.items.some(i=>i.name==='Sal gorda')),false);
  // El tique enseña la foto; si se corrige el nombre, la quita. Dos registros parecidos de «En casa» no obligan a elegir
  await p.evaluate(()=>{S.pantry.push({id:'d1',name:'Ensayo destino',n:1,u:'ud'},{id:'d2',name:'Ensayo destino',n:1,u:'ud'});const x=MC.byId.get('5044');ticketReview(prepareTicket({store:'Mercadona',date:today(),total:x[3]+1,lines:[{name:x[1],units:1,unit:x[3],price:x[3]},{name:'Ensayo destino',units:1,unit:1,price:1}]}),'Prueba')});
  assert.deepEqual(await p.locator('[data-receipt-row]').evaluateAll(r=>r.map(x=>!!x.querySelector('summary img'))),[true,false]);assert.equal(await p.locator('option[value=__choose]').count(),0);
  await p.locator('[data-receipt-row="0"]>summary .receipt-row-copy').click();await p.locator('[data-nm="0"]').fill('Otra cosa');await p.locator('[data-nm="0"]').blur();await p.waitForFunction(()=>!document.querySelector('[data-receipt-row="0"] summary img'));
  await p.locator('.receipt-review-sheet [data-s=cancel]').click();
  // Se puede volver a mostrar desde los ajustes
  await p.evaluate(()=>{ui.view='compras';ui.ckTab='ajustes';render()});await p.locator('[data-act=ckHomeTab]').click();await p.evaluate(()=>{ui.ckTab='despensa';render()});assert.equal(await p.locator('.pantry-card').count(),4);
  assert.deepEqual(errors,[]);console.log('PASS: presupuesto arriba, botón de tique, «En casa» oculta con sus datos y fotos en lista, modo compra y tique.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
