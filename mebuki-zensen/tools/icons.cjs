const sharp=require('sharp'),fs=require('node:fs');
async function icons(){
 const bg='#0e5147',icon='game/assets/sapling.webp';
 const layer=await sharp(icon).resize(428).png().toBuffer();
 await sharp({create:{width:512,height:512,channels:3,background:bg}})
  .composite([{input:layer,gravity:'centre'}]).removeAlpha().png().toFile('game/icon.png');
 const sizes=[16,24,32,48,64,128,256],dir=Buffer.alloc(6+16*sizes.length);
 dir.writeUInt16LE(1,2);dir.writeUInt16LE(sizes.length,4);
 let offset=dir.length;const parts=[dir];
 for(const [idx,s] of sizes.entries()){
   const png=await sharp(icon).resize(s).png().toBuffer();
   const a=6+idx*16;dir[a]=dir[a+1]=s%256;
   dir.writeUInt16LE(1,a+4);dir.writeUInt16LE(32,a+6);dir.writeUInt32LE(png.length,a+8);
   dir.writeUInt32LE(offset,a+12);offset+=png.length;parts.push(png);
 }
 fs.writeFileSync(require('./names.cjs').icon,Buffer.concat(parts));
}
icons().catch(e=>{console.error(e);process.exitCode=1})
