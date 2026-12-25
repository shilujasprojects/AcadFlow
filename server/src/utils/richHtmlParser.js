import sax from 'sax';

export function isRichHtml(str) {
  if (!str || typeof str !== 'string') return false;
  return /<\/?(?:b|strong|i|em|u|s|strike|del|sub|sup|span|p|div|br|ul|ol|li|font)\b[^>]*>/i.test(str);
}

function parseStyleAttr(styleStr = '') {
  const out = {};
  styleStr.split(';').forEach((decl) => {
    const idx = decl.indexOf(':');
    if (idx === -1) return;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    if (prop && val) out[prop] = val;
  });
  return out;
}

function parseFontSizePt(val) {
  if (!val) return undefined;
  const str = String(val).trim().toLowerCase();
  const num = parseFloat(str);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  if (str.endsWith('px')) return Math.round(num * 0.75 * 10) / 10;
  return Math.round(num * 10) / 10;
}

function normalizeHexColor(val) {
  if (!val) return undefined;
  const s = String(val).trim();
  const hexMatch = s.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    return hex.toUpperCase();
  }
  const rgbMatch = s.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (rgbMatch) {
    return [rgbMatch[1], rgbMatch[2], rgbMatch[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return undefined;
}

function cleanFontName(raw) {
  if (!raw) return undefined;
  return raw.split(',')[0].replace(/['"]/g, '').trim() || undefined;
}

function parseMarkdownRuns(line, baseStyle) {
  const runs = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      runs.push({ ...baseStyle, text: line.slice(lastIdx, match.index) });
    }
    const tok = match[0];
    if (tok.startsWith('**')) {
      runs.push({ ...baseStyle, bold: true, text: tok.slice(2, -2) });
    } else {
      runs.push({ ...baseStyle, italic: true, text: tok.slice(1, -1) });
    }
    lastIdx = match.index + tok.length;
  }
  if (lastIdx < line.length) {
    runs.push({ ...baseStyle, text: line.slice(lastIdx) });
  }
  return runs;
}

/**
 * Parses plain text, bold/italic markdown, or sanitized WYSIWYG HTML into
 * paragraph objects: [{ align, lineSpacing, spacingAfter, runs: [{ text, bold, italic, underline, strike, subscript, superscript, fontFamily, fontSizePt, colorHex }] }]
 */
export function parseRichTextToParagraphs(raw, defaults = {}) {
  const defaultStyle = {
    bold: Boolean(defaults.bold),
    italic: Boolean(defaults.italic),
    underline: false,
    strike: false,
    subscript: false,
    superscript: false,
    fontFamily: defaults.fontFamily,
    fontSizePt: defaults.fontSizePt,
    colorHex: undefined,
  };

  if (!raw) return [];

  if (!isRichHtml(raw)) {
    return String(raw)
      .split('\n')
      .map((line) => ({
        align: defaults.align,
        lineSpacing: defaults.lineSpacing,
        spacingAfter: defaults.spacingAfter,
        runs: line ? parseMarkdownRuns(line, defaultStyle) : [{ ...defaultStyle, text: '' }],
      }));
  }

  const paragraphs = [];
  let currentPara = null;
  const styleStack = [{ ...defaultStyle }];
  const blockTags = new Set(['p', 'div', 'li']);

  const ensurePara = (align, lineSpacing) => {
    if (!currentPara) {
      currentPara = {
        align: align || defaults.align,
        lineSpacing: lineSpacing || defaults.lineSpacing,
        spacingAfter: defaults.spacingAfter,
        runs: [],
      };
    }
    return currentPara;
  };

  const flushPara = () => {
    if (currentPara) {
      paragraphs.push(currentPara);
      currentPara = null;
    }
  };

  const parser = sax.parser(false, { lowercase: true, trim: false });

  parser.onopentag = (node) => {
    const tag = node.name;
    if (tag === 'root') return;

    if (tag === 'br') {
      ensurePara();
      flushPara();
      return;
    }

    const attrs = node.attributes || {};
    const css = parseStyleAttr(attrs.style || '');
    const parentStyle = styleStack[styleStack.length - 1];
    const nextStyle = { ...parentStyle };

    if (tag === 'b' || tag === 'strong' || css['font-weight'] === 'bold' || Number(css['font-weight']) >= 600) {
      nextStyle.bold = true;
    }
    if (tag === 'i' || tag === 'em' || css['font-style'] === 'italic') {
      nextStyle.italic = true;
    }
    if (tag === 'u' || (css['text-decoration'] && css['text-decoration'].includes('underline'))) {
      nextStyle.underline = true;
    }
    if (tag === 's' || tag === 'strike' || tag === 'del' || (css['text-decoration'] && css['text-decoration'].includes('line-through'))) {
      nextStyle.strike = true;
    }
    if (tag === 'sub') {
      nextStyle.subscript = true;
      nextStyle.superscript = false;
    }
    if (tag === 'sup') {
      nextStyle.superscript = true;
      nextStyle.subscript = false;
    }
    if (css['font-family'] || attrs.face) {
      nextStyle.fontFamily = cleanFontName(css['font-family'] || attrs.face) || nextStyle.fontFamily;
    }
    if (css['font-size']) {
      nextStyle.fontSizePt = parseFontSizePt(css['font-size']) || nextStyle.fontSizePt;
    }
    if (css.color || attrs.color) {
      nextStyle.colorHex = normalizeHexColor(css.color || attrs.color) || nextStyle.colorHex;
    }

    styleStack.push(nextStyle);

    if (blockTags.has(tag)) {
      flushPara();
      const align = css['text-align'] || attrs.align || defaults.align;
      const lineSpacing = css['line-height'] ? parseFloat(css['line-height']) || defaults.lineSpacing : defaults.lineSpacing;
      const p = ensurePara(align, lineSpacing);
      if (tag === 'li') {
        p.runs.push({ ...nextStyle, text: '• ' });
      }
    }
  };

  parser.ontext = (text) => {
    if (!text) return;
    const p = ensurePara();
    const curStyle = styleStack[styleStack.length - 1];
    p.runs.push({ ...curStyle, text });
  };

  parser.onclosetag = (tag) => {
    if (tag === 'root' || tag === 'br') return;
    if (styleStack.length > 1) styleStack.pop();
    if (blockTags.has(tag)) {
      flushPara();
    }
  };

  parser.write(`<root>${raw}</root>`).close();
  flushPara();

  return paragraphs.length > 0
    ? paragraphs
    : [{ align: defaults.align, lineSpacing: defaults.lineSpacing, spacingAfter: defaults.spacingAfter, runs: [{ ...defaultStyle, text: '' }] }];
}
