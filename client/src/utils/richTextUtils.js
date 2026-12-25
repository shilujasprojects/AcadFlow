import React from 'react';

const ALLOWED_TAGS = new Set([
  'b', 'strong', 'i', 'em', 'u', 's', 'strike', 'del',
  'sub', 'sup', 'span', 'p', 'div', 'br', 'ul', 'ol', 'li', 'font',
]);

const ALLOWED_CSS = new Set([
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'text-decoration',
  'text-align',
  'color',
  'background-color',
  'line-height',
  'margin-bottom',
  'text-indent',
]);

export function isRichHtml(str) {
  if (!str || typeof str !== 'string') return false;
  return /<\/?(?:b|strong|i|em|u|s|strike|del|sub|sup|span|p|div|br|ul|ol|li|font)\b[^>]*>/i.test(str);
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function rawContentToEditorHtml(raw) {
  if (!raw) return '';
  if (isRichHtml(raw)) return sanitizeAcademicHtml(raw);
  // Convert legacy **bold** / *italic* and newlines to HTML for editing
  const escaped = escapeHtml(raw)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  const lines = escaped.split('\n');
  if (lines.length <= 1) return escaped;
  return lines.map((l) => `<div>${l || '<br>'}</div>`).join('');
}

function parseStyleStringToObj(styleStr = '') {
  const out = {};
  styleStr.split(';').forEach((decl) => {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) return;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!ALLOWED_CSS.has(prop) || !val) return;
    if (/expression|javascript:|url\(/i.test(val)) return;
    out[prop] = val;
  });
  return out;
}

function styleObjToString(obj) {
  return Object.entries(obj)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ');
}

function cleanNodeToHtml(node) {
  if (!node) return '';
  if (node.nodeType === 3) {
    return escapeHtml(node.textContent || '');
  }
  if (node.nodeType !== 1) return '';

  let tag = node.tagName.toLowerCase();
  if (!ALLOWED_TAGS.has(tag)) {
    return Array.from(node.childNodes).map(cleanNodeToHtml).join('');
  }

  if (tag === 'br') return '<br>';

  const styleObj = parseStyleStringToObj(node.getAttribute('style') || '');
  if (tag === 'font') {
    const face = node.getAttribute('face');
    const color = node.getAttribute('color');
    const size = node.getAttribute('size');
    if (face) styleObj['font-family'] = face;
    if (color) styleObj['color'] = color;
    if (size) {
      const sizeMap = { 1: '8pt', 2: '10pt', 3: '12pt', 4: '14pt', 5: '18pt', 6: '24pt', 7: '32pt' };
      if (sizeMap[size]) styleObj['font-size'] = sizeMap[size];
    }
    tag = 'span';
  }

  if (tag === 'p' || tag === 'div') {
    const alignAttr = node.getAttribute('align');
    if (alignAttr && ['left', 'center', 'right', 'justify'].includes(alignAttr.toLowerCase())) {
      styleObj['text-align'] = alignAttr.toLowerCase();
    }
  }

  const styleStr = styleObjToString(styleObj);
  const inner = Array.from(node.childNodes).map(cleanNodeToHtml).join('');
  return styleStr ? `<${tag} style="${styleStr.replace(/"/g, "'")}">${inner}</${tag}>` : `<${tag}>${inner}</${tag}>`;
}

export function sanitizeAcademicHtml(html) {
  if (!html || typeof html !== 'string') return '';
  if (typeof DOMParser === 'undefined') return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstChild;
  if (!root) return '';
  return Array.from(root.childNodes).map(cleanNodeToHtml).join('');
}

function cssStringToReactStyle(styleStr = '') {
  const obj = parseStyleStringToObj(styleStr);
  const reactStyle = {};
  for (const [k, v] of Object.entries(obj)) {
    const camel = k.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    reactStyle[camel] = v;
  }
  return reactStyle;
}

function domNodeToReact(node, key) {
  if (!node) return null;
  if (node.nodeType === 3) {
    return node.textContent;
  }
  if (node.nodeType !== 1) return null;

  let tag = node.tagName.toLowerCase();
  const children = Array.from(node.childNodes).map((c, i) => domNodeToReact(c, `${key}-${i}`));
  if (!ALLOWED_TAGS.has(tag)) {
    return <React.Fragment key={key}>{children}</React.Fragment>;
  }
  if (tag === 'br') return <br key={key} />;

  const style = cssStringToReactStyle(node.getAttribute('style') || '');
  if (tag === 'font') {
    const face = node.getAttribute('face');
    const color = node.getAttribute('color');
    if (face) style.fontFamily = face;
    if (color) style.color = color;
    tag = 'span';
  }
  if ((tag === 'p' || tag === 'div') && node.getAttribute('align')) {
    style.textAlign = node.getAttribute('align');
  }
  if (tag === 'p') {
    style.margin = style.margin || 0;
  }

  const Tag = tag;
  return (
    <Tag key={key} style={Object.keys(style).length ? style : undefined}>
      {children}
    </Tag>
  );
}

export function renderRichAcademicContent(raw) {
  if (!raw) return null;
  if (!isRichHtml(raw)) {
    return String(raw)
      .split('\n')
      .map((line, idx) => {
        const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
        return (
          <div key={idx} style={{ minHeight: line.trim() ? undefined : '0.8em' }}>
            {parts.map((part, pIdx) => {
              if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
                return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
              }
              if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                return <em key={pIdx}>{part.slice(1, -1)}</em>;
              }
              return <React.Fragment key={pIdx}>{part}</React.Fragment>;
            })}
          </div>
        );
      });
  }

  if (typeof DOMParser === 'undefined') return raw;
  const doc = new DOMParser().parseFromString(`<div>${raw}</div>`, 'text/html');
  const root = doc.body.firstChild;
  if (!root) return null;
  return Array.from(root.childNodes).map((n, i) => domNodeToReact(n, `rt-${i}`));
}
