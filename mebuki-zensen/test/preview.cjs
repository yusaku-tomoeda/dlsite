const {chromium}=require('playwright-core'),path=require('path'),fs=require('fs');
const url=require('url').pathToFileURL(path.resolve('game/index.html')).href;
const out='test/results/';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const size of (process.argv.slice(2).length?process.argv.slice(2):['1366x768'])){
 const [width,height]=size.split('x').map(Number);
 const page=await browser.newPage({viewport:{width,height}});
 page.setDefaultTimeout(3500);
 page.on('pageerror',e=>console.log('ERROR',e));page.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 const click=async action=>page.locator('[data-action="'+action+'"]:visible').first().click();
 async function shot(name){await page.waitForTimeout(360);await page.screenshot({path:out+size+'-'+name+'.png'})}
 await page.goto(url);await page.evaluate(()=>Promise.all([document.fonts.ready,Art.ready]));await page.waitForTimeout(640);await shot('title');
 await click('modes');await shot('modes');await click('new-standard');await shot('lesson');await click('forward');await shot('practice');await click('skip');await shot('game');
 const b=await page.locator('#board').boundingBox();
 for(const [x,y] of [[5,5],[10,10],[14,14],[4,18],[8,16],[8,20],[12,18],[13,22],[6,23],[8,12]]){
  await page.mouse.click(b.x+(x+.5)*b.width/39,b.y+(y+.5)*b.height/39);
 }
 await page.mouse.move(2,2);await shot('prep');
 await click('start');await shot('start');
 await page.waitForTimeout(1780);await page.locator('[data-speed="3"]').click();
 await page.waitForTimeout(2250);await shot('fight');
 console.log(size,await page.evaluate(()=>[game.phase,game.gen,game.energy,game.enemies.length,game.kills]));
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
