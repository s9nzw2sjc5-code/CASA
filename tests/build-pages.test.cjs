// La versión vive solo en casa/version.js y la publicación la reparte (sw.js y <script>)
// y genera la lista sin conexión con todos los archivos reales de casa/.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),casa=path.join(root,'casa');
const version=Number(fs.readFileSync(path.join(casa,'version.js'),'utf8').match(/CASA_VERSION\s*=\s*(\d+)/)[1]);

test('el código fuente no repite la versión ni la lista de archivos',()=>{
  const html=fs.readFileSync(path.join(casa,'index.html'),'utf8'),sw=fs.readFileSync(path.join(casa,'sw.js'),'utf8');
  assert.ok(Number.isInteger(version)&&version>0);
  assert.doesNotMatch(html,/<script[^>]+src="[^"]+\?v=/,'los <script> no llevan ?v= escrito a mano');
  assert.doesNotMatch(html,/APP_VERSION\s*=\s*\d/,'APP_VERSION sale de version.js');
  assert.match(sw,/\/\*BUILD:START\*\/[\s\S]*\/\*BUILD:END\*\//);
  assert.doesNotMatch(sw,/casa-v\d/,'sw.js no lleva un número de versión escrito');
  assert.doesNotMatch(sw,/\.js\?v=\d/,'sw.js no lleva una lista de scripts escrita');
});

test('la publicación pone la misma versión en todas partes y cachea todos los archivos',()=>{
  const out=fs.mkdtempSync(path.join(os.tmpdir(),'casa-site-'));
  try{
    execFileSync(process.execPath,[path.join(root,'tools','build-pages.mjs'),out],{stdio:'pipe'});
    const html=fs.readFileSync(path.join(out,'casa','index.html'),'utf8'),sw=fs.readFileSync(path.join(out,'casa','sw.js'),'utf8');
    assert.ok(!sw.includes('BUILD:START')&&!sw.includes('importScripts'));
    // Ejecuta el sw.js publicado y lee su versión y su lista
    const ctx={self:{location:{href:'https://example.com/CASA/casa/sw.js'},addEventListener(){}},URL};vm.createContext(ctx);
    vm.runInContext(sw+';this.__v={CACHE,SHELL};',ctx);
    const {CACHE,SHELL}=ctx.__v;
    assert.equal(CACHE,'casa-v'+version);
    // Cada <script> local lleva ?v=<versión> y está en la lista sin conexión
    const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]).filter(s=>!/^(?:[a-z]+:)?\/\//i.test(s));
    assert.ok(scripts.length>20);
    for(const s of scripts){assert.ok(s.endsWith('?v='+version),s);assert.ok(SHELL.includes(s),s+' falta en la lista sin conexión')}
    // Todos los .js de casa/ (también uno nuevo) están en la lista, y todo lo listado existe
    for(const f of fs.readdirSync(casa).filter(f=>f.endsWith('.js')&&f!=='sw.js'))assert.ok(SHELL.includes(f+'?v='+version),f);
    for(const s of SHELL.filter(s=>s!=='./'))assert.ok(fs.existsSync(path.join(out,'casa',s.replace(/\?.*$/,''))),s);
    for(const f of ['index.html','manifest.webmanifest','mercadona.json','lidl.json','icons/icon-192.png'])assert.ok(SHELL.includes(f),f);
    assert.ok(!SHELL.some(s=>/^(ocr|vendor)\/|firestore\.rules|sw\.js/.test(s)));
    // Se publica lo mismo que antes: raíz con la redirección y toda la carpeta casa/
    assert.ok(fs.existsSync(path.join(out,'index.html'))&&fs.existsSync(path.join(out,'.nojekyll'))&&fs.existsSync(path.join(out,'casa','ocr','worker.js')));
  }finally{fs.rmSync(out,{recursive:true,force:true})}
});
