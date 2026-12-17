// No browser or external packages needed. The real Android gesture still requires device testing.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
class Node {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.events={};this.attributes={};this.style={setProperty(){}};this.classList={toggle(){},add(){}};this.ownerDocument=documentMock;this.isConnected=true;this.value='';}
  appendChild(n){this.children.push(n);return n;}
  append(n){this.appendChild(n);}
  replaceChildren(){this.children=[];}
  empty(){this.replaceChildren();}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,f){this.events[k]=f;}
  focus(){}
  get textContent(){return this._text||'';}
  set textContent(t){this._text=t;}
  querySelector(sel){return this.children.find(n=>'.'+n.className===sel)||null;}
}
const documentMock={createElement:t=>new Node(t),body:null};documentMock.body=new Node();
const folder=(path,parent)=>Object.assign(new TFolder(),{path,name:path.split('/').pop(),parent,children:[]});
class TFolder{} class TFile{}
class Plugin{} class ItemView{constructor(leaf){this.leaf=leaf;this.app=leaf.app;this.contentEl=new Node();}}
class Modal{constructor(app){this.app=app;this.contentEl=new Node();}open(){this.onOpen();return this;}close(){this.onClose?.();this.closed=true;}}
class Notice{constructor(message){notices.push(message);}}
class Setting{setName(){return this;}addToggle(){return this;}addDropdown(){return this;}}
const notices=[];const fakeObsidian={Plugin,ItemView,Modal,Notice,Setting,TFolder,TFile,PluginSettingTab:class{},Platform:{isMobile:true},setIcon(){}};
const sandbox={require:n=>{assert.equal(n,'obsidian');return fakeObsidian;},module:{exports:{}},console,document:documentMock};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../main.js'),'utf8')+'\nmodule.exports.testing={AtlasView,FolderModal,FolderCreateModal,FolderMoveModal,TrashModal,NoteActions,createTextFile,importFile,fileTitle,fileIcon,DEFAULTS,validName};',sandbox);
const {AtlasView,FolderModal,FolderCreateModal,FolderMoveModal,TrashModal,NoteActions,createTextFile,importFile,fileTitle,fileIcon,DEFAULTS,validName}=sandbox.module.exports.testing;
const root=folder('/',null),a=folder('A',root),b=folder('A/B',a),c=folder('C',root);root.children=[a,c];a.children=[b];const folders=[root,a,b,c];const pdf=Object.assign(new TFile(),{path:'A/report.pdf',name:'report.pdf',basename:'report',extension:'pdf',parent:a,stat:{mtime:1,ctime:1}});a.children.push(pdf);const files=[pdf];
const operations=[];const app={vault:{getRoot:()=>root,getAbstractFileByPath:p=>[...folders,...files].find(f=>f.path===p),getAllLoadedFiles:()=>[...folders,...files],getFiles:()=>files,create:async(p,data)=>{operations.push(['create-text',p,data]);return p;},createBinary:async(p,data)=>{operations.push(['create-binary',p,data.byteLength]);return p;},createFolder:async p=>operations.push(['create',p]),trash:async(f,system)=>operations.push(['trash',f.path,system])},fileManager:{renameFile:async(f,p)=>operations.push(['rename',f.path,p])}};
const plugin={settings:{...DEFAULTS},save:async()=>{},refresh(){},openHome:async(...args)=>operations.push(['openHome',...args])};
const leaf={app,history:{backHistory:[],async back(){const previous=this.backHistory.pop();if(previous)await view.setState(previous,{});}},async setViewState(request){const previous=JSON.parse(JSON.stringify(view.getState()));const result={};await view.setState(request.state,result);if(result.history)this.history.backHistory.push(previous);}};
const view=new AtlasView(leaf,plugin);view.render=()=>{};
const find=(n,p)=>p(n)?n:n.children.map(c=>find(c,p)).find(Boolean);
const action=(m,label)=>find(m.contentEl,n=>n.attributes['aria-label']===label);
(async()=>{
  await view.go('files','A');assert.equal(view.folder,'A');assert.equal(leaf.history.backHistory.length,1);
  await view.go('files','A/B');assert.equal(view.trail.length,2);
  await leaf.history.back();assert.equal(view.folder,'A');
  await view.back();assert.equal(view.mode,'home');assert.equal(view.trail.length,0);
  await view.go('favorites');await leaf.history.back();assert.equal(view.mode,'home');
  const state=JSON.parse(JSON.stringify(view.getState()));assert.equal(state.mode,'home');
  for(const invalid of ['', '.', '..', '../x', 'a/b','a\\b','.hidden'])assert.ok(!validName(invalid),invalid);
  assert.ok(validName('New folder'));
  const rename=new FolderModal(app,plugin,a).open();action(rename,'Folder name').value='Renamed';await action(rename,'Rename folder').events.click();assert.deepEqual(operations.pop(),['rename','A','Renamed']);
  const create=new FolderCreateModal(app,plugin,a).open();action(create,'Folder name').value='Child';await action(create,'Create folder').events.click();assert.deepEqual(operations.pop(),['openHome','files','A/Child']);assert.deepEqual(operations.pop(),['create','A/Child']);
  const move=new FolderMoveModal(app,plugin,a).open();const select=action(move,'Destination folder');assert.ok(!select.children.some(x=>x.value==='A/B'||x.value==='A'));select.value='C';await action(move,'Move').events.click();assert.deepEqual(operations.pop(),['rename','A','C/A']);
  const cancel=new TrashModal(app,plugin,b).open();action(cancel,'Cancel').events.click();assert.equal(operations.length,0);
  const confirm=new TrashModal(app,plugin,b).open();await action(confirm,'Move to trash').events.click();assert.deepEqual(operations.pop(),['trash','A/B',false]);
  const prohibited=new TrashModal(app,plugin,root).open();await action(prohibited,'Move to trash').events.click();assert.equal(operations.length,0);
  assert.equal(fileTitle(pdf),'report.pdf');assert.equal(fileIcon(pdf),'file-text');
  await createTextFile(app.vault,'A','Board','canvas','');assert.deepEqual(operations.pop(),['create-text','A/Board.canvas','{"nodes":[],"edges":[]}\n']);
  await createTextFile(app.vault,'','Script.py','custom','py');assert.deepEqual(operations.pop(),['create-text','Script.py','']);
  await assert.rejects(createTextFile(app.vault,'A','report','custom','pdf'),/already exists/);
  await assert.rejects(createTextFile(app.vault,'../','foo','md',''),/destination/);
  await importFile(app.vault,'A',{name:'image.png',arrayBuffer:async()=>new ArrayBuffer(8)});assert.deepEqual(operations.pop(),['create-binary','A/image.png',8]);
  await assert.rejects(importFile(app.vault,'A',{name:'report.pdf'}),/already exists/);
  const renameFile=new NoteActions(app,plugin,pdf).open();action(renameFile,'New file name').value='Updated';await action(renameFile,'Rename file').events.click();assert.deepEqual(operations.pop(),['rename','A/report.pdf','A/Updated.pdf']);
  const confirmFile=new NoteActions(app,plugin,pdf).open();await action(confirmFile,'Move to trash').events.click();assert.equal(operations.length,0);
  plugin.settings.confirmFileTrash=false;const direct=new NoteActions(app,plugin,pdf).open();await action(direct,'Move to trash').events.click();assert.deepEqual(operations.pop(),['trash','A/report.pdf',false]);
  const render=new AtlasView(leaf,plugin);render.render();assert.ok(find(render.contentEl,n=>n.textContent==='All files (1)'));assert.ok(find(render.contentEl,n=>n.textContent==='report.pdf'));render.mode='files';render.folder='A';render.render();assert.ok(find(render.contentEl,n=>n.textContent==='report.pdf'));
  console.log('PASS: file listing, creation, import, rename, optional confirmation; native-style history, UI back, folder name validation, rename, move, create, confirm/cancel trash, root protection');
})().catch(e=>{console.error(e);process.exitCode=1;});
