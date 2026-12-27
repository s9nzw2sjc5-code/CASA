// Al añadir a la cesta o cambiar unidades, las fotos ya cargadas siguen en pantalla y no se vuelven a pedir. Sin Firebase ni red.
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
  const png=fs.readFileSync(path.join(root,'casa/icons/icon-192.png'));let down=false,asked=0;
  await p.route('https://**/*',r=>{if(!r.request().url().includes('prod-mercadona'))return r.abort();asked++;return down?r.abort():r.fulfill({contentType:'image/png',headers:{'cache-control':'no-store'},body:png})});
  await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof loadMC==='function'&&typeof ACT!=='undefined');
  const show=(tab,q)=>p.evaluate(async([tab,q])=>{await loadMC();ui.view='compras';ui.ckTab=tab;ui.prodQ=q;ui.prodCat=null;render()},[tab,q]);
  const loaded=sel=>p.waitForFunction(sel=>{const i=[...document.querySelectorAll(sel+' img')];return i.length>0&&i.every(x=>x.complete&&x.naturalWidth)},sel);
  // Marca las fotos que hay, hace el cambio sin conexión para fotos y mira que siguen siendo las mismas y se ven
  const same=async(sel,act,name)=>{
   await loaded(sel);const n=await p.evaluate(sel=>{const i=[...document.querySelectorAll(sel+' img')];i.forEach(x=>x._seen=true);return i.length},sel);asked=0;down=true;await act();
   const after=await p.evaluate(sel=>[...document.querySelectorAll(sel+' img')].filter(x=>x._seen&&!x.hidden&&x.complete&&x.naturalWidth).length,sel);
   assert.equal(after,n,name+': siguen todas las fotos');await p.waitForTimeout(150);assert.equal(asked,0,name+': no se vuelven a pedir');down=false};
  await p.evaluate(async()=>{await loadMC();S=fresh();ui.me='yo';save()});
  await show('productos','leche');
  await same('#ckProductResults',()=>p.locator('.ck-add').first().click(),'añadir a la cesta');
  assert.equal(await p.evaluate(()=>S.items.length),1);
  await same('#ckProductResults',()=>p.locator('.ck-st.plus').first().click(),'sumar otro');
  // Escribiendo en el buscador, el cambio del otro móvil tampoco las borra
  await p.locator('#qProd').focus();await same('#ckProductResults',()=>p.evaluate(()=>render()),'con el buscador abierto');
  assert.equal(await p.locator('[data-act=nutri],.nutri-chip').count(),0);
  await p.locator('#qProd').blur();await p.evaluate(()=>{MC.p.filter((_,i)=>i%400===0).slice(0,5).forEach(x=>cartSet(prod(x),1));save()});await show('lista','');
  await same('#app',()=>p.locator('[data-act=itemStep][data-v="1"]').first().click(),'unidades en la lista');
  await p.locator('[data-act=shopMode]').click();await same('.shop-mode',()=>p.locator('.shop-row').first().click(),'tachar en Comprar');
  // Una foto que no se pudo cargar no deja un hueco: sale su dibujo y, al volver la conexión, se pide otra vez
  await p.evaluate(()=>shopModeClose());down=true;await p.evaluate(()=>{S.items=[];cartSet(prod(MC.p[700]),1);save()});
  const pic=p.locator('.ck-it img'),icon=p.locator('.ck-it .ck-ith0');await icon.waitFor();
  await p.evaluate(()=>render());await icon.waitFor();assert.equal(await pic.isVisible(),false);
  down=false;await p.evaluate(()=>render());await loaded('.ck-it');assert.equal(await icon.isVisible(),false);
  assert.deepEqual(errors,[]);console.log('PASS');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)});
