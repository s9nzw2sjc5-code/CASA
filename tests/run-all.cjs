// Corre todas las pruebas de tests/ y dice cuáles pasan y cuáles fallan.
// Uso: node tests/run-all.cjs            (desde la raíz del repositorio)
// - *.test.cjs: pruebas unitarias (node --test)
// - *.cjs: recorridos con Chromium (Playwright); Chromium en /usr/bin/chromium o CHROMIUM_PATH
// - con CASA_MOTOR=webkit, los mismos recorridos con el motor de Safari (hace falta el WebKit de Playwright)
// - test_*.py: lectores de precios de Mercadona y Lidl (unittest)
// Las herramientas manuales que necesitan fotos o referencias de fuera del repositorio
// no se corren aquí. receipt-sdk.cjs solo se corre si CASA_FIREBASE_TEST_SDK indica un SDK de Firebase.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),dir=__dirname;
const MANUAL=new Set(['product-photo-case.cjs','product-photo-quality.cjs','receipt-ocr-quality.cjs','run-all.cjs']);
const only=process.argv.slice(2);
// CASA_MOTOR=webkit: solo los recorridos, con el motor de Safari en vez de Chromium
const webkit=process.env.CASA_MOTOR==='webkit',motor=webkit?['-r',path.join(dir,'helpers','motor-safari.cjs')]:[];
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.cjs')&&!MANUAL.has(f)&&(!only.length||only.some(o=>f.includes(o)))&&(!webkit||fs.readFileSync(path.join(dir,f),'utf8').includes('chromium.launch'))).sort();
const results=[];
function run(name,cmd,args,timeout){
 const t0=Date.now(),r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',timeout,env:process.env,maxBuffer:64*1024*1024});
 const ok=r.status===0,secs=((Date.now()-t0)/1000).toFixed(1);
 results.push({name,ok});console.log(`${ok?'PASS':'FAIL'} ${name} (${secs} s)`);
 if(!ok)console.log(((r.stdout||'')+(r.stderr||'')+(r.error?String(r.error):'')).split('\n').slice(-40).join('\n'));
}
for(const f of files){
 if(f==='receipt-sdk.cjs'&&!process.env.CASA_FIREBASE_TEST_SDK){console.log('SKIP receipt-sdk.cjs (sin CASA_FIREBASE_TEST_SDK)');continue}
 if(f.endsWith('.test.cjs'))run(f,process.execPath,['--test',path.join('tests',f)],300000);
 else run(f,process.execPath,[...motor,path.join('tests',f)],600000);
}
if(!only.length&&!webkit)run('test_*.py','python3',['-m','unittest','discover','-s','tests','-p','test_*.py'],300000);
const bad=results.filter(r=>!r.ok);
console.log(`\n${results.length-bad.length} de ${results.length} pasan${bad.length?'. Fallan: '+bad.map(r=>r.name).join(', '):''}`);
process.exit(bad.length?1:0);
