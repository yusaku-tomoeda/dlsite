'use strict';
// Prefer an allow-list. Neither profiles, signing keys, downloaded tools nor
// source illustrations belong in the player archive.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const names=require('./names.cjs');
const {isUtf8}=require('node:buffer');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
if(process.platform!=='win32')throw Error('Use the Windows packaging host with tar.exe');
const root=process.cwd(),out=path.resolve('output');
const files=(base,cwd=root)=>fs.readdirSync(path.join(cwd,base),{recursive:true})
 .map(f=>path.posix.join(base,f.replaceAll('\\','/')))
 .filter(f=>fs.lstatSync(path.join(cwd,f)).isFile());
function pack(name,cwd,paths){
 const zip=path.join(out,name);
 const run=args=>execFileSync('tar.exe',args,{cwd,windowsHide:true,maxBuffer:32*1024*1024});
 const list=paths.toSorted();
 const forbidden=/(?:^|\/)(?:\.cache|node_modules|xcuserdata|build|\.gradle|\.git|\.idea|local\.properties|keystore\.properties|qa-password|\.env|test\/results)(?:$|\/)|\.(?:jks|p12|keystore|pem|mobileprovision|pfx|key)$/i;
 assert.ok(!list.some(f=>forbidden.test(f)||f.startsWith('/')||f.includes('..')),'Unexpected private or local file');
 run(['-a','-cf',zip,'--options','zip:hdrcharset=UTF-8',...list]);
 // Windows tar may print its listing in CP932 even for a UTF-8 archive.
 const listing=run(['-tf',zip]);
 const archive=new TextDecoder(isUtf8(listing)?'utf-8':'shift_jis').decode(listing).trim().split(/\r?\n/).sort();
 assert.deepEqual(archive,list);
 for(const f of list.filter(f=>/\/app\.asar$|(^|\/)index\.html$|(^|\/)engine\.js$|01-defense\.png$/.test(f))){
   assert.ok(fs.readFileSync(path.join(cwd,f)).equals(run(['-xOf',zip,f])),'Archive content mismatch '+f);
 }
 console.log(name,archive.length,'items',fs.statSync(zip).size,'bytes');
}
const src=['.gitignore','package.json','package-lock.json','desktop.cjs','README.md','PLAY.txt','BUILD.md','RELEASE.md',
 ...files('art').filter(f=>f!=='art/doctor.json'&&/\.(?:txt|png|ico|md|json)$/i.test(f)),
 ...files('game'),
 ...files('tools').filter(f=>/\.cjs$/.test(f)),...fs.readdirSync('test').filter(f=>f.endsWith('.cjs')).map(f=>'test/'+f)];
pack(names.player,out,files(names.title,out));
pack(names.store,out,files('Store/Windows',out).filter(f=>f.endsWith('.png')));
pack(names.source,root,src);
const artifacts=[names.player,names.source,names.store,names.preview,path.posix.join(names.title,names.exe)];
const lines=artifacts.map(file=>{
 return crypto.createHash('sha256').update(fs.readFileSync(path.join(out,file))).digest('hex')+'  '+file;
});
fs.writeFileSync(path.join(out,'SHA256SUMS.txt'),lines.join('\n')+'\n');
console.log('Checksums saved for',artifacts.length,'deliverables.');
