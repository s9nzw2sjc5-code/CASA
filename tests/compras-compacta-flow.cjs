// Lista compacta, modo súper con fotos, progreso y alta sin salir, cierre simple.
// Toda la prueba usa datos ficticios y red/Firebase bloqueados.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(pathname==='/casa/config.js'){res.setHeader('Content-Type','application/javascript');return res.end('window.claude={use:async()=>null}')}
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const png=fs.readFileSync(path.join(root,'casa/icons/icon-192.png'));await p.route('https://**/*',r=>r.request().url().includes('prod-mercadona')?r.fulfill({contentType:'image/png',body:png}):r.abort());
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof shopModeOpen==='function'&&typeof ACT!=='undefined');
  await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='lista';ui.list='super';const prod=MC.p.find(x=>x[9]);S.items=[
   {id:'photo',name:prod[1],mid:prod[0],price:2,units:1,section:'Frescos',done:false},
   {id:'manual',name:'Producto manual de prueba',price:4,units:2,section:'Despensa',done:false},
   {id:'unknown',name:'Pan de ensayo',units:1,section:'Despensa',done:false},
   {id:'got',name:'Producto cogido',price:3.2,units:1,section:'Otros',done:true}
  ].map(i=>({listId:'super',qty:'',...i}));S.buys=[];save()});
  assert.equal(await p.locator('.shop-cart-fold').evaluate(x=>x.open),false);
  assert.equal(await p.locator('[data-ck-compare], .basket-compare').count(),0,'no mostrar comparador de cesta');
  assert.equal(await p.getByText('Comparar la cesta',{exact:false}).count(),0);
  assert.equal(await p.locator('[data-shop-money]').count(),1,'se conserva el gasto semanal');
  assert.equal(await p.locator('[data-month-budget]').count(),1,'se conserva el presupuesto mensual');
  assert.match(await p.locator('.shop-current').innerText(),/1 sin precio/);
  assert.match(await p.locator('.ck-it:has([data-id="unknown"]) .ck-ipr').innerText(),/Sin precio/);
  assert(await p.locator('.ck-it:has([data-id="photo"]) img').isVisible());
  for(const w of [320,390]){await p.setViewportSize({width:w,height:844});assert(await p.locator('#app').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert(await p.locator('.shop-product-list [data-act="itemStep"]').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().width>=44&&b.getBoundingClientRect().height>=44)))}
  await p.locator('.shop-cart-fold summary').click();assert.equal(await p.locator('.shop-cart-fold').evaluate(x=>x.open),true);
  await p.evaluate(()=>render());assert.equal(await p.locator('.shop-cart-fold').evaluate(x=>x.open),true);
  await p.locator('[data-act=shopMode]').click();assert.match(await p.locator('.shop-progress').innerText(),/1 de 4 en el carro/);assert.match(await p.locator('.shop-progress').innerText(),/3,20/);
  await p.waitForFunction(()=>{const i=document.querySelector('.shop-row[data-id=photo] img');return i?.complete&&i.naturalWidth});await p.evaluate(()=>window.kept=document.querySelector('.shop-row[data-id=photo] img'));
  await p.locator('.shop-line:has([data-id=manual]) [data-v="1"]').click();assert.equal(await p.evaluate(()=>find(S.items,'manual').price),6);
  assert.equal(await p.evaluate(()=>window.kept===document.querySelector('.shop-row[data-id=photo] img')),true);
  await p.locator('#shopQuickItem').fill('Extra de prueba');await p.evaluate(()=>{window.inputKept=document.querySelector('#shopQuickItem');render()});assert.equal(await p.locator('#shopQuickItem').inputValue(),'Extra de prueba');assert(await p.evaluate(()=>window.inputKept===document.activeElement&&window.inputKept===document.querySelector('#shopQuickItem')));await p.locator('#shopQuickItem').press('Enter');
  assert.equal(await p.evaluate(()=>S.items.filter(i=>i.name==='Extra de prueba'&&!i.done).length),1);
  assert(await p.locator('.shop-mode').isVisible());assert.match(await p.locator('.shop-progress').innerText(),/1 de 5 en el carro/);
  await p.locator('.shop-row[data-id=manual]').click();assert.match(await p.locator('.shop-progress').innerText(),/2 de 5 en el carro/);assert.match(await p.locator('.shop-progress-money').innerText(),/9,20/);
  await p.locator('#toast .toast-undo').click();assert.equal(await p.evaluate(()=>find(S.items,'manual').done),false);
  assert.equal(await p.evaluate(()=>S.buys.length),0,'estimaciones no son gasto real');
  for(const w of [320,390]){await p.setViewportSize({width:w,height:740});assert(await p.locator('.shop-body').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  await p.locator('[data-act=shopModeEnd]').click();assert.equal(await p.locator('.buy-detail-fold').evaluate(x=>x.open),false);
  await p.locator('#f_tk').fill('12.50');await p.locator('[data-sto]').last().click();assert.equal(await p.locator('#f_tk').inputValue(),'12.50');
  // Un producto que la otra persona tacha después de abrir la hoja no se borra al confirmar.
  await p.evaluate(()=>{find(S.items,'manual').done=true;render()});
  await p.locator('.overlay [data-s=ok]').click();assert.deepEqual(await p.evaluate(()=>({total:S.buys[0].total,pending:S.buys[0].receiptPending,got:!!find(S.items,'got'),other:find(S.items,'manual').done})),{total:12.5,pending:true,got:false,other:true});
  // Guardar pendiente sin importe no suma un gasto ficticio; no duplica el historial.
  await p.locator('[data-act=clearDone]').click();await p.locator('.buy-close-pending').click();
  assert.deepEqual(await p.evaluate(()=>S.buys.map(b=>b.total)),[12.5,0]);assert.equal(await p.evaluate(()=>!!find(S.items,'manual')),false);
  await p.evaluate(()=>{find(S.items,'unknown').done=true;save()});await p.locator('[data-act=clearDone]').click();await p.locator('#f_tk').fill('5.00');await p.evaluate(()=>{find(S.items,'unknown').units=2;render()});
  await p.locator('.overlay [data-s=ok]').click();assert(await p.locator('.overlay').isVisible());assert.equal(await p.evaluate(()=>S.buys.length),2,'no guardar desde hoja desactualizada');
  await p.locator('.overlay [data-s=cancel]').click();assert.deepEqual(errors,[]);
  console.log('PASS Compras: fotos conservadas, precios parciales, lista plegable, progreso, alta en modo compra, deshacer, checkout opcional y cambio concurrente sin duplicar.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
