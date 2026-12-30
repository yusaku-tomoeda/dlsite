'use strict';
// Check the packaged Windows application against the source files.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const asar=require('@electron/asar'),sharp=require('sharp');
const {NtExecutable,NtExecutableResource,Resource}=require('resedit');
const out=path.resolve('output');
const names=require('../tools/names.cjs');
const dir=path.join(out,names.title);
const win=path.join(dir,'resources/app.asar');
const files=fs.readdirSync('game',{recursive:true}).filter(f=>fs.statSync(path.join('game',f)).isFile());
function payload(){
 const {author,description,productName,version,name,main}=require('../package.json');
 assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith('.exe')),[names.exe]);
 const exe=NtExecutable.from(fs.readFileSync(path.join(dir,names.exe)));
 const versions=Resource.VersionInfo.fromEntries(NtExecutableResource.from(exe).entries);
 assert.ok(author&&description,'Missing studio name or game description');
 assert.equal(versions.length,1);
 const ja={lang:1041,codepage:1200};
 assert.equal(versions[0].lang,ja.lang);
 assert.deepEqual(versions[0].getAvailableLanguages(),[ja]);
 const info=versions[0].getStringValues(ja);
 assert.equal(info.CompanyName,author);
 assert.equal(info.ProductName,productName);
 assert.equal(info.ProductVersion,version);
 assert.equal(info.FileVersion,version);
 assert.equal(info.OriginalFilename,names.exe);
 assert.equal(info.InternalName,names.title);
 assert.equal(info.FileDescription,productName+'（Windows x64版）');
 assert.equal(info.Comments,description);
 assert.equal(info.LegalCopyright,'© '+author);
 const guide=fs.readFileSync(path.join(dir,'PLAY.txt'),'utf8');
 assert.equal(guide,fs.readFileSync('PLAY.txt','utf8'));
 assert.ok(guide.includes(names.exe));
 assert.ok(guide.includes(author));
 const listing=fs.readFileSync('RELEASE.md','utf8').split('## 配布物の使い分け')[0];
 for(const text of [guide,listing]){
   assert.ok(text.includes('SmartScreen')&&text.includes('コード署名を付けていません'));
 }
 const expected=['desktop.cjs','package.json',...files.map(f=>path.join('game',f))];
 const actual=asar.listPackage(win).map(f=>f.slice(1)).filter(f=>!asar.statFile(win,f).files);
 assert.deepEqual(actual.sort(),expected.sort());
 for(const f of files){
   const source=fs.readFileSync(path.join('game',f));
   assert.ok(asar.extractFile(win,path.join('game',f)).equals(source),'ASAR '+f);
 }
 assert.ok(asar.extractFile(win,'desktop.cjs').equals(fs.readFileSync('desktop.cjs')));
 assert.deepEqual(JSON.parse(asar.extractFile(win,'package.json')),{name,productName,version,main});
 console.log('Windows ASAR checked against',files.length,'game files.');
}
async function main(){
 payload();
 const root=path.join(out,'Store','Windows');
 if(!fs.existsSync(root))return;
 const shots=fs.readdirSync(root).filter(f=>f.endsWith('.png'));
 assert.equal(shots.length,6);
 for(const f of shots){
   const m=await sharp(path.join(root,f)).metadata();
   assert.deepEqual([m.width,m.height],[1920,1080],f);
 }
 console.log(shots.length,'Windows screenshots checked.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
