const {_electron,chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 fs.mkdirSync('test/results',{recursive:true});
 fs.mkdirSync('.cache',{recursive:true});
 const profile=fs.mkdtempSync(path.resolve('.cache','desktop-check-'));
 try{
 const names=require('../tools/names.cjs');
 const fromZip=process.argv.includes('--from-zip');
 const web=process.argv.includes('--web');
 const dir=path.resolve('output',names.title);
 let executablePath=path.join(dir,names.exe);
 const extracted=path.join(profile,'app');
 if(fromZip||web){
  const zip=path.resolve('output',names.player);
  const hash=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const sums=fs.readFileSync('output/SHA256SUMS.txt','utf8').split(/\r?\n/);
  assert.ok(sums.includes(hash(zip)+'  '+names.player));
  const dest=fs.mkdtempSync(path.join(profile,'zip-'));
  execFileSync('tar.exe',['-xf',zip,'-C',dest],{windowsHide:true});
  const entries=root=>fs.readdirSync(root,{recursive:true}).filter(f=>fs.statSync(path.join(root,f)).isFile()).sort();
  const expected=entries(path.dirname(require('electron'))).filter(f=>!f.startsWith('resources'+path.sep)&&!['electron.exe','version'].includes(f));
  expected.push(names.exe,'OFL.txt','PLAY.txt',path.join('resources','app.asar'));
  assert.deepEqual(fs.readdirSync(dest),[names.title]);
  const unpacked=path.join(dest,names.title);
  assert.deepEqual(entries(unpacked),expected.sort());
  for(const file of expected){
   assert.equal(hash(path.join(dir,file)),hash(path.join(unpacked,file)),file);
   if(![names.exe,'PLAY.txt','OFL.txt',path.join('resources','app.asar')].includes(file)){
    assert.equal(hash(path.join(unpacked,file)),hash(path.join(path.dirname(require('electron')),file)),file);
   }
  }
  assert.equal(hash(path.join(unpacked,'OFL.txt')),hash('game/assets/OFL.txt'));
  executablePath=path.join(unpacked,names.exe);
  assert.ok(sums.includes(hash(executablePath)+'  '+names.title+'/'+names.exe));
  console.log('ZIP and EXE hashes verified.',expected.length,'files matched.');
  if(web)require('@electron/asar').extractAll(path.join(unpacked,'resources','app.asar'),extracted);
 }
 const args=['--user-data-dir='+path.join(profile,'user'),'--disable-gpu','--window-position=-3000,-3000'];
 // Use an isolated off-screen window and a fresh save location.
 let generation;
 for(let run=0;run<2;run++){
  const desktop=web?await chromium.launchPersistentContext(path.join(profile,'chrome'),{
   channel:'chrome',headless:true,viewport:{width:1440,height:900}
  }):await _electron.launch({executablePath,args,timeout:16000});
  try{
   const page=web?desktop.pages()[0]:await desktop.firstWindow({timeout:12000});
   page.setDefaultTimeout(4500);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   if(web)await page.goto(pathToFileURL(path.join(extracted,'game','index.html')).href);
   await page.waitForSelector('#play');
   await page.evaluate(()=>Art.ready);
   await page.waitForTimeout(700);
   const {author,productName,version}=require('../package.json');
   assert.equal(await page.title(),productName);
   assert.equal(await page.innerText('#studio'),'制作　'+author);
   await page.click('#titleScreen [data-action="settings"]');
   const credits=await page.innerText('.credits');
   for(const text of [author,productName,version])assert.ok(credits.includes(text),text);
   await page.keyboard.press('Escape');
   await page.click('#play');
   if(!run){
    await page.click('[data-action="new-standard"]');
    await page.click('[data-action="skip"]');
    await page.keyboard.press('3');
    assert.equal(await page.getAttribute('[data-shape="single"]','aria-pressed'),'true');
    await page.keyboard.press('4');
    assert.equal(await page.getAttribute('[data-shape="single"]','aria-pressed'),'true');
    await page.keyboard.press('2');
    assert.equal(await page.getAttribute('[data-shape="diamond"]','aria-pressed'),'true');
    for(let i=0;i<6;i++)await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    assert.equal(await page.textContent('#energy'),'96');
    await page.keyboard.press('p');
    assert.equal(await page.getAttribute('#predict','aria-pressed'),'true');
    await page.keyboard.press('Control+z');
    assert.equal(await page.textContent('#energy'),'100');
    await page.keyboard.press('1');
    const b=await page.locator('#board').boundingBox();
    const at=(x,y)=>[b.x+(x+.5)*b.width/39,b.y+(y+.5)*b.height/39];
    await page.mouse.move(...at(24,25));await page.mouse.down();
    await page.mouse.move(...at(28,25),{steps:10});await page.mouse.up();
    assert.equal(await page.textContent('#energy'),'88');
    await page.keyboard.press('Control+z');
    assert.equal(await page.textContent('#energy'),'100');
    await page.keyboard.press('Escape');
    await page.click('[data-action="research-info"]');
    assert.equal(await page.locator('#content section.row').count(),7);
    await page.keyboard.press('Escape');await page.keyboard.press('Escape');
    console.log('Keyboard planting, drag, undo, forecast and research list passed.');
    await page.locator('#board').click({position:{x:137,y:144}});
    await page.click('#start');
    await page.waitForTimeout(2100);
    await page.screenshot({path:web?'test/results/zip-web.png':'test/results/desktop.png'});
    assert.equal(await page.evaluate(()=>game.phase),'fight');
    assert.equal(await page.textContent('#energy'),'96');
    await page.waitForFunction(()=>!transition&&game.gen>0);
    await page.click('#start');
    generation=await page.evaluate(()=>game.gen);
    await page.click('[data-action="menu"]:visible');
    await page.click('[data-action="home"]');
    await page.waitForSelector('#play');
   }else{
    await page.click('[data-action="continue"]');
    assert.ok(await page.isVisible('#shade'));
    assert.equal(await page.textContent('#energy'),'96');
    assert.equal(await page.evaluate(()=>game.gen),generation);
    await page.click('#start');
    await page.waitForFunction(n=>game.gen>n,generation);
    console.log(web?'Chrome / ZIP game data':'Windows EXE','restored and resumed',await page.title(),generation);
   }
   assert.deepEqual(errors,[]);
  }finally{await desktop.close()}
 }
 }finally{
  if(path.dirname(profile)===path.resolve('.cache')&&path.basename(profile).startsWith('desktop-check-')){
   fs.rmSync(profile,{recursive:true,force:true,maxRetries:3});
  }
 }
})().catch(e=>{console.error(e);process.exitCode=1});
