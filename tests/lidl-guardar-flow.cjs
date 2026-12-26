// Guardar un tique de Lidl cuando la despensa tiene el mismo artículo en otra unidad. Datos inventados, Firebase simulado.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://test').pathname),file=path.resolve(root,'.'+(name.endsWith('/')?name+'index.html':name));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
  fs.readFile(file,(error,data)=>{if(error){res.writeHead(404).end();return}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  const p=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.testWrites=0;window.testSets=0;window.testServerReads=0;window.testQueue=Promise.resolve();
   const snapshot=p=>({exists:p==='hogar/estado',metadata:{hasPendingWrites:false},data:()=>structuredClone(window.testState)});
   const ref=p=>({path:p,get firestore(){return fs},get:async options=>{if(options?.source==='server'&&p==='hogar/estado'&&window.testStale)return{...snapshot(p),data:()=>structuredClone(window.testStale)};if(options?.source==='server')testServerReads++;if(!window.testState)window.testState=structuredClone(fresh());return snapshot(p)},onSnapshot:()=>()=>{},set:async()=>{testSets++;throw Error('Full document set is not allowed in this receipt test')}});
   const fs={settings(){},doc:ref,collection:p=>({doc:id=>ref(p+'/'+id)}),runTransaction:async fn=>{
    const work=testQueue.then(async()=>{let pending=null;const result=await fn({get:async r=>{if(window.testOffline)throw Error('offline');return snapshot('hogar/estado')},update:(r,patch)=>{pending=patch},set:(r,data)=>{testSets++;if(!window.testAllowNormalSet)throw Error('No full document replacement');pending=data}});if(pending){window.testStale=structuredClone(testState);testState={...testState,...structuredClone(pending)};testWrites++}return result});testQueue=work.catch(()=>{});return work;
   }};
   window.firebase={initializeApp(){},firestore:()=>fs,auth:()=>({onAuthStateChanged:fn=>{setTimeout(()=>fn({uid:'test-only',email:'test@example.invalid'}),0)}})};
  });
  await p.route('https://**/*',r=>r.request().url().startsWith('https://www.gstatic.com/firebasejs/')?r.fulfill({contentType:'application/javascript',body:''}):r.abort());
  // Ofertas fijas: con las del día, si la web de Lidl enseña un producto con el mismo nombre y precio, la app
  // le pone la foto y guarda por su cuenta en mitad de la prueba (pasó el 26-dic-2026 con una mayonesa a 3,49 €)
  await p.route(/\/lidl(-visto)?\.json/,r=>r.fulfill({json:{at:'2026-11-05T06:00',region:'Granada',items:[]}}));
  await p.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.CASA_FIREBASE={apiKey:"test-only",projectId:"test-only"}'}));
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>dbRef&&base&&syncState==='ok');
  // La despensa guarda el arroz en gramos y el tique lo da por unidades: no se sabe cuánto sumar
  const text='LIDL SUPERMERCADOS S.A.U.\nEUR\nBOLSA DE COMPRA 0,15 C\nARROZ 1,88 A\nMAYONESA 3,49 B\nDesc. -0,54\nTOMATE 2,60 A\n0,766 kg x 3,39 EUR/kg\nTOTAL 7,58\n05.11.26 14:27';
  const open=home=>p.evaluate(([text,home])=>{
   const pantry=[{id:'arroz',name:'Arroz',n:500,u:'g',min:0,loc:'Despensa'},{id:'tomate',name:'Tomate',n:2,u:'ud',min:0,loc:'Nevera'}];
   testState={...testState,buys:[],pantry:structuredClone(pantry),items:[],cook:{...(testState.cook||{}),homeTab:home}};S.pantry=structuredClone(pantry);S.buys=[];S.items=[];S.cook={...(S.cook||{}),homeTab:home};base=JSON.parse(JSON.stringify(S));
   ticketReview(receiptFromText(text,{}),text,{})},[text,home]);
  // «En casa» oculta: la compra se guarda entera y la duda de la despensa se salta
  await open(false);await p.locator('.overlay [data-s=ok]').click();
  await p.waitForFunction(()=>testState.buys.length===1||/determinar|error/i.test(document.querySelector('[data-receipt-save-status]')?.textContent||''));
  assert.deepEqual(await p.evaluate(()=>testState.buys.map(b=>[b.total,b.items.map(i=>[i.name,i.price])])),[[7.58,[['Bolsa de compra',.15],['Arroz',1.88],['Mayonesa',3.49],['Descuento mayonesa',-.54],['Tomate',2.6]]]]);
  assert.deepEqual(await p.evaluate(()=>testState.pantry.filter(x=>x.id==='arroz').map(x=>[x.n,x.u])),[[500,'g']],'el arroz de la despensa no cambia');
  assert.equal(await p.evaluate(()=>receiptDrafts().length),0);
  // Reintentar un tique que ya se guardó (y cuyo importe se corrigió después) no falla ni lo duplica
  assert.deepEqual(await p.evaluate(async text=>{testState.buys[0].total=7.5;const r=await commitTicket(receiptFromText(text,{}));testState.buys[0].total=7.58;return[r.duplicate,testState.buys.length]},text),[true,1]);
  await p.evaluate(()=>document.querySelectorAll('.overlay').forEach(o=>o.remove()));
  // Tickets por terminar: el que sobra se quita (y se puede deshacer) sin tocar las compras
  await p.evaluate(async([text])=>{for(const [date,hash] of [['','a'],['2026-11-05','b'],['2026-11-04','b']])await receiptKeepDraft({...receiptFromText(text,{}),date,imageHash:hash});ui.view='compras';ui.ckTab='lista';render()},[text]);
  const drafts=p.locator('[data-act=ckReceiptDraft]');assert.equal(await drafts.count(),3);
  await p.locator('div:has(> [data-act=ckReceiptDraft]:has-text("sin fecha")) > [data-act=ckReceiptDraftDrop]').click();assert.equal(await drafts.count(),2);
  if(process.env.SHOT)await p.locator('section:has([data-act=ckReceiptDraft])').screenshot({path:process.env.SHOT});
  await p.locator('.toast-undo').click();assert.equal(await drafts.count(),3);assert.equal(await p.evaluate(()=>testState.buys.length),1);
  // Al guardar una lectura desaparecen las otras de la misma foto, no las de otra
  assert.deepEqual(await p.evaluate(async()=>{const real=commitTicket;commitTicket=async()=>({id:'x'});const d=receiptDrafts().find(d=>d.ticket.date==='2026-11-05');await saveReceiptPurchase(d.ticket,null,{},()=>{},d.key);commitTicket=real;const left=receiptDrafts().map(d=>d.ticket.imageHash);receiptDrafts().forEach(d=>receiptDropDraft(d.key));return left}),['a']);
  // «En casa» visible: se sigue preguntando, y el aviso dice qué artículo es
  await open(true);await p.locator('.overlay [data-s=ok]').click();
  await p.waitForFunction(()=>/ARROZ/i.test(document.querySelector('[data-receipt-save-status]')?.textContent||document.querySelector('#tkIssues')?.textContent||''));
  assert.equal(await p.evaluate(()=>testState.buys.length),0);
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
