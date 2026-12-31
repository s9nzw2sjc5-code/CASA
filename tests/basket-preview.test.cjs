const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
// Calculations tested from source without touching browser state or network.
const source=fs.readFileSync(require.resolve('../casa/cocina.js'),'utf8'),code=source.slice(source.indexOf('function ckPackSize('),source.indexOf('function ckPreview('));
const ctx={norm:s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()};vm.createContext(ctx);vm.runInContext(code,ctx);
const day='2026-12-31',milk=['a','Leche entera','Botella',.96,1,'l',.96,'l',0,'',false,0,[],false,false],lidl={c:'b',n:'Leche entera 1000 ml',k:'1000 ml',p:.90,f:'2026-12-30',e:'2027-01-03'},mc={p:[milk],byId:new Map([['a',milk]])};
const p=(items,buys=[],m=mc,l={items:[lidl]})=>ctx.ckBasketPreview(items,buys,m,l,day);
test('previsión solo de cesta pendiente y separada de importe registrado',()=>{const items=[{id:'one',mid:'a',units:2,name:'Leche entera'},{id:'paid',mid:'a',units:1},{id:'unknown',name:'pan',units:1}],original=JSON.stringify(items);const x=p(items,[{total:3,cartItemIds:['paid']}]);assert.equal(x.cents,192);assert.equal(x.excluded,1);assert.equal(x.missing.length,1);assert.equal(x.pairs.length,1);assert.equal(x.pairs[0].merc,192);assert.equal(x.pairs[0].lidl,180);assert.equal(JSON.stringify(items),original)});
test('no estima importes con catálogo obsoleto o cantidad desconocida',()=>{const a=[{id:'one',mid:'a',units:2},{id:'two',mid:'a'},{id:'l',lidlCode:'b',units:1,listId:'lidl'}];assert.equal(p(a,[],null,null).missing.length,3);assert.equal(p(a).missing.length,1);assert.equal(p(a).cents,282)});
test('no compara cantidades desiguales ni futuras ni variantes de marca',()=>{const items=[{id:'one',mid:'a',units:2}];for(const off of [{...lidl,k:'1 kg'},{...lidl,k:'500 ml'},{...lidl,f:'2027-01-02'},{...lidl,n:'Leche entera otra marca'}])assert.equal(p(items,[],mc,{items:[off]}).pairs.length,0);assert.equal(p(items,[],mc,{items:[lidl,{...lidl,c:'c'}]}).pairs.length,0)});
test('rechaza importes aproximados o productos fuera de zona',()=>{for(const pos of [10,14]){const raw=milk.slice();raw[pos]=true;assert.equal(p([{id:'one',mid:'a',units:1}],[],{p:[raw],byId:new Map([['a',raw]])}).missing.length,1)}});
test('estimación visual separa precios vigentes, anteriores, desconocidos y ya pagados',()=>{
 const purchases=[{total:5,cartItemIds:['paid']}],items=[{id:'current',price:100},{id:'old',price:4.15},{id:'unknown'},{id:'zero',price:0},{id:'paid',price:5}],before=JSON.stringify(items);
 const c={CasaInsights:{purchases:()=>purchases},S:{},today:()=>day,eur:x=>String(x)};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('function shoppingPrices('),source.indexOf('function ckForecastHTML(')),c);
 const prices=c.shoppingPrices(items,{known:[{item:items[0],cents:125}]});
 assert.deepEqual(JSON.parse(JSON.stringify(c.shoppingPriceSummary(items,prices))),{cents:540,known:2,missing:2,paid:1,old:1});
 assert.equal(c.shoppingPriceLabel(prices.get('unknown')),'Sin precio');assert.equal(c.shoppingPriceLabel(prices.get('paid')),'Registrado');assert.equal(c.shoppingPriceSummary([items[2]],prices).known,0);assert.equal(before,JSON.stringify(items));
});
