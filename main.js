const { Plugin, ItemView, PluginSettingTab, Setting, Modal, Notice, TFolder, TFile, Platform, setIcon } = require('obsidian');
const VIEW = 'atlas-home-view';
const DEFAULTS = { startup: true, floatingHome: true, previews: true, favorites: [], recent: [], folderStyle: 'grid', noteStyle: 'list', columns: 'auto', density: 'comfortable', radius: 18, accent: '', title: 'My Files', showOverview: true, showFolders: true, showFavorites: true, showRecent: true, showPaths: true, recentLimit: 12, sort: 'name', navPosition: 'top', clearance: 100, floatingSide: 'right', floatingTarget: 'home', rememberLocation: true, lastMode: 'home', lastFolder: '', folderPrefs: {}, pinnedFolders: [], startupPage: 'home', animations: true, homeOrder: 'folders', folderCounts: true, showQuickCreate: true, showAllFiles: true, confirmFileTrash: true };
const PALETTE = ['blue','violet','green','orange','rose','teal'];
const folderIcon = name => /university|study|school|lecture|学|大学|учеб/i.test(name) ? 'graduation-cap' : /robot|engineer|ロボ|робот/i.test(name) ? 'bot' : /japan|language|日本|япон/i.test(name) ? 'languages' : /project|code|プロジェクト|проект/i.test(name) ? 'folder-code' : /idea|アイデア|иде/i.test(name) ? 'lightbulb' : 'folder';
function el(parent, tag, cls, value) {
  const node = parent.ownerDocument.createElement(tag);
  if (cls) node.className = cls;
  if (value !== undefined) node.textContent = value;
  parent.appendChild(node); return node;
}
function icon(parent, name, cls='atlas-icon') { const node = el(parent,'span',cls); setIcon(node,name); return node; }
function button(parent, name, label, fn, cls='atlas-icon-button', showText=false) {
  const node = el(parent,'button',cls); node.type='button'; node.setAttribute('aria-label',label); node.title=label;
  if(name) icon(node,name); if(showText) el(node,'span','',label);
  node.addEventListener('click',fn); return node;
}
function parentPath(file){ return file.parent && file.parent.path !== '/' ? file.parent.path : ''; }
function matches(file, query){ const path=file.path.toLocaleLowerCase();return query.trim().toLocaleLowerCase().split(/\s+/).every(word=>path.includes(word)); }
function fileTitle(file){return file.extension.toLowerCase()==='md'?file.basename:file.name||file.path.split('/').pop();}
function fileIcon(file){const ext=file.extension.toLowerCase();if(ext==='md'||ext==='txt')return 'file-text';if(ext==='canvas')return 'layout-dashboard';if(ext==='base')return 'table';if(/^(png|jpg|jpeg|gif|webp|svg|avif|bmp|heic)$/.test(ext))return 'image';if(/^(mp3|wav|m4a|ogg|flac|aac)$/.test(ext))return 'music';if(/^(mp4|mov|webm|mkv|avi)$/.test(ext))return 'video';if(ext==='pdf')return 'file-text';if(/^(csv|xls|xlsx|ods)$/.test(ext))return 'table';if(/^(json|js|ts|py|html|css|xml|yaml|yml)$/.test(ext))return 'file-code';if(/^(zip|rar|7z|tar|gz)$/.test(ext))return 'archive';return 'file';}
const FILE_TYPES={md:['Markdown note',''],canvas:['Canvas','{"nodes":[],"edges":[]}\n'],txt:['Plain text',''],csv:['CSV table',''],json:['JSON','{}\n'],custom:['Custom text file','']};
function destination(vault,folder){if(!folder)return vault.getRoot();const target=vault.getAbstractFileByPath(folder);if(!(target instanceof TFolder))throw Error('The destination folder no longer exists.');return target;}
function newFilePath(folder,title,ext){if(!validName(title)||!(/^[a-z0-9][a-z0-9_-]{0,31}$/i).test(ext))throw Error('Enter a valid file name and extension.');const suffix='.'+ext;const name=title.toLowerCase().endsWith(suffix.toLowerCase())?title.slice(0,-suffix.length):title;if(!validName(name))throw Error('Enter a valid file name.');return (folder?folder+'/':'')+name+suffix;}
async function createTextFile(vault,folder,title,type,customExt){destination(vault,folder);if(!Object.prototype.hasOwnProperty.call(FILE_TYPES,type))throw Error('Choose a file type.');const ext=type==='custom'?customExt.trim().replace(/^\./,''):type;const path=newFilePath(folder,title.trim(),ext);if(vault.getAbstractFileByPath(path))throw Error('A file or folder already exists with that name.');if(/^(pdf|png|jpe?g|gif|webp|avif|bmp|heic|mp3|wav|m4a|ogg|flac|aac|mp4|mov|webm|mkv|avi|zip|rar|7z|gz|docx?|xlsx?|pptx?|od[ts])$/i.test(ext))throw Error('Use Import files for this binary format.');return vault.create(path,(Object.prototype.hasOwnProperty.call(FILE_TYPES,ext.toLowerCase())?FILE_TYPES[ext.toLowerCase()]:FILE_TYPES[type])[1]);}
async function importFile(vault,folder,file){destination(vault,folder);if(!validName(file.name))throw Error('Invalid file name.');const path=(folder?folder+'/':'')+file.name;if(vault.getAbstractFileByPath(path))throw Error('A file or folder already exists with that name.');const data=await file.arrayBuffer();destination(vault,folder);if(vault.getAbstractFileByPath(path))throw Error('A file or folder already exists with that name.');return vault.createBinary(path,data);}
class AtlasView extends ItemView {
  constructor(leaf, plugin){ super(leaf); this.navigation=true; this.plugin=plugin; this.mode=plugin.settings.rememberLocation?plugin.settings.lastMode:'home'; this.folder=plugin.settings.rememberLocation?plugin.settings.lastFolder:''; this.query=''; this.limit=80; this.renderId=0; this.trail=[]; this.direction='forward'; this.navigating=false; }
  getViewType(){ return VIEW; } getDisplayText(){ return 'Atlas Home'; } getIcon(){ return 'house'; }
  async onOpen(){ this.render(); }
  async onClose(){ this.renderId++; this.contentEl.empty(); }
  getState(){return {mode:this.mode,folder:this.folder,trail:this.trail.slice(-40)};}
  async setState(state,result){
    if(!state||!['home','files','all','favorites'].includes(state.mode))return;
    let nextFolder=state.mode==='files'&&typeof state.folder==='string'?state.folder:'';while(nextFolder&&!(this.app.vault.getAbstractFileByPath(nextFolder) instanceof TFolder))nextFolder=nextFolder.includes('/')?nextFolder.slice(0,nextFolder.lastIndexOf('/')):'';
    const changed=this.mode!==state.mode||this.folder!==nextFolder;
    const trail=Array.isArray(state.trail)?state.trail.filter(x=>x&&['home','files','all','favorites'].includes(x.mode)&&typeof x.folder==='string').slice(-40):[];
    this.direction=trail.length<this.trail.length?'back':'forward';
    this.mode=state.mode;this.folder=nextFolder;this.trail=trail;this.query='';this.limit=80;
    if(result&&changed)result.history=true;
    if(this.plugin.settings.rememberLocation){Object.assign(this.plugin.settings,{lastMode:this.mode,lastFolder:this.folder});this.plugin.save().catch(console.error);}
    this.render(changed);
  }
  async go(mode,folder=''){
    if(this.navigating)return;
    if(mode===this.mode&&folder===this.folder){if(this.query){this.query='';this.render();}return;}
    this.navigating=true;
    try{await this.leaf.setViewState({type:VIEW,active:true,state:{mode,folder,trail:[...this.trail,{mode:this.mode,folder:this.folder}].slice(-40)}});}
    catch(e){new Notice('Atlas navigation: '+e.message);}finally{this.navigating=false;}
  }
  async back(){
    if(this.query){this.query='';this.render();return;}
    if(!this.trail.length){if(this.folder){const f=this.app.vault.getAbstractFileByPath(this.folder);return this.go('files',f?.parent?.path==='/'?'':f?.parent?.path||'');}return this.go('home');}
    const previous=this.trail[this.trail.length-1];
    // Prefer Obsidian native history where available; no global Android handler is replaced.
    const history=this.leaf.history;
    if(history&&typeof history.back==='function'&&Array.isArray(history.backHistory)&&history.backHistory.length){await history.back();return;}
    await this.leaf.setViewState({type:VIEW,active:true,state:{...previous,trail:this.trail.slice(0,-1)}});
  }
  refresh(){ if(this.contentEl && this.contentEl.querySelector('.atlas-shell')) this.renderResults(); }
  render(animate=false){
    this.contentEl.empty();
    const s=this.plugin.settings; const shell=el(this.contentEl,'div','atlas-shell'); shell.classList.toggle('atlas-motion',s.animations); if(animate&&s.animations)shell.classList.add(this.direction==='back'?'atlas-enter-back':'atlas-enter-forward'); shell.classList.toggle('atlas-compact',s.density==='compact'); shell.classList.toggle('atlas-mobile',Platform.isMobile); shell.classList.toggle('atlas-nav-top',Platform.isMobile||s.navPosition==='top'); shell.classList.toggle('atlas-note-cards',s.noteStyle==='cards'); shell.classList.toggle('atlas-folder-list',s.folderStyle==='list'); shell.style.setProperty('--atlas-radius',`${s.radius}px`); shell.style.setProperty('--atlas-clearance',`${s.clearance}px`); if(s.accent) shell.style.setProperty('--atlas-accent',s.accent); if(s.columns!=='auto')shell.style.setProperty('--atlas-columns',s.columns);
    const main=el(shell,'main','atlas-main'); this.main=main;
    const header=el(main,'header','atlas-header');
    const start=el(header,'div','atlas-header-start');if(this.mode!=='home'||this.trail.length)button(start,'arrow-left','Go back',()=>this.back(),'atlas-back-button');const title=el(start,'div','atlas-heading');el(title,'div','atlas-eyebrow',this.mode==='home'?'YOUR VAULT':'ATLAS HOME');const current=this.folder&&this.app.vault.getAbstractFileByPath(this.folder);el(title,'h1','',this.mode==='files'?(current?.name||'Files'):this.mode==='all'?'All files':this.mode==='favorites'?'Favorites':s.title||'My Files');
    button(header,'settings','Atlas settings',()=>new AtlasOptions(this.app,this.plugin).open());
    const searchBox=el(main,'div','atlas-search'); icon(searchBox,'search');
    const input=el(searchBox,'input','atlas-search-input'); input.type='search'; input.placeholder='Search all files…'; input.setAttribute('aria-label','Search all files'); input.value=this.query;
    input.addEventListener('input',()=>{this.query=input.value;this.limit=80;this.renderResults();});
    button(searchBox,'x','Clear search',()=>{input.value='';this.query='';this.limit=80;this.renderResults();input.focus();},'atlas-clear');
    this.nav=el(shell,'nav','atlas-nav'); if(Platform.isMobile||s.navPosition==='top') main.appendChild(this.nav); this.results=el(main,'div','atlas-results'); if(animate&&s.animations)this.results.addEventListener('animationend',()=>{shell.classList.remove('atlas-enter-forward','atlas-enter-back');},{once:true}); this.nav.setAttribute('aria-label','Atlas navigation');
    this.renderResults();
  }
  renderResults(){
    if(!this.results) return;
    const r=this.results; r.replaceChildren(); this.renderId++; const generation=this.renderId;
    this.nav.replaceChildren();
    const navItems=[['house','Home','home'],['folder','Files','files'],['files','All files','all'],['star','Favorites','favorites'],['plus','New','new']];
    for(const [ico,label,mode] of navItems){const b=button(this.nav,ico,label,()=>mode==='new'?new CreateFileModal(this.app,this.plugin,this.folder).open():this.go(mode),'atlas-nav-button',true); if(this.mode===mode){b.classList.add('is-active');b.setAttribute('aria-current','page');}}
    const s=this.plugin.settings; const all=this.app.vault.getFiles(); const query=this.query.trim();
    if(query){const result=all.filter(f=>matches(f,query)).sort((a,b)=>b.stat.mtime-a.stat.mtime);this.section(r,`Search results (${result.length})`);this.noteList(r,result,generation);return;}
    if(this.mode==='all'){this.section(r,`All files (${all.length})`);this.sortControl(r);this.noteList(r,this.sorted(all),generation);return;}
    if(this.mode==='favorites'){this.section(r,'Favorites');this.noteList(r,this.plugin.settings.favorites.map(p=>this.app.vault.getAbstractFileByPath(p)).filter(f=>f instanceof TFile),generation,'Tap the star on a file to save it here.');return;}
    if(this.mode==='home'){
      if(s.showOverview){const hero=el(r,'div','atlas-overview');const details=el(hero,'div','');el(details,'div','atlas-overview-label','Your workspace');el(details,'div','atlas-overview-count',`${all.length} ${all.length===1?'file':'files'}`);
      if(s.showQuickCreate)button(hero,'plus','New file',()=>new CreateFileModal(this.app,this.plugin,'').open(),'atlas-primary',true);}
      if(s.pinnedFolders.length){this.section(r,'Pinned folders');const pinned=s.pinnedFolders.map(p=>this.app.vault.getAbstractFileByPath(p)).filter(f=>f instanceof TFolder);this.folderGrid(r,{children:pinned},all);}
      const showFolders=()=>{if(s.showFolders){this.section(r,'Folders',()=>this.go('files'));this.folderGrid(r,this.app.vault.getRoot(),all);}};if(s.homeOrder==='folders')showFolders();
      const fav=this.plugin.settings.favorites.map(p=>this.app.vault.getAbstractFileByPath(p)).filter(f=>f instanceof TFile);
      if(s.showFavorites&&fav.length){this.section(r,'Favorites',()=>this.go('favorites'));this.noteList(r,fav.slice(0,5),generation);}
      if(s.showRecent){this.section(r,'Recent files',()=>this.go('all'));const recent=this.plugin.settings.recent.map(p=>this.app.vault.getAbstractFileByPath(p)).filter(f=>f instanceof TFile);
      const combined=[...new Map([...recent,...all.slice().sort((a,b)=>b.stat.mtime-a.stat.mtime)].map(f=>[f.path,f])).values()];this.noteList(r,combined.slice(0,s.recentLimit),generation,'Create or import a file to get started.');}if(s.showAllFiles){this.section(r,`All files (${all.length})`,()=>this.go('all'));this.sortControl(r);this.noteList(r,this.sorted(all),generation,'No files yet.');}if(s.homeOrder==='notes')showFolders();return;
    }
    let folder=this.folder?this.app.vault.getAbstractFileByPath(this.folder):this.app.vault.getRoot();
    if(!(folder instanceof TFolder)){this.folder='';folder=this.app.vault.getRoot();}
    const bar=el(r,'div','atlas-folder-header');
    if(this.folder) button(bar,'chevron-left','Parent folder',()=>this.go('files',folder.parent&&folder.parent.path!=='/'?folder.parent.path:''));
    el(bar,'h2','',this.folder?folder.name:'Vault root');
    button(bar,'plus','New file in folder',()=>new CreateFileModal(this.app,this.plugin,this.folder).open());button(bar,'folder-plus','New folder',()=>new FolderCreateModal(this.app,this.plugin,folder).open());
    if(this.folder){const crumbs=el(r,'div','atlas-breadcrumb');button(crumbs,null,'Vault',()=>this.go('files'),'atlas-crumb',true);let path='';for(const part of this.folder.split('/')){path+=(path?'/':'')+part;const target=path;el(crumbs,'span','','/');button(crumbs,null,part,()=>this.go('files',target),'atlas-crumb',true);}button(bar,'ellipsis','Folder actions',()=>new FolderModal(this.app,this.plugin,folder).open());}
    this.folderGrid(r,folder,all);
    this.section(r,'Files');this.sortControl(r);this.noteList(r,this.sorted(folder.children.filter(f=>f instanceof TFile)),generation,'No files in this folder.');
  }
  sorted(files){const sort=this.plugin.settings.sort;return [...files].sort((a,b)=>sort==='modified'?b.stat.mtime-a.stat.mtime:sort==='created'?b.stat.ctime-a.stat.ctime:sort==='name-desc'?fileTitle(b).localeCompare(fileTitle(a)):fileTitle(a).localeCompare(fileTitle(b)));}
  sortControl(parent){const row=el(parent,'div','atlas-sort');const select=el(row,'select');select.setAttribute('aria-label','Sort files');for(const [value,label] of [['name','Name A–Z'],['name-desc','Name Z–A'],['modified','Recently modified'],['created','Recently created']]){const o=el(select,'option','',label);o.value=value;}select.value=this.plugin.settings.sort;select.addEventListener('change',()=>{this.plugin.settings.sort=select.value;this.plugin.save().catch(console.error);this.renderResults();});}
  section(parent,title,action){const row=el(parent,'div','atlas-section');el(row,'h2','',title);if(action)button(row,'chevron-right','See all',action,'atlas-link',true);}
  folderGrid(parent,folder,all){
    const folders=folder.children.filter(f=>f instanceof TFolder).sort((a,b)=>a.name.localeCompare(b.name));
    if(!folders.length){if(this.mode==='home')el(parent,'p','atlas-empty','No folders yet.');return;}
    const grid=el(parent,'div','atlas-grid');
    folders.forEach((f,i)=>{const pref=(Object.prototype.hasOwnProperty.call(this.plugin.settings.folderPrefs,f.path)?this.plugin.settings.folderPrefs[f.path]:{});const wrap=el(grid,'div','atlas-folder-wrap');const card=el(wrap,'button',`atlas-folder atlas-tone-${PALETTE[i%PALETTE.length]}`);card.type='button';if(pref.color)card.style.setProperty('--atlas-tone',pref.color);icon(card,pref.icon||folderIcon(f.name),'atlas-folder-icon');el(card,'span','atlas-folder-name',f.name);const count=all.filter(n=>n.path.startsWith(f.path+'/')).length;if(this.plugin.settings.folderCounts)el(card,'span','atlas-folder-count',`${count} ${count===1?'file':'files'}`);card.addEventListener('click',()=>this.go('files',f.path));button(wrap,'ellipsis','Customize '+f.name,()=>new FolderModal(this.app,this.plugin,f).open(),'atlas-folder-more');card.addEventListener('contextmenu',e=>{e.preventDefault();new FolderModal(this.app,this.plugin,f).open();});});
  }
  noteList(parent,files,generation,empty='No matching files.'){
    if(!files.length){el(parent,'p','atlas-empty',empty);return;}
    const list=el(parent,'div','atlas-note-list');
    files.slice(0,this.limit).forEach((file,index)=>{
      const row=el(list,'div','atlas-note');const open=el(row,'button','atlas-note-open');open.type='button';icon(open,fileIcon(file),'atlas-note-icon');const copy=el(open,'span','atlas-note-copy');el(copy,'span','atlas-note-title',fileTitle(file));const path=parentPath(file);if(path&&this.plugin.settings.showPaths)el(copy,'span','atlas-note-path',path);
      open.addEventListener('click',()=>this.plugin.openNote(file,this.leaf));open.addEventListener('contextmenu',e=>{e.preventDefault();new NoteActions(this.app,this.plugin,file).open();});
      const starred=this.plugin.settings.favorites.includes(file.path);const star=button(row,'star',starred?'Remove favorite':'Add favorite',async()=>{await this.plugin.toggleFavorite(file.path);this.renderResults();},'atlas-star');star.classList.toggle('is-starred',starred);star.setAttribute('aria-pressed',String(starred));button(row,'ellipsis','File actions for '+fileTitle(file),()=>new NoteActions(this.app,this.plugin,file).open(),'atlas-note-more');
      if(this.plugin.settings.previews&&file.extension.toLowerCase()==='md'&&index<60){this.app.vault.cachedRead(file).then(raw=>{if(generation!==this.renderId||!copy.isConnected)return;const text=raw.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/,'').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!/^#{1,6}\s/.test(s)&&!/^```/.test(s)).join(' ').replace(/!\[\[[^\]]*\]\]/g,'').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g,'$2').replace(/\[\[([^\]]+)\]\]/g,'$1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*_`]/g,'').trim();if(text)el(copy,'span','atlas-note-preview',text.slice(0,140));}).catch(()=>{});}
    });
    if(files.length>this.limit)button(parent,'chevron-down',`Show more (${files.length-this.limit} remaining)`,()=>{this.limit+=80;const scroll=this.main.scrollTop;this.renderResults();this.main.scrollTop=scroll;},'atlas-load-more',true);
  }
}
class CreateFileModal extends Modal {
  constructor(app,plugin,folder,type='md'){super(app);this.plugin=plugin;this.folder=folder;this.type=type;}
  onOpen(){const c=this.contentEl;c.empty();el(c,'h2','','New file');el(c,'p','atlas-empty',this.folder||'Vault root');
    const type=el(c,'select','atlas-modal-input');type.setAttribute('aria-label','File type');for(const [key,[label]] of Object.entries(FILE_TYPES)){const option=el(type,'option','',label);option.value=key;}type.value=this.type;
    const input=el(c,'input','atlas-modal-input');input.type='text';input.placeholder='File name';input.setAttribute('aria-label','File name');
    const ext=el(c,'input','atlas-modal-input');ext.placeholder='Extension, e.g. py';ext.setAttribute('aria-label','Custom extension');ext.hidden=type.value!=='custom';
    const hint=el(c,'p','atlas-empty','');const update=()=>{ext.hidden=type.value!=='custom';hint.textContent=type.value==='md'||type.value==='canvas'?'Opens in Obsidian after creation.':'Creates a text file. Editing may require a compatible plugin.';};type.addEventListener('change',update);update();
    let busy=false;const create=async()=>{if(busy)return;busy=true;createButton.disabled=true;try{const f=await createTextFile(this.app.vault,this.folder,input.value,type.value,ext.value);this.close();this.plugin.refresh();if(['md','canvas'].includes(f.extension))await this.plugin.openNote(f);else new Notice('Created '+fileTitle(f));}catch(e){new Notice('Could not create file: '+e.message);}finally{busy=false;createButton.disabled=false;}};
    const createButton=button(c,'plus','Create file',create,'atlas-primary atlas-modal-create',true);input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();create();}});
    button(c,'folder-plus','New folder',()=>{if(busy)return;try{const parent=destination(this.app.vault,this.folder);this.close();new FolderCreateModal(this.app,this.plugin,parent).open();}catch(e){new Notice(e.message);}},'atlas-secondary-action atlas-modal-create',true);
    const picker=el(c,'input','atlas-modal-input');picker.type='file';picker.multiple=true;picker.hidden=true;picker.setAttribute('aria-label','Files to import');
    const importButton=button(c,'upload','Import files from device',()=>{if(!busy)picker.click();},'atlas-secondary-action atlas-modal-create',true);picker.addEventListener('change',async()=>{const files=Array.from(picker.files||[]);if(busy||!files.length)return;busy=true;createButton.disabled=true;importButton.disabled=true;let count=0;for(const file of files){try{await importFile(this.app.vault,this.folder,file);count++;}catch(e){new Notice(file.name+': '+e.message);}}this.plugin.refresh();if(count)new Notice('Imported '+count+' of '+files.length+' files');if(count===files.length)this.close();else picker.value='';busy=false;createButton.disabled=false;importButton.disabled=false;});input.focus();
  }onClose(){this.contentEl.empty();}
}
class NewNoteModal extends CreateFileModal {}
class NoteActions extends Modal {
  constructor(app,plugin,file){super(app);this.plugin=plugin;this.file=file;}
  onOpen(){const c=this.contentEl;c.empty();const file=this.file;el(c,'h2','',fileTitle(file));el(c,'p','atlas-empty',file.path);
    const actions=el(c,'div','atlas-action-list');
    button(actions,fileIcon(file),'Open file',()=>{this.close();this.plugin.openNote(file);},'atlas-primary',true);
    button(actions,'star',this.plugin.settings.favorites.includes(file.path)?'Remove favorite':'Add favorite',async()=>{await this.plugin.toggleFavorite(file.path);this.plugin.refresh();this.close();},'atlas-primary',true);
    button(actions,'folder','Open containing folder',()=>{this.close();this.plugin.openHome('files',parentPath(file));},'atlas-primary',true);
    button(actions,'trash-2','Move to trash',async()=>{this.close();if(this.plugin.settings.confirmFileTrash===false)await trashItem(this.app,this.plugin,file);else new TrashModal(this.app,this.plugin,file).open();},'atlas-danger-action',true);const input=el(c,'input','atlas-modal-input');input.value=file.basename;input.setAttribute('aria-label','New file name');
    button(c,'pencil','Rename file',async()=>{const suffix=file.extension?'.'+file.extension:'';let name=input.value.trim();if(suffix&&name.toLowerCase().endsWith(suffix.toLowerCase()))name=name.slice(0,-suffix.length);if(!validName(name)){new Notice('Enter a valid file name.');return;}const path=(parentPath(file)?parentPath(file)+'/':'')+name+suffix;if(path===file.path){this.close();return;}if(this.app.vault.getAbstractFileByPath(path)){new Notice('An item already exists at that path.');return;}try{await this.app.fileManager.renameFile(file,path);this.close();}catch(e){new Notice('Rename failed: '+e.message);}},'atlas-primary atlas-modal-create',true);
  }onClose(){this.contentEl.empty();}
}
function validName(name){return name&&name!=='.'&&name!=='..'&&!name.startsWith('.')&&!/[\\/:*?"<>|]/.test(name);}
function safeFolder(folder){return folder instanceof TFolder&&folder.path!=='/'&&folder.path!=='';}
class FolderCreateModal extends Modal{
  constructor(app,plugin,parent){super(app);this.plugin=plugin;this.parent=parent;}
  onOpen(){const c=this.contentEl;c.empty();el(c,'h2','','New folder');el(c,'p','atlas-empty',this.parent.path==='/'?'Vault root':this.parent.path);
    const input=el(c,'input','atlas-modal-input');input.placeholder='Folder name';input.setAttribute('aria-label','Folder name');
    const create=async()=>{const name=input.value.trim();if(!validName(name)){new Notice('Enter a valid folder name.');return;}const path=(this.parent.path==='/'?'':this.parent.path+'/')+name;if(this.app.vault.getAbstractFileByPath(path)){new Notice('An item already exists there.');return;}try{await this.app.vault.createFolder(path);this.close();await this.plugin.openHome('files',path);}catch(e){new Notice('Could not create folder: '+e.message);}};
    button(c,'folder-plus','Create folder',create,'atlas-primary atlas-modal-create',true);input.addEventListener('keydown',e=>{if(e.key==='Enter')create();});input.focus();
  }onClose(){this.contentEl.empty();}
}
async function trashItem(app,plugin,item){if(!(item instanceof TFile||item instanceof TFolder)||item.path==='/'||!item.path||app.vault.getAbstractFileByPath(item.path)!==item){new Notice('This item no longer exists or cannot be trashed.');return false;}try{await app.vault.trash(item,false);plugin.refresh();new Notice('Moved to vault trash');return true;}catch(e){new Notice('Could not move to trash: '+e.message);return false;}}
class TrashModal extends Modal{
  constructor(app,plugin,item){super(app);this.plugin=plugin;this.item=item;}
  onOpen(){const c=this.contentEl;c.empty();const item=this.item;el(c,'h2','','Move to trash?');el(c,'p','atlas-confirm-path',item.path);
    const folder=item instanceof TFolder;el(c,'p','',folder?'This folder and everything inside will move to the vault’s hidden .trash folder.':'This file will move to the vault’s hidden .trash folder.');const row=el(c,'div','atlas-confirm-actions');
    button(row,'x','Cancel',()=>this.close(),'atlas-secondary-action',true);
    const confirm=button(row,'trash-2','Move to trash',async()=>{confirm.disabled=true;if(await trashItem(this.app,this.plugin,item))this.close();else confirm.disabled=false;},'atlas-danger-action',true);
  }onClose(){this.contentEl.empty();}
}
class FolderMoveModal extends Modal{
  constructor(app,plugin,folder){super(app);this.plugin=plugin;this.folder=folder;}
  onOpen(){const c=this.contentEl;c.empty();el(c,'h2','','Move folder');el(c,'p','atlas-empty',this.folder.path);const select=el(c,'select','atlas-modal-input');select.setAttribute('aria-label','Destination folder');
    const candidates=[this.app.vault.getRoot(),...this.app.vault.getAllLoadedFiles().filter(f=>safeFolder(f)&&f.path!==this.folder.path&&!f.path.startsWith(this.folder.path+'/'))];
    for(const f of candidates){const option=el(select,'option','',f.path==='/'?'Vault root':f.path);option.value=f.path;}
    button(c,'folder-input','Move',async()=>{const dest=select.value;const target=(dest==='/'?'':dest+'/')+this.folder.name;if(target===this.folder.path){this.close();return;}if(!safeFolder(this.folder)||dest===this.folder.path||dest.startsWith(this.folder.path+'/')||!(this.app.vault.getAbstractFileByPath(dest) instanceof TFolder)&&dest!=='/'||this.app.vault.getAbstractFileByPath(target)){new Notice('Choose a different, available destination.');return;}try{await this.app.fileManager.renameFile(this.folder,target);this.close();new Notice('Folder moved');}catch(e){new Notice('Move failed: '+e.message);}},'atlas-primary atlas-modal-create',true);
  }onClose(){this.contentEl.empty();}
}
class FolderModal extends Modal {
  constructor(app,plugin,folder){super(app);this.plugin=plugin;this.folder=folder;}
  onOpen(){const c=this.contentEl;c.empty();el(c,'h2','',this.folder.name);el(c,'p','atlas-empty',this.folder.path);const actions=el(c,'div','atlas-action-list');button(actions,'folder-open','Open folder',()=>{this.close();this.plugin.openHome('files',this.folder.path);},'atlas-secondary-action',true);button(actions,'folder-plus','Create subfolder',()=>{this.close();new FolderCreateModal(this.app,this.plugin,this.folder).open();},'atlas-secondary-action',true);button(actions,'folder-input','Move folder',()=>{this.close();new FolderMoveModal(this.app,this.plugin,this.folder).open();},'atlas-secondary-action',true);const name=el(c,'input','atlas-modal-input');name.value=this.folder.name;name.setAttribute('aria-label','Folder name');button(c,'pencil','Rename folder',async()=>{const value=name.value.trim();if(!safeFolder(this.folder)||!validName(value)){new Notice('Enter a valid folder name.');return;}const target=(this.folder.parent?.path==='/'?'':this.folder.parent.path+'/')+value;if(target===this.folder.path)return;if(this.app.vault.getAbstractFileByPath(target)){new Notice('An item already exists at that path.');return;}try{await this.app.fileManager.renameFile(this.folder,target);this.close();new Notice('Folder renamed');}catch(e){new Notice('Rename failed: '+e.message);}},'atlas-primary atlas-modal-create',true);el(c,'h3','','Customize');const s=this.plugin.settings,p=this.folder.path;const prefs=Object.prototype.hasOwnProperty.call(s.folderPrefs,p)?s.folderPrefs[p]:{};const draft={...prefs};let pinned=s.pinnedFolders.includes(p);
    new Setting(c).setName('Pin to home').addToggle(t=>t.setValue(pinned).onChange(v=>pinned=v));
    new Setting(c).setName('Folder icon').addDropdown(d=>{for(const [v,l] of [['','Automatic'],['folder','Folder'],['graduation-cap','Education'],['book-open','Book'],['bot','Robotics'],['languages','Languages'],['folder-code','Code'],['lightbulb','Ideas'],['heart','Heart'],['briefcase','Work'],['star','Star'],['music','Music'],['calendar','Calendar']])d.addOption(v,l);d.setValue(draft.icon||'').onChange(v=>draft.icon=v);});
    new Setting(c).setName('Folder color').addDropdown(d=>{for(const [v,l] of [['','Automatic'],['#679cf1','Blue'],['#a98af5','Violet'],['#55b88d','Green'],['#df9950','Orange'],['#e37d9b','Rose'],['#42b6ba','Teal']])d.addOption(v,l);d.setValue(draft.color||'').onChange(v=>draft.color=v);});
    button(c,'check','Save',async()=>{Object.defineProperty(s.folderPrefs,p,{value:draft,enumerable:true,configurable:true,writable:true});s.pinnedFolders=s.pinnedFolders.filter(x=>x!==p);if(pinned)s.pinnedFolders.unshift(p);await this.plugin.save();this.plugin.refresh();this.close();},'atlas-primary atlas-modal-create',true);button(c,'trash-2','Move to trash',()=>{this.close();new TrashModal(this.app,this.plugin,this.folder).open();},'atlas-danger-action atlas-modal-create',true);
  }onClose(){this.contentEl.empty();}
}
function options(container,plugin){
  const s=plugin.settings;
  const change=async(k,v)=>{s[k]=v;await plugin.save();plugin.updateFloating();plugin.refresh(true);};
  const heading=t=>el(container,'h3','',t);
  const toggle=(k,t,d='')=>new Setting(container).setName(t).setDesc(d).addToggle(x=>x.setValue(s[k]).onChange(v=>change(k,v)));
  const select=(k,t,items,d='')=>new Setting(container).setName(t).setDesc(d).addDropdown(x=>{for(const [v,l] of items)x.addOption(v,l);x.setValue(String(s[k])).onChange(v=>change(k,v));});
  const slider=(k,t,min,max,step,d='')=>new Setting(container).setName(t).setDesc(d).addSlider(x=>x.setLimits(min,max,step).setValue(s[k]).setDynamicTooltip().onChange(v=>change(k,v)));
  heading('Navigation');toggle('startup','Open on startup');select('startupPage','Startup page',[['home','Home'],['all','All files'],['files','Files'],['favorites','Favorites'],['last','Last Atlas page']]);toggle('rememberLocation','Remember last page');toggle('floatingHome','Floating home shortcut');select('floatingSide','Shortcut side',[['right','Right'],['left','Left']]);select('floatingTarget','Shortcut destination',[['home','Home'],['last','Last Atlas page']]);select('navPosition','Desktop navigation',[['top','Top'],['bottom','Bottom']],'Mobile always uses top navigation to prevent toolbar overlap.');slider('clearance','Mobile bottom clearance',60,180,10,'Space reserved for Obsidian’s floating toolbar.');
  heading('Appearance');new Setting(container).setName('Home title').addText(x=>x.setValue(s.title).onChange(v=>change('title',v)));select('folderStyle','Folders',[['grid','Cards'],['list','List']]);select('columns','Folder columns',[['auto','Automatic'],['1','One'],['2','Two'],['3','Three'],['4','Four']]);select('noteStyle','Files',[['list','List'],['cards','Cards']]);select('density','Spacing',[['comfortable','Comfortable'],['compact','Compact']]);slider('radius','Corner rounding',4,30,2);select('accent','Accent color',[['','Obsidian theme'],['#679cf1','Blue'],['#a98af5','Violet'],['#55b88d','Green'],['#df9950','Orange'],['#e37d9b','Rose'],['#42b6ba','Teal']]);toggle('previews','Note previews');toggle('showPaths','Show file paths');toggle('animations','Smooth transitions');toggle('folderCounts','Show folder file counts');
  heading('Home sections');select('homeOrder','Home section order',[['folders','Folders first'],['notes','Files first']]);toggle('showQuickCreate','Show quick create button');toggle('showOverview','Workspace overview');toggle('showFolders','Folders');toggle('showFavorites','Favorites');toggle('showRecent','Recent files');toggle('showAllFiles','All files on homepage');slider('recentLimit','Recent file count',3,30,1);select('sort','Default file order',[['name','Name A–Z'],['name-desc','Name Z–A'],['modified','Recently modified'],['created','Recently created']]);
  heading('File management');toggle('confirmFileTrash','Confirm file deletion','Ask before moving files to vault trash. Folders always require confirmation.');
  new Setting(container).setName('Reset appearance and navigation').setDesc('Keeps favorites, pinned folders, folder customizations and recent notes.').addButton(b=>b.setButtonText('Reset').onClick(async()=>{for(const k of Object.keys(DEFAULTS))if(!['favorites','recent','folderPrefs','pinnedFolders'].includes(k))s[k]=DEFAULTS[k];await plugin.save();plugin.updateFloating();plugin.refresh(true);container.empty();options(container,plugin);}));
}
class AtlasOptions extends Modal{constructor(app,plugin){super(app);this.plugin=plugin;}onOpen(){this.contentEl.empty();el(this.contentEl,'h2','','Atlas Home settings');options(this.contentEl,this.plugin);}onClose(){this.contentEl.empty();}}
class AtlasSettings extends PluginSettingTab{constructor(app,plugin){super(app,plugin);this.plugin=plugin;}display(){this.containerEl.empty();options(this.containerEl,this.plugin);}}
module.exports=class AtlasPlugin extends Plugin {
  async onload(){
    const saved=await this.loadData()||{};this.settings={...DEFAULTS,...saved,favorites:Array.isArray(saved.favorites)?saved.favorites:[],recent:Array.isArray(saved.recent)?saved.recent:[],pinnedFolders:Array.isArray(saved.pinnedFolders)?saved.pinnedFolders:[],folderPrefs:saved.folderPrefs&&typeof saved.folderPrefs==='object'?saved.folderPrefs:{}};
    if(saved.title==='My Notes')this.settings.title='My Files';
    this.alive=true;this.saveQueue=Promise.resolve();this.registerView(VIEW,leaf=>new AtlasView(leaf,this));
    this.addRibbonIcon('house','Open Atlas Home',()=>this.openHome());this.addCommand({id:'open-home',name:'Open home',callback:()=>this.openHome()});this.addCommand({id:'search-notes',name:'Search files',callback:async()=>{await this.openHome('all');const leaf=this.app.workspace.getLeavesOfType(VIEW)[0];leaf?.view?.contentEl?.querySelector('.atlas-search-input')?.focus();}});this.addCommand({id:'all-notes',name:'Open all files',callback:()=>this.openHome('all')});this.addCommand({id:'favorites',name:'Open favorites',callback:()=>this.openHome('favorites')});this.addCommand({id:'new-note',name:'Create note',callback:()=>new NewNoteModal(this.app,this,'').open()});this.addCommand({id:'new-file',name:'Create or import file',callback:()=>new CreateFileModal(this.app,this,'').open()});this.addSettingTab(new AtlasSettings(this.app,this));
    this.app.workspace.onLayoutReady(()=>{if(!this.alive)return;this.registerEvent(this.app.workspace.on('file-open',file=>{if(file instanceof TFile){this.settings.recent=[file.path,...this.settings.recent.filter(p=>p!==file.path)].slice(0,60);this.save().catch(console.error);this.refresh();}this.updateFloating();}));this.registerEvent(this.app.workspace.on('active-leaf-change',()=>this.updateFloating()));
      for(const event of ['create','modify','delete','rename']) this.registerEvent(this.app.vault.on(event,(file,oldPath)=>{if(event==='rename'&&oldPath){for(const k of ['favorites','recent','pinnedFolders']) this.settings[k]=this.settings[k].map(p=>p===oldPath?file.path:p.startsWith(oldPath+'/')?file.path+p.slice(oldPath.length):p);const move=p=>p===oldPath?file.path:p.startsWith(oldPath+'/')?file.path+p.slice(oldPath.length):p;this.settings.folderPrefs=Object.fromEntries(Object.entries(this.settings.folderPrefs).map(([p,v])=>[move(p),v]));this.settings.lastFolder=move(this.settings.lastFolder);for(const leaf of this.app.workspace.getLeavesOfType(VIEW))if(leaf.view instanceof AtlasView){leaf.view.folder=move(leaf.view.folder);leaf.view.trail=leaf.view.trail.map(x=>({...x,folder:move(x.folder)}));}this.save().catch(console.error);}if(event==='delete'&&file){for(const k of ['favorites','recent','pinnedFolders']) this.settings[k]=this.settings[k].filter(p=>p!==file.path&&!p.startsWith(file.path+'/'));for(const p of Object.keys(this.settings.folderPrefs))if(p===file.path||p.startsWith(file.path+'/'))delete this.settings.folderPrefs[p];if(this.settings.lastFolder===file.path||this.settings.lastFolder.startsWith(file.path+'/'))this.settings.lastFolder='';this.save().catch(console.error);}this.refresh();}));
      this.updateFloating();if(this.settings.startup)this.openHome(this.settings.startupPage==='last'?this.settings.lastMode:this.settings.startupPage,this.settings.startupPage==='last'?this.settings.lastFolder:'').catch(e=>new Notice('Atlas Home: '+e.message));});
  }
  save(){const snapshot=JSON.parse(JSON.stringify(this.settings));this.saveQueue=this.saveQueue.catch(()=>{}).then(()=>this.saveData(snapshot));return this.saveQueue;}
  async toggleFavorite(path){const list=this.settings.favorites;this.settings.favorites=list.includes(path)?list.filter(p=>p!==path):[path,...list];await this.save();}
  refresh(full=false){for(const leaf of this.app.workspace.getLeavesOfType(VIEW))if(leaf.view instanceof AtlasView){if(full)leaf.view.render();else leaf.view.refresh();}}
  async openHome(mode='home',folder=''){const w=this.app.workspace;let leaf=w.getLeavesOfType(VIEW)[0];if(!leaf){leaf=w.getLeaf(false);await leaf.setViewState({type:VIEW,active:true,state:{mode,folder,trail:[]}});}else if(leaf.view instanceof AtlasView)await leaf.view.go(mode,folder);await w.revealLeaf(leaf);this.updateFloating();}
  async openNote(file,leaf){try{const target=leaf||this.app.workspace.getLeavesOfType(VIEW)[0]||this.app.workspace.getLeaf(false);await target.openFile(file,{active:true});await this.app.workspace.revealLeaf(target);this.updateFloating();}catch(e){new Notice('Atlas Home: '+e.message);}}
  updateFloating(){const active=this.app.workspace.activeLeaf;const show=this.alive&&Platform.isMobile&&this.settings.floatingHome&&active&&(active.view.getViewType()==='markdown'||active.view.file instanceof TFile);if(show&&!this.floating){this.floating=button(document.body,'house','Return to Atlas Home',()=>this.openHome(this.settings.floatingTarget==='last'?this.settings.lastMode:'home',this.settings.floatingTarget==='last'?this.settings.lastFolder:'').catch(e=>new Notice(e.message)),'atlas-floating');}else if(!show&&this.floating){this.floating.remove();this.floating=null;}if(this.floating){this.floating.classList.toggle('atlas-floating-left',this.settings.floatingSide==='left');this.floating.style.setProperty('--atlas-clearance',`${this.settings.clearance}px`);}}
  onunload(){this.alive=false;if(this.floating)this.floating.remove();this.app.workspace.detachLeavesOfType(VIEW);}
};
