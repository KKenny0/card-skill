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
const NUMBER_UNIT_RE = /(?<![A-Za-z0-9.])\d+(?:\.\d+)?[ \u00a0\u202f]?(?:%|‰|px|ms|s|GB|MB|KB|TB|GHz|MHz|kHz|Hz|fps|dpr|℃|°C|个月|小时|分钟|年|月|天|秒|次|条|页|卡|字|行|段|项|个|种|步|倍|元|万|亿)(?![A-Za-z0-9])/gu;

function formatReadingHtml(str) {
  if (!str) return '';
  return escapeHtml(str).replace(NUMBER_UNIT_RE, match => `<span class="nowrap-unit">${match}</span>`);
}

module.exports = { escapeHtml, escapePhrase, formatReadingHtml };
