/* Local Korean interface patch. Runs only in Antigravity's own local UI. */
(() => {
  "use strict";
  if (window.top !== window || !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)) return;
  if (window.__antigravityKoreanUI) return;
  window.__antigravityKoreanUI = true;
  const translations = __KOREAN_TRANSLATIONS__;
  const attributes = ["title", "aria-label", "placeholder", "data-tooltip", "data-tooltip-content"];
  const protectedAreas = [
    "script", "style", "noscript", "pre", "code", "svg", "canvas", "iframe", "webview",
    "textarea", "input", "[contenteditable]:not([contenteditable='false'])", "[role='textbox']",
    ".monaco-editor", ".cm-editor", ".xterm", ".terminal", ".markdown", ".prose",
    "[class*='markdown']", "[class*='Markdown']", "[data-message-id]",
    "[data-testid*='message-content']", "[data-testid*='conversation-title']",
    "[data-testid*='file-content']", "[data-language]", "[data-korean-ui-exclude]"
  ].join(",");
  const pending = new Set();
  let scheduled = false;

  function translate(value) {
    const trimmed = value.trim();
    const replacement = translations[trimmed];
    if (typeof replacement === "string") return value.replace(trimmed, replacement);
    const counted = /^(Skills & Rules|Subagents|Background Tasks|Plugins|Conversations|Projects|Files)\s+(\d+)$/.exec(trimmed);
    if (counted && translations[counted[1]]) return value.replace(trimmed, `${translations[counted[1]]} ${counted[2]}`);
    const more = /^See (\d+) more skills and rules$/.exec(trimmed);
    if (more) return value.replace(trimmed, `스킬 및 규칙 ${more[1]}개 더 보기`);
    const greeting = /^Good to see you, (.+)\. What's next\?$/.exec(trimmed);
    if (greeting) return value.replace(trimmed, `반갑습니다, ${greeting[1]}님. 무엇을 도와드릴까요?`);
    const buildGreeting = /^Hey (.+), what should we build today\?$/.exec(trimmed);
    if (buildGreeting) return value.replace(trimmed, `${buildGreeting[1]}님, 오늘은 무엇을 만들어 볼까요?`);
    const addShortcut = /^Add shortcut for (.+)$/.exec(trimmed);
    if (addShortcut) return value.replace(trimmed, `${translate(addShortcut[1])} 단축키 추가`);
    const removeShortcut = /^Remove shortcut (.+) for (.+)$/.exec(trimmed);
    if (removeShortcut) return value.replace(trimmed, `${translate(removeShortcut[2])} 단축키 ${removeShortcut[1]} 제거`);
    const limit = /^You have used some of your (weekly|5-hour) limit, it will fully refresh in (.*?)\.?$/.exec(trimmed);
    if (limit) {
      const duration = limit[2].replace(/(\d+) days?/g, "$1일").replace(/(\d+) hours?/g, "$1시간")
        .replace(/(\d+) minutes?/g, "$1분").replace(/(\d+) seconds?/g, "$1초").replace(/, /g, " ");
      return value.replace(trimmed, `${limit[1] === "weekly" ? "주간" : "5시간"} 사용 한도가 일부 소진되었습니다. ${duration} 후에 전체 한도가 갱신됩니다.`);
    }
    if (/^Your [Pp]lan: /.test(trimmed)) return value.replace(/Your [Pp]lan: /, "현재 요금제: ");
    return value;
  }

  function translateAttributes(element) {
    // Input placeholders describe UI, while input values belong to the user.
    if (element.closest("pre,code,.monaco-editor,.cm-editor,.xterm,.markdown,.prose,iframe,webview")) return;
    for (const name of attributes) {
      const original = element.getAttribute(name);
      if (original === null) continue;
      const localized = translate(original);
      if (localized !== original) {
        element.setAttribute(name, localized);
        element.setAttribute("data-ko-ui", "");
      }
    }
  }

  function visit(root) {
    if (!root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) {
      if (!root.parentElement || root.parentElement.closest(protectedAreas)) return;
      const original = root.nodeValue;
      const localized = translate(original);
      if (localized !== original) {
        root.nodeValue = localized;
        root.parentElement.setAttribute("data-ko-ui", "");
      }
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    translateAttributes(root);
    if (root.closest(protectedAreas)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && node.matches(protectedAreas)) {
          translateAttributes(node);
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.nodeType === Node.TEXT_NODE) {
        const original = node.nodeValue;
        const localized = translate(original);
        if (localized !== original) {
          node.nodeValue = localized;
          node.parentElement.setAttribute("data-ko-ui", "");
        }
      } else {
        translateAttributes(node);
      }
    }
  }

  function enqueue(node) {
    pending.add(node);
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const roots = Array.from(pending);
      pending.clear();
      for (const root of roots) visit(root);
    });
  }

  function start() {
    document.documentElement.lang = "ko";
    const style = document.createElement("style");
    style.id = "antigravity-korean-ui-font";
    style.textContent = '[data-ko-ui] { font-family: "Malgun Gothic", "맑은 고딕", "Segoe UI", sans-serif !important; }';
    document.head.appendChild(style);
    visit(document.body);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "childList") {
          for (const added of record.addedNodes) enqueue(added);
        } else {
          enqueue(record.target);
        }
      }
    }).observe(document.body, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: attributes
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, {once: true});
  else start();
})();
