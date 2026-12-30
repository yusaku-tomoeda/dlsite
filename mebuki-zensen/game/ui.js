'use strict';
const D=Defense, $=id=>document.getElementById(id);
const W=D.W, X=D.X, mid=D.X+.5, shapes=Object.keys(D.shapes);
const fmt=n=>Number(n).toLocaleString('ja-JP');
const timeText=(ms,up=false)=>{
 const seconds=Math.max(0,(up?Math.ceil:Math.floor)(ms/1000));
 return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
};
const paths={
 play:'M7 4L20 12 7 20Z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 heart:'M12 21 3 12C-2 5 7 0 12 6 17 0 26 5 21 12Z',
 right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19 19 5',
 book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15M5 9l3 .4M5 13l3 .4M16 9.4l3-.4M16 13.4l3-.4',
 menu:'M3 5h18M3 12h18M3 19h18',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 sound:'M3 9v6h4l6 5V4L7 9ZM16 9q3 3 0 6m3-9q6 6 0 12',
 mute:'M3 9v6h4l6 5V4L7 9Zm14 1 5 5m0-5-5 5',
 gear:'M10 2h4l1 3 2 1 3-.3 2 3.6-2 2.7v1l2 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5L2 15l2-2v-2L2 9l2-3.5L7 6l2-1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
 cup:'M6 3h12v5q0 8-6 8T6 8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v4m-5 1h10',
 cycle:'M4 10a8 8 0 0 1 14-3l2 3M15 10h5V5M20 14a8 8 0 0 1-14 3l-2-3m5 0H4v5',
 leaf:'M4 20 16 8M6 18Q-1 3 21 3q0 20-15 15',
 swords:'M4 3h3l13 14-3 3L4 7zM13 20l7-7M5 20l6-6M13 9l5-6h3v4l-5 5M3 13l7 7',
 shovel:'m3 17 1-3 5-5 6 6-5 5-7 1ZM12 12l6-6m-3-2 2-2 5 5-2 2-3-2z',
 undo:'M9 4 3 10l6 6M3 10h11q7 0 7 9',
 eye:'M2 12Q12-3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 zoom:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8m-4-4v8',
 minus:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8',
 home:'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',tick:'m4 12 5 5L20 6',
 flask:'M8 3h8m-6 0v6l-6 9q-1 3 2 3h12q3 0 2-3l-6-9V3M7 14h10',
};
function icon(k){
 return '<svg aria-hidden="true" class="icon '+k+'" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
}
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const art=k=>'<img class="unit" alt="" src="assets/'+(k==='small'?'split':k)+'.webp">';
const button=(label,key,style='',disabled=false)=>'<button data-action="'+key+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const modes={
 standard:['世界樹の防衛戦','全15ウェーブ。戦いの合間に研究を進め、森を強くしましょう。','tree'],
 survival:['15分サバイバル','研究なしで15分間、絶え間なく現れる魔物から世界樹を守ります。','fast'],
 endless:['エンドレス','時間制限も研究もありません。世界樹のHPが尽きるまで、記録に挑みましょう。','boss']
};
const plantInfo={
 sapling:['若木','しずくを使って植える、森の基本の草木です。胞子や雨からも芽吹きます。'],
 star:['星花','ときどき咲く、星の形の花。若木よりもHPと反撃の威力が1ずつ高くなります。'],
 thorn:['いばら花','ときどき咲く、とげのある花。周囲の草木がちょうど2本なら、反撃の威力が5から7に上がります。'],
 cotton:['綿毛草','自然に枯れると、ときどき胞子を2個飛ばします。魔物に壊されると必ず3個飛ばします。'],
 lily:['彼岸花','ごくまれに咲く赤い花。過疎や過密で枯れると、しずくが1増えます。']
};
const monsters={
 normal:['クロモコ','世界樹へまっすぐ進みます。進路に若木を植えて迎え撃ちましょう。'],
 fast:['ヒバシリ','足が速い魔物です。早めに進路をふさぎましょう。'],
 tank:['ヨロイオニ','頑丈で一撃も重い魔物です。何列も草木を植えると効果的です。'],
 split:['フタゴスライム','倒すと小さなスライム2体に分かれます。'],
 small:['コスライム','分裂して生まれた小さな魔物。親よりも素早く進みます。'],
 eater:['オオグチ','反撃に耐えると、壊した草木1本につきHPを1回復します。'],
 shock:['イカヅチ','攻撃のたびに半径4マス以内の草木を最大8マス吹き飛ばします。'],
 bomb:['バクダマ','倒すと爆発し、半径3マス以内の草木をすべて壊します。'],
 boss:['夜の王','群れを率いる強敵。世界樹にたどり着くと大きなダメージを与えます。']
};
const hints={
 block:'周りが空いていれば、4本が正方形を保ちます。',
 diamond:'中央を空けて、上下左右に1本ずつ植えます。',
 single:'若木を1本植えます。周りに2〜3本あれば生き残ります。'
};
function pattern(k){
 const s=D.shapes[k],size=s.size;
 return '<div class="formation" style="--count:'+size+'">'+s.cells.map(([x,y])=>'<img alt="" style="grid-area:'+(y+1)+'/'+(x+1)+'" src="assets/sapling.webp">').join('')+'</div>';
}
$('patterns').innerHTML=shapes.map(k=>'<button data-shape="'+k+'" title="'+hints[k]+'">'+pattern(k)+'<span>'+D.shapes[k].name+'</span><small>'+art('drop')+D.cost(k)+'</small></button>').join('');
const modal=$('modal'), board=$('board');
let game=null,speed=1,paused=false,shape='block',erase=false,predict=false,transition=null;
let modalType='',guideStep=0,firstLesson=false,hover=null,gesture=null,historyStack=[];
const over=g=>g.phase==='won'||g.phase==='lost';
// The first wave approaches along two lines, with a spread of three squares.
// Keep the suggested blocks stable, even when all markers are filled.
const firstPlots=[[2,2],[5,5],[9,8],[13,13],[16,16],[4,15],[9,15],[4,18],[8,19],[12,18],[4,21],[8,22]];
function suggestions(g){
 if(g.wave!==1||g.phase!=='prep'||erase||predict||shape!=='block')return [];
 return firstPlots.filter(([x,y])=>{
   const p=D.plan(g,x,y,false,shape);
   return !p.error&&!p.fragile&&p.indices.every(i=>!D.countNear(g,i));
 });
}
const storeKey='bloom.guard.1.';
function read(key,or=null){
 try{return JSON.parse(localStorage.getItem(storeKey+key))??or}catch{return or}
}
let saveWarning=false;
function write(key,value){
 try{
  if(value==null)localStorage.removeItem(storeKey+key);
  else localStorage.setItem(storeKey+key,JSON.stringify(value));
  return true;
 }catch{
  if(!saveWarning)toast('保存できません。端末の空き容量や保存の設定をご確認ください。',5000);
  saveWarning=true;
  return false;
 }
}
const prefs={music:32,sfx:65,sound:true,light:matchMedia('(prefers-reduced-motion: reduce)').matches,
 shake:true,numbers:true,simple:false,...read('prefs',{})};
let records=read('records',{}),noticeTimer;
function toast(t,ms=1900){
 clearTimeout(noticeTimer);
 const el=$('message');
 if(modal.open)modal.append(el);else document.body.append(el);
 el.textContent=t;el.hidden=false;
 noticeTimer=setTimeout(()=>el.hidden=true,ms);
}
function config(){
 document.body.classList.toggle('reduced',prefs.light);
 const el=document.querySelector('[data-action="sound"]');
 el.innerHTML=icon(prefs.sound?'sound':'mute');
 el.setAttribute('aria-pressed',prefs.sound);
 Sound.apply();
 write('prefs',prefs);
}
function textOf(id,value){
 let el=$(id);if(el.textContent!==String(value))el.textContent=value;
}
function forecast(g,request){
 // Only evaluate the colony. No combat, rain or random stream on the real board.
 const copy={...g,board:g.board.slice(),airborne:g.airborne.slice(),fx:[]};
 if(request&&!request.error)D.place(copy,request);
 const before=copy.board;D.life(copy);
 const births=[],losses=[];
 for(let i=0;i<D.N;i++){
  if(!before[i]&&copy.board[i])births.push(i);
  if(before[i]&&!copy.board[i])losses.push(i);
 }
 return {births,losses};
}
function upcoming(g){
 return D.continuous(g)?g.queue:g.queue.slice(g.spawned);
}
function timeLabel(g){
 return g.mode==='survival'?timeText(D.survivalMs-D.elapsedMs(g),true):timeText(D.elapsedMs(g));
}
