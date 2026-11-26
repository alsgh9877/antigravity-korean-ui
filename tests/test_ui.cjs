/* Behavioural checks for the preload localization layer. Dev-only jsdom. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require(process.env.ANTIGRAVITY_JSDOM || 'jsdom');
const root = path.resolve(__dirname, '..');
const words = JSON.parse(fs.readFileSync(path.join(root, 'locales/ko-KR.json'), 'utf8'));
const patterns = JSON.parse(fs.readFileSync(path.join(root, 'locales/ko-KR.patterns.json'), 'utf8'));
const source = fs.readFileSync(path.join(root, 'ui-ko.js'), 'utf8')
  .replace('__KOREAN_TRANSLATIONS__', () => JSON.stringify(words))
  .replace('__KOREAN_PATTERNS__', () => JSON.stringify(patterns))
  .replace('__KOREAN_TRANSLATOR_CORE__', () => fs.readFileSync(path.join(root,'translation-core.js'),'utf8'));
assert.ok(!source.includes('__KOREAN_'), 'All generated-code placeholders must be resolved');
const checks = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function check(id, fn) {
  try { const detail = await fn(); checks.push({id, status:'pass', detail}); }
  catch(error) { checks.push({id, status:'fail', error:error.stack}); }
}
async function page(url = 'https://127.0.0.1:54789/') {
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>',
    {url, runScripts:'outside-only', pretendToBeVisual:true});
  return dom;
}
async function start(dom) { dom.window.eval(source); await pause(80); }
function element(dom, tag, text) {
  const el=dom.window.document.createElement(tag); el.textContent=text;
  dom.window.document.body.append(el); return el;
}
async function main() {
  await check('all_exact_dictionary_entries', async()=>{
    const dom=await page();
    const samples=Object.entries(words).map(([english,korean])=>({el:element(dom,'button',english),english,korean}));
    await start(dom);
    const failed=samples.filter(s=>s.el.textContent!==s.korean);
    assert.equal(failed.length,0,JSON.stringify(failed.slice(0,6).map(x=>({source:x.english,expected:x.korean,actual:x.el.textContent}))));
    assert.equal(dom.window.document.documentElement.lang,'ko');dom.window.close();return {entries:samples.length};
  });
  await check('permission_menu_meanings', async()=>{
    const dom=await page();const text=['Every command requires approval.','Ask before sensitive operations.','Automatically decide if commands run.','Turbo','Run all commands without restrictions.'];
    const nodes=text.map(t=>element(dom,'button',t));await start(dom);
    assert.deepEqual(nodes.map(n=>n.textContent),['모든 명령을 실행하기 전에 승인을 요청합니다.','민감한 작업을 수행하기 전에 승인을 요청합니다.','명령 실행 여부를 자동으로 판단합니다.','터보','모든 명령을 제한 없이 실행합니다.']);
    dom.window.close();return {items:5};
  });
  await check('all_dynamic_patterns_render_korean',async()=>{
    const dom=await page();
    const nodes=patterns.map(p=>({p,el:element(dom,'button',p.source.replace(/\{(\d+)\}/g,(_,n)=>'값'+n))}));
    await start(dom);
    for(const {p,el} of nodes){assert.ok(/[가-힣]/.test(el.textContent),p.source);assert.ok(!/\{\d+\}/.test(el.textContent),p.source);}
    dom.window.close();return {patterns:nodes.length};
  });
  await check('specific_templates_and_literal_dollars',async()=>{
    const dom=await page();const samples=[
      ['Open Test skill','Test 스킬 열기'],['Worked for 1m30s','작업 시간 1분 30초'],
      ['Select model, current: Claude Opus 5.5 Medium','모델 선택, 현재: 클로드 오퍼스 5.5 중간'],
      ['Agent permissions preset selector, current: Auto','에이전트 권한 기본 설정 선택, 현재: 자동'],
      ['Error Third-party quota reached. Please switch to Gemini models or upgrade your subscription to increase your limits. Resets in 4h55m48s.',
       '오류 외부 모델 사용 한도를 소진했습니다. 제미나이 모델을 사용하거나 구독을 업그레이드하면 한도를 늘릴 수 있습니다. 4시간 55분 48초 후에 갱신됩니다.'],
      ['Conversation: $& report','대화: $& report'],['7m ago','7분 전'],
      ['Shortcut Ctrl+K for Open Conversation Picker','대화 선택기 열기 단축키 Ctrl+K'],
      ['Delete Open report','Open report 삭제'],
      ['Select project, current: No Project','프로젝트 선택, 현재: 프로젝트 없음'],
      ['Select project, current: Open report','프로젝트 선택, 현재: Open report'],
      ['Welcome back, Tester. Where should we pick up?','반갑습니다, Tester님. 어떤 작업을 이어갈까요?']];
    const nodes=samples.map(([a,b])=>({el:element(dom,'button',a),expected:b}));await start(dom);
    for(const n of nodes)assert.equal(n.el.textContent,n.expected);dom.window.close();return {cases:samples.length};
  });
  await check('user_content_and_identifiers_preserved',async()=>{
    const dom=await page();const doc=dom.window.document;
    const contexts=['pre','code','textarea','[contenteditable]','.monaco-editor','.cm-editor','.xterm','.markdown','.prose','[data-message-id]','[data-testid="conversation-title"]'];
    const nodes=contexts.map(selector=>{
      let el;
      if(selector.startsWith('.')){el=doc.createElement('div');el.className=selector.slice(1);}
      else if(selector.startsWith('[')){el=doc.createElement('div');const m=/\[([^=\]]+)(?:="([^"]+)")?\]/.exec(selector);el.setAttribute(m[1],m[2]||'true');}
      else el=doc.createElement(selector);
      el.textContent='Turbo';doc.body.append(el);return el;
    });
    const input=doc.createElement('input');input.value='Auto';input.setAttribute('placeholder','Search conversations');input.dataset.command='run_command';doc.body.append(input);
    await start(dom);for(const n of nodes)assert.equal(n.textContent,'Turbo');
    assert.equal(input.value,'Auto');assert.equal(input.dataset.command,'run_command');assert.equal(input.placeholder,'대화 검색');
    dom.window.close();return {protected_contexts:contexts.length,input_value:true,command_identifier:true};
  });
  await check('live_dom_and_accessibility_attribute_updates',async()=>{
    const dom=await page();await start(dom);const node=element(dom,'button','Turbo');node.setAttribute('aria-label','More options');await pause(80);
    assert.equal(node.textContent,'터보');assert.equal(node.getAttribute('aria-label'),'추가 옵션');
    node.textContent='Every command requires approval.';node.setAttribute('title','Download File');await pause(80);
    assert.equal(node.textContent,words['Every command requires approval.']);assert.equal(node.title,'파일 다운로드');dom.window.close();return {mutation_observer:true};
  });
  await check('remote_pages_are_excluded',async()=>{
    const dom=await page('https://example.com/');const el=element(dom,'button','Turbo');await start(dom);assert.equal(el.textContent,'Turbo');assert.equal(dom.window.__antigravityKoreanUI,undefined);dom.window.close();return {remote_page_untouched:true};
  });
  await check('repeated_injection_is_idempotent',async()=>{
    const dom=await page();element(dom,'button','Turbo');await start(dom);dom.window.eval(source);await pause(50);assert.equal(dom.window.document.querySelectorAll('#antigravity-korean-ui-font').length,1);dom.window.close();return {font_layers:1};
  });
  const output={checked_at:new Date().toISOString(),exact_translations:Object.keys(words).length,dynamic_patterns:patterns.length,checks};
  const dir=path.join(root,'.test-work/ui-audit-20261126');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'dom-results.json'),JSON.stringify(output,null,2));
  console.log(JSON.stringify({checks:checks.length,passed:checks.filter(x=>x.status==='pass').length,failures:checks.filter(x=>x.status!=='pass')},null,2));
  if(checks.some(x=>x.status!=='pass'))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
