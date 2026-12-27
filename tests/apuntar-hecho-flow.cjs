// Lo que ya está hecho se puede escribir tal cual («he limpiado el aseo de la entrada») y queda apuntado como hecho,
// en la tarea que ya existe si la hay, y no como una tarea pendiente nueva.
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
    const reset = (tasks) => p.evaluate((list) => {
      document.querySelectorAll(".overlay").forEach((o) => o.remove());
      S = fresh(); S.tasks = list.map(({ in: n, ...x }) => ({ notes: "", done: false, who: "ambos", repeat: "weekly", ...x, date: addDays(today(), n) }));
      S.routines = []; ui.view = "hoy"; ui.personFilter = "all"; save();
    }, tasks);
    const write = async (q, id = "qTask") => { await p.fill("#" + id, q); await p.dispatchEvent("#" + id, "input"); };
    const add = () => p.locator("[data-act=quickTask]").click();
    const tasks = () => p.evaluate(() => S.tasks.map((x) => ({ id: x.id, title: x.title, done: x.done, doneAt: x.doneAt, lastDone: x.lastDone, date: x.date })));
    const [hoy, ayer] = await p.evaluate(() => [today(), addDays(today(), -1)]);
    const ASEO = { id: "aseo", title: "Aseo de la entrada: repaso rápido", in: 2 }, BARRER = { id: "barrer", title: "Barrer entrada", in: 1 }, PPAL = { id: "ppal", title: "Limpiar baño principal", in: 0 };

    // El caso de María: solo sale el aseo de la entrada, y al añadir queda hecho hoy sin crear otra
    await reset([ASEO, BARRER, PPAL]);
    await write("he limpiado el aseo de la entrada");
    assert.deepEqual(await p.locator(".tz-sug-past b").allTextContents(), [ASEO.title]);
    await add();
    let t = await tasks();
    assert.equal(t.length, 3, "no crea una tarea nueva");
    assert.equal(t.find((x) => x.id === "aseo").lastDone, hoy);
    assert.equal(t.find((x) => x.id === "barrer").lastDone, undefined);
    assert.equal(await p.locator("#qTask").inputValue(), "");
    assert.equal(await p.locator("#app .la-tile.is-done", { hasText: "Aseo de la entrada" }).count(), 1, "sale en Hoy como hecha");
    await p.locator("#toast .toast-undo").click();
    assert.equal((await tasks()).find((x) => x.id === "aseo").lastDone, undefined, "se puede deshacer");

    // «baño» y «aseo» son lo mismo; con el botón también vale
    await reset([{ id: "b", title: "Cuartos de baño: Limpiar cuarto de baño entrada", in: 2 }, PPAL]);
    await write("Hoy he limpiado el aseo de la entrada.");
    await p.locator('.tz-sug-past [data-sug="done"][data-id="b"]').click();
    t = await tasks(); assert.equal(t.length, 2); assert.equal(t[0].lastDone, hoy);

    // Si puede ser más de una, pregunta y no apunta nada por su cuenta
    await reset([ASEO, { id: "a2", title: "Limpiar baño entrada", in: 3 }]);
    await write("he limpiado el aseo de la entrada"); await add();
    t = await tasks(); assert.equal(t.length, 2); assert.ok(t.every((x) => !x.lastDone));
    assert.equal(await p.locator("#qTask").inputValue(), "he limpiado el aseo de la entrada");
    assert.equal(await p.locator(".tz-sug-past").count(), 2);
    await p.locator('[data-sug="log"]').click();
    t = await tasks(); assert.equal(t.length, 3); assert.deepEqual([t[2].title, t[2].done, t[2].doneAt], ["Limpiar el aseo de la entrada", true, hoy]);

    // Algo que no estaba en la lista, y «ayer»
    await reset([]);
    await write("he colgado los cuadros"); await add();
    await write("Ayer he recogido el trastero"); await add();
    await write("fregué la terraza"); await add();
    t = await tasks();
    assert.deepEqual(t.map((x) => [x.title, x.done, x.doneAt]), [["Colgar los cuadros", true, hoy], ["Recoger el trastero", true, ayer], ["Fregar la terraza", true, hoy]]);
    await reset([ASEO]);
    await write("ayer he limpiado el aseo de la entrada"); await add();
    t = await tasks(); assert.equal(t.length, 1); assert.equal(t[0].lastDone, ayer); assert.ok(t[0].date > hoy);

    // Escrito sin pasado, la misma tarea sale la primera
    await reset([PPAL, BARRER, ASEO]);
    await write("limpiar aseo entrada");
    assert.equal(await p.locator(".tz-sug-match b").first().textContent(), ASEO.title);

    // Sin escribirlo en pasado: «Ya está hecha: apuntarla»; y una tarea normal sigue quedando pendiente
    await reset([]);
    await write("Pintar la valla"); await p.locator('[data-sug="log"]').click();
    await write("Llevar un helado a la abuela"); await add();
    t = await tasks(); assert.deepEqual(t.map((x) => [x.title, x.done]), [["Pintar la valla", true], ["Llevar un helado a la abuela", false]]);

    // En la ficha de tarea nueva (+)
    await reset([ASEO]);
    await p.evaluate(() => taskSheet(null, today()));
    await write("he limpiado el aseo de la entrada", "f_t");
    await p.locator(".overlay [data-s=ok]").click();
    t = await tasks(); assert.equal(t.length, 1); assert.equal(t[0].lastDone, hoy);
    assert.equal(await p.locator(".overlay").count(), 0);

    // Poner la lavadora no es limpiarla
    for (const [q, title] of [["He puesto la lavadora", "Limpiar la lavadora"], ["He puesto el lavavajillas", "Limpiar el lavavajillas"], ["He hecho la lavadora", "Lavadora: repaso"], ["He limpiado la lavadora", "Poner la lavadora"]]) {
      await reset([{ id: "m", title, in: 3 }]);
      await write(q); await add();
      t = await tasks(); assert.equal(t.length, 2, q); assert.equal(t[0].lastDone, undefined, q); assert.equal(t[1].done, true, q);
    }
    await reset([{ id: "m", title: "Poner la lavadora", in: 3 }]);
    await write("He puesto la lavadora"); await add();
    t = await tasks(); assert.equal(t.length, 1); assert.equal(t[0].lastDone, hoy);

    // En la ficha, con fecha por venir es algo pendiente: no pierde fecha, hora ni marcas
    const sheet = async (title, fields) => {
      await p.evaluate(() => taskSheet(null, today()));
      await write(title, "f_t");
      await p.evaluate((o) => Object.entries(o).forEach(([k, v]) => {
        const e = document.getElementById(k);
        if (typeof v === "boolean") e.checked = v; else e.value = v;
        e.dispatchEvent(new Event("change", { bubbles: true }));
      }), fields);
    };
    const full = () => p.evaluate(() => S.tasks);
    const cinco = await p.evaluate(() => addDays(today(), 5));
    await reset([]);
    await sheet("Hemos quedado con la gestora", { f_d: cinco, f_h: "10:30", f_u: true, f_imp: true, f_n: "llevar papeles" });
    await p.locator(".overlay [data-s=ok]").click();
    t = await full(); assert.equal(t.length, 1);
    assert.deepEqual([t[0].title, t[0].date, t[0].time, t[0].done, t[0].urgent, t[0].important, t[0].notes], ["Hemos quedado con la gestora", cinco, "10:30", false, true, true, "llevar papeles"]);

    // «Ya está hecha: apuntarla» guarda también las notas y la repetición
    await reset([]);
    await sheet("Pintar la valla", { f_n: "pintura verde", f_r: "monthly" });
    await p.locator('.overlay [data-sug="log"]').click();
    t = await full(); assert.equal(t.length, 1);
    assert.deepEqual([t[0].notes, t[0].repeat, t[0].lastDone, t[0].done], ["pintura verde", "monthly", hoy, false]); assert.ok(t[0].date > hoy);
    await reset([]);
    await sheet("Pintar la valla", { f_n: "pintura verde" });
    await p.locator('.overlay [data-sug="log"]').click();
    t = await full(); assert.deepEqual([t[0].notes, t[0].done, t[0].doneAt], ["pintura verde", true, hoy]);

    // Anteayer, y verbos en -ir
    const past = await p.evaluate(() => ["Antes de ayer he limpiado el baño", "Anteayer he limpiado el baño", "He limpiado el baño antes de ayer", "He limpiado el baño anteayer", "He batido los huevos", "He dado de comer al perro"].map((q) => { const r = tzPast(q); return r && [r.title, diff(today(), r.day)]; }));
    assert.deepEqual(past, [...Array(4).fill(["Limpiar el baño", -2]), ["Batir los huevos", 0], ["Dar de comer al perro", 0]]);

    // Frases que no son algo hecho no se tocan
    const no = await p.evaluate(() => ["Helado", "Hemodiálisis", "Comprar pescado", "Hacer la cama", "He de llamar al banco", "Limpiar el aseo", "Lavado del coche"].filter((q) => tzPast(q)));
    assert.deepEqual(no, []);

    assert.deepEqual(errors, []);
    console.log("apuntar-hecho-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
