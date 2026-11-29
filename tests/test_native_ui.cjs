/* Runs only our generated suffix and the updater's enum/action table in mocks. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const work=path.join(root,'.test-work/native-fixture');
const menu=fs.readFileSync(process.argv[2]||path.join(work,'menu.js'),'utf8');
const updater=fs.readFileSync(process.argv[3]||path.join(work,'updater.js'),'utf8');
const start=menu.indexOf('\nconst koreanMenuLabels = ');assert.ok(start>=0);
const calls=[];const dialog={};
for(const name of ['showMessageBox','showMessageBoxSync','showOpenDialog','showOpenDialogSync','showSaveDialog','showSaveDialogSync','showErrorBox'])dialog[name]=function(...args){calls.push({name,args});return {response:1};};
class BrowserWindow {}
const popups=[];
class NativeMenu { constructor(items){this.items=items;} popup(...args){popups.push({menu:this,args});return 'native-popup-result';} }
const context={electron_1:{dialog,BrowserWindow,Menu:NativeMenu}};vm.createContext(context);vm.runInContext(menu.slice(start),context,{timeout:2000});
const checks=[];
function check(id,fn){try{fn();checks.push({id,status:'pass'});}catch(e){checks.push({id,status:'fail',error:e.stack});}}
check('native_quit_labels_and_result',()=>{
 const input={title:'Confirm Quit',message:'Are you sure you want to quit?',detail:'There may be agents or background tasks running.',buttons:['Cancel','Quit'],defaultId:1,cancelId:0};
 const result=dialog.showMessageBox(input),translated=calls.at(-1).args[0];
 assert.equal(translated.title,'종료 확인');assert.equal(translated.message,'앱을 종료할까요?');assert.equal(translated.buttons.join(','),'취소,종료');
 assert.equal(result.response,1);assert.equal(translated.defaultId,1);assert.equal(input.title,'Confirm Quit');
});
check('native_window_paths_and_filters_preserved',()=>{
 const window={id:7};const input={title:'Select Download Folder',defaultPath:'G:/Settings/Open report',properties:['openDirectory'],filters:[{name:'All Files',extensions:['*']}],securityScopedBookmarks:true};
 dialog.showOpenDialog(window,input);const args=calls.at(-1).args;
 assert.equal(args[0],window);assert.equal(args[1].title,'다운로드 폴더 선택');assert.equal(args[1].defaultPath,input.defaultPath);assert.equal(args[1].properties,input.properties);assert.equal(args[1].securityScopedBookmarks,true);assert.equal(args[1].filters[0].extensions,input.filters[0].extensions);assert.equal(args[1].filters[0].name,'모든 파일');
});
check('native_error_dialog',()=>{dialog.showErrorBox('Error','No updates available');assert.equal(calls.at(-1).args.join('|'),'오류|새 업데이트가 없습니다');});
check('optional_dialog_arguments_are_preserved',()=>{
 dialog.showOpenDialog();assert.equal(calls.at(-1).args.length,0);
 const win=new BrowserWindow();dialog.showOpenDialog(win);assert.equal(calls.at(-1).args.length,1);assert.equal(calls.at(-1).args[0],win);
});
check('native_dynamic_host_details',()=>{
 dialog.showMessageBox({title:'Stop SSH server',message:'Stop the Antigravity server on Open report?',buttons:['Stop Server','Cancel']});const value=calls.at(-1).args[0];assert.equal(value.message,'Open report의 안티그래비티 서버를 중지할까요?');assert.equal(value.buttons.join(','),'서버 중지,취소');
});
check('conversation_popup_and_copy_submenu_are_korean',()=>{
 const selected=[];
 const accelerator='Alt+Shift+P';
 const copyItems=['Conversation Name','Conversation ID','Project Name','Workspace Name','Worktree Name'].map((label,i)=>({id:`copy-${i}`,label,click:()=>selected.push(`copy-${i}`)}));
 const items=[{id:'rename',label:'Rename'},{id:'pin',label:'Pin',accelerator,enabled:true},
  {id:'mark-read',label:'Mark Unread'},{id:'copy',label:'Copy',submenu:new NativeMenu(copyItems)},
  {id:'split',label:'Split',submenu:new NativeMenu([{id:'split-0',label:'Split Right'},{id:'split-1',label:'Split Down'}])},
  {id:'archive',label:'Archive'},{id:'delete',label:'Delete'}];
 const window={id:18},callback=()=>{};const options={window,callback};
 const native=new NativeMenu(items);assert.equal(native.popup(options),'native-popup-result');
 assert.deepEqual(items.map(x=>x.label),['이름 바꾸기','고정','읽지 않음으로 표시','복사','분할','보관','삭제']);
 assert.deepEqual(copyItems.slice(0,3).map(x=>x.label),['대화 이름','대화 ID','프로젝트 이름']);
 assert.deepEqual(items[4].submenu.items.map(x=>x.label),['오른쪽으로 분할','아래쪽으로 분할']);
 assert.equal(popups.at(-1).menu,native);assert.equal(popups.at(-1).args[0],options);
 assert.equal(items[1].accelerator,accelerator);assert.equal(items[1].enabled,true);
 copyItems[1].click();assert.deepEqual(selected,['copy-1']);
});
check('unread_pinned_and_archived_menu_variants',()=>{
 const items=[{id:'rename',label:'Rename'},{id:'pin',label:'Unpin'},
  {id:'mark-read',label:'Mark Read'},{id:'copy',label:'Copy',submenu:new NativeMenu([{id:'copy-0',label:'Conversation ID'}])}];
 const native=new NativeMenu(items);native.popup();native.popup();
 assert.equal(items[1].label,'고정 해제');assert.equal(items[2].label,'읽음으로 표시');
 const archived=new NativeMenu([{id:'restore',label:'Restore'},{id:'delete',label:'Delete Permanently'}]);archived.popup();
 assert.deepEqual(archived.items.map(x=>x.label),['복원','영구 삭제']);
});
check('popup_user_names_and_unrelated_menus_are_preserved',()=>{
 const user={id:'user-group',label:'Rename'};
 const nested={id:'group-name',label:'Delete'};
 const native=new NativeMenu([{id:'rename',label:'Rename'},{id:'mark-read',label:'Mark Unread'},
  {id:'copy',label:'Copy',submenu:new NativeMenu([{id:'copy-0',label:'Conversation Name'}])},user,
  {id:'groups',label:'Group',submenu:new NativeMenu([nested])}]);native.popup();
 assert.equal(user.label,'Rename');assert.equal(nested.label,'Delete');
 const other=new NativeMenu([{id:'custom-file',label:'Rename'},{id:'copy',label:'Copy'}]);other.popup();
 assert.equal(other.items[0].label,'Rename');assert.equal(other.items[1].label,'Copy');
});
check('updater_label_action_dispatch_preserved',()=>{
 const a=updater.indexOf('var MenuUpdateStep;'),b=updater.indexOf('let installingUpdate');assert.ok(a>=0&&b>a);
 const seen=[];const x={exports:{},checkForUpdates:(manual)=>seen.push(['check',manual]),quitAndInstall:()=>seen.push(['install'])};vm.createContext(x);vm.runInContext(updater.slice(a,b),x);
 const step=x.exports.MenuUpdateStep;assert.equal(step.CheckForUpdates,'업데이트 확인');assert.equal(step.RestartToUpdate,'다시 시작하여 업데이트');
 x.exports.updateActions[step.CheckForUpdates]();x.exports.updateActions[step.RestartToUpdate]();assert.equal(JSON.stringify(seen),JSON.stringify([['check',true],['install']]));
});
fs.writeFileSync(path.join(work,'native-results.json'),JSON.stringify({checks},null,2));console.log(JSON.stringify({checks:checks.length,passed:checks.filter(c=>c.status==='pass').length,failures:checks.filter(c=>c.status!=='pass')},null,2));if(checks.some(c=>c.status!=='pass'))process.exitCode=1;
