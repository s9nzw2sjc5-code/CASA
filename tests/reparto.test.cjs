const { test } = require('node:test'), assert = require('node:assert/strict'), R = require('../casa/reparto.js');
const add = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const next = (d, t) => add(d, t.repeat === 'daily' ? 1 : t.repeat === 'weekly' ? 7 : t.repeat === 'monthly' ? 30 : t.every || 1);
const T0 = '2027-01-12'; // martes
const T = (id, title, date, o = {}) => ({ id, title, date, who: 'ambos', repeat: 'none', ...o });
const plan = (tasks, o = {}) => R.plan({ tasks, today: T0, next, minutes: () => 10, ...o });
const after = (tasks, rows) => tasks.map((t) => ({ ...t, date: (rows.find((r) => r.id === t.id) || {}).to || t.date }));
const perDay = (tasks) => tasks.reduce((n, t) => ({ ...n, [t.date]: (n[t.date] || 0) + 1 }), {});
test('lo atrasado se reparte: nada atrasado, ningún día con más de 3 (4 en fin de semana), y no toca lo que recibe', () => {
  const tasks = Array.from({ length: 20 }, (_, i) => T('l' + i, 'Limpiar rincón ' + i, add(T0, -10 - i), { repeat: 'monthly' })), copy = JSON.stringify(tasks);
  const out = after(tasks, plan(tasks)), n = perDay(out);
  assert.ok(out.every((t) => t.date >= T0)); assert.ok(Object.entries(n).every(([d, k]) => k <= R.capFor(d).count), JSON.stringify(n)); assert.equal(JSON.stringify(tasks), copy);
});
test('no mueve citas, pagos, urgentes, Ringo, básicas, colada con su día ni lo puesto a mano', () => {
  const tasks = [T('p', 'Pagar el seguro', add(T0, -3)), T('u', 'Limpiar terraza', add(T0, -3), { urgent: true }), T('r', 'Fuente de Ringo: limpiar', add(T0, -2)), T('b', 'Recoger la cocina', add(T0, -1), { repeat: 'daily' }), T('h', 'Limpiar el patio', add(T0, -1), { time: '10:00' }),
    T('s', 'Cambiar las sábanas', T0, { repeat: 'weekly' }), T('m', 'Limpiar el horno', T0, { manualDate: T0, manualFirm: true }), T('k', 'Limpiar el garaje', T0, { manualDate: T0, manualOn: T0 }),
    ...Array.from({ length: 8 }, (_, i) => T('x' + i, 'Limpiar zona ' + i, T0, { repeat: 'weekly' }))];
  const ids = plan(tasks).map((r) => r.id);
  for (const id of ['p', 'u', 'r', 'b', 'h', 's', 'm', 'k']) assert.ok(!ids.includes(id), id + ' no se mueve');
  assert.ok(ids.length > 0); assert.ok(ids.every((id) => id.startsWith('x')));
});
test('si vuelve a tocar en pocos días, se salta la vez perdida', () => {
  const rows = plan([T('a', 'Limpiar baño', add(T0, -5), { repeat: 'weekly' })]);
  assert.deepEqual([rows[0].to, rows[0].skip], [add(T0, 2), true]);
});
test('pasar el reparto dos veces no vuelve a mover nada', () => {
  const tasks = Array.from({ length: 14 }, (_, i) => T('z' + i, 'Limpiar cosa ' + i, add(T0, i % 3 - 2), { repeat: 'monthly' }));
  const once = after(tasks, plan(tasks)); assert.deepEqual(plan(once), []);
});
test('no se amontona al dejar tareas sin hacer varios días seguidos', () => {
  let tasks = Array.from({ length: 12 }, (_, i) => T('w' + i, 'Limpiar sitio ' + i, add(T0, i % 7), { repeat: 'weekly' }));
  for (let d = 0; d < 21; d++) { const today = add(T0, d); tasks = after(tasks, plan(tasks, { today })); assert.ok((perDay(tasks)[today] || 0) <= 4); assert.ok(tasks.every((t) => t.date >= today)); assert.equal(tasks.length, 12); }
});
test('solo cambia fechas: no asigna tareas a nadie', () => {
  assert.equal(R.turns, undefined); for (const r of plan([T('a', 'Limpiar baño', add(T0, -20), { repeat: 'monthly' })])) assert.ok(!('who' in r) && !('assigned' in r));
});
test('casi iguales: se proponen; sábanas y toallas, no; lo descartado no vuelve; al juntar no se pierde historial', () => {
  const a = T('a', 'Limpiar baño', T0, { lastDone: '2027-01-01', doneLog: [{ day: '2027-01-01', at: 1 }] }), b = T('b', 'Limpiar el baño', T0, { lastDone: '2027-01-08', doneLog: [{ day: '2027-01-08', at: 2 }] });
  const list = [a, b, T('c', 'Lavar sábanas', T0), T('d', 'Lavar toallas', T0), T('e', 'Limpiar baño de invitados', T0)];
  const s = R.similar(list); assert.deepEqual(s.map((x) => [x.a.id, x.b.id]), [['a', 'b']]); assert.deepEqual(R.similar(list, [s[0].key]), []);
  const j = R.join(a, b); assert.equal(j.id, 'a'); assert.equal(j.lastDone, '2027-01-08'); assert.equal(j.doneLog.length, 2);
});
test('si llueve, lo de fuera pasa al primer día seco; lo de dentro y lo puesto a mano, no', () => {
  const wet = new Set([T0, add(T0, 1)]), rain = (t, d) => /entrada|terraza/i.test(t.title) && wet.has(d);
  const rows = plan([T('e', 'Entrada: barrer', T0, { plan: 'casa', repeat: 'weekly' }), T('b', 'Limpiar baño', T0, { repeat: 'weekly' }), T('m', 'Limpiar terraza', T0, { manualDate: T0 }), T('l', 'Barrer la terraza', add(T0, -9), { repeat: 'monthly' })], { rain });
  assert.deepEqual(rows.map((r) => [r.id, r.to, !!r.rain]), [['e', add(T0, 2), true], ['l', add(T0, 2), false]]);
});
test('lo largo va al fin de semana; lo básico va aparte y lo de 5 minutos sí cuenta', () => {
  const mins = (t) => (t.id === 'h' ? 40 : t.id.startsWith('m') ? 5 : 10);
  const tasks = [...['a', 'b', 'c'].map((id) => T(id, 'Limpiar ' + id, T0, { repeat: 'weekly' })), T('h', 'Limpiar el horno', T0, { repeat: 'monthly' }), T('m1', 'Limpiar espejo', T0, { repeat: 'weekly' }), T('d', 'Recoger la cocina', T0, { repeat: 'daily' })];
  assert.deepEqual(plan(tasks, { minutes: mins }).map((r) => [r.id, r.to]), [['h', add(T0, 4)], ['a', add(T0, 1)]]);
});
test('colada: se queda en su día, pero no se amontona; limpiar el filtro no es colada', () => {
  const L = (n) => Array.from({ length: n }, (_, i) => T('c' + i, 'Sábanas y toallas: paso ' + i, T0, { repeat: 'weekly' }));
  assert.deepEqual(plan(L(3)), []); assert.equal(plan([...L(2), T('p1', 'Pagar luz', T0), T('p2', 'Pagar agua', T0)]).length, 0); assert.equal(plan(L(9)).length, 6);
  assert.equal(R.laundry({ title: 'Secadora: vaciar el filtro' }), false); assert.equal(R.laundry({ title: 'Lavar toallas' }), true);
});
test('repetidas: mismo nombre y mismo día; se queda la que toca más a menudo; otro día, se pregunta', () => {
  const a = T('a', 'Sábanas y toallas: Poner la lavadora', T0, { repeat: 'monthly' }), b = { ...a, id: 'b', repeat: 'weekly' }, c = { ...a, id: 'c', date: add(T0, 3) }, pay = T('x', 'Pagar luz', T0);
  assert.deepEqual(R.repeated([a, b, c, pay, { ...pay, id: 'y' }], (t) => (t.repeat === 'weekly' ? 7 : 30)).map((g) => g.map((t) => t.id)), [['b', 'a']]);
  assert.deepEqual(R.similar([a, c]).map((x) => [x.a.id, x.b.id]), [['a', 'c']]);
  assert.deepEqual(R.similar([b, T('pl', 'Poner la lavadora de toallas', T0, { planKey: 'lavadora-toallas' })]).map((x) => [x.a.id, x.b.id]), [['pl', 'b']]);
});
test('elegir qué se queda: el resto, sea de lo que sea, va a días con hueco', () => {
  const tasks = Array.from({ length: 10 }, (_, i) => T('r' + i, 'Recado ' + i, T0)), rows = R.spread({ tasks, today: T0, ids: tasks.slice(3).map((t) => t.id), minutes: () => 10 }), n = perDay(after(tasks, rows));
  assert.equal(rows.length, 7); assert.equal(n[T0], 3); assert.ok(Object.values(n).every((k) => k <= 4));
});
test('un día con 15 (muchas pasadas «a hoy» otro día) se queda en el tope, aunque el resto de la semana esté llena', () => {
  const busy = Array.from({ length: 30 }, (_, i) => T('s' + i, 'Limpiar sala ' + i, add(T0, i % 7), { repeat: 'weekly' }));
  const pile = Array.from({ length: 15 }, (_, i) => T('p' + i, 'Limpiar rincón ' + i, T0, { repeat: i % 2 ? 'weekly' : 'monthly', manualDate: T0 }));
  for (const tasks of [pile, [...pile, ...busy]]) { const n = perDay(after(tasks, plan(tasks))); assert.ok(Object.entries(n).every(([d, k]) => k <= R.capFor(d).count), JSON.stringify(n)); }
});
test('lo puesto hoy con «Hoy» se queda, salvo que se pida repartir (force)', () => {
  const tasks = Array.from({ length: 6 }, (_, i) => T('p' + i, 'Limpiar rincón ' + i, T0, { repeat: 'weekly', manualDate: T0, manualOn: T0 }));
  assert.deepEqual(plan(tasks), []); assert.equal(plan(tasks, { force: true }).length, 3);
});
test('no se aplaza siempre la misma: haciendo solo 3 al día, todas acaban tocando', () => {
  let tasks = Array.from({ length: 26 }, (_, i) => T('w' + i, 'Limpiar sitio ' + i, add(T0, i % 7), { repeat: 'weekly' })); const done = new Set();
  for (let i = 0; i < 28; i++) { const today = add(T0, i), rows = plan(tasks, { today });
    tasks = tasks.map((t) => { const r = rows.find((r) => r.id === t.id); return r ? { ...t, date: r.to, calmSince: R.waiting(t) ? t.calmSince : r.from } : t; });
    for (const t of tasks.filter((t) => t.date === today).slice(0, 3)) { done.add(t.id); t.lastDone = today; t.date = add(today, 7); } }
  assert.equal(done.size, 26);
});
