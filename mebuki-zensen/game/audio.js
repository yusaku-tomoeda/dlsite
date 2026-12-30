'use strict';
// A short original score sequenced in real time. The forest keeps the same
// melodic theme while the rhythm and instrumentation change with the battle.
const Sound=(()=>{
 let ac,master,music,sfx,noise,step=0,next=0;
 const last={};
 const hz=n=>440*2**((n-69)/12);
 function init(){
   if(!window.AudioContext||!prefs.sound)return;
   if(!ac){
    ac=new AudioContext();
    master=ac.createDynamicsCompressor();master.threshold.value=-12;master.ratio.value=7;
    master.connect(ac.destination);
    sfx=ac.createGain();music=ac.createGain();sfx.connect(master);music.connect(master);
    const delay=ac.createDelay(),echo=ac.createGain(),low=ac.createBiquadFilter();
    delay.delayTime.value=.309;echo.gain.value=.22;low.frequency.value=2200;
    music.connect(delay);delay.connect(low);low.connect(echo);echo.connect(master);echo.connect(delay);
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    next=ac.currentTime+.1;apply();setInterval(sequence,70);
   }
   if(ac.state==='suspended')ac.resume().catch(()=>{});
 }
 function apply(){
  if(!ac)return;
  const on=prefs.sound&&!document.hidden;
  for(const [node,val] of [[music,prefs.music],[sfx,prefs.sfx]])node.gain.setTargetAtTime(on?val/100:0,ac.currentTime,.025);
 }
 function env(node,bus,t,g,d,a){
   const v=ac.createGain();
   v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+a);
   v.gain.exponentialRampToValueAtTime(.0001,t+d);
   node.connect(v);v.connect(bus);
 }
 function tone(bus,type,f,t,d,g,end=f,attack=.009){
   const o=ac.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);
   if(f!==end)o.frequency.exponentialRampToValueAtTime(end,t+d*.87);
   env(o,bus,t,g,d,attack);o.start(t);o.stop(t+d+.01);
 }
 function hiss(bus,t,d,f,g){
   const o=ac.createBufferSource(),b=ac.createBiquadFilter();o.buffer=noise;
   b.type='bandpass';b.frequency.value=f;b.Q.value=.8;o.connect(b);env(b,bus,t,g,d,.01);o.start(t,0,d);
 }
 const chords=[[50,57,62,66,69],[45,52,61,64,69],[47,54,62,66,71],[43,50,59,62,69],
  [40,47,59,64,67],[42,49,57,62,66],[43,50,59,62,66],[45,52,57,61,64]];
 const melody=[
  [78,0,81,83,81,0,74,0],[76,0,73,0,0,69,73,76],[78,0,74,0,71,0,69,0],[71,0,0,0,0,0,74,76],
  [79,0,78,76,71,0,74,0],[73,0,74,0,76,0,78,0],[74,0,71,0,69,67,0,69],[73,0,0,76,0,0,0,0],
  [74,0,78,0,81,0,83,85],[88,0,85,0,81,0,0,0],[86,0,85,83,81,0,78,0],[79,0,74,0,76,0,0,0],
  [76,0,79,0,83,0,81,0],[78,0,0,74,0,0,73,0],[71,0,74,0,76,78,79,0],[76,0,73,0,69,0,0,0]
 ];
 function sequence(){
  if(!ac||ac.state!=='running'||!prefs.music||!prefs.sound||document.hidden||modalType==='dawn'&&!gallery)return;
  if(next<ac.currentTime)next=ac.currentTime+.02;
  while(next<ac.currentTime+.18){
   const battle=game?.phase==='fight'&&!paused&&!modal.open,boss=battle&&game.enemies.some(e=>e.type==='boss');
   const beat=boss?.19:battle?.222:.302;
   const m=step%8,bar=(step>>3)%16,ch=chords[bar%8],n=melody[bar][m],t=next;
   const f=hz(ch[[0,1,2,3,1,4,3,2][m]]);
   tone(music,'triangle',f,t,beat*3.7,.092,f,.022);
   tone(music,'sine',f*2,t,.41,.033);
   if(!(m%4))tone(music,'sine',hz(ch[0]-12),t,beat*6,.18);
   if(n){
    tone(music,'sine',hz(n),t,beat*4.7,.115,hz(n),.028);
    tone(music,'sine',hz(n)*2.003,t,beat*1.65,.037);
    tone(music,'sine',hz(n)*3,t,.13,.014);
   }
   if(battle){
    if(m%4===0||m===5)tone(music,'sine',145,t,.28,.31,54);
    if(m%4===2)hiss(music,t,.17,1900,.125);
    if(m%2)hiss(music,t,.075,7900,.072);
    if(boss)tone(music,'triangle',f/2,t,.17,.16,f*.496);
   }
   step++;next+=beat;
  }
 }
 function cue(k){
  if(!ac||!prefs.sound||!prefs.sfx||document.hidden)return;
  const t=ac.currentTime;
  if(t-(last[k]??-5)<({hit:.08,pop:.1,flower:1.45,plant:.055}[k]||.04))return;
  last[k]=t;
  const bell=(n,delay=0,g=.17,d=.54)=>{
   tone(sfx,'sine',hz(n),t+delay,d,g);
   tone(sfx,'sine',hz(n)*2.01,t+delay,d*.44,g*.35);
  };
  switch(k){
   case 'dawn':{
    [50,57,62,66,69,73,74,78,81,86].forEach((n,i)=>{
     const f=hz(n),at=t+.11*i;
     tone(sfx,'sine',f,at,3.9,.086,f,.17);
     tone(sfx,'triangle',f*2.002,at,1.76,.023,f*2,.06);
    });
    [86,90,93,97,98].forEach((n,i)=>bell(n,1.12+i*.28,.045,2.3));
    break;
   }
   case 'tap':tone(sfx,'sine',570,t,.099,.13,850);break;
   case 'plant':tone(sfx,'sine',290,t,.14,.24,860);bell([74,78,81,83][Math.floor(Math.random()*4)],.045,.092,.38);hiss(sfx,t,.12,2000,.06);break;
   case 'pull':tone(sfx,'sine',600,t,.15,.18,170);break;
   case 'hit':hiss(sfx,t,.21,3800,.34);tone(sfx,'triangle',315,t,.125,.22,65);break;
   case 'pop':tone(sfx,'sine',740,t,.2,.14,150);hiss(sfx,t,.25,700,.13);break;
   case 'hurt':case 'boom':hiss(sfx,t,.95,450,.65);tone(sfx,'sine',158,t,.62,.59,32);tone(sfx,'triangle',95,t+.06,.43,.23,42);break;
   case 'shock':tone(sfx,'sawtooth',665,t,.27,.066,113);hiss(sfx,t,.32,2750,.24);break;
   case 'flower':bell(93,0,.04);bell(97,.11,.032);break;
   case 'boss':[0,.18,.36].forEach(i=>tone(sfx,'triangle',149,t+i,.57,.32,62));break;
   case 'rain':for(let i=0;i<14;i++){bell([81,83,86,90,93][i%5],i*.088,.06);hiss(sfx,t+i*.1,.37,5400,.12)}break;
   default:{
    const notes={begin:[62,69,74,78],victory:[62,66,69,74,78,81,83,86],clear:[74,78,81,86],lost:[69,66,62,57,54],buy:[78,81,86],no:[58,55]}[k];
    notes?.forEach((n,i)=>bell(n,i*(k==='lost'?.24:.098),.16,.95));
   }
  }
 }
 return {init,apply,cue};
})();
