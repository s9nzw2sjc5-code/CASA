// Escáner: código por cámara, foto o número; ficha de Open Food Facts y añadir a la lista. Respuestas inventadas, sin Firebase ni red.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const COOKIE='8400000000017',OWN='8480000000019',NONE='8410000000014',DOWN='8420000000011',WEIGHT='2000000000015';
const check=c=>{const d=[...c.slice(0,12)].map(Number),n=d.reduce((n,x,i)=>n+x*(i%2?3:1),0);return c.slice(0,12)+(10-n%10)%10};
const [cookie,own,none,down,weight]=[COOKIE,OWN,NONE,DOWN,WEIGHT].map(check);
const products={[cookie]:{product_name:'Galletas <b>prueba</b>',brands:'Marca Uno, Otra',quantity:'200 g',nutriscore_grade:'d',nova_group:4,additives_tags:['en:e322','en:e500ii'],allergens_tags:['en:gluten','en:milk'],traces_tags:['en:nuts'],nutrient_levels:{sugars:'high',salt:'low'},nutriments:{'energy-kcal_100g':480.4,sugars_100g:31.25,salt_100g:0,fat_100g:''},ingredients_text_es:'Harina, <img src=x onerror=alert(1)>',image_front_small_url:'https://images.openfoodfacts.org/images/products/a.jpg'},
 [own]:{product_name_es:'Leche semidesnatada',brands:'Hacendado',nutriscore_grade:'unknown',image_front_small_url:'https://otro.example/a.jpg'}};
(async()=>{
 const root=path.resolve(__dirname,'..'),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://test').pathname,file=path.resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
  if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
  if(pathname==='/casa/config.js'){res.setHeader('Content-Type','application/javascript');return res.end('window.claude={use:async()=>null}')}
  fs.readFile(file,(error,data)=>{if(error)return res.writeHead(404).end();res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.json':'application/json','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream');res.end(data)});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[],asked=[];p.on('pageerror',e=>errors.push(e.message));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=','base64');
  await p.route('https://**/*',r=>r.abort());await p.route(/images\.openfoodfacts\.org|imgix\.net/,r=>r.fulfill({contentType:'image/png',body:png}));
  await p.route('https://world.openfoodfacts.org/api/**',r=>{const code=r.request().url().match(/product\/(\d+)\.json/)[1];asked.push([code,r.request().headers().referer||'']);if(code===down)return r.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'x'});const product=products[code];return r.fulfill({status:product?200:404,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify(product?{product,status:'success'}:{status:'failure'})})});
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof scannerSheet==='function'&&typeof ACT!=='undefined');
  await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='lista';ui.list='super';save();
   // Dibuja un EAN-13 para no depender de fotos
   window.drawCode=(code,w=900,h=600)=>{const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],P=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][code[0]],R=x=>[...x].map(b=>1-b).join(''),G=x=>[...R(x)].reverse().join('');
    const bits='101'+[...code.slice(1,7)].map((d,i)=>P[i]==='L'?L[d]:G(L[d])).join('')+'01010'+[...code.slice(7)].map(d=>R(L[d])).join('')+'101',c=document.createElement('canvas'),m=6,x0=(w-95*m)/2;c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.fillStyle='#000';[...bits].forEach((b,i)=>{if(b==='1')x.fillRect(x0+i*m,h/3,m,h/3)});return c}});
  assert.deepEqual(await p.evaluate(c=>[scanValid(c),scanValid(c.slice(0,12)+((+c[12]+1)%10)),scanValid('12')],cookie),[true,false,false]);
  // Cámara (inventada): lee, se apaga y enseña la ficha
  await p.evaluate(code=>{window.stopped=0;Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>{const c=drawCode(code),s=c.captureStream(15),x=c.getContext('2d'),t=setInterval(()=>x.fillRect(0,0,1,1),50);for(const k of s.getTracks()){const old=k.stop.bind(k);k.stop=()=>{stopped++;clearInterval(t);old()}}return s}}})},cookie);
  const camera=process.env.CASA_MOTOR!=='webkit';
  await p.locator('[data-act=scanProduct]').click();
  const code=async c=>{await p.locator('[data-scan-code]').fill(c);await p.locator('[data-scan-form] button').click()};
  if(!camera)await code(cookie);
  const facts=p.locator('.scan-facts');await facts.waitFor({timeout:15000});if(camera)assert(await p.evaluate(()=>stopped>0&&document.querySelector('[data-scan-camera]').hidden));
  const text=await facts.innerText();assert.match(text,/Ultraprocesado \(NOVA 4 de 4\)[\s\S]*Aditivos: 2 · E322, E500II[\s\S]*Alérgenos: gluten, leche\. Trazas: frutos de cáscara[\s\S]*Energía\s+480 kcal[\s\S]*azúcares\s+31,25 g\s+🔴 alto[\s\S]*Sal\s+0 g\s+🟢 bajo[\s\S]*Open Food Facts/);
  assert.doesNotMatch(text,/^Grasas/m,'un dato vacío no se enseña como 0');assert.equal(await p.locator('.scan-ns .on').innerText(),'D');assert.equal(await p.locator('.scan-sheet .sheet b b,.scan-facts img').count(),0,'el texto de fuera no es HTML');
  assert.deepEqual(asked,[[cookie,'']],'solo sale el número del código');
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-ficha.png'});
  for(const width of [320,390]){await p.setViewportSize({width,height:844});assert(await p.locator('.scan-sheet .sheet').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  await p.locator('[data-scan-add]').click();assert.deepEqual(await p.evaluate(()=>S.items.map(i=>[i.name,i.ean,i.listId,i.img])),[['Galletas <b>prueba</b> Marca Uno',cookie,'super',products[cookie].image_front_small_url]]);
  // Marca de Mercadona: se propone el del catálogo, entra con su precio y se recuerda. Una foto de otra web no se usa
  const again=async c=>{await p.locator('[data-scan-again]').click();await p.locator('[data-scan-camera]').waitFor();await code(c);await p.locator('[data-scan-add]').waitFor()};
  await p.evaluate(()=>navigator.mediaDevices.getUserMedia=async()=>{throw Object.assign(Error('no'),{name:'NotAllowedError'})});
  await p.locator('[data-scan-again]').click();await p.waitForFunction(()=>/no tiene permiso/.test(document.querySelector('[data-scan-status]').textContent));
  await code('123');assert.match(await p.locator('[data-scan-status]').innerText(),/no es un código/);
  await code(own);await p.locator('[data-scan-mid]').first().waitFor();assert.equal(await p.locator('.scan-product>img').count(),0);assert.match(await facts.innerText(),/Sin Nutri-Score[\s\S]*sin datos/);
  await p.locator('[data-scan-mid]').first().click();await p.locator('[data-scan-add]').click();
  assert.deepEqual(await p.evaluate(c=>{const i=S.items.at(-1);return[!!MC.byId.get(i.mid),i.price>0,i.ean===c,S.cook['ean:'+c].mid===i.mid]},own),[true,true,true,true]);
  await again(own);assert.equal(await p.locator('[data-scan-mid]').count(),0,'ya lo recuerda');assert.match(await p.locator('.scan-product').innerText(),/en Mercadona/);
  // Sin ficha: se escribe el nombre una vez. Las etiquetas de peso no se recuerdan. Si la web falla, se puede añadir igual
  await again(none);assert.match(await p.locator('[data-scan-status]').innerText(),/no tiene este producto/);await p.locator('[data-scan-add]').click();assert.match(await p.locator('[data-scan-status]').innerText(),/Escribe el nombre/);
  await p.locator('#scanName').fill('Friegasuelos raro');await p.locator('[data-scan-add]').click();assert.equal(await p.evaluate(c=>S.cook['ean:'+c].name,none),'Friegasuelos raro');
  await again(none);assert.equal(await p.locator('#scanName').count(),0);assert.match(await p.locator('.scan-product').innerText(),/Friegasuelos raro/);
  await again(weight);assert.match(await p.locator('[data-scan-status]').innerText(),/etiqueta de peso/);await p.locator('#scanName').fill('Pechuga');await p.locator('[data-scan-add]').click();assert.equal(await p.evaluate(c=>S.cook['ean:'+c],weight),undefined);
  await again(down);assert.match(await p.locator('[data-scan-status]').innerText(),/saturado/);
  // Con una foto del código
  await p.locator('[data-scan-again]').click();await p.locator('[data-scan-camera]').waitFor();const photo=await p.evaluate(c=>drawCode(c).toDataURL('image/png').split(',')[1],cookie);
  await p.locator('[data-scan-file]').setInputFiles({name:'codigo.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')});await facts.waitFor();assert.equal(asked.filter(x=>x[0]===cookie).length,1,'no se vuelve a pedir');
  await p.locator('.scan-sheet [data-s=cancel]').click();
  // Desde la lista se vuelve a ver la ficha, y el modo compra también escanea
  await p.evaluate(()=>itemSheet(S.items[0]));await p.locator('[data-nutrition]').click();await p.locator('.scan-sheet .scan-facts').waitFor();assert.equal(await p.locator('[data-scan-add]').count(),0);await p.locator('.scan-sheet [data-s=cancel]').click();await p.locator('.overlay [data-s=cancel]').click();
  await p.locator('[data-act=shopMode]').click();await p.locator('.shop-scan').click();await p.locator('.scan-sheet').waitFor();if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'-camara.png'});await p.locator('.scan-sheet [data-s=cancel]').click();
  for(const width of [320,390]){await p.setViewportSize({width,height:740});assert(await p.locator('.shop-mode footer').evaluate(e=>e.scrollWidth<=e.clientWidth+1))}
  if(process.env.SHOT){await p.locator('[data-act=shopModeClose]').click();await p.screenshot({path:process.env.SHOT+'-lista.png'})}
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
