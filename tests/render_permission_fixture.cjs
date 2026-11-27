/* Own-source visual fixture. It neither connects to the App nor grants access. */
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const root = path.resolve(__dirname, '..');
const output = path.join(root, '.test-work/permission-ui-20261127/visual');
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;padding:12px;background:#101013;color:#eee;font:20px "Malgun Gothic","Segoe UI",sans-serif}
.card{border:1px solid #343438;border-radius:24px;padding:16px;max-width:1180px;margin:auto;background:#111114}
h1{font-size:21px;margin:0 0 14px;font-weight:600}.path{display:block;background:#202024;border-radius:14px;padding:11px 14px;margin-bottom:14px;font:18px Consolas,monospace;overflow-wrap:anywhere}
.option{display:flex;align-items:flex-start;gap:12px;padding:10px 8px;border-radius:16px;line-height:1.5}.selected{background:#242428;border:1px solid #36363c;padding:9px 7px}
.number{font:17px "Segoe UI",sans-serif;background:#2b2b30;color:#ddd;min-width:24px;text-align:center;border-radius:5px;margin-top:3px}.label{min-width:0;overflow-wrap:anywhere}strong{font-weight:650}
.actions{display:flex;align-items:center;gap:12px}.actions .write{display:flex;align-items:center;gap:12px;flex:1;min-width:0}.write>span{white-space:nowrap;flex-shrink:0}.actions input{flex:1;width:0;border:0;background:transparent;color:#ddd;font:18px "Malgun Gothic",sans-serif;min-width:0}.actions button{border:0;border-radius:18px;font:18px "Malgun Gothic",sans-serif;padding:9px 14px;background:#2b6cdd;color:white;white-space:nowrap}.actions .skip{background:transparent;color:#999}
</style></head><body><main class="card">
<h1>Allow write access to this path?</h1>
<code class="path">G:/PermissionFixture/Open report/search.json</code>
<div class="option selected"><span class="number">1</span><span class="label">Yes, allow this time</span></div>
<div class="option"><span class="number">2</span><span class="label">Yes, and always allow '<strong>G:\\PermissionFixture\\Open report</strong>' in this conversation</span></div>
<div class="option"><span class="number">3</span><span class="label">Yes, and always allow '<strong>G:\\PermissionFixture\\Open report</strong>'</span></div>
<div class="option actions"><span class="number">4</span><div class="write"><span>No</span><input placeholder="(tell the agent what to do instead)"></div><button class="skip">Skip</button><button>Submit</button></div>
</main></body></html>`;
async function main() {
  fs.mkdirSync(output, {recursive:true});
  fs.writeFileSync(path.join(output, 'permission-before.html'), html);
  const source = fs.readFileSync(path.join(root, 'ui-ko.js'), 'utf8')
    .replace('__KOREAN_TRANSLATIONS__', () => fs.readFileSync(path.join(root,'locales/ko-KR.json'),'utf8'))
    .replace('__KOREAN_PATTERNS__', () => fs.readFileSync(path.join(root,'locales/ko-KR.patterns.json'),'utf8'))
    .replace('__KOREAN_TRANSLATOR_CORE__', () => fs.readFileSync(path.join(root,'translation-core.js'),'utf8'));
  const dom=new JSDOM(html,{url:'https://127.0.0.1:54789/',runScripts:'outside-only',pretendToBeVisual:true});
  dom.window.eval(source);await new Promise(resolve=>setTimeout(resolve,100));
  fs.writeFileSync(path.join(output,'permission-after.html'),dom.serialize());
  dom.window.close();console.log('Own-source permission layout fixtures generated. No App access or permission decision.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
