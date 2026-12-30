'use strict';
function dialog(type,title,body,actions='',fixed=false){
 stopGarden();cancelGesture();hover=null;
 $('message').hidden=true;
 modalType=type;modal.dataset.screen=type;
 $('heading').textContent=title;
 $('content').innerHTML=body;
 $('actions').innerHTML=actions;
 $('close').hidden=fixed;
 if(!modal.open)modal.showModal();
 $('content').scrollTop=0;
 (modal.querySelector('footer .gold:enabled')||modal.querySelector('#content button:enabled')||$('close')).focus({preventScroll:true});
}
function dismiss(){
 stopGarden();modal.close();modalType='';$('message').hidden=true;
 lastFrame=performance.now();
}
function back(){
 if(modalType==='dawn'){leaveDawn();return}
 if(modalType==='researchInfo'){menu();return}
 if(modalType==='results'||modalType==='lab')return;
 if(modalType==='lesson'){finishLesson();return}
 if(modalType==='confirm'){if(game&&!over(game))menu();else if(game)results();else modeSelect();return}
 if(modalType==='book'&&inGuide){guide(guideStep);return}
 dismiss();
}
function modeSelect(){
 const saved=readSave();
 let html='<div class="list">';
 if(saved)html+='<button class="resume" data-action="continue">'+art('sapling')+
 '<span><strong>つづきから</strong><small>'+modes[saved.mode][0]+'　'+(D.continuous(saved)?timeLabel(saved):'第'+saved.wave+'ウェーブ')+'</small></span>'+icon('right')+'</button>';
 for(const [k,[title,help,pic]] of Object.entries(modes)){
   html+='<button class="pale" data-action="new-'+k+'">'+art(pic)+'<span><strong>'+title+'</strong><small>'+help+'</small></span>'+icon('right')+'</button>';
 }
 dialog('modes','モード選択',html+'</div>',button('遊び方','guide'));
}
function confirmStart(mode){
 dialog('confirm','最初から始めますか？','<p>「'+modes[mode][0]+'」を始めると、保存中のプレイは上書きされます。これまでの戦績は残ります。</p>',button('戻る','close')+button('始める','accept-'+mode,'gold'));
}
function menu(){
 dialog('menu','メニュー','<div class="stack">'+
 '<div class="hint">'+modes[game.mode][0]+'　'+(D.continuous(game)?timeLabel(game):'第'+game.wave+'ウェーブ')+'　'+fmt(D.score(game).total)+' 点</div>'+
 button(icon('book')+' 遊び方','guide')+button(art('sapling')+' 森の図鑑','book')+
 (D.continuous(game)?'':button(icon('flask')+' 研究一覧','research-info'))+
 button(icon('cup')+' スコアの内訳','score')+
 button(icon('gear')+' 設定','settings')+button(icon('cycle')+' 最初からやり直す','restart','pale')+
 button(icon('home')+' 保存してタイトルへ','home','pale')+'</div>',button('ゲームに戻る','close','gold'));
}
const settingNames={sound:'音を出す',music:'音楽',sfx:'効果音',light:'演出を控えめにする',shake:'画面の揺れ',numbers:'ダメージなどの数字',simple:'草木を色で表示する'};
function settings(){
 let html='';
 for(const [k,label] of Object.entries(settingNames)){
   html+='<label class="choice"><span>'+label+'</span><input data-setting="'+k+'" '+
    (typeof prefs[k]==='boolean'?'type="checkbox" '+(prefs[k]?'checked':''):'type="range" min="0" max="100" value="'+prefs[k]+'"')+'></label>';
 }
 dialog('settings','設定',html+'<p class="hint">演出を控えめにすると、画面の揺れやカットインがなくなり、光や花びらの演出も減ります。</p>'+
 '<p class="credits">めぶき前線！ ～世界樹とふたばの魔女～　Ver. 1.0.0<br><strong>'+$('studio').textContent+'</strong><br>書体　M PLUS Rounded 1c（SIL OFL 1.1）</p>',button('閉じる','close','gold'));
}
function scores(){
 let html='<div class="stack">';
 for(const [m,[title,,pic]] of Object.entries(modes)){
   const r=records[m]||{};
   const best=m==='standard'?'最高到達　第'+(r.wave||0)+'ウェーブ':'最長記録　'+timeText(r.ms||0);
   html+='<section class="row">'+art(pic)+'<span><strong>'+title+'</strong><small>'+(r.plays?best+'<br>挑戦 '+r.plays+' 回'+(m==='endless'?'':'　クリア '+(r.wins||0)+' 回'):'まだ戦績がありません')+'</small></span><b>'+fmt(r.score||0)+' 点</b></section>';
 }
 if(records.standard?.wins||records.survival?.wins)html+=button(art('joy')+' 夜明けの絵を見る','replay-dawn');
 dialog('scores','戦績',html+'</div><p class="hint">モードごとに、最後までプレイしたときの最高スコアを記録します。</p>',button('閉じる','close','gold'));
}
let sunriseMs=0,gallery=false;
function dawn(replay=false){
 gallery=replay;sunriseMs=0;
 // Each petal has its own fall time, starting position and crosswind.
 const petals=prefs.light?'':Array.from({length:32},(_,i)=>
  '<i style="--x:'+((i*29)%115-17)+'%;--d:'+(4.8+(i%7)*.7)+'s;--wait:'+(-.33*(i%19))+'s;--r:'+(1+i%5*.56)+'"></i>').join('');
 dialog('dawn','世界樹の夜明け',
  '<div id="sunrise"><img src="assets/dawn.webp" alt="朝日に照らされた世界樹の下で、守り手が若木を抱き上げる"><div class="sunlight"></div>'+
  '<div class="petals">'+petals+'</div></div>'+
  (replay?'':'<div class="coda"><strong>世界樹の夜明け</strong><span>小さな芽が、森の明日を守った。</span></div>'),
  button((replay?'戦績に戻る':'結果を見る')+icon('right'),'close'),true);
 Sound.cue('dawn');
}
function advanceDawn(ms){
 if(modalType==='dawn'&&!gallery&&(sunriseMs+=ms)>=5600)leaveDawn();
}
function leaveDawn(){
 if(gallery)scores();else results();
}
const row=(k,v,cls='')=>'<div class="row '+cls+'"><span>'+k+'</span><b>'+v+'</b></div>';
function breakdown(){
 const g=game,s=D.score(g);
 return row('自然に芽吹いた草木　'+fmt(g.totalBirths)+' 本',fmt(s.births)+' 点')+row('倒した魔物　'+fmt(g.kills)+' 体',fmt(s.kills)+' 点')+
  (D.continuous(g)?row('防衛時間　'+timeText(D.elapsedMs(g)),fmt(s.time)+' 点'):row('守り切ったウェーブ　'+s.cleared,fmt(s.waves)+' 点'))+
  (s.hp?row('残りHP　'+g.hp,fmt(s.hp)+' 点'):'')+row('合計',fmt(s.total)+' 点','end');
}
function score(){
 dialog('score','スコアの内訳',breakdown()+'<p class="hint">草木が自然に芽吹くと1本につき1点、魔物を倒すと1体につき200点。'+
 (D.continuous(game)?'1分間守る':'1ウェーブ守り切る')+'ごとに10,000点が加わります。'+
 (game.mode!=='endless'?'クリア時は世界樹の残りHP1につき500点が加わります。':'')+'</p>'+
 (records[game.mode]?.plays?row('このモードの自己ベスト',fmt(records[game.mode].score)+' 点'):''),button('戻る','close','gold'));
}
function results(){
 const won=game.phase==='won',endless=game.mode==='endless';
 dialog('results',won?'世界樹を守り切った！':endless?'防衛終了':'世界樹の力が尽きました',
 '<img class="winPic" alt="" src="assets/'+(won?'joy':endless?'tree':'boss')+'.webp">'+
 '<h3>'+(game.newBest?'自己ベスト更新！　':'')+(D.continuous(game)?'防衛時間 '+timeText(D.elapsedMs(game)):'第'+game.wave+'ウェーブ')+'</h3>'+
 breakdown()+'<p class="hint">'+(won?'森に朝が訪れ、世界樹の花が一斉に開きました。':'魔物が近づいたら、進路の少し先にブロックを置いてみましょう。')+'</p>',
 button('タイトルへ','home')+button('もう一度','retry','gold'),true);
}
const researchOptions=[['回復の泉','世界樹のHPを最大15回復します。1回のプレイにつき3回まで。',D.healCost,D.healLimit],...D.tech];
const researchIcons=['tree','star','sapling','thorn','tree','cotton','spore'];
function researchInfo(){
 const g=game;if(!g||D.continuous(g))return;
 let html='<p class="hint">ウェーブを守り切ると、研究か回復を1つ選べます。今は内容と必要なしずくを確認できます。</p>'+
   row('所持しているしずく',fmt(g.energy))+row('10世代ごとのしずく','＋'+fmt(g.regen))+
   row('魔物1体の撃破で得るしずく','＋'+fmt(D.bounty(g)));
 researchOptions.forEach(([name,txt,price,limit],i)=>{
   const count=i?g.tech[i-1]:g.healsUsed;
   html+='<section class="row">'+art(researchIcons[i])+'<span><strong>'+name+'　'+count+' / '+limit+
    '</strong><small>'+txt+'</small></span><span class="price">'+(count===limit?(i?'完了':'上限'):art('drop')+price)+'</span></section>';
 });
 dialog('researchInfo','研究一覧',html,button('メニューに戻る','close','gold'));
}
function lab(){
 const g=game;
 let html='<h3>第'+g.wave+'ウェーブを守り切りました！</h3><div class="labHead">'+art('drop')+' しずく '+g.energy+'　'+icon('heart')+' HP '+g.hp+' / '+g.max+'</div>'+
 '<p class="hint">'+(g.researchUsed?'今回は研究済みです。次のウェーブに備えましょう。':'しずくを使って、1つだけ研究できます。研究せずに次へ進むこともできます。')+'</p><div class="list lab">';
 researchOptions.forEach(([name,txt,price,limit],i)=>{
  const count=i?g.tech[i-1]:g.healsUsed;
  const state=count>=limit?(i?'完了':'上限') : !i&&g.hp===g.max?'満タン':art('drop')+price;
  html+=button(art(researchIcons[i])+
    '<span><strong>'+name+'　'+count+' / '+limit+'</strong><small>'+txt+'</small></span><span class="price">'+state+'</span>',
    'buy-'+(i?i-1:'heal'),'pale',g.researchUsed||count>=limit||g.energy<price||!i&&g.hp===g.max);
 });
 dialog('lab','森の研究',html+'</div>',button('保存して終了','home')+button('次の準備へ','next','gold'),true);
}
let inGuide=false;
function guide(step=0){
 inGuide=true;guideStep=step;
 const last=step===3;
 let html='<div class="progress">'+[0,1,2,3].map(i=>'<i class="'+(i<=step?'on':'')+'"></i>').join('')+'</div>';
 if(!step){
  html+='<h3>若木を植えて、世界樹を守ろう</h3><div class="lessonHead">'+art('joy')+
  '<p>この森では、世界樹が鼓動を打つたびに、草木がいっせいに芽吹いたり、枯れたりします。鼓動から次の鼓動までが<b>1世代</b>です。</p></div>'+
  '<div class="lane">'+art('normal')+art('sapling')+art('thorn')+art('tree')+'</div>'+
  '<p>魔物の進路に草木を植えましょう。魔物が近づいて攻撃すると、草木が自動で反撃します。魔物が世界樹にたどり着くとHPが減り、<b>0になると防衛失敗</b>です。</p>'+
  '<p class="hint">'+(game?modes[game.mode][1]:'初めて遊ぶなら、全15ウェーブの「世界樹の防衛戦」がおすすめです。')+'</p>';
 }else if(step===1||step===2){
  html+='<h3>'+(step===1?'周りに何本あれば生き残れる？':'空きマスに新しい芽を育てよう')+'</h3><p>斜めを含む<b>周囲8マス</b>の草木を数えます。中央のマスに注目して、周りをクリックしてみましょう。</p>'+
  '<div class="prac"><div id="practice" class="grid"></div><div class="rules">'+
  (step===1?'<div>0〜1本<br>過疎で枯れる</div><div>2〜3本<br>生き残る</div><div>4本以上<br>過密で枯れる</div>':
  '<div>ちょうど3本<br>芽吹く</div><div>それ以外<br>空いたまま</div>')+
  '</div></div><p class="hint" id="outcome" role="status"></p><p>'+
  (step===1?'このように周りの数で次の世代が決まるのが、ライフゲームの基本です。':'空きマスの周りに草木が2本あれば、「1マス」で周りにもう1本植えてみましょう。新しい芽からは、ときどき特別な花が咲きます。')+'</p>'+
  (step===2?button(icon('leaf')+' 形の変化を試す','page-4','gardenLink pale'):'');
 }else{
  html+='<h3>進路をふさいでみよう</h3><p>魔物は赤い矢印に沿って進みます。下の点線の枠を押して、若木4本の<b>ブロック</b>を置いてみましょう。</p>'+
  '<div class="lane">'+art('normal')+button('＋','try','spot')+button('＋','try','spot')+art('tree')+'</div>'+
  '<p id="outcome" class="hint">練習では、しずくを消費しません。</p>'+
  '<p>「ブロック」と「ひし形」はしずくを4個、「1マス」は1個使います。ブロック同士は<b>1マス以上</b>離しましょう。準備ができたら「防衛開始」を押します。</p>'+
  '<p>防衛中も若木を植えられます。草木が壊されても、飛び散った胞子や雨から新しい若木が育ちます。</p>'+
  '<p class="hint">細かい位置を狙うときは、矢印キーでマスを選び、Enterで植えます。「予測」では次に芽吹く場所に＋、枯れる場所に×が付きます。</p>';
 }
 dialog('lesson','遊び方　'+(step+1)+' / 4',html,button('終了','skip')+(step?button('戻る','prev'):button('図鑑','guidebook'))+button(last?(firstLesson?'森を守る':game?'ゲームに戻る':'モード選択'):'次へ',last?'finish':'forward','gold'));
 if(step===1||step===2)practice(step===1);
}
function practice(alive){
 const g=D.newGame(13),idx=i=>D.index(4+i%3,4+Math.floor(i/3)),center=idx(4);
 function toggle(i){
   D.place(g,D.plan(g,4+i%3,4+Math.floor(i/3),!!g.board[idx(i)],'single'));
 }
 (alive?[1,3,4,5,7]:[0,1]).forEach(toggle);
 function redraw(){
  const n=D.countNear(g,center),next=D.willLive(g,g.board[center],n);
  let html='';
  for(let i=0;i<9;i++)html+=i===4?'<div class="center '+(next?'':'wilt')+'">'+(alive||next?art('sapling'):'？')+'</div>':
  '<button aria-label="'+['左上','上','右上','左','','右','左下','下','右下'][i]+'の若木" aria-pressed="'+!!g.board[idx(i)]+'" data-neighbor="'+i+'">'+(g.board[idx(i)]?art('sapling'):'＋')+'</button>';
  $('practice').innerHTML=html;
  const which=alive?(n<=1?0:n<=3?1:2):next?0:1;
  document.querySelectorAll('.rules div').forEach((e,i)=>e.classList.toggle('on',i===which));
  $('outcome').classList.toggle('good',next);
  $('outcome').textContent='周りに'+n+'本。次の世代では、'+(alive?'中央の若木は'+(next?'生き残ります！':'枯れてしまいます。'):next?'中央に新しい芽が出ます！':'中央は空いたままです。');
 }
 $('practice').onclick=e=>{
  const el=e.target.closest('[data-neighbor]');if(!el)return;
  toggle(+el.dataset.neighbor);redraw();Sound.cue('plant');
 };
 redraw();
}
function finishLesson(select=false){
 inGuide=false;
 if(firstLesson||select)write('taught',true);
 firstLesson=false;dismiss();
 if(select&&!game)modeSelect();
}
function book(page=0){
 let html='<div class="tabs">'+['草木','魔物','ルール','操作','試す'].map((k,i)=>'<button aria-pressed="'+(i===page)+'" data-action="page-'+i+'">'+k+'</button>').join('')+'</div>';
 if(page===4)return garden(html);
 if(!page){
  html+='<div class="hint">空きマスの周りに草木がちょうど3本あると、次の世代で新しい草木が芽吹きます。特別な花も若木と同じルールで生き残ります。</div>';
  for(const [k,[title,desc]] of Object.entries(plantInfo)){
   const c={kind:k,enhanced:k!=='sapling'};
   html+='<div class="row">'+art(k)+'<span><strong>'+title+'</strong><div class="meta">HP '+D.maxHealth(c)+'　反撃 '+(k==='thorn'?'5〜7':D.counter(game,c,-1))+'</div><small>'+desc+'</small></span></div>';
  }
 }else if(page===1){
  html+='<div class="hint">HPはゲーム開始時の基準値です。戦いが進むと魔物も強くなります。「攻撃」は草木に与えるダメージ、「到達」は世界樹にたどり着いたときに与えるダメージです。</div>';
  for(const [k,[title,desc]] of Object.entries(monsters)){
    const [,hp,,atk,hit]=D.types[k];
    html+='<div class="row">'+art(k)+'<span><strong>'+title+'</strong><div class="meta">HP '+hp+'　攻撃 '+atk+'　到達 '+hit+'</div><small>'+desc+'</small></span></div>';
  }
 }else{
  const info=page===2?[
   ['sapling','世界樹の鼓動','1世代ごとに斜めを含む周囲8マスを数えます。草木は周りに2〜3本あれば生き残り、1本以下か4本以上なら枯れます。周りにちょうど3本ある空きマスには新しい芽が出ます。'],
   ['tree','森の端','草木を数えるときは、盤面の左右と上下がそれぞれつながっています。世界樹と魔物は本数に含めません。魔物のいるマスには芽が出ません。'],
   ['normal','反撃と衝撃波','魔物は自分のいるマスと周囲8マスの草木を攻撃し、草木は1本ずつ反撃します。魔物を倒すと衝撃波で近くの草木が動きます。イカヅチとバクダマは特殊な攻撃をします。'],
   ['spore','胞子','草木が自然に枯れると、まれに胞子が1個飛びます。魔物に壊されると必ず1個飛びます。綿毛草は特別です。胞子は4世代漂ってから、空きマスで若木になります。'],
   ['drop','しずくと雨','しずくは10世代ごとに1.5ずつ増えます。次のウェーブの準備に入る前に雨が降り、若木が3本ずつ最大4組芽吹いてから、3世代進みます。研究でしずくの増加量や雨で芽吹く若木の数を増やせます。サバイバルとエンドレスでは戦闘中に1分ごとに雨が降ります。']
  ]:[
   ['sapling','植える','形を選び、盤面をクリックします。全体表示ではドラッグで続けて植えられます。'],
   ['thorn','抜く・戻す','準備中は草木を1本ずつ抜けます。自分で植えた若木ならしずくが戻ります。「戻す」で直前の操作を取り消せます。'],
   ['star','予測','＋は新しい芽、×は枯れる草木です。今の配置で1世代進めた結果を示します。これから起きる魔物の移動や攻撃は含みません。'],
   ['normal','拡大と移動','虫眼鏡で盤面を拡大できます。拡大中はドラッグで表示位置を動かします。画面外にいる魔物の方向は赤い印で分かります。'],
   ['drop','保存','プレイ中は自動で保存されます。メニューからタイトルに戻ると、次回「つづきから」を選べます。保存できるプレイは1つです。'],
   ['tree','キーボード','1でブロック、2でひし形、3で1マスを選びます。矢印キーで移動、Enter で配置。E で抜く、Ctrl＋Z で戻す、P で予測、Space で開始・一時停止、Esc でメニューを開きます。']
  ];
  for(const [k,title,desc] of info)html+='<div class="row">'+art(k)+'<span><strong>'+title+'</strong><small>'+desc+'</small></span></div>';
 }
 dialog('book','森の図鑑',html,button('戻る','close','gold'));
}
function threat(){
 const g=game,continuous=D.continuous(g),level=D.difficulty(Math.floor(D.elapsedMs(g)/60000));
 let list=[...g.enemies,...upcoming(g)],types=[...new Set(list.map(s=>s.type))],sides=[...new Set(upcoming(g).map(e=>D.names[e.side]))];
 const next=g.mode==='survival'&&level.level===15?'最後の1分です':'次のレベルまで '+timeText(D.minuteMs-D.elapsedMs(g)%D.minuteMs,true);
 let html='<div class="hint">'+(continuous?'魔物の強さ　Lv. '+level.level+'　'+next+'<br>出現予定の魔物は直近の分だけ表示します。':'第'+g.wave+'ウェーブ　残り'+list.length+'体')+(sides.length?'<br>出現方向　'+sides.join('・'):'')+'</div>';
 for(const k of types){
   const hp=continuous?D.types[k][1]+level.hpTiers*D.hpStep(k):D.enemyHP(k,g.wave);
   html+='<div class="row">'+art(k)+'<span><strong>'+monsters[k][0]+'　'+list.filter(s=>s.type===k).length+'体</strong><small>'+monsters[k][1]+'</small></span><b>HP '+hp+'</b></div>';
 }
 dialog('threat','魔物の情報',html,button('閉じる','close','gold'));
}
