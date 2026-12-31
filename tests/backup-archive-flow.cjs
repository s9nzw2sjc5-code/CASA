// Exploratory audit of daily flows not covered by shopping/receipt suites.
// Synthetic data only; config is served locally without Firebase or external writes.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const root = path.resolve(__dirname, ".."),
    server = http.createServer((req, res) => {
      const u = new URL(req.url, "http://local"),
        file = path.resolve(
          root,
          "." +
            (u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname),
        );
      if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
      if (u.pathname === "/casa/config.js") {
        res.setHeader("Content-Type", "application/javascript");
        return res.end("window.claude={use:async()=>null}");
      }
      fs.readFile(file, (e, data) => {
        res.setHeader(
          "Content-Type",
          {
            ".html": "text/html",
            ".js": "application/javascript",
            ".json": "application/json",
            ".svg": "image/svg+xml",
            ".webmanifest": "application/manifest+json",
            ".png": "image/png",
            ".mjs": "application/javascript",
            ".wasm": "application/wasm",
          }[path.extname(file)] || "application/octet-stream",
        );
        res.writeHead(e ? 404 : 200);
        res.end(e ? "" : data);
      });
    });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser, p;
  const errors = [];
  try {
    browser = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "es-ES",
      timezoneId: "Europe/Madrid",
      serviceWorkers: "block",
    });await p.addInitScript(()=>{window.CASA_FOLDS_OPEN=true});
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() =>
      localStorage.setItem("casa-ai-key", "sk-ant-audit-legacy-placeholder"),
    );
    await p.route("https://**/*", (r) =>
      r.request().url().startsWith("https://prod-mercadona.imgix.net/")
        ? r.fulfill({
            contentType: "image/svg+xml",
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="100"><rect x="20" y="4" width="40" height="90" fill="green"/></svg>',
          })
        : r.abort(),
    );
    await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", {
      waitUntil: "domcontentloaded",
    });
    await p.waitForFunction(() => typeof ACT !== "undefined");
    assert.equal(
      await p.evaluate(() => localStorage.getItem("casa-ai-key")),
      null,
    );
    await p.evaluate(async () => {
      await loadMC();
      S = fresh(); ui.taskView = "todas"; // la vista completa de siempre (pestaña «Todas»)
      ui.view = "hoy";
      ui.me = "yo";
      save();
    });
    // Tareas se abre siempre en «Por zonas»: estas pruebas usan la vista completa («Todas»)
    const tab = async (name) => {
        // «Archivo» está dentro de Agenda (pestaña Calendario / Archivo)
        if (name === "recordar") { await p.locator('#tabs [data-v="semana"]').click(); await p.locator('#app .la-seg [data-v="recordar"]').click(); }
        else await p.locator('#tabs [data-v="' + name + '"]').click();
        if (name === "tareas") await p.locator('[data-act=taskView][data-v=todas]').click();
      },
      close = async () => {
        while (await p.locator(".overlay").count())
          await p.locator(".overlay").last().locator("[data-s=cancel]").click();
      },
      ok = () => p.locator(".overlay [data-s=ok]").last().click(),
      // Las copias de seguridad se abren desde el engranaje de Hoy
      openBackups = async () => {
        await tab("hoy");
        await p.locator("[data-act=ajustes]").click();
        await p.locator("[data-set=backups]").click();
      };
    const capture=await p.evaluate(async()=>{
      const photo=new File([new Uint8Array([1,2,3])],'ticket.jpg',{type:'image/jpeg'}),hash=await CasaDocumentFiles.digest(await photo.arrayBuffer());
      await ReceiptArchive.put(hash,photo);
      S.buys=[{id:'one',date:today(),store:'Tienda prueba',total:3,items:[],ticket:true,imageHash:hash},{id:'missing',date:today(),store:'Otro móvil',total:4,items:[],ticket:true,imageHash:'0'.repeat(64)}];
      S.tasks=[{id:'t',title:'Tarea sintética',date:today(),done:false}];save();
      window.claude.use=async key=>key==='downloads'?{save:async options=>{window.backupDownloaded={filename:options.filename,bytes:Array.from(new Uint8Array(await options.data.arrayBuffer())),type:options.mimeType}}}:null;
      return {hash,before:JSON.stringify(S)};
    });
    await openBackups();await p.locator('#bkFull').click();await p.waitForFunction(()=>document.querySelector('#bkFullStatus').textContent.includes('Copia parcial preparada'));
    assert.match(await p.locator('#bkMissing').innerText(),/Otro móvil/);assert.match(await p.locator('#bkSync').innerText(),/Guardado en este móvil/);
    await p.locator('#bkFullDownload').click();await p.waitForFunction(()=>window.backupDownloaded);const got=await p.evaluate(()=>window.backupDownloaded);
    assert.match(got.filename,/\.zip$/);assert.equal(got.type,'application/zip');assert.equal(Buffer.from(got.bytes).readUInt32LE(0),0x04034b50);assert.equal(await p.evaluate(()=>JSON.stringify(S)),capture.before);
    for(const id of ['bkNow','bkDown','bkImp','bkList'])assert.equal(await p.locator('#'+id).count(),1);
    assert.deepEqual(errors,[]);console.log('PASS: Ajustes → Copias → ZIP real, foto recuperada de IndexedDB, falta otro móvil, estado local explícito y datos intactos.');
  }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
