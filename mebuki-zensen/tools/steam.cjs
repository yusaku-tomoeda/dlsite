'use strict';
// Generate SteamPipe configuration only. Never invokes SteamCMD.
const path=require('node:path'),fs=require('node:fs'),{version}=require('../package.json');
const names=require('./names.cjs');
const out=path.resolve('output','SteamPipe');
const [app,depot]=process.argv.slice(2);
const template=app==null&&depot==null;
if(!template&&![app,depot].every(id=>/^[1-9][0-9]{0,9}$/.test(id)&&+id<=4294967295)){
 throw Error('Pass the numeric App ID and Windows Depot ID, or omit both for a template.');
}
const root=path.resolve('output',names.title);
for(const name of [names.exe,'resources/app.asar','PLAY.txt','LICENSE','LICENSES.chromium.html']){
 if(!fs.existsSync(path.join(root,name)))throw Error('Build Windows first. Missing '+name);
}
const fileNames=fs.readdirSync(root,{recursive:true}).filter(p=>fs.statSync(path.join(root,p)).isFile()).sort();
const unexpected=fileNames.filter(f=>/(?:^|[\\/])(?:\.cache|node_modules|qa-password|\.git)|\.(?:apk|aab|jks|p12|pfx|pem|zip|key)$/i.test(f));
if(unexpected.length)throw Error('Review Windows folder: '+unexpected.join(', '));
fs.mkdirSync(out,{recursive:true});
const vdf=[
 '"AppBuild"','{','    "AppID" "'+(app||'YOUR_APP_ID')+'"',
 '    "Desc" "'+require('../package.json').productName+' Windows '+version+'"',
 '    "Preview" "1"',
 '    "ContentRoot" "..\\'+names.title+'"',
 '    "BuildOutput" "..\\..\\.cache\\steam-output"',
 '    "Depots"','    {','        "'+(depot||'YOUR_DEPOT_ID')+'"','        {',
 '            "FileMapping"','            {','                "LocalPath" "*"',
 '                "DepotPath" "."','                "Recursive" "1"',
 '            }','        }','    }','}',''
].join('\r\n');
const file=template?'windows-preview.vdf.template':'windows-preview.vdf';
fs.writeFileSync(path.join(out,file),vdf);
fs.writeFileSync(path.join(out,'windows-content.txt'),fileNames.join('\r\n')+'\r\n');
console.log('Created local SteamPipe',file,'for',fileNames.length,'files. Launch target:',names.exe);
