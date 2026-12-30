'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process'),{once}=require('node:events');
const {chromium}=require('playwright-core');
const version=require('../package.json').version;
const out=path.resolve('output','DLsite',version);
const movie=path.join(out,'めぶき前線！_トレーラー.mp4');
const ff=(...args)=>execFileSync('ffmpeg',['-y','-hide_banner','-loglevel','error',...args],{windowsHide:true});
const length=42,rate=48000;
async function build(draft=false){
 execFileSync(process.execPath,['test/campaign.cjs'],{windowsHide:true,stdio:'inherit'});
 const fps=draft?4:30,width=draft?960:1920,height=width*9/16;
 fs.mkdirSync('.cache',{recursive:true});
 const dir=fs.mkdtempSync(path.resolve('.cache','trailer-'));
 console.log('作業用フォルダー',dir);
 const file=n=>path.join(dir,n);
 const timeline=JSON.parse(fs.readFileSync('test/results/timeline.json'));
 const music=fs.readFileSync('game/audio.js','utf8');
 const notes=key=>JSON.parse(music.match(new RegExp('const '+key+'=(\\[[^;]+);'))[1]);
 const browser=await chromium.launch({channel:'chrome',headless:true});
 let ffmpeg;
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:width/1920});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({length,rate})=>{
   let seed=48971;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
   window.requestAnimationFrame=()=>0;
   window.vtime=0;
   const audio=window.originalAudio=new OfflineAudioContext(2,rate*length,rate);
   const wrapper=new Proxy(audio,{get(o,k){
    if(k==='currentTime')return window.vtime;
    if(k==='state')return 'running';
    return typeof o[k]==='function'?o[k].bind(o):o[k];
   }});
   window.AudioContext=function(){return wrapper};
  },{length,rate});
  await page.goto(require('node:url').pathToFileURL(path.resolve('game/index.html')).href);
  await page.evaluate(require('./trailer-score.cjs'),{melody:notes('melody'),chords:notes('chords')});
  await page.evaluate(require('./trailer-scenes.cjs'),{fps,opening:timeline['15.90'],shock:timeline['10.104']});
  ffmpeg=spawn('ffmpeg',['-y','-v','error','-f','image2pipe','-r',String(fps),'-c:v','mjpeg','-i','-',
   '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-threads','5','-preset','fast','-crf','18','-an',file('pictures.mp4')],{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const done=once(ffmpeg,'exit');
  for(let i=0;i<fps*length;i++){
   const status=await page.evaluate(i=>window.paintTrailer(i),i);
   if(i%(fps*4)===0)console.log(i/fps,'秒',status);
   assert.deepEqual(errors,[]);
   const img=await page.screenshot({type:'jpeg',quality:96,timeout:12000});
   if(!ffmpeg.stdin.write(img))await once(ffmpeg.stdin,'drain');
  }
  ffmpeg.stdin.end();assert.equal((await done)[0],0);
  const data=await page.evaluate(async()=>{
   const audio=await originalAudio.startRendering();
   const a=audio.getChannelData(0),b=audio.getChannelData(1),both=new Float32Array(a.length*2);
   for(let i=0;i<a.length;i++){both[2*i]=a[i];both[2*i+1]=b[i]}
   const bytes=new Uint8Array(both.buffer);let s='';
   for(let p=0;p<bytes.length;p+=8192)s+=String.fromCharCode(...bytes.subarray(p,p+8192));
   return btoa(s);
  });
  fs.writeFileSync(file('sound.f32'),Buffer.from(data,'base64'));
 }finally{
  if(ffmpeg&&ffmpeg.exitCode===null)ffmpeg.kill();
  await browser.close();
 }
 ff('-i',file('pictures.mp4'),'-f','f32le','-ar',String(rate),'-ac','2','-i',file('sound.f32'),
  '-af','highpass=f=32,afade=t=out:st=41.2:d=0.8,loudnorm=I=-15:LRA=9:TP=-1.7','-ar','48000','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',file('trailer.mp4'));
 const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file('trailer.mp4')],{windowsHide:true}));
 const [v,a]=info.streams;
 assert.deepEqual([v.codec_name,v.width,v.height,+v.nb_frames,v.pix_fmt,a.codec_name,a.channels],[ 'h264',width,height,length*fps,'yuv420p','aac',2]);
 assert.ok(Math.abs(+a.duration-length)<.05&&Math.abs(+v.duration-length)<.05);
 ff('-xerror','-i',file('trailer.mp4'),'-f','null','-');
 fs.mkdirSync(out,{recursive:true});
 const dest=draft?path.resolve('.cache/trailer-draft.mp4'):movie;
 fs.copyFileSync(file('trailer.mp4'),dest);
 console.log('動画を検証しました',dest,fs.statSync(dest).size);
 for(const n of ['sound.f32','pictures.mp4','trailer.mp4'])fs.unlinkSync(file(n));
 fs.rmdirSync(dir);
}
module.exports={build};
if(require.main===module)build(process.argv.includes('--draft')).catch(e=>{console.error(e);process.exitCode=1});
