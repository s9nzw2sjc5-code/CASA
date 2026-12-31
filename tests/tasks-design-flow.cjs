// Tareas con el diseño «Para hoy · Por zonas · Todas» y la ficha de cada zona.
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
        res.setHeader("Content-Type", { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".png": "image/png" }[path.extname(file)] || "application/octet-stream");
        res.writeHead(e ? 404 : 200);
        res.end(e ? "" : data);
      });
    });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  let browser, p;
  const errors = [];
  try {
    browser = await chromium.launch({ args: ["--no-sandbox"] });
    p = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", serviceWorkers: "block" });await p.addInitScript(()=>{window.CASA_FOLDS_OPEN=true});
    // El WebKit de pruebas no trae avisos; el iPhone sí cuando Casa está instalada
    await p.addInitScript(() => { if (!window.PushManager) window.PushManager = class {}; if (!window.Notification) window.Notification = class { static requestPermission() { return Promise.resolve("denied"); } static get permission() { return "default"; } }; });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("https://**/*", (r) => r.abort());
    await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => typeof ACT !== "undefined" && ACT.housePlan);
    await p.evaluate(() => {
      S = fresh();
      const t = today(), a = (n) => addDays(t, n), base = { repeat: "none", notes: "", done: false, who: "yo" };
      S.tasks = [
        { ...base, id: "bano", title: "Baño principal: inodoro, lavabo, ducha y espejo", date: t, repeat: "weekly", plan: "casa", planKey: "bano-principal" },
        { ...base, id: "espejo", title: "Limpiar el espejo", date: a(-1), who: "juanma", assigned: "juanma" },
        { ...base, id: "fuente", title: "Limpiar la fuente de Ringo", date: t, urgent: true },
        { ...base, id: "luz", title: "Pagar la luz", date: t },
        { ...base, id: "cocina", title: "Cocina: encimera", date: a(-30), done: true, doneAt: t, plan: "casa", planKey: "cocina-semanal" },
        { ...base, id: "nevera", title: "Nevera: vaciar y limpiar por dentro", date: a(6 - ((new Date(t + "T12:00:00").getDay() + 6) % 7) + 3), plan: "casa", planKey: "nevera" },
        { ...base, id: "sinfecha", title: "Algo sin fecha", date: "" },
      ];
      S.cook = { planDays: 2 };
      ui.view = "tareas"; ui.taskMode = "tasks"; ui.taskView = undefined; ui.taskZone = null; ui.personFilter = "all";
      save();
    });

    // 1) Hoy: lo urgente arriba, lo fijo de hoy en baldosas, y, plegadas, las sugerencias de limpieza
    assert.equal(await p.locator(".tz-seg .on").innerText(), "Por zonas", "Tareas se abre en «Por zonas»");
    assert.deepEqual(await p.locator(".tz-seg button").allInnerTexts(), ["Por zonas", "Todas"]);
    await p.locator('#tabs [data-v="hoy"]').click();
    const tiles = () => p.evaluate(() => [...document.querySelectorAll("#app .la-tile:not(.is-done) .la-tile-main b")].map((x) => x.textContent));
    assert.match(await p.locator(".hsec.imp").first().innerText(), /Limpiar la fuente de Ringo/);
    assert.deepEqual(await tiles(), ["Baño principal: inodoro, lavabo, ducha y espejo", "Pagar la luz"]);
    // La lista compacta ordena las mismas tareas en una sola columna, con áreas táctiles amplias.
    for (const width of [390,320]) {
      await p.setViewportSize({width,height:844});
      const layout=await p.evaluate(()=>{const rows=[...document.querySelectorAll('#app .la-tiles > .la-tile:not(.is-done)')],rects=rows.map(r=>r.getBoundingClientRect());return {order:rows.map(r=>r.querySelector('.la-tile-main b').textContent),stacked:rects.every((r,i)=>i===0||r.top>=rects[i-1].bottom-1),fits:rows.every(r=>r.scrollWidth<=r.clientWidth+1),touch:rows.every(r=>[...r.querySelectorAll('.la-ck,.tomorrow-ic')].every(b=>b.getBoundingClientRect().height>=44&&b.getBoundingClientRect().width>=44))}});
      assert.deepEqual(layout.order,["Baño principal: inodoro, lavabo, ducha y espejo", "Pagar la luz"]);assert(layout.stacked&&layout.fits&&layout.touch, 'lista compacta usable a '+width);
    }
    await p.setViewportSize({width:390,height:844});
    assert.match(await p.locator("#app .la-ring").innerText(), /1\/4/);
    assert.match(await p.locator("#app .la-tile", { hasText: "Baño principal" }).innerText(), /Baños[\s\S]*20 min/);
    assert.equal(await p.locator("#app .hsec", { hasText: "De días anteriores" }).count(), 0, "la limpieza atrasada no se amontona: queda en las sugerencias");
    assert.equal(await p.locator("details.sug-fold").evaluate((d) => d.open), false, "plegadas de entrada");
    await p.locator("details.sug-fold > summary").click();
    assert.match(await p.locator(".tz-sug-row", { hasText: "Limpiar el espejo" }).innerText(), /Baños[\s\S]*Tocaba hace 1 día/);
    await p.locator("details.sug-fold > summary").click();
    assert.equal(await p.locator("#app .la-tile.is-done").count(), 1);
    // Marcar y desmarcar desde aquí
    await p.locator('.la-tile [data-act=toggleTask][data-id="luz"]').click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "luz").done), true);
    assert.match(await p.locator("#app .la-ring").innerText(), /2\/4/);
    await p.locator('.la-tile.is-done [data-act=toggleTask][data-id="luz"]').click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "luz").done), false, "se desmarca desde Hoy");
    // Tocar el nombre abre la ficha de siempre
    await p.locator('.la-tile-main[data-id="luz"]').click();
    assert.equal(await p.locator("#f_t").inputValue(), "Pagar la luz");
    await p.locator(".overlay [data-s=cancel]").last().click();

    await p.locator('#tabs [data-v="tareas"]').click();
    // 2) Por zonas: baldosas con lo pendiente y hecho de esta semana (en su etiqueta accesible; el texto pequeño enseña qué toca), y lo próximo
    await p.locator('[data-act=taskView][data-v=zonas]').click();
    const zones = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".tz-zone")].map((z) => [z.querySelector("b").textContent, z.getAttribute("aria-label").slice(z.querySelector("b").textContent.length + 2)])));
    assert.equal(zones["Baños"], "2 pendientes");
    assert.equal(zones["Cocina"], "Al día");
    assert.equal(zones["Ringo"], "1 pendiente");
    assert.equal(zones["Otras tareas"], "1 pendiente");
    // Arriba, lo que tiene algo pendiente; abajo y en pequeño, lo que está al día
    assert(await p.locator('.zt-grid:not(.ok) .tz-zone[data-v="banos"]').count() === 1 && await p.locator('.zt-grid.ok .tz-zone[data-v="cocina"]').count() === 1);
    // Con las 11 zonas pendientes caben todas sin bajar en un móvil normal, y en uno estrecho no se parte ninguna palabra
    const size = p.viewportSize(), fit = await p.evaluate(() => { window.keepZ = S.tasks; S.tasks = TASK_ZONES.map((z) => ({ id: "z" + z.id, title: "Algo", tzZone: z.id, date: today(), repeat: "weekly", notes: "", done: false })); render(); return document.querySelectorAll(".zt").length; });
    assert.equal(fit, 11);
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.evaluate(() => document.querySelector(".zt-grid").getBoundingClientRect().bottom < document.querySelector("#tabs").getBoundingClientRect().top), "las 11 a la vista");
    await p.setViewportSize({ width: 320, height: 640 });
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".zt b")].filter((b) => { const s = document.createElement("span"); s.style.cssText = "position:absolute;white-space:nowrap;font:" + getComputedStyle(b).font; document.body.append(s); const w = b.clientWidth, bad = b.textContent.split(" ").some((x) => { s.textContent = x; return s.offsetWidth > w + 1; }); s.remove(); return bad; }).map((b) => b.textContent)), []);
    await p.setViewportSize(size); await p.evaluate(() => { S.tasks = keepZ; render(); });
    assert.match(await p.locator(".tz-soon").innerText(), /Nevera/);

    // 3) Ficha de una zona: progreso, lista, el mismo «Reorganizar» de siempre (sin «Continuar otro día») y volver
    await p.locator('.tz-zone[data-v="banos"]').click();
    assert.match(await p.locator(".tz-ptitle").innerText(), /Baños/);
    assert.match(await p.locator(".tz-page .tz-count").innerText(), /Esta semana · 0 de 2 hechas/);
    await p.locator('.tz-page [data-act=toggleTask][data-id="bano"]').click();
    assert.match(await p.locator(".tz-page .tz-count").innerText(), /Esta semana · 1 de 2 hechas/);
    assert.equal(await p.locator("[data-act=taskZoneLater]").count(), 0, "sin «Continuar otro día»");
    assert.equal(await p.locator(".tz-page [data-act=taskPriority]").count(), 1);
    await p.locator(".tz-back").click();
    assert.equal(await p.locator(".tz-zones").count(), 1);

    // 4) Sin menús: «¿Cambio de planes?» con botones directos y enlace a Plan y rutinas (sin Personas)
    assert.equal(await p.locator("[data-act=taskOrganize]").count(), 0);
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll(".tz-tools .tz-org b")].map((b) => b.textContent).filter((t) => t !== "Repartir lo atrasado")), ["Me voy unos días"]);
    await p.locator('[data-act=taskView][data-v=todas]').click();
    await p.locator("#app [data-act=reorgStart]").click();
    assert.equal(await p.locator(".reorg").count(), 1);
    await p.locator("[data-act=reorgStart]").click();
    await p.locator('#app .tz-tools [data-act=taskMode][data-v=routines]').click();
    assert.match(await p.locator("#app h1").first().innerText(), /Plan y rutinas/);
    assert.equal(await p.locator("#app [data-act=housePlan]").count(), 1);
    await p.locator('[data-act=taskMode][data-v=tasks]').click();

    // 5) Todas: la vista de siempre, con Sin fecha y el calendario de temporada
    await p.locator('[data-act=taskView][data-v=todas]').click();
    // Pasar a mañana: solo el icono; sin quién se encarga
    const tm = p.locator('[data-act=toTomorrow][data-id="luz"]');
    assert.equal(await tm.innerText(), "⏭️");
    assert.equal(await tm.getAttribute("title"), "Pasar a mañana");
    assert.equal(await p.locator("#app .task-row .who").count(), 1, "solo la asignada a mano");
    assert.ok(await p.evaluate(() => [...document.querySelectorAll("#app h2")].some((h) => h.textContent === "Sin fecha")));
    assert.equal(await p.locator("#qNoDate").count(), 1);

    // Filtro de persona: se aplica en Todas
    await p.locator("[data-act=taskFilters]").click(); await p.locator("#taskPerson").selectOption("juanma"); await p.locator(".overlay [data-s=ok]").last().click();
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#app .task-row .row-title")].map((x) => x.textContent)), ["Limpiar el espejo"]);
    await p.evaluate(() => { ui.personFilter = "all"; render(); });
    for (const w of [390, 320]) {
      await p.setViewportSize({ width: w, height: 800 });
      for (const v of ["zonas", "todas"]) { await p.evaluate((v) => { ui.taskView = v; ui.taskZone = null; render(); }, v); assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth + 2), true, v + " a " + w); }
    }
    if (process.env.SHOT) { await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { ui.taskView = "zonas"; render(); }); await p.screenshot({ path: process.env.SHOT }); }

    // Modo oscuro: listas y opciones con fondo oscuro (texto claro legible) en Tareas y en Hoy; ⏭️ sin círculo
    await p.emulateMedia({ colorScheme: "dark" });
    for (const [view, tv] of [["tareas", "zonas"], ["tareas", "todas"], ["hoy", "zonas"]]) {
      await p.evaluate(([v, tv]) => { ui.view = v; ui.taskView = tv; ui.taskZone = null; render(); document.querySelectorAll("#app details").forEach((d) => (d.open = true)); }, [view, tv]);
      const bad = await p.evaluate(() => [...document.querySelectorAll("#app .list, #app .task-options, #app .tz-zone, #app .tz-organize")].filter((el) => {
        const m = getComputedStyle(el).backgroundColor.match(/\d+/g).map(Number); return m[0] > 200 && m[1] > 200 && m[2] > 200;
      }).map((el) => el.className));
      assert.deepEqual(bad, [], `${view}/${tv}: nada blanco en modo oscuro`);
    }
    assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector("#app .tomorrow-ic")).backgroundColor), "rgba(0, 0, 0, 0)", "⏭️ solo el icono");
    await p.emulateMedia({ colorScheme: "light" });

    // Datos de versiones antiguas (fechas en otro formato, campos que faltan): ninguna vista falla
    const odd = await p.evaluate(() => {
      const t = today();
      S.tasks.push({ id: "o1", title: "Fecha número", date: 1731900000000 }, { id: "o2", title: null, date: addDays(t, -2) }, { id: "o3", title: "Hecha sin fecha", done: true, doneAt: Date.now() }, { id: "o4", title: "Plan raro", plan: "casa", planKey: 5, date: t });
      const bad = [];
      ui.view = "tareas"; ui.taskMode = "tasks";
      for (const tv of ["zonas", "todas"]) { ui.taskView = tv; ui.taskZone = null; render(); if (document.querySelector(".tz-error")) bad.push(tv); }
      for (const z of TASK_ZONES) { ui.taskZone = z.id; render(); if (!document.querySelector(".tz-page")) bad.push(z.id); }
      ui.taskZone = null; S.tasks = S.tasks.filter((x) => !/^o\d$/.test(x.id)); render();
      return bad;
    });
    assert.deepEqual(odd, [], "vistas que fallan con datos antiguos");
    // Y si algo fallara, Tareas no se queda en blanco: enseña la vista completa y el detalle
    await p.evaluate(() => { window._z = vTaskZonePage; vTaskZonePage = () => { throw Error("prueba"); }; ui.view = "tareas"; ui.taskZone = "banos"; render(); });
    assert.match(await p.locator(".tz-error").innerText(), /Te enseño todas las tareas\. Detalle: prueba/);
    assert.ok(await p.locator("#qNoDate").count());
    await p.evaluate(() => { vTaskZonePage = window._z; ui.taskZone = null; render(); });

    // Fecha antigua guardada como número + modo «rutinas» recordado: la pestaña Tareas se abre y se marca
    await p.evaluate(() => { S.tasks.push({ id: "num", title: "Fecha antigua", date: new Date(today() + "T10:00:00").getTime(), repeat: "weekly", done: false }); ui.taskMode = "routines"; ui.cleaningView = "frequency"; ui.view = "hoy"; save(); });
    await p.waitForFunction(() => S.tasks.find((t) => t.id === "num").date === today());
    assert.match(await p.locator("#toast").innerText(), /Arregladas las fechas antiguas de 1 tarea \(hay copia de seguridad\)/);
    for (const cv of ["frequency", "zone", "all", "today"]) {
      await p.evaluate((cv) => { ui.cleaningView = cv; ui.view = "hoy"; render(); }, cv);
      await p.locator('#tabs [data-v="tareas"]').click();
      assert.equal(await p.evaluate(() => document.body.dataset.view), "tareas", cv);
      assert.match(await p.locator("#tabs .tab.on").innerText(), /Tareas/, cv);
    }
    // Sin poder guardar el arreglo (solo lectura), tampoco se bloquea: rutinas, Reorganizar y las pestañas nuevas
    await p.evaluate(() => { S.tasks.find((t) => t.id === "num").date = 1731900000000; syncState = "ro"; ui.view = "hoy"; render(); });
    for (const setup of [() => { ui.taskMode = "routines"; ui.cleaningView = "frequency"; }, () => { ui.taskMode = "tasks"; reorgSel = new Set(); }, () => { ui.taskMode = "tasks"; reorgSel = null; ui.taskView = "zonas"; }]) {
      await p.evaluate(`(${setup})(); ui.view = "hoy"; render();`);
      await p.locator('#tabs [data-v="tareas"]').click();
      assert.equal(await p.evaluate(() => document.body.dataset.view), "tareas");
      assert.ok(await p.locator("#app h1").count());
    }
    await p.evaluate(() => { syncState = "local"; reorgSel = null; ui.taskMode = "tasks"; S.tasks = S.tasks.filter((t) => t.id !== "num"); save(); });

    // Rutinas de limpieza con las zonas del plan guardadas como {chosen, known} (lo que guarda el plan): sin error
    await p.evaluate(() => { S.cook = { ...S.cook, housePlanZones: { chosen: ["cocina", "banoPrincipal"], known: CasaHousePlan.ZONES.map((z) => z[0]) } }; ui.view = "tareas"; ui.taskMode = "tasks"; ui.taskView = "todas"; render(); });
    await p.evaluate(() => ACT.taskMode({ v: "routines" }));
    for (const cv of ["today", "frequency", "zone", "all"]) {
      await p.evaluate((cv) => { ui.cleaningView = cv; render(); }, cv);
      assert.equal(await p.locator(".tz-error").count(), 0, "rutinas " + cv + " sin error");
      assert.match(await p.locator("#app h1").first().innerText(), /Plan y rutinas/);
    }
    await p.evaluate(() => { ui.taskMode = "tasks"; render(); });

    // Al salir de Tareas y volver, siempre «Por zonas» (aunque estuviera en una zona, Por zonas, Todas o Rutinas)
    for (const setup of ['ui.taskView = "zonas"; ui.taskZone = "banos";', 'ui.taskView = "zonas"; ui.taskZone = null;', 'ui.taskView = "todas";', 'ui.taskMode = "routines";']) {
      await p.evaluate(`ui.view = "tareas"; ui.taskMode = "tasks"; reorgSel = null; ${setup} render();`);
      await p.locator('#tabs [data-v="hoy"]').click();
      await p.locator('#tabs [data-v="tareas"]').click();
      assert.equal(await p.locator(".tz-seg .on").innerText(), "Por zonas", setup);
      assert.equal(await p.locator(".tz-page").count(), 0, setup);
    }
    // Dentro de Tareas sí se mantiene al cambiar entre sus pestañas
    await p.locator('[data-act=taskView][data-v=todas]').click();
    await p.locator('#tabs [data-v="tareas"]').click();
    assert.equal(await p.locator(".tz-seg .on").innerText(), "Todas");

    // Ficha: 📅 solo icono y ⏭️ para pasar a mañana al momento (con deshacer); en lo urgente no se pospone
    await p.evaluate(() => { S.tasks.push({ id: "tm", title: "Pasar a mañana", date: today(), repeat: "none", done: false }, { id: "tmu", title: "Urgente", date: today(), repeat: "none", urgent: true, done: false }); save(); ui.view = "tareas"; ui.taskView = "zonas"; render(); taskSheet(S.tasks.find((t) => t.id === "tm")); });
    assert.equal((await p.locator(".overlay .imp-check").innerText()).trim(), "⭐");
    // ❗ y 📅 son solo el icono (sin casilla cuadrada) y se resaltan al activarlos
    for (const id of ["f_u", "f_imp"]) assert.equal(await p.locator("#" + id).evaluate((el) => getComputedStyle(el).opacity), "0", id + " sin casilla visible");
    await p.locator(".overlay .imp-check").click();
    assert.equal(await p.locator("#f_imp").isChecked(), true);
    assert.equal(await p.locator(".overlay .imp-check.on").count(), 1, "resaltado");
    await p.locator(".overlay .imp-check").click();
    await p.locator(".overlay [data-ts-tomorrow]").click();
    assert.equal(await p.locator(".overlay").count(), 0);
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "tm").date), await p.evaluate(() => addDays(today(), 1)));
    await p.locator(".toast-undo").click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "tm").date), await p.evaluate(() => today()));
    await p.evaluate(() => taskSheet(S.tasks.find((t) => t.id === "tmu")));
    await p.locator(".overlay [data-ts-tomorrow]").click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "tmu").date), await p.evaluate(() => today()), "lo urgente no se pospone");
    await p.locator(".overlay [data-s=cancel]").click();
    await p.evaluate(() => { taskSheet(null, today()); });
    assert.equal(await p.locator(".overlay [data-ts-tomorrow]").count(), 0, "en una tarea nueva no hace falta");
    await p.locator(".overlay [data-s=cancel]").click();
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !["tm", "tmu"].includes(t.id)); save(); });

    // Hoy: lo atrasado se ve en «De días anteriores» y se puede pasar a hoy desde ahí
    await p.evaluate(() => { S.tasks.push({ id: "late1", title: "Tarea atrasada de prueba", date: addDays(today(), -3), repeat: "none", done: false }); save(); ui.view = "hoy"; render(); });
    const lateSec = p.locator("#app .hsec", { hasText: "De días anteriores" });
    assert.match(await lateSec.innerText(), /Tarea atrasada de prueba/);
    await lateSec.locator(".row", { hasText: "Tarea atrasada de prueba" }).locator("[data-act=toToday]").click();
    assert.equal(await p.evaluate(() => find(S.tasks, "late1").date), await p.evaluate(() => today()));
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => t.id !== "late1"); save(); });

    // Al añadir una tarea salen las parecidas: «Hecha hoy», «A su rutina» o «Añadir aparte»
    await p.evaluate(() => {
      const t = today(), a = (n) => addDays(t, n);
      S.tasks.push({ id: "sb1", title: "Barrer entrada", date: a(2), repeat: "weekly", who: "yo", notes: "", done: false }, { id: "sb2", title: "Limpiar baño grande", date: a(3), repeat: "weekly", who: "yo", notes: "", done: false });
      S.routines = [CasaCleaningLinks.link(S, null, "rsb", "Limpieza semanal", ["sb2"], 1)];
      save(); ui.view = "hoy"; render();
    });
    await p.locator("#qTask").fill("barrer");
    await p.locator("#qTask").dispatchEvent("input");
    assert.match(await p.locator(".tz-sug").innerText(), /¿Es alguna de estas\?[\s\S]*Barrer entrada/);
    await p.locator('.tz-sug [data-sug="done"][data-id="sb1"]').click();
    const sb1 = await p.evaluate(() => S.tasks.find((t) => t.id === "sb1"));
    assert.equal(sb1.lastDone, await p.evaluate(() => today()), "queda reflejada hoy");
    assert.ok(sb1.date > (await p.evaluate(() => addDays(today(), 2))), "la siguiente, después de la que tocaba");
    assert.equal(await p.locator(".tz-sug").count(), 0);
    assert.equal(await p.evaluate(() => S.tasks.filter((t) => /barrer/i.test(t.title)).length), 1, "no se duplica");
    assert.match(await p.locator("#app .la-tile.is-done", { hasText: "Barrer entrada" }).innerText(), /Hecha/);
    // A su rutina: la nueva entra en la rutina de la parecida, con su misma repetición
    await p.evaluate(() => { ui.view = "hoy"; render(); });
    await p.locator("#qTask").fill("Limpiar baño pequeño");
    await p.locator("#qTask").dispatchEvent("input");
    await p.locator('.tz-sug [data-sug="routine"][data-id="sb2"]').click();
    const rt = await p.evaluate(() => { const r = S.routines.find((r) => r.id === "rsb"), n = S.tasks.find((t) => t.title === "Limpiar baño pequeño"); return [r.taskIds.includes(n.id), n.repeat, n.date === today()]; });
    assert.deepEqual(rt, [true, "weekly", true]);
    // Aparte: como siempre
    await p.locator("#qTask").fill("Limpiar baño de arriba");
    await p.locator("#qTask").dispatchEvent("input");
    await p.locator(".tz-sug [data-sug=apart]").click();
    assert.equal(await p.evaluate(() => S.tasks.some((t) => t.title === "Limpiar baño de arriba" && t.date === today())), true);
    // También en la ficha de tarea nueva (+)
    await p.evaluate(() => taskSheet(null, today()));
    await p.locator("#f_t").fill("barrer la entrada");
    await p.locator("#f_t").dispatchEvent("input");
    assert.match(await p.locator(".overlay .tz-sug").innerText(), /Barrer entrada/);
    await p.locator(".overlay [data-s=cancel]").click();
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !/^sb|baño pequeño|baño de arriba/i.test(t.id + " " + t.title)); S.routines = []; save(); });

    // «fregar todo el salón»: se reconoce por la zona (salón) y propone la rutina que tiene tareas del salón
    await p.evaluate(() => {
      const t = today(), a = (n) => addDays(t, n);
      S.tasks.push({ id: "sl1", title: "Salón: aspirar el sofá y bajo los muebles", date: a(1), repeat: "weekly", who: "yo", notes: "", done: false, plan: "casa", planKey: "salon" }, { id: "sl2", title: "Cocina: encimera", date: a(2), repeat: "weekly", who: "yo", notes: "", done: false, plan: "casa", planKey: "cocina-semanal" });
      S.routines = [CasaCleaningLinks.link(S, null, "rsl", "Limpieza semanal", ["sl1", "sl2"], 1)];
      save(); ui.view = "hoy"; render();
    });
    await p.locator("#qTask").fill("fregar todo el salón");
    await p.locator("#qTask").dispatchEvent("input");
    const sugTxt = await p.locator(".tz-sug").innerText();
    assert.match(sugTxt, /Rutinas de limpieza[\s\S]*Limpieza semanal/);
    assert.match(sugTxt, /Salón: aspirar el sofá/);
    assert.doesNotMatch(sugTxt, /Cocina: encimera/);
    await p.locator('.tz-sug [data-sug="toRoutine"][data-id="rsl"]').click();
    const nr = await p.evaluate(() => { const r = S.routines.find((r) => r.id === "rsl"), n = S.tasks.find((t) => t.title === "fregar todo el salón"); return n && [r.taskIds.includes(n.id), n.repeat, n.date === today()]; });
    assert.deepEqual(nr, [true, "weekly", true], "entra en la rutina, cada semana, desde hoy");
    assert.match(await p.locator("#toast").innerText(), /Añadida a la rutina «Limpieza semanal»/);
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !/^sl/.test(t.id) && t.title !== "fregar todo el salón"); S.routines = []; save(); });

    // «Vincular a» en la ficha: elegir una zona mete la tarea en la rutina de esa zona (Por zonas)
    await p.evaluate(() => { S.tasks.push({ id: "vz", title: "fregar todo", date: today(), repeat: "none", who: "yo", notes: "", done: false }); save(); ui.view = "hoy"; ui.taskZone = null; render(); });
    assert.match(await p.locator('.la-tile:has([data-id="vz"])').innerText(), /Toda la casa/);
    await p.locator('.la-tile-main[data-id="vz"]').click();
    assert.match(await p.locator("#f_zone option").first().innerText(), /Automático · Toda la casa/);
    await p.locator("#f_zone").selectOption("salon");
    await p.locator(".overlay [data-s=ok]").click();
    assert.match(await p.locator("#toast").innerText(), /vinculada a Salón y entrada/);
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "vz").tzZone), "salon");
    await p.locator('#tabs [data-v="tareas"]').click();
    await p.locator('.tz-zone[data-v="salon"]').click();
    assert.match(await p.locator(".tz-page").innerText(), /fregar todo/);
    // Volver a «Automático» la quita de esa zona
    await p.locator('.tz-page .tz-main[data-id="vz"]').click();
    await p.locator("#f_zone").selectOption("");
    await p.locator(".overlay [data-s=ok]").click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "vz").tzZone), "");
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => t.id !== "vz"); ui.taskZone = null; save(); });

    // Marcar sin querer una tarea que se repite: «Deshacer» en el aviso y se puede desmarcar en Hoy
    await p.evaluate(() => { S.tasks.push({ id: "rep1", title: "Repetida de prueba", date: today(), repeat: "weekly", who: "yo", notes: "", done: false }); save(); ui.view = "hoy"; ui.taskZone = null; render(); });
    const orig = await p.evaluate(() => JSON.stringify(S.tasks.find((t) => t.id === "rep1")));
    await p.locator('.la-tile [data-act=toggleTask][data-id="rep1"]').first().click();
    assert.match(await p.locator("#toast").innerText(), /Hecha\. Próxima/);
    await p.locator(".toast-undo").click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "rep1").date), await p.evaluate(() => today()), "Deshacer en el aviso");
    await p.locator('.la-tile [data-act=toggleTask][data-id="rep1"]').first().click();
    await p.evaluate(() => { document.querySelector("#toast").classList.remove("show"); });
    await p.locator('.la-tile.is-done .la-ck[data-id="rep1"]').click();
    const back = await p.evaluate(() => S.tasks.find((t) => t.id === "rep1"));
    assert.equal(back.date, await p.evaluate(() => today()), "desmarcada desde Hoy");
    assert.equal(back.undoPrev, undefined);
    assert.equal(await p.evaluate(() => S.tasks.filter((t) => t.title === "Repetida de prueba").length), 1, "sin duplicar");
    // Añadir a una rutina una tarea que ya existe suelta con el mismo nombre: se usa esa, no se crea otra
    await p.evaluate(() => {
      S.tasks.push({ id: "sl1b", title: "Salón: aspirar el sofá", date: addDays(today(), 1), repeat: "weekly", who: "yo", notes: "", done: false }, { id: "loose", title: "fregar todo el salón", date: today(), repeat: "none", who: "yo", notes: "", done: false });
      S.routines = [CasaCleaningLinks.link(S, null, "rsl2", "Limpieza semanal", ["sl1b"], 1)]; save(); ui.view = "hoy"; render();
    });
    await p.locator("#qTask").fill("fregar todo el salón");
    await p.locator("#qTask").dispatchEvent("input");
    await p.locator('.tz-sug [data-sug="toRoutine"][data-id="rsl2"]').click();
    assert.deepEqual(await p.evaluate(() => [S.tasks.filter((t) => t.title === "fregar todo el salón").length, S.routines[0].taskIds.includes("loose"), S.tasks.find((t) => t.id === "loose").repeat]), [1, true, "weekly"]);
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !["rep1", "sl1b", "loose"].includes(t.id)); S.routines = []; save(); });

    // ↕ Reorganizar → ⚡ Repartir lo atrasado: reparte lo acumulado sin pasar del tiempo de cada día; importantes primero; urgentes se quedan
    await p.evaluate(() => {
      const t = today(), a = (n) => addDays(t, n), base = { who: "yo", notes: "", done: false, repeat: "weekly" };
      const keys = ["cocina-semanal", "bano-principal", "dormitorio", "salon", "escaleras", "lavadero", "doblar-1", "entrada", "patio", "nevera", "horno"];
      keys.forEach((k, i) => S.tasks.push({ ...base, id: "pr" + i, title: "Acumulada " + i, date: a(-1 - (i % 4)), plan: "casa", planKey: k }));
      S.tasks.push({ ...base, id: "prImp", title: "Pagar el seguro", date: a(-1), repeat: "none", important: true }, { ...base, id: "prUrg", title: "Fuente urgente", date: a(-2), urgent: true });
      save(); ui.view = "tareas"; ui.taskView = "zonas"; ui.taskZone = null; ui.personFilter = "all"; render();
    });
    await p.locator("#app .tz-tools [data-act=taskPriority]").click();
    // Enseña el reparto por días (empieza hoy solo si hoy aún queda tiempo: depende del día de la semana)
    assert.match(await p.locator(".overlay").last().innerText(), /Repartir lo atrasado/);
    assert.ok(await p.locator(".overlay .prio-day").count() >= 1);
    const before = await p.evaluate(() => JSON.stringify(S.tasks.map((t) => [t.id, t.date])));
    const skipped = await p.evaluate(() => priorityPlan().plan.filter((r) => r.skip).map((r) => r.id));
    await p.locator(".overlay [data-s=ok]").last().click();
    const res = await p.evaluate((skipped) => {
      const t = today(), mine = S.tasks.filter((x) => /^pr/.test(x.id)), load = {};
      // Las que saltan la vez perdida caen en su fecha de siempre; el límite de cada día es para las aplazadas
      for (const x of S.tasks) if (!x.done && x.date && !skipped.includes(x.id)) load[x.date] = (load[x.date] || 0) + (CasaHousePlan.minutesFor(x) || 15);
      // Solo cuentan los días que reciben tareas repartidas (lo que ya estaba fijado para hoy no lo mueve)
      const over = Object.entries(load).filter(([d, m]) => d >= t && m > CasaCleaningPace.capFor(d).min && mine.some((x) => x.date === d && !skipped.includes(x.id)) && S.tasks.filter((x) => x.date === d && !x.done && !skipped.includes(x.id)).length > 1);
      return { none_overdue: mine.filter((x) => x.id !== "prUrg" && x.id !== "prImp").every((x) => x.date >= t), imp: mine.find((x) => x.id === "prImp").date === addDays(t, -1), urg: mine.find((x) => x.id === "prUrg").date < t, over };
    }, skipped);
    assert.equal(res.none_overdue, true, "nada atrasado");
    assert.equal(res.imp, true, "los avisos importantes no se mueven");
    assert.equal(res.urg, true, "la urgente no se mueve");
    assert.deepEqual(res.over, [], "ningún día por encima de su tiempo");
    assert.match(await p.locator("#toast").innerText(), /tareas reorganizadas por prioridad/);
    await p.locator(".toast-undo").click();
    assert.equal(await p.evaluate(() => JSON.stringify(S.tasks.map((t) => [t.id, t.date]))), before, "se puede deshacer");
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !/^pr/.test(t.id)); save(); });

    // «Pronto» en Hoy reúne lo que viene, sin una tarjeta aparte de recordatorios
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !t.mamaKey); ui.view = "hoy"; render(); });
    assert.equal(await p.locator("#app .mama").count(), 0);
    await p.evaluate(() => { const h = new Date().getHours(); if (h >= 12 && h < 20) { CasaMama._h = true; } });
    await p.evaluate(() => mamaAddRoutines());
    assert.equal(await p.evaluate(() => S.tasks.filter((t) => t.mamaKey).length), 3);
    await p.evaluate(() => mamaAddRoutines());
    assert.equal(await p.evaluate(() => S.tasks.filter((t) => t.mamaKey).length), 3, "no se duplica");
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !t.mamaKey); save(); });

    // Avisos: si el móvil no los permite, se explica por qué (bloqueados o iPhone abierto desde Safari)
    await p.evaluate(() => { ui.view = "hoy"; render(); });
    assert.equal(await p.locator(".hoy-date .avisos-bell").count(), 1, "campanita al lado de la fecha");
    assert.equal(await p.locator("#app .avisos-box").count(), 0, "sin bloque de avisos bajo los recordatorios");
    assert.match(await p.evaluate(() => (() => { const d = document.createElement("div"); d.innerHTML = avisosBox(); return d.textContent; })()), /bloqueados en este móvil|Recibir avisos/);
    const iosMsg = await p.evaluate(() => { const pm = window.PushManager; delete window.PushManager; Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", configurable: true }); const t = (() => { const d = document.createElement("div"); d.innerHTML = avisosBox(); return d.textContent; })(); window.PushManager = pm; delete navigator.userAgent; return t; });
    assert.match(iosMsg, /abre Casa desde su icono de la pantalla de inicio/);
    const androidMsgs = await p.evaluate(() => {
      const out = [], setUA = (ua) => Object.defineProperty(navigator, "userAgent", { get: () => ua, configurable: true });
      Object.defineProperty(Notification, "permission", { get: () => "denied", configurable: true });
      setUA("Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"); out.push((() => { const d = document.createElement("div"); d.innerHTML = avisosBox(); return d.textContent; })());
      setUA("Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 WhatsApp/2.24"); out.push((() => { const d = document.createElement("div"); d.innerHTML = avisosBox(); return d.textContent; })());
      delete navigator.userAgent; delete Notification.permission; render(); return out;
    });
    assert.match(androidMsgs[0], /En Chrome: toca el candado[\s\S]*Notificaciones › Permitir/);
    assert.match(androidMsgs[1], /dentro de otra app \(WhatsApp/);
    // Avisos en el móvil: «📲 Recibir estos avisos» da de alta el móvil y sube los avisos (servicio simulado)
    const avisosCalls = [];
    await p.context().grantPermissions(["notifications"]);
    await p.route("https://casa-avisos.s9nzw2sjc5.workers.dev/**", async (r) => { avisosCalls.push([new URL(r.request().url()).pathname, JSON.parse(r.request().postData() || "{}")]); await r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
    await p.evaluate(() => {
      Object.defineProperty(Notification, "permission", { get: () => "granted", configurable: true }); // en el móvil: permiso concedido
      window.CasaPush.enable = async ({ publicKey, register }) => { if (!publicKey || publicKey.length < 80) throw Error("sin clave"); await register({ endpoint: "https://fcm.googleapis.com/fcm/send/prueba", keys: { p256dh: "a", auth: "b" } }); };
      ui.me = "yo"; // este móvil es de Mari
      S.tasks.push({ id: "av1", title: "Cita con hora", date: addDays(today(), 1), time: "17:00", repeat: "none", done: false }); save(); ui.view = "hoy"; render();
    });
    await p.locator(".avisos-bell").click();
    await p.waitForFunction(() => /Avisos activados/.test(document.querySelector("#toast").textContent));
    assert.equal(await p.locator(".avisos-bell").innerText(), "🔔");
    const sub = avisosCalls.find((c) => c[0] === "/subscribe");
    assert.ok(sub && sub[1].sub.endpoint.includes("fcm") && sub[1].items.some((x) => /Cita con hora/.test(x.title)), "alta con sus avisos");
    assert.ok(sub[1].person === "yo" && sub[1].houseKey && sub[1].houseKey.length >= 20, "de quién es y clave de la casa");
    await p.locator(".avisos-bell").click();
    await p.locator("#av_m").fill("08:30");
    await p.locator(".overlay [data-s=ok]").click();
    assert.equal(await p.evaluate(() => CasaAvisos.hours().morning), "08:30");
    await p.evaluate(() => { localStorage.removeItem("casa-avisos"); S.tasks = S.tasks.filter((t) => t.id !== "av1"); save(); });

    // Temporizador: lavadora con su programa (horas y minutos) → cuenta atrás y aviso al terminar; se puede quitar
    await p.evaluate(() => { const fakeSub = { endpoint: "https://fcm.googleapis.com/fcm/send/prueba", toJSON() { return { endpoint: this.endpoint, keys: { p256dh: "a", auth: "b" } }; } }; Object.defineProperty(navigator.serviceWorker, "ready", { value: Promise.resolve({ pushManager: { getSubscription: async () => fakeSub } }), configurable: true }); });
    await p.evaluate(() => { ui.me = "yo"; localStorage.setItem("casa-avisos", "1"); S.cook = { ...S.cook, avisosKey: "clave-de-prueba-0123456789abc", houseLaundry: { twoWashers: true, dryer: true, names: ["Lavadora de arriba", "Lavadora de abajo"] } }; save(); ui.view = "hoy"; render(); });
    avisosCalls.length = 0;
    // Temporizador y aviso a una hora: escondidos; siguen funcionando y, si hay alguno en marcha, se ve en Hoy
    assert.equal(await p.locator("#app [data-act=timerSheet], #app [data-act=alarmSheet]").count(), 0);
    assert.equal(await p.locator(".timer-row").count(), 0);
    await p.evaluate(() => { S.tasks.push({ id: "col1", title: "Día de colada: poner lavadoras", date: today(), repeat: "weekly", done: false, plan: "casa", planKey: "lavadora-1" }); save(); render(); });
    await p.evaluate(() => ACT.timerSheet());
    const aps = await p.locator("#tm_ap").innerText();
    assert.match(aps, /Lavadora de arriba[\s\S]*Lavadora de abajo[\s\S]*Secadora/);
    assert.doesNotMatch(aps, /Lavavajillas|Horno|Otro/);
    await p.locator(".overlay [data-tm-prog]", { hasText: "Algodón" }).click();
    assert.deepEqual([await p.locator("#tm_h").inputValue(), await p.locator("#tm_m").inputValue()], ["2", "30"], "programa Algodón: 2 h 30");
    await p.locator("#tm_h").fill("4"); await p.locator("#tm_m").fill("0");
    await p.locator(".overlay [data-s=ok]").click();
    await p.waitForFunction(() => /aviso a las|en marcha/.test(document.querySelector("#toast").textContent));
    const sent = avisosCalls.filter((c) => c[0] === "/send").pop();
    assert.ok(sent && /Lavadora de arriba lista/.test(sent[1].title) && sent[1].type === "timers" && sent[1].houseKey && sent[1].to.join() === "yo", "aviso a mí al terminar");
    assert.ok(Math.abs(Date.parse(sent[1].at) - Date.now() - 4 * 3600e3) < 120e3, "a las 4 horas");
    assert.match(await p.locator(".timer-row").first().innerText(), /Lavadora de arriba · Algodón[\s\S]*quedan [34] h/);
    await p.locator(".timer-row .timer-x").first().click();
    for (let i = 0; i < 20 && !avisosCalls.some((c) => c[0] === "/cancel"); i++) await p.waitForTimeout(100);
    assert.ok(avisosCalls.some((c) => c[0] === "/cancel" && /^tm-/.test(c[1].id)), "al quitarlo, se cancela el aviso");
    // Aviso a una hora para mí, y «Mari dice…» a Juanma ahora mismo
    await p.evaluate(() => ACT.alarmSheet());
    await p.locator("#al_t").fill("Sacar el pollo del congelador");
    const later = await p.evaluate(() => { const d = new Date(Date.now() + 3 * 3600e3); return [d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")]; });
    await p.locator("#al_d").fill(later[0]); await p.locator("#al_h").fill(later[1]);
    await p.locator(".overlay [data-s=ok]").click();
    await p.waitForFunction(() => /Aviso programado|aún no tiene/.test(document.querySelector("#toast").textContent));
    const al = avisosCalls.filter((c) => c[0] === "/send").pop();
    assert.deepEqual([al[1].title, al[1].body, al[1].to.join(), al[1].type], ["🔔 Aviso", "Sacar el pollo del congelador", "yo", "alarma"]);
    assert.match(await p.locator(".timer-row.alarm").innerText(), /Sacar el pollo[\s\S]*para mí/);
    await p.evaluate(() => ACT.alarmSheet());
    await p.locator("#al_to").selectOption("juanma");
    assert.equal(await p.locator("#al_now").isChecked(), true, "a otra persona: ahora mismo por defecto");
    await p.locator("#al_t").fill("haz la cena");
    await p.locator(".overlay [data-s=ok]").click();
    await p.waitForFunction(() => /Aviso enviado|aún no tiene/.test(document.querySelector("#toast").textContent));
    const msg = avisosCalls.filter((c) => c[0] === "/send").pop();
    assert.deepEqual([msg[1].title, msg[1].body, msg[1].to.join(), msg[1].type], ["💬 Mari dice", "haz la cena", "juanma", "mensaje"]);
    await p.locator(".timer-row.alarm .timer-x").click();
    assert.equal(await p.locator(".timer-row.alarm").count(), 0);
    // Ajustar: avisos de cada persona en su móvil (tipos y «solo lo mío»)
    await p.evaluate(() => render());
    await p.locator(".avisos-bell").click();
    await p.locator('[data-av-type="resumen"]').uncheck();
    await p.locator(".overlay [data-s=ok]").click();
    assert.equal(await p.evaluate(() => CasaAvisos.prefs().types.resumen), false);
    await p.evaluate(() => { localStorage.removeItem("casa-avisos"); localStorage.removeItem("casa-avisos-prefs"); S.cook.timers = []; S.cook.alarms = []; S.tasks = S.tasks.filter((t) => t.id !== "col1"); save(); });

    // Sin conexión con el servicio («Failed to fetch»): queda activado y el alta se reintenta sola
    await p.evaluate(() => { localStorage.removeItem("casa-avisos"); localStorage.removeItem("casa-avisos-pendiente"); ui.view = "hoy"; render(); });
    await p.evaluate(() => { window.CasaPush.enable = async ({ register }) => { try { await register({ endpoint: "https://fcm.googleapis.com/fcm/send/prueba", keys: { p256dh: "a", auth: "b" } }); localStorage.setItem("casa-push-enabled", "1"); } catch (e) { if (e && (e.name === "TypeError" || /fetch/i.test(e.message))) { e.pending = true; } throw e; } }; });
    await p.route("https://casa-avisos.s9nzw2sjc5.workers.dev/**", (r) => r.abort("connectionrefused"));
    await p.locator(".avisos-bell").click();
    await p.waitForFunction(() => /Falta conectar con el servicio/.test(document.querySelector("#toast").textContent));
    assert.equal(await p.locator(".avisos-bell.warn").count(), 1, "campanita con aviso");
    await p.locator(".avisos-bell").click();
    assert.match(await p.locator(".overlay").last().innerText(), /todavía no se ha podido conectar con el servicio[\s\S]*Reintentar ahora/);
    assert.doesNotMatch(await p.locator("#app").innerText(), /Failed to fetch/);
    await p.unroute("https://casa-avisos.s9nzw2sjc5.workers.dev/**");
    await p.route("https://casa-avisos.s9nzw2sjc5.workers.dev/**", (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }));
    await p.locator(".overlay [data-act=avisosRetry]").click();
    await p.waitForFunction(() => /Conectado/.test(document.querySelector("#toast").textContent));
    assert.equal(await p.locator(".avisos-bell.warn").count(), 0);
    assert.equal(await p.evaluate(() => CasaAvisos.pending()), false);
    await p.evaluate(() => { localStorage.removeItem("casa-avisos"); });

    // Si un móvil no llega al servicio, su dirección queda en los datos de Casa y el otro móvil la registra por él
    avisosCalls.length = 0;
    await p.unroute("https://casa-avisos.s9nzw2sjc5.workers.dev/**");
    await p.route("https://casa-avisos.s9nzw2sjc5.workers.dev/**", async (r) => { avisosCalls.push([new URL(r.request().url()).pathname, JSON.parse(r.request().postData() || "{}")]); await r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: '{"ok":true}' }); });
    await p.evaluate(() => { S.cook.avisosDevices = { juanma: { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/juanma", keys: { p256dh: "a", auth: "b" } }, mute: [], at: Date.now() } }; ui.me = "yo"; CasaAvisos._relayed = false; save(); render(); });
    for (let i = 0; i < 60 && !avisosCalls.some((c) => c[1].relay); i++) await p.waitForTimeout(100);
    const relay = avisosCalls.find((c) => c[1].relay);
    assert.ok(relay && relay[0] === "/subscribe" && relay[1].person === "juanma" && relay[1].sub.endpoint.endsWith("/juanma") && relay[1].houseKey, "Mari registra el móvil de Juanma");

    // Recordatorio en una tarea: para Juanma a una hora; se ve en la lista (cuándo y a quién); se quita; al hacerla, se cancela
    avisosCalls.length = 0;
    await p.evaluate(() => { ui.me = "yo"; S.tasks.push({ id: "rm1", title: "Llamar al fontanero", date: today(), repeat: "none", done: false }); save(); ui.view = "hoy"; render(); });
    await p.locator('.la-tile-main[data-id="rm1"]').click();
    await p.locator("#f_rm").check();
    const when = await p.evaluate(() => { const d = new Date(Date.now() + 2 * 3600e3); return [d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")]; });
    await p.locator("#f_rm_d").fill(when[0]); await p.locator("#f_rm_h").fill(when[1]);
    await p.locator("#f_rm_to").selectOption("juanma");
    await p.locator(".overlay [data-s=ok]").click();
    for (let i = 0; i < 30 && !avisosCalls.some((c) => c[0] === "/send"); i++) await p.waitForTimeout(100);
    const rs = avisosCalls.find((c) => c[0] === "/send");
    assert.deepEqual([rs[1].to.join(), rs[1].title, rs[1].type, rs[1].id], ["juanma", "🔔 Llamar al fontanero", "mensaje", "tr-rm1"]);
    assert.match(rs[1].body, /Mari te lo recuerda/);
    assert.match(await p.locator('.la-tile:has([data-id="rm1"])').innerText(), new RegExp("🔔 (hoy|mañana) " + when[1] + " · Juanma"));
    // Quitarlo
    await p.locator('.la-tile-main[data-id="rm1"]').click();
    assert.equal(await p.locator("#f_rm").isChecked(), true);
    await p.locator("#f_rm").uncheck();
    await p.locator(".overlay [data-s=ok]").click();
    for (let i = 0; i < 30 && !avisosCalls.some((c) => c[0] === "/cancel"); i++) await p.waitForTimeout(100);
    assert.ok(avisosCalls.some((c) => c[0] === "/cancel" && c[1].id === "tr-rm1"), "quitado: se cancela");
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "rm1").remind), null);
    // Al marcarla hecha, el recordatorio pendiente se cancela
    await p.evaluate(() => { const t = S.tasks.find((t) => t.id === "rm1"); t.remind = { at: Date.now() + 3600e3, to: ["yo"], by: "yo" }; save(); render(); });
    avisosCalls.length = 0;
    await p.locator('.la-tile [data-act=toggleTask][data-id="rm1"]').click();
    for (let i = 0; i < 30 && !avisosCalls.some((c) => c[0] === "/cancel"); i++) await p.waitForTimeout(100);
    assert.ok(avisosCalls.some((c) => c[0] === "/cancel" && c[1].id === "tr-rm1"), "hecha: se cancela");
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => t.id !== "rm1"); save(); });

    // Permisos: Mari controla todos los recordatorios; Juanma solo los que se pone él
    avisosCalls.length = 0;
    await p.evaluate(() => {
      const t = today(), soon = Date.now() + 2 * 3600e3;
      S.tasks.push({ id: "pm1", title: "Sacar la basura", date: t, repeat: "none", done: false, remind: { at: soon, to: ["juanma"], by: "yo" } },
                   { id: "pm2", title: "Pedir cita médico", date: t, repeat: "none", done: false, remind: { at: soon, to: ["juanma"], by: "juanma" } });
      S.cook.alarms = [{ id: "al-m", text: "Aviso de Mari", at: soon, to: ["yo"], by: "yo" }];
      ui.me = "juanma"; save(); ui.view = "hoy"; render();
    });
    // Juanma no puede cambiar ni borrar el recordatorio que le puso Mari
    await p.locator('.la-tile-main[data-id="pm1"]').click();
    assert.match(await p.locator(".overlay .ts-remind.locked").innerText(), /puesto por Mari[\s\S]*Solo Mari puede cambiarlo/);
    assert.equal(await p.locator(".overlay #f_rm").count(), 0);
    await p.locator(".overlay [data-s=del]").click();
    assert.match(await p.locator("#toast").innerText(), /solo ella puede borrarla/);
    assert.equal(await p.evaluate(() => S.tasks.some((t) => t.id === "pm1")), true);
    await p.locator(".overlay [data-s=ok]").click();
    assert.equal(await p.evaluate(() => !!S.tasks.find((t) => t.id === "pm1").remind), true, "sigue el recordatorio");
    // Su propio recordatorio sí lo controla (y solo «para mí»)
    await p.locator('.la-tile-main[data-id="pm2"]').click();
    assert.equal(await p.locator(".overlay #f_rm").isChecked(), true);
    assert.deepEqual(await p.locator("#f_rm_to option").allInnerTexts(), ["Para mí"]);
    await p.locator(".overlay [data-s=cancel]").click();
    // Al completarla, el recordatorio de Mari no se cancela
    await p.locator('.la-tile [data-act=toggleTask][data-id="pm1"]').click();
    await p.waitForTimeout(300);
    assert.ok(!avisosCalls.some((c) => c[0] === "/cancel" && c[1].id === "tr-pm1"), "hecha por Juanma: el de Mari sigue");
    // El aviso de Mari en Hoy no tiene ✕ para Juanma
    await p.evaluate(() => { ui.view = "hoy"; render(); });
    assert.equal(await p.locator('.timer-row.alarm .timer-x').count(), 0);
    // Mari: lo ve todo en la campanita y puede quitar el de Juanma
    await p.evaluate(() => { ui.me = "yo"; const t = S.tasks.find((t) => t.id === "pm1"); t.done = false; t.remind = { at: Date.now() + 2 * 3600e3, to: ["juanma"], by: "yo" }; localStorage.setItem("casa-avisos", "1"); save(); render(); });
    await p.locator(".avisos-bell").click();
    const lst = await p.locator(".overlay .av-list").innerText();
    assert.match(lst, /Sacar la basura[\s\S]*para Juanma · puesto por Mari/);
    assert.match(lst, /Pedir cita médico[\s\S]*para Juanma · puesto por Juanma/);
    assert.match(lst, /Aviso de Mari/);
    await p.locator('.overlay [data-rm-cancel="t:pm2"]').click();
    assert.equal(await p.evaluate(() => S.tasks.find((t) => t.id === "pm2").remind), null, "Mari quita el de Juanma");
    await p.locator(".overlay [data-s=cancel]").click();
    await p.evaluate(() => { S.tasks = S.tasks.filter((t) => !["pm1", "pm2"].includes(t.id)); S.cook.alarms = []; localStorage.removeItem("casa-avisos"); save(); });

    assert.deepEqual(errors, [], "errores de página");
    console.log("tasks-design-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
