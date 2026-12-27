// Platos preparados: tienen su sección, salen al buscarlos por ese nombre y se avisa de los que pueden no estar en la tienda. Sin Firebase.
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
  if(!process.env.CASA_SHOTS)await p.route('https://**/*',r=>r.abort());
  const shot=async n=>{if(process.env.CASA_SHOTS){await p.waitForTimeout(1500);await p.screenshot({path:path.join(process.env.CASA_SHOTS,n+'.png')})}};
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof loadMC==='function'&&typeof ACT!=='undefined');
  await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='productos';ui.prodCat=null;save();render()});
  // Las secciones salen todas, y juntas contienen el catálogo entero
  const tiles=await p.locator('.ck-cat b').allInnerTexts();for(const t of ['Platos preparados','Pizzas','Mascotas','Bebé','Maquillaje'])assert.equal(tiles.filter(x=>x===t).length,1,t);
  assert.equal(await p.evaluate(()=>{const s=mcSections();return MC.p.filter(x=>!s.some(y=>inSection(x,y))).length}),0);
  // La sección: subsecciones a la vista (sin deslizar) y nada de pizzas
  await p.locator('.ck-cat',{hasText:'Platos preparados'}).click();
  const subs=await p.locator('.ck-subs .chip').allInnerTexts();assert(subs.includes('Listo para Comer')&&!subs.includes('Pizzas'));
  await shot('seccion');
  for(const width of [320,390]){await p.setViewportSize({width,height:844});assert(await p.locator('.ck-subs').evaluate(e=>e.scrollWidth<=e.clientWidth+1));assert(await p.locator('#app').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  // Los que pueden no estar en la tienda, al final y avisando
  assert.equal(await p.locator('.ck-far').count(),0);while(await p.locator('[data-act=prodMore]').count())await p.locator('[data-act=prodMore]').click();
  const far=await p.locator('.ck-card').evaluateAll(c=>c.map(x=>!!x.querySelector('.ck-far')));assert(far.includes(true));assert.equal(far.indexOf(true),far.lastIndexOf(false)+1);
  // Al buscar por el nombre de la sección, o como se dice en casa
  for(const q of ['platos preparados','plato preparado','comida preparada','platos prep']){await p.locator('#qProd').fill(q);await p.waitForFunction(()=>/resultado/.test(document.querySelector('#ckProductResults')?.innerText||''));assert(await p.evaluate(q=>searchCatalog(q,120).length>80,q),q);assert(await p.locator('.ck-card').count()>=40,q)}
  await shot('busqueda');
  // Lo que lleva la palabra en el nombre sigue saliendo primero, y no hay repetidos
  assert(await p.evaluate(()=>{const a=searchCatalog('leche',120),b=searchProducts('leche',120);return a.slice(0,b.length).every((x,i)=>x.id===b[i].id)&&new Set(a.map(x=>x.id)).size===a.length}));
  assert.equal(await p.evaluate(()=>searchCatalog('xyzzyq',120).length),0);
  // Y al escribirlo en la lista
  await p.evaluate(()=>{ui.prodQ='';CK_ACT.ckTab({v:'lista'})});await p.locator('#qItem').fill('platos preparados');await p.locator('#qSug [data-act=sugAdd]').first().waitFor();assert.equal(await p.locator('#qSug [data-act=sugAdd]').count(),5);
  // Lo de mascotas y bebé no se mezcla con lo demás, pero sale si se busca
  await p.locator('#qItem').fill('ternera');await p.waitForFunction(()=>/ternera/i.test(document.querySelector('#qSug [data-act=sugAdd]')?.innerText||''));assert(!(await p.locator('#qSug').innerText()).match(/perro|gato/i));
  const cats=q=>p.evaluate(q=>({first:searchProducts(q,5).map(x=>x.cat),price:matchProduct(q)?.cat}),q);
  for(const q of ['toallitas','bastoncillos'])assert(!/Bebé|Mascotas/.test((await cats(q)).price),q);
  assert.equal((await cats('comida perro')).first[0],'Mascotas');assert.equal((await cats('toallitas bebé')).first[0],'Bebé');
  assert.deepEqual(errors,[]);console.log('PASS: platos preparados con su sección, su búsqueda y el aviso de los que pueden no estar.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
