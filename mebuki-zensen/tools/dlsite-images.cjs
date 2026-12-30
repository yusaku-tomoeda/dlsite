'use strict';
// 販売ページ専用。テロップ、ゲーム画面、原画を合成し、実装と同じ計算で説明図を描画する。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core'),sharp=require('sharp');
const D=require('../game/engine.js');
const {version}=require('../package.json');
const root=path.resolve('output/DLsite'),out=path.join(root,version);
const sources=['01-defense','03-shock','06-research','04-boss'];
const assets='game/assets/';
const loc=(x,y,w,h)=>`left:${x}px;top:${y}px;width:${w}px;${h?'height:'+h+'px;':''}`;
const art=(name,x,y,w,turn=0,style='')=>`<img class="asset" src="${assets}${name}.webp" style="${loc(x,y,w)}transform:rotate(${turn}deg);${style}">`;
const icon=name=>`<img src="${assets}${name}.webp">`;
const box=(x,y,w,html,cl='',style='')=>`<div class="abs ${cl}" style="${loc(x,y,w)}${style}">${html}</div>`;
function shot(i,x,y,w,[left=0,top=0,width=1920,height=1080]=[],cl=''){
 const k=w/width;
 return `<div class="abs screen ${cl}" style="${loc(x,y,w,k*height)}">
  <img class="abs" style="${loc(-left*k,-top*k,1920*k)}" src="output/Store/Windows/${sources[i]}.png"></div>`;
}
const style=`
@font-face{font-family:round;src:url(game/assets/rounded.woff2);font-weight:800}
@font-face{font-family:num;src:url(game/assets/latin.woff2);font-weight:800}
*{box-sizing:border-box;margin:0;padding:0}
body{overflow:hidden;font:800 48px/1.35 num,round,sans-serif;white-space:nowrap;color:#fffced;text-align:center;background:#053537}
.abs,.asset{position:absolute;display:block}
.asset{filter:drop-shadow(0 10px 6px #01192066) drop-shadow(0 0 10px #fff09a44)}
b,strong{color:#ffe476;font-weight:800}
.back{position:absolute;inset:0;background-size:cover;background-position:center}
.edge{position:absolute;inset:17px;border:2px solid #ffdd86b5;box-shadow:0 0 0 5px #001b2580,0 0 0 6px #ffd17580}
.edge i{position:absolute;width:17px;height:17px;border:2px solid #fff4ba;transform:rotate(45deg);background:#ffb331;box-shadow:0 0 0 4px #065042,0 0 0 6px #e1a745}
.glint{position:absolute;background:#fff5bb;clip-path:polygon(50% 0,60% 36%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 36%)}
.kicker{top:29px;left:0;width:100%;position:absolute;display:flex;justify-content:center;align-items:center;gap:25px;font-size:37px;letter-spacing:.085em;color:#ffecad;text-shadow:0 3px 4px #071825}
.kicker i{display:block;width:195px;height:3px;background:linear-gradient(to right,transparent,#ffd579);position:relative}
.kicker i:last-child{transform:scaleX(-1)}
.kicker i:after{content:'';position:absolute;right:0;top:-6px;background:#ffdf7c;border:2px solid #fffae5;width:11px;height:11px;transform:rotate(45deg)}
.kicker em{font:inherit;color:#ffce53;margin-right:15px}
.head{position:absolute;top:83px;width:100%;left:0;font-size:92px;line-height:1.18;letter-spacing:-.045em;transform:skew(-6deg);color:#fffcef}
.outline{-webkit-text-stroke:.16em #062125;paint-order:stroke fill;filter:drop-shadow(0 .045em 0 #062125) drop-shadow(0 2px 0 #c39240) drop-shadow(0 6px 7px #010c1590)}
.head b,.punch b{color:#ffdf52}
.screen{overflow:hidden;border-radius:24px;box-shadow:0 0 0 4px #063435,0 0 0 9px #efd38b,0 0 0 12px #533820,0 15px 35px #00151694}
.screen img{display:block}
.footer{position:absolute;left:0;bottom:52px;width:100%;font-size:57px;letter-spacing:-.04em;text-shadow:0 5px 0 #001e20,0 0 10px #001e20}
.goldbar{background:linear-gradient(#fff4b8 0%,#ffd260 55%,#ffbc3f);color:#342414;box-shadow:inset 0 3px #fffadb,0 4px 0 #8d4914,0 0 0 5px #331e16,0 8px 14px #00161170}
.tip{border-radius:12px;font-size:43px;line-height:1.45;padding:5px 19px 9px}
.tip:after{content:'';position:absolute;left:50%;bottom:-25px;transform:translateX(-50%);border-top:25px solid #ffbe40;border-left:22px solid transparent;border-right:22px solid transparent;filter:drop-shadow(0 6px 0 #3d220f)}
.punch{letter-spacing:-.05em;transform:skew(-6deg)}
.strip{position:absolute;display:flex;align-items:center;gap:32px;left:960px;width:563px;height:235px;text-align:left;
 background:linear-gradient(99deg,#fbe9b6,#fffdee 68%,#fbecc7);color:#103e35;border:5px solid #ffdb83;box-shadow:inset 0 0 0 3px #ac762d,0 10px 14px #08231873;border-radius:35px;padding:18px 22px}
.strip h3{font-size:57px;letter-spacing:-.06em}
.strip p{display:flex;align-items:center;gap:10px;font-size:44px;color:#704321}
.strip p img{width:52px}
.shape{width:180px;height:180px;display:grid;flex-shrink:0;align-items:center;justify-items:center;padding:7px;background:#2a6947;border-radius:20px;box-shadow:inset 0 0 12px #021d15}
.shape img{width:100%;max-width:117px}
.plot{width:520px;height:520px;border-radius:25px;display:grid;gap:3px;padding:9px;background:#345932;grid-template:repeat(5,1fr)/repeat(5,1fr);box-shadow:0 0 0 6px #ffdf87,0 0 0 10px #604823,0 13px 26px #010f1e77}
.cell{display:grid;place-items:center;position:relative;background:#9bc979;border-radius:8px}
.cell:nth-child(even){background:#b6d998}
.cell img{width:96%;position:absolute;filter:drop-shadow(0 4px 2px #26421b73)}
.cell.plus{background:#0c8273}
.cell.minus{background:#e59b76}
.mark{display:inline-flex;width:78px;height:78px;justify-content:center;align-items:center;line-height:1;border-radius:20px;color:white;font-size:68px;text-shadow:0 4px 2px #05171c44;flex-shrink:0}
.cell .mark{position:absolute;width:50px;height:50px;bottom:-1px;right:-1px;font-size:45px;border-radius:50%;border:3px solid white}
.cell.plus .mark{position:static;border:none;width:100%;height:100%;font-size:85px}
.legend{display:flex;align-items:center;justify-content:flex-start;gap:18px;margin:12px auto;width:300px;font-size:50px}
.plus{background:#078977}.minus{background:#db4134}
.note{border-top:2px solid #f6d79b9c;line-height:1.45;padding-top:23px;letter-spacing:-.025em;text-shadow:0 4px 4px #001b22}
.mode{display:flex;align-items:center;gap:14px;padding-left:20px;position:absolute;left:735px;width:810px;height:270px;
 background:linear-gradient(92deg,#061a2c33,#031923bf 26%,#05182455);text-align:left;border-top:2px solid #f4d7898c}
.mode img{width:160px;filter:drop-shadow(0 7px 5px #0106196b)}
.mode h3{font-size:58px;letter-spacing:-.04em;color:#ffe175}
.mode p{font-size:42px;letter-spacing:-.035em;line-height:1.4}
.genre{display:flex;align-items:center;justify-content:center;letter-spacing:-.067em;transform:skew(-6deg)}
.genre .leaf{color:#baff65}
.genre .cross{color:white;font-size:1.22em;margin:0 .11em;line-height:1;transform:translateY(-.09em)}
.head .genre{transform:none}
.genre .gold{color:#ffdc58}
.mini{width:312px;height:312px;grid-template:repeat(4,1fr)/repeat(4,1fr);padding:7px;gap:2px;border-radius:15px}
.mini .added{background:#ffe15a;box-shadow:inset 0 0 0 6px #eb6a14}
.mini .gone{background:#dc533d;color:#fff;font-size:56px;line-height:1}
.mini .new{background:#00a384;box-shadow:inset 0 0 0 5px #8bfff3}
.mini .cell img{width:92%}
`;
const genre='<span class="leaf">ライフゲーム</span><span class="cross">×</span><span class="gold">タワーディフェンス</span>';
function main(){
 return `<div class="back" style="background-image:url(art/dlsite/defense.png)"></div>
 <div class="back" style="background:linear-gradient(transparent 76%,#0224288a 86%,#011c23ea)"></div>`+
 art('logo',9,23,648,-3,'filter:drop-shadow(0 5px 3px #10201580) drop-shadow(0 0 8px #fcffcf)')+
 box(25,305,596,'芽吹いて、枯れて、防衛線が変わる！','','font-size:34px;letter-spacing:-.045em;line-height:1.6;color:#fff9d6;background:linear-gradient(#0d6953,#053c37);border:3px solid #ffdc81;box-shadow:0 4px 0 #5b3014,0 7px 9px #05242c66;border-radius:40px;transform:rotate(-3deg)')+
 box(0,720,1120,genre,'genre outline','font-size:70px');
}
function thumb(){
 return `<div class="back" style="background-image:url(art/dlsite/partners.png)"></div>
 <div class="back" style="background:linear-gradient(transparent 48%,#0e211c30 58%,#02221d 95%)"></div>`+
 art('logo',96,412,708,-2,'filter:drop-shadow(0 5px 5px #001723) drop-shadow(0 0 9px #fffbc2)')+
 box(0,695,900,'<span class="leaf">ライフゲーム</span><span class="cross">×</span>','genre outline','font-size:100px;line-height:1')+
 box(0,802,900,'タワーディフェンス','goldbar','font-size:89px;line-height:98px;letter-spacing:-.055em;color:#123b30');
}
function backdrop(n,topic,title,size=92){
 const tint=['#04163e','#03432d','#005052','#28124e','#134337','#141333'][n-1];
 const stars=Array.from({length:98},(_,i)=>{
  const s=4+(i*17)%22;
  return `<i class="glint" style="${loc((i*271+32)%1600,(i*i*71+581)%1200,s,s*1.2)}opacity:${(i%7+1)/10}"></i>`;
 }).join('');
 return `<div class="back" style="background-image:linear-gradient(${tint}db,${tint}75 36%,${tint}a8 68%,${tint}ff),url(game/assets/forest.webp)"></div>
 <div class="back" style="background:radial-gradient(ellipse,#05304211,#04152a50 82%);"></div>${stars}
 <div class="edge">${[0,1,2,3].map(i=>`<i style="${i%2?'right':'left'}:-8px;${i>1?'bottom':'top'}:-8px"></i>`).join('')}</div>
 <div class="kicker"><i></i><span><em>0${n}</em>${topic}</span><i></i></div>
 <h1 class="head outline" style="font-size:${size}px">${title}</h1>`;
}
const footer=(msg,size=57)=>`<div class="footer" style="font-size:${size}px">${msg}</div>`;
const shape=(key,y)=>{
 const {size,cells,name}=D.shapes[key];
 const pattern=cells.map(([x,y])=>`<img style="grid-area:${y+1}/${x+1}" src="game/assets/sapling.webp">`).join('');
 return `<div class="strip" style="top:${y}px"><div class="shape" style="grid-template:repeat(${size},1fr)/repeat(${size},1fr)">${pattern}</div>
 <div><h3>${name}</h3><p>${icon('drop')}しずく${D.cost(key)}個</p></div></div>`;
};
function intro(){
 // 2×2のブロックの横に1本植えたときの変化を本編の処理で計算。
 const g=D.newGame(22222);
 assert.ok(D.place(g,D.plan(g,18,15,false,'block')));
 assert.ok(D.place(g,D.plan(g,17,15,false,'single')));
 const before=g.board.slice(),extra=D.index(17,15);
 D.life(g);
 const changed=born=>g.board.flatMap((c,i)=>!!c===born&&!!before[i]!==born?[i]:[]);
 assert.deepEqual(changed(false),[D.index(18,15),D.index(18,16)]);
 assert.deepEqual(changed(true),[D.index(18,14),D.index(17,16)]);
 const plot=(x,next)=>{
  const cells=Array.from({length:16},(_,i)=>{
   const ix=D.index(17+i%4,14+Math.floor(i/4));
   const alive=(next?g.board:before)[ix];
   const gone=next&&before[ix]&&!alive;
   const mark=gone?'gone':next&&alive&&!before[ix]?'new':!next&&ix===extra?'added':'';
   return `<div class="cell ${mark}">${alive?icon('sapling'):gone?'×':''}</div>`;
  }).join('');
  return box(x,451,312,cells,'plot mini');
 };
 return backdrop(1,'世代ごとに変わる防衛線',`<span class="genre">${genre}</span>`,94)+
 shot(0,66,246,756,[475,95,970,970])+box(348,419,190,'世界樹','tip goldbar')+
 box(827,248,737,'<b>1本足すと、2本枯れる！？</b>','outline','font-size:56px;letter-spacing:-.045em')+
 box(862,357,312,'左に1本追加','','font-size:44px')+box(1242,357,312,'1世代後','','font-size:44px')+
 plot(862,false)+plot(1242,true)+box(1171,559,74,'➜','outline','font:800 64px/1.4 "Segoe UI Symbol";color:#ffdc58')+
 box(843,819,730,'密集した<b>中央の2本</b>が枯れ、<br>別の<b>2マス</b>に新しい芽が出る！','note','font-size:47px;line-height:1.5')+
 footer('次に芽吹く場所を読んで、<b>魔物から世界樹を守れ！</b>',55);
}
// 第1ウェーブの準備中にブロックとひし形を置き、実機と同じキャンバスを使う。
async function captureBoard(browser){
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:2});
 try{
  await page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await page.goto(pathToFileURL(path.resolve('game/index.html')).href);
  await page.evaluate(async()=>{
   await Art.ready;
   await document.fonts.ready;
   write('taught',true);
   setup(D.newGame(22222));
   for(const [shape,x,y] of [
    ['block',3,3],['block',7,7],['block',12,12],['block',16,16],
    ['block',4,18],['diamond',9,19],['block',13,18]
   ]){
    const p=D.plan(game,x,y,false,shape);
    if(p.error||!D.place(game,p))throw Error('配置できません');
   }
   setShape('single');
   hover=null;
   sync();
   Art.resize();
   Art.render(game,470);
   for(const a of document.getAnimations()){a.pause();a.currentTime=1000}
  });
  const clip=await page.locator('#board').boundingBox();
  const image=await page.screenshot({clip});
  return 'data:image/png;base64,'+image.toString('base64');
 }finally{await page.close()}
}
function planting(board){
 return backdrop(3,'若木の植え方','魔物の進路に、<b>どの形を植える？</b>',87)+
 box(74,240,824,`<img class="abs" style="${loc(0,0,1340)}" src="${board}">`,'screen','height:794px')+
 box(347,521,344,'ここをふさぐ！','tip goldbar')+
 shape('block',252)+shape('diamond',526)+shape('single',800)+
 footer('<b>赤い矢印</b>が魔物の進路。攻撃された草木は<b>自動で反撃！</b>',51);
}
function life(){
 const g=D.newGame(22222);
 for(const x of [18,19,20])assert.ok(D.place(g,D.plan(g,x,15,false,'single')));
 const before=g.board.slice();
 D.life(g);
 const after=g.board;
 assert.deepEqual(after.flatMap((c,i)=>c?[i]:[]),[14,15,16].map(y=>D.index(19,y)));
 const plot=(x,board,show)=>{
  const cells=Array.from({length:25},(_,i)=>{
   const ix=D.index(17+i%5,13+Math.floor(i/5));
   const birth=show&&!before[ix]&&after[ix],death=show&&before[ix]&&!after[ix];
   return `<div class="cell ${birth?'plus':death?'minus':''}">${board[ix]?icon('sapling'):''}${birth?'<span class="mark">＋</span>':death?'<span class="mark minus">×</span>':''}</div>`;
  }).join('');
  return box(x,297,520,cells,'plot');
 };
 return backdrop(2,'ライフゲームの基本','横に3本植えると、<b>次は縦に！</b>')+
 box(77,210,520,'いまの配置','','font-size:46px')+
 box(1003,210,520,'1世代後','','font-size:46px')+
 plot(77,before,true)+plot(1003,after,false)+
 box(600,324,400,`<b>「予測」</b><div class="legend"><span class="mark plus">＋</span>芽吹く</div>
 <div class="legend"><span class="mark minus">×</span>枯れる</div>
 <svg width="294" height="154" viewBox="0 0 294 154"><path fill="#ffcf52" stroke="#fff0b1" stroke-width="8" stroke-linejoin="round" d="M18 48H166V10L275 77L166 144V106H18Z"/></svg>`,'','font-size:57px')+
 box(76,875,1448,'世界樹の鼓動ごとに、<b>周囲8マス</b>の草木を数えよう。<br>空きマスの周りに<b>ちょうど3本</b>あれば、新しい芽が出る。<br>草木は周りに<b>2〜3本</b>あれば生き残り、それ以外は枯れる。','note','font-size:51px;line-height:1.55');
}
function shock(){
 return backdrop(4,'戦闘と吹き飛ばし','吹き飛ぶ若木、<b>崩れる守り！</b>')+
 shot(1,74,243,804,[475,96,968,968])+
 art('shock',1014,210,376,10)+
 box(886,596,650,`<b>イカヅチ</b>の攻撃で<br>草木が最大<b>${D.shock.steps}マス</b>も移動！`,'outline','font-size:52px;line-height:1.48')+
 box(923,802,590,'魔物を倒した衝撃で<br>森の形が変わることも。','note','font-size:49px')+
 footer('空いたマスに植え直す？　<b>次の芽吹きを待つ？</b>',55);
}
function research(){
 return backdrop(5,'世界樹の防衛戦','しずくを<b>研究に使う？</b>　温存する？',85)+
 shot(2,97,237,625,[576,12,768,1056])+
 art('joy',932,207,384,6)+
 box(744,587,788,'<b>「しずく集め」</b>で<br>撃破時のしずくを増やす？','','font-size:52px;line-height:1.46;text-shadow:0 5px 3px #032218')+
 box(788,773,700,'<b>「硬い樹皮」</b>で<br>世界樹のダメージを減らす？','note','font-size:50px')+
 box(776,1003,723,'次の植え付けに残すのも手！','goldbar','font-size:47px;line-height:1.85;border-radius:55px');
}
function modes(){
 const mode=(top,pic,title,body)=>`<div class="mode" style="top:${top}px">${icon(pic)}<div><h3>${title}</h3><p>${body}</p></div></div>`;
 return backdrop(6,'ゲームモード','遊び方は<b>3つ。</b>どこまで守れる？',88)+
 shot(3,69,263,610,[474,95,973,973])+
 box(42,921,666,'防衛戦では<b>5ウェーブごと</b>に<br>「夜の王」が襲来！','outline','font-size:47px;line-height:1.5')+
 mode(246,'tree','世界樹の防衛戦','研究で森を強くしながら<br>全15ウェーブに挑戦！')+
 mode(531,'fast','15分サバイバル','研究なしで15分間。<br>迫る魔物を迎え撃とう！')+
 mode(816,'boss','エンドレス','時間制限なし。最長防衛時間と<br>最高スコアを更新しよう！');
}
const samples={defense:intro,life,plant:planting,shock,research,modes};
async function render(page,temp,w,h,html){
 const file=path.join(temp,'page.html');
 fs.writeFileSync(file,`<!doctype html><html lang="ja"><meta charset="utf-8"><base href="${pathToFileURL(path.resolve('.')+path.sep).href}"><style>${style}</style><body>${html}</body></html>`);
 await page.setViewportSize({width:w,height:h});
 await page.goto(pathToFileURL(file).href);
 const overflow=await page.evaluate(async()=>{
  await Promise.all([...document.images].map(i=>i.decode()));
  await document.fonts.ready;
  if([...document.fonts].some(f=>f.status==='error'))throw Error('書体を読み込めません');
  const issues=[];
  for(const el of document.querySelectorAll('h1,h3,p,.abs,.kicker,.mode,.legend,.footer,.strip')){
   if(el.classList.contains('screen')||el.tagName==='IMG')continue;
   const r=el.getBoundingClientRect();
   if(r.bottom>innerHeight+1||r.top<0||el.scrollWidth>el.clientWidth+3)issues.push([el.innerText,el.scrollWidth,el.clientWidth,r.bottom]);
  }
  return issues;
 });
 assert.deepEqual(overflow,[],'テロップが画面外に出ています '+JSON.stringify(overflow));
 return page.screenshot();
}
async function build(){
 const dest=out;
 fs.mkdirSync(dest,{recursive:true});
 fs.mkdirSync('.cache',{recursive:true});
 const temp=fs.mkdtempSync(path.resolve('.cache','listing-'));
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const files=[];
 const save=async(src,w,name)=>{
  const filename=name+'.jpg';
  const info=await sharp(src).resize(w).jpeg({quality:94,chromaSubsampling:'4:4:4',mozjpeg:true}).toFile(path.join(dest,filename));
  files.push(filename);
  console.log(filename,info.width,info.height,info.size);
 };
 try{
  const page=await browser.newPage();
  for(const src of sources){
   const m=await sharp('output/Store/Windows/'+src+'.png').metadata();
   assert.deepEqual([m.width,m.height],[1920,1080]);
  }
  const cover=await render(page,temp,1120,840,main());
  const square=await render(page,temp,900,900,thumb());
  for(const w of [560,1120])await save(cover,w,'main-'+w+'x'+w*3/4);
  for(const w of [300,100])await save(square,w,'thumb-'+w+'x'+w);
  const board=await captureBoard(browser);
  for(const [i,[name,draw]] of Object.entries(samples).entries()){
   const image=await render(page,temp,1600,1200,draw(board));
   await save(image,1600,'sample-0'+(i+1)+'-'+name);
  }
 }finally{
  await browser.close();
  fs.rmSync(path.join(temp,'page.html'),{force:true});
  fs.rmdirSync(temp);
 }
 // 作品本体や原稿は含めず、今回書き出した10枚だけを保管する。
 const zip=path.join(root,`めぶき前線！_掲載画像_${version}.zip`);
 const tar=args=>execFileSync('tar.exe',args,{cwd:dest,windowsHide:true,maxBuffer:8*1024*1024});
 tar(['-a','-cf',zip,...files]);
 assert.deepEqual(tar(['-tf',zip]).toString().trim().split(/\r?\n/).sort(),[...files].sort());
 for(const name of files){
  assert.ok(tar(['-xOf',zip,name]).equals(fs.readFileSync(path.join(dest,name))),name);
 }
 const gallery=await Promise.all(files.slice(4).map(async(name,i)=>({
  input:await sharp(path.join(dest,name)).resize(720).png().toBuffer(),
  left:12+(i%2)*732,top:12+Math.floor(i/2)*552
 })));
 await sharp({create:{width:1476,height:1668,channels:3,background:'#041e26'}})
  .composite(gallery).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(path.join(root,`商品説明画像一覧_${version}.jpg`));
 console.log('掲載画像10枚を照合しました。',zip);
}
module.exports={build};
if(require.main===module)build().catch(e=>{console.error(e);process.exitCode=1});
