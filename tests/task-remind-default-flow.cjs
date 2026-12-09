// Ficha de tarea nueva: al marcar 🔔 la hora propuesta nunca está ya pasada, así que se puede guardar sin tocarla.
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
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", serviceWorkers: "block" });
    p.on("pageerror", (e) => errors.push(e.message));
    // Por la tarde: las 9:00 de hoy ya han pasado
    await p.clock.install({ time: new Date("2026-12-08T17:40:00+01:00") });
    await p.route("https://**/*", (r) => r.abort());
    await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && typeof taskSheet === "function");
    await p.evaluate(() => { S = fresh(); ui.view = "tareas"; save(); });

    // 1) Tarea nueva sin fecha: propone hoy a una hora futura y se guarda sin tocar nada más
    await p.evaluate(() => taskSheet(null));
    assert.equal(await p.locator("#f_rm_d").inputValue(), "2026-12-08");
    assert.equal(await p.locator("#f_rm_h").inputValue(), "19:00", "la próxima hora en punto con margen");
    await p.locator("#f_t").fill("Sacar la basura");
    await p.locator("#f_rm").check();
    await p.locator(".sheet [data-s=ok]").click();
    assert.equal(await p.locator(".overlay").count(), 0, "la ficha se cierra: la tarea se ha guardado");
    const t1 = await p.evaluate(() => S.tasks.find((x) => x.title === "Sacar la basura"));
    assert.ok(t1 && t1.remind && t1.remind.at === new Date("2026-12-08T19:00:00+01:00").getTime());

    // 2) Tarea con fecha futura: se respeta ese día a las 9:00
    await p.evaluate(() => taskSheet(null, "2026-12-10"));
    assert.equal(await p.locator("#f_rm_d").inputValue(), "2026-12-10");
    assert.equal(await p.locator("#f_rm_h").inputValue(), "09:00");
    await p.locator(".sheet [data-s=cancel]").click();

    // 3) Casi medianoche: pasa a mañana
    await p.clock.setSystemTime(new Date("2026-12-08T23:45:00+01:00"));
    await p.evaluate(() => taskSheet(null));
    assert.equal(await p.locator("#f_rm_d").inputValue(), "2026-12-09");
    assert.equal(await p.locator("#f_rm_h").inputValue(), "01:00");
    await p.locator(".sheet [data-s=cancel]").click();

    assert.deepEqual(errors, []);
    console.log("task-remind-default-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
