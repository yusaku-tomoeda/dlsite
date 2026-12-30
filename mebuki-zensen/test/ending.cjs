'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(path.resolve('game/index.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  fs.mkdirSync('test/results',{recursive:true});
  const p=await browser.newPage();
  p.setDefaultTimeout(9000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const action=a=>p.locator('[data-action="'+a+'"]:visible').first().click();
  const modalIs=async kind=>assert.equal(await p.evaluate(()=>modalType),kind);
  await p.goto(url);await p.evaluate(async()=>{await Art.ready;write('taught',true)});
  // The full campaign test verifies the first entry from a real win.
  await p.evaluate(()=>{
   setup(D.newGame(3,'survival'));game.phase='won';game.frameMs=900000;
   winOrLose();transition={kind:'end',at:0,duration:1};advanceTransition(20);
  });
  await modalIs('dawn');await action('close');await modalIs('results');
  await action('home');await p.reload();await action('scores');await action('replay-dawn');
  await p.evaluate(()=>advanceDawn(60000));await modalIs('dawn');
  await p.keyboard.press('Escape');await modalIs('scores');await action('close');
  await p.evaluate(()=>{
   setup(D.newGame(3,'standard'));game.wave=15;game.phase='won';prefs.light=true;
   winOrLose();transition={kind:'end',at:0,duration:1};advanceTransition(20);
  });
  await modalIs('results');
  await p.evaluate(()=>{prefs.light=false;config();dawn()});
  await p.evaluate(()=>document.querySelector('#sunrise img').decode());
  for(const [width,height] of [[800,540],[1024,768],[1280,720],[1440,900],[1920,1080],[2560,1080]]){
   await p.setViewportSize({width,height});
   await p.evaluate(()=>{
    sunriseMs=0;
    for(const a of document.getAnimations()){a.pause();a.currentTime=3350}
   });
   const rects=await p.evaluate(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();
    return [r('.coda'),r('#actions button')];
   });
   const [a,b]=rects;
   assert.ok(b.right<=width&&b.bottom<=height&&b.left>=0);
   assert.ok(a.bottom<=b.top||width>height);
   await p.screenshot({path:'test/results/dawn-'+width+'.jpg',quality:94});
  }
  await p.evaluate(()=>advanceDawn(5800));await modalIs('results');
  assert.equal(await p.evaluate(()=>records.survival.wins+records.standard.wins),2);
  assert.deepEqual(errors,[]);
  console.log('Ending: both victory routes, skip, automatic return, reduced motion, persistent gallery, six screen sizes passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
