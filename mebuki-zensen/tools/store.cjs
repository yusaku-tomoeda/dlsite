// Render title artwork at storefront aspect ratios. All layers are production
// game assets. Combat screenshots use the same rendering path as the game.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),{chromium}=require('playwright-core');
const top='output/Store/',timeline=require('../test/results/timeline.json');
const screens=top+'Windows/';
fs.mkdirSync(screens,{recursive:true});
async function capsule(page,name,w,h,style){
 await page.setViewportSize({width:w,height:h});
 await page.evaluate(async ([w,h,style])=>{
  document.body.innerHTML='';
  const draw=(name,x,y,n,turn=0)=>{
   const img=new Image();img.src='assets/'+name+'.webp';
   img.style.cssText='position:absolute;left:'+x+'%;top:'+y+'%;width:'+n+'%;transform:translate(-50%,-50%) rotate('+turn+'deg);filter:drop-shadow(0 3px 2px #0b332c55) drop-shadow(0 0 5px #ffefae9c)';
   document.body.append(img);return img.decode();
  };
  document.body.style.background='url(assets/valley.webp) center 43% / cover';
  const layers=style==='vertical'?
    [['main',54,65,h/w*50],['normal',87,49,21,14],['star',85,82,23,14],['sapling',14,77,26,-13],['logo',50,17,91]]:
    style==='hero'?[['magic',56,57,52],['normal',87,42,11,16],['sapling',27,67,13,-15],['star',15,36,9,7]]:
    style==='small'?[['main',85,77,38],['logo',33.5,50,65]]:
    [['main',76,50,h/w*71],['normal',93,32,11,13],['sapling',54,74,14,-11],['star',90,83,12,19],['logo',28.5,47,54]];
  await Promise.all(layers.map(layer=>draw(...layer)));
 },[w,h,style]);
 await page.screenshot({path:top+'Steam/'+name+'.png'});
}
async function store(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const url=require('url').pathToFileURL(path.resolve('game/index.html')).href;
 const frames=[];
 try{
  if(process.argv.includes('--steam')){
   fs.mkdirSync(top+'Steam',{recursive:true});
   const p=await browser.newPage();
   await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
   await p.goto(url);await p.evaluate(()=>Art.ready);
   for(const spec of [['header',920,430],['small',462,174,'small'],['main',1232,706],['vertical',748,896,'vertical'],['library',600,900,'vertical'],['hero',3840,1240,'hero']])await capsule(p,...spec);
   fs.copyFileSync(top+'Steam/header.png',top+'Steam/library-header.png');
   await sharp('art/logo.png').resize(1280).png().toFile(top+'Steam/logo.png');
   await p.close();
  }
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  page.on('pageerror',err=>{throw err});
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(url);
  await page.evaluate(async()=>{await Art.ready;await document.fonts.ready;write('taught',true)});
  const scenes=[['01-defense','15.90',1],['02-plant','1.prep',0],['03-shock','10.90',17],['04-boss','15.90',5],['05-battle','15.104',6],['06-research','5.118',25]];
  for(const [name,key,ticks] of scenes){
   await page.evaluate(async ([name,g,ticks])=>{
    setup(g);Art.render(game,30);
    if(name.includes('plant')){
      game.board.fill(null);game.energy=100;setShape('block');
      for(const [x,y] of firstPlots.slice(0,9))edit({x,y});
      setShape('diamond');edit({x:13,y:19});
      setShape('single');
      for(const x of [8,9,10])edit({x,y:23},true);
      hover={x:12,y:18};predict=true;sync();Art.render(game,420);
    }else{
      for(let i=0;i<ticks&&game.phase==='fight';i++){
       if(transition)advanceTransition(2200);
       fight(380);Art.render(game,i===ticks-1?160:380);
      }
      if(transition&&!name.includes('boss'))advanceTransition(2200);
      if(name.includes('boss')&&transition?.kind!=='boss')throw Error('Missed arrival');
      if(name.includes('shock'))Art.zoom({x:19,y:30});
    }
    Art.skyFrame(2400,false);
    await document.fonts.ready;
    Art.resize();Art.render(game,40);
    await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));
    for(const a of document.getAnimations()){a.pause();a.currentTime=720}
   },[name,timeline[key],ticks]);
   const file=screens+name+'.png';await page.screenshot({path:file});frames.push(file);
   if(name.includes('research')&&(await page.evaluate(()=>modalType))!=='lab')throw Error('Research capture missed');
  }
  await page.close();
  const gallery=async (names,columns,w,h,dest)=>{
   const list=await Promise.all(names.map(async(n,i)=>({top:Math.floor(i/columns)*h,left:i%columns*w,input:await sharp(n).resize(w-6,h-6,{fit:'contain',background:'#133732'}).png().toBuffer()})));
   await sharp({create:{width:w*columns,height:h*Math.ceil(names.length/columns),channels:3,background:'#133732'}}).composite(list).jpeg({quality:90}).toFile('test/results/'+dest+'.jpg');
  };
  await gallery(frames,2,480,270,'screens');
  console.log('Prepared',frames.length,'Windows screenshots');
 }finally{await browser.close()}
}
store().catch(e=>{console.error(e);process.exitCode=1})
