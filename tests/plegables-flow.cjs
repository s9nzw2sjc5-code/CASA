// Apartados plegables (v209): lo de hoy abierto, el resto plegado con su número, y el móvil recuerda lo que abres.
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
    await p.route("https://**/*", (r) => r.abort());
    const url = "http://127.0.0.1:" + server.address().port + "/casa/";
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && typeof foldSec === "function");
    await p.evaluate(() => {
      S = fresh(); ui.me = "yo"; ui.folds = {}; const t = today(), T = (id, title, date, who) => ({ id, title, date, who, repeat: "none", notes: "", done: false, own: true });
      S.tasks = [T("a", "Poner lavadora", t, "yo"), T("b", "Sacar la basura", t, "juanma"), T("c", "Llamar al fontanero", addDays(t, -1), "yo"), T("d", "Revisar seguro", "", "yo")];
      ui.view = "hoy"; save(); render();
    });
    const open = (k) => p.evaluate((k) => document.querySelector(`details[data-fold="${k}"]`)?.open, k);
    assert.equal(await open("today"), true, "Para hoy abierto");
    assert.equal(await open("late"), false, "De días anteriores plegado");
    assert.equal(await open("nodate"), false, "Sin fecha plegado");
    const late = await p.locator('details[data-fold="late"] > summary').innerText();
    assert.match(late, /De días anteriores[\s\S]*Llamar al fontanero[\s\S]*1/, "plegado enseña el adelanto y el número");
    assert.equal(await p.locator("text=Poner lavadora").isVisible(), true, "lo tuyo se ve");
    assert.equal(await p.locator("text=Llamar al fontanero").first().isVisible(), true, "el adelanto se ve");
    await p.locator('details[data-fold="late"] > summary').click();
    await p.waitForTimeout(100);
    assert.equal(await p.locator('details[data-fold="late"] .row-title', { hasText: "Llamar al fontanero" }).isVisible(), true, "al abrir se ve la tarea");
    // Se recuerda en el móvil tras recargar
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof foldSec === "function");
    await p.evaluate(() => { const t = today(); S.tasks = [{ id: "c", title: "Llamar al fontanero", date: addDays(t, -1), who: "yo", repeat: "none", notes: "", done: false, own: true }]; ui.view = "hoy"; render(); });
    assert.equal(await open("late"), true, "se recuerda abierto");
    // Tareas y Agenda
    await p.evaluate(() => { const t = today(); S.tasks.push({ id: "e", title: "Comprar regalo", date: addDays(t, 2), who: "yo", repeat: "none", notes: "", done: false, own: true }); ui.view = "tareas"; render(); });
    assert.equal(await open("t-soon"), false, "Próximos días plegado");
    assert.equal(await open("t-plans"), false, "Cambio de planes plegado");
    await p.evaluate(() => { ui.view = "semana"; render(); });
    assert.equal(await open("a-month"), false, "mes plegado");
    assert.equal(await open("a-imp"), false, "fechas importantes plegadas");
    assert.equal(await p.locator("section.day").isVisible(), true, "el día se ve");
    assert.deepEqual(errors, []);
    console.log("OK plegables");
  } finally {
    await browser?.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
