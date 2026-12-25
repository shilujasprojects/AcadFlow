import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ButtonGroup, Form } from 'react-bootstrap';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Indent,
  Italic,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
} from 'lucide-react';
import { rawContentToEditorHtml, sanitizeAcademicHtml } from '../../utils/richTextUtils';

const FONT_FAMILIES = [
  'Times New Roman',
  'Georgia',
  'Garamond',
  'Cambria',
  'Arial',
  'Courier New',
];

const FONT_SIZES = ['9pt', '10pt', '10.5pt', '11pt', '12pt', '13pt', '14pt', '16pt', '18pt', '20pt', '24pt'];

const TEXT_COLORS = [
  { label: 'Black', value: '#000000' },
  { label: 'Navy', value: '#1e3a8a' },
  { label: 'Slate', value: '#334155' },
  { label: 'Teal', value: '#0f766e' },
  { label: 'Crimson', value: '#b91c1c' },
];

export default function RichAcademicTextEditor({
  value = '',
  onChange,
  placeholder = 'Write or paste content, then select any word/sentence to style...',
  minHeight = 110,
  // Optional block-level paragraph controls (used in Chapter/Summary/Custom blocks)
  showParagraphControls = false,
  align,
  onChangeAlign,
  lineSpacing,
  onChangeLineSpacing,
  spacingAfter,
  onChangeSpacingAfter,
  firstLineIndent,
  onChangeFirstLineIndent,
}) {
  const editorRef = useRef(null);
  const savedRangeRef = useRef(null);
  const lastEmittedRef = useRef(null);

  const [activeMarks, setActiveMarks] = useState({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    sub: false,
    sup: false,
  });
  const [selFontFamily, setSelFontFamily] = useState('');
  const [selFontSize, setSelFontSize] = useState('');
  const [selColor, setSelColor] = useState('#000000');

  // Sync external value changes into contentEditable without resetting cursor on user typing
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value === lastEmittedRef.current) return;
    const html = rawContentToEditorHtml(value);
    if (el.innerHTML !== html) {
      el.innerHTML = html;
    }
    lastEmittedRef.current = value;
  }, [value]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const clean = sanitizeAcademicHtml(el.innerHTML);
    lastEmittedRef.current = clean;
    onChange?.(clean);
  }, [onChange]);

  const saveSelection = useCallback(() => {
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (el.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const el = editorRef.current;
    if (!el) return false;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return false;
    if (savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return true;
    }
    return false;
  }, []);

  const refreshActiveMarks = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || sel.rangeCount === 0) return;
    if (!el.contains(sel.anchorNode)) return;

    saveSelection();
    try {
      setActiveMarks({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strike: document.queryCommandState('strikeThrough'),
        sub: document.queryCommandState('subscript'),
        sup: document.queryCommandState('superscript'),
      });
    } catch {
      // ignore browser queryCommandState quirks
    }

    const node = sel.anchorNode?.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
    if (node && el.contains(node)) {
      const computed = window.getComputedStyle(node);
      if (computed.fontFamily) {
        const matched = FONT_FAMILIES.find((f) => computed.fontFamily.toLowerCase().includes(f.toLowerCase()));
        setSelFontFamily(matched || '');
      }
      if (computed.fontSize) {
        const px = parseFloat(computed.fontSize);
        if (Number.isFinite(px)) {
          const pt = Math.round(px * 0.75 * 10) / 10;
          const ptStr = `${pt}pt`;
          setSelFontSize(FONT_SIZES.includes(ptStr) ? ptStr : '');
        }
      }
    }
  }, [saveSelection]);

  const execFormat = (command, val = null) => {
    restoreSelection();
    document.execCommand(command, false, val);
    saveSelection();
    refreshActiveMarks();
    emitChange();
  };

  const applyInlineStyle = (stylePatch) => {
    restoreSelection();
    const sel = window.getSelection();
    const el = editorRef.current;
    if (!sel || !el || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    if (range.collapsed) {
      // Wrap an empty/zero-width span or apply to enclosing span if cursor inside one
      const anchorEl = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
      if (anchorEl && anchorEl !== el && anchorEl.tagName === 'SPAN') {
        Object.assign(anchorEl.style, stylePatch);
        emitChange();
        return;
      }
      const span = document.createElement('span');
      Object.assign(span.style, stylePatch);
      span.appendChild(document.createTextNode('\u200B'));
      range.insertNode(span);
      const nextRange = document.createRange();
      nextRange.setStart(span.firstChild, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      savedRangeRef.current = nextRange.cloneRange();
      emitChange();
      return;
    }

    const span = document.createElement('span');
    Object.assign(span.style, stylePatch);
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);

    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    savedRangeRef.current = nextRange.cloneRange();
    refreshActiveMarks();
    emitChange();
  };

  const handleAlignmentClick = (alignment) => {
    const cmdMap = {
      left: 'justifyLeft',
      center: 'justifyCenter',
      right: 'justifyRight',
      justify: 'justifyFull',
    };
    const sel = window.getSelection();
    const el = editorRef.current;
    if (sel && el && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      execFormat(cmdMap[alignment]);
    }
    onChangeAlign?.(alignment);
  };

  const handleClearFormatting = () => {
    restoreSelection();
    document.execCommand('removeFormat', false, null);
    const sel = window.getSelection();
    const el = editorRef.current;
    if (sel && el && sel.rangeCount > 0 && !sel.getRangeAt(0).collapsed) {
      const range = sel.getRangeAt(0);
      if (el.contains(range.commonAncestorContainer)) {
        const plain = range.toString();
        range.deleteContents();
        range.insertNode(document.createTextNode(plain));
      }
    }
    refreshActiveMarks();
    emitChange();
  };

  return (
    <div className="border rounded bg-body overflow-hidden">
      {/* Rich Text & Selection Formatting Toolbar */}
      <div className="p-1 border-bottom bg-body-tertiary d-flex flex-wrap align-items-center gap-1">
        {/* Font Family for selected text */}
        <Form.Select
          size="sm"
          style={{ width: '132px', fontSize: '12px' }}
          value={selFontFamily}
          onMouseDown={saveSelection}
          onChange={(e) => {
            const val = e.target.value;
            setSelFontFamily(val);
            if (val) applyInlineStyle({ fontFamily: `${val}, serif` });
          }}
          title="Font Family (select text first)"
        >
          <option value="">Font...</option>
          {FONT_FAMILIES.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </Form.Select>

        {/* Font Size for selected text */}
        <Form.Select
          size="sm"
          style={{ width: '78px', fontSize: '12px' }}
          value={selFontSize}
          onMouseDown={saveSelection}
          onChange={(e) => {
            const val = e.target.value;
            setSelFontSize(val);
            if (val) applyInlineStyle({ fontSize: val });
          }}
          title="Font Size (select text first)"
        >
          <option value="">Size</option>
          {FONT_SIZES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Form.Select>

        {/* Inline Style Buttons */}
        <ButtonGroup size="sm">
          <Button
            type="button"
            variant={activeMarks.bold ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('bold'); }}
            title="Bold (selected text)"
          >
            <Bold size={13} />
          </Button>
          <Button
            type="button"
            variant={activeMarks.italic ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('italic'); }}
            title="Italic (selected text)"
          >
            <Italic size={13} />
          </Button>
          <Button
            type="button"
            variant={activeMarks.underline ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('underline'); }}
            title="Underline (selected text)"
          >
            <Underline size={13} />
          </Button>
          <Button
            type="button"
            variant={activeMarks.strike ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('strikeThrough'); }}
            title="Strikethrough (selected text)"
          >
            <Strikethrough size={13} />
          </Button>
        </ButtonGroup>

        {/* Subscript / Superscript */}
        <ButtonGroup size="sm">
          <Button
            type="button"
            variant={activeMarks.sub ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('subscript'); }}
            title="Subscript (e.g. H₂O)"
          >
            <Subscript size={13} />
          </Button>
          <Button
            type="button"
            variant={activeMarks.sup ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); execFormat('superscript'); }}
            title="Superscript (e.g. m², 10⁶)"
          >
            <Superscript size={13} />
          </Button>
        </ButtonGroup>

        {/* Text Color */}
        <Form.Select
          size="sm"
          style={{ width: '82px', fontSize: '12px' }}
          value={selColor}
          onMouseDown={saveSelection}
          onChange={(e) => {
            const val = e.target.value;
            setSelColor(val);
            applyInlineStyle({ color: val });
          }}
          title="Text Color (selected text)"
        >
          {TEXT_COLORS.map((c) => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </Form.Select>

        {/* Sentence / Paragraph Alignment */}
        <ButtonGroup size="sm">
          <Button
            type="button"
            variant={align === 'left' ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); handleAlignmentClick('left'); }}
            title="Align Left (sentence/paragraph)"
          >
            <AlignLeft size={13} />
          </Button>
          <Button
            type="button"
            variant={align === 'center' ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); handleAlignmentClick('center'); }}
            title="Align Center"
          >
            <AlignCenter size={13} />
          </Button>
          <Button
            type="button"
            variant={align === 'right' ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); handleAlignmentClick('right'); }}
            title="Align Right"
          >
            <AlignRight size={13} />
          </Button>
          <Button
            type="button"
            variant={!align || align === 'justify' ? 'primary' : 'outline-secondary'}
            className="px-2 py-1"
            onMouseDown={(e) => { e.preventDefault(); handleAlignmentClick('justify'); }}
            title="Justify"
          >
            <AlignJustify size={13} />
          </Button>
        </ButtonGroup>

        {/* Clear Formatting */}
        <Button
          type="button"
          size="sm"
          variant="outline-secondary"
          className="px-2 py-1"
          onMouseDown={(e) => { e.preventDefault(); handleClearFormatting(); }}
          title="Clear formatting on selection"
        >
          <Eraser size={13} />
        </Button>

        {/* Per-Paragraph Line Spacing, Gap & First-Line Indent */}
        {showParagraphControls && (
          <div className="d-flex flex-wrap align-items-center gap-1 ms-auto">
            <Form.Select
              size="sm"
              style={{ width: '98px', fontSize: '11px' }}
              value={lineSpacing ?? ''}
              onChange={(e) => onChangeLineSpacing?.(e.target.value ? Number(e.target.value) : undefined)}
              title="Line spacing for this paragraph"
            >
              <option value="">Line: Page</option>
              <option value={1.0}>Line: 1.0</option>
              <option value={1.15}>Line: 1.15</option>
              <option value={1.35}>Line: 1.35</option>
              <option value={1.5}>Line: 1.5</option>
              <option value={1.75}>Line: 1.75</option>
              <option value={2.0}>Line: 2.0</option>
            </Form.Select>

            <Form.Select
              size="sm"
              style={{ width: '92px', fontSize: '11px' }}
              value={spacingAfter ?? ''}
              onChange={(e) => onChangeSpacingAfter?.(e.target.value === '' ? undefined : Number(e.target.value))}
              title="Bottom spacing after this paragraph"
            >
              <option value="">Gap: Page</option>
              <option value={0}>Gap: 0px</option>
              <option value={4}>Gap: 4px</option>
              <option value={8}>Gap: 8px</option>
              <option value={12}>Gap: 12px</option>
              <option value={18}>Gap: 18px</option>
              <option value={24}>Gap: 24px</option>
            </Form.Select>

            <Button
              type="button"
              size="sm"
              variant={firstLineIndent ? 'primary' : 'outline-secondary'}
              className="px-2 py-1"
              onClick={() => onChangeFirstLineIndent?.(!firstLineIndent)}
              title="Toggle First-Line Paragraph Indent"
            >
              <Indent size={13} />
            </Button>
          </div>
        )}
      </div>

      {/* Editable WYSIWYG Area */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        className="p-2 rich-academic-editable"
        style={{
          minHeight: `${minHeight}px`,
          outline: 'none',
          fontSize: '14px',
          lineHeight: lineSpacing || 1.5,
          textAlign: align || 'left',
          overflowY: 'auto',
          maxHeight: '320px',
        }}
        onInput={emitChange}
        onKeyUp={refreshActiveMarks}
        onMouseUp={refreshActiveMarks}
        onBlur={() => {
          saveSelection();
          emitChange();
        }}
      />
    </div>
  );
}
