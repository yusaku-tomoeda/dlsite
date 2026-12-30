'use strict';
// 本編の旋律を使った、120 BPM・21小節のトレーラー用アレンジ。
// ゲームの効果音と同じオフライン音声クロックでスケジュールする。
module.exports=function score({melody,chords}){
 const ac=window.originalAudio, mix=ac.createGain(),verb=ac.createDelay(),wet=ac.createGain();
 const pan=[-.52,0,.52].map(p=>{const n=ac.createStereoPanner();n.pan.value=p;n.connect(mix);return n});
 mix.gain.value=.83;mix.connect(ac.destination);
 verb.delayTime.value=.375;wet.gain.value=.16;mix.connect(verb);verb.connect(wet);wet.connect(ac.destination);
 const noise=ac.createBuffer(1,2*ac.sampleRate,ac.sampleRate);
 const ary=noise.getChannelData(0);for(let i=0;i<ary.length;i++)ary[i]=Math.random()*2-1;
 const hz=n=>440*2**((n-69)/12);
 function env(o,t,d,amp,a,p){
  const g=ac.createGain();g.gain.setValueAtTime(.00001,t);
  g.gain.linearRampToValueAtTime(amp,t+a);g.gain.exponentialRampToValueAtTime(.00001,t+d);
  o.connect(g);g.connect(pan[p]);o.start(t);o.stop(t+d+.01);
 }
 function tone(n,t,d,v,type='sine',p=1,attack=.009,end=0){
  const o=ac.createOscillator();o.type=type;o.frequency.value=hz(n);
  if(end){o.frequency.setValueAtTime(hz(n),t);o.frequency.exponentialRampToValueAtTime(hz(end),t+d*.38)}
  env(o,t,d,v,attack,p);
 }
 function swish(t,d,hz,to,v,a=.01,p=1){
  const o=ac.createBufferSource(),f=ac.createBiquadFilter();
  o.buffer=noise;f.type='bandpass';f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(to,t+d);f.Q.value=.86;
  const gain=ac.createGain();gain.gain.setValueAtTime(.00001,t);gain.gain.linearRampToValueAtTime(v,t+a);
  gain.gain.exponentialRampToValueAtTime(.00001,t+d);
  o.connect(f);f.connect(gain);gain.connect(pan[p]);o.start(t);o.stop(t+d);
 }
 function chime(n,t,v,p=1){
  tone(n,t,.97,v,'sine',p,.007);tone(n+12.05,t,.42,.32*v,'sine',p);
  tone(n+19.02,t,.23,.13*v,'sine',p);
 }
 for(let bar=0;bar<20;bar++){
  const t=bar*2, calm=bar>=2&&bar<7, battle=bar>=9&&bar<18;
  const idx=bar<2?bar:bar<18?(bar-2)%16:[0,7][bar-18],ch=chords[idx%8];
  for(let i=0;i<8;i++){
   const b=t+i/4, n=melody[idx][i];
   if(n){
    chime(n,b,calm?.10:.14);
    tone(n-12,b,.66,battle?.085:.05,'triangle',0,.042);
    if(battle)tone(n+.04,b,.84,.052,'sine',2,.1);
   }
   const q=ch[[0,1,2,3,1,4,3,2][i]];
   tone(q,b,.52,calm?.054:.067,'triangle',i%2?0:2,.017);
   if(i===0||i===4)tone(ch[0]-12,b,1.42,.20,'sine',1,.025);
   if(battle&&i%2===1)tone(ch[1]-12,b,.32,.076,'triangle');
   if(!calm&&bar<18){
    if(i%4===0||i===5&&battle)tone(51,b,.38,.32,'sine',1,.004,28);
    if(i%4===2){swish(b,.26,2500,700,.15);tone(56,b,.19,.088,'triangle',1,.01,45)}
    if(i%2)swish(b,.09,8600,4600,.054,.005,i===3?0:2);
   }
  }
  if(!calm)for(const [j,n] of ch.slice(1).entries())tone(n+12,t,2.28,.026,'triangle',j%2?2:0,.57);
 }
 for(const time of [4,7,10,14,18,19.5,23.5,28,32,36]){
  swish(time-.34,.67,420,5800,.19,.32,0);swish(time-.16,.61,1100,200,.20,.13,2);
  tone(48,time,.63,.22,'sine',1,.004,27);
 }
 for(const t of [0,7,14,19.5,28,36,40]){
  swish(t,1.2,7000,2500,.13);
  [74,78,81,86].forEach((n,i)=>chime(n,t+i*.074,.077,i%3));
 }
 for(const n of [38,50,57,62,66,74,78,81])tone(n,40,1.94,.087,'sine',1,.065);
};
