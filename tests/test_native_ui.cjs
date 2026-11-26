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
const context={electron_1:{dialog,BrowserWindow}};vm.createContext(context);vm.runInContext(menu.slice(start),context,{timeout:2000});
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
check('updater_label_action_dispatch_preserved',()=>{
 const a=updater.indexOf('var MenuUpdateStep;'),b=updater.indexOf('let installingUpdate');assert.ok(a>=0&&b>a);
 const seen=[];const x={exports:{},checkForUpdates:(manual)=>seen.push(['check',manual]),quitAndInstall:()=>seen.push(['install'])};vm.createContext(x);vm.runInContext(updater.slice(a,b),x);
 const step=x.exports.MenuUpdateStep;assert.equal(step.CheckForUpdates,'업데이트 확인');assert.equal(step.RestartToUpdate,'다시 시작하여 업데이트');
 x.exports.updateActions[step.CheckForUpdates]();x.exports.updateActions[step.RestartToUpdate]();assert.equal(JSON.stringify(seen),JSON.stringify([['check',true],['install']]));
});
fs.writeFileSync(path.join(work,'native-results.json'),JSON.stringify({checks},null,2));console.log(JSON.stringify({checks:checks.length,passed:checks.filter(c=>c.status==='pass').length,failures:checks.filter(c=>c.status!=='pass')},null,2));if(checks.some(c=>c.status!=='pass'))process.exitCode=1;
