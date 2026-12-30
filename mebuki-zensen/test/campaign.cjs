// Run the prototype's active defense strategy against the new browser runtime.
// All snapshots used for recording come from a single deterministic game.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const out='test/results/';fs.mkdirSync(out,{recursive:true});
function strategy(){
 const put=(x,y)=>D.place(game,D.plan(game,x,y));
 window.plots=()=>{
   const g=game;
   for(const d of g.wave===1?[3,7,11,15]:[3]){
    const offset=d===3||d===11?-1:0;
    for(const a of [offset,offset-4,offset+4]){
     if(d<7&&a!==offset)continue;
     const positions=[[-d-1,a],[a,-d-1],[d,a],[a,d],[-d-1,-d-1],[d,-d-1],[d,d],[-d-1,d]];
     for(const side of new Set(g.queue.map(e=>e.side))){
       if(side>=4&&a!==offset||(side===1||side===3)&&d>12)continue;
       const [x,y]=positions[side];put(X+x,X+y);
     }
    }
   }
 };
 let prev=-1;
 window.assist=()=>{
   if(game.tick%10||prev===game.tick)return;
   prev=game.tick;
   for(const e of game.enemies){
    if(e.wait||e.x===0||e.x===38||e.y===0||e.y===38)continue;
    const x=Math.round(e.x),y=Math.round(e.y);
    if(Math.abs(X-x)>Math.abs(X-y))put(x+(x<X?1:-2),y);
    else put(x,y+(y<X?1:-2));
   }
 };
}
async function simulate(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  await p.goto(require('url').pathToFileURL(path.resolve('game/index.html')).href);await p.evaluate(()=>Art.ready);
  await p.evaluate(strategy);
  await p.evaluate(()=>{
   write('taught',true);setup(D.newGame(3450571044));
   window.timeline={};window.counts={};window.run=[];
  });
  for(let w=1;w<=15;w++){
   const r=await p.evaluate(()=>{
    if(game.phase!=='prep')throw Error('Expected preparation');
    plots();sync();timeline[game.wave+'.prep']=structuredClone(game);start();
    if(transition)advanceTransition(1600);
    let count=0;
    while(game.phase==='fight'){
     if(++count>1000)throw Error('stalled');
     assist();
     if([54,61,80,90,96,104,110,118,123,128,132,135,140,145,150,155].includes(game.tick))timeline[game.wave+'.'+game.tick]=structuredClone(game);
     fight(380);
     for(const f of game.fx)counts[f.kind]=1+(counts[f.kind]||0);
     if(game.tick%8===0)Art.render(game,200);
     if(transition?.kind==='boss')advanceTransition(1900);
    }
    if(transition)advanceTransition(2000);
    run.push([game.wave,game.phase,game.tick,game.kills,game.hp,game.energy]);
    return [game.wave,game.phase,game.hp,game.kills,modalType];
   });
   console.log(r);assert.equal(r[4],w===15?'dawn':'lab');
   if(w===15)assert.equal(await p.evaluate(()=>{advanceDawn(5610);return modalType}),'results');
   if(w<15)await p.evaluate(()=>{
    if(game.energy>=40)for(const id of [0,4,2,3,'heal'])if(!game.researchUsed&&document.querySelector('[data-action="buy-'+id+'"]:enabled')){
      document.querySelector('[data-action="buy-'+id+'"]').click();break;
    }
    document.querySelector('[data-action="next"]').click();
    if(transition)advanceTransition(2200);
   });
  }
  const log=await p.evaluate(()=>({run,counts,phase:game.phase,kills:game.kills,score:D.score(game).total,record:read('records').standard}));
  console.log(JSON.stringify(log));
  assert.equal(log.kills,516);assert.equal(log.phase,'won');assert.equal(log.score,log.record.score);
  assert.ok(log.counts.strike&&log.counts.shock&&log.counts.explosion);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(out+'timeline.json',await p.evaluate(()=>JSON.stringify(timeline)));
  fs.writeFileSync(out+'campaign.json',JSON.stringify(log,null,2));
 }finally{await browser.close()}
}
if(require.main===module)simulate().catch(e=>{console.error(e);process.exitCode=1});
module.exports={strategy};


