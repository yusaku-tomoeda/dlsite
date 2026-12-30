// Pack approved source illustrations. Work at the original alpha resolution.
const sharp=require('sharp'),fs=require('node:fs')
const out='game/assets/'
const names='sapling star thorn cotton lily tree drop spore normal fast tank split eater shock bomb boss'.split(' ')
async function pack(){
 fs.mkdirSync(out,{recursive:true});
 for(const [dest,variant] of Object.entries({rounded:'japanese-800',latin:'latin-800',text:'japanese-500'})){
   fs.copyFileSync('node_modules/@fontsource/m-plus-rounded-1c/files/m-plus-rounded-1c-'+variant+'-normal.woff2',out+dest+'.woff2');
 }
 fs.copyFileSync('node_modules/@fontsource/m-plus-rounded-1c/LICENSE',out+'OFL.txt');
 const input='art/cast.png'
 const ys=[0,313,620,893,1254]
 const xs=[[0,320,632,927,1254],[0,314,640,910,1254],[0,331,622,922,1254],[0,318,618,896,1254]]
 const layers=[]
 for(let i=0;i<16;i++){
   const col=i%4,row=i>>2,x=xs[row],left=x[col],top=ys[row]
   const tile=await sharp(input).extract({left,top,width:x[col+1]-left,height:ys[row+1]-top}).png().toBuffer()
   const {data,info}=await sharp(tile).ensureAlpha().raw().toBuffer({resolveWithObject:true})
   let x0=info.width,x1=0,y0=info.height,y1=0
   for(let j=0;j<data.length;j+=4){
     const q=j/4,u=q%info.width,v=Math.floor(q/info.width)
     if(data[j+3]<16)data[j+3]=0
     if(data[j+3]>95){
       x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)
     }
   }
   if(!x0||!y0||x1===info.width-1||y1===info.height-1)throw Error(names[i]+' touches slice boundary')
   const unit=sharp(data,{raw:info}).extract({left:x0-1,top:y0-1,width:x1-x0+3,height:y1-y0+3})
   const file=out+names[i]+'.webp'
   await unit.resize(256,256,{fit:'contain',background:'#0000'}).webp({quality:96,alphaQuality:100}).toFile(file)
   layers.push({input:file,top:row*400+72,left:col*400+72})
 }
 const rgba=await sharp({create:{width:1600,height:1600,channels:4,background:'#0000'}}).composite(layers).raw().toBuffer()
 for(let j=3;j<rgba.length;j+=4)if(rgba[j]<28)rgba[j]=0
 await sharp(rgba,{raw:{width:1600,height:1600,channels:4}}).png().toFile('art/atlas.png')
 for(const [name,width] of Object.entries({logo:1400,valley:1800,dawn:1800,forest:1800,grove:1254,main:1200,magic:1000,joy:760,effects:1254})){
  if(fs.existsSync('art/'+name+'.png'))await sharp('art/'+name+'.png').resize({width,withoutEnlargement:true}).webp({quality:94,alphaQuality:100}).toFile(out+name+'.webp')
 }
}
pack().catch(e=>{console.error(e);process.exitCode=1})
