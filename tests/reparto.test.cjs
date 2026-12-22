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
    T('s', 'Cambiar las sábanas', T0, { repeat: 'weekly' }), T('m', 'Limpiar el horno', T0, { manualDate: T0 }),
    ...Array.from({ length: 8 }, (_, i) => T('x' + i, 'Limpiar zona ' + i, T0, { repeat: 'weekly' }))];
  const ids = plan(tasks).map((r) => r.id);
  for (const id of ['p', 'u', 'r', 'b', 'h', 's', 'm']) assert.ok(!ids.includes(id), id + ' no se mueve');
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
test('lo largo va al fin de semana; lo básico y lo de 5 minutos no llenan el día', () => {
  const mins = (t) => (t.id === 'h' ? 40 : t.id.startsWith('m') ? 5 : 10);
  const tasks = [...['a', 'b', 'c'].map((id) => T(id, 'Limpiar ' + id, T0, { repeat: 'weekly' })), T('h', 'Limpiar el horno', T0, { repeat: 'monthly' }), T('m1', 'Limpiar espejo', T0, { repeat: 'weekly' }), T('d', 'Recoger la cocina', T0, { repeat: 'daily' })];
  assert.deepEqual(plan(tasks, { minutes: mins }).map((r) => [r.id, r.to]), [['h', add(T0, 4)]]);
});
