'use strict';
const fs=require('node:fs'),path=require('node:path');
const asar=require('@electron/asar'),re=require('resedit'),manifest=require('../package.json');
const names=require('./names.cjs');
async function build(){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Use a Windows x64 host');
 fs.mkdirSync('.cache',{recursive:true});
 const out=path.resolve('output',names.title);
 const base=path.dirname(require('electron'));
 fs.mkdirSync(out,{recursive:true});
 for(const f of fs.readdirSync(base)){
   if(f==='resources'||f==='electron.exe'||f==='version')continue;
   fs.cpSync(path.join(base,f),path.join(out,f),{recursive:true});
 }
 const stage=fs.mkdtempSync(path.resolve('.cache','win-'));
 fs.cpSync('game',path.join(stage,'game'),{recursive:true});
 fs.copyFileSync('desktop.cjs',path.join(stage,'desktop.cjs'));
 const {name,productName,version,main}=manifest;
 fs.writeFileSync(path.join(stage,'package.json'),JSON.stringify({name,productName,version,main}));
 fs.mkdirSync(path.join(out,'resources'),{recursive:true});
 const dest=path.join(out,'resources','app.asar');
 await asar.createPackage(stage,dest);
 const exe=re.NtExecutable.from(fs.readFileSync(path.join(base,'electron.exe')),{ignoreCert:true});
 const res=re.NtExecutableResource.from(exe);
 const icons=re.Data.IconFile.from(fs.readFileSync(names.icon));
 for(const group of re.Resource.IconGroupEntry.fromEntries(res.entries)){
   re.Resource.IconGroupEntry.replaceIconsForResource(res.entries,group.id,group.lang,icons.icons.map(i=>i.data));
 }
 // Replace Electron's version resource so Windows displays the Japanese product information.
 const index=res.entries.findIndex(entry=>entry.type===16&&entry.id===1);
 if(index<0)throw Error('Missing Windows version resource');
 const [v]=re.Resource.VersionInfo.fromEntries([res.entries[index]]);
 const ja={lang:1041,codepage:1200};
 for(const locale of v.getAllLanguagesForStringValues())v.removeAllStringValues(locale);
 v.lang=ja.lang;
 v.setFileVersion(version+'.0',ja.lang);
 v.setProductVersion(version+'.0',ja.lang);
 v.setStringValues(ja,{
   CompanyName:manifest.author,ProductName:productName,ProductVersion:version,
   FileDescription:productName+'（Windows x64版）',FileVersion:version,
   OriginalFilename:names.exe,InternalName:names.title,
   Comments:manifest.description,LegalCopyright:'© '+manifest.author
 });
 res.entries[index]=v.generateResource();
 res.outputResource(exe);
 fs.writeFileSync(path.join(out,names.exe),Buffer.from(exe.generate()));
 fs.copyFileSync('game/assets/OFL.txt',path.join(out,'OFL.txt'));
 fs.copyFileSync('PLAY.txt',path.join(out,'PLAY.txt'));
 console.log('Windows x64',out,'files in app.asar',asar.listPackage(dest).length);
}
build().catch(e=>{console.error(e);process.exitCode=1});
