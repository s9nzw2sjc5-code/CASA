// Lo hecho hoy sale en Hoy igual que en Tareas → «Hechas hoy», también la limpieza que se repite y se marca
// «✓ Hecha» desde lo que se escribe en Hoy (antes se escondía porque ya tenía su próxima fecha).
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
      S = fresh(); const t = today(), base = { notes: "", done: false, who: "ambos" };
      S.tasks = [
        { ...base, id: "c1", title: "Cuartos de baño: Limpiar cuarto de baño entrada", date: addDays(t, 2), repeat: "weekly" },
        { ...base, id: "c2", title: "Limpiar cocina", date: t, repeat: "weekly" },
        { ...base, id: "c3", title: "Secadora: revisar la goma de la puerta", date: addDays(t, 5), repeat: "monthly" },
        { ...base, id: "o1", title: "Ibi", date: t, repeat: "none", own: true },
        { ...base, id: "o2", title: "Llamar al fontanero", date: t, repeat: "none", own: true },
      ];
      ui.view = "hoy"; ui.personFilter = "all"; save();
    });
    // Como María: escribe en Hoy y elige «✓ Hecha» en la parecida que propone
    for (const q of ["Limpiar cuarto de baño entrada", "Secadora revisar goma"]) {
      await p.fill("#qTask", q);
      await p.dispatchEvent("#qTask", "input");
      await p.locator('.tz-sug-box [data-sug="done"]').first().click();
    }
    await p.evaluate(() => { taskDoneToday("c2"); render(); });
    await p.evaluate(() => { const x = S.tasks.find((x) => x.id === "o1"); markTaskDone(x); save(); render(); });
    const hoy = await p.evaluate(() => [...document.querySelectorAll("#app .la-tile.is-done")].map((li) => li.textContent.replace(/\s+/g, " ")));
    assert.equal(hoy.length, 4, "las 4 hechas hoy salen en Hoy: " + JSON.stringify(hoy));
    assert.ok(hoy.some((s) => s.includes("Limpiar cuarto de baño entrada")), "la limpieza marcada desde Hoy sale en Hoy");
    assert.match(await p.locator("#app .la-ring").textContent(), /4\/5/);
    // Mismo número en Tareas → «Hechas hoy»
    await p.evaluate(() => { ui.view = "tareas"; ui.taskView = "hoy"; render(); });
    assert.match(await p.locator("#app .tz-done summary").textContent(), /Hechas hoy · 4/);
    // Y su fecha queda guardada en el historial
    assert.equal(await p.evaluate(() => S.tasks.find((x) => x.id === "c1").lastDone), await p.evaluate(() => today()));

    // IBI: «cada mes» desde el día fijado, hecho con 18 días de retraso → avisa y ofrece «Contar desde hoy»
    const ibi = await p.evaluate(() => {
      const t = today(), x = { id: "ibi", title: "Pagar IBI", notes: "", done: false, who: "ambos", own: true, repeat: "monthly", date: addDays(t, -18) };
      S.tasks.push(x); save(); ACT.toggleTask({ id: "ibi" });
      const msg = document.querySelector("#toast").textContent, soon = x.date;
      document.querySelector("#toast .toast-undo").click();
      return { msg, soon, after: x.date, expect: nextOcc(t, x) };
    });
    assert.match(ibi.msg, /Contar desde hoy/);
    assert.equal(ibi.after, ibi.expect, "con «Contar desde hoy» la próxima es dentro de un mes");
    assert.ok(ibi.after > ibi.soon);

    assert.deepEqual(errors, []);
    console.log("hoy-done-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
