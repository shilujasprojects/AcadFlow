import zlib from 'zlib';
import crypto from 'crypto';
import JSZip from 'jszip';
import { xml2js } from 'xml-js';

function uid(prefix = 'bp') {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

const TWIP_TO_MM = 25.4 / 1440;
const PT_TO_MM = 25.4 / 72;

function roundMm(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.round(n * 10) / 10;
}

function normalizeFontFamily(rawFont = '') {
  const f = String(rawFont).toLowerCase();
  if (f.includes('times')) return 'Times New Roman';
  if (f.includes('georgia')) return 'Georgia';
  if (f.includes('garamond')) return 'Garamond';
  if (f.includes('cambria')) return 'Cambria';
  if (f.includes('arial') || f.includes('helvetica')) return 'Arial';
  if (f.includes('calibri')) return 'Arial';
  return 'Times New Roman';
}

function inferCitationStyle(lines) {
  const joined = lines.join('\n');
  if (/\[\d+\]\s+[A-Z]/.test(joined)) return 'IEEE';
  if (/\([A-Z][a-zA-Z]+(?:\s+et\s+al\.|\s*&\s*[A-Z][a-zA-Z]+)?,\s*\d{4}\)/.test(joined)) return 'APA';
  return 'IEEE';
}

function classifyLinesToBlueprint(rawLines = []) {
  const lines = rawLines
    .map((l) => String(l || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const foundPrelims = new Set();
  const chapters = [];
  let currentChapter = null;
  let hasSummary = false;
  let hasReferences = false;
  let hasRomanSignals = false;
  let hasArabicSignals = false;

  const prelimMatchers = [
    { type: 'declaration', regex: /^(declaration|declaration by the candidate)$/i, label: 'Declaration' },
    { type: 'certificate', regex: /^(bonafide\s+certificate|certificate|certificate of originality)$/i, label: 'Certificate' },
    { type: 'acknowledgement', regex: /^(acknowledgements?|acknowledgments?)$/i, label: 'Acknowledgement' },
    { type: 'abstract', regex: /^(abstract|executive abstract|synopsis)$/i, label: 'Abstract' },
    { type: 'toc', regex: /^(table of contents|contents)$/i, label: 'Table of Contents' },
    { type: 'list_of_figures', regex: /^list of figures$/i, label: 'List of Figures' },
    { type: 'list_of_tables', regex: /^list of tables$/i, label: 'List of Tables' },
    { type: 'abbreviations', regex: /^(list of abbreviations|abbreviations|acronyms)$/i, label: 'Abbreviations' },
    { type: 'notations', regex: /^(list of notations|notations|symbols)$/i, label: 'Notations' },
  ];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Page number signals (Roman vs Arabic standalone footer lines)
    if (/^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i.test(line)) {
      hasRomanSignals = true;
      continue;
    }

    // Preliminary page headings
    const prelimMatch = prelimMatchers.find((m) => m.regex.test(line));
    if (prelimMatch) {
      foundPrelims.add(prelimMatch.type);
      continue;
    }

    // Summary / Conclusion / References
    if (/^(summary|summary and conclusions?|conclusions?)$/i.test(line)) {
      hasSummary = true;
      currentChapter = null;
      continue;
    }
    if (/^(references|bibliography)$/i.test(line)) {
      hasReferences = true;
      currentChapter = null;
      continue;
    }

    // Chapter detection: "CHAPTER 1", "CHAPTER 1 - INTRODUCTION", "Chapter 2: Literature Survey"
    const chInline = line.match(/^chapter\s+(\d+|[ivx]+)\s*[:\-–—.]?\s*(.*)$/i);
    if (chInline) {
      let chTitle = (chInline[2] || '').trim();
      if (!chTitle && i + 1 < lines.length && lines[i + 1].length < 80 && !/^\d+\.\d+/.test(lines[i + 1])) {
        chTitle = lines[i + 1].trim();
        i += 1;
      }
      currentChapter = {
        id: uid('bp'),
        pageType: 'chapter',
        title: chTitle ? `Chapter ${chInline[1]} – ${chTitle}` : `Chapter ${chInline[1]}`,
        optional: true,
        isChapterContinuation: false,
        chapterTitle: chTitle || `CHAPTER ${chInline[1]}`,
        headings: [],
      };
      chapters.push(currentChapter);
      hasArabicSignals = true;
      continue;
    }

    // Numbered headings: 1.1 GENERAL, 1.3.1 Environmental Scope, etc.
    const numHeading = line.match(/^(\d+(?:\.\d+)+)\s+([A-Za-z].{1,85})$/);
    if (numHeading) {
      const parts = numHeading[1].split('.');
      const level = Math.max(1, parts.length - 1);
      const headingTitle = numHeading[2].trim();

      // Avoid adding TOC duplicate lines ending with page numbers like "1.1 General 1"
      if (/\s+\d+$/.test(headingTitle) && lines.some((l) => /^table of contents|contents$/i.test(l))) {
        const cleaned = headingTitle.replace(/\s+\d+$/, '').trim();
        if (!currentChapter) {
          currentChapter = {
            id: uid('bp'),
            pageType: 'chapter',
            title: `Chapter ${parts[0]}`,
            optional: true,
            isChapterContinuation: false,
            chapterTitle: `CHAPTER ${parts[0]}`,
            headings: [],
          };
          chapters.push(currentChapter);
        }
        if (!currentChapter.headings.some((h) => h.title.toLowerCase() === cleaned.toLowerCase())) {
          currentChapter.headings.push({ level, title: cleaned, optional: true });
        }
      } else {
        if (!currentChapter) {
          currentChapter = {
            id: uid('bp'),
            pageType: 'chapter',
            title: `Chapter ${parts[0]}`,
            optional: true,
            isChapterContinuation: false,
            chapterTitle: `CHAPTER ${parts[0]}`,
            headings: [],
          };
          chapters.push(currentChapter);
        }
        if (!currentChapter.headings.some((h) => h.title.toLowerCase() === headingTitle.toLowerCase())) {
          currentChapter.headings.push({ level, title: headingTitle, optional: true });
        }
      }
    }
  }

  // Build ordered blueprint
  const blueprint = [
    {
      id: uid('bp'),
      pageType: 'title_page',
      title: 'Title Page',
      optional: false,
      headings: [],
    },
  ];

  const prelimOrder = [
    ['declaration', 'Declaration'],
    ['certificate', 'Certificate'],
    ['acknowledgement', 'Acknowledgement'],
    ['abstract', 'Abstract'],
    ['toc', 'Table of Contents'],
    ['list_of_figures', 'List of Figures'],
    ['list_of_tables', 'List of Tables'],
    ['abbreviations', 'Abbreviations'],
    ['notations', 'Notations'],
  ];

  if (foundPrelims.size === 0) {
    // Minimal sensible preliminary defaults if sample had none detected
    blueprint.push(
      { id: uid('bp'), pageType: 'abstract', title: 'Abstract', optional: true, headings: [] },
      { id: uid('bp'), pageType: 'toc', title: 'Table of Contents', optional: true, headings: [] }
    );
  } else {
    for (const [pType, pTitle] of prelimOrder) {
      if (foundPrelims.has(pType)) {
        blueprint.push({ id: uid('bp'), pageType: pType, title: pTitle, optional: true, headings: [] });
      }
    }
  }

  if (chapters.length > 0) {
    blueprint.push(...chapters);
  } else {
    // Generic flexible starter chapter if sample text was scanned/minimal
    blueprint.push({
      id: uid('bp'),
      pageType: 'chapter',
      title: 'Chapter 1 – Introduction',
      optional: true,
      isChapterContinuation: false,
      chapterTitle: 'INTRODUCTION',
      headings: [{ level: 1, title: 'GENERAL', optional: true }],
    });
  }

  if (hasSummary) {
    blueprint.push({ id: uid('bp'), pageType: 'summary', title: 'Summary', optional: true, headings: [] });
  }
  if (hasReferences || chapters.length > 0) {
    blueprint.push({ id: uid('bp'), pageType: 'references', title: 'References', optional: true, headings: [] });
  }

  return {
    blueprint,
    detectedPrelimCount: foundPrelims.size,
    detectedChapterCount: chapters.length,
    citationStyle: inferCitationStyle(lines),
    hasRomanSignals,
    hasArabicSignals,
  };
}

// ==================== DOCX PARSER ====================

function findFirst(node, name) {
  if (!node || typeof node !== 'object') return null;
  if (node.name === name) return node;
  if (Array.isArray(node.elements)) {
    for (const el of node.elements) {
      const hit = findFirst(el, name);
      if (hit) return hit;
    }
  }
  return null;
}

function findAll(node, name, acc = []) {
  if (!node || typeof node !== 'object') return acc;
  if (node.name === name) acc.push(node);
  if (Array.isArray(node.elements)) {
    for (const el of node.elements) {
      findAll(el, name, acc);
    }
  }
  return acc;
}

function extractTextFromElement(el) {
  if (!el) return '';
  if (el.type === 'text') return el.text || '';
  if (!Array.isArray(el.elements)) return '';
  return el.elements.map(extractTextFromElement).join('');
}

export async function analyzeDocxSample(buffer, filename = 'sample.docx') {
  const zip = await JSZip.loadAsync(buffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid DOCX file: word/document.xml not found.');
  }

  const docXml = await docXmlFile.async('string');
  const docTree = xml2js(docXml, { compact: false });

  // Extract styles if present
  let defaultFont = 'Times New Roman';
  let defaultFontSize = 12;
  let defaultLineSpacing = 1.5;
  let defaultAlignment = 'justify';

  const stylesFile = zip.file('word/styles.xml');
  if (stylesFile) {
    try {
      const stylesXml = await stylesFile.async('string');
      const stylesTree = xml2js(stylesXml, { compact: false });
      const docDefaults = findFirst(stylesTree, 'w:docDefaults');
      if (docDefaults) {
        const rFonts = findFirst(docDefaults, 'w:rFonts');
        const fontAttr = rFonts?.attributes?.['w:ascii'] || rFonts?.attributes?.['w:hAnsi'];
        if (fontAttr) defaultFont = normalizeFontFamily(fontAttr);
        const sz = findFirst(docDefaults, 'w:sz');
        const szVal = Number(sz?.attributes?.['w:val']);
        if (szVal > 0) defaultFontSize = Math.round((szVal / 2) * 10) / 10;
        const spacing = findFirst(docDefaults, 'w:spacing');
        const lineVal = Number(spacing?.attributes?.['w:line']);
        if (lineVal > 0) defaultLineSpacing = Math.round((lineVal / 240) * 100) / 100;
      }

      const normalStyle = findAll(stylesTree, 'w:style').find(
        (s) => s.attributes?.['w:styleId'] === 'Normal'
      );
      if (normalStyle) {
        const rFonts = findFirst(normalStyle, 'w:rFonts');
        const fontAttr = rFonts?.attributes?.['w:ascii'] || rFonts?.attributes?.['w:hAnsi'];
        if (fontAttr) defaultFont = normalizeFontFamily(fontAttr);
        const sz = findFirst(normalStyle, 'w:sz');
        const szVal = Number(sz?.attributes?.['w:val']);
        if (szVal > 0) defaultFontSize = Math.round((szVal / 2) * 10) / 10;
        const spacing = findFirst(normalStyle, 'w:spacing');
        const lineVal = Number(spacing?.attributes?.['w:line']);
        if (lineVal > 0) defaultLineSpacing = Math.round((lineVal / 240) * 100) / 100;
        const jc = findFirst(normalStyle, 'w:jc');
        const jcVal = jc?.attributes?.['w:val'];
        if (jcVal === 'both' || jcVal === 'justify') defaultAlignment = 'justify';
        else if (['left', 'center', 'right'].includes(jcVal)) defaultAlignment = jcVal;
      }
    } catch {
      // ignore malformed styles.xml
    }
  }

  // Page dimensions & margins from sectPr
  let paperSize = 'A4';
  let orientation = 'portrait';
  const margins = { top: 25.4, bottom: 25.4, left: 31.75, right: 25.4 };
  let preliminaryNumbering = 'roman';

  const sectPrs = findAll(docTree, 'w:sectPr');
  if (sectPrs.length > 0) {
    const lastSect = sectPrs[sectPrs.length - 1];
    const pgSz = findFirst(lastSect, 'w:pgSz');
    if (pgSz?.attributes) {
      const w = Number(pgSz.attributes['w:w']);
      const h = Number(pgSz.attributes['w:h']);
      if (pgSz.attributes['w:orient'] === 'landscape' || (w && h && w > h)) {
        orientation = 'landscape';
      }
      if (w && Math.abs(w - 12240) < 250 && Math.abs(h - 15840) < 250) {
        paperSize = 'Letter';
      }
    }
    const pgMar = findFirst(lastSect, 'w:pgMar');
    if (pgMar?.attributes) {
      margins.top = roundMm(Number(pgMar.attributes['w:top']) * TWIP_TO_MM, 25.4);
      margins.bottom = roundMm(Number(pgMar.attributes['w:bottom']) * TWIP_TO_MM, 25.4);
      margins.left = roundMm(Number(pgMar.attributes['w:left']) * TWIP_TO_MM, 31.75);
      margins.right = roundMm(Number(pgMar.attributes['w:right']) * TWIP_TO_MM, 25.4);
    }

    const hasRoman = sectPrs.some((sp) => {
      const pn = findFirst(sp, 'w:pgNumType');
      return pn?.attributes?.['w:fmt'] === 'lowerRoman';
    });
    if (hasRoman) preliminaryNumbering = 'roman';
  }

  // Extract paragraph texts + run font statistics
  const paragraphs = findAll(docTree, 'w:p');
  const lines = [];
  const fontCounts = {};
  const sizeCounts = {};

  for (const p of paragraphs) {
    const text = findAll(p, 'w:t').map(extractTextFromElement).join('').trim();
    if (text) lines.push(text);

    for (const rf of findAll(p, 'w:rFonts')) {
      const f = rf.attributes?.['w:ascii'] || rf.attributes?.['w:hAnsi'];
      if (f) fontCounts[f] = (fontCounts[f] || 0) + 1;
    }
    for (const sz of findAll(p, 'w:sz')) {
      const v = Number(sz.attributes?.['w:val']);
      if (v >= 16 && v <= 36) sizeCounts[v / 2] = (sizeCounts[v / 2] || 0) + 1;
    }
  }

  const topFont = Object.entries(fontCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (topFont) defaultFont = normalizeFontFamily(topFont);
  const topSize = Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (topSize) defaultFontSize = Number(topSize);

  const classified = classifyLinesToBlueprint(lines);

  const baseName = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  return {
    name: `${baseName} Template`,
    description: `Draft academic template extracted from ${filename}. Review and customize all detected rules and optional sections before saving.`,
    templateScope: 'institutional',
    reportType: 'project_report',
    category: 'Institutional',
    documentType: 'report',
    academicLevel: 'All',
    department: 'General',
    institution: '',
    approvedSampleFilename: filename,
    guidelinesSummary: `Detected from ${filename}: ${paperSize} ${orientation}, ${defaultFont} ${defaultFontSize}pt, ${defaultLineSpacing} spacing, margins T:${margins.top}mm B:${margins.bottom}mm L:${margins.left}mm R:${margins.right}mm.`,
    formattingRules: {
      paperSize,
      orientation,
      fontFamily: defaultFont,
      fontSize: defaultFontSize,
      headingFontSize: Math.min(18, defaultFontSize + 2),
      lineSpacing: defaultLineSpacing,
      paragraphSpacing: 8,
      alignment: defaultAlignment,
      margins,
      preliminaryNumbering,
      mainNumbering: 'arabic',
      unnumberedPageTypes: ['title_page', 'declaration', 'certificate'],
      citationStyle: classified.citationStyle,
    },
    pageBlueprint: classified.blueprint,
    analysisReport: {
      sourceFormat: 'DOCX',
      totalLinesScanned: lines.length,
      detectedPreliminaryPages: classified.detectedPrelimCount,
      detectedChapters: classified.detectedChapterCount,
      notes: [
        'DOCX XML styles, page geometry, margins, and heading structure analyzed.',
        classified.detectedChapterCount === 0
          ? 'No explicit "CHAPTER X" headings were found; added a flexible starter chapter you can edit or remove.'
          : `Detected ${classified.detectedChapterCount} chapter section(s) from document headings.`,
      ],
    },
  };
}

// ==================== PDF PARSER ====================

function decodePdfLiteralString(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') { out += '\n'; i++; }
      else if (next === 'r') { out += '\r'; i++; }
      else if (next === 't') { out += '\t'; i++; }
      else if (next === '(' || next === ')' || next === '\\') { out += next; i++; }
      else if (/[0-7]/.test(next)) {
        const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)?.[0] || next;
        out += String.fromCharCode(parseInt(oct, 8));
        i += oct.length;
      } else {
        out += next;
        i++;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodePdfHexString(hexRaw) {
  const clean = hexRaw.replace(/[^0-9a-fA-F]/g, '');
  if (!clean) return '';
  // Check UTF-16BE BOM FEFF
  if (clean.toUpperCase().startsWith('FEFF')) {
    let s = '';
    for (let i = 4; i + 3 < clean.length; i += 4) {
      s += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    return s;
  }
  let s = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 126) s += String.fromCharCode(code);
  }
  return s;
}

function extractStreamsFromPdf(buffer) {
  const latin = buffer.toString('latin1');
  const streams = [];
  let idx = 0;

  while (true) {
    const streamPos = latin.indexOf('stream', idx);
    if (streamPos === -1) break;
    const afterKeyword = streamPos + 6;
    let dataStart = afterKeyword;
    if (latin[dataStart] === '\r' && latin[dataStart + 1] === '\n') dataStart += 2;
    else if (latin[dataStart] === '\n' || latin[dataStart] === '\r') dataStart += 1;
    else {
      idx = afterKeyword;
      continue;
    }

    const endPos = latin.indexOf('endstream', dataStart);
    if (endPos === -1) break;

    const dictHeader = latin.slice(Math.max(0, streamPos - 350), streamPos);
    let rawChunk = buffer.subarray(dataStart, endPos);

    if (/\/FlateDecode/i.test(dictHeader)) {
      try {
        rawChunk = zlib.inflateSync(rawChunk);
      } catch {
        try {
          rawChunk = zlib.inflateRawSync(rawChunk);
        } catch {
          rawChunk = Buffer.alloc(0);
        }
      }
    }

    if (rawChunk.length > 0) {
      streams.push(rawChunk.toString('latin1'));
    }
    idx = endPos + 9;
  }

  return { latin, streams };
}

export async function analyzePdfSample(buffer, filename = 'sample.pdf') {
  const { latin, streams } = extractStreamsFromPdf(buffer);

  // Detect MediaBox for page dimensions
  let paperSize = 'A4';
  let orientation = 'portrait';
  let pageWidthPt = 595.28;
  let pageHeightPt = 841.89;

  const mediaMatch = latin.match(/\/MediaBox\s*\[\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s*\]/);
  if (mediaMatch) {
    const w = Math.abs(Number(mediaMatch[3]) - Number(mediaMatch[1]));
    const h = Math.abs(Number(mediaMatch[4]) - Number(mediaMatch[2]));
    if (w > 100 && h > 100) {
      pageWidthPt = w;
      pageHeightPt = h;
      if (w > h) orientation = 'landscape';
      if (Math.abs(w - 612) < 15 && Math.abs(h - 792) < 15) paperSize = 'Letter';
    }
  }

  // Detect BaseFont declarations
  const fontHits = [...latin.matchAll(/\/BaseFont\s*\/([A-Za-z0-9_+\-]+)/g)].map((m) => m[1]);
  const fontCounts = {};
  for (const f of fontHits) {
    const norm = normalizeFontFamily(f);
    fontCounts[norm] = (fontCounts[norm] || 0) + 1;
  }
  const detectedFont = Object.entries(fontCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Times New Roman';

  // Extract text fragments, font sizes, and coordinates from decoded streams
  const extractedLines = [];
  const sizeCounts = {};
  const xCoords = [];
  const yCoords = [];

  for (const content of streams) {
    // Font size operators: /F1 12 Tf
    for (const m of content.matchAll(/\/[A-Za-z0-9_]+\s+(\d+(?:\.\d+)?)\s+Tf/g)) {
      const sz = Math.round(Number(m[1]) * 10) / 10;
      if (sz >= 8 && sz <= 20) sizeCounts[sz] = (sizeCounts[sz] || 0) + 1;
    }

    // Text matrix coordinates: a b c d x y Tm
    for (const m of content.matchAll(/[\d.-]+\s+[\d.-]+\s+[\d.-]+\s+[\d.-]+\s+([\d.-]+)\s+([\d.-]+)\s+Tm/g)) {
      const x = Number(m[1]);
      const y = Number(m[2]);
      if (x > 10 && x < pageWidthPt - 10) xCoords.push(x);
      if (y > 10 && y < pageHeightPt - 10) yCoords.push(y);
    }

    // Extract text operators inside BT ... ET blocks
    const textTokens = [];
    const literalRegex = /\(((?:\\.|[^\\)])*)\)\s*(?:Tj|'|")/g;
    for (const m of content.matchAll(literalRegex)) {
      const s = decodePdfLiteralString(m[1]).trim();
      if (s) textTokens.push(s);
    }

    const tjArrayRegex = /\[((?:[^\[\]]|\((?:\\.|[^\\)])*\))*)\]\s*TJ/g;
    for (const m of content.matchAll(tjArrayRegex)) {
      const inner = m[1];
      let combined = '';
      for (const part of inner.matchAll(/\(((?:\\.|[^\\)])*)\)|<([0-9a-fA-F]+)>/g)) {
        if (part[1] !== undefined) combined += decodePdfLiteralString(part[1]);
        else if (part[2] !== undefined) combined += decodePdfHexString(part[2]);
      }
      if (combined.trim()) textTokens.push(combined.trim());
    }

    if (textTokens.length > 0) {
      extractedLines.push(...textTokens);
    }
  }

  const bodyFontSize = Number(Object.entries(sizeCounts).sort((a, b) => b[1] - a[1])[0]?.[0]) || 12;
  const maxFontSize = Math.max(bodyFontSize + 2, ...Object.keys(sizeCounts).map(Number), 14);

  const minX = xCoords.length ? Math.min(...xCoords) : 90;
  const maxY = yCoords.length ? Math.max(...yCoords) : pageHeightPt - 72;
  const minY = yCoords.length ? Math.min(...yCoords) : 72;

  const leftMarginMm = roundMm(Math.min(45, Math.max(15, minX * PT_TO_MM)), 31.75);
  const topMarginMm = roundMm(Math.min(45, Math.max(15, (pageHeightPt - maxY) * PT_TO_MM)), 25.4);
  const bottomMarginMm = roundMm(Math.min(45, Math.max(15, minY * PT_TO_MM)), 25.4);

  const classified = classifyLinesToBlueprint(extractedLines);
  const baseName = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  return {
    name: `${baseName} Template`,
    description: `Draft academic template extracted from ${filename}. Review and customize all detected formatting rules and optional sections before saving.`,
    templateScope: 'institutional',
    reportType: 'project_report',
    category: 'Institutional',
    documentType: 'report',
    academicLevel: 'All',
    department: 'General',
    institution: '',
    approvedSampleFilename: filename,
    guidelinesSummary: `Detected from ${filename}: ${paperSize} ${orientation}, ${detectedFont} ${bodyFontSize}pt, margins T:${topMarginMm}mm L:${leftMarginMm}mm B:${bottomMarginMm}mm.`,
    formattingRules: {
      paperSize,
      orientation,
      fontFamily: detectedFont,
      fontSize: bodyFontSize,
      headingFontSize: Math.min(18, maxFontSize),
      lineSpacing: 1.5,
      paragraphSpacing: 8,
      alignment: 'justify',
      margins: {
        top: topMarginMm,
        bottom: bottomMarginMm,
        left: leftMarginMm,
        right: 25.4,
      },
      preliminaryNumbering: classified.hasRomanSignals ? 'roman' : 'roman',
      mainNumbering: 'arabic',
      unnumberedPageTypes: ['title_page', 'declaration', 'certificate'],
      citationStyle: classified.citationStyle,
    },
    pageBlueprint: classified.blueprint,
    analysisReport: {
      sourceFormat: 'PDF',
      totalLinesScanned: extractedLines.length,
      detectedPreliminaryPages: classified.detectedPrelimCount,
      detectedChapters: classified.detectedChapterCount,
      notes: [
        `PDF page geometry (${paperSize} ${orientation}) and font declarations (${detectedFont}, ~${bodyFontSize}pt) analyzed.`,
        extractedLines.length === 0
          ? 'This PDF appears scanned/image-based or uses custom font encoding; a clean editable starter blueprint was prepared for manual adjustment.'
          : `Scanned ${extractedLines.length} text fragment(s) and detected ${classified.detectedChapterCount} chapter(s).`,
      ],
    },
  };
}

export async function analyzeSampleDocument({ filename, dataBase64 }) {
  if (!filename || !dataBase64) {
    throw new Error('Sample filename and file data are required.');
  }

  const cleanBase64 = dataBase64.includes(',') ? dataBase64.split(',')[1] : dataBase64;
  const buffer = Buffer.from(cleanBase64, 'base64');
  const lower = filename.toLowerCase();

  if (lower.endsWith('.docx')) {
    return analyzeDocxSample(buffer, filename);
  }
  if (lower.endsWith('.pdf')) {
    return analyzePdfSample(buffer, filename);
  }
  throw new Error('Unsupported sample file format. Please upload a .pdf or .docx file.');
}
