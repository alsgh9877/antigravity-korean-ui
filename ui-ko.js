/* Local Korean interface patch. Runs only in Antigravity's own local UI. */
(() => {
  "use strict";
  if (window.top !== window || !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname)) return;
  if (window.__antigravityKoreanUI) return;
  window.__antigravityKoreanUI = true;
  const translations = __KOREAN_TRANSLATIONS__;
  const patternDefinitions = __KOREAN_PATTERNS__;
  const attributes = ["title", "aria-label", "aria-description", "aria-valuetext", "alt", "placeholder", "data-tooltip", "data-tooltip-content"];
  const protectedAreas = [
    "script", "style", "noscript", "pre", "code", "svg", "canvas", "iframe", "webview",
    "textarea", "input", "[contenteditable]:not([contenteditable='false'])", "[role='textbox']",
    ".monaco-editor", ".cm-editor", ".xterm", ".terminal", ".markdown", ".prose",
    "[class*='markdown']", "[class*='Markdown']", "[data-message-id]",
    "[data-testid*='message-content']", "[data-testid*='conversation-title']",
    "[data-testid*='file-content']", "[data-language]", "[data-korean-ui-exclude]"
  ].join(",");
  const pending = new Set();
  const localizedText = new WeakMap();
  const localizedAttributes = new WeakMap();
  let scheduled = false;

  __KOREAN_TRANSLATOR_CORE__;
  const translate = createKoreanTranslator(translations, patternDefinitions);

  function translateAttributes(element) {
    // Input placeholders describe UI, while input values belong to the user.
    if (element.closest("pre,code,.monaco-editor,.cm-editor,.xterm,.markdown,.prose,iframe,webview")) return;
    let previous = localizedAttributes.get(element);
    if (!previous) {
      previous = new Map();
      localizedAttributes.set(element, previous);
    }
    for (const name of attributes) {
      const original = element.getAttribute(name);
      if (original === null) continue;
      if (previous.get(name) === original) continue;
      const localized = translate(original);
      previous.set(name, localized);
      if (localized !== original) {
        element.setAttribute(name, localized);
        element.setAttribute("data-ko-ui", "");
      }
    }
  }

  function translateText(node) {
    const original = node.nodeValue;
    if (localizedText.get(node) === original) return;
    const localized = translate(original);
    localizedText.set(node, localized);
    if (localized !== original) {
      node.nodeValue = localized;
      node.parentElement.setAttribute("data-ko-ui", "");
    }
  }

  function visit(root) {
    if (!root.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) {
      if (!root.parentElement || root.parentElement.closest(protectedAreas)) return;
      translateText(root);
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
        translateText(node);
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
