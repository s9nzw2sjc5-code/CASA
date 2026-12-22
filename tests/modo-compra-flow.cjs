// Modo compra: pantalla completa, filas grandes que se tachan enteras, se actualiza solo y termina como la lista normal. Sin Firebase.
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
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});const p=await browser.newPage({viewport:{width:320,height:640},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.route('https://**/*',r=>r.abort());await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof shopModeOpen==='function'&&typeof ACT!=='undefined');
  await p.evaluate(()=>{S=fresh();ui.me='yo';ui.view='compras';ui.ckTab='lista';const L=curList().id;S.items=Array.from({length:14},(_,i)=>({id:'i'+i,listId:L,name:i?'Producto '+i:'Leche semidesnatada sin lactosa <b>',section:i<7?S.sections[0]:'Otros',qty:'',units:i===1?3:1,done:false}));save()});
  await p.locator('[data-act=shopMode]').click();
  const box=await p.locator('.shop-mode').boundingBox();assert.deepEqual([box.width,box.height],[320,640],'pantalla completa');
  assert((await p.locator('.shop-row').first().boundingBox()).height>=64,'fila grande');assert.match(await p.locator('.shop-mode').innerText(),/Quedan 14[\s\S]*<b>[\s\S]*3 unidades/);
  assert.equal(await p.locator('.shop-body').evaluate(e=>e.scrollWidth<=e.clientWidth),true,'nada se sale a 320');
  // Toda la fila tacha, y la lista no salta
  await p.locator('.shop-body').evaluate(e=>e.scrollTop=300);await p.locator('.shop-row[data-id=i6]').click();
  assert.equal(await p.evaluate(()=>find(S.items,'i6').done),true);assert.match(await p.locator('header [role=status]').innerText(),/Quedan 13/);assert(await p.locator('.shop-body').evaluate(e=>e.scrollTop)>200,'no vuelve arriba');
  // Un cambio de la otra persona aparece sin salir
  await p.evaluate(()=>{S.items.push({id:'n',listId:curList().id,name:'Pan de Juanma',section:'Otros',units:1,done:false});render()});assert.match(await p.locator('.shop-body').innerText(),/Pan de Juanma/);
  // Destachar, salir y terminar
  await p.locator('.shop-row[data-id=i6]').click();assert.equal(await p.evaluate(()=>find(S.items,'i6').done),false);await p.locator('.shop-row[data-id=i5]').click();
  await p.locator('[data-act=shopModeClose]').click();assert.equal(await p.locator('.shop-mode').count(),0);assert.equal(await p.evaluate(()=>find(S.items,'i5').done),true);
  await p.locator('[data-act=shopMode]').click();await p.locator('[data-act=shopModeEnd]').click();assert.equal(await p.locator('.shop-mode').count(),0);await p.locator('.overlay').waitFor();
  assert.deepEqual(errors,[]);console.log('PASS: modo compra a pantalla completa, tachar con toda la fila, cambios al momento y terminar.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
