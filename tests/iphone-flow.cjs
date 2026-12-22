// Las pantallas principales en tamaños de iPhone: nada se sale por los lados, los campos de
// fecha y hora caben en su ficha y no hay errores. Se corre con Chromium y, en GitHub, también con WebKit.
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
  const problems = [];
  try {
    browser = await chromium.launch({ args: ["--no-sandbox"] });
    const shots = process.env.CASA_CAPTURAS;
    if (shots) fs.mkdirSync(shots, { recursive: true });
    // La última vuelta usa una letra más ancha: así se ve si algún texto empuja la pantalla
    for (const [width, height, font] of [[320, 568], [390, 844], [430, 932], [320, 568, "DejaVu Sans"]]) {
      const p = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true, locale: "es-ES", timezoneId: "Europe/Madrid", serviceWorkers: "block" });
      p.on("pageerror", (e) => problems.push(`${width}: error ${e.message}`));
      await p.route("https://**/*", (r) => r.abort());
      await p.goto("http://127.0.0.1:" + server.address().port + "/casa/", { waitUntil: "domcontentloaded" });
      await p.waitForFunction(() => typeof ACT !== "undefined" && typeof settingsSheet === "function" && typeof taskSheet === "function");
      await p.evaluate(() => {
        S = fresh();
        const t = today(), a = (n) => addDays(t, n), b = { notes: "", done: false, who: "ambos", repeat: "none" };
        S.tasks = [
          { ...b, id: "seguro", title: "Pagar el seguro del coche antes de que cierre la oficina", date: t },
          { ...b, id: "ayer", title: "Llamar al fontanero", date: a(-1) },
          { ...b, id: "bano", title: "Limpiar baño", date: t, repeat: "weekly", plan: "casa", planKey: "bano-principal" },
        ];
        S.events = [{ id: "dentista", title: "Dentista", date: a(1), time: "17:00", repeat: "none" }];
        S.pet = [{ id: "pasti", name: "Pastilla", kind: "pastilla", last: a(-30), every: 30, unit: "d" }];
        S.cook = { ...S.cook, planDays: PLAN_DAYS_V, budgetM: 300, keepPreference: { value: "conservar" } };
        ui.view = "hoy"; ui.me = "yo"; ui.personFilter = "all"; save();
      });
      if (font) await p.addStyleTag({ content: `*{font-family:"${font}",sans-serif!important}` });
      // Lo que asoma por la derecha o la izquierda de la pantalla, sin contar lo que se desliza a propósito
      const check = async (name) => {
        await p.waitForTimeout(700);
        const out = await p.evaluate(() => {
          const W = document.documentElement.clientWidth, sheet = document.querySelector(".sheet"), scope = sheet || document.body;
          const slides = (e) => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(x).overflowX) && x.id !== "app" && x !== sheet) return true; return false; };
          const bad = [...scope.querySelectorAll("button,input,select,textarea,h1,h2,h3,p,a,label")].filter((e) => {
            const r = e.getBoundingClientRect(), c = getComputedStyle(e);
            return r.width > 1 && r.height > 1 && c.visibility !== "hidden" && c.opacity !== "0" && (r.right > W + 1 || r.left < -1) && !slides(e);
          }).map((e) => `${e.tagName}#${e.id}.${String(e.className).slice(0, 40)} ${Math.round(e.getBoundingClientRect().left)}-${Math.round(e.getBoundingClientRect().right)}`);
          // Las fechas y horas no se salen de su columna
          const dates = [...scope.querySelectorAll("input[type=date],input[type=time]")].filter((e) => {
            const r = e.getBoundingClientRect(), q = e.parentElement.getBoundingClientRect();
            return r.width > 1 && getComputedStyle(e).opacity !== "0" && getComputedStyle(e).position !== "absolute" && r.right > q.right + 1;
          }).map((e) => "fecha u hora fuera de su columna: #" + e.id);
          const wide = document.documentElement.scrollWidth > W + 1 || document.querySelector("#app").scrollWidth > document.querySelector("#app").clientWidth + 1 ? ["la pantalla se desliza de lado"] : [];
          return [...bad, ...dates, ...wide];
        });
        out.forEach((x) => problems.push(`${width} ${name}: ${x}`));
        if (shots) await p.screenshot({ path: path.join(shots, `${width}${font ? "-letra-ancha" : ""}-${name}.png`) });
      };
      for (const v of ["hoy", "tareas", "compras", "semana", "ringo"]) {
        await p.locator(`#tabs [data-v="${v}"]`).click();
        await check(v);
      }
      const sheets = {
        "ficha-tarea": () => { taskSheet(S.tasks[0]); },
        "ficha-ajustes": () => { settingsSheet(); },
        "ficha-cita": () => { eventSheet(S.events[0]); },
        "ficha-ringo": () => { petSheet(S.pet[0]); },
      };
      for (const [name, open] of Object.entries(sheets)) {
        await p.evaluate(open);
        await p.locator(".sheet").first().waitFor();
        await check(name);
        await p.evaluate(() => document.querySelectorAll(".sheet").forEach((s) => (s.closest(".overlay,.ov,.sheet-ov") || s.parentElement).remove()));
      }
      await p.close();
    }
    assert.deepEqual(problems, []);
    console.log("iphone-flow: OK");
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
