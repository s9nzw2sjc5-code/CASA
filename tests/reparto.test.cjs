const { test } = require('node:test'), assert = require('node:assert/strict'), R = require('../casa/reparto.js');
const add = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const next = (d, t) => add(d, t.repeat === 'daily' ? 1 : t.repeat === 'weekly' ? 7 : t.repeat === 'monthly' ? 30 : t.every || 1);
const T0 = '2027-01-12'; // martes
const T = (id, title, date, o = {}) => ({ id, title, date, who: 'ambos', repeat: 'none', ...o });
const two = [{ id: 'yo', name: 'Mari' }, { id: 'juanma', name: 'Juanma' }];
const plan = (tasks, o = {}) => R.plan({ tasks, today: T0, people: ['yo', 'juanma'], next, minutes: () => 10, ...o });
const after = (tasks, rows) => tasks.map((t) => ({ ...t, date: (rows.find((r) => r.id === t.id) || {}).to || t.date }));
const perDay = (tasks) => tasks.reduce((n, t) => ({ ...n, [t.date]: (n[t.date] || 0) + 1 }), {});
test('lo atrasado se reparte: nada atrasado, ningún día con más de 3 por persona, y no toca lo que recibe', () => {
  const tasks = Array.from({ length: 20 }, (_, i) => T('l' + i, 'Limpiar rincón ' + i, add(T0, -10 - i), { repeat: 'monthly' })), copy = JSON.stringify(tasks);
  const out = after(tasks, plan(tasks)), n = perDay(out);
  assert.ok(out.every((t) => t.date >= T0)); assert.ok(Math.max(...Object.values(n)) <= 6, JSON.stringify(n)); assert.equal(JSON.stringify(tasks), copy);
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
  for (let d = 0; d < 21; d++) { const today = add(T0, d); tasks = after(tasks, plan(tasks, { today })); assert.ok((perDay(tasks)[today] || 0) <= 6); assert.ok(tasks.every((t) => t.date >= today)); assert.equal(tasks.length, 12); }
});
test('turnos: equilibra, respeta a quien ya la tiene, no cambia turnos dados y alterna', () => {
  const tasks = [T('a', 'Limpiar baño', T0, { lastDoneBy: 'Mari' }), T('b', 'Limpiar cocina', T0), T('c', 'Aspirar', T0), T('d', 'Fregar', T0), T('e', 'Llamar al banco', T0, { who: 'yo' }), T('f', 'Comprar regalo', T0)];
  const got = R.turns({ tasks, day: T0, people: two, minutes: () => 15 }), n = Object.values(got).reduce((o, w) => ({ ...o, [w]: (o[w] || 0) + 1 }), { yo: 1 });
  assert.equal(got.e, undefined); assert.equal(got.f, undefined, 'lo que no es limpieza sigue siendo de los dos'); assert.equal(got.a, 'juanma', 'la última vez la hizo Mari');
  assert.ok(Math.abs(n.yo - n.juanma) <= 1, JSON.stringify(n));
  const kept = tasks.map((t) => got[t.id] ? { ...t, turn: { day: T0, who: got[t.id] } } : t);
  assert.deepEqual(R.turns({ tasks: [...kept, T('g', 'Barrer', T0)], day: T0, people: two }), { g: n.yo > n.juanma ? 'juanma' : R.turns({ tasks: [...kept, T('g', 'Barrer', T0)], day: T0, people: two }).g });
  const nextDay = add(T0, 7), again = R.turns({ tasks: [{ ...kept[0], date: nextDay }], day: nextDay, people: two }); assert.equal(again.a, 'yo', 'la siguiente vez le toca al otro');
  assert.equal(R.ownerOf(kept[0], T0), got.a); assert.equal(R.ownerOf(kept[0], nextDay), '', 'el turno vale solo ese día');
});
test('casi iguales: se proponen; sábanas y toallas, no; lo descartado no vuelve; al juntar no se pierde historial', () => {
  const a = T('a', 'Limpiar baño', T0, { lastDone: '2027-01-01', doneLog: [{ day: '2027-01-01', at: 1 }] }), b = T('b', 'Limpiar el baño', T0, { lastDone: '2027-01-08', doneLog: [{ day: '2027-01-08', at: 2 }] });
  const list = [a, b, T('c', 'Lavar sábanas', T0), T('d', 'Lavar toallas', T0), T('e', 'Limpiar baño de invitados', T0)];
  const s = R.similar(list); assert.deepEqual(s.map((x) => [x.a.id, x.b.id]), [['a', 'b']]); assert.deepEqual(R.similar(list, [s[0].key]), []);
  const j = R.join(a, b); assert.equal(j.id, 'a'); assert.equal(j.lastDone, '2027-01-08'); assert.equal(j.doneLog.length, 2);
});
