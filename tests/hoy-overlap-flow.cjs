// Pantalla Hoy sin solapes: los botones «Elegir qué hago hoy» y «Hoy no puedo» quedan dentro de su recuadro
// y sin pisarse, «Añadir» no toca lo de debajo y el + se aparta al bajar por la lista (no tapa «Hecho»).
// Datos sintéticos; sin Firebase ni escrituras externas.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const root = path.resolve(__dirname, ".."),
    server = http.createServer((req, res) => {
      const u = new URL(req.url, "http://local"),
        file = path.resolve(root, "." + (u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname));
      if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
      if (u.pathname === "/casa/config.js") {
        res.setHeader("Content-Type", "application/javascript");
        return res.end("window.claude={use:async()=>null}");
      }
      fs.readFile(file, (e, data) => {
        res.setHeader("Content-Type", { ".html": "text/html", ".js": "application/javascript", ".json": "application/json" }[path.extname(file)] || "application/octet-stream");
        res.writeHead(e ? 404 : 200);
        res.end(e ? "" : data);
      });
    });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser;
  const errors = [];
  try {
    browser = await chromium.launch({ args: ["--no-sandbox"] });
    const p = await browser.newPage({ viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", serviceWorkers: "block" });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://**/*", (r) => r.abort());
    await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && typeof taskSheet === "function");
    await p.evaluate(() => {
      S = fresh(); const t = today(), base = { notes: "", done: false, who: "yo" };
      S.tasks = Array.from({ length: 6 }, (_, i) => ({ ...base, id: "t" + i, title: "Tarea de prueba " + i, date: t, repeat: "none" }));
      ui.view = "hoy"; ui.personFilter = "all"; save();
    });
    const box = (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
    const opts = await box("#app div.task-options");
    const btns = await p.evaluate(() => [...document.querySelectorAll("#app div.task-options>.btn")].map((b) => { const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }));
    assert.equal(btns.length, 2);
    for (const b of btns) {
      assert.ok(b.l >= opts.l + 4 && b.r <= opts.r - 4, "el botón cabe a lo ancho del recuadro");
      assert.ok(b.b <= opts.b - 6, "el botón no pisa el borde de abajo del recuadro");
    }
    const [a, c] = btns;
    assert.ok(a.b <= c.t || c.b <= a.t || a.r + 4 <= c.l, "los dos botones no se pisan");
    const quick = await box("#app .quick");
    const next = await p.evaluate(() => { const r = document.querySelector("#app .quick").nextElementSibling.getBoundingClientRect(); return r.top; });
    assert.ok(next - quick.b >= 8, "hay aire entre «Añadir» y lo de debajo");

    // El + se aparta al bajar y vuelve al subir o al volver arriba
    const away = () => p.evaluate(() => document.body.classList.contains("fab-away"));
    const scrollTo = async (y) => { await p.evaluate((v) => { document.querySelector("#app").scrollTop = v; }, y); await p.waitForTimeout(80); };
    assert.equal(await p.locator("#fab").isHidden(), false);
    await scrollTo(400); assert.equal(await away(), true);
    await scrollTo(250); assert.equal(await away(), false);
    await scrollTo(450); assert.equal(await away(), true);
    await scrollTo(0); assert.equal(await away(), false);

    assert.deepEqual(errors, []);
    console.log("hoy-overlap-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
