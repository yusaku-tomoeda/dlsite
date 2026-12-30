// Capture the real game in three excerpts, using the campaign's saved states.
// Frame-locked time keeps simulated movement, CSS and the audio mixer in sync.
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process');
const {once}=require('events'),{chromium}=require('playwright-core');
const {strategy}=require('./campaign.cjs');
const fps=30,length=38,samples=44100;
const out='test/results/',timeline=JSON.parse(fs.readFileSync(out+'timeline.json'));
async function record(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>{console.error('Page',e.message);errors.push(e.message)});
  await page.addInitScript(({length,samples})=>{
   let seed=43577;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   window.requestAnimationFrame=()=>0;
   window.vtime=0;
   const offline=new OfflineAudioContext(1,length*samples,samples);
   window.originalAudio=offline;
   const wrapper=new Proxy(offline,{get(obj,key){
    if(key==='currentTime')return vtime;
    if(key==='state')return 'running';
    const v=obj[key];return typeof v==='function'?v.bind(obj):v;
   }});
   window.AudioContext=function(){return wrapper};
   window.setInterval=fn=>{window.mix=fn;return 1};
  },{length,samples});
  await page.goto(require('url').pathToFileURL(path.resolve('game/index.html')).href);
  await page.evaluate(strategy);
  await page.evaluate(async ([middle,final])=>{
    await Art.ready;await document.fonts.ready;write('taught',true);
    window.middle=middle;window.final=final;
    window.motionTimes=new Map();Sound.init();window.summer=[];
    window.scenes=[...firstPlots];
  },[timeline['8.54'],timeline['15.90']]);
  const ff=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-r',String(fps),'-c:v','mjpeg','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','fast','-threads','4','-an',out+'video.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const finished=once(ff,'exit');
  for(let frame=0;frame<fps*length;frame++){
   const status=await page.evaluate(([i,fps])=>{
    const tick=1000/fps;window.vtime=i/fps;
    if(i===90){Sound.cue('tap');modeSelect()}
    if(i===150){Sound.cue('tap');setup(D.newGame(22222));setShape('block')}
    if(i>=158&&i<254&&(i-158)%8===0){const [x,y]=scenes[(i-158)/8];edit({x,y});hover=null}
    if(i===257){hover=null;speed=3;sync();start()}
    if(i===445||i===585){
     setup(i===445?middle:final);speed=3;sync();Sound.cue('tap');
    }
    if(game){
     if(modalType==='dawn')advanceDawn(tick);
     if(transition)advanceTransition(tick);
     else if(game.phase==='fight'){
      let left=tick*speed;
      while(left>.0001&&game.phase==='fight'&&!transition){
       if(game.wave>1&&game.frameMs<.001)assist();
       const n=Math.min(D.generationMs-game.frameMs,left);fight(n/speed);left-=n;
      }
     }
     Art.render(game,tick);
    }
    Art.skyFrame(1500+i*tick,!game);window.mix();
    for(const anim of document.getAnimations()){
     if(!motionTimes.has(anim)){anim.pause();motionTimes.set(anim,i)}
     anim.currentTime=(i-motionTimes.get(anim))*tick;
    }
    return [game?.wave,game?.tick,game?.phase,game?.hp,modalType];
   },[frame,fps]);
   if(frame%120===0||frame===fps*length-1)console.log('frame',frame,status);
   if(errors.length)throw Error(errors[0]);
   const img=await page.screenshot({type:'jpeg',quality:94,timeout:8000});
   if(!ff.stdin.write(img))await once(ff.stdin,'drain');
   if([55,159,235,276,402,514,620,698,731,802,949,997,1129].includes(frame))fs.writeFileSync(out+'frame-'+frame+'.jpg',img);
  }
  ff.stdin.end();if((await finished)[0])throw Error('Video encoding failed');
  const data=await page.evaluate(async()=>{
    const buf=await originalAudio.startRendering(),samples=buf.getChannelData(0);
    const bytes=new Uint8Array(samples.buffer);let s='';
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  });
  fs.writeFileSync(out+'mix.f32',Buffer.from(data,'base64'));
  fs.mkdirSync('output',{recursive:true});
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',out+'video.mp4','-f','f32le','-ar',String(samples),'-ac','1','-i',out+'mix.f32','-af','afade=t=out:st='+(length-1.3)+':d=1.3,volume=1.25,alimiter=limit=0.94','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',path.join('output',require('../tools/names.cjs').preview)],{windowsHide:true});
 }finally{await browser.close()}
}
record().catch(e=>{console.error(e);process.exit(1)});
