// Record the actual packaged source files. No generation requests are made here.
const fs=require('node:fs'),crypto=require('node:crypto'),sharp=require('sharp');
async function manifest(){
 const assets=[];
 for(const file of fs.readdirSync('art').filter(f=>f.endsWith('.txt')).sort()){
  const artifact=file.slice(0,-4)+'.png',bytes=fs.readFileSync('art/'+artifact);
  const {width,height,hasAlpha}=await sharp(bytes).metadata();
  assets.push({artifact,prompt:file,art_source:'host_image',route:'image_gen',model:null,estimateUsd:null,width,height,hasAlpha,
   sha256:crypto.createHash('sha256').update(bytes).digest('hex')});
 }
 const meta={title:require('../package.json').productName,assets,atlas:{file:'atlas.png',columns:4,rows:4,tileSize:[400,400],source:'cast.png',qualityReport:'qa/sheet-qc.json'},
  animation:{system:'Canvas 2D and CSS timed by game events',source:'../game/render.js',videoModel:null},
  sound:{system:'Web Audio',source:'../game/audio.js'}};
 fs.writeFileSync('art/manifest.json',JSON.stringify(meta,null,2)+'\n');
 console.log(assets.length,'illustrations inventoried');
}
manifest().catch(e=>{console.error(e);process.exitCode=1});
