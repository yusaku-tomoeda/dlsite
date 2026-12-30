'use strict';
// Run with node test.cjs. No browser or packages needed.
const check=require('node:assert/strict');
const D=require('../game/engine.js');
const baseHP={normal:10,fast:6,tank:22,split:12,small:4,eater:14,shock:16,bomb:12,boss:42};
const hpGain=type=>({tank:4,boss:6}[type]??2);
for(const [type,hp] of Object.entries(baseHP))check.equal(D.types[type][1],hp);
// Set up a finishing blow when testing on-kill effects in isolation.
function spawnWounded(g,hp){
  D.moveEnemies(g,0);
  for(const e of g.enemies){
    check(e.hp>hp);
    e.hp=hp;
  }
}
function simulate(g,n){
  const copy=structuredClone(g);
  for(let i=0;i<n;i++)D.life(copy);
  return copy;
}
check.equal(D.W,D.H);
{
  const g=D.newGame(5);
  g.board=Array(53*33).fill(null);
  g.board[16*53+12]={spent:1};
  g.board[16*53+6]={spent:1};
  g.board[16*53+46]={spent:0};
  g.airborne=[{from:6,to:8},{from:22,to:46}];
  g.wave=8;g.energy=8;
  D.restore(g);
  check.equal(g.board.length,D.N);
  check.equal(g.board[D.index(5,D.Y)].spent,1);
  check.deepEqual(g.airborne,[{from:D.index(1,3),to:D.index(1,3)}]);
  check.equal(g.energy,9);
  check.equal(g.wave,8);
  check(g.queue.every(e=>D.inside(e.x,e.y)));
  check.deepEqual(D.restore(structuredClone(g)),g);
}
const put=(g,x,y,erase=false)=>D.place(g,D.plan(g,x,y,erase));
{
  const legacy=D.newGame(42);
  delete legacy.mode;delete legacy.frameMs;delete legacy.enemyHPScale;
  check.deepEqual(D.restore(legacy),D.newGame(42,'standard'));
  check.throws(()=>D.newGame(1,'unknown'));
}
// Continuous modes have no research or wave-clear transitions, even if all
// enemies have died. In-flight movement and outstanding spawns survive a reload.
for(const mode of ['survival','endless']){
  const g=D.newGame(2,mode);
  check.equal(D.elapsedMs(g),0);
  D.advance(g,1000);
  check.equal(D.elapsedMs(g),0);
  check.equal(D.bounty(g),0);
  g.phase='research';
  check(!D.buy(g,0));check(!D.buy(g,'heal'));check(!D.nextWave(g));
  g.phase='fight';
  D.advance(g,87);
  check.equal(g.spawned,2);
  const legacy=structuredClone(g);
  delete legacy.enemyHPScale;
  for(const e of legacy.enemies){e.max/=2;e.hp=e.max-2}
  D.restore(legacy);
  check(legacy.enemies.every(e=>e.max===10&&e.hp===6));
  check.deepEqual(D.restore(structuredClone(legacy)),legacy);
  const restored=D.restore(JSON.parse(JSON.stringify(g)));
  D.advance(g,8111);
  for(const t of [100,13,7698,300])D.advance(restored,t);
  check.deepEqual(g,restored);
  g.enemies=[];
  D.tick(g);
  check.equal(g.phase,'fight');
  check.equal(D.score(g).time,0);
  D.advance(g,60000-D.elapsedMs(g));
  check.equal(D.score(g).time,10000);
  D.advance(g,100);
  check(g.rainfall>0&&g.fx.some(f=>f.kind==='rain'));
  check.equal(g.gen,g.tick);
  check.equal(g.wave,1);
  check.equal(g.phase,'fight');
  check.equal(g.killEnergy,0);
  g.hp=1;g.enemies=[];
  g.queue=[{type:'normal',x:D.X-1,y:D.Y,at:g.tick},{type:'normal',x:0,y:0,at:g.tick}];
  D.advance(g,10000);
  check.equal(g.phase,'lost');check.equal(g.hp,0);
  check.equal(D.score(g).hp,0);
  const end=structuredClone(g);
  D.advance(g,60000);D.tick(g);
  check.deepEqual(g,end);
}
// Exercise the real schedule through the deadline, including rain, regeneration,
// natural births and split offspring. Both runs follow identical placements.
for(const mode of ['survival','endless']){
  const g=D.newGame(2654435761,mode);
  for(const d of [3,7,11,15]){
    const offset=d%8===3?-1:0;
    put(g,D.X-d-1,D.Y+offset);
    put(g,D.X-d-1,D.Y-d-1);
    if(d>=7)for(const dy of [-4,4])put(g,D.X-d-1,D.Y+offset+dy);
  }
  g.phase='fight';
  let bosses=0;
  const arrivals=new Set();
  function reinforce(){
    if(g.tick%12)return;
    for(const e of g.enemies){
      if(e.wait)continue;
      const x=Math.round(e.x),y=Math.round(e.y);
      if(Math.abs(D.X-x)>Math.abs(D.Y-y))put(g,x+(x<D.X?1:-2),y);
      else put(g,x,y+(y<D.Y?1:-2));
    }
  }
  for(let t=0;t<2368;t++){
    reinforce();
    if(g.queue[0]?.at===t){
      const [a,b]=g.queue;
      check.equal(b.at,t);
      arrivals.add(a.side);arrivals.add(b.side);
      if(a.type==='boss')bosses+=2;
      D.moveEnemies(g,0);
      const e=g.enemies.at(-1),minute=Math.floor(t*380/60000);
      const baseSpeed=D.types[e.type][2];
      check.equal(e.hp,baseHP[e.type]+Math.floor(minute/3)*hpGain(e.type));
      check.equal(e.max,e.hp);
      check(Math.abs(e.speed-baseSpeed*(1+minute/100))<1e-10);
    }
    D.tick(g);
    check.equal(g.phase,'fight');
    check(g.queue.length<=8);
  }
  check.equal(bosses,6);check.equal(arrivals.size,8);
  check.equal(D.elapsedMs(g),899840);
  D.advance(g,159);
  check.equal(g.phase,'fight');check.equal(D.score(g).minutes,14);
  const nearEnd=D.restore(JSON.parse(JSON.stringify(g)));
  D.advance(g,1);
  check.equal(D.elapsedMs(g),900000);
  check.equal(D.score(g).minutes,15);
  if(mode==='survival'){
    check.equal(g.phase,'won');check.equal(g.gen,2368);
    check.equal(g.queue.length,0);
    check.equal(D.score(g).total,g.totalBirths+200*g.kills+150000+g.hp*500);
    D.advance(nearEnd,5000);check.deepEqual(nearEnd,g);
  }else{
    check.equal(g.phase,'fight');check.equal(D.score(g).hp,0);
    const count=g.spawned;
    D.advance(g,60000,reinforce);
    check(g.spawned>count);
    check.equal(g.phase,'fight');
    D.advance(g,3600000);
    check.equal(g.phase,'lost');check.equal(g.hp,0);
  }
}
check(D.difficulty(61).hpTiers>D.difficulty(31).hpTiers);
check.equal(D.difficulty(61).interval,5);
check.equal(D.difficulty(61).speedBonus,30);
// The first birth rolls just below and just above the 9.5% star threshold.
for(const [seed,kind] of [[2216,'star'],[2217,'thorn']]){
  const g=D.newGame(42);
  g.birthSeed=seed;
  put(g,6,D.Y);
  put(g,6,D.Y,true);
  D.life(g);
  check.equal(D.plantKind(g.board[D.index(6,D.Y)]),kind);
}
{
  const g=D.newGame(42);
  g.birthSeed=1972; // First natural birth is a star flower.
  put(g,6,D.Y);
  check(!g.board.some(c=>c?.enhanced));
  put(g,6,D.Y,true);
  check.equal(D.score(g).total,0);
  const before=structuredClone(g);
  const future=simulate(g,1);
  check.deepEqual(g,before);
  D.life(g);
  check.deepEqual(g,future);
  const i=D.index(6,D.Y),c=g.board[i];
  check(c.enhanced);
  check.equal(g.enhancedBirths,1);
  check.equal(D.score(g).total,1);
  const oldSave=structuredClone(g);
  delete oldSave.totalBirths;
  check.equal(D.score(D.restore(oldSave)).total,1);
  check.equal(c.spent,0);
  check.equal(D.maxHealth(c),3);
  check.equal(D.counter(g,c),4);
  check.deepEqual(D.restore(JSON.parse(JSON.stringify(g))),g);
  const sparse=structuredClone(g),dense=structuredClone(g);
  put(sparse,7,D.Y,true);put(sparse,7,D.Y+1,true);
  D.life(sparse);check.equal(sparse.board[i],null);
  check(D.place(dense,D.plan(dense,5,D.Y,false,'single')));
  D.life(dense);check.equal(dense.board[i],null);
  const mixed=structuredClone(g);
  mixed.phase='fight';
  mixed.queue=[{type:'tank',side:0,x:5,y:D.Y,at:0}];
  D.tick(mixed);
  check.equal(mixed.enemies[0].hp,15); // 22 - (4 + 3)
  check.equal(mixed.destroyed,2);
  g.phase='fight';
  g.queue=[{type:'normal',side:0,x:5,y:D.Y,at:0}];
  spawnWounded(g,6);
  D.tick(g);
  check.equal(g.kills,1);
  check.deepEqual(D.score(g),{cleared:1,births:1,kills:200,waves:10000,hp:0,total:10201});
  check.equal(g.destroyed,1);
  check(g.board.includes(c)&&c.enhanced);
  check.equal(D.maxHealth(c)-c.damage,1);
  const frames=[];
  D.nextWave(g,state=>frames.push(structuredClone(state)));
  check.equal(D.score(frames[0]).total,10201);
  check.equal(D.score(frames[1]).total,10201);
  check.equal(D.score(g).total,10201+g.births);
  check.equal(D.score(D.restore(structuredClone(g))).total,D.score(g).total);
  check.equal(frames[0].enhancedBirths,0);
  check.deepEqual(frames[0].board.find(cell=>cell?.enhanced),c);
  check.deepEqual(simulate(frames[1],3),g);
}
{
  const g=D.newGame(123);
  delete g.birthSeed;delete g.enhancedBirths;
  delete g.scatterSeed;delete g.rainfall;delete g.spores;
  delete g.airborne;delete g.sporeSeed;
  D.restore(g);
  check.deepEqual(g.airborne,[]);check(Number.isInteger(g.sporeSeed));
  const seed=g.scatterSeed;
  check(Number.isInteger(seed));
  // Each isolated blinker creates two new cells per generation.
  for(const y of [4,10,22,28])for(const x of [4,10,16,22,28]){
    for(let dx=-1;dx<=1;dx++)check(D.place(g,D.plan(g,x+dx,y,false,'single')));
  }
  const byKind={star:0,thorn:0,cotton:0,lily:0};
  let released=0,cottonDeaths=0,cottonTriggers=0;
  for(let t=0;t<500;t++){
    const before=g.board;
    D.life(g);
    // Isolate the blinker sample from subsequent germination.
    const counts=new Map();
    for(const {from} of g.airborne)counts.set(from,(counts.get(from)||0)+1);
    for(let i=0;i<D.N;i++)if(before[i]&&!g.board[i]){
      const n=counts.get(i)||0;
      if(D.plantKind(before[i])==='cotton'){
        check(n===0||n===2);
        if(n===2)cottonTriggers++;
        cottonDeaths++;
      }else{
        check(n<=1);
        released+=n;
      }
    }
    g.airborne=[];
    for(const c of g.board)if(c?.enhanced&&c.born===g.gen)byKind[D.plantKind(c)]++;
  }
  check.equal(Object.values(byKind).reduce((a,b)=>a+b),g.enhancedBirths);
  check.deepEqual(D.flowerRates,{star:9.5,thorn:5,cotton:5,lily:0.5});
  for(const [k,n] of Object.entries(byKind))check(Math.abs(n/g.births-D.flowerRates[k]/100)<.005);
  check.equal(g.energy,100-60+g.lilyEnergy); // No refunds for natural deaths.
  console.log('Flowers:',byKind);
  check.equal(g.births,20000);
  check.equal(g.deaths,g.births);
  check.equal(g.seed,123);
  check.equal(g.scatterSeed,seed);
  check.equal(g.spores,0);check.equal(g.rainfall,0);
  check.equal(D.enhancedChance,.20);
  check(Math.abs(g.enhancedBirths/g.births-D.enhancedChance)<.01);
  check.equal(D.naturalSporeChance,.04);
  check.equal(D.cottonSpores.naturalChance,.10);
  check(cottonDeaths>0);
  check(Math.abs(cottonTriggers/cottonDeaths-D.cottonSpores.naturalChance)<.03);
  check(Math.abs(released/(g.deaths-cottonDeaths)-.04)<.005);
  console.log('Natural spores: 2 each from',cottonTriggers,'of',cottonDeaths,'cotton deaths,',released,'from',g.deaths-cottonDeaths,'other deaths');
  console.log('Enhanced cells:',g.enhancedBirths,'of',g.births,'natural births');
}
{
  const old=D.newGame(23);
  old.board[0]={spent:0,born:0,damage:1,enhanced:true};
  delete old.lilyEnergy;
  D.restore(old);
  check.equal(D.plantKind(old.board[0]),'star');
  check.equal(D.maxHealth(old.board[0]),3);
  check.equal(old.lilyEnergy,0);
}
{
  const flower=kind=>({spent:0,born:0,damage:0,enhanced:true,kind});
  const i=D.index(6,6);
  const blooming=kind=>{
    const g=D.newGame(456);
    put(g,6,6);
    g.board[i]=flower(kind);
    return g;
  };
  const attack=(g,n=1)=>{
    g.phase='fight';
    g.queue=Array.from({length:n},()=>({type:'boss',side:0,x:5,y:5,at:0}));
    D.tick(g);
  };
  // A block has three neighbors. A diamond has exactly two, even at combat time.
  const block=blooming('thorn');
  check.equal(D.counter(block,block.board[i]),5);
  attack(block);
  check.equal(block.enemies[0].hp,37);
  const diamond=D.newGame(456);
  D.place(diamond,D.plan(diamond,7,6,false,'diamond'));
  diamond.board[i]=flower('thorn');
  check.equal(D.counter(diamond,diamond.board[i]),7);
  attack(diamond);
  check.equal(diamond.enemies[0].hp,35);
  for(const kind of ['cotton','lily']){
    const g=blooming(kind);
    check.equal(D.maxHealth(g.board[i]),2);
    check.equal(D.counter(g,g.board[i]),3);
    attack(g,2);
    check.equal(g.destroyed,1);
    check.equal(g.lilyEnergy,0);check.equal(g.energy,96);
    check.equal(g.airborne.length,kind==='cotton'?3:1);
    check(g.airborne.every(f=>f.from===i&&f.born===g.gen));
    check.equal(g.spores,0);
    const later=simulate(g,4);
    check.equal(later.spores,g.airborne.length);
    check.equal(later.board.filter(c=>c?.born===later.gen&&!c.spent&&!c.enhanced).length,later.spores);
    const erased=blooming(kind);
    put(erased,6,6,true);
    check.equal(erased.energy,96);check.equal(erased.spores,0);
    check.equal(erased.airborne.length,0);
    for(const n of [0,4])for(const [seed,expected] of [[2229,2],[2230,0]]){
      const test=D.newGame(42);
      test.sporeSeed=seed; // First rolls fall just below and above 10%.
      test.board[i]=flower(kind);
      for(const offset of [-1,1,-D.W,D.W].slice(0,n))test.board[i+offset]={spent:0,born:0,damage:0};
      const preview=simulate(test,1);
      check.equal(test.energy,100);check.equal(test.lilyEnergy,0);
      D.life(test);
      check.deepEqual(test,preview);
      check.equal(test.board[i],null);check.equal(test.spores,0);
      if(kind==='cotton')check.equal(test.airborne.filter(s=>s.from===i).length,expected);
      check.equal(test.lilyEnergy,kind==='lily'?1:0);
      check.equal(test.energy,100+test.lilyEnergy);
    }
  }
}
{
  // Two deaths from one attack. A wave break and its three rain generations
  // preserve both flights, with no early germination or double award on reload.
  const g=D.newGame(2);
  put(g,6,D.Y);
  g.phase='fight';g.queue=[{type:'normal',side:0,x:5,y:D.Y,at:0}];
  spawnWounded(g,6);
  D.tick(g);
  check.equal(D.sporeGenerations,4);
  check.equal(g.airborne.length,2);check.equal(g.spores,0);
  check.equal(g.births,0);check.equal(g.board.filter(Boolean).length,2);
  check.equal(g.energy,96);
  check(D.nextWave(g));
  check.equal(g.spores,0);
  check.equal(g.airborne.filter(s=>s.born===1).length,2);
  const saved=D.restore(JSON.parse(JSON.stringify(g)));
  const future=simulate(saved,1);
  check.deepEqual(saved,g);
  D.life(g);check.deepEqual(future,g);
  check.equal(g.spores,2);
  check.equal(D.score(g).births,g.births);
  check(!g.airborne.some(s=>s.born===1));
}
{
  // One guaranteed natural spore. A new block fills the drift target in midair.
  const g=D.newGame(22);
  g.sporeSeed=1972;
  D.place(g,D.plan(g,12,12,false,'single'));
  D.life(g);
  check.equal(g.airborne.length,1);
  const target=g.airborne[0].to;
  check(!g.board.some(Boolean));
  check(put(g,target%D.W,Math.floor(target/D.W)));
  const planted=g.board[target];
  for(let t=1;t<=3;t++){
    D.life(g);
    check.equal(g.spores,0);check.equal(g.board.filter(Boolean).length,4);
  }
  D.life(g);
  check.equal(g.board[target],planted);
  check.equal(g.board.filter(Boolean).length,5);
  check.deepEqual(g.board.find(c=>c?.born===g.gen),{spent:0,born:g.gen,damage:0});
  check.equal(g.spores,1);check.equal(g.airborne.length,0);
}
{
  // Rain also works on an empty board. A reload cannot grant it twice.
  const g=D.newGame(11);
  g.phase='research';g.hp=80;
  const saved=structuredClone(g);
  const frames=[];
  check(D.nextWave(g,(state,drops)=>frames.push({state:structuredClone(state),drops})));
  check.equal(frames.length,5);
  check.equal(frames[0].state.rainfall,0);
  const {state,drops}=frames[1];
  check.equal(new Set(drops).size,12);
  check.equal(state.board.filter(Boolean).length,12);
  for(const i of drops){
    check(!D.core(i%D.W,Math.floor(i/D.W)));
    check.deepEqual(state.board[i],{spent:0,born:0,damage:0});
  }
  check.equal(g.gen,3);check.equal(g.rainfall,12);
  check.equal(g.energy,100);check.equal(g.hp,80);check.equal(g.spores,0);
  check.deepEqual(g,simulate(state,3));
  check(D.buy(saved,'heal'));
  check(D.nextWave(saved));
  check.deepEqual(g.board,saved.board);
  const reloaded=D.restore(JSON.parse(JSON.stringify(g)));
  check(!D.nextWave(reloaded));
  check.deepEqual(g,reloaded);
}
for(const phase of ['prep','fight']){
  const g=D.newGame(8);
  g.phase=phase;
  const single=D.plan(g,5,5,false,'single');
  check.equal(single.total,1);
  check.equal(single.sparse,1);
  check(D.place(g,single));
  check.equal(g.energy,99);
  D.life(g);
  check.equal(g.board[D.index(5,5)],null);
  check.equal(g.energy,99);
  const diamond=D.plan(g,9,7,false,'diamond');
  check.deepEqual(diamond.indices,[D.index(9,6),D.index(8,7),D.index(10,7),D.index(9,8)]);
  check.equal(diamond.fragile,0);
  check.equal(diamond.total,4);
  g.enemies=[{x:9,y:8}];
  check(!D.place(g,diamond));
  g.enemies=[];
  check.equal(g.energy,99);
  check(!g.board.some(Boolean));
  check(D.place(g,diamond));
  check.equal(g.energy,95);
  check.deepEqual(simulate(g,100).board,g.board);
  check.equal(g.board[D.index(9,7)],null);
  const center=D.plan(g,9,7,false,'single');
  check.equal(center.dense,1);
  check(D.place(g,center));
  check(!D.place(g,diamond));
  check(!D.place(g,D.plan(g,D.X-2,D.Y,false,'diamond')));
  check(!D.place(g,D.plan(g,D.X,D.Y,false,'single')));
  g.energy=1;
  check(!D.place(g,D.plan(g,0,0,false,'diamond')));
  check(D.place(g,D.plan(g,0,0,false,'single')));
  check.equal(g.energy,0);
}
{
  const g=D.newGame(8);
  check(D.place(g,D.plan(g,0,0,false,'diamond')));
  check(D.place(g,D.plan(g,D.W-1,D.H-1,false,'diamond')));
  check.equal(g.board.filter(Boolean).length,8);
  check(g.board[D.index(1,0)]&&g.board[D.index(0,1)]);
  check(g.board[D.index(D.W-2,D.H-1)]&&g.board[D.index(D.W-1,D.H-2)]);
  check(put(g,1,0,true));check.equal(g.energy,93);
  check.deepEqual(D.strokePoint(10,7,9,7,false,'single'),[10,7]);
  check.deepEqual(D.strokePoint(11,7,9,7,false,'diamond'),[9,7]);
  check.deepEqual(D.strokePoint(12,4,9,7,false,'diamond'),[12,4]);
  check.deepEqual(D.strokePoint(0,0,0,0,false,'diamond'),[1,1]);
}
function runWave(g,reinforce=false){
  g.phase='fight';
  for(let i=0;i<900&&g.phase==='fight';i++){
    // Reinforce in front of advancing enemies every 10 generations.
    if(reinforce&&g.tick%10===0){
      for(const e of g.enemies){
        if(e.wait)continue;
        const x=Math.round(e.x),y=Math.round(e.y);
        const horizontal=Math.abs(D.X-x)>Math.abs(D.Y-y);
        if(horizontal)put(g,x+(x<D.X?1:-2),y);
        else put(g,x,y+(y<D.Y?1:-2));
      }
    }
    D.tick(g);
  }
  check.notEqual(g.phase,'fight','wave must finish');
  check(g.energy>=0&&Number.isFinite(g.energy));
  if(g.phase==='research')check.equal(g.researchUsed,false);
}
for(const phase of ['prep','fight']){
  const g=D.newGame(12);
  g.phase=phase;
  const before=structuredClone(g);
  check(!put(g,D.X-2,D.Y-2)); // Only the fourth square touches the core.
  check.deepEqual(g,before);
  const request=D.plan(g,9,7);
  g.enemies=[{x:10,y:8}];
  check(!D.place(g,request));
  g.enemies=[];
  check.deepEqual(g,before);
  g.energy=3;
  check(!put(g,9,7));
  check.equal(g.energy,3);check(!g.board.some(Boolean));
  g.energy=12;
  check(put(g,9,7));
  for(let i=0;i<10;i++)D.life(g);
  check.equal(g.board.filter(c=>c?.born===0).length,4);
  check.deepEqual(D.strokePoint(10,7,9,7,false),[9,7]);
  check.deepEqual(D.strokePoint(11,7,9,7,false),[11,7]);
  check.deepEqual(D.strokePoint(9,5,9,7,false),[9,5]);
  const next=D.plan(g,11,7);
  check.equal(next.fragile,2);
  check(D.place(g,next)); // Adjacent blocks are allowed, even when crowded.
  check.equal(g.board.filter(c=>c?.born===10).length,4);
  check.equal(g.board.filter(Boolean).length,8);check.equal(g.energy,4);
  for(let x=9;x<13;x++)for(let y=7;y<9;y++)check(g.board[D.index(x,y)]);
  D.life(g);
  check.equal(g.board.filter(c=>c?.born<11).length,4);
  check.equal(g.board.filter(c=>c?.born===11).length,4);
  check.equal(g.board[D.index(10,7)],null);
  check.equal(g.board[D.index(11,7)],null);
  check(!('trace' in g));
}
{
  const g=D.newGame();
  check.equal(D.N,1521);
  check.equal(put(g,D.X,D.Y),false);
  check.equal(g.energy,100);
  check(put(g,6,6));check(!put(g,6,6));
  check.equal(g.energy,96);
  check.equal(g.board.filter(Boolean).length,4);
  check(put(g,6,6,true));
  check.equal(g.energy,97);
  check(!put(g,6,6));
  check.equal(g.energy,97);
  for(const [x,y] of [[6,7],[7,6],[7,7]])check(put(g,x,y,true));
  check.equal(g.energy,100);
  put(g,6,6);
  for(const [x,y] of [[6,7],[7,6],[7,7]])put(g,x,y,true);
  check.equal(D.deathReason(g,D.countNear(g,D.index(6,6))),'過疎');
  D.life(g);
  check.equal(g.energy,99);
  check.equal(g.board[D.index(6,6)],null);
  const legacy=structuredClone(g);
  legacy.trace=Array(D.N).fill(0);
  legacy.trace[D.index(6,6)]=4;
  check.deepEqual(D.restore(legacy),g);
  check(!D.buy(g,0));check.equal(D.bounty(g),0);
  check(!D.buy(g,1));check.equal(g.regen,1.5);
}
{
  const g=D.newGame();
  put(g,6,6);
  const snapshot=structuredClone(g);
  for(const age of [0,3,8,15,30,200,350]){
    const future=simulate(g,age);
    check.deepEqual(g,snapshot);
    check.equal(future.board.filter(Boolean).length,4);
    check.deepEqual(future.board,g.board);
    check.equal(D.health,2);check.equal(D.counter(future),3);
    check.equal(future.board[D.index(6,6)].born,0);
    put(future,6,6,true);
    check.equal(future.energy,97);
    D.life(future);
    const c=future.board[D.index(6,6)];
    check(!('level' in c));check.equal(c.born,age+1);check.equal(future.births,1);
  }
  const mature=simulate(g,30);
  put(mature,4,6);
  for(const [x,y] of [[5,7],[4,6],[4,7]])put(mature,x,y,true);
  check.equal(D.deathReason(mature,D.countNear(mature,D.index(6,6))),'過密');
  mature.perks={crowded:1};
  D.restore(mature);
  check(!('perks' in mature));
  check.equal(D.deathReason(mature,4),'過密');
  D.life(mature);
  check.equal(mature.board[D.index(6,6)],null);
}
{
  const g=D.newGame(23); // Rain produces one lily that dies before the next wave.
  check.equal(g.regen,1.5);
  // Use only one lane so the undefended core survives.
  g.queue=g.queue.filter(e=>e.side===0);
  runWave(g);
  check.equal(g.hp,50);
  const earned=100+Math.floor(g.gen/10)*1.5;
  check.equal(g.energy,earned); // No automatic clear bonus.
  const restored=D.restore(JSON.parse(JSON.stringify(g)));
  check.equal(g.phase,'research');check.equal(g.researchUsed,false);
  const afterRain=100+Math.floor((g.gen+D.rainGenerations)/10)*1.5+1; // One lily withers.
  check(D.buy(g,'heal'));check.equal(g.hp,50+D.healAmount);
  check.equal(g.energy,earned-D.healCost);
  check(!D.buy(g,'heal'));check(!D.buy(g,0));
  const paid=D.restore(JSON.parse(JSON.stringify(g)));
  check(!D.buy(paid,0));check(!D.buy(paid,'heal'));
  check(D.nextWave(g));check.equal(g.lilyEnergy,1);
  check.equal(g.hp,50+D.healAmount);check.equal(g.energy,afterRain-D.healCost);
  check.equal(g.wave,2);check.equal(g.phase,'prep');
  check(!D.nextWave(g));check(!D.buy(g,0));check(!D.buy(g,'heal'));
  check(D.nextWave(restored));
  check.equal(restored.hp,50);check.equal(restored.energy,afterRain);
  check.equal(restored.wave,2);
  check(!D.nextWave(restored));
  check(!D.buy(restored,1));check.equal(restored.regen,1.5);
  check(!D.buy(restored,'heal'));
  restored.phase='fight';restored.queue=[];
  D.tick(restored);
  check.equal(restored.phase,'research');check(D.buy(restored,1));
  check.equal(restored.regen,2);check(!D.buy(restored,'heal'));
}
{
  const g=D.newGame(47);
  g.phase='reward';g.wave=14;
  g.perks={sun:3,bounty:4,power:4,heal:2,shell:1,burst:1,gene:1};
  g.tech[1]=2;g.regen=11;g.offers=['power','sun','heal'];g.bonus=44;
  D.restore(g);
  check(!('offers' in g||'perks' in g||'bonus' in g));
  check.equal(g.energy,100);check.equal(g.regen,2.5);
  check.equal(D.bounty(g),0);check.equal(D.counter(g),3);
  check(!D.buy(g,'heal'));check.equal(g.phase,'research');
  g.hp=97;
  check(D.buy(g,'heal'));check.equal(g.hp,100);
  check.equal(g.energy,100-D.healCost);
  check(D.nextWave(g));
  check.equal(g.wave,15);
  check.equal(g.phase,'prep');
}
{
  // A round of research grants one purchase, even across reloads.
  let g=D.newGame(102);
  check.equal(D.healLimit,3);check.equal(D.healCost,20);check.equal(D.healAmount,15);
  g.phase='research';g.hp=15;g.energy=19;
  check(!D.buy(g,'heal'));check.equal(g.researchUsed,false);
  g.energy=100;
  for(let t=1;t<=D.healLimit;t++){
    check(D.buy(g,'heal'));
    check.equal(g.hp,15+15*t);
    check.equal(g.healsUsed,t);
    check(!D.buy(g,2));
    check(D.nextWave(g));
    check(!D.buy(g,'heal'));
    g.phase='fight';g.queue=[];D.tick(g);
    check.equal(g.phase,'research');
    g=D.restore(JSON.parse(JSON.stringify(g)));
  }
  check(g.energy>=D.healCost);
  check(!D.buy(g,'heal'));check(D.buy(g,2));
  check.equal(D.newGame().healsUsed,0);
}
{
  const g=D.newGame(42);
  check.deepEqual(D.tech.map(t=>t[3]),[2,2,1,2,1,1]);
  g.phase='research';
  check(D.buy(g,3));check.equal(g.hp,110);check.equal(g.max,110);
  check(D.nextWave(g));
  g.phase='fight';g.queue=[];D.tick(g);
  check(D.buy(g,3));check.equal(g.hp,120);check.equal(g.max,120);
  check(D.nextWave(g));
  g.phase='fight';g.queue=[];D.tick(g);check(!D.buy(g,3));
  g.tech=[4,4,4,1,5];g.max=200;g.hp=145;
  delete g.healsUsed;delete g.researchUsed;
  D.restore(g);
  check.deepEqual(g.tech,[2,2,1,2,0,0]);
  check.equal(g.hp,120);check.equal(g.max,120);
  check.equal(g.healsUsed,0);check.equal(g.researchUsed,false);
  const r=D.newGame(1);r.tech=[1,0,0,1,0];
  D.restore(r);D.restore(r);
  check.deepEqual(r.tech,[1,0,0,0,0,0]);check.equal(r.max,100);
  check.equal(D.bounty(r),.5);
  check(D.place(r,D.plan(r,1,1,false,'single')));D.life(r);
  check.equal(r.energy,99);
  for(const phase of ['prep','fight','won','lost']){
    const h=D.newGame(9);h.phase=phase;h.hp=70;
    const before=structuredClone(h);
    for(const id of ['heal',0,1,2,3,4,5])check(!D.buy(h,id));
    check(!D.nextWave(h));
    check.deepEqual(h,before);
  }
}
{
  const g=D.newGame(42);
  g.tech=[1,0,1,0]; // Save from before the two forest upgrades.
  D.restore(g);
  check.deepEqual(g.tech,[1,0,1,0,0,0]);
  g.phase='research';
  check.equal(D.rainLimit(g),4);
  check(D.buy(g,5));check.equal(g.energy,60);
  check(!D.buy(g,4));check.equal(D.rainLimit(g),6);
  check(D.nextWave(g));check.equal(g.rainfall,18);
  g.phase='fight';g.queue=[];D.tick(g);
  check(!D.buy(g,5));check(D.buy(g,4));
  const saved=D.restore(structuredClone(g));
  check.deepEqual(saved.tech,[1,0,1,0,1,1]);
  check(D.nextWave(saved));check.equal(saved.rainfall,18);
  check(!D.buy(saved,4));
}
{
  const g=D.newGame(42);
  g.phase='research';check(D.buy(g,4));check.equal(g.energy,60);
  g.phase='prep';
  let saved=0;
  for(let gen=0;gen<100;gen++){
    g.gen=gen;
    for(let i=0;i<1000;i++)if(!D.deathReason(g,0,i))saved++;
  }
  check.equal(D.sparseChance,.01);
  check(Math.abs(saved/100000-D.sparseChance)<.001);
  g.gen=0;
  const i=g.board.findIndex((_,i)=>!D.deathReason(g,0,i)&&!D.core(i%D.W,Math.floor(i/D.W)));
  check(i>=0);
  const plan=D.plan(g,i%D.W,Math.floor(i/D.W),false,'single');
  check.equal(plan.sparse,0);check(D.place(g,plan));
  check.equal(D.deathReason(g,1,i),'');check.equal(D.deathReason(g,4,i),'過密');
  const preview=simulate(g,1),reload=D.restore(structuredClone(g));
  D.life(reload);
  check.deepEqual(reload,preview);check(preview.board[i]);check.equal(preview.deaths,0);
  g.tech[4]=0;D.life(g);check.equal(g.board[i],null);
}
for(const [wave,phase,expected] of [
  [14,'reward','research'],[15,'prep','prep'],[15,'lost','lost'],
  [15,'reward','won'],[16,'prep','won'],[19,'reward','won'],[20,'won','won']
]){
  const g=D.newGame(1);
  g.wave=wave;g.phase=phase;
  D.restore(g);
  check.equal(g.wave,Math.min(wave,15));
  check.equal(g.phase,expected);
  if(expected==='won')check(!D.nextWave(g));
}
{
  const g=D.newGame();
  put(g,0,0);put(g,D.W-1,0);
  for(const x of [D.W-2,D.W-1,0,1])put(g,x,1,true);
  put(g,D.W-2,0,true);
  D.life(g);
  check(g.board[D.index(0,D.H-1)]);
}
{
  const g=D.newGame();
  g.phase='fight';g.energy=10000;
  put(g,6,D.Y);
  g.gen=100;
  // Two squares away is out of range. One square away is in range.
  D.tick(g);
  const e=g.enemies[0];
  check.equal(e.hp,e.max);
  e.x=4;
  D.tick(g);check.equal(e.hp,e.max);
  e.x=5;e.hp=6;
  D.tick(g);check.equal(g.kills,1);
  check.equal(g.energy,9996);check.equal(g.killEnergy,0);
  check(!g.fx.some(f=>f.kind==='reward'));
}
{
  const g=D.newGame();
  put(g,6,D.Y);
  g.phase='fight';
  g.queue=[{type:'eater',side:0,x:5,y:D.Y,at:0}];
  runWave(g);check(g.tick<150);
}
{
  const g=D.newGame(1);
  check.equal(g.queue.length,10);
  runWave(g);check.equal(g.hp,0);check.equal(g.phase,'lost');
}
{
  // A preparation save from the four-direction version gets the new wave once.
  const g=D.newGame(42);
  put(g,6,6);
  const current=structuredClone(g);
  g.queue=g.queue.filter(e=>e.side<4);
  D.restore(g);D.restore(g);
  check.deepEqual(g,current);
  g.phase='fight';
  D.tick(g);
  check.equal(g.enemies.length,2);
  check(g.enemies[1].x>0&&g.enemies[1].y>0);
}
{
  for(let side=4;side<8;side++){
    const g=D.newGame(8),start=D.entryPoint(side);
    g.queue=[{type:'normal',side,...start,at:0}];
    g.phase='fight';
    D.tick(g);
    const [e]=g.enemies;
    check(Math.abs(e.x-D.X)<Math.abs(start.x-D.X));
    check(Math.abs(e.y-D.Y)<Math.abs(start.y-D.Y));
    runWave(g);
    check.equal(g.hp,90);
  }
}
{
  const g=D.newGame();
  put(g,6,D.Y);
  const first=D.index(6,D.Y);
  g.board[first].level=5;g.board[first].damage=16;
  delete g.deaths;
  D.restore(g);
  check.equal(g.deaths,0);
  check.deepEqual(g.board[first],{born:0,spent:1,damage:1});
}
for(const age of [0,350]){
  const g=D.newGame(42);
  put(g,6,D.Y);
  g.gen=age;g.phase='fight';
  g.queue=[{type:'normal',side:0,x:5,y:D.Y,at:0}];
  spawnWounded(g,6);
  D.tick(g);
  check.equal(g.destroyed,2);
  check.equal(g.airborne.length,2);
  check.equal(g.board.filter(Boolean).length,2);
  check.equal(g.kills,1);
  D.life(g);
  check.equal(g.deaths,2);check.equal(g.board.filter(Boolean).length,0);
}
// An enemy on the block hits all four squares, including its own, once.
{
  const g=D.newGame();
  put(g,6,D.Y);
  g.phase='fight';
  g.queue=[{type:'boss',side:0,x:6,y:D.Y,at:0}];
  D.tick(g);
  check.equal(g.destroyed,4);
  check.equal(g.enemies[0].hp,D.types.boss[1]-4*D.counter(g));
}
// All eight directions, including isolated diagonal contact.
for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
  if(!dx&&!dy)continue;
  const g=D.newGame(42);
  put(g,10,10);
  const x=dx<0?9:dx>0?12:10,y=dy<0?9:dy>0?12:10;
  g.phase='fight';
  g.queue=[{type:'tank',side:0,x,y,at:0}];
  D.tick(g);
  const hits=dx&&dy?1:2;
  check.equal(g.destroyed,hits);
  check.equal(g.enemies[0].hp,D.types.tank[1]-hits*D.counter(g));
  const [e]=g.enemies,{hp,x:hitX,y:hitY}=e;
  D.moveEnemies(g,.5);
  check.equal(e.x,hitX);check.equal(e.y,hitY);
  D.tick(g);
  check.equal(e.x,hitX);check.equal(e.y,hitY);
  D.moveEnemies(g,.5);
  check(Math.abs(Math.hypot(e.x-hitX,e.y-hitY)-e.speed/2)<1e-10);
  D.tick(g);
  check.equal(e.hp,hp);
  if(hits===1){
    D.tick(g);
    // With the core southeast, the NW attacker reaches four cells,
    // the NE and SW attackers reach two, and the SE one moves away.
    check.equal(e.hp,hp-(dx===dy?(dx<0?4:0):2)*D.counter(g));
  }
}
for(const level of [0,1,2]){
  const g=D.newGame(12);
  g.tech[0]=level;
  check.equal(D.bounty(g),level*.5);
  check(put(g,6,D.Y));
  const before=g.energy;
  g.phase='fight';
  g.queue=[0,1].map(()=>({type:'normal',side:0,x:5,y:D.Y,at:0}));
  spawnWounded(g,6);
  D.tick(g);
  check.equal(g.kills,2);check.equal(g.killEnergy,level);
  check.equal(g.energy,before+level);
  check.equal(g.fx.filter(f=>f.kind==='reward').length,level?2:0);
  check.equal(g.destroyed,2,'shared targets should only be removed once');
}
{
  const g=D.newGame();
  put(g,D.W-2,D.Y);
  g.phase='fight';
  D.tick(g);
  check.equal(g.destroyed,0);check.equal(g.enemies[0].hp,g.enemies[0].max);
}
{
  const g=D.newGame();
  put(g,6,D.Y);
  g.phase='fight';
  g.queue=[{type:'normal',side:0,x:4.4,y:D.Y,at:0}];
  D.tick(g);
  check.equal(g.enemies[0].hp,4,'attack immediately on entering range');
}
{
  const g=D.newGame();
  put(g,6,D.Y);
  g.phase='fight';
  g.queue=[{type:'fast',side:0,x:5.4,y:D.Y,at:0}];
  const hitCell=g.board[D.index(6,D.Y)];
  runWave(g);
  check.equal(g.kills,1);check.equal(g.destroyed,0);
  check(g.board.includes(hitCell)); // The blast moves the damaged cell.
  check.equal(hitCell.damage,1);
}
// Reaching the tree is not a kill. Only victory earns the remaining HP bonus.
for(const hp of [1,75]){
  const g=D.newGame(2);
  g.hp=hp;g.wave=D.finalWave;g.phase='fight';
  g.queue=[{type:'normal',x:D.X-2,y:D.Y,at:0}];
  runWave(g);
  check.equal(g.kills,0);
  check.equal(g.phase,hp===1?'lost':'won');
  check.equal(D.score(g).total,hp===1?140000:150000+65*500);
}
// Each three-wave band has fixed HP, including enemies spawned by splitting.
for(const type of Object.keys(D.types))for(let wave=1;wave<=D.finalWave;wave++){
  const tier=wave>=13?5:[4,7,10].filter(start=>wave>=start).length;
  const hp=baseHP[type]+tier*hpGain(type);
  check.equal(D.enemyHP(type,wave),hp);
  const g=D.newGame(2);
  g.wave=wave;g.phase='fight';g.queue=[{type,x:0,y:D.Y,at:0}];
  D.tick(g);
  check.equal(g.enemies[0].hp,hp);
  check.equal(g.enemies[0].max,hp);
}
// Offspring start at full HP for the current wave or minute, independent of the parent.
for(const [mode,minute,hp] of [['standard',0,14],['survival',12,12],['endless',60,44]]){
  const g=D.newGame(12,mode);
  check(put(g,6,D.Y));
  if(mode==='standard')g.wave=13;
  g.tick=Math.ceil(minute*D.minuteMs/D.generationMs);
  g.phase='fight';
  g.queue=[{type:'split',x:5,y:D.Y,at:g.tick},{type:'normal',x:0,y:0,at:g.tick}];
  D.moveEnemies(g,0);
  g.enemies[0].hp=6;
  D.tick(g);
  const children=g.enemies.filter(e=>e.type==='small');
  check.equal(children.length,2);
  check(children.every(e=>e.hp===hp&&e.max===hp));
}
for(const [wave,type,x,y,remaining] of [[4,'fast',4.5,9,5],[7,'normal',5,10,8]]){
  const g=D.newGame(12);
  check(put(g,6,10));
  g.wave=wave;g.phase='fight';g.queue=[{type,x,y,at:0}];
  D.tick(g);
  check.equal(g.kills,0);
  check.equal(g.enemies[0].hp,remaining);
}
// Scale movement (including diagonals and split offspring) independently of attack cooldown.
for(const [type,base] of Object.entries({normal:.27,fast:.46,tank:.18,split:.26,small:.36,eater:.29,shock:.22,boss:.15,bomb:.24})){
  for(let wave=1;wave<=D.finalWave;wave++)for(const start of [{x:0,y:D.Y},{x:0,y:0}]){
    const g=D.newGame(2);
    g.wave=wave;g.phase='fight';g.queue=[{type,...start,at:0}];
    const speed=base*1.5*(1+.05*[6,10,13].filter(startWave=>wave>=startWave).length);
    const whole=structuredClone(g);
    for(const fraction of [0,.1,.25,.5,.5,.93]){
      D.moveEnemies(g,fraction);
      const [e]=g.enemies;
      check.equal(g.tick,0);check.equal(g.gen,0);
      check(Math.abs(Math.hypot(e.x-start.x,e.y-start.y)-speed*fraction)<1e-10);
    }
    D.tick(whole);
    D.tick(g);
    check.deepEqual(g,whole);
    const e=g.enemies[0];
    check(Math.abs(Math.hypot(e.x-start.x,e.y-start.y)-speed)<1e-10);
  }
}
for(const wave of [5,6,9,10,12,13,15]){
  const g=D.newGame(2);
  check(put(g,6,D.Y));
  g.wave=wave;g.phase='fight';g.queue=[{type:'tank',x:5,y:D.Y,at:0}];
  D.tick(g);
  const [e]=g.enemies,x=e.x;
  check.equal(e.nextAttack,3);
  D.tick(g);
  check.equal(e.x,x);
  D.moveEnemies(g,.5);
  check(Math.abs(e.x-x-e.speed/2)<1e-10);
}
// A mid-generation placement uses the enemy's current position. Skipped frames
// must not change later combat, spawning or spore rolls.
{
  const g=D.newGame(42);
  put(g,9,D.Y);
  g.phase='fight';
  g.queue=[{type:'fast',x:0,y:D.Y,at:0},{type:'split',x:0,y:D.Y,at:4}];
  const whole=structuredClone(g);
  D.moveEnemies(g,0);
  check(!D.plan(g,1,D.Y,false,'single').error);
  D.moveEnemies(g,.75);
  check(D.plan(g,1,D.Y,false,'single').error);
  for(let i=0;i<80&&g.phase==='fight';i++){
    for(const t of (i===0?[.81,.95]:[0,.16,.31,.96]))D.moveEnemies(g,t);
    D.tick(g);D.tick(whole);
    check.deepEqual(g,whole);
  }
  check.equal(g.phase,'research');
}
// The near block kills each bomb. The far block straddles the radius.
for(const count of [1,2]){
  const g=D.newGame(42);
  g.tech[0]=1;
  check(put(g,6,10));check(put(g,2,10));
  for(const [x,y,kind] of [[2,10,'star'],[7,10,'cotton'],[7,11,'lily']]){
    g.board[D.index(x,y)]={spent:0,born:0,damage:0,enhanced:true,kind};
  }
  const energy=g.energy;
  g.phase='fight';g.queue=Array.from({length:count},()=>({type:'bomb',x:5,y:10,at:0}));
  spawnWounded(g,6);
  D.tick(g);
  check.equal(g.kills,count);check.equal(g.destroyed,7);
  check.equal(g.fx.filter(f=>f.kind==='explosion'&&f.a===3).length,count);
  check(!g.fx.some(f=>['push','shock','wave'].includes(f.kind)));
  check.equal(g.board.filter(Boolean).length,1);
  check(g.board[D.index(2,11)]);check(!g.board[D.index(2,10)]);
  check.equal(g.lilyEnergy,0);check.equal(g.energy,energy+count*.5);
  check.equal(g.airborne.length,9);check.equal(new Set(g.airborne.map(s=>s.from)).size,7);
  check.equal(g.airborne.filter(s=>s.from===D.index(7,10)).length,3);
  check.equal(simulate(g,4).spores,9);
}
{
  const g=D.newGame(8);
  check(put(g,6,6));
  g.phase='fight';g.queue=[{type:'bomb',x:5,y:5,at:0}];
  D.tick(g);
  check.equal(g.enemies[0].hp,9);check.equal(g.destroyed,0);
  check(!g.fx.some(f=>f.kind==='explosion'));
}
{
  const g=D.newGame(8);
  check(put(g,D.X+2,D.Y));
  g.phase='fight';g.queue=[{type:'bomb',x:D.X-1.6,y:D.Y,at:0}];
  D.tick(g);
  check.equal(g.hp,90);check.equal(g.kills,0);check.equal(g.destroyed,0);
  check(!g.fx.some(f=>f.kind==='explosion'));
}
{
  const g=D.newGame(8);
  check(put(g,1,8));check(put(g,D.W-2,8));
  g.phase='fight';g.queue=[{type:'bomb',x:0,y:8,at:0}];
  spawnWounded(g,6);
  D.tick(g);
  check.equal(g.destroyed,4);check.equal(g.board.filter(Boolean).length,4);
  check(g.board[D.index(D.W-1,8)]);
}
// One diagonal sapling has a clear path. Its neighbor stops behind the outer row.
for(const mode of Object.keys(D.modes)){
  const g=D.newGame(42,mode);
  check(put(g,6,9));
  const corner=g.board[D.index(6,9)],front=g.board[D.index(6,10)],rear=g.board[D.index(7,10)];
  g.phase='fight';g.queue=[{type:'fast',x:4.3,y:10,at:0},{type:'normal',x:0,y:0,at:0}];
  D.tick(g);
  check.equal(g.kills,1);
  check.equal(g.board[D.index(10,5)],corner);
  check.equal(g.board[D.index(9,10)],rear);
  check.equal(g.board[D.index(8,10)],front);
  check.equal(g.fx.find(f=>f.kind==='wave').a,3);
  check.equal(g.board.filter(Boolean).length,4);
}
// A surviving shock enemy hits the front row only, but moves the whole group.
{
  const g=D.newGame(42);
  put(g,6,10);put(g,4,6);put(g,4,15);
  const front=g.board[D.index(6,10)],rear=g.board[D.index(7,10)];
  const atRadius=g.board[D.index(5,6)],outside=g.board[D.index(5,15)];
  g.phase='fight';
  g.queue=[{type:'shock',x:5,y:10,at:0}];
  D.tick(g);
  check.equal(g.enemies[0].hp,10);
  check.equal(g.destroyed,0);
  check.equal(front.damage,1);check.equal(rear.damage,0);
  check.equal(g.board[D.index(14,10)],front);
  check.equal(g.board[D.index(15,10)],rear);
  check.equal(g.board[D.index(5,0)],atRadius); // Stops at the edge.
  check.equal(g.board[D.index(5,15)],outside);
  check.equal(g.fx.filter(f=>f.kind==='shock').length,1);
  D.tick(g);
  check(!g.fx.some(f=>f.kind==='shock'));
}
// The longer push cannot skip an enemy or a stationary plant in its path.
for(const obstacle of ['tank','plant']){
  const g=D.newGame(42);
  check(put(g,6,10));
  const front=g.board[D.index(6,10)],rear=g.board[D.index(7,10)];
  g.queue=[{type:'shock',x:5,y:10,at:0}];
  if(obstacle==='tank')g.queue.push({type:'tank',x:11,y:10,at:0});
  else check(put(g,11,10));
  g.phase='fight';D.tick(g);
  check.equal(g.board[D.index(9,10)],front);
  check.equal(g.board[D.index(10,10)],rear);
}
// A kill and a shock at the same spot do not stack their distances.
{
  const g=D.newGame(42);
  check(put(g,6,10));
  const rear=g.board[D.index(7,10)];
  g.phase='fight';
  g.queue=[{type:'fast',x:4.3,y:10,at:0},{type:'shock',x:5,y:10,at:0}];
  D.tick(g);
  check(g.fx.some(f=>f.kind==='wave')&&g.fx.some(f=>f.kind==='shock'));
  check.equal(g.board[D.index(15,10)],rear);
  check.equal(g.fx.filter(f=>f.kind==='push'&&f.from===D.index(7,10)).length,1);
}
{
  const g=D.newGame(42);
  put(g,D.X-4,D.Y);
  const front=g.board[D.index(D.X-4,D.Y)],rear=g.board[D.index(D.X-3,D.Y)];
  g.phase='fight';g.queue=[{type:'shock',x:D.X-5,y:D.Y,at:0}];
  D.tick(g);
  check.equal(g.board[D.index(D.X-2,D.Y)],rear); // Stops before the core.
  check.equal(g.board[D.index(D.X-3,D.Y)],front); // Stops behind the other cell.
  check.equal(g.board[D.index(D.X-1,D.Y)],null);
}
{
  const g=D.newGame(42);
  put(g,6,10);
  g.phase='fight';g.queue=[{type:'shock',x:6,y:10,at:0}];
  spawnWounded(g,12);
  D.tick(g);
  check.equal(g.kills,1);
  check.equal(g.fx.filter(f=>f.kind==='shock').length,1);
  check(!g.fx.some(f=>f.kind==='wave'));
  check.equal(g.board.filter(Boolean).length,4);
}
{
  const g=D.newGame(3450571044);
  check.equal(D.finalWave,15);
  for(let w=1;w<=D.finalWave;w++){
    check.equal(g.wave,w);
    const originalPairs=4+w+(w%5===0?1:0);
    check.equal(g.queue.length,[10,12,14,18,22,22,24,26,30,34,34,36,40,44,50][w-1]);
    check.equal(g.queue.at(-1).at,(originalPairs-1)*Math.max(5,12-Math.floor(w/2)));
    check.equal(g.queue.filter(e=>e.type==='boss').length,w%5===0?2:0);
    check.equal(g.queue.some(e=>e.type==='shock'),w>=6);
    check.equal(g.queue.filter(e=>e.type==='bomb').length,w<8?0:w<9?2:w<15?4:6);
    if(w>=10)check.equal(new Set(g.queue.map(e=>e.side)).size,8);
    for(let i=0;i<g.queue.length;i+=2){
      const a=g.queue[i],b=g.queue[i+1];
      if(i>0)check(a.at>g.queue[i-2].at);
      check(a.side<4&&b.side>=4&&b.side<8);
      check.equal(a.at,b.at);check.equal(a.type,b.type);
      check(D.inside(b.x,b.y));
      check(Math.abs(b.x-D.X)>=D.X-5&&Math.abs(b.y-D.Y)>=D.Y-5);
      check(b.x===0||b.y===0||b.x===D.W-1||b.y===D.H-1);
    }
    // Keep the opening layout, then defend close to the core and reinforce live.
    for(const d of w===1?[3,7,11,15]:[3]){
     const offset=(d===3||d===11)?-1:0;
     for(const a of [offset,offset-4,offset+4]){
      if(d<7&&a!==offset)continue;
      const dy=Math.round(d*D.Y/D.X);
      const directions=[[-d-1,a],[a,-d-1],[d,a],[a,d],
        [-d-1,-dy-1],[d,-dy-1],[d,dy],[-d-1,dy]];
      for(const side of new Set(g.queue.map(e=>e.side))){
       if(side>=4&&a!==offset)continue;
       if((side===1||side===3)&&d>12)continue;
       const [x,y]=directions[side];
       put(g,D.X+x,D.Y+y);
      }
     }
    }
    runWave(g,true);
    if(w===1){
      check.equal(g.hp,100);check.equal(g.killEnergy,0);
      check.equal(g.kills,10);
    }
    check(g.destroyed>0&&g.deaths>0);
    if(w===D.finalWave)break;
    check.equal(g.phase,'research');
    // Prioritize early bounty and sparsity resistance, then defense and healing.
    if(g.energy>=40)for(const id of [0,4,2,3,'heal'])if(D.buy(g,id))break;
    check(D.nextWave(g));
  }
  check.equal(g.phase,'won');
  check.equal(g.wave,15);
  check(!D.nextWave(g));
  check.equal(g.wave,15);
  console.log(g.wave,'waves passed,',g.gen,'generations,',g.kills,'kills');
}

