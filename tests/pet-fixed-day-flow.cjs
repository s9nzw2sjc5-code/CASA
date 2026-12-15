// Ringo: un cuidado que se hace «siempre el día N» (filtro de la fuente el día 1) no se corre de día
// aunque se marque hecho unos días antes o después; sin la casilla sigue contando desde la última vez.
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
  await p.waitForFunction(()=>typeof petDue==='function'&&typeof render==='function');
  // Cálculo: día 1 de cada mes
  const due=await p.evaluate(()=>{const c=last=>petDue({every:1,unit:'m',mday:1,last});return [c('2026-11-15'),c('2026-11-01'),c('2026-11-28'),c('2026-12-03'),petDue({every:1,unit:'m',last:'2026-11-15'}),petDue({every:1,unit:'m',mday:31,last:'2027-01-31'}),petDue({every:3,unit:'m',mday:1,last:'2026-12-02'}),petDue({every:2,unit:'w',mday:1,last:'2026-12-02'})]});
  assert.deepEqual(due,['2026-12-01','2026-12-01','2027-01-01','2027-01-01','2026-12-15','2027-02-28','2027-03-01','2026-12-16']);
  // Ficha: marcar «Siempre el día 1» en un cuidado mensual que se hizo el 15
  await p.evaluate(()=>{ui.me='yo';S.pet=[{id:'f',name:'Cambiar el filtro de la fuente',kind:'otro',last:addDays(today(),-30),every:1,unit:'m',next:'',notes:'',log:[]}];ui.view='ringo';ui.ringoTab='care';render()});
  await p.locator('[data-act=editPet][data-id=f]').click();
  assert(await p.locator('#f_md').isVisible());
  await p.locator('#f_mdn').fill('1');await p.locator('#f_md').check();
  assert.match(await p.locator('#calcNext').innerText(),/Siempre el día 1 del mes/);
  await p.locator('.overlay [data-s=ok]').click();
  assert.equal(await p.evaluate(()=>S.pet[0].mday),1);
  // «Hecho» hoy: la próxima vez cae en un día 1
  await p.locator('[data-act=petDone][data-id=f]').click();
  const nd=await p.evaluate(()=>petDue(S.pet[0]));assert.equal(nd.slice(8),'01');assert(nd>await p.evaluate(()=>today()));
  // Con «Repetir cada» en semanas la casilla no se ofrece y no se guarda
  await p.locator('[data-act=editPet][data-id=f]').click();await p.locator('#f_u').selectOption('w');assert(!(await p.locator('#f_md').isVisible()));
  await p.locator('.overlay [data-s=ok]').click();assert.equal(await p.evaluate(()=>S.pet[0].mday),0);
  assert.deepEqual(errors,[]);console.log('PASS: Ringo care fixed day of month (filter on day 1) keeps its day when done early/late; weekly cares unaffected. No Firebase.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
