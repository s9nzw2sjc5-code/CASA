// Nada se sale por la derecha: ventanas con «Más detalles», botones largos y tarjetas, en móvil pequeño y normal.
// Datos sintéticos; sin Firebase ni escrituras externas.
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
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
  for(const width of [320,390]){
   const p=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,serviceWorkers:'block'}),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('https://**/*',r=>r.abort());await p.goto(`http://127.0.0.1:${server.address().port}/casa/`,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>typeof loadMC==='function'&&typeof ACT!=='undefined');
   await p.evaluate(async()=>{
    await loadMC();S=fresh();ui.me='yo';const t=today(),P=MC.p.slice(100,104).map(prod);
    S.tasks=[{id:'a',title:'Poner lavadora',date:t,who:'yo',repeat:'none',notes:'',done:false}];
    S.items=P.map((x,i)=>({id:'i'+i,listId:'super',name:x.name,mid:x.id,units:1,price:x.price,section:'Otros',done:i===2}));
    S.pantry=[{id:'p1',name:'Yogures',n:2,u:'ud',exp:addDays(t,1),loc:'Nevera'},{id:'p2',name:P[0].name,mid:P[0].id,n:100,u:'g',loc:'Despensa'}];
    S.cook={...S.cook,homeTab:true,fav:[P[0].id,P[1].id]};S.contacts=[{id:'k1',name:'Fontanero',phone:'600000000'}];save();
   });
   const lista={view:'compras',ckTab:'lista',list:'super'},hab={...lista,ckTab:'hab'};
   const casos=[
    ['producto de la despensa',{view:'hoy'},['#app [data-act=ckPan]','=Editar datos del producto']],
    ['saltar hoy',{view:'hoy'},['#app [data-act=skipCleaningDay]']],
    ['tarjetas de productos',{view:'compras',ckTab:'productos',prodCat:'rec'},[]],
    ['secciones de productos',{view:'compras',ckTab:'productos',prodCat:null},[]],
    ['habituales',hab,[]],
    ['reposición',hab,['#app [data-act=habitSchedule]']],
    ['editar producto',lista,['#app [data-act=editItem]','=Más detalles']],
    ['editar teléfono',{view:'recordar'},['#app [data-home-contact]','=Editar teléfono','=Notas']],
    ['terminar la compra',lista,['#app [data-act=clearDone]']],
    ['tique pendiente',lista,['#app [data-act=clearDone]','=Subir foto o PDF']]
   ];
   for(const [name,state,clicks] of casos){
    await p.evaluate(state=>{document.querySelectorAll('.overlay').forEach(e=>e.remove());Object.assign(ui,state);render();document.querySelectorAll('#app details').forEach(d=>d.open=true)},state);
    for(const c of clicks){
     const ok=await p.evaluate(c=>{const e=c[0]==='='?[...[...document.querySelectorAll('.overlay')].pop().querySelectorAll('button,summary')].find(b=>b.textContent.includes(c.slice(1))):document.querySelector(c);e?.click();return !!e},c);
     assert(ok,`${name}: no aparece ${c}`);await p.waitForTimeout(60);
    }
    const over=await p.evaluate(()=>{const out=[];document.querySelectorAll('#app,.sheet').forEach(e=>{if(e.scrollWidth>e.clientWidth)out.push((e.id||e.className)+' '+e.scrollWidth+'>'+e.clientWidth)});
     document.querySelectorAll('.sheet .btn,.shop-go-row .btn').forEach(b=>{if(b.getClientRects().length&&b.scrollWidth>b.clientWidth+1)out.push('texto cortado: '+b.textContent.trim())});return out});
    assert.deepEqual(over,[],`${name} a ${width}px`);
   }
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('PASS: nada se sale por la derecha ni se cortan botones a 320 y 390.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
