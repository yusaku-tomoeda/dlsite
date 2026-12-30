'use strict';
const Art=(()=>{
 const imgs={};
 const ready=Promise.all([...Object.keys(plantInfo),...Object.keys(monsters),'tree','spore','effects','grove','magic','joy','drop','main'].map(async name=>{
   let img=new Image();img.src='assets/'+(name==='small'?'split':name)+'.webp';
   await img.decode();imgs[name]=img;
 }));
 const surface=board.getContext('2d',{alpha:false}),floor=document.createElement('canvas');
 let ctx=surface;
 const sky=$('atmosphere'),air=sky.getContext('2d'),lens=$('lens'),lc=lens.getContext('2d');
 const tau=2*Math.PI,cos=Math.cos,sin=Math.sin,rand=Math.random;
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const ease=t=>1-(1-t)**3;
 const palette={sapling:'#9df453',thorn:'#ff404b',lily:'#ff93d0',star:'#ffdd32',cotton:'#fffae1'};
 const px=i=>i%W+.5,py=i=>Math.floor(i/W)+.5;
 const cam={x:0,y:0,span:W};
 let fx=[],particles=[],now=0,shake=0,danger=0,rainStart=-5000;
 let panX=0,panY=0,forecastData=null;
 const kicks=new Map(),pops=new Map();
 const blooms=new WeakMap(),hits=new WeakMap(),motion=new WeakMap();
 let chorus=-2000;
 const pollen=Array.from({length:92},(_,i)=>({x:rand(),y:rand(),size:rand(),phase:rand()*tau,petal:i%4===1}));
 function resize(){
   const dpr=Math.min(devicePixelRatio||1,2.5);
   sky.width=innerWidth*Math.min(dpr,1.5);sky.height=innerHeight*Math.min(dpr,1.5);
   if(game){
    const layout=document.querySelector('.layout');
    if(matchMedia('(max-aspect-ratio: 11/10)').matches){
      const css=getComputedStyle(layout);
      const h=name=>layout.querySelector(name).getBoundingClientRect().height;
      const free=layout.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)
        -h('.left')-h('aside.right')-h('.strip')-2*parseFloat(css.gap)
        -parseFloat(getComputedStyle(layout.querySelector('.middle')).rowGap);
      layout.style.setProperty('--fit',Math.floor(Math.max(140,free-2))+'px');
    }else layout.style.removeProperty('--fit');
   }
   const size=board.getBoundingClientRect().width;
   if(!size)return;
   const side=Math.ceil(clamp(size*dpr,624,1950)/W)*W;
   if(side!==board.width||!floor.width||floor.width!==side){
    board.width=board.height=floor.width=floor.height=side;
    makeFloor();
   }
 }
function makeFloor(){
  const c=floor.getContext('2d'),s=floor.width,k=s/W;
  c.fillStyle='#579752';c.fillRect(0,0,s,s);
  if(imgs.grove)c.drawImage(imgs.grove,0,0,s,s);
  c.fillStyle=prefs.simple?'#28594b':'#00453461';c.fillRect(0,0,s,s);
  for(let y=0;y<W;y++)for(let x=y%2;x<W;x+=2){
    c.fillStyle=prefs.simple?'#d4ffc21c':'#ffffab13';c.fillRect(x*k,y*k,k,k);
  }
  c.fillStyle='#103f2f50';
  for(let i=1;i<W;i++){
    c.fillRect(0,i*k,s,Math.max(1,k*.041));c.fillRect(i*k,0,Math.max(1,k*.041),s);
  }
  c.strokeStyle='#ffe39e7d';c.lineWidth=k*.12;c.strokeRect((X-1)*k,(X-1)*k,3*k,3*k);
 }
 function skyFrame(t,title){
  const w=sky.width,h=sky.height,m=Math.min(w,h);
  air.clearRect(0,0,w,h);
  if(prefs.light)return;
  for(const p of pollen){
    if(!title&&p.x>.12&&p.x<.88)continue;
    const {phase,size,petal}=p;
    const x=((p.x+t*.000026*(.25+size)+.04*sin(phase+t*.0007))%1.1-.05)*w;
    const y=(1.07-((p.y+t*.00005*(.4+size))%1.14))*h;
    const r=m*(.003+.011*size);
    air.save();
    air.translate(x,y);air.rotate(phase+t*.0013);
    air.globalAlpha=(title?.69:.29)+.19*sin(t*.003+phase);
    if(petal){
     air.scale(.25+Math.abs(cos(phase+t*.002))*.75,1);
     air.fillStyle=size>.47?'#ffbbcd':'#fff5f4';
     air.beginPath();air.moveTo(-r,0);
     air.bezierCurveTo(-r*.35,-r,r,-r*.5,r,0);
     air.bezierCurveTo(r*.24,r*.72,-r*.7,r*.54,-r,0);air.fill();
    }else{
     air.fillStyle='#fff8ac';air.shadowColor='#ffcf39';air.shadowBlur=r;
     if(size>.78){
       air.beginPath();
       for(let j=0;j<8;j++){let a=j*tau/8,d=j%2?r*.19:r;air.lineTo(cos(a)*d,sin(a)*d)}
       air.fill();
     }else{air.beginPath();air.arc(0,0,r*.38,0,tau);air.fill()}
    }
    air.restore();
  }
 }
 function image(k,x,y,size,turn=0,opacity=1,h=size){
   if(!imgs[k]||size<=0||h<=0)return;
   if(!turn&&opacity===1){ctx.drawImage(imgs[k],x-size/2,y-h/2,size,h);return}
   ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.globalAlpha=clamp(opacity,0,1);
   ctx.drawImage(imgs[k],-size/2,-h/2,size,h);ctx.restore();
 }
 // The effect textures were drawn on black, with unequal row heights.
 const boundsX=[1,417,834,1253],boundsY=[1,393,804,1205];
 function flare(id,x,y,size,theta,alpha,sy=size){
   if(!imgs.effects||alpha<=0||size<=0)return;
   const a=id%3,b=id/3|0;
   ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(1,alpha);
   ctx.translate(x,y);ctx.rotate(theta);
   ctx.drawImage(imgs.effects,boundsX[a],boundsY[b],boundsX[a+1]-boundsX[a],boundsY[b+1]-boundsY[b],-size/2,-sy/2,size,sy);ctx.restore();
 }
 function disk(x,y,r,color,sy=r){
   ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,r,sy,0,0,tau);ctx.fill();
 }
 function ring(x,y,r,color,l){
   ctx.strokeStyle=color;ctx.lineWidth=l;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.stroke();
 }
 function label(t,x,y,size,c){
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 '+(size*32)+'px Bloom,Maru,sans-serif';
   ctx.save();ctx.translate(x,y);ctx.scale(1/32,1/32);ctx.lineWidth=6;ctx.strokeStyle='#29232e';ctx.lineJoin='round';
   ctx.strokeText(t,0,0);ctx.fillStyle=c;ctx.fillText(t,0,0);ctx.restore();
 }
 function stamp(id,x,y,size,duration=430,delay=0,turn=rand()*tau){
   if(prefs.light&&id!==1&&id!==2&&id!==5)return;
   fx.push({id,x,y,size,begin:now+delay,duration,turn});
 }
 function floatText(txt,x,y,color){
   if(prefs.numbers)fx.push({txt,x,y,color,begin:now+70,duration:750});
 }
 function burst(x,y,color,n=12,v=2){
   if(prefs.light)return;
   for(let j=0;j<n&&particles.length<380;j++){
     const a=tau*j/n+rand()*.45,V=v*(.32+rand());
     particles.push({x,y,vx:cos(a)*V,vy:sin(a)*V-.8,color:j%3?color:'#fff5b3',a,begin:now,duration:400+rand()*395,r:.045+rand()*.11});
   }
 }
 function planted(g,indices,removed=false){
   if(!indices.length)return;
   const x=indices.reduce((s,i)=>s+px(i),0)/indices.length,y=indices.reduce((s,i)=>s+py(i),0)/indices.length;
   for(const i of indices)if(g.board[i])blooms.set(g.board[i],now);
   stamp(removed?7:0,x,y,indices.length===1?2.6:4.3,485);
   burst(x,y,removed?'#dfa865':'#b9ff6e',10,1.7);
   invalidate();
 }
 function rainfall(){rainStart=now;Sound.cue('rain')}
 function celebrate(success){
   if(prefs.light)return;
   if(success){
     for(let i=0;i<10;i++){
       const a=tau*i/10;
       stamp(i%2?7:0,mid+cos(a)*12,mid+sin(a)*12,6.2,880,i*53);
     }
   }
   stamp(success?3:5,mid,mid,34,1200,60);
   burst(mid,mid,success?'#ffd580':'#fa84e3',62,13);
 }
 function update(g,old){
   invalidate();
   const pushed=new Set();
   let clash=0,defeat=0,water=false;
   for(const e of g.fx){
     const {kind,from,to}=e,x=e.x+.5,y=e.y+.5;
     switch(kind){
      case 'strike':{
       clash++;
       const target=g.enemies.find(m=>m.x===e.x&&m.y===e.y);
       if(target)hits.set(target,now);
       const source=e.cells[0];
       stamp(4,x,y,3.7,280,0,Math.atan2(y-py(source),x-px(source)));
       stamp(1,x,y,3.1,310,55);
       burst(x,y,'#ffb441',8,1.8);
       floatText(e.damage,x,y-.45,'#fff693');break;
      }
      case 'impact':
       if(e.b){
        shake=now+350;danger=now+600;stamp(2,mid,mid,7);burst(x,y,'#ff7259',24,4);
        floatText('−'+e.b,x,y-1.7,'#ff8d6e');Sound.cue('hurt');
       }else if(!g.board[D.index(e.x,e.y)])burst(x,y,'#aaff70',3,1.2);
       break;
      case 'wave':
       stamp(6,x,y,6.4,550,40,0);
       fx.push({ring:true,x,y,size:e.a,begin:now,duration:480});break;
      case 'pop':
       defeat++;stamp(8,x,y,4.1,610,95,0);burst(x,y,'#ec9bff',11,2.8);break;
      case 'explosion':
       shake=now+360;stamp(2,x,y,e.a*3,670,0,0);stamp(1,x,y,7,430,80);
       burst(x,y,'#ff9034',31,4);Sound.cue('boom');break;
      case 'shock':
       shake=now+260;stamp(5,x,y,e.a*2.7,640);burst(x,y,'#acbaff',23,3.6);Sound.cue('shock');break;
      case 'push':
       kicks.set(to,{from,at:now,cell:g.board[to]});pushed.add(to);break;
      case 'reward':floatText('+'+e.a,x,y+.65,e.color);break;
      case 'sprout':stamp(0,px(to),py(to),1.85,355);break;
      case 'rain':water=true;break;
     }
   }
   if(clash)Sound.cue('hit');
   if(defeat)Sound.cue('pop');
   if(water)rainfall();
   let flowers=0,newborn=0;
   for(let i=0;i<D.N;i++){
    const c=g.board[i];
    if(c===old[i]||pushed.has(i))continue;
    if(c){
      blooms.set(c,now);
      newborn++;
      if(c.enhanced&&flowers++<5){
        stamp(7,px(i),py(i),2.5,500);
        if(flowers<3)burst(px(i),py(i),palette[c.kind],5,1.2);
      }
    }else if(old[i]&&!prefs.light)pops.set(i,{kind:D.plantKind(old[i]),at:now});
   }
   if(flowers>0)Sound.cue('flower');
   if(!prefs.light&&newborn>=10&&now-chorus>2200){
     chorus=now;
     stamp(3,mid,mid,10,820);
     burst(mid,mid,'#ffa7bf',22,4.25);
   }
 }
 function paths(g,t){
   const prep=g.phase==='prep',steps=upcoming(g);
   const seen=new Set();
   for(const s of steps){
    if(seen.has(s.side))continue;
    seen.add(s.side);
    const start=D.entryPoint(s.side),x=start.x+.5,y=start.y+.5;
    const a=Math.atan2(mid-y,mid-x),len=Math.hypot(mid-x,mid-y);
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    if(prep){
     ctx.fillStyle='#ff8f5020';ctx.fillRect(0,-1.2,len-2,2.4);
     ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len-2,0);
     ctx.lineWidth=.17;ctx.strokeStyle='#ff6844';ctx.setLineDash([.52,.38]);ctx.lineDashOffset=-t*.002;ctx.stroke();ctx.setLineDash([]);
     for(let j=1.9;j<len-2;j+=3.4){
       const at=j+sin(t*.005)*.24;
       ctx.beginPath();ctx.moveTo(at-.42,-.48);ctx.lineTo(at+.04,0);ctx.lineTo(at-.42,.48);
       ctx.lineWidth=.3;ctx.strokeStyle='#922736';ctx.stroke();ctx.lineWidth=.16;ctx.strokeStyle='#ffda8c';ctx.stroke();
     }
    }
    ctx.restore();
    const bx=clamp(x,1.45,W-1.45),by=clamp(y,1.45,W-1.45);
    disk(bx,by,1.3,'#511b45aa');ring(bx,by,1.22,'#ff836b',.12);
    flare(5,bx,by,3.8,t*.00085,.72);
    if(prep)image(s.type,bx,by+.1*sin(t*.005),2.16);
   }
 }
 function drawTree(g,t){
  const hurt=danger>now;
  disk(mid,mid,2.04,'#0b473998',1.65);
  if(!prefs.light){
   const beat=g.phase==='fight'?g.frameMs/D.generationMs:(t%1700)/1700;
   const pulse=1-Math.min(1,beat*2);
   flare(3,mid,mid,6.4+.22*sin(t*.003),t*.00042,.87);
   if(g.phase==='fight'&&g.gen%4===0){
    ctx.save();ctx.globalAlpha=.48*(1-beat);
    ring(mid,mid,2+beat*1.65,'#fff5ac',.08);
    ctx.restore();
   }
   flare(7,mid,mid-.62,4+1.6*pulse,-t*.00058,.45+.22*pulse);
  }
  if(hurt)ring(mid,mid,2.25,'#ff7872',.21);
  const sc=prefs.simple?3.12:4.25;
  image('tree',mid,mid-.27,sc,0,1,sc*(1+.016*sin(t*.003)));
  if(!prefs.light)flare(1,mid,mid+.32,1.22,t*.0007,.55+.28*sin(t*.0031));
 }
 function colony(g,t){
  for(const [i,p] of pops){
    const a=(now-p.at)/175;
    if(a>=1||g.board[i])pops.delete(i);
    else image(p.kind,px(i),py(i)+.24*a,1-a,.8*a,(1-a)*.75);
  }
  for(const [i,p] of kicks)if(now-p.at>310||g.board[i]!==p.cell)kicks.delete(i);
  for(let i=0;i<D.N;i++){
   const c=g.board[i];if(!c)continue;
   const k=D.plantKind(c);
   let x=px(i),y=py(i),sz=k==='sapling'?1.04:1.17;
   if(prefs.simple){disk(x,y,.45,palette[k]);continue}
   const kick=kicks.get(i);
   if(kick&&!prefs.light){
    const a=(now-kick.at)/310,m=ease(a);
    x=px(kick.from)*(1-m)+x*m;y=py(kick.from)*(1-m)+y*m-sin(a*Math.PI)*1.5;
    sz+=.25*sin(a*Math.PI);
   }
   let age=(now-(blooms.get(c)??-1000))/260;
   if(age<1&&!prefs.light)sz*=Math.max(.12,ease(age)+.22*sin(age*Math.PI));
   const bob=.036*sin(t*.0047+i*.6);
   disk(x,y+.32,.46,'#102d2c80',.21);
   image(k,x,y-.05+bob,sz,bob);
   if(c.damage)disk(x+.32,y-.32,.135,'#ff6b5d');
  }
  for(const sp of g.airborne){
   const p=clamp((g.gen-sp.born+g.frameMs/D.generationMs)/D.sporeGenerations,0,1);
   const a=sin(Math.PI*p),x=px(sp.from)*(1-p)+px(sp.to)*p+cos(sp.wind)*.5*a,y=py(sp.from)*(1-p)+py(sp.to)*p-a*1.35;
   disk(x,y,.29,'#fffee877');
   image('spore',x,y,.82+.22*a,sin(t*.009)*.19);
  }
 }
 function enemy(e,t){
  let x=e.x+.5,y=e.y+.5;
  const size=({boss:3.25,tank:2.18,small:1.22,fast:1.76}[e.type]||1.97);
  const phase=t*(e.type==='fast'?.016:.01)+e.x*.44+e.y*.21;
  const jump=Math.abs(sin(phase)),hit=clamp(1-(now-(hits.get(e)??-1e4))/310,0,1);
  const a=Math.atan2(mid-y,mid-x);
  const trail=motion.get(e);
  if(!prefs.light&&trail){
    const d=Math.hypot(e.x-trail.x,e.y-trail.y);
    if(d>.001&&d<1){
     const speed=e.type==='fast'?1.3:.7;
     ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.lineCap='round';
     for(let j=0;j<3;j++){
       const length=speed*(1+.34*sin(t*.019+j*2)),off=(j-1)*.33;
       ctx.strokeStyle=e.type==='fast'?'#ffc359a8':'#85235674';ctx.lineWidth=.1+j*.032;
       ctx.beginPath();ctx.moveTo(-.37,off);ctx.lineTo(-.54-length,off);ctx.stroke();
     }
     ctx.restore();
    }
  }
  if(ctx===surface)motion.set(e,{x:e.x,y:e.y});
  if(e.type==='bomb'||e.type==='shock'){
    ctx.save();ctx.setLineDash([.3,.21]);ctx.globalAlpha=.65;
    ring(x,y,e.type==='bomb'?3:4,e.type==='bomb'?'#ffaf69':'#e6b2ff',.1);ctx.restore();
  }
  disk(x,y+.47,size*(.39-jump*.065),'#170c2c88',size*.16);
  if(!prefs.light){
   const recoil=(hit>.7?-(hit-.7)*1.25:hit*.63);
   x-=cos(a)*recoil;y-=sin(a)*recoil+jump*.19;
  }
  if(e.type==='boss')flare(5,x,y,5.4,-t*.001,.8);
  if(e.type==='fast'&&e.x<mid){ctx.save();ctx.translate(2*x,0);ctx.scale(-1,1)}
  image(e.type,x,y-.15,size,cos(phase)*.081,1,size*(.91+jump*.12));
  if(e.type==='fast'&&e.x<mid)ctx.restore();
  if(hit>0&&!prefs.light)flare(1,x,y,1.9*hit,a,hit*.75);
  const width=size*.94,top=Math.max(.09,y-size*.55-.55);
  ctx.fillStyle='#3e162f';ctx.fillRect(x-width/2,top,width,.31);
  ctx.fillStyle=e.type==='boss'?'#ffb132':'#ff5964';ctx.fillRect(x-width/2+.055,top+.055,(width-.11)*clamp(e.hp/e.max,0,1),.2);
 }

 function spellFX(t){
   fx=fx.filter(f=>now<f.begin+f.duration);
   for(const f of fx){
    const p=(now-f.begin)/f.duration;if(p<0)continue;
    const m=ease(p);
    if(f.txt!==undefined){
      ctx.save();ctx.globalAlpha=Math.min(1,3*(1-p));
      label(f.txt,clamp(f.x,1.1,W-1.1),Math.max(.8,f.y-1.75*m),1.07+.28*sin(p*Math.PI),f.color);ctx.restore();
    }else if(f.ring){
     ctx.save();ctx.globalAlpha=1-p;ring(f.x,f.y,f.size*m,'#fff5a1',.15*(1-p));ctx.restore();
    }else{
     const r=f.size*(.15+.85*m),spin=f.id===4?1.6*(p-.5):f.id===5?p*1.4:0;
     flare(f.id,f.x,f.y,r,f.turn+spin,Math.min(1,(1-p)*1.25)*(prefs.light?.48:.94));
    }
   }
   particles=particles.filter(p=>now<p.begin+p.duration);
   ctx.save();
   for(const p of particles){
    const u=(now-p.begin)/p.duration;
    const x=p.x+p.vx*ease(u),y=p.y+p.vy*ease(u)+2.4*u*u;
    ctx.globalAlpha=1-u*u;
    ctx.save();ctx.translate(x,y);ctx.rotate(p.a+u*7);
    disk(0,0,p.r*(1-u*.6),p.color,p.r*2.1);ctx.restore();
   }
   ctx.restore();
   if(now<danger){
    const edge=ctx.createRadialGradient(mid,mid,8,mid,mid,24);edge.addColorStop(0,'#ff3b3900');edge.addColorStop(1,'#ff3b39b8');
    ctx.save();ctx.globalAlpha=(danger-now)/600;ctx.fillStyle=edge;ctx.fillRect(0,0,W,W);ctx.restore();
   }
   let elapsed=now-rainStart;
   if(elapsed>=0&&elapsed<1900){
    ctx.save();
    ctx.globalAlpha=Math.min(1,elapsed/300,(1900-elapsed)/500);
    ctx.fillStyle='#06357538';ctx.fillRect(0,0,W,W);
    if(!prefs.light){
     ctx.strokeStyle='#cfffffaa';ctx.lineWidth=.062;ctx.beginPath();
     for(let i=0;i<125;i++){
      const x=(i*9.61-elapsed*.006+2*W)%W,y=(i*3.72+elapsed*(.042+i%5*.005))%(W+2);
      ctx.moveTo(x,y);ctx.lineTo(x+.17,y-1.3);
     }
     ctx.stroke();
     for(let i=0;i<14;i++){
      const p=(elapsed+i*81)%675/675;
      flare(6,(i*12.11+4)%W,(i*6.18+3)%W,2.6*p,0,(1-p)*.87,1.36*p);
     }
    }
    ctx.restore();
   }
 }
 function invalidate(){forecastData=null}
 function box(i,c,edge,dashed=false){
   const x=px(i)-.47,y=py(i)-.47;
   ctx.fillStyle=c;ctx.fillRect(x,y,.94,.94);ctx.strokeStyle=edge;ctx.lineWidth=.09;
   if(dashed)ctx.setLineDash([.28,.15]);
   ctx.strokeRect(x,y,.94,.94);ctx.setLineDash([]);
 }
 function overlay(g,t){
   if(!['prep','fight'].includes(g.phase)||transition)return;
   let p=null;
   if(hover)p=D.plan(g,hover.x,hover.y,erase,shape);
   if(g.phase==='prep'&&g.wave===1&&!transition){
     ctx.save();ctx.lineDashOffset=-t*.0025;ctx.lineWidth=.125;ctx.setLineDash([.46,.23]);ctx.strokeStyle='#fffbb1';
     for(const [x,y] of suggestions(g)){
       ctx.fillStyle='#fff97c40';ctx.fillRect(x,y,2,2);ctx.strokeRect(x,y,2,2);
     }
     ctx.restore();
   }
   if(predict||p&&!p.error&&g.phase==='prep'){
     const key=p&&!p.error?p.indices.join():null;
     if(!forecastData||key!==forecastData.key)forecastData={key,...forecast(g,p)};
     for(const i of forecastData.births){
       box(i,'#52eaff80','#d2ffff');label('+',px(i),py(i),.89,'#adffff');
     }
     for(const i of forecastData.losses){
       box(i,'#e23b495e','#ffa498');label('×',px(i),py(i),.87,'#ffb396');
     }
   }
   if(!p)return;
   const cells=p.indices||D.footprint(hover.x,hover.y,erase,shape);
   for(const i of cells){
     const bad=p.error||erase;
     if(!bad)image('sapling',px(i),py(i),.92,0,.86);
     box(i,bad?'#ff4a5275':'#c5ff8838',bad?'#ff9a87':'#ffffb9');
   }
 }
 function offscreen(g){
   if(cam.span===W)return;
   const m=cam.span/2,cx=cam.x+m,cy=cam.y+m;
   const seen=new Set();
   const objects=[...g.enemies];
   if(g.phase==='prep')for(const s of upcoming(g))if(!seen.has(s.side)){
     seen.add(s.side);objects.push(D.entryPoint(s.side));
   }
   for(const e of objects){
     const dx=e.x+.5-cx,dy=e.y+.5-cy,d=Math.max(Math.abs(dx),Math.abs(dy));
     if(d<m)continue;
     ctx.save();ctx.translate(cx+dx/d*(m-.54),cy+dy/d*(m-.54));ctx.rotate(Math.atan2(dy,dx));
     ctx.fillStyle='#ff6d56';ctx.strokeStyle='#fffbaf';ctx.lineWidth=.09;
     ctx.beginPath();ctx.moveTo(.4,0);ctx.lineTo(-.24,.29);ctx.lineTo(-.24,-.29);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
   }
 }
 function scene(g,t){
   ctx.fillStyle='#224d3b';ctx.fillRect(-1,-1,W+2,W+2);ctx.drawImage(floor,0,0,W,W);
   const chapter=D.continuous(g)?Math.floor(D.elapsedMs(g)/60000)+1:g.wave;
   if(!prefs.simple&&chapter>=6){
     ctx.fillStyle=chapter<11?'#be4c3047':'#1524618c';ctx.fillRect(0,0,W,W);
   }
   paths(g,t);drawTree(g,t);colony(g,t);
   for(const e of g.enemies)enemy(e,t);
   spellFX(t);overlay(g,t);
 }
 function render(g,ms){
   now+=ms;
   const t=prefs.light?0:now;
   const s=board.width/cam.span;
   let amp=prefs.shake&&!prefs.light?Math.max(0,(shake-now)/360)*.25:0;
   panX=amp*sin(now*.091);panY=amp*cos(now*.072);
   ctx.setTransform(s,0,0,s,(panX-cam.x)*s,(panY-cam.y)*s);
   scene(g,t);offscreen(g);
   if(gesture?.lens&&hover){
     const d=lens.clientWidth;
     lens.style.left=clamp(gesture.cx-d/2,4,innerWidth-d-12)+'px';
     lens.style.top=(gesture.cy>d+65?gesture.cy-d-57:Math.min(innerHeight-d-12,gesture.cy+58))+'px';
     const scale=380/5.4;
     lc.fillStyle='#092c2d';lc.fillRect(0,0,380,380);
     // Render the same scene into the lens at native resolution.
     lc.save();
     lc.setTransform(scale,0,0,scale,190-(hover.x+.5)*scale,190-(hover.y+.5)*scale);
     ctx=lc;
     try{scene(g,t)}finally{ctx=surface;lc.restore()}
     lc.strokeStyle='#ffe96c';lc.lineWidth=5;lc.strokeRect(155,155,70,70);
   }
 }
 function pan(x,y){
   cam.x=clamp(x,0,W-cam.span);cam.y=clamp(y,0,W-cam.span);
 }
 function zoom(focus){
   const c=cam.span===W?17:W;
   const mx=focus?.x??mid,my=focus?.y??mid;
   cam.span=c;pan(mx-c/2,my-c/2);
   $('zoom').innerHTML=icon(c===W?'zoom':'minus');
   $('zoom').setAttribute('aria-label',c===W?'盤面を拡大':'盤面全体を表示');
   invalidate();
 }
 function reset(){
   if(cam.span!==W)zoom();
   fx=[];pops.clear();kicks.clear();particles=[];shake=danger=0;rainStart=-5000;invalidate();
 }
 ready.then(()=>{resize();makeFloor()}).catch(()=>toast('イラストの読み込みに失敗しました。もう一度起動してください。'));
 return {ready,resize,makeFloor,render,skyFrame,pan,cam,zoom,planted,reset,invalidate,update,rainfall,celebrate};
})();

