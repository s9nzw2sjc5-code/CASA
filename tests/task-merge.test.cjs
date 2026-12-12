// Dos móviles y la misma tarea: la marca de «hecha» nunca se pierde al juntar los cambios.
const test=require('node:test'),assert=require('node:assert/strict');
require('../casa/cleaning-links.js');
const {mergeTask}=globalThis.CasaCleaningLinks;
const base={id:'t1',title:'Limpiar baño',repeat:'weekly',date:'2026-12-10',lastDone:'2026-12-03',lastDoneAt:1,doneLog:[{day:'2026-12-03',at:1,by:'Mari'}]};
test('uno la marca hecha y el otro la retoca: se conserva la marca y la fecha nueva',()=>{
 const done={...base,date:'2026-12-19',lastDone:'2026-12-12',lastDoneAt:5,lastDoneBy:'Mari',doneLog:[...base.doneLog,{day:'2026-12-12',at:5,by:'Mari'}]};
 const edited={...base,notes:'con lejía',date:'2026-12-11'};
 for(const [l,r] of [[edited,done],[done,edited]]){
  const m=mergeTask(base,l,r);
  assert.equal(m.lastDone,'2026-12-12');assert.equal(m.lastDoneAt,5);assert.equal(m.date,'2026-12-19');
  assert.equal(m.notes,'con lejía');assert.equal(m.doneLog.length,2);
 }
});
test('los dos la marcan: gana la más reciente y el historial tiene las dos',()=>{
 const a={...base,date:'2026-12-18',lastDone:'2026-12-11',lastDoneAt:3,doneLog:[...base.doneLog,{day:'2026-12-11',at:3,by:'Juanma'}]};
 const b={...base,date:'2026-12-19',lastDone:'2026-12-12',lastDoneAt:5,doneLog:[...base.doneLog,{day:'2026-12-12',at:5,by:'Mari'}]};
 const m=mergeTask(base,a,b);
 assert.equal(m.lastDone,'2026-12-12');assert.equal(m.date,'2026-12-19');
 assert.deepEqual(m.doneLog.map(e=>e.day),['2026-12-03','2026-12-11','2026-12-12']);
});
test('tarea suelta: hecha en un móvil y renombrada en otro sigue hecha',()=>{
 const b={id:'s',title:'Ibi',repeat:'none',done:false,doneAt:null};
 const m=mergeTask(b,{...b,title:'IBI'},{...b,done:true,doneAt:'2026-12-12',doneBy:'Mari'});
 assert.equal(m.done,true);assert.equal(m.doneAt,'2026-12-12');assert.equal(m.title,'IBI');
});
test('si solo cambia uno, queda tal cual',()=>{
 const l={...base,notes:'x'};assert.deepEqual(mergeTask(base,l,base),l);assert.deepEqual(mergeTask(base,base,l),l);
});
