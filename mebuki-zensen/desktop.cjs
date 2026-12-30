'use strict';
const {app,BrowserWindow,Menu,session}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
// Keep existing installs on their original localStorage profile after the title change.
const previousProfile=path.join(app.getPath('appData'),'芽吹きの守り手');
if(!app.commandLine.hasSwitch('user-data-dir')&&require('node:fs').existsSync(previousProfile)){
 app.setPath('userData',previousProfile);
 app.setPath('sessionData',previousProfile);
}
const page=path.join(__dirname,'game','index.html');
let win;
function open(){
 Menu.setApplicationMenu(null);
 win=new BrowserWindow({
  width:1440,height:900,minWidth:800,minHeight:540,useContentSize:true,
  title:app.getName(),backgroundColor:'#0d3834',show:false,
  icon:path.join(__dirname,'game','icon.png'),
  webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,devTools:!app.isPackaged}
 });
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(event,url)=>{if(url!==pathToFileURL(page).href)event.preventDefault()});
 win.once('ready-to-show',()=>win.show());
 win.on('closed',()=>{win=null});
 win.loadFile(page);
}
if(!app.requestSingleInstanceLock()){app.quit()}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
 app.whenReady().then(()=>{
  session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(p==='fullscreen'));
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']},(_,cb)=>cb({cancel:true}));
  open();
  app.on('activate',()=>{if(!win)open()});
 });
 app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
}
