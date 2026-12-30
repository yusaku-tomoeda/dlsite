'use strict';
// An independent, wrapping study plot. No combat, spores, rain or research.
let gardenTimer=null;
function stopGarden(){
 clearInterval(gardenTimer);gardenTimer=null;
}
function garden(tabs){
 const size=9,plots=[
  ['ブロック',[[3,3],[4,3],[3,4],[4,4]],'どの若木も周りに仲間が3本いるので、4本とも生き残ります。1本抜いてから1世代進めてみましょう。'],
  ['ひし形',[[4,3],[3,4],[5,4],[4,5]],'4本とも、周りに2本ずつあります。中央には芽が出ず、形も変わりません。'],
  ['ブリンカー',[[3,4],[4,4],[5,4]],'3本が縦と横に交互に並びます。世代ごとに反撃できる場所が変わります。'],
  ['グライダー',[[2,1],[3,2],[1,3],[2,3],[3,3]],'4世代ごとに右下へ1マス進みます。端まで進むと、反対側から現れます。'],
  ['隣り合うブロック',[[2,3],[3,3],[2,4],[3,4],[4,3],[5,3],[4,4],[5,4]],'真ん中の4本は過密で枯れます。ブロックを離して植えたときと比べてみましょう。'],
  ['自由に植える',[],'マスを押すと若木を植えたり抜いたりできます。気になる形を試してみましょう。']
 ];
 let cells,preview,age;
 const world={gen:0,tech:[]};
 const at=(x,y)=>((y+size)%size)*size+(x+size)%size;
 const options=plots.map(([name],j)=>'<option value="'+j+'">'+name+'</option>').join('');
 dialog('book','森の図鑑',tabs+'<div id="garden">'+
  '<div class="gardenTop"><select id="seed" aria-label="試したい形">'+options+'</select><span id="generation"></span></div>'+
  '<div id="mini" aria-label="練習用の森"></div>'+
  '<div class="gardenActions"><button id="again">'+icon('undo')+'やり直す</button><button id="run"></button><button id="step" class="gold">1世代進める</button></div>'+
  '<p class="hint" id="explain"></p><p>マスを押すと若木を植えたり抜いたりできます。＋は次に芽吹く場所、×は枯れる場所です。ここでは、草木の数だけで変化が決まります。防衛中の森には影響しません。</p></div>',button('戻る','close','gold'));
 const grid=$('mini');
 const buttons=Array.from({length:size*size},(_,i)=>{
   const b=document.createElement('button');
   b.type='button';b.dataset.cell=i;
   b.onclick=()=>{
    stopGarden();cells[i]=!cells[i];refresh();
    textOf('explain','「1世代進める」を押すと、今の形がどう変わるか確認できます。');
    Sound.cue(cells[i]?'plant':'pull');
   };
   grid.append(b);return b;
 });
 function refresh(){
  const label=gardenTimer?'停止':'自動';
  const run=$('run');
  if(run.textContent!==label)run.innerHTML=icon(gardenTimer?'pause':'play')+label;
  $('step').disabled=!!gardenTimer;
  textOf('generation',age+' 世代　'+cells.filter(Boolean).length+' 本');
  preview=cells.map((occupied,i)=>{
   const x=i%size,y=Math.floor(i/size);
   let n=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)
    if((dx||dy)&&cells[at(x+dx,y+dy)])n++;
   const alive=D.willLive(world,occupied,n,i,age+1);
   const b=buttons[i],state=occupied?alive?'stay':'fade':alive?'bud':'empty';
   if(b.className!==state){
    if(occupied&&!b.firstChild)b.innerHTML=art('sapling');
    if(!occupied&&b.firstChild)b.replaceChildren();
    b.className=state;
    b.setAttribute('aria-pressed',!!occupied);
   }
   b.setAttribute('aria-label',(y+1)+'行'+(x+1)+'列　周りに'+n+'本　'+
      (occupied?alive?'生き残る':'枯れる':alive?'芽吹く':'空きマス'));
   return alive;
  });
 }
 function step(){
  cells=preview;age++;refresh();
  if(!gardenTimer)Sound.cue('plant');
  if(gardenTimer&&cells.every((v,i)=>v===preview[i])){
    stopGarden();refresh();
    textOf('explain',cells.some(Boolean)?'この先も同じ形が続きます。どこか1マスを押して、変化を見てみましょう。':'草木がすべて枯れました。「やり直す」を押すと、元の形に戻ります。');
  }
 }
 function reset(){
  stopGarden();age=0;
  const [,coords,note]=plots[$('seed').value];
  textOf('explain',note);
  cells=Array(size*size).fill(false);
  for(const [x,y] of coords)cells[at(x,y)]=true;
  refresh();
 }
 $('again').onclick=reset;$('seed').onchange=reset;
 $('step').onclick=step;
 $('run').onclick=()=>{
  if(gardenTimer)stopGarden();
  else gardenTimer=setInterval(()=>{if(!document.hidden)step()},720);
  refresh();
 };
 reset();
}
