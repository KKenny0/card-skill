/**
 * HTML entity escaping for safe template injection.
 */

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>"']/g, ch => ESCAPE_MAP[ch]);
}

/**
 * Escape plain text for HTML, but preserve intentional <br> and <span class="accent">
 * tags used in big mode phrases.
 */
function escapePhrase(text) {
  if (!text) return '';
  // Split on allowed tags, escape the text segments between them
  const parts = text.split(/(<br\s*\/?>|<span\s+class=["']accent[-\w]*["']>|<\/span>)/i);
  return parts.map((part, i) => {
    if (/^<br\s*\/?>$/i.test(part)) return '<br>';
    if (/^<span\s+class=["']accent[-\w]*["']>$/i.test(part)) return part;
    if (/^<\/span>$/i.test(part)) return '</span>';
    return escapeHtml(part);
  }).join('');
}

/**
 * Escape plain text for HTML and keep number+unit tokens unbroken across line wraps
 * without altering any character or explicit newline.
 */
const NUMBER_UNIT_RE = /(?<![A-Za-z0-9.,])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?[ \u00a0\u202f]?(?:个月|小时|分钟|厘米|毫米|公里|千米|千克|英寸|°C|GHz|MHz|kHz|Hz|GB|MB|KB|TB|fps|dpr|px|ms|%|‰|℃|s|年|月|天|秒|次|条|页|卡|字|行|段|项|个|种|步|倍|元|万|亿|米|道|份|张|篇|句|款|家|人|周|岁|级|度|块|斤|克|寸)(?![A-Za-z0-9])/gu;

const PROPER_NAME_RE = /(?<![A-Za-z0-9])[A-Z][A-Za-z0-9]*(?: (?:(?:with|to|of|for|in) [A-Z][A-Za-z0-9]*|[A-Z][A-Za-z0-9]*|\d+)){1,2}(?![A-Za-z0-9])/g;
const ZH_WORD_SEGMENTER = new Intl.Segmenter('zh-CN', { granularity: 'word' });
const CLOSING_PUNCT_RE = /^[。，、；：？！）」》”’）\].,;:!?]+$/u;
const OPENING_PUNCT_RE = /^[「《“‘（(\[]+$/u;
const PURE_CJK_2_3_RE = /^[\u3400-\u9fff]{2,3}$/u;
const PURE_CJK_1_RE = /^[\u3400-\u9fff]$/u;

function formatReadingHtml(str) {
  if (!str) return '';
  return escapeHtml(str).replace(NUMBER_UNIT_RE, match => `<span class="nowrap-unit">${match}</span>`);
}

function formatPosterReadingLine(plainLine) {
  if (!plainLine) return '';

  const spans = [];
  for (const match of plainLine.matchAll(NUMBER_UNIT_RE)) {
    spans.push({ start: match.index, end: match.index + match[0].length, type: 'num-unit', text: match[0] });
  }
  for (const match of plainLine.matchAll(PROPER_NAME_RE)) {
    if (match[0].length <= 18) {
      spans.push({ start: match.index, end: match.index + match[0].length, type: 'proper', text: match[0] });
    }
  }
  spans.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

  const nonOverlapping = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start >= cursor) {
      nonOverlapping.push(span);
      cursor = span.end;
    }
  }

  const tokens = [];
  let pos = 0;
  const pushPlainText = (chunk) => {
    if (!chunk) return;
    for (const seg of ZH_WORD_SEGMENTER.segment(chunk)) {
      const s = seg.segment;
      if (PURE_CJK_2_3_RE.test(s)) {
        tokens.push({ type: 'cjk-word', text: s, keep: true });
      } else if (CLOSING_PUNCT_RE.test(s)) {
        tokens.push({ type: 'close-punct', text: s, keep: false });
      } else if (OPENING_PUNCT_RE.test(s)) {
        tokens.push({ type: 'open-punct', text: s, keep: false });
      } else if (PURE_CJK_1_RE.test(s)) {
        tokens.push({ type: 'cjk-char', text: s, keep: false });
      } else {
        tokens.push({ type: 'other', text: s, keep: false });
      }
    }
  };

  for (const span of nonOverlapping) {
    if (span.start > pos) pushPlainText(plainLine.slice(pos, span.start));
    tokens.push({ type: span.type, text: span.text, keep: true });
    pos = span.end;
  }
  if (pos < plainLine.length) pushPlainText(plainLine.slice(pos));

  const mergedOpen = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const cur = tokens[i];
    if (cur.type === 'open-punct' && i + 1 < tokens.length) {
      const next = tokens[i + 1];
      if (next.type === 'cjk-word' || next.type === 'cjk-char') {
        mergedOpen.push({ type: 'keep-group', html: escapeHtml(cur.text + next.text), keep: true });
        i += 1;
        continue;
      }
      if (next.type === 'proper') {
        mergedOpen.push({ type: 'keep-group', html: escapeHtml(cur.text + next.text.replace(/ /g, '\u00a0')), keep: true });
        i += 1;
        continue;
      }
      if (next.type === 'num-unit') {
        mergedOpen.push({
          type: 'keep-group',
          html: `${escapeHtml(cur.text)}<span class="nowrap-unit">${escapeHtml(next.text)}</span>`,
          keep: true,
        });
        i += 1;
        continue;
      }
    }
    mergedOpen.push(cur);
  }

  const finalTokens = [];
  for (let i = 0; i < mergedOpen.length; i += 1) {
    const cur = mergedOpen[i];
    if (cur.type === 'close-punct' && finalTokens.length > 0) {
      const prev = finalTokens[finalTokens.length - 1];
      if (prev.type === 'keep-group') {
        prev.html += escapeHtml(cur.text);
        continue;
      }
      if (prev.type === 'cjk-word' || prev.type === 'cjk-char') {
        finalTokens[finalTokens.length - 1] = {
          type: 'keep-group',
          html: escapeHtml(prev.text + cur.text),
          keep: true,
        };
        continue;
      }
      if (prev.type === 'num-unit') {
        finalTokens[finalTokens.length - 1] = {
          type: 'keep-group',
          html: `<span class="nowrap-unit">${escapeHtml(prev.text)}</span>${escapeHtml(cur.text)}`,
          keep: true,
        };
        continue;
      }
      if (prev.type === 'proper') {
        finalTokens[finalTokens.length - 1] = {
          type: 'keep-group',
          html: escapeHtml(prev.text.replace(/ /g, '\u00a0') + cur.text),
          keep: true,
        };
        continue;
      }
    }
    finalTokens.push(cur);
  }

  return finalTokens.map(tok => {
    if (tok.type === 'num-unit') {
      return `<span class="nowrap-unit">${escapeHtml(tok.text)}</span>`;
    }
    if (tok.type === 'proper') {
      return escapeHtml(tok.text.replace(/ /g, '\u00a0'));
    }
    if (tok.type === 'keep-group') {
      return `<span class="keep-word">${tok.html}</span>`;
    }
    if (tok.type === 'cjk-word' && tok.keep) {
      return `<span class="keep-word">${escapeHtml(tok.text)}</span>`;
    }
    return escapeHtml(tok.text);
  }).join('');
}

function formatPosterReadingHtml(str) {
  if (!str) return '';
  return String(str).split('\n').map(line => formatPosterReadingLine(line)).join('\n');
}

module.exports = { escapeHtml, escapePhrase, formatReadingHtml, formatPosterReadingHtml };
