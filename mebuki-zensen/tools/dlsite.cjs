'use strict';
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve('output','DLsite',require('../package.json').version);
const file=name=>path.join(out,name);
async function build(){
 if(process.argv.includes('--copy-only'))return writeCopy();
 await require('./dlsite-images.cjs').build();
 await require('./trailer.cjs').build();
 writeCopy();
}
function writeCopy(){
 fs.mkdirSync(out,{recursive:true});
 const draft=fs.readFileSync('RELEASE.md','utf8').split('## 掲載文案')[1].split('## 配布物の使い分け')[0];
 const [short,body]=draft.split('### 短い紹介文')[1].split('### 詳しい紹介文');
 const write=(name,text)=>fs.writeFileSync(file(name),text.trim().replace(/\r?\n/g,'\r\n')+'\r\n');
 write('短い紹介文.txt',short);
 write('作品紹介.txt',body.replace(/^### (.+)$/gm,'【$1】').replace(/\*\*(.+)\*\*/g,'【$1】').replace(/^- /gm,'・'));
 console.log(out);
}
build().catch(err=>{console.error(err);process.exitCode=1});
