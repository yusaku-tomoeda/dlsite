'use strict';
let lastFrame=performance.now(),lastSave=0,lastSky=0,lastPaint=0,lastBoss=false;
let saved=null;
function readSave(){
 if(saved)return saved;
 const data=read('session');
 if(!data||!Object.hasOwn(modes,data.mode)||!Array.isArray(data.board)||data.board.length!==D.N||
    !['prep','fight','research'].includes(data.phase)||!Array.isArray(data.enemies)||!Array.isArray(data.queue))return null;
 try{return D.restore(data)}catch{return null}
}
function save(){
 if(!game||over(game))return;
 lastSave=performance.now();saved={...game,fx:[]};
 write('session',saved);
}
function sync(){
 if(!game)return;
 const g=game,cont=D.continuous(g),prep=g.phase==='prep',fight=g.phase==='fight',busy=!!transition;
 const chapter=cont?Math.floor(D.elapsedMs(g)/D.minuteMs)+1:g.wave;
 const period=chapter<6?'day':chapter<11?'dusk':'night';
 if($('game').dataset.time!==period)$('game').dataset.time=period;
 textOf('modeLabel',cont?(g.mode==='survival'?'残り時間':'防衛時間'):'ウェーブ');
 textOf('wave',cont?timeLabel(g):g.wave+' / '+D.finalWave);
 textOf('hp',g.hp);textOf('maximum','/ '+g.max);
 $('life').style.width=(100*g.hp/g.max)+'%';
 textOf('energy',fmt(g.energy));textOf('gen',fmt(g.gen));textOf('mobGen',fmt(g.gen)+' 世代');
 textOf('alive',g.board.reduce((s,c)=>s+!!c,0));textOf('kills',fmt(g.kills));textOf('score',fmt(D.score(g).total));
 textOf('phase',transition?.kind==='rain'?'恵みの雨':prep?'準備中':paused?'一時停止':fight?'防衛中':over(g)?'防衛終了':'研究');
 const next=upcoming(g),enemy=next[0]||g.enemies[0];
 const status=(enemy?art(enemy.type):'')+(cont?'魔物 Lv. '+D.difficulty(Math.floor(D.elapsedMs(g)/60000)).level:
  '残り '+(next.length+g.enemies.length)+' 体')+icon('right');
 if($('threat').dataset.markup!==status){$('threat').innerHTML=status;$('threat').dataset.markup=status}
 const hint=predict?'＋は芽吹く場所、×は枯れる場所です。魔物の移動や攻撃は含みません。':
  erase?'草木を1本ずつ抜きます。自分で植えた若木なら、しずくが戻ります。':
  suggestions(g).length&&!g.board.some(Boolean)?'赤い矢印が魔物の進路です。金色の枠に植えましょう。':
  hints[shape];
 textOf('tip',hint);
 for(const el of document.querySelectorAll('[data-shape]')){
   el.setAttribute('aria-pressed',!erase&&el.dataset.shape===shape);
   el.disabled=busy||(!prep&&!fight);
 }
 $('undo').disabled=busy||!prep||!historyStack.length;
 $('erase').disabled=busy||!prep;
 $('erase').setAttribute('aria-pressed',erase);
 $('predict').setAttribute('aria-pressed',predict);
 $('predict').disabled=busy;
 $('zoom').disabled=busy;
 $('shade').hidden=!paused||busy;
 for(const el of document.querySelectorAll('[data-speed]')){
   el.disabled=g.mode==='survival'&&el.dataset.speed!=='1';
   el.setAttribute('aria-pressed',Number(el.dataset.speed)===speed);
 }
 const label=prep?'防衛開始':paused?'再開':'一時停止';
 if($('start').dataset.label!==label){
   $('start').dataset.label=label;
   $('start').innerHTML=icon(fight&&!paused?'pause':'play')+label;
 }
 $('start').disabled=busy||(!prep&&!fight);
}
function setup(g,resuming=false){
 dismiss();game=g;speed=1;paused=resuming&&g.phase==='fight';
 transition=null;historyStack=[];predict=erase=false;hover=null;
 shape='block';lastBoss=g.enemies.some(e=>e.type==='boss');
 $('titleScreen').hidden=true;$('game').hidden=false;
 $('banner').hidden=true;Art.reset();sync();Art.resize();save();
 if(g.phase==='research')lab();
 else if(!resuming&&!read('taught',false)){firstLesson=true;guide()}
}
function home(){
 save();dismiss();cancelGesture();game=null;transition=null;historyStack=[];paused=false;
 $('game').hidden=true;$('titleScreen').hidden=false;$('banner').hidden=true;Art.reset();
}
function winOrLose(){
 const g=game,mode=g.mode;
 const r=records[mode]??={plays:0,wins:0,score:0,ms:0,wave:0};
 r.plays++;r.wins+=Number(g.phase==='won');
 r.wave=Math.max(g.wave,r.wave);
 r.ms=Math.max(r.ms,D.elapsedMs(g));
 const total=D.score(g).total;g.newBest=total>r.score;
 r.score=Math.max(total,r.score);
 write('records',records);saved=null;write('session',null);
 Sound.cue(g.phase==='won'?'victory':'lost');
}
function banner(label,subtitle,kind='magic'){
 const el=$('banner');el.hidden=prefs.light;
 el.innerHTML='<div class="splash '+(kind==='boss'?'bad':kind)+'"><i></i>'+art(kind)+'<div><small>'+subtitle+'</small><strong>'+label+'</strong></div></div>';
}
function start(){
 if(!game||transition||modal.open)return;
 $('message').hidden=true;
 if(game.phase==='prep'){
   if(!game.board.some(Boolean)&&game.energy>=1){toast('まずは魔物の進路に若木を植えましょう');return}
   game.phase='fight';historyStack=[];erase=false;hover=null;predict=false;
   D.moveEnemies(game,0);
   if(!prefs.light){
    transition={kind:'opening',at:0,duration:1480};
    banner('防衛開始',D.continuous(game)?modes[game.mode][0]:(game.wave===15?'最終ウェーブ':'第'+game.wave+'ウェーブ'));
   }
   Sound.cue('begin');
 }else if(game.phase==='fight'){
   paused=!paused;
   cancelGesture();
 }
 lastFrame=performance.now();sync();save();
}
function nextWave(){
 if(game.phase!=='research')return;
 const frames=[];
 D.nextWave(game,(g,drops)=>frames.push({g:structuredClone(g),drops:[...drops]}));
 dismiss();lastBoss=false;erase=predict=false;Art.reset();Art.rainfall();historyStack=[];
 transition={kind:'rain',frames,at:0,idx:0,duration:prefs.light?320:1900};
 banner('恵みの雨','第'+game.wave+'ウェーブへ');
 sync();save();
}
function advanceTransition(ms){
 const a=transition;a.at+=ms;
 if(a.kind==='rain'){
   const idx=Math.min(4,Math.floor(5*a.at/a.duration));
   if(idx!==a.idx){a.idx=idx;if(idx===1)Art.planted(game,a.frames[idx].drops)}
 }
 if(a.at<a.duration)return;
 transition=null;$('banner').hidden=true;
 sync();
 if(a.kind==='end'){
  if(game.phase==='research')lab();
  else if(game.phase==='won'&&!prefs.light)dawn();
  else results();
 }
}
function fight(ms){
 let before=game.board;
 D.advance(game,ms*speed,g=>{Art.update(g,before);before=g.board;sync()});
 if(D.continuous(game))textOf('wave',timeLabel(game));
 const boss=game.enemies.some(e=>e.type==='boss');
 if(boss&&!lastBoss&&game.phase==='fight'){
   Sound.cue('boss');
    if(!prefs.light){transition={kind:'boss',at:0,duration:1480};banner('夜の王、襲来','強敵出現','boss');sync()}
   else toast('夜の王が現れました！');
 }
 lastBoss=boss;
 if(game.phase==='fight'){
   if(performance.now()-lastSave>2800)save();
   return;
 }
 cancelGesture();hover=null;predict=false;
 if(over(game))winOrLose();
 else {save();Sound.cue('clear')}
 transition={kind:'end',at:0,duration:prefs.light?240:1450};
 Art.celebrate(game.phase!=='lost');
 if(game.phase==='lost')banner('防衛終了','世界樹の森','boss');
 else banner(game.phase==='won'?'完全勝利':'防衛成功',D.continuous(game)?modes[game.mode][0]:'第'+game.wave+'ウェーブ','joy');
 sync();
}
function frame(t){
 const ms=Math.max(0,Math.min(180,t-lastFrame));lastFrame=t;
 if(!document.hidden&&modalType==='dawn')advanceDawn(ms);
 if(!document.hidden&&!modal.open){
   if(t-lastSky>=32){Art.skyFrame(t,!game);lastSky=t}
  if(game){
   if(transition)advanceTransition(ms);
   else if(!paused&&game.phase==='fight')fight(ms);
   if(t-lastPaint>=(prefs.light&&game.phase==='prep'?65:0)){
    const visible=transition?.kind==='rain'?transition.frames[transition.idx].g:game;
    Art.render(visible,paused?0:Math.min(180,t-lastPaint));lastPaint=t;
   }
  }
 }
 requestAnimationFrame(frame);
}
function setShape(k){
 if(transition||!game)return;
 shape=k;erase=false;Art.invalidate();sync();
}
function setErase(){
 if(!game||transition||game.phase!=='prep')return;
 erase=!erase;Art.invalidate();sync();
}
function undo(){
 if(!game||transition||game.phase!=='prep'||!historyStack.length)return;
 game=historyStack.pop();Art.reset();sync();save();Sound.cue('pull');
}
function edit(point,drag=false){
 if(!game||paused||!point||transition||modal.open||over(game))return;
 const p=D.plan(game,point.x,point.y,erase,shape);
 if(p.error){
  if(!drag){toast(p.error);Sound.cue('no')}
  return;
 }
 if(game.phase==='prep'&&(!gesture||!gesture.remembered)){
   historyStack.push(structuredClone(game));
   if(historyStack.length>50)historyStack.shift();
   if(gesture)gesture.remembered=true;
 }
 if(!D.place(game,p))return;
 $('message').hidden=true;
 Art.planted(game,p.indices,p.erase);Sound.cue(erase?'pull':'plant');
 if(!drag&&p.fragile&&!erase&&game.phase==='prep'){
  toast((p.dense?'草木が密集しています。':'周りの草木が足りません。')+'次の世代で枯れる若木があります。');
 }
 sync();if(!drag)save();
}
function pointAt(e){
 const b=board.getBoundingClientRect(),c=Art.cam;
 const x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
 if(x<0||x>=1||y<0||y>=1)return null;
 const col=Math.floor(x*c.span+c.x),row=Math.floor(y*c.span+c.y);
 // Either half of a gold marker accepts the pointer. A
 // long press switches to precise targeting without snapping.
 if(e.type!=='wheel'&&!gesture?.lens&&!gesture?.draw){
   const plot=suggestions(game).find(([u,v])=>col>=u&&col<u+2&&row>=v&&row<v+2);
   if(plot)return {x:plot[0],y:plot[1]};
 }
 return {x:col,y:row};
}
function cancelGesture(){
 if(gesture){
  clearTimeout(gesture.timer);
  if(board.hasPointerCapture(gesture.id))board.releasePointerCapture(gesture.id);
 }
 gesture=null;hover=null;$('lens').hidden=true;
}
board.addEventListener('pointerdown',e=>{
 if(gesture||transition||paused||modal.open||e.button!==0)return;
 const p=pointAt(e);if(!p)return;
 e.preventDefault();board.focus({preventScroll:true});board.setPointerCapture(e.pointerId);
 hover=p;
 const touch=e.pointerType!=='mouse';
 gesture={id:e.pointerId,touch,p,startX:e.clientX,startY:e.clientY,cx:e.clientX,cy:e.clientY,
  x:Art.cam.x,y:Art.cam.y,draw:Art.cam.span===W&&!touch};
 if(gesture.draw)edit(p);
 else if(touch)gesture.timer=setTimeout(()=>{
   if(!gesture||gesture.pan)return;
   gesture.lens=true;hover=pointAt({clientX:gesture.cx,clientY:gesture.cy});$('lens').hidden=false;
 },245);
});
board.addEventListener('pointermove',e=>{
 if(transition||paused||modal.open)return;
 if(!gesture){if(e.pointerType==='mouse')hover=pointAt(e);return}
 const d=gesture;if(d.id!==e.pointerId)return;
 d.cx=e.clientX;d.cy=e.clientY;
 const dx=d.cx-d.startX,dy=d.cy-d.startY;
 if(Art.cam.span<W&&!d.lens&&(d.pan||Math.hypot(dx,dy)>7)){
  d.pan=true;hover=null;clearTimeout(d.timer);
  const scale=Art.cam.span/board.getBoundingClientRect().width;
  Art.pan(d.x-dx*scale,d.y-dy*scale);return;
 }
 hover=pointAt(e);
 if(!hover||!d.draw)return;
 const [x,y]=D.strokePoint(hover.x,hover.y,d.p.x,d.p.y,erase,shape);
 const key=x+'-'+y;
 if(d.last!==key){d.last=key;edit({x,y},true)}
});
board.addEventListener('pointerup',e=>{
 if(!gesture||gesture.id!==e.pointerId)return;
 const p=pointAt(e),d=gesture;
 if(!d.pan&&!d.draw&&p)edit(p);
 if(d.remembered)save();
 cancelGesture();
 if(!d.touch&&!d.pan)hover=p;
});
for(const type of ['lostpointercapture','pointercancel'])board.addEventListener(type,e=>{if(gesture?.id===e.pointerId)cancelGesture()});
board.addEventListener('pointerleave',()=>{if(!gesture)hover=null});
board.addEventListener('contextmenu',e=>e.preventDefault());
board.addEventListener('wheel',e=>{
 e.preventDefault();if(transition)return;
 if((e.deltaY<0)===(Art.cam.span===W))Art.zoom(pointAt(e));
},{passive:false});
function switchZoom(){
 $('message').hidden=true;
 Art.zoom();hover=null;
 if(Art.cam.span<W)toast('ドラッグで移動、クリックで植えられます');
}
function choose(action,el){
 if(!modal.open&&transition?.kind==='end')return;
 if(action.startsWith('new-')){
  const mode=action.slice(4);
  if(readSave())return confirmStart(mode);
  return setup(D.newGame(undefined,mode));
 }
 if(action.startsWith('accept-'))return setup(D.newGame(undefined,action.slice(7)));
 if(action.startsWith('buy-')){
   const id=action.slice(4);
   if(D.buy(game,id==='heal'?id:+id)){
     Sound.cue('buy');sync();save();lab();
     toast(id==='heal'?'世界樹のHPが回復しました':D.tech[+id][0]+'の研究が完了しました');
   }
   return;
 }
 if(action.startsWith('page-'))return book(+action.slice(5));
 switch(action){
  case 'close':back();break;
  case 'menu':if(transition?.kind!=='end')menu();break;
  case 'home':home();break;
  case 'restart':confirmStart(game.mode);break;
  case 'retry':setup(D.newGame(undefined,game.mode));break;
  case 'continue':{const data=readSave();if(data)setup(data,true);else modeSelect();break}
  case 'modes':modeSelect();break;
  case 'scores':scores();break;
  case 'replay-dawn':dawn(true);break;
  case 'score':score();break;
  case 'research-info':researchInfo();break;
  case 'settings':settings();break;
  case 'sound':prefs.sound=!prefs.sound;config();Sound.init();break;
  case 'full':toggleFullscreen();break;
  case 'book':inGuide=false;book();break;
  case 'guidebook':book();break;
  case 'guide':guide();break;
  case 'prev':guide(guideStep-1);break;
  case 'forward':guide(guideStep+1);break;
  case 'try':
    el.innerHTML=pattern('block');el.disabled=true;Sound.cue('plant');
    $('outcome').classList.add('good');
    $('outcome').textContent='成功！　若木を'+(4*document.querySelectorAll('.spot:disabled').length)+'本植えました。';break;
  case 'skip':finishLesson();break;
  case 'finish':finishLesson(true);break;
  case 'start':start();break;
  case 'threat':threat();break;
  case 'zoom':switchZoom();break;
  case 'erase':setErase();break;
  case 'undo':undo();break;
  case 'predict':predict=!predict;Art.invalidate();sync();$('message').hidden=true;
   if(predict&&!$('tip').offsetHeight)toast('＋は芽吹く場所、×は枯れる場所です');break;
  case 'next':nextWave();break;
 }
}
async function toggleFullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('この環境では全画面表示を利用できません')}
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 Sound.init();Sound.cue('tap');
 const {speed:rate,action,shape:k}=el.dataset;
 if(rate){speed=+rate;sync()}
 else if(k)setShape(k);
 else if(action)choose(action,el);
});
document.addEventListener('input',e=>{
 const k=e.target.dataset.setting;if(!k)return;
 prefs[k]=e.target.type==='range'?Number(e.target.value):e.target.checked;
 config();Sound.init();Art.makeFloor();
});
modal.addEventListener('cancel',e=>{e.preventDefault();back()});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey)return;
 Sound.init();
 if(e.key==='F11'){e.preventDefault();toggleFullscreen();return}
 if(e.key==='Escape'&&e.repeat){e.preventDefault();return}
 if(modal.open)return;
 const key=e.key.toLowerCase();
 if(!game){
  if(key==='enter'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();modeSelect()}
  return;
 }
 if(transition)return;
 if(key==='escape'){
   // Do not let the same keystroke cancel the dialog it just opened.
   e.preventDefault();
   if(gesture)cancelGesture();else if(Art.cam.span<W)switchZoom();else menu();
   return;
 }
 if(key===' '){e.preventDefault();if(!e.repeat)start();return}
 if(paused)return;
 if(e.ctrlKey&&key==='z'){e.preventDefault();undo();return}
 if(e.ctrlKey)return;
 if(key==='e')setErase();
 if(key==='p')choose('predict');
 if(key.length===1&&Number(key)>=1&&Number(key)<=shapes.length)setShape(shapes[Number(key)-1]);
 if(key.startsWith('arrow')){
   e.preventDefault();board.focus({preventScroll:true});
   const x=(hover?.x??X)+(key==='arrowright'?1:key==='arrowleft'?-1:0),
    y=(hover?.y??X)+(key==='arrowdown'?1:key==='arrowup'?-1:0);
   if(D.inside(x,y)){hover={x,y};if(Art.cam.span<W)Art.pan(x-8,y-8)}
 }
 if(key==='enter'&&document.activeElement===board&&hover){e.preventDefault();edit(hover)}
});
function background(){
 if(game){
   cancelGesture();
   if(game.phase==='fight')paused=true;
   save();sync();
 }
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)background();
 lastFrame=performance.now();Sound.apply();
});
window.addEventListener('pagehide',background);
window.addEventListener('blur',()=>{if(!document.hidden)background()});
window.addEventListener('resize',()=>{cancelGesture();Art.resize()});
const controlSize=new ResizeObserver(()=>{if(game)Art.resize()});
for(const side of ['.left','aside.right','.strip'])controlSize.observe(document.querySelector(side));
window.addEventListener('bloomback',()=>{
 if(modal.open)back();
 else if(game&&!transition)menu();
});
if(!document.fullscreenEnabled)document.querySelector('.utilities .full').hidden=true;
config();Art.resize();requestAnimationFrame(frame);


