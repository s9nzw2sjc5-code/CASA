// Información nutricional en los productos: Mercadona por su número, y el resto buscando por nombre. Respuestas inventadas, sin Firebase ni red.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const LIGHT='8720182382696',KANIA='20013561',cors={'access-control-allow-origin':'*'};
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(pathname==='/casa/config.js'){res.setHeader('Content-Type','application/javascript');return res.end('window.claude={use:async()=>null}')}
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[],asked=[],searched=[];p.on('pageerror',e=>errors.push(e.message));
  let fail=false,own='';
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
  await p.route('https://**/*',r=>r.abort());await p.route(/imgix\.net|images\.openfoodfacts\.org/,r=>r.fulfill({contentType:'image/png',body:png}));
  await p.route('https://world.openfoodfacts.org/api/**',r=>{const code=r.request().url().match(/product\/(\d+)\.json/)[1];asked.push(code);const product={[LIGHT]:{product_name:'Mayonesa ligeresa',brands:'Ligeresa',nutriscore_grade:'c',nutriments:{'energy-kcal_100g':280}},[own]:{product_name:'Ficha de prueba',brands:'Hacendado',nutriscore_grade:'b',nutriments:{'energy-kcal_100g':120}}}[code];return r.fulfill({status:product?200:404,headers:cors,contentType:'application/json',body:JSON.stringify(product?{product}:{status:'failure'})})});
  await p.route('https://search.openfoodfacts.org/**',r=>{const q=new URL(r.request().url()).searchParams.get('q');searched.push(q);if(fail)return r.fulfill({status:500,headers:cors,body:'x'});
   const hits=q.includes('stores:')?[{code:KANIA,product_name:'Mayonesa',brands:['xx:kania'],nutriscore_grade:'d'}]:[{code:KANIA,product_name:'Mayonesa'},{code:'123',product_name:'Mayonesa código malo'},{code:LIGHT,product_name:'Mayonesa ligeresa <b>x</b>',brands:['xx:ligeresa'],nutriscore_grade:'c',quantity:'450 ml'}];return r.fulfill({headers:cors,contentType:'application/json',body:JSON.stringify({hits})})});
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof nutriSheet==='function'&&typeof ACT!=='undefined');
  const ids=await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';const by=f=>MC.p.find(f);const own=by(x=>/^\d{1,5}$/.test(x[0])&&/Hacendado/.test(x[1])&&!NUTRI_NOFOOD.test(norm(MC.cats[x[8]]))),clean=by(x=>/Limpieza/.test(MC.cats[x[8]])),brand=by(x=>/^\d+$/.test(x[0])&&!SCAN_OWN.test(norm(x[1])));
   S.buys=[{id:'l',date:'2026-12-01',store:'Lidl',ticket:true,total:4,items:[{name:"Mayonesa Hellmann's Ligeresa",units:1,price:3},{name:'Pan',units:1,price:1}]}];S.items=[{id:'i',listId:'super',name:own[1],mid:own[0],units:1,section:'Otros'}];ui.view='compras';ui.ckTab='lidl';save();
   return{own:own[0],code:nutriOwnCode(own[0]),brand:nutriOwnCode(brand[0]),cards:[own,clean].map(x=>/nutri-chip/.test(prodCard(prod(x))))}});
  own=ids.code;
  // El código de una marca propia sale del número de producto, y al revés. Las demás marcas no se adivinan
  assert.match(ids.code,/^8480000\d{6}$/);assert.equal(ids.brand,'');assert.deepEqual(ids.cards,[true,false],'solo en lo que se come');
  assert.deepEqual(await p.evaluate(([code,id])=>[scanValid(code),nutriOwnMid(code)===id,nutriOwnMid('8480000999994')],[own,ids.own]),[true,true,'']);
  const sheet=p.locator('.nutri-sheet'),close=()=>sheet.locator('[data-s=cancel]').click();
  // Lidl: se busca por el nombre, se elige una vez y queda guardado con su nota
  const card=p.locator('.lidl-mine',{hasText:'Mayonesa'});await card.locator('[data-act=nutri]').click();
  const picks=sheet.locator('[data-nutri-pick]');await picks.first().waitFor();
  assert.deepEqual(searched.sort(),['(mayonesa OR hellmann OR ligeresa)','(mayonesa OR hellmann OR ligeresa) AND stores:lidl']);
  assert.deepEqual(await picks.evaluateAll(l=>l.map(x=>x.dataset.nutriPick)),[LIGHT,KANIA],'primero el que más se parece, sin repetidos ni códigos malos');assert.equal(await picks.locator('span b').count(),0,'el texto de fuera no es HTML');
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-buscar.png'});
  await picks.first().click();await sheet.locator('.scan-facts').waitFor();assert.deepEqual(await p.evaluate(()=>S.cook[nutriKey({name:"Mayonesa Hellmann's Ligeresa"})]),{c:LIGHT,g:'c'});
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-ficha.png'});
  for(const width of [320,390]){await p.setViewportSize({width,height:844});assert(await sheet.locator('.sheet').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
  await close();assert.equal(await card.locator('.nutri-mini').innerText(),'C');if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-lidl.png'});
  await card.locator('[data-act=nutri]').click();await sheet.locator('.scan-facts').waitFor();assert.equal(searched.length,2,'no se vuelve a buscar');
  // En una ficha larga, «Volver» y «Cerrar» se ven siempre, arriba y abajo del todo
  const back=sheet.locator('[data-nutri-back]'),seen=()=>sheet.evaluate(o=>['[data-nutri-back]','[data-s=cancel]'].every(q=>{const e=o.querySelector(q),b=e.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight&&e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))}));
  await p.setViewportSize({width:390,height:480});assert(await sheet.locator('.sheet').evaluate(e=>e.scrollHeight>e.clientHeight+60),'la ficha de prueba es larga');
  for(const end of [false,true]){await sheet.locator('.sheet').evaluate((e,end)=>{e.scrollTop=end?e.scrollHeight:0},end);await p.waitForTimeout(300);assert(await seen(),'botones a la vista '+(end?'abajo':'arriba'));assert(await sheet.evaluate(o=>{const r=q=>o.querySelector(q).getBoundingClientRect(),s=r('.sheet');return Math.abs(r('.nutri-top').top-s.top)<1.5&&Math.abs(r('.actions').bottom-s.bottom)<1.5}),'no asoma texto por encima ni por debajo')}
  await p.setViewportSize({width:390,height:844});
  // Del buscador se vuelve a la ficha, y de la ficha a Compras
  await sheet.locator('[data-nutri-change]').click();await picks.first().waitFor();await back.click();await sheet.locator('.scan-facts').waitFor();await back.click();assert.equal(await sheet.count(),0);assert(await card.isVisible());
  await card.locator('[data-act=nutri]').click();await sheet.locator('[data-nutri-change]').click();await picks.first().waitFor();await close();
  // Mercadona: directo, sin escanear ni elegir; también desde la ficha de la lista y desde un tique
  await p.evaluate(()=>itemSheet(S.items[0]));await p.locator('.overlay [data-act=nutri]').click();await sheet.locator('.scan-facts').waitFor();assert.equal(asked.at(-1),own);assert.equal(await p.evaluate(id=>S.cook['nutri:m'+id].g,ids.own),'b');
  await close();await p.locator('.overlay [data-s=cancel]').click();
  await p.evaluate(()=>buyDetail(S.buys[0]));assert.equal(await p.locator('.overlay .nutri-mini').count(),1);await p.locator('[data-history-product="0"]').click();await p.locator('.overlay .nutri-btn[data-store=Lidl]').click();await sheet.locator('.scan-facts').waitFor();await close();
  await p.evaluate(()=>document.querySelectorAll('.overlay').forEach(o=>o.remove()));
  // Sin conexión se dice y no se guarda nada
  fail=true;await p.locator('.lidl-mine',{hasText:'Pan'}).locator('[data-act=nutri]').click();await sheet.getByText('No se ha podido buscar').waitFor();assert.equal(await p.evaluate(()=>S.cook['nutri:pan']),undefined);await close();
  // Al escanear, la ficha se puede guardar en algo que ya se compra
  await p.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw Error('x')};scannerSheet()});await p.locator('[data-scan-code]').fill(LIGHT);await p.locator('[data-scan-form] button').click();
  await p.locator('[data-scan-bought]').selectOption('Pan');assert.equal(await p.evaluate(()=>S.cook['nutri:pan'].c),LIGHT);await p.locator('.scan-sheet [data-s=cancel]').click();
  if(process.env.SHOT){await p.evaluate(()=>{ui.ckTab='productos';ui.ckCat=0;render()});await p.waitForTimeout(500);await p.screenshot({path:process.env.SHOT+'-merca.png'});console.log(await p.evaluate(()=>document.querySelectorAll('.nutri-chip').length))}
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
