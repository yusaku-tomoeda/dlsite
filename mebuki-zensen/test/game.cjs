const assert=require('node:assert/strict'),fs=require('node:fs');
const D=require('../game/engine');
const put=(g,x,y,k='block')=>D.place(g,D.plan(g,x,y,false,k));
let checks=0;
for(const k of Object.keys(D.shapes))for(let y=0;y<D.W;y++)for(let x=0;x<D.W;x++){
 const a=D.footprint(x,y,false,k);
 assert.equal(new Set(a).size,D.cost(k));assert.ok(a.every(i=>i>=0&&i<D.N));
 checks++;
}
assert.deepEqual(Object.keys(D.shapes),['block','diamond','single']);
for(const k of Object.keys(D.shapes)){
 const g=D.newGame(1337);
 const cost=k==='single'?1:4;
 assert.equal(D.cost(k),cost);
 assert.ok(put(g,5,8,k));
 assert.equal(g.energy,100-cost);
 assert.equal(g.board.filter(Boolean).length,cost);
 const initial=g.board;
 D.life(g);
 assert.equal(g.totalBirths,0);
 if(k==='single')assert.ok(!g.board.some(Boolean));
 else assert.deepEqual(g.board,initial);
}
// Old saves and intentional combinations still follow the original Life rules.
const g=D.newGame(42);
for(const [x,y] of [[5,8],[6,8],[5,9]])assert.ok(put(g,x,y,'single'));
const saved=D.restore(JSON.parse(JSON.stringify(g)));
D.life(saved);
assert.equal(saved.totalBirths,1);
assert.ok(saved.board[D.index(6,9)]);
for(const k of ['standard','survival','endless']){
 const a=D.newGame(42,k);
 for(const [x,y,k] of [[8,9,'diamond'],[4,5,'block'],[14,18,'single'],[4,17,'diamond'],[5,22,'block']])assert.ok(put(a,x,y,k));
 a.phase='fight';
 for(let i=0;i<38;i++){
   D.advance(a,133.5+i*12);
   const b=D.restore(JSON.parse(JSON.stringify(a)));
   D.advance(a,421);D.advance(b,421);
   assert.deepEqual(a,b);
 }
}
const src=['ui','dialogs','engine','game','render','garden'].map(k=>fs.readFileSync('game/'+k+'.js','utf8')).join('\n');
assert.doesNotMatch(src,/％|[0-9][%](?![0-9])|の確率で/);
console.log('Footprints:',checks,'・no births from isolated presets・3-mode save parity・Japanese copy');
