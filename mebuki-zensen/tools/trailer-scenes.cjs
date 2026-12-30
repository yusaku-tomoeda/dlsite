'use strict';
// 実際のゲーム画面の上に、時計を共有するテロップ・カメラ・説明用の盤面を合成。
module.exports=async function scenes({fps,opening,shock}){
 await Art.ready;await document.fonts.ready;
 // 拡大カットでは盤面だけを高解像度で描き、出力サイズは固定する。
 if(fps===30)Object.defineProperty(window,'devicePixelRatio',{value:2.1});
 write('taught',true);prefs.music=0;prefs.sfx=43;prefs.light=false;Sound.init();
 const film=document.createElement('canvas');film.width=1920;film.height=1080;
 film.style.cssText='position:fixed;inset:0;z-index:99999;pointer-events:none;width:100%;height:100%';
 document.body.append(film);
 const c=film.getContext('2d'),imgs={};
 await Promise.all('forest valley logo main joy sapling star thorn tree normal fast boss shock magic drop'.split(' ').map(async k=>{
  const im=imgs[k]=new Image();im.src='assets/'+k+'.webp';await im.decode();
 }));
 const pi=Math.PI,sin=Math.sin,cos=Math.cos,clamp=x=>Math.min(1,Math.max(0,x));
 const smooth=x=>clamp(x)**2*(3-2*clamp(x)),ease=x=>1-(1-clamp(x))**4;
 const gold='#ffe271',lime='#baff61',white='#fffced',dark='#042427';
 let t=0,previous=-1,dt=1/fps;
 const at=s=>previous<s&&t>=s;
 let bossSeen=false;
 const mix=(a,b,k)=>a+(b-a)*k;
 const transitionTimes=[4,14,18,23.5,28,32,36];
 function gradient(y,h,stops){
  const g=c.createLinearGradient(0,y,0,y+h);
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
 }
 function rect(x,y,w,h,color,r=0,border=null,lw=3){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  if(border){c.strokeStyle=border;c.lineWidth=lw;c.stroke()}
 }
 function fade(a,draw){
  if(a<=0)return;
  c.save();c.globalAlpha*=clamp(a);draw();c.restore();
 }
 function sprite(k,x,y,w,angle=0,shadow=0){
  const im=imgs[k],h=im.height*w/im.width;
  c.save();c.translate(x,y);c.rotate(angle);
  if(shadow){c.shadowColor='#001a21aa';c.shadowOffsetY=shadow*.7;c.shadowBlur=shadow}
  c.drawImage(im,-w/2,-h/2,w,h);c.restore();
 }
 function txt(s,x,y,size,color=white,max=1800,edge=.13,italic=false){
  c.save();c.translate(x,y);if(italic)c.transform(1,0,-.09,1,0,0);
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font='800 '+size+'px Bloom, Maru, sans-serif';
  if(c.measureText(s).width>max*1.20)throw Error('テロップが長すぎます '+s);
  if(edge){
   c.strokeStyle='#041f24';c.lineWidth=size*edge;c.shadowColor='#00131db0';c.shadowBlur=8;c.shadowOffsetY=5;
   c.strokeText(s,0,0,max);c.shadowColor='transparent';
  }
  c.fillStyle=Array.isArray(color)?gradient(-size*.52,size,color):color;
  c.fillText(s,0,0,max);c.restore();
 }
 function genre(y,age,scale=1){
  const k=ease(age/.44);
  fade(k,()=>{
   c.translate(960,y);c.scale(scale,scale);
   txt('ライフゲーム',-545-430*(1-k),0,128,['#f4ffb1','#baff54','#70db43'],738,.14,true);
   txt('タワーディフェンス',434+430*(1-k),0,108,['#fff7bf','#ffde5f','#ffac35'],955,.15,true);
   txt('×',-110,-6,122+40*sin(pi*k),white,112,.13,true);
  });
 }
 function band(s,x,y,w,size=47){
  rect(x-w/2,y-43,w,86,gradient(y-43,86,['#1b7355','#063936']),43,'#f8d278',4);
  txt(s,x,y,size,white,w-42,0);
 }
 function caption(s,b,age){
  const f=ease(age/.34);
  fade(f,()=>{
   c.translate(0,74*(1-f));
   rect(0,715,1920,365,gradient(715,365,['#01152000','#021622b9','#021622f0']));
   txt(s,960,862,58,white,1700,.14);
   txt(b,960,980,99,[white,'#ffe464','#ffbb36'],1750,.14,true);
  });
 }
 function ring(x,y,r,col,lw){
  c.beginPath();c.arc(x,y,r,0,pi*2);c.strokeStyle=col;c.lineWidth=lw;c.stroke();
 }
 function flare(x,y,r){
  c.beginPath();for(let j=0;j<8;j++){
   const a=j*pi/4,d=j%2?r*.22:r;c.lineTo(x+cos(a)*d,y+sin(a)*d*1.35);
  }
  c.closePath();c.fillStyle='#fff8b0';c.fill();
 }
 function bloom(x,y,age,m=1){
  if(age<0||age>.66)return;
  const k=age/.66;
  fade(1-k,()=>{
   ring(x,y,m*(35+135*ease(k)),'#fff39b',m*(9-7*k));
   for(let i=0;i<11;i++){
    const a=i*2.4+k*.43,d=m*(54+ease(k)*(108+i%4*31));
    flare(x+cos(a)*d,y+sin(a)*d+90*k*k,(11+i%3*6)*m);
   }
  });
 }
 function motes(amount=44){
  for(let i=0;i<amount;i++){
   const x=(134+i*401+t*(36+i%5*12)+42*sin(t*1.2+i))%1990-35;
   const y=(4910+i*311-t*(34+i%4*19))%1160-40;
   fade(.48+.32*sin(3*t+i),()=>flare(x,y,3+i%9));
  }
 }
 function bg(k,zoom,shade){
  const w=1920*zoom;
  sprite(k,960+13*sin(.8*t),540,w);
  rect(0,0,1920,1080,shade);
 }
 function play(g,ms){
  let old=g.board;
  D.advance(g,ms,state=>{Art.update(state,old);old=state.board});
  Art.render(g,ms);
 }
 function camera(cx,cy,cells){
  const scale=board.width/D.W,high=cells*9/16;
  c.drawImage(board,(cx-cells/2)*scale,(cy-high/2)*scale,cells*scale,high*scale,0,0,1920,1080);
 }
 function streaks(age){
  if(age<0||age>1)return;
  fade(.68*(1-age),()=>{
   c.save();c.translate(960,510);
   for(let j=0;j<82;j++){
    c.rotate(2.4);const a=370+(j%8)*55+320*age;
    c.fillStyle=j%3?'#fff4a7a0':'#fffcef';c.beginPath();c.moveTo(a,0);c.lineTo(1220,12);c.lineTo(1220,-9);c.fill();
   }
   c.restore();
  });
 }
 // 小さな説明盤の世代交代には本編のルールをそのまま使う。
 function model(coords){
  const g=D.newGame(22222);
  for(const [x,y] of coords)if(!D.place(g,D.plan(g,12+x,12+y,false,'single')))throw Error('配置失敗');
  const states=[];
  for(let n=0;n<7;n++){
   states.push(Array.from({length:25},(_,i)=>!!g.board[D.index(12+i%5,12+Math.floor(i/5))]));
   D.life(g);
  }
  return states;
 }
 const base=[[2,2],[3,2],[2,3],[3,3]],added=[...base,[1,2]];
 const block=model(base),extra=model(added),line=model([[1,2],[2,2],[3,2]]);
 const check=(s,expect)=>{if(s.flatMap((yes,i)=>yes?[i]:[]).join()!=expect.join())throw Error('説明図の世代が一致しません')};
 check(block[1],[12,13,17,18]);check(extra[1],[7,11,13,16,18]);check(line[1],[7,12,17]);check(line[2],[11,12,13]);
 function lesson(first){
  const a=t-(first?4:10),step=first?+(t>=7):Math.floor(a/.8);
  const g=first?(t<5.5?block:extra):line,ago=first?t-7:a-step*.8;
  const u=step?ease(ago/.29):1,prior=g[Math.max(0,step-1)],now=g[step];
  bg('forest',1.12+.013*a,'#022d2fbd');motes();
  c.save();c.translate(480,535);c.rotate(-.019+.004*sin(t));
  const enter=.88+.12*ease(a/.35);c.scale(enter,enter);
  rect(-403,-403,806,806,'#073831',46,'#ffe192',11);
  for(let i=0;i<25;i++){
   const x=(i%5-2)*154,y=(Math.floor(i/5)-2)*154,add=first&&i===11&&t>=5.5&&t<7;
   const lost=prior[i]&&!now[i],born=now[i]&&!prior[i];
   rect(x-75,y-75,150,150,add?'#ffd247':born?'#51b999':lost?'#de946c':i%2?'#91c36c':'#afd891',12);
   let scale=mix(+prior[i],+now[i],u);
   if(first&&t<7){
    const k=added.findIndex(([a,b])=>a+5*b===i);
    if(k>=0){const q=clamp((t-[4,4.125,4.25,4.375,5.5][k])/.36);scale*=ease(q)+.12*sin(q*pi)}
   }
   if(scale>.01)sprite('sapling',x,y+3*sin(t*5+i),141*scale,.045*sin(t*4+i),6);
   if(first&&t>=6.1&&t<7&&extra[0][i]!==extra[1][i]){
    const born=extra[1][i];rect(x+11,y+10,65,65,born?'#027f71':'#dc4032',32,white,4);
    txt(born?'＋':'×',x+43,y+40,56,white,59,0);
   }
   if(born)bloom(x,y,ago,.48);
  }
  if(first)bloom(-154,0,t-5.5,.77);
  c.restore();
  band(first?'若木を1本追加':'ブリンカー',480,972,472,49);
  const X=1393;
  if(first){
   band('ライフゲームの法則',X,221,598);
   if(t<7){
    txt('若木をもう1本、',X,448,89,white,867);
    txt('足すとどうなる？',X,588,106,gold,902,.14,true);
    fade(ease((t-5.4)/.22),()=>txt('＋ 芽吹く　× 枯れる',X,800,61,white,843));
   }else{
    txt('2本が枯れて、',X,430,100,white,849);
    txt('2本が芽吹く！',X,575,113,lime,875,.14,true);
    txt('たった1本で、守りの形が変わる。',X,785,51,white,900);
    bloom(1730,505,t-7,.85);
   }
  }else{
   band('周囲8マスの草木を数えよう',X,210,773,48);
   txt('空きマスの周りに',X,389,60);
   txt('3本で芽吹く！',X,496,100,lime,863,.14,true);
   rect(1073,603,640,3,'#ffdd8ab0');
   txt('草木の周りに',X,690,60);
   txt('2～3本で生き残る！',X,811,86,gold,881,.14,true);
  }
 }
 const motion=new Map();
 const placements=[[14.7,13,18,'block'],[15.6,8,19,'diamond'],[16.5,4,18,'block']];
 function cut(age){
  if(age<0||age>1.5)return;
  const k=ease(age/.3),end=smooth((age-1.16)/.34);
  fade((1-end)*k,()=>{
   c.translate(-1020*(1-k)+1100*end,0);
   c.save();c.translate(960,540);c.rotate(-.065);
   rect(-1400,-211,2800,422,gradient(-211,422,['#0e364e','#147655','#063337']),0,gold,10);
   c.restore();
   streaks(age);
   sprite('magic',541+age*62,554,1160,0,20);
   txt('防衛開始！',1460,516,152,[white,'#ffdf58','#ff9e31'],760,.14,true);
   bloom(1080,374,age-.24);
  });
 }
 function closeup(){
  const a=t-36;
  bg('valley',1.09+.007*a,'#0828350d');
  rect(0,652,1920,428,gradient(652,428,['#071e2900','#053733ce','#051f30f4']));
  sprite('main',1444+690*(1-ease(a/.56)),517+12*sin(a*2.8),745,.014*sin(a*2.7),19);
  for(const [k,x,y,w,offset] of [['normal',1725,364,211,.49],['sapling',1150,913,226,.32],['star',1731,852,230,.42]]){
   const q=clamp((a-offset)/.47);if(q)sprite(k,x,y+16*sin(a*3+offset*10),w*(ease(q)+.12*sin(q*pi)),.15*sin(a*2+offset),12);
  }
  const arrive=clamp((a-.17)/.54);
  if(arrive)sprite('logo',594,401,1133*(ease(arrive)+.055*sin(arrive*pi)),-.045,21);
  motes(69);
  c.save();c.translate(-370,0);genre(747,a-.59,.568);c.restore();
  fade(ease((a-1.15)/.38),()=>{
   txt('Windows 版   ／   1人用',590,895,53);
   txt('制作　綿毛定休日',590,980,46,gold);
  });
  fade(smooth((t-41.46)/.54),()=>rect(0,0,1920,1080,'#041d21'));
 }
 window.paintTrailer=i=>{
  previous=(i-1)/fps;t=i/fps;window.vtime=t;
  c.clearRect(0,0,1920,1080);
  if(at(0)){setup(structuredClone(opening));Sound.cue('begin')}
  if(t<4){
   play(game,dt*1000);
   camera(16.3+2.3*smooth(t/4),20.4,18+12*ease(t/4));
   rect(0,562,1920,518,gradient(562,518,['#001b2600','#011529d9','#001423fa']));
   genre(772,t+.17);
   fade(ease((t-.52)/.34),()=>txt('芽吹いて、枯れて、防衛線が変わる。',960,953,66));
   sprite('logo',297,148,516,-.045,15);
   streaks(t);
  }else if(t<14){
   for(const p of [4,4.125,4.25,4.375,5.5])if(at(p))Sound.cue('plant');
   if(at(6.1))Sound.cue('tap');
   if(at(7)){Sound.cue('flower');Sound.cue('pop')}
   for(let k=0;k<5;k++)if(at(10+k*.8))Sound.cue('plant');
   lesson(t<10);
  }else if(t<23.5){
   if(at(14)){setup(D.newGame(22222));setShape('single');Art.resize()}
   for(const [p,x,y,k] of placements)if(at(p)){
    setShape(k);edit({x,y});hover=null;setShape('single');
   }
   if(at(18)){start();if(!transition)throw Error('開始に失敗');advanceTransition(1600)}
   const prep=t<19.5;
   if(prep)Art.render(game,dt*1000);else play(game,dt*2000);
   const zoom=smooth((t-18.1)/1.33);
   const cx=mix(11.7,5.8,zoom)+1.9*smooth((t-20.75)/2.65);
   camera(cx,20.3,mix(23.3,11.4,zoom));
   if(t<18){
    const times=[[14,18,17],[...placements[0]],[...placements[1]],[...placements[2]]];
    let x=18,y=17;
    for(let j=1;j<times.length;j++){
     const [p,b,d]=times[j],q=smooth((t-p+.56)/.49);
     x=mix(x,b+(j===2?.5:1),q);y=mix(y,d+(j===2?.5:1),q);
     bloom(960+(b+(j===2?.5:1)-cx)*1920/23.3,540+(d+(j===2?.5:1)-20.3)*1920/23.3,t-p,.79);
    }
    const px=960+(x-cx)*1920/23.3,py=540+(y-20.3)*1920/23.3;
    fade(1-smooth((t-16.7)/.4),()=>{
     c.translate(px,py);c.beginPath();c.moveTo(0,0);for(const [xx,yy] of [[25,84],[40,62],[68,93],[84,78],[55,46],[84,34]])c.lineTo(xx,yy);
     c.closePath();c.strokeStyle='#33220b';c.lineWidth=9;c.stroke();c.fillStyle=white;c.fill();
    });
    band('若木を植える',279,98,445);
    caption('赤い矢印が、魔物の進路。','どこに植えて、世界樹を守る？',t-14);
   }else if(prep)cut(t-18);
   else {
    band('防衛戦　×2再生',293,98,474);
    caption('魔物が草木を攻撃すると…','草木が自動で反撃！',t-19.5);
   }
  }else if(t<28){
   if(at(23.5))setup(shock);
   const a=t-23.5;
   play(game,dt*(a<1.2?1000:a<2.43?245:1250));
   camera(20.5,30.5,15+9*smooth((a-1)/3));
   band('イカヅチの攻撃',292,98,461);
   if(a>1.13)streaks(a-1.13);
   caption('雷撃で、若木が吹き飛ぶ！','植え直す？　芽吹きを待つ？',a-.34);
  }else if(t<32){
   if(at(28)){setup(opening);speed=2;Art.resize();sync()}
   if(transition)advanceTransition(dt*1000);else fight(dt*1000);
   if(transition?.kind==='boss')bossSeen=true;
   Art.render(game,dt*1000);Art.skyFrame(t*1000,false);
   for(const anim of document.getAnimations()){
    if(!motion.has(anim)){motion.set(anim,t-(at(28)?.6:0));anim.pause()}
    anim.currentTime=(t-motion.get(anim))*1000;
   }
   if(t<29.12||t>=30.62){
    const opacity=t<29.12?1-smooth((t-28.82)/.3):ease((t-30.62)/.32);
    fade(opacity,()=>{
     rect(0,802,1920,278,gradient(802,278,['#02092800','#020928db']));
     txt(t<29.12?'最終ウェーブ':'世界樹を守り抜け！',960,958,102,gold,1530,.13,true);
    });
   }
  }else if(t<36){
   if(!bossSeen)throw Error('ボスの登場演出がありません');
   const a=t-32;
   play(game,dt*1000);
   camera(24,19.5,29-3*smooth(a/4));
   rect(0,0,1920,1080,'#120e30bf');
   motes(55);
   sprite('boss',453-660*(1-ease(a/.48)),562+17*sin(a*3),765+18*a,-.07,28);
   band('3つのゲームモード',1332,196,648,57);
   for(const [ix,name] of ['全15ウェーブの防衛戦','15分サバイバル','エンドレス'].entries()){
    const q=ease((a-.17-.28*ix)/.35);
    fade(q,()=>{
     const y=412+201*ix;
     txt(name,1325+(1-q)*380,y,88,ix===0?gold:white,1000,.14,true);
     if(ix<2)rect(916,y+95,820,3,gradient(y+95,3,['#ffedb799','#ffedb740']));
    });
   }
  }else closeup();
  for(const p of transitionTimes){
   const u=t-p;
   if(Math.abs(u)>.215)continue;
   c.save();c.translate(960+u*11300,540);c.transform(1,0,-.36,1,0,0);
   const color=[23.5,28,32].includes(p)?'#442044':'#045743';
   rect(-1160,-640,2320,1280,gradient(-600,1200,[color,'#092537',color]));
   rect(-1150,-640,24,1280,gold);rect(1110,-640,37,1280,gold);rect(1156,-640,12,1280,white);
   for(let i=0;i<37;i++)flare(1040*cos(i*2.6),-545+i*31,8+13*(1+cos(i)));
   c.transform(1,0,.36,1,0,0);
   sprite('sapling',0,0,306,-.15);
   c.restore();
  }
  return [game?.wave,game?.tick,game?.phase];
 };
};
