import React, { useLayoutEffect, useRef, useState } from 'react';
import { formatReferenceEntry, getDefaultPageSettings } from '../../utils/academicDocEngine';
import { renderRichAcademicContent } from '../../utils/richTextUtils';

const A4_WIDTH_PX = 794; // 210mm @ 96dpi
const A4_HEIGHT_PX = 1123; // 297mm @ 96dpi
const MM_TO_PX = 96 / 25.4;

function renderInlineFormatted(text) {
  return renderRichAcademicContent(text);
}

function renderMultiline(text) {
  return renderRichAcademicContent(text);
}

function getSliceForListPage(entries, pageData) {
  const start = Math.max(0, Number(pageData?.startEntryIndex) || 0);
  const max = Number(pageData?.maxEntriesPerPage) || 0;
  if (start === 0 && max <= 0) return entries;
  if (max > 0) return entries.slice(start, start + max);
  return entries.slice(start);
}

export default function A4PagePreview({
  page,
  documentTitle,
  structure,
  zoom = 0.78,
  onOverflowChange,
  onSelectPage,
}) {
  const contentBoxRef = useRef(null);
  const contentInnerRef = useRef(null);
  const onOverflowChangeRef = useRef(onOverflowChange);
  onOverflowChangeRef.current = onOverflowChange;
  const [overflowInfo, setOverflowInfo] = useState({ isOverflowing: false, overflowPx: 0, overflowMm: 0 });

  const settings = { ...getDefaultPageSettings(page?.pageType), ...(page?.settings || {}) };
  const mTopPx = (Number(settings.marginTop) || 25.4) * MM_TO_PX;
  const mBottomPx = (Number(settings.marginBottom) || 25.4) * MM_TO_PX;
  const mLeftPx = (Number(settings.marginLeft) || 31.75) * MM_TO_PX;
  const mRightPx = (Number(settings.marginRight) || 25.4) * MM_TO_PX;

  const meta = structure?.pageMetaById?.[page?.id] || {};
  const d = page?.data || {};
  const fontSizePt = Number(settings.fontSize) || 12;
  const lineSpacing = Number(settings.lineSpacing) || 1.5;
  const paraGapPx = Number(settings.paragraphSpacing) ?? 8;

  useLayoutEffect(() => {
    const box = contentBoxRef.current;
    const inner = contentInnerRef.current;
    if (!box || !inner || !page?.id) return;

    const measure = () => {
      const available = box.clientHeight;
      const actual = inner.scrollHeight;
      const diff = Math.max(0, Math.ceil(actual - available));
      const info = {
        isOverflowing: diff > 2,
        overflowPx: diff,
        overflowMm: Math.round((diff / MM_TO_PX) * 10) / 10,
      };
      setOverflowInfo(info);
      onOverflowChangeRef.current?.(page.id, info);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    ro.observe(box);
    return () => ro.disconnect();
  }, [page, structure, settings.fontSize, settings.lineSpacing, settings.paragraphSpacing, settings.marginTop, settings.marginBottom, settings.marginLeft, settings.marginRight]);

  if (!page) return null;

  const renderBlocks = (blocks) => {
    const blockMetaById = meta.blockMetaById || {};
    return (blocks || []).map((blk) => {
      if (blk.type === 'heading') {
        const bMeta = blockMetaById[blk.id] || {};
        const level = Number(blk.level) || 1;
        const prefix = bMeta.number ? `${bMeta.number} ` : '';
        const text = level === 1 ? `${prefix}${(blk.title || '').toUpperCase()}` : `${prefix}${blk.title || ''}`;
        return (
          <div
            key={blk.id}
            style={{
              fontWeight: 700,
              fontSize: level === 1 ? `${fontSizePt + 1}pt` : `${fontSizePt}pt`,
              textAlign: 'left',
              marginTop: '12px',
              marginBottom: `${Math.max(4, paraGapPx * 0.7)}px`,
              lineHeight: 1.3,
              color: '#000000',
            }}
          >
            {text}
          </div>
        );
      }

      if (blk.type === 'paragraph') {
        if (!blk.content) return null;
        return (
          <div
            key={blk.id}
            style={{
              textAlign: blk.align || settings.alignment || 'justify',
              fontWeight: blk.bold ? 700 : 400,
              fontStyle: blk.italic ? 'italic' : 'normal',
              marginBottom: `${blk.spacingAfter ?? paraGapPx}px`,
              lineHeight: blk.lineSpacing || lineSpacing,
              textIndent: blk.firstLineIndent ? '28px' : undefined,
              fontSize: `${fontSizePt}pt`,
              color: '#000000',
            }}
          >
            {renderMultiline(blk.content)}
          </div>
        );
      }

      if (blk.type === 'list') {
        const items = Array.isArray(blk.items) ? blk.items.filter((x) => x !== undefined) : [];
        const ListTag = blk.listType === 'numbered' ? 'ol' : 'ul';
        return (
          <ListTag
            key={blk.id}
            style={{
              paddingLeft: '24px',
              marginBottom: `${paraGapPx}px`,
              textAlign: settings.alignment || 'justify',
              lineHeight: lineSpacing,
              fontSize: `${fontSizePt}pt`,
            }}
          >
            {items.map((it, idx) => (
              <li key={idx} style={{ marginBottom: '4px' }}>
                {renderInlineFormatted(it)}
              </li>
            ))}
          </ListTag>
        );
      }

      if (blk.type === 'figure') {
        const bMeta = blockMetaById[blk.id] || {};
        const figNumber = bMeta.figNumber || 'Fig.';
        const align = blk.alignment || 'center';
        const justify = align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center';
        return (
          <div key={blk.id} style={{ margin: '12px 0', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: justify }}>
              {blk.imageUrl ? (
                <img
                  src={blk.imageUrl}
                  alt={blk.caption || figNumber}
                  style={{
                    width: blk.width ? `${blk.width}px` : '320px',
                    height: blk.height ? `${blk.height}px` : 'auto',
                    maxWidth: '100%',
                    objectFit: 'contain',
                    border: '1px solid #e2e8f0',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: blk.width ? `${blk.width}px` : '280px',
                    height: '120px',
                    border: '1px dashed #94a3b8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#64748b',
                    fontSize: '10pt',
                  }}
                >
                  No image uploaded
                </div>
              )}
            </div>
            <div style={{ fontWeight: 700, fontSize: `${Math.max(10, fontSizePt - 0.5)}pt`, marginTop: '6px' }}>
              {figNumber} {blk.caption || ''}
            </div>
            {blk.description && (
              <div style={{ fontStyle: 'italic', fontSize: `${Math.max(9.5, fontSizePt - 1)}pt`, color: '#334155', marginTop: '2px' }}>
                {blk.description}
              </div>
            )}
          </div>
        );
      }

      if (blk.type === 'table') {
        const bMeta = blockMetaById[blk.id] || {};
        const tblNumber = bMeta.tableNumber || 'Table';
        const headers = Array.isArray(blk.headers) ? blk.headers : [];
        const rows = Array.isArray(blk.rows) ? blk.rows : [];
        const allRows = headers.length > 0 ? [headers, ...rows] : rows;
        const merges = Array.isArray(blk.merges) ? blk.merges : [];
        const occupied = new Set();
        const mergeLookup = {};
        merges.forEach((m) => {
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
        });
        const align = blk.alignment || 'center';
        const widthPct = Math.min(100, Math.max(30, Number(blk.widthPercent) || 100));
        const marginLeft = align === 'center' ? 'auto' : align === 'right' ? 'auto' : '0';
        const marginRight = align === 'center' ? 'auto' : align === 'left' ? 'auto' : '0';
        const cellFontSize = Math.max(8, Number(blk.fontSize) || Math.min(10.5, fontSizePt - 1));

        return (
          <div key={blk.id} style={{ margin: '12px 0' }}>
            <div style={{ fontWeight: 700, textAlign: 'center', fontSize: `${Math.max(10, fontSizePt - 0.5)}pt`, marginBottom: '6px' }}>
              {tblNumber} {blk.caption || ''}
            </div>
            <table
              style={{
                width: `${widthPct}%`,
                marginLeft,
                marginRight,
                borderCollapse: 'collapse',
                fontSize: `${cellFontSize}pt`,
              }}
            >
              <tbody>
                {allRows.map((row, rIdx) => {
                  const isHeader = rIdx === 0 && headers.length > 0;
                  return (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => {
                        if (occupied.has(`${rIdx}:${cIdx}`)) return null;
                        const m = mergeLookup[`${rIdx}:${cIdx}`];
                        const CellTag = isHeader ? 'th' : 'td';
                        return (
                          <CellTag
                            key={cIdx}
                            rowSpan={m?.rowSpan > 1 ? m.rowSpan : undefined}
                            colSpan={m?.colSpan > 1 ? m.colSpan : undefined}
                            style={{
                              border: '1px solid #1e293b',
                              padding: '5px 7px',
                              backgroundColor: isHeader ? '#f1f5f9' : '#ffffff',
                              fontWeight: isHeader ? 700 : 400,
                              textAlign: isHeader ? 'center' : 'left',
                              verticalAlign: 'middle',
                            }}
                          >
                            {cell}
                          </CellTag>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {blk.notes && (
              <div style={{ fontStyle: 'italic', fontSize: `${Math.max(8.5, cellFontSize - 0.5)}pt`, color: '#334155', marginTop: '4px' }}>
                Note: {blk.notes}
              </div>
            )}
          </div>
        );
      }

      return null;
    });
  };

  const renderPageBody = () => {
    switch (page.pageType) {
      case 'title_page':
        return (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '100%' }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 5}pt`, textTransform: 'uppercase', lineHeight: 1.35 }}>
                {d.projectTitle || documentTitle || 'PROJECT TITLE'}
              </div>
              {d.subtitle && (
                <div style={{ fontWeight: 700, fontStyle: 'italic', fontSize: `${fontSizePt + 1}pt`, marginTop: '8px' }}>
                  {d.subtitle}
                </div>
              )}
              {d.submissionStatement && (
                <div style={{ fontStyle: 'italic', fontSize: `${fontSizePt - 0.5}pt`, marginTop: '20px', lineHeight: 1.45, whiteSpace: 'pre-line' }}>
                  {d.submissionStatement}
                </div>
              )}
              {d.courseName && (
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 1}pt`, marginTop: '10px', textTransform: 'uppercase' }}>
                  {d.courseName}
                </div>
              )}
            </div>

            <div style={{ margin: '22px 0' }}>
              <div style={{ fontStyle: 'italic', marginBottom: '8px' }}>Submitted by</div>
              {(Array.isArray(d.studentNames) ? d.studentNames : []).map((st, idx) =>
                st?.name || st?.registerNumber ? (
                  <div key={idx} style={{ fontWeight: 700, fontSize: `${fontSizePt + 0.5}pt`, textTransform: 'uppercase', marginBottom: '4px' }}>
                    {st.name} {st.registerNumber ? `(${st.registerNumber})` : ''}
                  </div>
                ) : null
              )}

              {d.projectGuideName && (
                <div style={{ marginTop: '20px' }}>
                  <div style={{ fontStyle: 'italic', fontSize: `${fontSizePt - 0.5}pt` }}>Under the Guidance of</div>
                  <div style={{ fontWeight: 700, marginTop: '4px' }}>{d.projectGuideName}</div>
                  {d.guideDesignation && <div style={{ fontSize: `${fontSizePt - 1}pt` }}>{d.guideDesignation}</div>}
                </div>
              )}

              {d.collegeLogo?.url && (
                <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'center' }}>
                  <img
                    src={d.collegeLogo.url}
                    alt="College Logo"
                    style={{
                      width: `${d.collegeLogo.width || 95}px`,
                      height: `${d.collegeLogo.height || 95}px`,
                      objectFit: 'contain',
                    }}
                  />
                </div>
              )}
            </div>

            <div>
              {d.departmentName && (
                <div style={{ fontWeight: 700, textTransform: 'uppercase' }}>DEPARTMENT OF {d.departmentName}</div>
              )}
              {d.collegeName && (
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 1.5}pt`, textTransform: 'uppercase', marginTop: '4px' }}>
                  {d.collegeName}
                </div>
              )}
              {d.additionalCollegeDetails && (
                <div style={{ fontSize: `${fontSizePt - 1.5}pt`, marginTop: '2px', whiteSpace: 'pre-line' }}>
                  {d.additionalCollegeDetails}
                </div>
              )}
              {d.universityName && (
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt - 0.5}pt`, textTransform: 'uppercase', marginTop: '4px' }}>
                  {d.universityName}
                </div>
              )}
              {(d.submissionMonthYear || d.academicYear) && (
                <div style={{ fontWeight: 700, textTransform: 'uppercase', marginTop: '12px' }}>
                  {[d.submissionMonthYear, d.academicYear].filter(Boolean).join(' • ')}
                </div>
              )}
            </div>
          </div>
        );

      case 'declaration':
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '26px' }}>
              {d.heading || 'DECLARATION'}
            </div>
            <div style={{ textAlign: 'justify', lineHeight: lineSpacing, marginBottom: '42px' }}>
              {renderMultiline(d.content)}
            </div>
            <div style={{ marginTop: '36px' }}>
              {(Array.isArray(d.students) ? d.students : []).map((st, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '24px' }}>
                  <div style={{ fontWeight: 700 }}>
                    {st.name || 'Student Name'}
                    {st.registerNumber ? ` (${st.registerNumber})` : ''}
                  </div>
                  <div style={{ borderTop: '1px solid #000', paddingTop: '3px', minWidth: '150px', textAlign: 'center', fontSize: `${fontSizePt - 0.5}pt` }}>
                    {st.signatureLabel || 'Signature of Student'}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '32px', fontWeight: 700 }}>
              {d.place && <div>Place: {d.place}</div>}
              {d.date && <div style={{ marginTop: '4px' }}>Date: {d.date}</div>}
            </div>
          </div>
        );

      case 'certificate':
        return (
          <div>
            {d.collegeLogo?.url && (
              <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                <img src={d.collegeLogo.url} alt="Logo" style={{ width: '65px', height: '65px', objectFit: 'contain' }} />
              </div>
            )}
            {d.collegeDetails && (
              <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 1}pt`, textAlign: 'center', textTransform: 'uppercase', whiteSpace: 'pre-line', marginBottom: '18px' }}>
                {d.collegeDetails}
              </div>
            )}
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '24px' }}>
              {d.heading || 'BONAFIDE CERTIFICATE'}
            </div>
            <div style={{ textAlign: 'justify', lineHeight: lineSpacing, marginBottom: '16px' }}>
              {renderMultiline(d.statement)}
            </div>
            {d.studentsSummary && (
              <div style={{ fontWeight: 700, textAlign: 'center', marginBottom: '48px' }}>
                {d.studentsSummary}
              </div>
            )}
            <div
              style={{
                marginTop: '56px',
                display: 'flex',
                flexDirection: d.signaturePositions === 'stacked' ? 'column' : 'row',
                justifyContent: 'space-between',
                gap: '28px',
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{d.guideName || 'Project Guide'}</div>
                <div style={{ fontSize: `${fontSizePt - 1}pt` }}>{d.guideDesignation}</div>
                <div style={{ fontSize: `${fontSizePt - 1}pt` }}>{d.guideDepartment}</div>
              </div>
              <div style={{ textAlign: d.signaturePositions === 'stacked' ? 'left' : 'right' }}>
                <div style={{ fontWeight: 700 }}>{d.hodName || 'Head of the Department'}</div>
                <div style={{ fontSize: `${fontSizePt - 1}pt` }}>{d.hodDesignation}</div>
                <div style={{ fontSize: `${fontSizePt - 1}pt` }}>{d.hodDepartment}</div>
              </div>
            </div>
            {d.showExaminers !== false && (
              <div style={{ marginTop: '64px', display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: `${fontSizePt - 0.5}pt` }}>
                <span>{d.examiner1Label || 'Internal Examiner'}</span>
                <span>{d.examiner2Label || 'External Examiner'}</span>
              </div>
            )}
            {(d.place || d.date) && (
              <div style={{ marginTop: '28px', fontSize: `${fontSizePt - 0.5}pt` }}>
                {d.place && <span>Place: {d.place} &nbsp;&nbsp;</span>}
                {d.date && <span>Date: {d.date}</span>}
              </div>
            )}
          </div>
        );

      case 'acknowledgement':
      case 'abstract':
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '22px' }}>
              {d.heading || page.title}
            </div>
            <div style={{ textAlign: settings.alignment || 'justify', lineHeight: lineSpacing }}>
              {renderMultiline(d.content)}
            </div>
            {page.pageType === 'abstract' && d.keywords && (
              <div style={{ marginTop: '18px' }}>
                <strong>Keywords:</strong> {d.keywords}
              </div>
            )}
            {page.pageType === 'acknowledgement' && d.signOff && (
              <div style={{ marginTop: '34px', textAlign: 'right', fontWeight: 700 }}>{d.signOff}</div>
            )}
          </div>
        );

      case 'toc': {
        let entries = structure?.tocEntries || [];
        if (d.includePreliminary === false) entries = entries.filter((e) => e.type !== 'preliminary');
        if (d.maxDepth) entries = entries.filter((e) => e.level <= Number(d.maxDepth));
        entries = getSliceForListPage(entries, d);
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '18px' }}>
              {d.heading || 'TABLE OF CONTENTS'}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, borderBottom: '1px solid #000', paddingBottom: '6px', marginBottom: '8px' }}>
              <span>DESCRIPTION</span>
              <span>PAGE NO.</span>
            </div>
            {entries.length === 0 ? (
              <div style={{ color: '#64748b', fontStyle: 'italic' }}>No chapters or headings created yet.</div>
            ) : (
              entries.map((entry) => {
                const isMajor = entry.level === 0 || entry.level === 1;
                const indentPx = entry.level > 0 ? Math.min(4, entry.level) * 18 : 0;
                return (
                  <div
                    key={entry.id}
                    onClick={() => onSelectPage?.(entry.pageId)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      paddingLeft: `${indentPx}px`,
                      marginBottom: '5px',
                      fontWeight: isMajor ? 700 : 400,
                      fontSize: `${fontSizePt - 0.5}pt`,
                      cursor: onSelectPage ? 'pointer' : 'default',
                    }}
                  >
                    <span style={{ paddingRight: '12px' }}>{entry.displayText}</span>
                    <span style={{ flexShrink: 0 }}>{entry.pageNumber}</span>
                  </div>
                );
              })
            )}
          </div>
        );
      }

      case 'list_of_figures':
      case 'list_of_tables': {
        const isFig = page.pageType === 'list_of_figures';
        const raw = isFig ? structure?.figureEntries || [] : structure?.tableEntries || [];
        const entries = getSliceForListPage(raw, d);
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '18px' }}>
              {d.heading || (isFig ? 'LIST OF FIGURES' : 'LIST OF TABLES')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, borderBottom: '1px solid #000', paddingBottom: '6px', marginBottom: '8px' }}>
              <span>{isFig ? 'FIG. NO. — TITLE' : 'TABLE NO. — TITLE'}</span>
              <span>PAGE NO.</span>
            </div>
            {entries.length === 0 ? (
              <div style={{ color: '#64748b', fontStyle: 'italic' }}>
                No {isFig ? 'figures' : 'tables'} added yet. Add {isFig ? 'figures' : 'tables'} inside any chapter.
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => onSelectPage?.(entry.pageId)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: '6px',
                    fontSize: `${fontSizePt - 0.5}pt`,
                    cursor: onSelectPage ? 'pointer' : 'default',
                  }}
                >
                  <span>
                    <strong>{isFig ? entry.figNumber : entry.tableNumber}</strong>&nbsp;&nbsp;{entry.caption}
                  </span>
                  <span>{entry.pageNumber}</span>
                </div>
              ))
            )}
          </div>
        );
      }

      case 'abbreviations':
      case 'notations': {
        const isAbbr = page.pageType === 'abbreviations';
        const items = Array.isArray(d.items) ? d.items : [];
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '20px' }}>
              {d.heading || (isAbbr ? 'LIST OF ABBREVIATIONS' : 'LIST OF NOTATIONS')}
            </div>
            {items.map((item, idx) => (
              <div key={item.id || idx} style={{ display: 'flex', gap: '16px', marginBottom: '7px' }}>
                <div style={{ width: '130px', fontWeight: 700, flexShrink: 0 }}>
                  {isAbbr ? item.abbr : item.symbol}
                </div>
                <div>
                  {isAbbr ? item.fullForm : [item.description, item.unit ? `(${item.unit})` : ''].filter(Boolean).join(' ')}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'chapter':
        return (
          <div>
            {!d.isContinuation ? (
              <div style={{ textAlign: 'center', marginBottom: '22px' }}>
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt` }}>
                  CHAPTER {meta.chapterNumber || 1}
                </div>
                <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textTransform: 'uppercase', marginTop: '4px' }}>
                  {d.chapterTitle || page.title}
                </div>
              </div>
            ) : d.continuationSubtitle ? (
              <div style={{ textAlign: 'right', fontStyle: 'italic', fontSize: `${fontSizePt - 1}pt`, marginBottom: '10px', color: '#475569' }}>
                {d.continuationSubtitle}
              </div>
            ) : null}
            {renderBlocks(d.blocks)}
          </div>
        );

      case 'summary':
      case 'custom':
        return (
          <div>
            {(page.pageType === 'summary' || d.showHeading !== false) && (
              <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '20px' }}>
                {d.heading || page.title}
              </div>
            )}
            {renderBlocks(d.blocks)}
          </div>
        );

      case 'references': {
        const entries = Array.isArray(d.entries) ? d.entries : [];
        const style = d.citationStyle || 'IEEE';
        return (
          <div>
            <div style={{ fontWeight: 700, fontSize: `${fontSizePt + 3}pt`, textAlign: 'center', textTransform: 'uppercase', marginBottom: '20px' }}>
              {d.heading || 'REFERENCES'}
            </div>
            {entries.length === 0 ? (
              <div style={{ color: '#64748b', fontStyle: 'italic' }}>No reference entries added yet.</div>
            ) : (
              entries.map((entry, idx) => (
                <div key={entry.id || idx} style={{ textAlign: 'justify', lineHeight: lineSpacing, marginBottom: '10px' }}>
                  {formatReferenceEntry(entry, style, idx + 1)}
                </div>
              ))
            )}
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div
      style={{
        width: `${A4_WIDTH_PX * zoom}px`,
        height: `${A4_HEIGHT_PX * zoom}px`,
        position: 'relative',
        flexShrink: 0,
      }}
    >
      <div
        className="shadow-lg"
        style={{
          width: `${A4_WIDTH_PX}px`,
          height: `${A4_HEIGHT_PX}px`,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          backgroundColor: '#ffffff',
          color: '#000000',
          fontFamily: `${settings.fontFamily || 'Times New Roman'}, Georgia, serif`,
          fontSize: `${fontSizePt}pt`,
          lineHeight: lineSpacing,
          position: 'relative',
          boxSizing: 'border-box',
          border: overflowInfo.isOverflowing ? '2px solid #dc2626' : '1px solid #cbd5e1',
          overflow: 'hidden',
        }}
      >
        {/* Inner Margin Box */}
        <div
          ref={contentBoxRef}
          style={{
            position: 'absolute',
            top: `${mTopPx}px`,
            left: `${mLeftPx}px`,
            right: `${mRightPx}px`,
            bottom: `${Math.max(44, mBottomPx)}px`,
            overflow: 'hidden',
          }}
        >
          <div ref={contentInnerRef}>{renderPageBody()}</div>
        </div>

        {/* Overflow visual boundary indicator */}
        {overflowInfo.isOverflowing && (
          <div
            style={{
              position: 'absolute',
              left: `${mLeftPx}px`,
              right: `${mRightPx}px`,
              bottom: `${Math.max(44, mBottomPx)}px`,
              borderTop: '2px dashed #dc2626',
              pointerEvents: 'none',
            }}
          >
            <span
              style={{
                position: 'absolute',
                right: 0,
                top: '-20px',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '10px',
                fontFamily: 'Inter, sans-serif',
                fontWeight: 700,
                padding: '1px 6px',
                borderRadius: '3px',
              }}
            >
              OVERFLOW (+{overflowInfo.overflowMm} mm)
            </span>
          </div>
        )}

        {/* Bottom-center page number */}
        {meta.displayedPageNumber && (
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: `${Math.max(18, mBottomPx * 0.45)}px`,
              textAlign: 'center',
              fontSize: '11pt',
              color: '#000000',
              fontFamily: `${settings.fontFamily || 'Times New Roman'}, Georgia, serif`,
            }}
          >
            {meta.displayedPageNumber}
          </div>
        )}
      </div>
    </div>
  );
}
