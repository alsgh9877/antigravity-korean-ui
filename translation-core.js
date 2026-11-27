/* Pure UI text translation. Shared by renderer and native dialogs. */
function createKoreanTranslator(translations, patternDefinitions) {
  const normalizedTranslations = new Map(Object.entries(translations).map(([key, value]) => [key.replace(/\s+/g, " ").trim(), value]));
  const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = patternDefinitions.map(definition => {
    const source = definition.source.replace(/\s+/g, " ").trim();
    const parts = source.split(/\{\d+\}/);
    return {...definition, prefix: parts[0], specificity: parts.join("").length,
      expression: new RegExp("^" + parts.map(escapeRegex).join("([\\s\\S]*?)") + "$"),
      rawExpression: definition.preserve_markup === true
        ? new RegExp("^" + parts.map(part => escapeRegex(part).replace(/ /g, "\\s+")).join("([\\s\\S]*?)") + "$") : null};
  }).sort((a, b) => b.specificity - a.specificity);
  const inlinePatterns = patternDefinitions.filter(definition => definition.preserve_markup === true)
    .map(definition => ({source: definition.source.split("{0}"), target: definition.target.split("{0}")}))
    .filter(pattern => pattern.source.length === 2 && pattern.target.length === 2);

  function duration(value) {
    return value.replace(/(\d+(?:\.\d+)?)\s*(days?|d)(?=\b|\d)/g, "$1일 ")
      .replace(/(\d+(?:\.\d+)?)\s*(hours?|h)(?=\b|\d)/g, "$1시간 ")
      .replace(/(\d+(?:\.\d+)?)\s*(minutes?|mins?|m)(?=\b|\d)/g, "$1분 ")
      .replace(/(\d+(?:\.\d+)?)\s*(seconds?|secs?|s)(?=\b|\d)/g, "$1초 ")
      .replace(/,\s*/g, " ").replace(/\s+/g, " ").trim();
  }

  function translate(value, depth = 0) {
    const trimmed = value.trim();
    const normalized = trimmed.replace(/\s+/g, " ");
    const replacement = translations[trimmed] ?? normalizedTranslations.get(normalized);
    if (typeof replacement === "string") return value.replace(trimmed, () => replacement);
    if (depth < 3 && normalized.length <= 5000) {
      for (const pattern of patterns) {
        if (pattern.prefix && !normalized.startsWith(pattern.prefix)) continue;
        const match = pattern.rawExpression ? pattern.rawExpression.exec(trimmed) : pattern.expression.exec(normalized);
        if (!match) continue;
        const localized = pattern.target.replace(/\{(\d+)\}/g, (_, index) => {
          const captured = match[Number(index) + 1] ?? "";
          const format = pattern.formats?.[index];
          if (format === "duration") return duration(captured);
          if (format === "ui") return translate(captured, depth + 1);
          if (format === "ui-default" && ["No Project", "This Computer", "Remote", "None", "Default"].includes(captured)) return translate(captured, depth + 1);
          return captured;
        });
        return value.replace(trimmed, () => localized);
      }
    }
    if (/^\d+(?:\.\d+)?[dhms](?:\s*\d+(?:\.\d+)?[dhms])*$/.test(trimmed)) {
      return value.replace(trimmed, () => duration(trimmed));
    }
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
  // Only translate the fixed fragments around an opaque, emphasized value.
  translate.inlineParts = (before, after) => {
    const pattern = inlinePatterns.find(item => item.source[0] === before && item.source[1] === after);
    return pattern ? {before: pattern.target[0], after: pattern.target[1]} : null;
  };
  return translate;
}
