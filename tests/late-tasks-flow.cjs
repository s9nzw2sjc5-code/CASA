// Tareas atrasadas y tareas sueltas «de limpieza»: se ven en Hoy y en Tareas › Para hoy, y se pasan a hoy con un toque.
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
    await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && typeof taskSheet === "function");
    await p.evaluate(() => {
      S = fresh(); const t = today(), base = { notes: "", done: false, who: "yo" };
      S.tasks = [
        { ...base, id: "luz", title: "Pagar la luz", date: addDays(t, -3), repeat: "none" },
        { ...base, id: "seguro", title: "Llamar al seguro", date: addDays(t, -1), repeat: "none" },
        { ...base, id: "patio", title: "Barrer el patio", date: addDays(t, -4), repeat: "weekly", plan: "casa" },
      ];
      ui.view = "hoy"; ui.personFilter = "all"; save();
    });
    const app = () => p.locator("#app").innerText();

    // 1) Tarea suelta escrita en «Añadir tarea para hoy» con palabras de limpieza: sale en Para hoy (antes se escondía)
    for (const w of ["Limpiar el coche", "Recoger paquete en Correos"]) {
      await p.locator("#qTask").fill(w);
      await p.locator("#qTask").press("Enter");
    }
    const hoyPara = p.locator("#app .hsec", { hasText: "Para hoy" });
    assert.match(await hoyPara.innerText(), /Limpiar el coche[\s\S]*Recoger paquete en Correos|Recoger paquete en Correos[\s\S]*Limpiar el coche/);
    await p.evaluate(() => { ui.view = "tareas"; ui.taskMode = "tasks"; ui.taskView = "hoy"; render(); });
    const paraHoy = await p.locator(".tz-list").first().innerText();
    assert.match(paraHoy, /Limpiar el coche/);
    assert.match(paraHoy, /Recoger paquete en Correos/);
    // La limpieza que se repite sigue siendo sugerencia (no se mete sola en Para hoy)
    assert.doesNotMatch(paraHoy, /Barrer el patio/);

    // 2) Tareas › Para hoy: lo atrasado tiene botón «Hoy» y pasa a hoy
    await p.locator(".tz-row", { hasText: "Llamar al seguro" }).locator("[data-act=toToday]").click();
    assert.equal(await p.evaluate(() => find(S.tasks, "seguro").date), await p.evaluate(() => today()));

    // 3) Hoy: lo atrasado se ve y «Todas a hoy» lo pasa de una vez (la limpieza flexible no)
    await p.evaluate(() => { find(S.tasks, "seguro").date = addDays(today(), -2); ui.view = "hoy"; save(); });
    const late = p.locator("#app .hsec", { hasText: "De días anteriores" });
    assert.match(await late.innerText(), /Pagar la luz[\s\S]*Llamar al seguro/);
    await late.locator("[data-act=lateAllToday]").click();
    const dates = await p.evaluate(() => Object.fromEntries(S.tasks.map((x) => [x.id, x.date])));
    const t = await p.evaluate(() => today());
    assert.equal(dates.luz, t);
    assert.equal(dates.seguro, t);
    assert.notEqual(dates.patio, t, "la limpieza que se repite no se mueve");
    assert.equal(await p.locator("#app .hsec", { hasText: "De días anteriores" }).count(), 0);
    assert.match(await app(), /Pagar la luz/);

    assert.deepEqual(errors, []);
    console.log("late-tasks-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
