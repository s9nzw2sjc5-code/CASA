// Lidl: del tique a «Lo que compráis», con precio y foto de cada artículo (propia o de la web de Lidl). Datos inventados, sin Firebase.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const now={at:'2026-12-20T05:00:00Z',region:'Granada',items:[{c:'1',n:'MILBONA Leche semidesnatada',g:'super',s:'Huevos, leche y mantequilla',p:.84,i:'https://www.lidl.es/assets/leche.png'}]};
const seen={items:[{c:'2',n:'Pan de molde integral',g:'super',s:'Panadería y pastelería',p:1.3,i:'https://www.lidl.es/assets/pan.png',a:'2026-12-10'}]};
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(pathname==='/casa/config.js'){res.setHeader('Content-Type','application/javascript');return res.end('window.claude={use:async()=>null}')}
  const data={'/casa/lidl.json':now,'/casa/lidl-visto.json':seen}[pathname];if(data){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(data))}
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
  await p.route('https://**/*',r=>r.abort());await p.route('https://www.lidl.es/**',r=>r.fulfill({contentType:'image/png',body:png}));
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof itemPhotosAfterTicket==='function'&&typeof ACT!=='undefined');
  await p.evaluate(()=>{S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='lidl';save();
   // Nube inventada: solo guarda los archivos de las fotos
   window.files={};window.reads=0;canWrite=true;dbRef={createDocumentAsset:async e=>{for(const x of e)files[x.path]=x.data},doc:path=>({getServer:async()=>{reads++;return{exists:!!files[path],data:()=>files[path]}}})}});
  // Sin tiques: ofertas primero, y «Lo que compráis» explica cómo empezar
  await p.locator('[data-act=lidlFilter][data-v=semana].on').waitFor();await p.locator('[data-act=lidlFilter][data-v=mios]').click();assert.match(await p.locator('#app .empty').innerText(),/Sube un tique de Lidl/);
  // Un tique leído del todo: se guarda la compra (aquí a mano, sin Firebase) y salen las fotos
  await p.evaluate(async()=>{
   const t=receiptFromText('LIDL SUPERMERCADOS\nLeche semidesnatada 0,84 x 2 1,68 B\nPan de molde 1,15 A\nQueso raro 2,00 A\nTomate 1,00 A\n0,500 kg x 2,00 EUR/kg\nCupón Lidl Plus -0,50\nBolsa papel 0,15 C\nTotal 5,48\n01/12/2026');
   const id=await CasaReceipts.identify(t),old={id:'viejo',date:'2026-11-20',store:'Lidl',total:.9,items:[{name:'Pan de molde',units:1,price:.9}]};
   S.buys=[old,{id:'m',date:'2026-12-02',store:'Mercadona',total:3,items:[{name:'Otra cosa',units:1,price:3}]}];
   const out=CasaReceipts.patch(S,t,id);Object.assign(S,out.patch);save();await itemPhotosAfterTicket(t,out.result)});
  // La leche cuesta justo lo que en la web: foto puesta sola. El pan cuesta otra cosa: se pregunta. Ni descuentos ni bolsas
  assert.deepEqual(await p.locator('[data-photo-row] b').allTextContents(),['Leche semidesnatada','Pan de molde','Queso raro','Tomate']);
  assert.deepEqual(await p.evaluate(()=>S.cook['foto:leche semidesnatada']),{u:'https://www.lidl.es/assets/leche.png'});
  assert.match(await p.locator('[data-photo-row="1"]').innerText(),/¿Es este\? Pan de molde integral/);await p.locator('[data-photo-yes="1"]').click();
  assert.equal(await p.locator('[data-photo-row="1"] .item-photo-hint').count(),0);assert.equal(await p.evaluate(()=>S.cook['foto:pan de molde'].u),'https://www.lidl.es/assets/pan.png');
  // Foto propia: reducida, guardada en los archivos de la casa y visible
  const big=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');x.fillStyle='#c40';x.fillRect(0,0,1600,1200);return c.toDataURL('image/jpeg').split(',')[1]});
  await p.locator('[data-photo-file="2"]').setInputFiles({name:'queso.jpg',mimeType:'image/jpeg',buffer:Buffer.from(big,'base64')});
  await p.waitForFunction(()=>document.querySelector('[data-photo-status]').textContent==='Foto guardada.');
  assert.deepEqual(await p.evaluate(()=>{const h=S.cook['foto:queso raro'].h,i=document.querySelector('[data-photo-row="2"] img');return[Object.keys(files).length,!!files['hogar/estado/documentos/'+h],i.src.startsWith('blob:'),JSON.stringify(S.cook).includes('base64')]}),[2,true,true,false]);
  // Si no se puede subir, se dice y no queda nada a medias
  await p.evaluate(()=>{window.up=dbRef.createDocumentAsset;dbRef.createDocumentAsset=async()=>{throw Error('Sin conexión')}});
  await p.locator('[data-photo-file="3"]').setInputFiles({name:'t.jpg',mimeType:'image/jpeg',buffer:Buffer.from(big,'base64')});await p.waitForFunction(()=>document.querySelector('[data-photo-status]').textContent==='Sin conexión');
  assert.equal(await p.evaluate(()=>S.cook['foto:tomate']),undefined);await p.evaluate(()=>{dbRef.createDocumentAsset=up});
  assert(await p.locator('.overlay .sheet').evaluate(e=>e.scrollWidth<=e.clientWidth+1));if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-fotos.png'});
  await p.locator('.overlay [data-s=cancel]').click();
  // «Lo que compráis»: solo Lidl, último precio, cambio respecto al anterior, €/kg y veces
  const card=n=>p.locator('.lidl-mine',{hasText:n});assert.equal(await p.locator('.lidl-mine').count(),4);
  assert.match(await card('Leche').innerText(),/0,84 €/);assert.match(await card('Pan de molde').innerText(),/1,15 €[\s\S]*Ha subido 0,25 €[\s\S]*2 veces/);assert.match(await card('Tomate').innerText(),/2,00 €\/kg/);
  assert.equal(await p.locator('.lidl-mine img:not([hidden])').count(),3);
  // En el otro móvil la foto llega de la nube; sin conexión sale el dibujo
  await p.evaluate(async()=>{const h=S.cook['foto:queso raro'].h;itemPhotoUrls.clear();await ReceiptArchive.put(h,null).catch(()=>{});await new Promise(ok=>{const r=indexedDB.deleteDatabase('casa-receipt-photos');r.onsuccess=r.onerror=r.onblocked=ok});reads=0;render()});
  await p.waitForFunction(()=>[...document.querySelectorAll('.lidl-mine')].find(x=>/Queso/.test(x.textContent)).querySelector('img')?.src.startsWith('blob:'));assert(await p.evaluate(()=>reads>0));
  await p.evaluate(()=>{S.cook['foto:tomate']={h:'a'.repeat(64)};render()});await p.waitForFunction(()=>{const c=[...document.querySelectorAll('.lidl-mine')].find(x=>/Tomate/.test(x.textContent));return c.querySelector('img').hidden&&!c.querySelector('.lidl-img span').hidden});await p.evaluate(()=>{delete S.cook['foto:tomate'];render()});
  // A la lista Lidl, con su foto; en el historial también
  await card('Queso').locator('[data-act=lidlAgain]').click();assert.deepEqual(await p.evaluate(()=>S.items.map(i=>[i.name,i.listId,i.price])),[['Queso raro','lidl',2]]);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-mios.png'});
  // El descuento va debajo de su artículo y se ve en su tarjeta, no como un producto más
  const off=await p.evaluate(()=>{const buys=S.buys;S.buys=[{id:'d',date:'2026-12-03',store:'Lidl',total:3.94,items:[{name:'Mayonesa',units:1,price:3.49},{name:'Descuento Mayonesa',units:1,price:-.54},{name:'Pan',units:1,price:.99}]}];const list=lidlBought(),out=[list.map(x=>[x.name,x.price,x.off]),list.map(lidlMineCard).join('').match(/Con 0,54 € de descuento/g).length];S.buys=buys;return out});
  assert.deepEqual(off,[[['Mayonesa',3.49,.54],['Pan',.99,0]],1]);
  await p.evaluate(()=>{ui.ckTab='lista';ui.list='lidl';render()});assert(await p.locator('.shop-product-list img.ck-ith').evaluate(i=>i.src.startsWith('blob:')));
  await p.evaluate(()=>buyDetail(S.buys.find(b=>b.id.startsWith('receipt-'))));assert.equal(await p.locator('.history-product-row img').count(),3);await p.locator('[data-k=photos]').click();assert.equal(await p.locator('[data-photo-row]').count(),4);await p.locator('.overlay [data-s=cancel]').click();
  // Buscar encuentra lo comprado y lo de otras semanas
  await p.evaluate(()=>{ui.ckTab='lidl';render()});await p.locator('#qLidl').fill('pan de molde');await p.waitForFunction(()=>/De otras semanas/.test(document.querySelector('#app').textContent));assert.match(await p.locator('#app').innerText(),/Visto el 10\/12/);assert.equal(await p.locator('.lidl-mine').count(),1);
  await p.locator('#qLidl').fill('');await p.waitForFunction(()=>document.querySelectorAll('.lidl-mine').length===4);
  for(const width of [320,390]){await p.setViewportSize({width,height:740});assert(await p.locator('#app').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
