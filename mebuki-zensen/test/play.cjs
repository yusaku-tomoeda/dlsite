const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const url=require('url').pathToFileURL(path.resolve('game/index.html')).href;
const output='test/results/';fs.mkdirSync(output,{recursive:true});
const errors=[];
async function run(browser){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 page.setDefaultTimeout(4500);
 page.on('pageerror',e=>{errors.push(e.message);console.log('page error',e)});
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const action=async a=>{
  const scope=await page.locator('#modal').isVisible()?page.locator('#modal'):page;
  await scope.locator('[data-action="'+a+'"]:visible').first().click();
 };
 const snap=async name=>{await page.waitForTimeout(370);await page.screenshot({path:output+name+'.png'})};
 const eq=async(expr,want)=>assert.deepEqual(await page.evaluate(expr),want,expr);
 const mark=async k=>page.waitForFunction(x=>modalType===x,k);
 const cell=async(x,y)=>{
   const b=await page.locator('#board').boundingBox();
   await page.mouse.click(b.x+(x+.5)*b.width/39,b.y+(y+.5)*b.height/39);
 };
 await page.goto(url);await page.evaluate(()=>Art.ready);
 const studio=require('../package.json').author;
 assert.ok(await page.locator('#studio').isVisible());
 assert.ok((await page.locator('#studio').innerText()).includes(studio));
 await action('modes');await action('new-standard');await mark('lesson');
 await action('forward');await page.locator('[data-neighbor="1"]').click();
 await eq("document.querySelector('#outcome').classList.contains('good')",true);
 await action('forward');await page.locator('[data-neighbor="3"]').click();
 await eq("document.querySelector('#outcome').classList.contains('good')",true);
 const untouched=await page.evaluate(()=>JSON.stringify(game));
 await action('page-4');await mark('book');await snap('garden');
 const garden=async expected=>eq(`[...document.querySelectorAll('#mini [aria-pressed="true"]')].map(el=>+el.dataset.cell)`,expected);
 const select=async id=>page.locator('#seed').selectOption(String(id));
 const step=()=>page.locator('#step').click();
 await garden([30,31,39,40]);await step();await garden([30,31,39,40]);
 await page.locator('[data-cell="40"]').click();await garden([30,31,39]);await step();await garden([30,31,39,40]);
 await select(1);await step();await garden([31,39,41,49]);
 await select(2);await step();await garden([31,40,49]);await step();await garden([39,40,41]);
 await select(3);await snap('garden-glider');
 for(let i=0;i<4;i++)await step();
 await garden([21,31,38,39,40]);
 await select(4);await eq("document.querySelectorAll('#mini .fade').length",4);
 await select(5);await garden([]);await page.locator('[data-cell="40"]').click();await garden([40]);
 await page.locator('#run').click();await page.waitForFunction(()=>!gardenTimer);await garden([]);
 await select(2);await page.locator('#run').click();await page.waitForFunction(()=>document.getElementById('generation').innerText.startsWith('1'));
 await action('close');await mark('lesson');await eq('guideStep',2);await eq('gardenTimer',null);
 await eq('JSON.stringify(game)',untouched);await eq("JSON.stringify(read('session'))",untouched);
 await action('forward');await action('try');await action('finish');
 await eq("[...document.querySelectorAll('[data-shape]')].map(b=>b.dataset.shape)",['block','diamond','single']);
 await page.locator('[data-shape="single"]').click();
 await cell(6,6);await eq('game.energy',99);await action('undo');
 await page.locator('[data-shape="diamond"]').click();
 await cell(6,6);await eq('game.energy',96);
 await eq("forecast(game)",{births:[],losses:[]});
 await eq("(()=>{const before=JSON.stringify(game);forecast(game,D.plan(game,9,9,false,'diamond'));return before===JSON.stringify(game)})()",true);
 await action('predict');await eq('predict',true);await action('predict');
 await action('undo');await eq('game.energy',100);
 await cell(6,6);await action('erase');await cell(5,6);await eq('game.energy',97);await action('undo');
 await action('erase');await action('zoom');await eq('Art.cam.span',17);await action('zoom');
 await action('undo');await page.locator('[data-shape="block"]').click();await cell(6,6);
 const remaining=await page.evaluate(()=>suggestions(game));
 assert.equal(remaining.length,11);
 for(const xy of remaining)await cell(...xy);
 await eq('game.energy',52);await eq('forecast(game)',{births:[],losses:[]});await snap('desktop-planted');
 await action('start');await page.waitForFunction(()=>game.gen>=1);
 await action('start');await eq('paused',true);
 const gen=await page.evaluate(()=>game.gen);await page.waitForTimeout(450);await eq('game.gen',gen);
 await action('menu');await action('home');await page.reload();await action('modes');await action('continue');await eq('paused',true);await eq('game.gen',gen);
 await action('start');await page.locator('[data-speed="3"]').click();
 await page.waitForFunction(n=>game.gen>n+2,gen);
 await action('menu');await action('research-info');await mark('researchInfo');
 await eq("document.querySelectorAll('section.row').length",7);
 await eq("document.querySelectorAll('[data-action^=buy-]').length",0);await snap('research-info');
 await action('close');await mark('menu');await action('book');
 for(let i=0;i<4;i++){await action('page-'+i);assert.doesNotMatch(await page.locator('#content').innerText(),/[％%]/)}
 await snap('desktop-book');await action('close');
 await page.evaluate(()=>{while(game.phase==='fight'){if(transition)advanceTransition(3000);else fight(380)}});
 await mark('lab');await snap('research');
 const energy=await page.evaluate(()=>game.energy);await action('buy-0');await eq('game.energy',energy-35);
 await eq('game.researchUsed',true);await action('home');await action('modes');await action('continue');await mark('lab');
 await eq('game.researchUsed',true);await action('next');await page.waitForFunction(()=>!transition);await eq('game.wave',2);await eq('game.phase','prep');
 await snap('rain');
 await action('menu');await action('settings');await snap('settings');
 assert.ok((await page.locator('#modal .credits').innerText()).includes(studio));
 await page.locator('[data-setting="light"]').click();await action('close');await action('menu');await action('home');
 for(const name of ['survival','endless']){
  await action('modes');await action('new-'+name);await action('accept-'+name);
  await eq('game.mode',name);await action('menu');await eq("document.querySelector('[data-action=research-info]')===null",true);
  await action('close');await cell(6,6);await action('start');
  await eq('document.querySelector(\'[data-speed="3"]\').disabled',name==='survival');
  await page.evaluate(()=>{game.hp=1;fight(45000)});
  await mark('results');await snap(name+'-results');await eq('game.phase','lost');
  await action('retry');await eq('game.phase','prep');
  await action('menu');await action('home');
 }
 await action('scores');await snap('records');await action('close');
 console.log('mouse, lesson, forecast, resume, research, rain, speed, retry and records OK');
 await page.close();
}
async function sizes(browser){
 const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url);await p.evaluate(()=>{write('taught',true);setup(D.newGame())});
 await p.keyboard.press('Escape');
 await p.locator('[data-action="research-info"]').click({timeout:3000});
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>modal.open&&modalType==='menu');
 await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!modal.open);
 const issues=[];
 for(const [width,height] of [[800,540],[800,600],[960,540],[1024,600],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1080],[1024,768],[900,900]]){
  await p.setViewportSize({width,height});await p.waitForTimeout(90);
  const bad=await p.evaluate(()=>{
    const nodes=Array.from(document.querySelectorAll('#game button,#board,.hud,.wood,.mark,.strip'));
    return nodes.filter(el=>{
     const r=el.getBoundingClientRect();
     return r.width&&(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+2);
    }).map(e=>e.id||e.className||e.innerText);
  });
  if(bad.length){issues.push({width,height,bad});await p.screenshot({path:output+'overflow-'+width+'-'+height+'.png'})}
 }
 console.log('layout findings',issues);assert.deepEqual(issues,[]);await p.close();
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{await sizes(browser);await run(browser);assert.deepEqual(errors,[])}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

