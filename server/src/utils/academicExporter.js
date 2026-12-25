import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  NumberFormat,
  Packer,
  PageNumber,
  Paragraph,
  SectionType,
  ShadingType,
  Tab,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  computeDocumentStructure,
  formatReferenceEntry,
  getDefaultPageSettings,
} from './academicDocEngine.js';
import { parseRichTextToParagraphs } from './richHtmlParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const MM_TO_PT = 2.83464567;
const MM_TO_TWIP = 56.6929134;
const PX_TO_PT = 0.75;
const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const A4_WIDTH_TWIP = 11906;
const A4_HEIGHT_TWIP = 16838;

function mmToPt(mm, fallback = 72) {
  return Number.isFinite(Number(mm)) ? Number(mm) * MM_TO_PT : fallback;
}

function mmToTwip(mm, fallback = 1440) {
  return Number.isFinite(Number(mm)) ? Math.round(Number(mm) * MM_TO_TWIP) : fallback;
}

function resolveDocxFont(fontFamily) {
  const f = (fontFamily || 'Times New Roman').toLowerCase();
  if (f.includes('georgia')) return 'Georgia';
  if (f.includes('garamond')) return 'Garamond';
  if (f.includes('cambria')) return 'Cambria';
  if (f.includes('arial')) return 'Arial';
  return 'Times New Roman';
}

function resolvePdfFonts(fontFamily) {
  const f = (fontFamily || '').toLowerCase();
  if (f.includes('courier')) {
    return {
      regular: 'Courier',
      bold: 'Courier-Bold',
      italic: 'Courier-Oblique',
      boldItalic: 'Courier-BoldOblique',
    };
  }
  if (f.includes('arial') || f.includes('helvetica') || f.includes('sans')) {
    return {
      regular: 'Helvetica',
      bold: 'Helvetica-Bold',
      italic: 'Helvetica-Oblique',
      boldItalic: 'Helvetica-BoldOblique',
    };
  }
  return {
    regular: 'Times-Roman',
    bold: 'Times-Bold',
    italic: 'Times-Italic',
    boldItalic: 'Times-BoldItalic',
  };
}

function loadImageAsset(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;

  try {
    if (imageUrl.startsWith('data:image/')) {
      const match = imageUrl.match(/^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i);
      if (!match) return null;
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      return {
        buffer: Buffer.from(match[2], 'base64'),
        type: ext,
      };
    }

    if (imageUrl.includes('/api/documents/assets/')) {
      const filename = path.basename(imageUrl.split('?')[0]);
      const fullPath = path.join(UPLOADS_DIR, filename);
      if (!fs.existsSync(fullPath)) return null;
      const extRaw = path.extname(filename).replace('.', '').toLowerCase();
      const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
      if (!['png', 'jpg', 'gif', 'bmp'].includes(ext)) return null;
      return {
        buffer: fs.readFileSync(fullPath),
        type: ext,
      };
    }
  } catch (err) {
    console.warn('Could not load image asset:', err.message);
  }
  return null;
}

function parseInlineSegments(text, baseBold = false, baseItalic = false) {
  if (!text) return [];
  const segments = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, match.index),
        bold: baseBold,
        italic: baseItalic,
      });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({
        text: token.slice(2, -2),
        bold: true,
        italic: baseItalic,
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push({
        text: token.slice(1, -1),
        bold: baseBold,
        italic: true,
      });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      text: text.slice(lastIndex),
      bold: baseBold,
      italic: baseItalic,
    });
  }
  return segments;
}

function stripInlineMarkers(text) {
  if (!text) return '';
  return String(text)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
}

function getSliceForListPage(entries, pageData) {
  const start = Math.max(0, Number(pageData?.startEntryIndex) || 0);
  const max = Number(pageData?.maxEntriesPerPage) || 0;
  if (start === 0 && max <= 0) return entries;
  if (max > 0) return entries.slice(start, start + max);
  return entries.slice(start);
}

// ==================== PDF EXPORTER ====================

function drawPdfInlineParagraph(doc, text, fonts, options = {}) {
  const {
    fontSize = 12,
    lineGap = 4,
    align = 'justify',
    bold = false,
    italic = false,
    firstLineIndent = false,
    spacingAfter = 0,
    x,
    width,
  } = options;

  const paragraphs = parseRichTextToParagraphs(text, {
    bold,
    italic,
    align,
    fontSizePt: fontSize,
  });

  paragraphs.forEach((para) => {
    const runs = para.runs.filter((r) => r.text !== undefined);
    if (runs.length === 0 || (runs.length === 1 && !runs[0].text.trim())) {
      doc.moveDown(0.5);
      return;
    }

    const paraAlign = para.align || align;
    const paraLineGap = para.lineSpacing ? Math.max(1, (para.lineSpacing - 1) * fontSize) : lineGap;
    const indentOffset = firstLineIndent ? 20 : 0;

    runs.forEach((seg, idx) => {
      const segFonts = seg.fontFamily ? resolvePdfFonts(seg.fontFamily) : fonts;
      const fontName =
        seg.bold && seg.italic
          ? segFonts.boldItalic
          : seg.bold
          ? segFonts.bold
          : seg.italic
          ? segFonts.italic
          : segFonts.regular;

      const basePt = seg.fontSizePt || fontSize;
      const renderPt = seg.subscript || seg.superscript ? Math.max(7, Math.round(basePt * 0.72 * 10) / 10) : basePt;
      const isLast = idx === runs.length - 1;
      const yShift = seg.subscript ? basePt * 0.22 : seg.superscript ? -basePt * 0.25 : 0;
      const hexColor = seg.colorHex ? `#${seg.colorHex}` : '#000000';

      doc.font(fontName).fontSize(renderPt).fillColor(hexColor);
      const startX = idx === 0 ? x + indentOffset : undefined;
      const drawY = idx === 0 ? doc.y + yShift : yShift !== 0 ? doc.y + yShift : undefined;

      doc.text(seg.text, startX, drawY, {
        width: idx === 0 ? width - indentOffset : width,
        align: paraAlign,
        lineGap: paraLineGap,
        underline: Boolean(seg.underline),
        strike: Boolean(seg.strike),
        continued: !isLast,
      });

      if (yShift !== 0 && !isLast) {
        doc.y -= yShift;
      }
    });

    if (spacingAfter > 0) {
      doc.y += spacingAfter * 0.4;
    }
  });
}

function drawPdfTable(doc, tableBlock, tableNumber, fonts, contentLeft, contentWidth, baseFontSize) {
  const caption = `${tableNumber}${tableBlock.caption ? ` ${tableBlock.caption}` : ''}`;
  const tableWidthRatio = Math.min(100, Math.max(30, Number(tableBlock.widthPercent) || 100)) / 100;
  const totalWidth = contentWidth * tableWidthRatio;
  const align = tableBlock.alignment || 'center';
  const startX =
    align === 'left'
      ? contentLeft
      : align === 'right'
      ? contentLeft + (contentWidth - totalWidth)
      : contentLeft + (contentWidth - totalWidth) / 2;

  doc.moveDown(0.4);
  doc
    .font(fonts.bold)
    .fontSize(Math.max(10, baseFontSize - 0.5))
    .fillColor('#000000')
    .text(caption, contentLeft, doc.y, { width: contentWidth, align: 'center' });
  doc.moveDown(0.35);

  const headers = Array.isArray(tableBlock.headers) ? tableBlock.headers : [];
  const rows = Array.isArray(tableBlock.rows) ? tableBlock.rows : [];
  const allRows = headers.length > 0 ? [headers, ...rows] : rows;
  const colCount = Math.max(1, ...allRows.map((r) => r.length));
  const colWidth = totalWidth / colCount;
  const cellFontSize = Math.max(8, Number(tableBlock.fontSize) || Math.min(10.5, baseFontSize - 1));
  const merges = Array.isArray(tableBlock.merges) ? tableBlock.merges : [];

  // Build occupied map for merged cells (row 0 = header if headers present)
  const occupied = new Set();
  const mergeLookup = {};
  for (const m of merges) {
    const r = Number(m.row);
    const c = Number(m.col);
    const rs = Math.max(1, Number(m.rowSpan) || 1);
    const cs = Math.max(1, Number(m.colSpan) || 1);
    mergeLookup[`${r}:${c}`] = { rowSpan: rs, colSpan: cs };
    for (let rr = r; rr < r + rs; rr++) {
      for (let cc = c; cc < c + cs; cc++) {
        if (rr !== r || cc !== c) occupied.add(`${rr}:${cc}`);
      }
    }
  }

  let curY = doc.y;
  const rowHeights = allRows.map((row, rIdx) => {
    let maxH = 22;
    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      if (occupied.has(`${rIdx}:${cIdx}`)) continue;
      const m = mergeLookup[`${rIdx}:${cIdx}`];
      const cs = m ? m.colSpan : 1;
      const cellText = String(row[cIdx] ?? '');
      doc.font(rIdx === 0 && headers.length > 0 ? fonts.bold : fonts.regular).fontSize(cellFontSize);
      const h = doc.heightOfString(cellText || ' ', { width: colWidth * cs - 10 });
      if (!m || m.rowSpan === 1) {
        maxH = Math.max(maxH, h + 10);
      }
    }
    return maxH;
  });

  allRows.forEach((row, rIdx) => {
    const isHeader = rIdx === 0 && headers.length > 0;
    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      if (occupied.has(`${rIdx}:${cIdx}`)) continue;
      const m = mergeLookup[`${rIdx}:${cIdx}`] || { rowSpan: 1, colSpan: 1 };
      const cellX = startX + cIdx * colWidth;
      const cellW = colWidth * m.colSpan;
      let cellH = 0;
      for (let rr = rIdx; rr < Math.min(allRows.length, rIdx + m.rowSpan); rr++) {
        cellH += rowHeights[rr];
      }

      if (isHeader) {
        doc.save().rect(cellX, curY, cellW, cellH).fill('#f1f5f9').restore();
      }
      doc
        .lineWidth(0.6)
        .strokeColor('#1e293b')
        .rect(cellX, curY, cellW, cellH)
        .stroke();

      const text = String(row[cIdx] ?? '');
      doc
        .font(isHeader ? fonts.bold : fonts.regular)
        .fontSize(cellFontSize)
        .fillColor('#000000')
        .text(text, cellX + 5, curY + 5, {
          width: cellW - 10,
          align: isHeader ? 'center' : 'left',
          lineBreak: true,
        });
    }
    curY += rowHeights[rIdx];
  });

  doc.y = curY + 4;
  if (tableBlock.notes) {
    doc
      .font(fonts.italic)
      .fontSize(Math.max(8.5, cellFontSize - 0.5))
      .fillColor('#334155')
      .text(`Note: ${tableBlock.notes}`, startX, doc.y, { width: totalWidth, align: 'left' });
  }
  doc.moveDown(0.5);
}

function drawPdfBlocks(doc, blocks, blockMeta, fonts, contentLeft, contentWidth, settings) {
  const fontSize = Number(settings.fontSize) || 12;
  const lineSpacing = Number(settings.lineSpacing) || 1.5;
  const lineGap = Math.max(1, (lineSpacing - 1) * fontSize);
  const paraGapPt = (Number(settings.paragraphSpacing) || 8) * PX_TO_PT;
  const defaultAlign = settings.alignment || 'justify';

  for (const blk of blocks || []) {
    if (blk.type === 'heading') {
      const meta = blockMeta[blk.id] || {};
      const level = Number(blk.level) || 1;
      const numPrefix = meta.number ? `${meta.number} ` : '';
      const headingText = level === 1 ? `${numPrefix}${(blk.title || '').toUpperCase()}` : `${numPrefix}${blk.title || ''}`;
      const hSize = level === 1 ? fontSize + 1 : fontSize;
      doc.moveDown(0.45);
      doc
        .font(fonts.bold)
        .fontSize(hSize)
        .fillColor('#000000')
        .text(headingText, contentLeft, doc.y, { width: contentWidth, align: 'left', lineGap: 2 });
      doc.y += paraGapPt * 0.6;
    } else if (blk.type === 'paragraph') {
      if (!blk.content) continue;
      const blkFontSize = Number(settings.fontSize) || 12;
      const blkLineSpacing = Number(blk.lineSpacing) || lineSpacing;
      const blkLineGap = Math.max(1, (blkLineSpacing - 1) * blkFontSize);
      const blkParaGapPt = (blk.spacingAfter ?? Number(settings.paragraphSpacing) ?? 8) * PX_TO_PT;
      drawPdfInlineParagraph(doc, blk.content, fonts, {
        fontSize: blkFontSize,
        lineGap: blkLineGap,
        align: blk.align || defaultAlign,
        bold: Boolean(blk.bold),
        italic: Boolean(blk.italic),
        firstLineIndent: Boolean(blk.firstLineIndent),
        x: contentLeft,
        width: contentWidth,
      });
      doc.y += blkParaGapPt;
    } else if (blk.type === 'list') {
      const items = Array.isArray(blk.items) ? blk.items : [];
      items.forEach((item, idx) => {
        if (!item) return;
        const marker = blk.listType === 'numbered' ? `${idx + 1}.` : '•';
        const indentX = contentLeft + 16;
        const textX = contentLeft + 32;
        const startY = doc.y;
        doc.font(fonts.regular).fontSize(fontSize).fillColor('#000000').text(marker, indentX, startY, {
          width: 14,
          lineBreak: false,
        });
        drawPdfInlineParagraph(doc, item, fonts, {
          fontSize,
          lineGap,
          align: defaultAlign,
          x: textX,
          width: contentWidth - 32,
        });
        doc.y += paraGapPt * 0.35;
      });
      doc.y += paraGapPt * 0.4;
    } else if (blk.type === 'figure') {
      const meta = blockMeta[blk.id] || {};
      const figNum = meta.figNumber || 'Fig.';
      const asset = loadImageAsset(blk.imageUrl);
      const reqWidthPt = Math.min(contentWidth, (Number(blk.width) || 320) * PX_TO_PT);
      const reqHeightPt = blk.height ? Number(blk.height) * PX_TO_PT : undefined;
      const align = blk.alignment || 'center';
      const imgX =
        align === 'left'
          ? contentLeft
          : align === 'right'
          ? contentLeft + contentWidth - reqWidthPt
          : contentLeft + (contentWidth - reqWidthPt) / 2;

      doc.moveDown(0.4);
      if (asset) {
        try {
          const imgOpts = reqHeightPt
            ? { width: reqWidthPt, height: reqHeightPt }
            : { fit: [reqWidthPt, 300] };
          const beforeY = doc.y;
          doc.image(asset.buffer, imgX, beforeY, imgOpts);
          const renderedImg = doc.openImage(asset.buffer);
          const actualH = reqHeightPt || Math.min(300, (renderedImg.height / renderedImg.width) * reqWidthPt);
          doc.y = beforeY + actualH + 6;
        } catch (err) {
          doc
            .font(fonts.italic)
            .fontSize(10)
            .text('[Image could not be rendered]', contentLeft, doc.y, { width: contentWidth, align: 'center' });
        }
      } else {
        doc
          .font(fonts.italic)
          .fontSize(10)
          .text('[No image uploaded]', contentLeft, doc.y, { width: contentWidth, align: 'center' });
      }
      const captionStr = `${figNum}${blk.caption ? ` ${blk.caption}` : ''}`;
      doc
        .font(fonts.bold)
        .fontSize(Math.max(10, fontSize - 0.5))
        .fillColor('#000000')
        .text(captionStr, contentLeft, doc.y, { width: contentWidth, align: 'center' });
      if (blk.description) {
        doc
          .font(fonts.italic)
          .fontSize(Math.max(9.5, fontSize - 1))
          .text(blk.description, contentLeft, doc.y + 2, { width: contentWidth, align: 'center' });
      }
      doc.y += paraGapPt;
    } else if (blk.type === 'table') {
      const meta = blockMeta[blk.id] || {};
      const tblNum = meta.tableNumber || 'Table';
      drawPdfTable(doc, blk, tblNum, fonts, contentLeft, contentWidth, fontSize);
    }
  }
}

export function generateAcademicPdf(docData) {
  return new Promise((resolve, reject) => {
    try {
      const pages = Array.isArray(docData.pages) ? docData.pages : [];
      const structure = computeDocumentStructure(pages);
      const doc = new PDFDocument({ autoFirstPage: false, bufferPages: false });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      for (const page of pages) {
        const settings = { ...getDefaultPageSettings(page.pageType), ...(page.settings || {}) };
        const mTop = mmToPt(settings.marginTop, 72);
        const mBottom = mmToPt(settings.marginBottom, 72);
        const mLeft = mmToPt(settings.marginLeft, 90);
        const mRight = mmToPt(settings.marginRight, 72);

        doc.addPage({
          size: 'A4',
          margins: { top: mTop, bottom: mBottom, left: mLeft, right: mRight },
        });

        const fonts = resolvePdfFonts(settings.fontFamily);
        const fontSize = Number(settings.fontSize) || 12;
        const contentLeft = mLeft;
        const contentWidth = A4_WIDTH_PT - mLeft - mRight;
        const meta = structure.pageMetaById[page.id] || {};
        const d = page.data || {};

        doc.y = mTop;
        doc.fillColor('#000000');

        if (page.pageType === 'title_page') {
          doc
            .font(fonts.bold)
            .fontSize(fontSize + 5)
            .text((d.projectTitle || docData.title || 'PROJECT TITLE').toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
              lineGap: 4,
            });
          if (d.subtitle) {
            doc.moveDown(0.4);
            doc.font(fonts.boldItalic).fontSize(fontSize + 1).text(d.subtitle, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          doc.moveDown(1.2);
          if (d.submissionStatement) {
            doc.font(fonts.italic).fontSize(fontSize - 0.5).text(d.submissionStatement, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
              lineGap: 3,
            });
          }
          if (d.courseName) {
            doc.moveDown(0.5);
            doc.font(fonts.bold).fontSize(fontSize + 1).text(d.courseName.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          doc.moveDown(1.2);
          doc.font(fonts.italic).fontSize(fontSize).text('Submitted by', contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(0.4);
          const students = Array.isArray(d.studentNames) ? d.studentNames : [];
          students.forEach((st) => {
            if (!st?.name && !st?.registerNumber) return;
            const line = st.registerNumber ? `${st.name} (${st.registerNumber})` : st.name;
            doc.font(fonts.bold).fontSize(fontSize + 0.5).text(line.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
              lineGap: 3,
            });
          });

          if (d.projectGuideName) {
            doc.moveDown(1.1);
            doc.font(fonts.italic).fontSize(fontSize - 0.5).text('Under the Guidance of', contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
            doc.moveDown(0.2);
            doc.font(fonts.bold).fontSize(fontSize).text(d.projectGuideName, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
            if (d.guideDesignation) {
              doc.font(fonts.regular).fontSize(fontSize - 1).text(d.guideDesignation, contentLeft, doc.y, {
                width: contentWidth,
                align: 'center',
              });
            }
          }

          if (d.collegeLogo?.url) {
            const logoAsset = loadImageAsset(d.collegeLogo.url);
            if (logoAsset) {
              const lw = Math.min(130, (Number(d.collegeLogo.width) || 95) * PX_TO_PT);
              const lh = (Number(d.collegeLogo.height) || 95) * PX_TO_PT;
              doc.moveDown(0.9);
              try {
                const logoY = doc.y;
                doc.image(logoAsset.buffer, contentLeft + (contentWidth - lw) / 2, logoY, { fit: [lw, lh] });
                doc.y = logoY + lh + 10;
              } catch {
                // ignore broken logo
              }
            }
          }

          doc.moveDown(1);
          if (d.departmentName) {
            doc.font(fonts.bold).fontSize(fontSize).text(`DEPARTMENT OF ${d.departmentName.toUpperCase()}`, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          if (d.collegeName) {
            doc.moveDown(0.25);
            doc.font(fonts.bold).fontSize(fontSize + 1.5).text(d.collegeName.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          if (d.additionalCollegeDetails) {
            doc.font(fonts.regular).fontSize(fontSize - 1.5).text(d.additionalCollegeDetails, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          if (d.universityName) {
            doc.moveDown(0.2);
            doc.font(fonts.bold).fontSize(fontSize - 0.5).text(d.universityName.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          const footerPeriod = [d.submissionMonthYear, d.academicYear].filter(Boolean).join(' • ');
          if (footerPeriod) {
            doc.moveDown(0.6);
            doc.font(fonts.bold).fontSize(fontSize).text(footerPeriod.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
        } else if (page.pageType === 'declaration') {
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || 'DECLARATION').toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1.5);
          drawPdfInlineParagraph(doc, d.content || '', fonts, {
            fontSize,
            lineGap: Math.max(2, (settings.lineSpacing - 1) * fontSize),
            align: settings.alignment || 'justify',
            x: contentLeft,
            width: contentWidth,
          });
          doc.moveDown(2.5);
          const students = Array.isArray(d.students) ? d.students : [];
          students.forEach((st) => {
            const sigY = doc.y;
            doc.font(fonts.bold).fontSize(fontSize).text(
              `${st.name || ''}${st.registerNumber ? ` (${st.registerNumber})` : ''}`,
              contentLeft,
              sigY,
              { width: contentWidth * 0.6, align: 'left' }
            );
            doc.font(fonts.regular).fontSize(fontSize - 0.5).text(st.signatureLabel || 'Signature', contentLeft + contentWidth * 0.6, sigY, {
              width: contentWidth * 0.4,
              align: 'right',
            });
            doc.moveDown(1.4);
          });
          doc.moveDown(1.2);
          if (d.place) doc.font(fonts.bold).fontSize(fontSize).text(`Place: ${d.place}`, contentLeft, doc.y);
          if (d.date) doc.font(fonts.bold).fontSize(fontSize).text(`Date: ${d.date}`, contentLeft, doc.y);
        } else if (page.pageType === 'certificate') {
          if (d.collegeLogo?.url) {
            const logoAsset = loadImageAsset(d.collegeLogo.url);
            if (logoAsset) {
              try {
                const logoY = doc.y;
                doc.image(logoAsset.buffer, contentLeft + (contentWidth - 65) / 2, logoY, { fit: [65, 65] });
                doc.y = logoY + 72;
              } catch {}
            }
          }
          if (d.collegeDetails) {
            doc.font(fonts.bold).fontSize(fontSize + 1).text(d.collegeDetails.toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
              lineGap: 3,
            });
            doc.moveDown(1);
          }
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || 'BONAFIDE CERTIFICATE').toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1.4);
          drawPdfInlineParagraph(doc, d.statement || '', fonts, {
            fontSize,
            lineGap: Math.max(2, (settings.lineSpacing - 1) * fontSize),
            align: settings.alignment || 'justify',
            x: contentLeft,
            width: contentWidth,
          });
          if (d.studentsSummary) {
            doc.moveDown(0.8);
            doc.font(fonts.bold).fontSize(fontSize).text(d.studentsSummary, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
          }
          doc.moveDown(3);
          const sigY = doc.y;
          if (d.signaturePositions === 'stacked') {
            doc.font(fonts.bold).fontSize(fontSize).text(d.guideName || 'Project Guide', contentLeft, sigY);
            doc.font(fonts.regular).fontSize(fontSize - 1).text([d.guideDesignation, d.guideDepartment].filter(Boolean).join(', '), contentLeft, doc.y);
            doc.moveDown(2);
            doc.font(fonts.bold).fontSize(fontSize).text(d.hodName || 'Head of the Department', contentLeft, doc.y);
            doc.font(fonts.regular).fontSize(fontSize - 1).text([d.hodDesignation, d.hodDepartment].filter(Boolean).join(', '), contentLeft, doc.y);
          } else {
            const halfW = contentWidth / 2 - 10;
            doc.font(fonts.bold).fontSize(fontSize).text(d.guideName || 'Project Guide', contentLeft, sigY, { width: halfW, align: 'left' });
            doc.font(fonts.regular).fontSize(fontSize - 1).text([d.guideDesignation, d.guideDepartment].filter(Boolean).join('\n'), contentLeft, doc.y, { width: halfW, align: 'left' });
            const afterGuideY = doc.y;
            doc.font(fonts.bold).fontSize(fontSize).text(d.hodName || 'Head of the Department', contentLeft + halfW + 20, sigY, { width: halfW, align: 'right' });
            doc.font(fonts.regular).fontSize(fontSize - 1).text([d.hodDesignation, d.hodDepartment].filter(Boolean).join('\n'), contentLeft + halfW + 20, sigY + fontSize + 4, { width: halfW, align: 'right' });
            doc.y = Math.max(afterGuideY, doc.y);
          }
          if (d.showExaminers !== false) {
            doc.moveDown(3);
            const exY = doc.y;
            doc.font(fonts.bold).fontSize(fontSize - 0.5).text(d.examiner1Label || 'Internal Examiner', contentLeft, exY, { width: contentWidth / 2, align: 'left' });
            doc.font(fonts.bold).fontSize(fontSize - 0.5).text(d.examiner2Label || 'External Examiner', contentLeft + contentWidth / 2, exY, { width: contentWidth / 2, align: 'right' });
          }
        } else if (page.pageType === 'acknowledgement' || page.pageType === 'abstract') {
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || page.title).toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1.2);
          drawPdfInlineParagraph(doc, d.content || '', fonts, {
            fontSize,
            lineGap: Math.max(2, (settings.lineSpacing - 1) * fontSize),
            align: settings.alignment || 'justify',
            x: contentLeft,
            width: contentWidth,
          });
          if (page.pageType === 'abstract' && d.keywords) {
            doc.moveDown(1);
            doc.font(fonts.bold).fontSize(fontSize).text('Keywords: ', contentLeft, doc.y, { continued: true });
            doc.font(fonts.regular).text(d.keywords);
          }
          if (page.pageType === 'acknowledgement' && d.signOff) {
            doc.moveDown(1.8);
            doc.font(fonts.bold).fontSize(fontSize).text(d.signOff, contentLeft, doc.y, { width: contentWidth, align: 'right' });
          }
        } else if (page.pageType === 'toc') {
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || 'TABLE OF CONTENTS').toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1);
          const hdrY = doc.y;
          doc.font(fonts.bold).fontSize(fontSize).text('DESCRIPTION', contentLeft, hdrY, { width: contentWidth - 50, align: 'left' });
          doc.font(fonts.bold).fontSize(fontSize).text('PAGE NO.', contentLeft + contentWidth - 65, hdrY, { width: 65, align: 'right' });
          doc.moveDown(0.4);
          doc.moveTo(contentLeft, doc.y).lineTo(contentLeft + contentWidth, doc.y).lineWidth(0.8).stroke('#000000');
          doc.moveDown(0.5);

          let entries = structure.tocEntries;
          if (d.includePreliminary === false) {
            entries = entries.filter((e) => e.type !== 'preliminary');
          }
          if (d.maxDepth) {
            entries = entries.filter((e) => e.level <= Number(d.maxDepth));
          }
          entries = getSliceForListPage(entries, d);

          for (const entry of entries) {
            const indent = entry.level > 0 ? Math.min(4, entry.level) * 14 : 0;
            const rowY = doc.y;
            const isMajor = entry.level === 0 || entry.level === 1;
            doc
              .font(isMajor ? fonts.bold : fonts.regular)
              .fontSize(fontSize - 0.5)
              .text(entry.displayText, contentLeft + indent, rowY, {
                width: contentWidth - indent - 55,
                align: 'left',
              });
            const endY = doc.y;
            doc
              .font(isMajor ? fonts.bold : fonts.regular)
              .fontSize(fontSize - 0.5)
              .text(entry.pageNumber || '', contentLeft + contentWidth - 50, rowY, {
                width: 50,
                align: 'right',
              });
            doc.y = Math.max(endY, doc.y) + 3;
          }
        } else if (page.pageType === 'list_of_figures' || page.pageType === 'list_of_tables') {
          const isFig = page.pageType === 'list_of_figures';
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || (isFig ? 'LIST OF FIGURES' : 'LIST OF TABLES')).toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1);
          const hdrY = doc.y;
          doc.font(fonts.bold).fontSize(fontSize).text(isFig ? 'FIG. NO.' : 'TABLE NO.', contentLeft, hdrY, { width: 80, align: 'left' });
          doc.font(fonts.bold).fontSize(fontSize).text('TITLE', contentLeft + 85, hdrY, { width: contentWidth - 140, align: 'left' });
          doc.font(fonts.bold).fontSize(fontSize).text('PAGE NO.', contentLeft + contentWidth - 55, hdrY, { width: 55, align: 'right' });
          doc.moveDown(0.4);
          doc.moveTo(contentLeft, doc.y).lineTo(contentLeft + contentWidth, doc.y).lineWidth(0.8).stroke('#000000');
          doc.moveDown(0.5);

          const rawList = isFig ? structure.figureEntries : structure.tableEntries;
          const entries = getSliceForListPage(rawList, d);
          for (const entry of entries) {
            const rowY = doc.y;
            doc.font(fonts.bold).fontSize(fontSize - 0.5).text(isFig ? entry.figNumber : entry.tableNumber, contentLeft, rowY, { width: 80 });
            doc.font(fonts.regular).fontSize(fontSize - 0.5).text(entry.caption, contentLeft + 85, rowY, { width: contentWidth - 145 });
            const endY = doc.y;
            doc.font(fonts.regular).fontSize(fontSize - 0.5).text(entry.pageNumber || '', contentLeft + contentWidth - 55, rowY, { width: 55, align: 'right' });
            doc.y = Math.max(endY, doc.y) + 4;
          }
        } else if (page.pageType === 'abbreviations' || page.pageType === 'notations') {
          const isAbbr = page.pageType === 'abbreviations';
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || (isAbbr ? 'LIST OF ABBREVIATIONS' : 'LIST OF NOTATIONS')).toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1);
          const items = Array.isArray(d.items) ? d.items : [];
          for (const item of items) {
            const rowY = doc.y;
            const leftCol = isAbbr ? item.abbr : item.symbol;
            const rightCol = isAbbr ? item.fullForm : [item.description, item.unit ? `(${item.unit})` : ''].filter(Boolean).join(' ');
            if (!leftCol && !rightCol) continue;
            doc.font(fonts.bold).fontSize(fontSize).text(leftCol || '', contentLeft, rowY, { width: 110 });
            doc.font(fonts.regular).fontSize(fontSize).text(rightCol || '', contentLeft + 115, rowY, { width: contentWidth - 115 });
            doc.y = Math.max(doc.y, rowY + fontSize + 4) + 3;
          }
        } else if (page.pageType === 'chapter') {
          if (!d.isContinuation) {
            doc.font(fonts.bold).fontSize(fontSize + 3).text(`CHAPTER ${meta.chapterNumber || 1}`, contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
            doc.moveDown(0.35);
            doc.font(fonts.bold).fontSize(fontSize + 3).text((d.chapterTitle || page.title || '').toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
            doc.moveDown(1.1);
          } else if (d.continuationSubtitle) {
            doc.font(fonts.italic).fontSize(fontSize - 1).text(d.continuationSubtitle, contentLeft, doc.y, {
              width: contentWidth,
              align: 'right',
            });
            doc.moveDown(0.6);
          }
          drawPdfBlocks(doc, d.blocks, meta.blockMetaById || {}, fonts, contentLeft, contentWidth, settings);
        } else if (page.pageType === 'summary' || page.pageType === 'custom') {
          if (page.pageType === 'summary' || d.showHeading !== false) {
            doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || page.title || '').toUpperCase(), contentLeft, doc.y, {
              width: contentWidth,
              align: 'center',
            });
            doc.moveDown(1);
          }
          drawPdfBlocks(doc, d.blocks, meta.blockMetaById || {}, fonts, contentLeft, contentWidth, settings);
        } else if (page.pageType === 'references') {
          doc.font(fonts.bold).fontSize(fontSize + 3).text((d.heading || 'REFERENCES').toUpperCase(), contentLeft, doc.y, {
            width: contentWidth,
            align: 'center',
          });
          doc.moveDown(1);
          const entries = Array.isArray(d.entries) ? d.entries : [];
          const style = d.citationStyle || 'IEEE';
          entries.forEach((entry, idx) => {
            const text = formatReferenceEntry(entry, style, idx + 1);
            if (!text) return;
            doc
              .font(fonts.regular)
              .fontSize(fontSize)
              .text(text, contentLeft, doc.y, {
                width: contentWidth,
                align: 'justify',
                lineGap: Math.max(1, (settings.lineSpacing - 1) * fontSize),
              });
            doc.y += 6;
          });
        }

        // Bottom-center page number
        if (meta.displayedPageNumber) {
          const footerY = A4_HEIGHT_PT - Math.max(24, mBottom * 0.55);
          doc
            .font(fonts.regular)
            .fontSize(11)
            .fillColor('#000000')
            .text(meta.displayedPageNumber, contentLeft, footerY, {
              width: contentWidth,
              align: 'center',
              lineBreak: false,
            });
        }
      }

      if (pages.length === 0) {
        doc.addPage({ size: 'A4' });
        doc.font('Times-Bold').fontSize(16).text(docData.title || 'Academic Document', { align: 'center' });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

// ==================== DOCX EXPORTER ====================

function docxAlignment(align) {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'right':
      return AlignmentType.RIGHT;
    case 'left':
      return AlignmentType.LEFT;
    case 'justify':
    default:
      return AlignmentType.JUSTIFIED;
  }
}

function buildDocxRuns(text, font, sizeHalfPt, baseBold = false, baseItalic = false) {
  const paragraphs = parseRichTextToParagraphs(text, {
    bold: baseBold,
    italic: baseItalic,
    fontFamily: font,
    fontSizePt: sizeHalfPt / 2,
  });
  const allRuns = paragraphs.flatMap((p) => p.runs);
  return allRuns.map(
    (s) =>
      new TextRun({
        text: s.text,
        font: s.fontFamily ? resolveDocxFont(s.fontFamily) : font,
        size: s.fontSizePt ? Math.round(s.fontSizePt * 2) : sizeHalfPt,
        bold: Boolean(s.bold),
        italics: Boolean(s.italic),
        underline: s.underline ? {} : undefined,
        strike: Boolean(s.strike),
        subScript: Boolean(s.subscript),
        superScript: Boolean(s.superscript),
        color: s.colorHex || '000000',
      })
  );
}

function buildDocxRichParagraphs(raw, font, sizeHalfPt, options = {}) {
  const paragraphs = parseRichTextToParagraphs(raw, {
    bold: Boolean(options.bold),
    italic: Boolean(options.italic),
    align: options.align || 'justify',
    lineSpacing: options.lineSpacing,
    fontFamily: font,
    fontSizePt: sizeHalfPt / 2,
  });

  return paragraphs.map((p) => {
    const line240 = Math.round((Number(p.lineSpacing || options.lineSpacing) || 1.5) * 240);
    return new Paragraph({
      alignment: docxAlignment(p.align || options.align || 'justify'),
      indent: options.firstLineIndent ? { firstLine: 420 } : undefined,
      spacing: { after: options.afterTwip ?? 120, line: line240 },
      children: p.runs.map(
        (s) =>
          new TextRun({
            text: s.text,
            font: s.fontFamily ? resolveDocxFont(s.fontFamily) : font,
            size: s.fontSizePt ? Math.round(s.fontSizePt * 2) : sizeHalfPt,
            bold: Boolean(s.bold),
            italics: Boolean(s.italic),
            underline: s.underline ? {} : undefined,
            strike: Boolean(s.strike),
            subScript: Boolean(s.subscript),
            superScript: Boolean(s.superscript),
            color: s.colorHex || '000000',
          })
      ),
    });
  });
}

function buildDocxTable(tableBlock, tableNumber, font, baseFontPt, contentWidthTwip) {
  const out = [];
  const caption = `${tableNumber}${tableBlock.caption ? ` ${tableBlock.caption}` : ''}`;
  out.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 140, after: 80 },
      children: [
        new TextRun({
          text: caption,
          font,
          size: Math.max(20, (baseFontPt - 0.5) * 2),
          bold: true,
          color: '000000',
        }),
      ],
    })
  );

  const headers = Array.isArray(tableBlock.headers) ? tableBlock.headers : [];
  const rows = Array.isArray(tableBlock.rows) ? tableBlock.rows : [];
  const allRows = headers.length > 0 ? [headers, ...rows] : rows;
  const colCount = Math.max(1, ...allRows.map((r) => r.length));
  const widthPct = Math.min(100, Math.max(30, Number(tableBlock.widthPercent) || 100));
  const tableWidthTwip = Math.round((contentWidthTwip * widthPct) / 100);
  const colWidthTwip = Math.round(tableWidthTwip / colCount);
  const cellSizeHalfPt = Math.max(16, (Number(tableBlock.fontSize) || Math.min(10.5, baseFontPt - 1)) * 2);

  const merges = Array.isArray(tableBlock.merges) ? tableBlock.merges : [];
  const occupied = new Set();
  const mergeLookup = {};
  for (const m of merges) {
    const r = Number(m.row);
    const c = Number(m.col);
    const rs = Math.max(1, Number(m.rowSpan) || 1);
    const cs = Math.max(1, Number(m.colSpan) || 1);
    mergeLookup[`${r}:${c}`] = { rowSpan: rs, colSpan: cs };
    for (let rr = r; rr < r + rs; rr++) {
      for (let cc = c; cc < c + cs; cc++) {
        if (rr !== r || cc !== c) occupied.add(`${rr}:${cc}`);
      }
    }
  }

  const borderDef = { style: BorderStyle.SINGLE, size: 6, color: '1E293B' };

  const docxRows = allRows.map((row, rIdx) => {
    const isHeader = rIdx === 0 && headers.length > 0;
    const cells = [];
    for (let cIdx = 0; cIdx < colCount; cIdx++) {
      if (occupied.has(`${rIdx}:${cIdx}`)) continue;
      const m = mergeLookup[`${rIdx}:${cIdx}`];
      cells.push(
        new TableCell({
          width: { size: colWidthTwip * (m?.colSpan || 1), type: WidthType.DXA },
          columnSpan: m?.colSpan > 1 ? m.colSpan : undefined,
          rowSpan: m?.rowSpan > 1 ? m.rowSpan : undefined,
          shading: isHeader ? { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' } : undefined,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 80, bottom: 80, left: 100, right: 100 },
          borders: { top: borderDef, bottom: borderDef, left: borderDef, right: borderDef },
          children: [
            new Paragraph({
              alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
              children: [
                new TextRun({
                  text: String(row[cIdx] ?? ''),
                  font,
                  size: cellSizeHalfPt,
                  bold: isHeader,
                  color: '000000',
                }),
              ],
            }),
          ],
        })
      );
    }
    return new TableRow({ children: cells });
  });

  if (docxRows.length > 0) {
    out.push(
      new Table({
        alignment: docxAlignment(tableBlock.alignment || 'center'),
        width: { size: tableWidthTwip, type: WidthType.DXA },
        rows: docxRows,
      })
    );
  }

  if (tableBlock.notes) {
    out.push(
      new Paragraph({
        spacing: { before: 60, after: 120 },
        children: [
          new TextRun({
            text: `Note: ${tableBlock.notes}`,
            font,
            size: Math.max(17, cellSizeHalfPt - 1),
            italics: true,
            color: '334155',
          }),
        ],
      })
    );
  } else {
    out.push(new Paragraph({ spacing: { after: 100 }, children: [] }));
  }

  return out;
}

function buildDocxBlocks(blocks, blockMeta, font, settings, contentWidthTwip) {
  const children = [];
  const fontSizePt = Number(settings.fontSize) || 12;
  const sizeHalfPt = fontSizePt * 2;
  const lineSpacing240 = Math.round((Number(settings.lineSpacing) || 1.5) * 240);
  const paraAfterTwip = Math.round((Number(settings.paragraphSpacing) || 8) * 15);
  const defaultAlign = docxAlignment(settings.alignment || 'justify');

  for (const blk of blocks || []) {
    if (blk.type === 'heading') {
      const meta = blockMeta[blk.id] || {};
      const level = Number(blk.level) || 1;
      const numPrefix = meta.number ? `${meta.number} ` : '';
      const headingText = level === 1 ? `${numPrefix}${(blk.title || '').toUpperCase()}` : `${numPrefix}${blk.title || ''}`;
      children.push(
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { before: 180, after: Math.round(paraAfterTwip * 0.7), line: lineSpacing240 },
          children: [
            new TextRun({
              text: headingText,
              font,
              size: level === 1 ? (fontSizePt + 1) * 2 : sizeHalfPt,
              bold: true,
              color: '000000',
            }),
          ],
        })
      );
    } else if (blk.type === 'paragraph') {
      if (!blk.content) continue;
      const blkLineSpacing = Number(blk.lineSpacing) || Number(settings.lineSpacing) || 1.5;
      const blkAfterTwip = Math.round((blk.spacingAfter ?? Number(settings.paragraphSpacing) ?? 8) * 15);
      children.push(
        ...buildDocxRichParagraphs(blk.content, font, sizeHalfPt, {
          bold: Boolean(blk.bold),
          italic: Boolean(blk.italic),
          align: blk.align || settings.alignment || 'justify',
          lineSpacing: blkLineSpacing,
          afterTwip: blkAfterTwip,
          firstLineIndent: Boolean(blk.firstLineIndent),
        })
      );
    } else if (blk.type === 'list') {
      const items = Array.isArray(blk.items) ? blk.items : [];
      items.forEach((item, idx) => {
        if (!item) return;
        const prefix = blk.listType === 'numbered' ? `${idx + 1}. ` : '• ';
        children.push(
          new Paragraph({
            alignment: defaultAlign,
            indent: { left: 420, hanging: 240 },
            spacing: { after: Math.round(paraAfterTwip * 0.5), line: lineSpacing240 },
            children: buildDocxRuns(`${prefix}${item}`, font, sizeHalfPt),
          })
        );
      });
    } else if (blk.type === 'figure') {
      const meta = blockMeta[blk.id] || {};
      const figNum = meta.figNumber || 'Fig.';
      const asset = loadImageAsset(blk.imageUrl);
      const reqW = Math.min(540, Number(blk.width) || 340);
      const reqH = Number(blk.height) || Math.round(reqW * 0.65);

      if (asset) {
        children.push(
          new Paragraph({
            alignment: docxAlignment(blk.alignment || 'center'),
            spacing: { before: 140, after: 80 },
            children: [
              new ImageRun({
                type: asset.type,
                data: asset.buffer,
                transformation: { width: reqW, height: reqH },
              }),
            ],
          })
        );
      }

      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: blk.description ? 40 : paraAfterTwip },
          children: [
            new TextRun({
              text: `${figNum}${blk.caption ? ` ${blk.caption}` : ''}`,
              font,
              size: Math.max(20, (fontSizePt - 0.5) * 2),
              bold: true,
              color: '000000',
            }),
          ],
        })
      );

      if (blk.description) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: paraAfterTwip },
            children: [
              new TextRun({
                text: blk.description,
                font,
                size: Math.max(18, (fontSizePt - 1) * 2),
                italics: true,
                color: '334155',
              }),
            ],
          })
        );
      }
    } else if (blk.type === 'table') {
      const meta = blockMeta[blk.id] || {};
      const tblNum = meta.tableNumber || 'Table';
      children.push(...buildDocxTable(blk, tblNum, font, fontSizePt, contentWidthTwip));
    }
  }

  return children;
}

export async function generateAcademicDocx(docData) {
  const pages = Array.isArray(docData.pages) ? docData.pages : [];
  const structure = computeDocumentStructure(pages);

  let prevNumberingGroup = null;
  let startedRoman = false;
  let startedArabic = false;

  const sections = pages.map((page) => {
    const settings = { ...getDefaultPageSettings(page.pageType), ...(page.settings || {}) };
    const font = resolveDocxFont(settings.fontFamily);
    const fontSizePt = Number(settings.fontSize) || 12;
    const sizeHalfPt = fontSizePt * 2;
    const lineSpacing240 = Math.round((Number(settings.lineSpacing) || 1.5) * 240);
    const mTop = mmToTwip(settings.marginTop, 1440);
    const mBottom = mmToTwip(settings.marginBottom, 1440);
    const mLeft = mmToTwip(settings.marginLeft, 1800);
    const mRight = mmToTwip(settings.marginRight, 1440);
    const contentWidthTwip = A4_WIDTH_TWIP - mLeft - mRight;

    const meta = structure.pageMetaById[page.id] || {};
    const d = page.data || {};
    const children = [];

    if (page.pageType === 'title_page') {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 160 },
          children: [
            new TextRun({
              text: (d.projectTitle || docData.title || 'PROJECT TITLE').toUpperCase(),
              font,
              size: (fontSizePt + 5) * 2,
              bold: true,
              color: '000000',
            }),
          ],
        })
      );
      if (d.subtitle) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [new TextRun({ text: d.subtitle, font, size: (fontSizePt + 1) * 2, bold: true, italics: true })],
          })
        );
      }
      if (d.submissionStatement) {
        String(d.submissionStatement)
          .split('\n')
          .forEach((line) => {
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 80 },
                children: [new TextRun({ text: line, font, size: (fontSizePt - 0.5) * 2, italics: true })],
              })
            );
          });
      }
      if (d.courseName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 240 },
            children: [new TextRun({ text: d.courseName.toUpperCase(), font, size: (fontSizePt + 1) * 2, bold: true })],
          })
        );
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 160, after: 100 },
          children: [new TextRun({ text: 'Submitted by', font, size: sizeHalfPt, italics: true })],
        })
      );
      (Array.isArray(d.studentNames) ? d.studentNames : []).forEach((st) => {
        if (!st?.name && !st?.registerNumber) return;
        const txt = st.registerNumber ? `${st.name} (${st.registerNumber})` : st.name;
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 60 },
            children: [new TextRun({ text: txt.toUpperCase(), font, size: (fontSizePt + 0.5) * 2, bold: true })],
          })
        );
      });
      if (d.projectGuideName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 60 },
            children: [new TextRun({ text: 'Under the Guidance of', font, size: (fontSizePt - 0.5) * 2, italics: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [new TextRun({ text: d.projectGuideName, font, size: sizeHalfPt, bold: true })],
          })
        );
        if (d.guideDesignation) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 160 },
              children: [new TextRun({ text: d.guideDesignation, font, size: (fontSizePt - 1) * 2 })],
            })
          );
        }
      }
      if (d.collegeLogo?.url) {
        const logoAsset = loadImageAsset(d.collegeLogo.url);
        if (logoAsset) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 160, after: 160 },
              children: [
                new ImageRun({
                  type: logoAsset.type,
                  data: logoAsset.buffer,
                  transformation: {
                    width: Math.min(160, Number(d.collegeLogo.width) || 95),
                    height: Math.min(160, Number(d.collegeLogo.height) || 95),
                  },
                }),
              ],
            })
          );
        }
      }
      if (d.departmentName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 60 },
            children: [new TextRun({ text: `DEPARTMENT OF ${d.departmentName.toUpperCase()}`, font, size: sizeHalfPt, bold: true })],
          })
        );
      }
      if (d.collegeName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [new TextRun({ text: d.collegeName.toUpperCase(), font, size: (fontSizePt + 1.5) * 2, bold: true })],
          })
        );
      }
      if (d.additionalCollegeDetails) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [new TextRun({ text: d.additionalCollegeDetails, font, size: (fontSizePt - 1.5) * 2 })],
          })
        );
      }
      if (d.universityName) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [new TextRun({ text: d.universityName.toUpperCase(), font, size: (fontSizePt - 0.5) * 2, bold: true })],
          })
        );
      }
      const period = [d.submissionMonthYear, d.academicYear].filter(Boolean).join(' • ');
      if (period) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 100 },
            children: [new TextRun({ text: period.toUpperCase(), font, size: sizeHalfPt, bold: true })],
          })
        );
      }
    } else if (page.pageType === 'declaration') {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 320 },
          children: [new TextRun({ text: (d.heading || 'DECLARATION').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
        })
      );
      children.push(
        ...buildDocxRichParagraphs(d.content || '', font, sizeHalfPt, {
          align: settings.alignment || 'justify',
          lineSpacing: Number(settings.lineSpacing) || 1.5,
          afterTwip: 160,
        })
      );
      children.push(new Paragraph({ spacing: { before: 320 }, children: [] }));
      (Array.isArray(d.students) ? d.students : []).forEach((st) => {
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `${st.name || ''}${st.registerNumber ? ` (${st.registerNumber})` : ''}`,
                font,
                size: sizeHalfPt,
                bold: true,
              }),
              new TextRun({ children: [new Tab()] }),
              new TextRun({ text: st.signatureLabel || 'Signature', font, size: (fontSizePt - 0.5) * 2 }),
            ],
          })
        );
      });
      if (d.place) {
        children.push(
          new Paragraph({
            spacing: { before: 240, after: 60 },
            children: [new TextRun({ text: `Place: ${d.place}`, font, size: sizeHalfPt, bold: true })],
          })
        );
      }
      if (d.date) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: `Date: ${d.date}`, font, size: sizeHalfPt, bold: true })],
          })
        );
      }
    } else if (page.pageType === 'certificate') {
      if (d.collegeLogo?.url) {
        const logoAsset = loadImageAsset(d.collegeLogo.url);
        if (logoAsset) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 120 },
              children: [new ImageRun({ type: logoAsset.type, data: logoAsset.buffer, transformation: { width: 65, height: 65 } })],
            })
          );
        }
      }
      if (d.collegeDetails) {
        String(d.collegeDetails)
          .split('\n')
          .forEach((line) => {
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 40 },
                children: [new TextRun({ text: line.toUpperCase(), font, size: (fontSizePt + 1) * 2, bold: true })],
              })
            );
          });
      }
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 160, after: 280 },
          children: [new TextRun({ text: (d.heading || 'BONAFIDE CERTIFICATE').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
        })
      );
      children.push(
        ...buildDocxRichParagraphs(d.statement || '', font, sizeHalfPt, {
          align: settings.alignment || 'justify',
          lineSpacing: Number(settings.lineSpacing) || 1.5,
          afterTwip: 160,
        })
      );
      if (d.studentsSummary) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 480 },
            children: [new TextRun({ text: d.studentsSummary, font, size: sizeHalfPt, bold: true })],
          })
        );
      }
      children.push(
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
          spacing: { before: 400, after: 40 },
          children: [
            new TextRun({ text: d.guideName || 'Project Guide', font, size: sizeHalfPt, bold: true }),
            new TextRun({ children: [new Tab()] }),
            new TextRun({ text: d.hodName || 'Head of the Department', font, size: sizeHalfPt, bold: true }),
          ],
        }),
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
          spacing: { after: 420 },
          children: [
            new TextRun({ text: [d.guideDesignation, d.guideDepartment].filter(Boolean).join(', '), font, size: (fontSizePt - 1) * 2 }),
            new TextRun({ children: [new Tab()] }),
            new TextRun({ text: [d.hodDesignation, d.hodDepartment].filter(Boolean).join(', '), font, size: (fontSizePt - 1) * 2 }),
          ],
        })
      );
      if (d.showExaminers !== false) {
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
            spacing: { before: 320 },
            children: [
              new TextRun({ text: d.examiner1Label || 'Internal Examiner', font, size: (fontSizePt - 0.5) * 2, bold: true }),
              new TextRun({ children: [new Tab()] }),
              new TextRun({ text: d.examiner2Label || 'External Examiner', font, size: (fontSizePt - 0.5) * 2, bold: true }),
            ],
          })
        );
      }
    } else if (page.pageType === 'acknowledgement' || page.pageType === 'abstract') {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 280 },
          children: [new TextRun({ text: (d.heading || page.title).toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
        })
      );
      children.push(
        ...buildDocxRichParagraphs(d.content || '', font, sizeHalfPt, {
          align: settings.alignment || 'justify',
          lineSpacing: Number(settings.lineSpacing) || 1.5,
          afterTwip: 140,
        })
      );
      if (page.pageType === 'abstract' && d.keywords) {
        children.push(
          new Paragraph({
            spacing: { before: 180 },
            children: [
              new TextRun({ text: 'Keywords: ', font, size: sizeHalfPt, bold: true }),
              new TextRun({ text: d.keywords, font, size: sizeHalfPt }),
            ],
          })
        );
      }
      if (page.pageType === 'acknowledgement' && d.signOff) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 320 },
            children: [new TextRun({ text: d.signOff, font, size: sizeHalfPt, bold: true })],
          })
        );
      }
    } else if (page.pageType === 'toc') {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [new TextRun({ text: (d.heading || 'TABLE OF CONTENTS').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
        }),
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
          spacing: { after: 120 },
          children: [
            new TextRun({ text: 'DESCRIPTION', font, size: sizeHalfPt, bold: true }),
            new TextRun({ children: [new Tab()] }),
            new TextRun({ text: 'PAGE NO.', font, size: sizeHalfPt, bold: true }),
          ],
        })
      );
      let entries = structure.tocEntries;
      if (d.includePreliminary === false) entries = entries.filter((e) => e.type !== 'preliminary');
      if (d.maxDepth) entries = entries.filter((e) => e.level <= Number(d.maxDepth));
      entries = getSliceForListPage(entries, d);
      for (const entry of entries) {
        const isMajor = entry.level === 0 || entry.level === 1;
        children.push(
          new Paragraph({
            indent: { left: entry.level > 0 ? Math.min(4, entry.level) * 320 : 0 },
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
            spacing: { after: 80 },
            children: [
              new TextRun({ text: entry.displayText, font, size: (fontSizePt - 0.5) * 2, bold: isMajor }),
              new TextRun({ children: [new Tab()] }),
              new TextRun({ text: entry.pageNumber || '', font, size: (fontSizePt - 0.5) * 2, bold: isMajor }),
            ],
          })
        );
      }
    } else if (page.pageType === 'list_of_figures' || page.pageType === 'list_of_tables') {
      const isFig = page.pageType === 'list_of_figures';
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: (d.heading || (isFig ? 'LIST OF FIGURES' : 'LIST OF TABLES')).toUpperCase(),
              font,
              size: (fontSizePt + 3) * 2,
              bold: true,
            }),
          ],
        }),
        new Paragraph({
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
          spacing: { after: 120 },
          children: [
            new TextRun({ text: `${isFig ? 'FIG. NO.' : 'TABLE NO.'}   TITLE`, font, size: sizeHalfPt, bold: true }),
            new TextRun({ children: [new Tab()] }),
            new TextRun({ text: 'PAGE NO.', font, size: sizeHalfPt, bold: true }),
          ],
        })
      );
      const entries = getSliceForListPage(isFig ? structure.figureEntries : structure.tableEntries, d);
      for (const entry of entries) {
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: contentWidthTwip }],
            spacing: { after: 80 },
            children: [
              new TextRun({ text: `${isFig ? entry.figNumber : entry.tableNumber}   `, font, size: (fontSizePt - 0.5) * 2, bold: true }),
              new TextRun({ text: entry.caption, font, size: (fontSizePt - 0.5) * 2 }),
              new TextRun({ children: [new Tab()] }),
              new TextRun({ text: entry.pageNumber || '', font, size: (fontSizePt - 0.5) * 2 }),
            ],
          })
        );
      }
    } else if (page.pageType === 'abbreviations' || page.pageType === 'notations') {
      const isAbbr = page.pageType === 'abbreviations';
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [
            new TextRun({
              text: (d.heading || (isAbbr ? 'LIST OF ABBREVIATIONS' : 'LIST OF NOTATIONS')).toUpperCase(),
              font,
              size: (fontSizePt + 3) * 2,
              bold: true,
            }),
          ],
        })
      );
      (Array.isArray(d.items) ? d.items : []).forEach((item) => {
        const left = isAbbr ? item.abbr : item.symbol;
        const right = isAbbr ? item.fullForm : [item.description, item.unit ? `(${item.unit})` : ''].filter(Boolean).join(' ');
        if (!left && !right) return;
        children.push(
          new Paragraph({
            tabStops: [{ type: TabStopType.LEFT, position: 2200 }],
            spacing: { after: 80 },
            children: [
              new TextRun({ text: left || '', font, size: sizeHalfPt, bold: true }),
              new TextRun({ children: [new Tab()] }),
              new TextRun({ text: right || '', font, size: sizeHalfPt }),
            ],
          })
        );
      });
    } else if (page.pageType === 'chapter') {
      if (!d.isContinuation) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 80 },
            children: [new TextRun({ text: `CHAPTER ${meta.chapterNumber || 1}`, font, size: (fontSizePt + 3) * 2, bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 260 },
            children: [new TextRun({ text: (d.chapterTitle || page.title || '').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
          })
        );
      }
      children.push(...buildDocxBlocks(d.blocks, meta.blockMetaById || {}, font, settings, contentWidthTwip));
    } else if (page.pageType === 'summary' || page.pageType === 'custom') {
      if (page.pageType === 'summary' || d.showHeading !== false) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [new TextRun({ text: (d.heading || page.title || '').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
          })
        );
      }
      children.push(...buildDocxBlocks(d.blocks, meta.blockMetaById || {}, font, settings, contentWidthTwip));
    } else if (page.pageType === 'references') {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 240 },
          children: [new TextRun({ text: (d.heading || 'REFERENCES').toUpperCase(), font, size: (fontSizePt + 3) * 2, bold: true })],
        })
      );
      const style = d.citationStyle || 'IEEE';
      (Array.isArray(d.entries) ? d.entries : []).forEach((entry, idx) => {
        const text = formatReferenceEntry(entry, style, idx + 1);
        if (!text) return;
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { after: 120, line: lineSpacing240 },
            children: [new TextRun({ text, font, size: sizeHalfPt })],
          })
        );
      });
    }

    // Section numbering properties for Word
    const group = settings.numberingGroup || 'arabic';
    let pageNumbersProp;
    if (group === 'roman') {
      pageNumbersProp = {
        formatType: NumberFormat.LOWER_ROMAN,
        ...(prevNumberingGroup !== 'roman' && !startedRoman ? { start: 1 } : {}),
      };
      startedRoman = true;
    } else if (group === 'arabic') {
      pageNumbersProp = {
        formatType: NumberFormat.DECIMAL,
        ...(prevNumberingGroup !== 'arabic' && !startedArabic ? { start: 1 } : {}),
      };
      startedArabic = true;
    }
    prevNumberingGroup = group;

    const footers =
      meta.displayedPageNumber
        ? {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      font,
                      size: 22,
                    }),
                  ],
                }),
              ],
            }),
          }
        : undefined;

    return {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: A4_WIDTH_TWIP, height: A4_HEIGHT_TWIP },
          margin: { top: mTop, bottom: mBottom, left: mLeft, right: mRight },
          ...(pageNumbersProp ? { pageNumbers: pageNumbersProp } : {}),
        },
      },
      ...(footers ? { footers } : {}),
      children: children.length > 0 ? children : [new Paragraph({ children: [] })],
    };
  });

  const doc = new Document({
    sections:
      sections.length > 0
        ? sections
        : [
            {
              properties: {
                page: { size: { width: A4_WIDTH_TWIP, height: A4_HEIGHT_TWIP } },
              },
              children: [new Paragraph({ text: docData.title || 'Academic Document' })],
            },
          ],
  });

  return Packer.toBuffer(doc);
}
