// Orden de la app: cada cosa en un solo sitio (Hoy, Tareas, Compras, Agenda y Ringo) y los ajustes en el engranaje de Hoy.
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
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", serviceWorkers: "block" });await p.addInitScript(()=>{window.CASA_FOLDS_OPEN=true});
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://**/*", (r) => r.abort());
    const url = "http://127.0.0.1:" + server.address().port + "/casa/";
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && typeof settingsSheet === "function");
    await p.evaluate(() => {
      S = fresh();
      const t = today(), a = (n) => addDays(t, n), b = { notes: "", done: false, who: "ambos", repeat: "none" };
      S.tasks = [
        { ...b, id: "seguro", title: "Pagar el seguro", date: t },
        { ...b, id: "ayer", title: "Llamar al fontanero", date: a(-1) },
        { ...b, id: "bano", title: "Limpiar baño", date: a(-3), repeat: "weekly", plan: "casa", planKey: "bano-principal" },
      ];
      S.events = [{ id: "dentista", title: "Dentista", date: a(1), time: "17:00", repeat: "none" }];
      S.pet = [{ id: "pasti", name: "Pastilla", kind: "pastilla", last: a(-30), every: 30, unit: "d" }, { id: "collar", name: "Collar", kind: "collar", last: a(-28), every: 30, unit: "d" }];
      S.cook = { ...S.cook, planDays: PLAN_DAYS_V, budgetM: 300, keepPreference: { value: "conservar" } };
      ui.view = "hoy"; ui.me = "yo"; ui.personFilter = "all"; save();
    });
    const go = (v) => p.locator('#tabs [data-v="' + v + '"]').click(),
      segs = (s) => p.locator(s).allInnerTexts();

    // Barra: los cinco de siempre, con Ringo en su propio apartado
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#tabs [data-v]")].map((x) => x.dataset.v)), ["hoy", "tareas", "compras", "semana", "ringo"]);

    // Hoy: el contador incluye lo de ayer y coincide con el número de Tareas
    assert.match(await p.locator(".la-hero").innerText(), /2 tareas por hacer, 1 de ayer/);
    assert.equal(await p.locator("#tabs [data-v=tareas] .badge").innerText(), "2");
    // Ringo: lo de hoy, a la vista; lo de los próximos días, en «Pronto», sin repetirse
    assert.match(await p.locator(".hsec", { hasText: "Ringo hoy" }).innerText(), /Pastilla/);
    const soon = await p.locator("details.acuerdate").innerText();
    assert.match(soon, /Pronto[\s\S]*Dentista/);
    assert.match(soon, /Collar/);
    assert.doesNotMatch(soon, /Pastilla/);
    const hoy = await p.locator("#app").innerText();
    for (const t of ["Pagar el seguro", "Llamar al fontanero", "Dentista", "Pastilla", "Collar"]) assert.equal(hoy.split(t).length - 1, 1, t + " sale una sola vez en Hoy");
    // La limpieza que puede esperar, plegada al final
    assert.equal(await p.locator("details.sug-fold").evaluate((d) => d.open), false);

    // Desmarcar en Hoy una tarea que se repite la devuelve a su fecha (no la adelanta otra vuelta)
    await p.evaluate(() => { find(S.tasks, "bano").date = today(); save(); });
    await p.locator('.la-ck[data-id="bano"]').click();
    assert.notEqual(await p.evaluate(() => find(S.tasks, "bano").date), await p.evaluate(() => today()));
    await p.locator('.la-tile.is-done .la-ck[data-id="bano"]').click();
    assert.equal(await p.evaluate(() => find(S.tasks, "bano").date), await p.evaluate(() => today()));

    // Tocar un día de la semana abre ese día en Agenda
    const day = await p.locator(".la-week .la-day:not(.on)").first().getAttribute("data-day");
    await p.locator(".la-week .la-day:not(.on)").first().click();
    assert.equal(await p.evaluate(() => ui.view), "semana");
    assert.equal(await p.locator(`[data-act=calDay][data-v="${day}"]`).evaluate((b) => /\b(on|sel)\b/.test(b.className)), true, "el día tocado queda elegido");

    // Agenda: Calendario (con las fechas importantes) y Archivo
    assert.deepEqual((await segs("#app .la-seg button")).map((x) => x.replace(/^\W+/u, "").trim()), ["Calendario", "Archivo"]);
    assert.equal(await p.locator("[data-act=newImportant]").count(), 1);
    await p.locator('#app .la-seg [data-v="recordar"]').click();
    assert.equal(await p.locator("#app h1").innerText(), "Archivo");
    assert.equal(await p.locator(".imp-dates").count(), 0);

    // Tareas: dos pestañas, sin repetir el tiempo ni la lista de hoy
    await go("tareas");
    assert.deepEqual(await segs(".tz-seg button"), ["Por zonas", "Todas"]);
    assert.equal(await p.locator("#app .wx, #app .season").count(), 0);

    // Compras: Lista y Productos (con Novedades), Lidl, el botón de subir tique y el presupuesto del mes arriba; «En casa» no se ve
    await go("compras");
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".ck-tabs [data-v]")].map((x) => x.dataset.v)), ["lista", "productos", "lidl"]);
    assert.equal(await p.locator(".ck-tabs [data-act=ckTicket]").count(), 1);
    assert.equal(await p.locator("#app #qSec, #app #qQty").count(), 0, "un solo campo para añadir");
    await p.locator("[data-act=ckBudget]").click();
    assert.equal(await p.locator("#ckBudgetM").inputValue(), "300", "el presupuesto guardado sigue ahí");
    await p.locator(".overlay [data-s=cancel]").click();
    await p.locator('.ck-tabs [data-v="productos"]').click();
    await p.locator('.ck-cats [data-v="nov"]').waitFor();

    // Ajustes: todo en el engranaje de Hoy
    await go("hoy");
    await p.locator("[data-act=ajustes]").click();
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".overlay [data-set]")].map((x) => x.dataset.set)), ["avisosBell", "ckTab", "backups", "refreshApp"]);
    await p.locator("[data-set=ckTab]").click();
    assert.match(await p.locator("#app h1").innerText(), /Supermercados y precios/);
    assert.equal(await p.evaluate(() => S.cook.keepPreference.value), "conservar");

    // En pantallas estrechas y anchas, nada se sale
    for (const width of [320, 390]) {
      await p.setViewportSize({ width, height: 800 });
      for (const v of ["hoy", "tareas", "compras", "semana", "ringo"]) {
        await go(v);
        assert.equal(await p.evaluate(() => document.querySelector("#app").scrollWidth <= document.querySelector("#app").clientWidth + 1), true, v + " a " + width);
      }
    }

    // El aviso «Elige qué haces hoy» abre Hoy con las sugerencias desplegadas
    await p.evaluate(() => { find(S.tasks, "bano").date = addDays(today(), -3); save(); });
    await p.goto(url + "?open=elegir", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => document.querySelector(".sug-fold[open]"));

    assert.deepEqual(errors, []);
    console.log("orden-nuevo-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
