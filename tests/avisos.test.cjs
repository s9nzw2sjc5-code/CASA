const { test } = require('node:test'), assert = require('node:assert/strict'), A = require('../casa/avisos.js');
const add = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Un día futuro para que todas las horas estén por venir
const D = add(new Date().toISOString().slice(0, 10), 5), D1 = add(D, 1);
const ctx = {
  today: D, addDays: add,
  tasks: [
    { id: 'a', title: 'Barrer entrada', date: D, repeat: 'weekly' },
    { id: 'u', title: 'Fuente de Ringo', date: D, urgent: true },
    { id: 'h', title: 'Llamar al fontanero', date: D, time: '17:30' },
    { id: 'm', title: 'Poner la lavadora', date: D1 },
    { id: 'x', title: 'Hecha', date: D, done: true },
  ],
  events: [{ id: 'e', title: 'Dentista', date: D, time: '11:00', place: 'Centro' }],
  pets: [{ id: 'p', name: 'Pipeta', due: D1, time: '' }],
  nudges: () => [{ text: 'Urgente: «Fuente de Ringo».' }], minutes: () => 15,
};
const withPrefs = (types, fn) => { const s = { 'casa-avisos-prefs': JSON.stringify({ v: 2, types }) }; globalThis.localStorage = { getItem: (k) => s[k] ?? null, setItem() {}, removeItem() {} }; try { return fn(); } finally { delete globalThis.localStorage; } };
const local = (iso) => { const d = new Date(iso); return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'); };
test('avisos del día: resumen, urgente, a su hora, citas 30 min antes y lo de mañana', () => {
  const items = A.build(ctx), of = (re) => items.filter((x) => re.test(x.title + ' ' + x.body));
  const morning = items.find((x) => x.tag === 'casa-manana-' + D);
  assert.ok(morning && local(morning.at) === '9:00' && /Barrer entrada/.test(morning.body), 'resumen a las 9');
  assert.ok(!/Fuente|fontanero/.test(morning.body), 'lo que ya avisa aparte no se repite en el resumen');
  assert.equal(local(items.find((x) => x.tag === 'casa-urgente-' + D).at), '13:00');
  assert.equal(local(of(/Llamar al fontanero/)[0].at), '17:30');
  assert.equal(local(of(/Dentista/)[0].at), '10:30');
  assert.equal(items.find((x) => x.tag === 'casa-noche-' + D), undefined, 'la noche, apagada de serie');
  const night = withPrefs({ manana: true }, () => A.build(ctx)).find((x) => x.tag === 'casa-noche-' + D);
  assert.ok(night && local(night.at) === '21:00' && /Poner la lavadora/.test(night.body));
  assert.ok(of(/Pipeta/).length === 1);
  assert.equal(of(/Hecha/).length, 0, 'lo hecho no avisa');
  assert.ok(items.every((x, i) => i === 0 || items[i - 1].at <= x.at), 'en orden');
});
test('no programa nada del pasado', () => {
  const past = { ...ctx, today: '2020-01-01', tasks: [{ id: 'a', title: 'Vieja', date: '2020-01-01', time: '10:00' }], events: [], pets: [] };
  assert.deepEqual(A.build(past), []);
});
test('preferencias del móvil: tipos apagados y solo lo mío', () => {
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const c = { ...ctx, me: 'yo', tasks: [...ctx.tasks, { id: 'j', title: 'Tarea de Juanma', date: D, time: '18:00', who: 'juanma' }, { id: 'b', title: 'De los dos', date: D, time: '19:00', who: 'ambos' }] };
  let items = A.build(c);
  assert.ok(!items.some((x) => /Tarea de Juanma/.test(x.title)), 'solo lo mío y lo de los dos');
  assert.ok(items.some((x) => /De los dos/.test(x.title)));
  A.setPrefs({ types: { resumen: false } });
  items = A.build(c);
  assert.ok(!items.some((x) => /^casa-manana-/.test(x.tag)), 'sin resumen');
  A.setPrefs({ mine: false, types: { resumen: true } });
  assert.ok(A.build(c).some((x) => /Tarea de Juanma/.test(x.title)), 'todo');
  assert.match(A.timerBody('Secadora'), /Saca la ropa/);
  assert.match(A.timerBody('Lavadora de arriba'), /tender/);
  delete globalThis.localStorage;
});
test('limpieza elegida: sin acumular, elige por la mañana y lo que queda por la tarde', () => {
  const on = JSON.stringify({ v: 2, types: { elegir: true, elegido: true, manana: true } });
  globalThis.localStorage = { getItem: (k) => k === 'casa-avisos-prefs' ? on : null, setItem: () => {}, removeItem: () => {} };
  const soft = (t) => /Limpiar/.test(t.title) && !t.urgent;
  const tasks = [
    { id: 'b', title: 'Limpiar baño', date: add(D, -9), repeat: 'weekly' },
    { id: 'h', title: 'Limpiar horno', date: add(D, -20) },
    { id: 's', title: 'Limpiar sábanas', date: D1 },
    { id: 'c', title: 'Llamar al seguro', date: D },
    { id: 'n', title: 'Pagar la luz', date: D1 },
  ];
  const sug = [{ task: tasks[1], since: null, late: 20 }, { task: tasks[0], since: 16, late: 9 }];
  const base = { today: D, addDays: add, tasks, events: [], pets: [], minutes: () => 15, soft, suggest: () => sug };
  // Sin elegir nada
  let items = A.build({ ...base, picks: [] }), tag = (k) => items.find((x) => x.tag === k);
  assert.equal(tag('casa-manana-' + D).body, 'Llamar al seguro · unos 15 min', 'lo atrasado no elegido no suma');
  assert.match(tag('casa-elegir-' + D).body, /Lo que más falta hace: «Limpiar horno» \(tocaba hace 20 días\)/);
  assert.equal(tag('casa-elegido-' + D), undefined, 'sin elegir no hay recordatorio de tarde');
  assert.equal(tag('casa-noche-' + D).body, 'Pagar la luz', 'mañana toca: solo lo fijo');
  assert.ok(tag('casa-elegir-' + D1), 'mañana también invita a elegir');
  // Eligiendo el baño
  items = A.build({ ...base, picks: ['b'] }); 
  assert.equal(tag('casa-manana-' + D).body, 'Llamar al seguro · Limpiar baño · unos 30 min');
  assert.equal(tag('casa-elegir-' + D), undefined, 'lo elegido ya va en el resumen: no se avisa dos veces');
  const eve = tag('casa-elegido-' + D);
  assert.ok(eve && local(eve.at) === '21:00' && eve.body === 'Limpiar baño');
  // Ya hecho hoy: no se recuerda
  items = A.build({ ...base, picks: ['b'], tasks: tasks.map((t) => t.id === 'b' ? { ...t, date: add(D, 7), lastDone: D } : t) });
  assert.equal(tag('casa-elegido-' + D), undefined);
  delete globalThis.localStorage;
});
test('Ringo: un solo aviso con antelación (vacuna anual, 2 semanas antes)', () => {
  const pets = [{ id: 'v', name: 'Vacuna de la rabia', due: add(D, 14), time: '', warn: 14 }];
  const items = A.build({ ...ctx, pets }).filter((x) => /Vacuna/.test(x.title));
  assert.equal(items.length, 1);
  assert.match(items[0].body, /dentro de 2 semanas.*Pide cita/);
  assert.equal(A.build({ ...ctx, today: add(D, 1), pets }).filter((x) => /Vacuna/.test(x.title)).length, 0);
});
test('Ringo: cita apuntada avisa 1 semana antes y la víspera, además de 1 hora antes', () => {
  const pets = [{ id: 'c', name: 'Vacuna de la rabia', due: add(D, 7), time: '10:30', appt: true }];
  const week = A.build({ ...ctx, pets }).filter((x) => /Vacuna/.test(x.title));
  assert.equal(week.length, 1); assert.match(week[0].body, /1 semana.*10:30/);
  const eve = A.build({ ...ctx, today: add(D, 6), pets }).filter((x) => /Vacuna/.test(x.title));
  assert.deepEqual(eve.map((x) => x.tag).sort(), ['casa-p-c-' + add(D, 7), 'casa-pa1-c-' + add(D, 7)].sort());
  assert.equal(local(eve.find((x) => /pa1/.test(x.tag)).at), '21:00');
  assert.equal(local(eve.find((x) => /casa-p-/.test(x.tag)).at), '9:30');
  // Sin cita apuntada (solo calculada): no hay aviso previo
  assert.equal(A.build({ ...ctx, pets: [{ ...pets[0], appt: false }] }).filter((x) => /Vacuna/.test(x.title)).length, 0);
});
test('avisos elegidos a mano: varios por cita (1 h, 2 h, el día antes) y sin el aviso fijo de 30 min', () => {
  const D2 = add(D, 1);
  const events = [{ id: 'e', title: 'Dentista', date: D2, time: '11:00', alerts: [60, 120, 1440] }];
  const alerts = [{ kind: 'citas', id: 'e', title: '📅 Dentista', date: D2, time: '11:00', alerts: [60, 120, 1440] }];
  const items = A.build({ ...ctx, events, alerts }).filter((x) => /Dentista/.test(x.title));
  assert.deepEqual(items.map((x) => local(x.at)), ['11:00', '9:00', '10:00']);
  assert.deepEqual(items.map((x) => x.body), ['Mañana a las 11:00', 'Dentro de 2 horas (11:00)', 'Dentro de 1 hora (11:00)']);
  // Lejos (más de 48 h): todavía no se programa, salvo el aviso que cae dentro
  const far = [{ kind: 'citas', id: 'f', title: '📅 Vet', date: add(D, 7), time: '10:30', alerts: [10080, 1440] }];
  assert.deepEqual(A.build({ ...ctx, events: [], alerts: far }).filter((x) => /Vet/.test(x.title)).map((x) => x.body), ['Dentro de 1 semana: ' + add(D, 7).split('-').reverse().slice(0, 2).join('/') + ' a las 10:30']);
  // Ringo con avisos propios: no se suman los automáticos
  const pets = [{ id: 'p', name: 'Vacuna', due: D2, time: '10:30', appt: true, custom: true }];
  assert.equal(A.build({ ...ctx, pets, alerts: [] }).filter((x) => /Vacuna/.test(x.title)).length, 0);
});
test('cada cosa avisa una sola vez al día y por la mañana hay un solo resumen', () => {
  const alerts = [{ kind: 'hora', id: 'm2', title: '✅ Médico', date: D, time: '12:00', alerts: [60] }];
  const c = { ...ctx, alerts, pets: [{ id: 'p', name: 'Pastilla', due: D }], events: [...ctx.events, { id: 'g', title: 'Ringo: Peluquería', date: D, time: '10:00', alerts: undefined }],
    tasks: [...ctx.tasks, { id: 'm2', title: 'Médico', date: D, time: '12:00', alerts: [60] }, { id: 'uh', title: 'Pagar multa', date: D, time: '10:00', urgent: true }],
    nudges: () => [{ icon: '❗', text: 'Urgente: «Fuente de Ringo».' }, { icon: '🐶', text: 'Ringo: «Pastilla».' }, { icon: '🌧️', text: 'Mañana llueve.' }] };
  const today = A.build(c).filter((x) => new Date(x.at) < new Date(D1 + 'T00:00:00')), text = (x) => x.title + ' ' + x.body;
  for (const w of ['Fuente de Ringo', 'Pastilla', 'fontanero', 'Dentista', 'Médico', 'Pagar multa', 'Barrer entrada']) assert.equal(today.filter((x) => text(x).includes(w)).length, 1, w + ' una sola vez');
  assert.equal(today.filter((x) => /^casa-(manana|elegir|elegido|noche)-/.test(x.tag)).length, 1, 'un solo resumen: ' + today.map((x) => x.tag + ' ' + x.at));
  assert.ok(today.some((x) => /Mañana llueve/.test(x.body)));
});
test('ajustes guardados con la versión anterior: los resúmenes de más se apagan una vez y se pueden volver a encender', () => {
  const s = { 'casa-avisos-prefs': JSON.stringify({ types: { manana: true, elegir: true, urgente: false } }) };
  globalThis.localStorage = { getItem: (k) => s[k] ?? null, setItem: (k, v) => { s[k] = v; }, removeItem() {} };
  assert.equal(A.prefs().types.manana, false); assert.equal(A.prefs().types.urgente, false, 'lo que estaba apagado sigue apagado'); assert.equal(A.prefs().types.ringo, true);
  A.setPrefs({ types: { manana: true } }); assert.equal(A.prefs().types.manana, true); assert.equal(A.prefs().types.urgente, false);
  delete globalThis.localStorage;
});
test('«Los dos» avisa en los dos móviles; lo de uno, solo en el suyo', () => {
  const tasks = [{ id: 'd', title: 'Reunión', date: D, time: '23:58' }, { id: 'j', title: 'Taller', date: D, time: '23:58' }];
  const c = (me) => ({ today: D, addDays: add, me, tasks, events: [], pets: [], owner: (t) => (t.id === 'd' ? 'ambos' : 'juanma') });
  const got = (me) => A.build(c(me)).filter((x) => x.tag.startsWith('casa-t-')).map((x) => x.title).sort();
  assert.deepEqual(got('yo'), ['⏰ Reunión']); assert.deepEqual(got('juanma'), ['⏰ Reunión', '⏰ Taller']);
});
test('el turno decide a quién avisa, y las caducidades van en el resumen', () => {
  const tasks = [{ id: 'a', title: 'Barrer', date: D, who: 'ambos' }, { id: 'b', title: 'Fregar', date: D, who: 'ambos' }];
  const c = (me) => ({ today: D, addDays: add, me, tasks, events: [], pets: [], owner: (t) => (t.id === 'a' ? 'yo' : 'juanma'), expiring: (d) => (d === D ? ['Yogures'] : []) });
  const body = (me) => A.build(c(me)).find((x) => x.tag === 'casa-manana-' + D).body;
  assert.match(body('yo'), /^Barrer · .*Caduca pronto: Yogures/); assert.match(body('juanma'), /^Fregar · /);
});
