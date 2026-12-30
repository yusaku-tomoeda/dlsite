'use strict';
const Defense=(()=>{
  const W=39,H=W,X=(W-1)/2,Y=(H-1)/2,N=W*H;
  const finalWave=15;
  const modes={standard:'スタンダード',survival:'サバイバル',endless:'エンドレス'};
  const generationMs=380,minuteMs=60000,survivalMs=15*minuteMs;
  const continuous=g=>g.mode==='survival'||g.mode==='endless';
  const elapsedMs=g=>g.tick*generationMs+g.frameMs;
  const points={birth:1,kill:200,wave:10000,minute:10000,hp:500};
  function score(g){
    const births=g.totalBirths*points.birth,kills=g.kills*points.kill;
    const hp=g.phase==='won'?g.hp*points.hp:0;
    if(continuous(g)){
      const minutes=Math.floor(elapsedMs(g)/minuteMs),time=minutes*points.minute;
      return {minutes,births,kills,time,hp,total:births+kills+time+hp};
    }
    const cleared=g.phase==='won'||g.phase==='research'?g.wave:g.wave-1;
    const waves=cleared*points.wave;
    return {cleared,births,kills,waves,hp,total:births+kills+waves+hp};
  }
  const cellCost=1;
  const shapes={
    block:{name:'ブロック',size:2,anchor:0,cells:[[0,0],[1,0],[0,1],[1,1]]},
    diamond:{name:'ひし形',size:3,anchor:1,cells:[[1,0],[0,1],[2,1],[1,2]]},
    single:{name:'1マス',size:1,anchor:0,cells:[[0,0]]}
  };
  const cost=shape=>shapes[shape].cells.length*cellCost;
  // Only new income is scaled. Placement costs and refunds stay at face value.
  const income=amount=>amount*.5;
  const regeneration=g=>income(3+g.tech[1]);
  const health=2,damage=3;
  const naturalSporeChance=.04,sporeGenerations=4,rainGroups=4,rainGenerations=3;
  const cottonSpores={naturalChance:.10,natural:2,destroyed:3};
  const flowerRates={star:9.5,thorn:5,cotton:5,lily:0.5};
  const flowers=Object.keys(flowerRates);
  const enhancedChance=Object.values(flowerRates).reduce((a,b)=>a+b,0)/100;
  const lilyReward=1;
  // Enhanced cells in earlier saves are all star flowers.
  const plantKind=c=>c?.enhanced?(c.kind||'star'):'sapling';
  const maxHealth=c=>plantKind(c)==='star'?3:health;
  const birthSeed=seed=>(seed^0x9e3779b9)>>>0;
  const scatterSeed=seed=>(seed^0x85ebca6b)>>>0;
  const sporeSeed=seed=>(seed^0xc2b2ae35)>>>0;
  const names=['左','上','右','下','左上','右上','右下','左下'];
  const blast={radius:3,nearSteps:4,outerSteps:2};
  const shock={firstWave:6,radius:4,steps:8};
  const explosion={firstWave:8,radius:3};
  const enemyHPScale=2,movementScale=1.5;
  const types={
    normal:['通常',5,.27,2,10],fast:['高速',3,.46,1,8],tank:['重装',11,.18,3,15],
    split:['分裂',6,.26,1,10],small:['分裂体',2,.36,1,5],eater:['捕食',7,.29,2,12],
    shock:['衝撃',8,.22,1,12],bomb:['爆発型',6,.24,1,10],boss:['ボス',21,.15,4,30]
  };
  for(const stats of Object.values(types)){
    stats[1]*=enemyHPScale;
    stats[2]*=movementScale;
  }
  const growth=10,healAmount=15,healCost=20,healLimit=3;
  const sparseChance=.01,extraRainGroups=2;
  const rainLimit=g=>rainGroups+g.tech[5]*extraRainGroups;
  const tech=[
    ['しずく集め','魔物を1体倒すごとに得られるしずくが0.5増えます。',35,2],
    ['光合成','10世代ごとに得られるしずくが0.5増えます。',35,2],
    ['硬い樹皮','世界樹が受けるダメージを1減らします。',35,1],
    ['世界樹の成長','世界樹の最大HPと現在のHPが10ずつ増えます。',30,2],
    ['根の力','周りの草木が1本以下でも、まれにもう1世代生き残ります。',40,1],
    ['恵みの雨','雨で芽吹く若木が最大4組から6組に増えます。',40,1]
  ];
  const index=(x,y)=>y*W+x;
  const inside=(x,y)=>x>=0&&x<W&&y>=0&&y<H;
  const core=(x,y)=>Math.abs(x-X)<=1&&Math.abs(y-Y)<=1;
  const distance=(a,x,y)=>Math.hypot(a.x-x,a.y-y);
  function newGame(seed=Math.floor(Math.random()*4294967296),mode='standard'){
    if(!Object.hasOwn(modes,mode))throw Error('Unknown mode');
    const g={mode,enemyHPScale,board:Array(N).fill(null),energy:100,
      hp:100,max:100,wave:1,gen:0,phase:'prep',tech:tech.map(()=>0),kills:0,totalBirths:0,
      tick:0,spawned:0,enemies:[],fx:[],seed,birthSeed:birthSeed(seed),scatterSeed:scatterSeed(seed),
      airborne:[],sporeSeed:sporeSeed(seed),researchUsed:false,healsUsed:0};
    prepareWave(g);
    return g;
  }
  function prepareWave(g){
    g.regen=regeneration(g);
    g.births=0;g.enhancedBirths=0;g.destroyed=0;g.deaths=0;
    g.spores=0;g.rainfall=0;g.lilyEnergy=0;
    g.phase='prep';g.tick=0;g.frameMs=0;g.killEnergy=0;g.spawned=0;g.enemies=[];g.fx=[];
    if(continuous(g)){
      g.queue=[];
      fillUpcoming(g);
    }else g.queue=waveQueue(g.wave);
  }
  function entryPoint(side,offset=0){
    if(side<4)return {x:[0,X+offset,W-1,X+offset][side],y:[Y+offset,0,Y+offset,H-1][side]};
    // Spread a corner's arrivals along the two adjoining edges.
    const dx=Math.max(0,offset),dy=Math.max(0,-offset);
    return {x:side===4||side===7?dx:W-1-dx,y:side<6?dy:H-1-dy};
  }
  const all=['normal','fast','tank','split','eater'];
  const dirs=[[0],[1],[2,0],[1,3],[2,1,0],[3,0],[0,1,2],[1,2,3],[0,2,3]];
  function waveQueue(w){
    const sides=w<10?dirs[w-1]:[0,1,2,3];
    const basePairs=4+w+(w%5===0?1:0);
    // Each reinforcement adds one enemy from an edge and one from a corner.
    const extraPairs=w>=13?w-10:w>=9?2:w>=4?1:0;
    const pairs=basePairs+extraPairs;
    const interval=Math.max(5,12-Math.floor(w/2));
    // Keep the last spawn at the original time.
    const lastSpawn=(basePairs-1)*interval;
    const queue=[];
    for(let i=0;i<pairs;i++){
      const boss=w%5===0&&i===pairs-1;
      const side=sides[(i+w-1)%sides.length];
      const offset=boss?0:[0,-3,3,-1,1,-5,5][(i+(w-1)*2)%7];
      const shockPair=w>=shock.firstWave&&i%6===2;
      const bombPair=w>=explosion.firstWave&&i%10===3;
      const type=boss?'boss':shockPair?'shock':bombPair?'bomb':all[(i*(w===3?1:3)+w)%Math.min(w,5)];
      const at=Math.round(i*lastSpawn/(pairs-1));
      // Each original spawn now has a matching enemy arriving from a corner.
      for(const direction of [side,side+4]){
        queue.push({type,side:direction,...entryPoint(direction,offset),at});
      }
    }
    return queue;
  }
  // Only the next four pairs are queued, even after hours of endless play.
  // The clock and the pair index determine the schedule, independent of kills.
  const minuteAt=tick=>Math.floor(tick*generationMs/minuteMs);
  function difficulty(minute){
    return {level:minute+1,speedBonus:Math.min(30,minute),hpTiers:Math.floor(minute/3),
      interval:Math.max(5,21-minute)};
  }
  function fillUpcoming(g){
    if(!g.queue.length&&g.spawned)return; // The last survival pair has entered.
    while(g.queue.length<8){
      const last=g.queue.at(-1);
      const prev=last?minuteAt(last.at):-1;
      const at=last?last.at+difficulty(prev).interval:0;
      if(g.mode==='survival'&&at*generationMs>=survivalMs)break;
      const minute=minuteAt(at),i=(g.spawned+g.queue.length)/2;
      const sides=dirs[minute]||[0,1,2,3];
      const side=sides[(i+minute)%sides.length];
      const boss=minute%5===4&&minute!==prev;
      const offset=boss?0:[0,-3,3,-1,1,-5,5][i%7];
      const type=boss?'boss':minute>=5&&i%6===2?'shock':minute>=7&&i%10===3?'bomb':
        all[(i+minute)%Math.min(minute+1,all.length)];
      for(const direction of [side,side+4]){
        g.queue.push({type,side:direction,...entryPoint(direction,offset),at});
      }
    }
  }
  function roll(g,key='scatterSeed'){
    g[key]=(Math.imul(g[key],1664525)+1013904223)>>>0;
    return g[key]/4294967296;
  }
  const sample=(g,items)=>items[Math.floor(roll(g)*items.length)];
  function gain(g,n){g.energy+=n}
  function makeCell(g,spent){
    return {spent,born:g.gen,damage:0};
  }
  // At the edges, shift the whole shape onto the board.
  function anchorAt(v,limit,{size,anchor}){
    return Math.max(anchor,Math.min(v,limit-size+anchor));
  }
  function footprint(x,y,erase=false,shape='block'){
    if(erase)return [index(x,y)];
    const s=shapes[shape];
    const left=anchorAt(x,W,s)-s.anchor,top=anchorAt(y,H,s)-s.anchor;
    return s.cells.map(([dx,dy])=>index(left+dx,top+dy));
  }
  function plan(g,x,y,erase=false,shape='block'){
    if(!inside(x,y)||!Number.isInteger(x)||!Number.isInteger(y))return {error:'盤面の外です'};
    const indices=footprint(x,y,erase,shape);
    if(erase){
      if(g.phase!=='prep')return {error:'草木を抜けるのは準備中だけです'};
      const c=g.board[indices[0]];
      return c?{x,y,indices,total:-c.spent,erase:true}:{error:'ここには草木がありません'};
    }
    for(const i of indices){
      const a=i%W,b=Math.floor(i/W);
      if(core(a,b))return {error:'世界樹の上には植えられません'};
      if(g.board[i])return {error:'ほかの草木と重なっています'};
      if(g.enemies.some(e=>distance(e,a,b)<.7))return {error:'魔物がいる場所には植えられません'};
    }
    const total=cost(shape);
    if(total>g.energy)return {error:'しずくがあと'+(total-g.energy)+'必要です'};
    let sparse=0,dense=0;
    for(const i of indices){
      const n=countNear(g,i)+neighbors[i].filter(j=>indices.includes(j)).length;
      const reason=deathReason(g,n,i);
      if(reason==='過疎')sparse++;
      if(reason==='過密')dense++;
    }
    return {x,y,shape,indices,total,sparse,dense,fragile:sparse+dense,erase:false};
  }
  function place(g,request){
    if(request.error||!['prep','fight'].includes(g.phase))return false;
    // Recheck the whole shape in case combat has advanced since hover.
    const p=plan(g,request.x,request.y,request.erase,request.shape);
    if(p.error)return false;
    gain(g,-p.total);
    for(const i of p.indices){
      g.board[i]=p.erase?null:makeCell(g,cellCost);
    }
    return true;
  }
  function strokePoint(x,y,startX,startY,erase,shape='block'){
    if(erase)return [x,y];
    const s=shapes[shape];
    const axis=(v,start,limit)=>{
      const origin=anchorAt(start,limit,s);
      return origin+s.size*Math.trunc((anchorAt(v,limit,s)-origin)/s.size);
    };
    return [axis(x,startX,W),axis(y,startY,H)];
  }
  const neighbors=Array.from({length:N},(_,i)=>{
    const list=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      if(dx||dy)list.push(index((i%W+W+dx)%W,(Math.floor(i/W)+H+dy)%H));
    }
    return list;
  });
  function countNear(g,i){
    let n=0;
    for(const j of neighbors[i])if(g.board[j])n++;
    return n;
  }
  // Sample by cell and generation so repeated checks agree without
  // consuming any of the random streams used for births, rain or spores.
  function resistsSparsity(g,i,generation){
    let v=g.seed^Math.imul(generation,0x9e3779b1)^Math.imul(i+1,0x85ebca6b);
    v=Math.imul(v^(v>>>16),0x7feb352d);
    v=Math.imul(v^(v>>>15),0x846ca68b);
    return ((v^(v>>>16))>>>0)/4294967296<sparseChance;
  }
  function deathReason(g,n,i,generation=g.gen+1){
    if(n<2)return g.tech[4]&&i!=null&&resistsSparsity(g,i,generation)?'':'過疎';
    if(n>3)return '過密';
    return '';
  }
  // The garden in the guide uses exactly the same survival and birth rules.
  function willLive(g,occupied,n,i,generation){
    return occupied?!deathReason(g,n,i,generation):n===3;
  }
  // Center legacy layouts around the tree. Refund paid cells outside the square.
  const legacyWidth=53,legacyHeight=33;
  function migrateBoard(g){
    const offset=(legacyWidth-W)/2;
    const remap=i=>{
      const x=i%legacyWidth-offset,y=Math.floor(i/legacyWidth)+(H-legacyHeight)/2;
      return inside(x,y)?index(x,y):-1;
    };
    const board=Array(N).fill(null);
    g.board.forEach((cell,i)=>{
      if(!cell)return;
      const target=remap(i);
      if(target<0)gain(g,cell.spent||0);
      else board[target]=cell;
    });
    g.board=board;
    g.airborne=(g.airborne||[]).flatMap(s=>{
      const from=remap(s.from),to=remap(s.to);
      return to<0?[]:[{...s,from:from<0?to:from,to}];
    });
    g.fx=[];
    g.enemies=[];
    g.queue=waveQueue(g.wave);
  }
  function restore(g){
    g.mode??='standard';
    g.frameMs??=0;
    if(!Object.hasOwn(modes,g.mode))throw Error('Unknown mode');
    if(g.board.length===legacyWidth*legacyHeight)migrateBoard(g);
    if(g.board.length!==N)throw Error('Invalid board size');
    // Keep the remaining health fraction of enemies already on the field.
    if(g.enemyHPScale!==enemyHPScale){
      const factor=enemyHPScale/(g.enemyHPScale||1);
      for(const e of g.enemies){
        e.hp*=factor;
        e.max*=factor;
      }
      g.enemyHPScale=enemyHPScale;
    }
    delete g.trace;
    if(g.phase==='reward')g.phase='research';
    g.researchUsed??=false;
    g.healsUsed??=0;
    // Old saves stored recycling before tree growth. Keep the growth level.
    if(g.tech.length===5)g.tech.splice(3,1);
    g.tech=tech.map((entry,id)=>Math.min(entry[3],g.tech[id]||0));
    if(continuous(g))g.tech.fill(0);
    g.max=100+growth*g.tech[3];
    g.hp=Math.min(g.hp,g.max);
    g.regen=regeneration(g);
    // Older campaigns may have already cleared the new final wave.
    if(!continuous(g)&&(g.wave>finalWave||(g.wave===finalWave&&g.phase==='research'))){
      g.wave=finalWave;
      g.phase='won';
    }
    if(g.phase==='prep'&&!continuous(g))g.queue=waveQueue(g.wave);
    // Convert old saves once, retaining the layout, birth colors, research and wave.
    g.births??=0;g.destroyed??=0;g.deaths??=0;
    // Legacy saves retained only the current wave's birth count.
    g.totalBirths??=g.births;
    g.birthSeed??=birthSeed(g.seed);
    g.scatterSeed??=scatterSeed(g.seed);
    g.sporeSeed??=sporeSeed(g.seed);
    g.airborne??=[];
    g.spores??=0;g.rainfall??=0;g.lilyEnergy??=0;
    g.enhancedBirths??=0;
    for(const c of g.board)if(c&&'level' in c){
      delete c.level;
      c.damage=Math.min(c.damage||0,health-1);
    }
    // Earlier versions paid the automatic bonus before the saved choice.
    // Preserve resources already earned, but retire all ongoing perk effects.
    delete g.perks;
    delete g.offers;
    delete g.bonus;
    return g;
  }
  function evolve(g){
    g.gen++;
    const old=g.board,next=Array(N).fill(null);
    // A breach stays open while an enemy occupies the destroyed cell.
    const occupied=new Set(g.enemies.map(e=>index(Math.round(e.x),Math.round(e.y))));
    for(let i=0;i<N;i++){
      if(core(i%W,Math.floor(i/W)))continue;
      const n=countNear(g,i);
      const alive=willLive(g,old[i],n,i,g.gen);
      if(old[i]){
        if(alive)next[i]=old[i];
        else {
          g.deaths++;
          const kind=plantKind(old[i]);
          const cotton=kind==='cotton';
          if(roll(g,'sporeSeed')<(cotton?cottonSpores.naturalChance:naturalSporeChance)){
            releaseSpores(g,i,cotton?cottonSpores.natural:1);
          }
          if(kind==='lily'){
            gain(g,lilyReward);
            g.lilyEnergy+=lilyReward;
            if(g.phase==='fight')effect(g,'reward',i%W,Math.floor(i/W),lilyReward,0,'#ffaadf');
          }
        }
      }else if(alive&&!occupied.has(i)){
        const cell=makeCell(g,0);
        // Split the same roll to preserve the old birth sequence.
        const draw=roll(g,'birthSeed');
        if(draw<enhancedChance){
          cell.enhanced=true;
          let pct=draw*100;
          for(const kind of flowers){
            pct-=flowerRates[kind];
            if(pct<0){cell.kind=kind;break}
          }
          g.enhancedBirths++;
        }
        g.births++;g.totalBirths++;next[i]=cell;
      }
    }
    g.board=next;
  }
  function life(g){
    evolve(g);
    settleSpores(g);
  }
  function advanceGeneration(g){
    evolve(g);
    if(g.gen%10===0)gain(g,g.regen);
  }
  function counter(g,c,i){
    const kind=plantKind(c);
    if(kind==='thorn'){
      const at=i??g.board.indexOf(c);
      return at>=0&&countNear(g,at)===2?7:5;
    }
    return kind==='star'?4:damage;
  }
  function bounty(g){
    return income(g.tech[0]);
  }
  const hpStep=type=>enemyHPScale*(type==='boss'?3:type==='tank'?2:1);
  function enemyHP(type,wave){
    // The last three waves get one extra HP increase.
    const levels=Math.floor((wave-1)/3)+(wave>=13?1:0);
    return types[type][1]+levels*hpStep(type);
  }
  function spawn(g,s){
    const [,baseHP,baseSpeed,attack,hit]=types[s.type];
    const threat=continuous(g)?difficulty(minuteAt(g.tick)):null;
    const multiplier=threat?1+threat.speedBonus/100:
      g.wave<6?1:g.wave<10?1.05:g.wave<13?1.10:1.15;
    const speed=baseSpeed*multiplier;
    const hp=threat?baseHP+threat.hpTiers*hpStep(s.type):enemyHP(s.type,g.wave);
    g.enemies.push({type:s.type,x:s.x,y:s.y,hp,max:hp,speed,attack,hit,wait:0,nextAttack:0});
  }
  function effect(g,kind,x,y,a,b,color){
    g.fx.push({kind,x,y,a,b,color});
  }
  function targets(g,e){
    const x=Math.round(e.x),y=Math.round(e.y),cells=[];
    // Combat is local to the field. Only Life wraps across opposite edges.
    for(let b=y-1;b<=y+1;b++)for(let a=x-1;a<=x+1;a++){
      if(inside(a,b)&&g.board[index(a,b)])cells.push(index(a,b));
    }
    return cells;
  }
  // Each frame samples the same path from its origin, so frame rate cannot
  // accumulate position errors. Placement and drawing use the same coordinates.
  function moveEnemies(g,fraction){
    if(g.phase!=='fight')return;
    if(continuous(g)){
      if(g.queue.length&&g.queue[0].at<=g.tick){
        for(const s of g.queue.splice(0,2))spawn(g,s);
        g.spawned+=2;
        fillUpcoming(g);
      }
    }else{
      while(g.spawned<g.queue.length&&g.queue[g.spawned].at<=g.tick)spawn(g,g.queue[g.spawned++]);
    }
    for(const e of g.enemies){
      if(e.wait>0)continue;
      if(!e.motion){
        const scale=e.speed/(distance(e,X,Y)||1);
        e.motion={x:e.x,y:e.y,dx:(X-e.x)*scale,dy:(Y-e.y)*scale};
      }
      const m=e.motion;
      e.x=m.x+m.dx*fraction;
      e.y=m.y+m.dy*fraction;
    }
  }
  function detonate(g,e,broken){
    const cx=Math.round(e.x),cy=Math.round(e.y),r=explosion.radius;
    effect(g,'explosion',cx,cy,r,0,'#ff6229');
    for(let y=Math.max(0,cy-r);y<=Math.min(H-1,cy+r);y++){
      for(let x=Math.max(0,cx-r);x<=Math.min(W-1,cx+r);x++){
        if((x-cx)**2+(y-cy)**2>r*r)continue;
        const i=index(x,y),cell=g.board[i];
        if(cell&&!broken.has(i))broken.set(i,{killer:e,cell});
      }
    }
  }
  function combat(g,blasts){
    // Every pair exchanges damage once, even if another hit is lethal this tick.
    const broken=new Map();
    for(const e of g.enemies){
      e.motion=null;
      if(e.hp<=0)continue;
      if(core(Math.round(e.x),Math.round(e.y))){
        const hit=Math.max(1,e.hit-g.tech[2]);
        g.hp=Math.max(0,g.hp-hit);e.escaped=true;e.hp=0;
        effect(g,'impact',X,Y,1.5,hit,'#ff625e');
        continue;
      }
      if(e.wait>0)e.wait--;
      if(g.tick<e.nextAttack)continue;
      const cells=targets(g,e);
      if(!cells.length)continue;
      e.wait=1;
      e.nextAttack=g.tick+3;
      if(e.type==='shock')blasts.push(e);
      let strike=0;
      for(const i of cells){
        const c=g.board[i];
        strike+=counter(g,c,i);
        c.damage+=e.attack;
        effect(g,'impact',i%W,Math.floor(i/W),.52,0,'#ffb57a');
        if(c.damage>=maxHealth(c)&&!broken.has(i))broken.set(i,{killer:e,cell:c});
      }
      g.fx.push({kind:'strike',x:e.x,y:e.y,damage:strike,type:e.type,cells});
      e.hp=Math.round((e.hp-strike)*10)/10;
    }
    // Simultaneous explosions share the damage map and resolve before knockback.
    for(const e of g.enemies){
      if(e.type==='bomb'&&e.hp<=0&&!e.escaped)detonate(g,e,broken);
    }
    // Remove each destroyed cell once and credit its killing blow.
    for(const [i,{killer}] of broken){
      g.destroyed++;
      g.board[i]=null;
      if(killer.type==='eater'&&killer.hp>0)killer.hp++;
    }
    return broken;
  }
  function seedCell(g,i){
    g.board[i]=makeCell(g,0);
  }
  // Spores are in flight, never part of the Life or combat grid until landing.
  function releaseSpores(g,from,count){
    const x=from%W,y=Math.floor(from/W);
    for(let i=0;i<count;i++){
      const wind=roll(g,'sporeSeed')*Math.PI*2;
      const reach=1.5+roll(g,'sporeSeed')*1.5;
      const a=Math.max(0,Math.min(W-1,Math.round(x+Math.cos(wind)*reach)));
      const b=Math.max(0,Math.min(H-1,Math.round(y+Math.sin(wind)*reach)));
      g.airborne.push({from,to:index(a,b),wind,born:g.gen});
    }
  }
  function landingSite(g,spore,occupied){
    const {from,to}=spore,x=from%W,y=Math.floor(from/W);
    const tx=to%W,ty=Math.floor(to/W);
    let best=-1,score=Infinity;
    const free=i=>!g.board[i]&&!occupied.has(i)&&!core(i%W,Math.floor(i/W));
    for(let b=y-3;b<=y+3;b++)for(let a=x-3;a<=x+3;a++){
      const d=(a-x)**2+(b-y)**2,i=index(a,b);
      if(d<1||d>9||!inside(a,b)||!free(i))continue;
      // Prefer two neighbors as before, then the closest site to the drift target.
      const cost=(countNear(g,i)===2?0:64)+(a-tx)**2+(b-ty)**2;
      if(cost<score){best=i;score=cost}
    }
    // A crowded colony can fill the entire landing area during the flight.
    if(best===-1)for(let i=0;i<N;i++){
      if(!free(i))continue;
      const cost=(i%W-tx)**2+(Math.floor(i/W)-ty)**2;
      if(cost<score){best=i;score=cost}
    }
    return best;
  }
  function settleSpores(g){
    if(!g.airborne.length)return;
    const occupied=new Set(g.enemies.map(e=>index(Math.round(e.x),Math.round(e.y))));
    g.airborne=g.airborne.filter(spore=>{
      if(g.gen-spore.born<sporeGenerations)return true;
      const to=landingSite(g,spore,occupied);
      if(to<0)return true;
      seedCell(g,to);
      g.spores++;
      if(g.phase==='fight')g.fx.push({kind:'sprout',from:spore.to,to});
      return false;
    });
  }
  // Drop L shapes or blinkers in clear patches near the surviving colonies.
  // A sparse or empty board can still recover, without seeding inside a pattern.
  function rain(g){
    const drops=[],near=[],open=[];
    const occupied=new Set(g.enemies.map(e=>index(Math.round(e.x),Math.round(e.y))));
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      if(Math.abs(x-X)<=2&&Math.abs(y-Y)<=2)continue;
      const i=index(x,y);
      if(g.board[i]||countNear(g,i)||occupied.has(i)||neighbors[i].some(j=>occupied.has(j)))continue;
      const close=neighbors[i].some(j=>neighbors[j].some(k=>g.board[k]));
      (close?near:open).push(i);
    }
    for(let n=0;n<rainLimit(g)&&(near.length||open.length);n++){
      const i=sample(g,near.length?near:open);
      const dx=sample(g,[-1,1]),dy=sample(g,[-W,W]);
      const group=sample(g,[[i,i+dx,i+dy],[i,i-1,i+1],[i,i-W,i+W]]);
      for(const j of group)seedCell(g,j);
      drops.push(...group);
      for(const pool of [near,open]){
        for(let j=pool.length-1;j>=0;j--){
          if(g.board[pool[j]]||countNear(g,pool[j]))pool.splice(j,1);
        }
      }
    }
    g.rainfall=drops.length;
    return drops;
  }
  // A contact shock takes priority over a regular death blast. Resolve ties
  // by distance, moving each cell at most once, outside cells first.
  function knockback(g,blasts){
    if(!blasts.length)return;
    const blocked=new Set(g.enemies.map(e=>index(Math.round(e.x),Math.round(e.y))));
    const pushes=new Map();
    for(const e of blasts){
      const cx=Math.round(e.x),cy=Math.round(e.y);
      const strong=e.type==='shock',radius=strong?shock.radius:blast.radius;
      effect(g,strong?'shock':'wave',cx,cy,radius,0,strong?'#ffef65':'#ffdc8c');
      for(let y=cy-radius;y<=cy+radius;y++)for(let x=cx-radius;x<=cx+radius;x++){
        const i=index(x,y);
        if(!inside(x,y)||!g.board[i])continue;
        const dx=x-cx,dy=y-cy,d=Math.hypot(dx,dy);
        const prev=pushes.get(i);
        if(d>radius||prev&&(prev.strong===strong?prev.d<=d:prev.strong))continue;
        // At the exact center, use the enemy's direction of travel.
        pushes.set(i,{i,x,y,d,strong,dx:d?dx:X-cx,dy:d?dy:Y-cy});
      }
    }
    for(const {i,x,y,d,dx,dy,strong} of [...pushes.values()].sort((a,b)=>b.d-a.d)){
      const length=Math.max(Math.abs(dx),Math.abs(dy))||1;
      const offset=(v,n)=>Math.sign(v)*Math.round(n*Math.abs(v)/length);
      let to=i;
      const steps=strong?shock.steps:d<=Math.SQRT2?blast.nearSteps:blast.outerSteps;
      for(let n=1;n<=steps;n++){
        const a=x+offset(dx,n),b=y+offset(dy,n),j=index(a,b);
        if(!inside(a,b)||core(a,b)||blocked.has(j)||g.board[j])break;
        to=j;
      }
      if(to===i)continue;
      g.board[to]=g.board[i];g.board[i]=null;
      g.fx.push({kind:'push',from:i,to});
    }
  }
  function casualties(g,blasts){
    const before=g.enemies;
    g.enemies=[];
    for(const e of before){
      if(e.hp>0){g.enemies.push(e);continue}
      if(e.escaped)continue;
      if(e.type!=='shock'&&e.type!=='bomb')blasts.push(e);
      g.kills++;
      const amount=bounty(g);
      if(amount>0){
        g.killEnergy+=amount;
        gain(g,amount);
        effect(g,'reward',e.x,e.y,amount,0,'#ffdf75');
      }
      if(e.type!=='bomb')effect(g,'pop',e.x,e.y,1,0,'#ff937d');
      if(e.type==='split')for(const sign of [-1,1]){
        const horizontal=Math.abs(X-e.x)>Math.abs(Y-e.y);
        spawn(g,{type:'small',x:Math.min(W-1,Math.max(0,e.x+(horizontal?0:sign))),
          y:Math.min(H-1,Math.max(0,e.y+(horizontal?sign:0)))});
      }
    }
    knockback(g,blasts);
  }
  function tick(g){
    if(g.phase!=='fight')return;
    // 15 minutes is 2,368 whole generations plus 160 ms. Do not resolve
    // another attack or birth past the deadline, even on a delayed frame.
    if(g.mode==='survival'&&(g.tick+1)*generationMs>survivalMs){
      g.frameMs=survivalMs-g.tick*generationMs;
      moveEnemies(g,g.frameMs/generationMs);
      g.phase=g.hp>0?'won':'lost';
      return;
    }
    g.frameMs=0;
    g.fx=[];
    moveEnemies(g,1);
    advanceGeneration(g);
    const blasts=[];
    const broken=combat(g,blasts);
    casualties(g,blasts);
    for(const [from,{cell}] of broken){
      releaseSpores(g,from,plantKind(cell)==='cotton'?cottonSpores.destroyed:1);
    }
    // New saplings cannot be attacked or knocked back on the landing tick.
    settleSpores(g);
    g.tick++;
    if(!g.hp)g.phase='lost';
    else if(continuous(g)){
      if(minuteAt(g.tick)>minuteAt(g.tick-1)){
        for(const to of rain(g))g.fx.push({kind:'rain',to});
      }
    }else if(g.spawned===g.queue.length&&!g.enemies.length){
      g.phase=g.wave>=finalWave?'won':'research';
      g.researchUsed=false;
    }
  }
  // Consume active play time only. Both movement and the HUD use this clock.
  function advance(g,ms,afterTick){
    if(g.phase!=='fight'||!Number.isFinite(ms)||ms<0)return;
    const target=elapsedMs(g)+ms;
    while(g.phase==='fight'&&(g.tick+1)*generationMs<=target){
      tick(g);
      afterTick?.(g);
    }
    if(g.phase!=='fight')return;
    if(g.mode==='survival'&&target>=survivalMs){tick(g);return}
    g.frameMs=target-g.tick*generationMs;
    moveEnemies(g,g.frameMs/generationMs);
  }
  function nextWave(g,onRainFrame){
    if(continuous(g)||g.phase!=='research'||g.wave>=finalWave)return false;
    g.wave++;
    prepareWave(g);
    onRainFrame?.(g,[]);
    const drops=rain(g);
    onRainFrame?.(g,drops);
    for(let i=0;i<rainGenerations;i++){
      advanceGeneration(g);
      settleSpores(g);
      onRainFrame?.(g,drops);
    }
    return true;
  }
  function buy(g,id){
    if(continuous(g)||g.phase!=='research'||g.wave>=finalWave||g.researchUsed)return false;
    if(id==='heal'){
      if(g.hp>=g.max||g.energy<healCost||g.healsUsed>=healLimit)return false;
      g.energy-=healCost;
      g.healsUsed++;
      g.hp=Math.min(g.max,g.hp+healAmount);
    }else{
      if(!Number.isInteger(id)||!tech[id])return false;
      const [, ,price,max]=tech[id];
      if(g.tech[id]>=max||g.energy<price)return false;
      g.energy-=price;g.tech[id]++;
      if(id===1)g.regen=regeneration(g);
      if(id===3){g.max+=growth;g.hp+=growth}
    }
    g.researchUsed=true;
    return true;
  }
  return {modes,continuous,generationMs,minuteMs,survivalMs,elapsedMs,advance,difficulty,
    W,H,X,Y,N,shapes,cost,health,maxHealth,enhancedChance,naturalSporeChance,sporeGenerations,rainGroups,rainGenerations,restore,countNear,deathReason,willLive,counter,bounty,names,types,tech,healCost,healAmount,index,core,inside,newGame,footprint,strokePoint,plan,place,explosion,
    flowerRates,flowers,plantKind,lilyReward,cottonSpores,healLimit,finalWave,blast,shock,entryPoint,life,moveEnemies,tick,nextWave,buy,sparseChance,extraRainGroups,rainLimit,enemyHP,hpStep,points,score};
})();
if(typeof module!=='undefined')module.exports=Defense;
