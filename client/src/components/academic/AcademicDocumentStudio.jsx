import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  ButtonGroup,
  Form,
  Navbar,
  Offcanvas,
  Spinner,
  Row,
  Col,
} from 'react-bootstrap';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Columns,
  Copy,
  Download,
  Edit3,
  Eye,
  FilePlus,
  GripVertical,
  Layers,
  LayoutTemplate,
  List,
  MoveDown,
  MoveUp,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Settings2,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { documentAPI } from '../../services/api';
import {
  computeDocumentStructure,
  createPage,
  duplicatePageInList,
  extractTemplateDraftFromDocument,
  getDefaultPageSettings,
} from '../../utils/academicDocEngine';
import TemplateEditorModal from './TemplateEditorModal';
import A4PagePreview from './A4PagePreview';
import PageSpecificEditor from './PageSpecificEditor';
import {
  AddChapterModal,
  AddPageModal,
  DuplicatePageModal,
  FigureEditorModal,
  TableEditorModal,
} from './AcademicModals';

export default function AcademicDocumentStudio({ initialDocument }) {
  const navigate = useNavigate();

  const [docTitle, setDocTitle] = useState(initialDocument?.title || 'Academic Report');
  const [pages, setPages] = useState(() => initialDocument?.pages || []);
  const [activePageId, setActivePageId] = useState(() => initialDocument?.pages?.[0]?.id || null);

  // Undo / Redo history
  const [past, setPast] = useState([]);
  const [future, setFuture] = useState([]);

  // Save state & Auto-save
  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'unsaved' | 'saving' | 'error'
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const autoSaveTimerRef = useRef(null);
  const isFirstMountRef = useRef(true);

  // Layout & preview controls
  const [viewMode, setViewMode] = useState('split'); // 'editor' | 'split' | 'preview' | 'all_pages'
  const [zoom, setZoom] = useState(0.76);
  const [fitZoom, setFitZoom] = useState(1);
  const previewWrapRef = useRef(null);
  const [showRightSidebar, setShowRightSidebar] = useState(true);
  const [showMobilePages, setShowMobilePages] = useState(false);
  const [showMobileSettings, setShowMobileSettings] = useState(false);
  const [keepTitleCenteredOnAllAlign, setKeepTitleCenteredOnAllAlign] = useState(true);
  const [exportingFormat, setExportingFormat] = useState(null);

  // Overflow map: pageId -> { isOverflowing, overflowPx, overflowMm }
  const [overflowMap, setOverflowMap] = useState({});

  // Drag-and-drop state
  const [dragIdx, setDragIdx] = useState(null);

  // Modals
  const [showAddPage, setShowAddPage] = useState(false);
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [showDuplicate, setShowDuplicate] = useState(false);
  const [figureModalState, setFigureModalState] = useState({ show: false, figure: null, blockIndex: null });
  const [tableModalState, setTableModalState] = useState({ show: false, table: null, blockIndex: null });
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);

  const structure = useMemo(() => computeDocumentStructure(pages), [pages]);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) || pages[0] || null,
    [pages, activePageId]
  );

  const activePageIndex = useMemo(
    () => (activePage ? pages.findIndex((p) => p.id === activePage.id) : -1),
    [pages, activePage]
  );

  const activeOverflow = activePage ? overflowMap[activePage.id] : null;

  useEffect(() => {
    const el = previewWrapRef.current;
    if (!el) return;
    const updateFit = () => {
      const avail = el.clientWidth - 28;
      if (avail > 0) {
        setFitZoom(Math.min(1, Math.max(0.32, avail / 794)));
      }
    };
    updateFit();
    const ro = new ResizeObserver(updateFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, showRightSidebar]);

  const effectiveZoom = Math.min(zoom, fitZoom);

  // Commit pages with undo history
  const commitPages = useCallback((updater, recordHistory = true) => {
    setPages((prev) => {
      const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
      const next = nextRaw.map((p, i) => ({ ...p, order: i }));
      if (recordHistory) {
        setPast((h) => [...h.slice(-29), prev]);
        setFuture([]);
      }
      return next;
    });
    setSaveState('unsaved');
  }, []);

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [pages, ...f]);
    setPages(previous);
    setSaveState('unsaved');
  }, [past, pages]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h, pages]);
    setPages(next);
    setSaveState('unsaved');
  }, [future, pages]);

  // Keyboard Undo / Redo
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const persistDocument = useCallback(async (titleToSave, pagesToSave) => {
    setSaveState('saving');
    try {
      await documentAPI.update(initialDocument._id, {
        title: titleToSave,
        pages: pagesToSave,
        builderMode: 'page-based',
      });
      setSaveState('saved');
      setLastSavedAt(new Date());
    } catch (err) {
      console.error('Save error:', err);
      setSaveState('error');
    }
  }, [initialDocument._id]);

  // Debounced auto-save (1.8s)
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      persistDocument(docTitle, pages);
    }, 1800);
    return () => clearTimeout(autoSaveTimerRef.current);
  }, [docTitle, pages, persistDocument]);

  const handleManualSave = () => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    persistDocument(docTitle, pages);
  };

  const handleExport = async (format) => {
    setExportingFormat(format);
    try {
      // Save latest changes first so export matches preview 1:1
      await persistDocument(docTitle, pages);
      const res = await documentAPI.export(initialDocument._id, format);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = window.document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${docTitle || 'Academic_Report'}.${format}`);
      window.document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed:', err);
      alert(`Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleOverflowChange = useCallback((pageId, info) => {
    setOverflowMap((prev) => {
      const cur = prev[pageId];
      if (cur && cur.isOverflowing === info.isOverflowing && cur.overflowPx === info.overflowPx) {
        return prev;
      }
      return { ...prev, [pageId]: info };
    });
  }, []);

  // Page insertion helpers
  const insertPageAt = (newPage, insertPos, refPageId) => {
    commitPages((prev) => {
      const next = [...prev];
      const refIdx = next.findIndex((p) => p.id === refPageId);
      let idx = next.length;
      if (insertPos === 'start') idx = 0;
      else if (insertPos === 'after_active' && refIdx !== -1) idx = refIdx + 1;
      else if (insertPos === 'before_active' && refIdx !== -1) idx = refIdx;
      next.splice(idx, 0, newPage);
      return next;
    });
    setActivePageId(newPage.id);
  };

  const handleAddPage = ({ entry, insertPos, customTitle, activePageId: refId }) => {
    const newPage = createPage(entry.pageType, {
      catalogKey: entry.key,
      title: customTitle || entry.label,
      customHeading: customTitle || undefined,
      presetTitle: entry.presetTitle,
      presetHeadings: entry.presetHeadings,
    });
    insertPageAt(newPage, insertPos, refId);
  };

  const handleAddChapter = ({ chapterTitle, isContinuation, introText, headings }) => {
    const newPage = createPage('chapter', {
      chapterTitle,
      isContinuation,
      introText,
      presetHeadings: headings,
      title: isContinuation ? `${chapterTitle || 'Chapter'} (Cont.)` : chapterTitle,
    });
    insertPageAt(newPage, 'after_active', activePage?.id);
  };

  const handleDuplicate = (opts) => {
    const { pages: nextPages, duplicatedPage } = duplicatePageInList(pages, opts);
    if (duplicatedPage) {
      commitPages(nextPages);
      setActivePageId(duplicatedPage.id);
    }
  };

  const handleDeletePage = (pageId) => {
    if (pages.length <= 1) {
      alert('A document must have at least one page.');
      return;
    }
    if (!window.confirm('Delete this page? All content on this page will be removed.')) return;
    const idx = pages.findIndex((p) => p.id === pageId);
    const next = pages.filter((p) => p.id !== pageId);
    commitPages(next);
    if (activePageId === pageId) {
      const fallback = next[Math.min(idx, next.length - 1)];
      setActivePageId(fallback?.id || null);
    }
  };

  const movePageOrder = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= pages.length) return;
    commitPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleDropPage = (dropIdx) => {
    if (dragIdx === null || dragIdx === dropIdx) {
      setDragIdx(null);
      return;
    }
    commitPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(dropIdx, 0, moved);
      return next;
    });
    setDragIdx(null);
  };

  // Active page updaters
  const updateActivePageData = (newData) => {
    if (!activePage) return;
    commitPages((prev) => prev.map((p) => (p.id === activePage.id ? { ...p, data: newData } : p)));
  };

  const updateActivePageTitle = (newTitle) => {
    if (!activePage) return;
    commitPages((prev) => prev.map((p) => (p.id === activePage.id ? { ...p, title: newTitle } : p)));
  };

  const updateActivePageSettings = (patch) => {
    if (!activePage) return;
    commitPages((prev) =>
      prev.map((p) =>
        p.id === activePage.id
          ? { ...p, settings: { ...getDefaultPageSettings(p.pageType), ...(p.settings || {}), ...patch } }
          : p
      )
    );
  };

  const stripBlockTextAlign = (html) => {
    if (!html || typeof html !== 'string') return html;
    return html.replace(/text-align\s*:\s*[^;'"]+;?/gi, '');
  };

  const applyAlignmentToAllPages = (targetAlign) => {
    commitPages((prev) =>
      prev.map((p) => {
        if (keepTitleCenteredOnAllAlign && p.pageType === 'title_page') return p;
        const nextSettings = {
          ...getDefaultPageSettings(p.pageType),
          ...(p.settings || {}),
          alignment: targetAlign,
        };
        const nextData = { ...(p.data || {}) };
        if (typeof nextData.content === 'string') {
          nextData.content = stripBlockTextAlign(nextData.content);
        }
        if (typeof nextData.statement === 'string') {
          nextData.statement = stripBlockTextAlign(nextData.statement);
        }
        if (Array.isArray(nextData.blocks)) {
          nextData.blocks = nextData.blocks.map((blk) =>
            blk.type === 'paragraph'
              ? { ...blk, align: undefined, content: stripBlockTextAlign(blk.content) }
              : blk
          );
        }
        return { ...p, settings: nextSettings, data: nextData };
      })
    );
  };

  const applyTypographyToAllPages = () => {
    commitPages((prev) =>
      prev.map((p) => ({
        ...p,
        settings: {
          ...getDefaultPageSettings(p.pageType),
          ...(p.settings || {}),
          fontFamily: activeSettings.fontFamily,
          fontSize: activeSettings.fontSize,
          lineSpacing: activeSettings.lineSpacing,
          paragraphSpacing: activeSettings.paragraphSpacing,
          marginTop: activeSettings.marginTop,
          marginBottom: activeSettings.marginBottom,
          marginLeft: activeSettings.marginLeft,
          marginRight: activeSettings.marginRight,
        },
      }))
    );
  };

  const handleAddContinuationFromPage = (srcPage) => {
    if (srcPage.pageType === 'toc') {
      const maxEntries = Number(srcPage.data?.maxEntriesPerPage) || 28;
      const startNext = (Number(srcPage.data?.startEntryIndex) || 0) + maxEntries;
      const newToc = createPage('toc', { title: 'Table of Contents (Cont.)' });
      newToc.data.startEntryIndex = startNext;
      newToc.data.maxEntriesPerPage = maxEntries;
      newToc.data.continuationIndex = (srcPage.data?.continuationIndex || 0) + 1;
      insertPageAt(newToc, 'after_active', srcPage.id);
    } else if (srcPage.pageType === 'chapter') {
      const newCh = createPage('chapter', {
        chapterTitle: srcPage.data?.chapterTitle || srcPage.title,
        isContinuation: true,
        title: `${srcPage.data?.chapterTitle || 'Chapter'} (Cont.)`,
      });
      insertPageAt(newCh, 'after_active', srcPage.id);
    }
  };

  const handleSaveFigure = (figBlock) => {
    if (!activePage) return;
    const blocks = Array.isArray(activePage.data?.blocks) ? [...activePage.data.blocks] : [];
    if (figureModalState.blockIndex !== null && figureModalState.blockIndex >= 0) {
      blocks[figureModalState.blockIndex] = figBlock;
    } else {
      blocks.push(figBlock);
    }
    updateActivePageData({ ...activePage.data, blocks });
  };

  const handleSaveTable = (tblBlock) => {
    if (!activePage) return;
    const blocks = Array.isArray(activePage.data?.blocks) ? [...activePage.data.blocks] : [];
    if (tableModalState.blockIndex !== null && tableModalState.blockIndex >= 0) {
      blocks[tableModalState.blockIndex] = tblBlock;
    } else {
      blocks.push(tblBlock);
    }
    updateActivePageData({ ...activePage.data, blocks });
  };

  // Overflow quick-fix helpers
  const shrinkMediaOnActivePage = () => {
    if (!activePage || !Array.isArray(activePage.data?.blocks)) return;
    const nextBlocks = activePage.data.blocks.map((blk) => {
      if (blk.type === 'figure') {
        return { ...blk, width: Math.max(120, Math.round((blk.width || 320) * 0.85)) };
      }
      if (blk.type === 'table') {
        return {
          ...blk,
          fontSize: Math.max(8, (blk.fontSize || 10.5) - 1),
          widthPercent: Math.max(60, (blk.widthPercent || 100) - 10),
        };
      }
      return blk;
    });
    updateActivePageData({ ...activePage.data, blocks: nextBlocks });
  };

  const activeSettings = activePage
    ? { ...getDefaultPageSettings(activePage.pageType), ...(activePage.settings || {}) }
    : getDefaultPageSettings('custom');

  // Compute next chapter / fig / table numbers for modal labels
  const nextChapterNum = useMemo(() => {
    let count = 0;
    for (const p of pages) {
      if (p.pageType === 'chapter' && !p.data?.isContinuation) count++;
    }
    return count + 1;
  }, [pages]);

  const nextFigLabel = useMemo(() => {
    if (figureModalState.figure && activePage) {
      const m = structure.pageMetaById[activePage.id]?.blockMetaById?.[figureModalState.figure.id];
      if (m?.figNumber) return m.figNumber;
    }
    const chNum = activePage ? structure.pageMetaById[activePage.id]?.chapterNumber : null;
    const count = (structure.figureEntries || []).length + 1;
    return chNum ? `Fig. ${chNum}.*` : `Fig. ${count}`;
  }, [figureModalState.figure, activePage, structure]);

  const nextTableLabel = useMemo(() => {
    if (tableModalState.table && activePage) {
      const m = structure.pageMetaById[activePage.id]?.blockMetaById?.[tableModalState.table.id];
      if (m?.tableNumber) return m.tableNumber;
    }
    const chNum = activePage ? structure.pageMetaById[activePage.id]?.chapterNumber : null;
    const count = (structure.tableEntries || []).length + 1;
    return chNum ? `Table ${chNum}.*` : `Table ${count}`;
  }, [tableModalState.table, activePage, structure]);

  const renderPagesSidebarBody = () => (
    <>
      <div className="p-2 border-bottom d-flex flex-column gap-2">
        <div className="d-flex justify-content-between align-items-center">
          <span className="fw-bold small text-uppercase text-muted">
            Pages ({pages.length})
          </span>
          <Badge bg="secondary" pill>
            {structure.totalRomanPages} Roman • {structure.totalArabicPages} Arabic
          </Badge>
        </div>
        <div className="d-grid gap-1" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Button size="sm" variant="primary" onClick={() => { setShowMobilePages(false); setShowAddPage(true); }}>
            <FilePlus size={13} className="me-1" /> Add Page
          </Button>
          <Button size="sm" variant="success" onClick={() => { setShowMobilePages(false); setShowAddChapter(true); }}>
            <Plus size={13} className="me-1" /> Add Chapter
          </Button>
          <Button size="sm" variant="outline-primary" onClick={() => { setShowMobilePages(false); setShowDuplicate(true); }} disabled={!activePage}>
            <Copy size={13} className="me-1" /> Duplicate
          </Button>
          <Button size="sm" variant="outline-danger" onClick={() => activePage && handleDeletePage(activePage.id)} disabled={!activePage || pages.length <= 1}>
            <Trash2 size={13} className="me-1" /> Delete
          </Button>
        </div>
      </div>

      <div className="flex-grow-1 overflow-y-auto p-2 d-flex flex-column gap-1">
        {pages.map((p, idx) => {
          const pMeta = structure.pageMetaById[p.id] || {};
          const isSelected = activePage?.id === p.id;
          const isOverflow = overflowMap[p.id]?.isOverflowing;
          return (
            <div
              key={p.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropPage(idx)}
              onClick={() => {
                setActivePageId(p.id);
                setShowMobilePages(false);
              }}
              className={`p-2 rounded border d-flex align-items-center gap-2 ${
                isSelected ? 'border-primary bg-primary-subtle' : 'bg-body border-secondary-subtle'
              }`}
              style={{ cursor: 'pointer' }}
            >
              <GripVertical size={14} className="text-muted flex-shrink-0" style={{ cursor: 'grab' }} />
              <div className="flex-grow-1 overflow-hidden">
                <div className="d-flex align-items-center justify-content-between gap-1">
                  <span className="fw-semibold small text-truncate">{p.title}</span>
                  {isOverflow && (
                    <AlertTriangle size={13} className="text-danger flex-shrink-0" title="Page content overflows A4 boundary" />
                  )}
                </div>
                <div className="d-flex align-items-center justify-content-between" style={{ fontSize: '11px' }}>
                  <span className="text-muted text-capitalize">{p.pageType.replace(/_/g, ' ')}</span>
                  <Badge bg={pMeta.displayedPageNumber ? 'dark' : 'secondary'} pill>
                    {pMeta.displayedPageNumber ? `p. ${pMeta.displayedPageNumber}` : 'unnumbered'}
                  </Badge>
                </div>
              </div>
              <div className="d-flex flex-column">
                <button
                  type="button"
                  className="btn btn-link p-0 text-muted"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    movePageOrder(idx, -1);
                  }}
                >
                  <MoveUp size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-link p-0 text-muted"
                  disabled={idx === pages.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    movePageOrder(idx, 1);
                  }}
                >
                  <MoveDown size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );

  const renderSettingsSidebarBody = () => (
    <>
      <h6 className="fw-bold small text-uppercase text-muted mb-3">Page Settings</h6>

      <Form.Group className="mb-2">
        <Form.Label className="small fw-semibold mb-1">Sidebar Page Label</Form.Label>
        <Form.Control
          size="sm"
          value={activePage?.title || ''}
          onChange={(e) => updateActivePageTitle(e.target.value)}
        />
      </Form.Group>

      <Form.Group className="mb-2">
        <Form.Label className="small fw-semibold mb-1">Font Family</Form.Label>
        <Form.Select
          size="sm"
          value={activeSettings.fontFamily}
          onChange={(e) => updateActivePageSettings({ fontFamily: e.target.value })}
        >
          <option value="Times New Roman">Times New Roman</option>
          <option value="Georgia">Georgia</option>
          <option value="Garamond">Garamond</option>
          <option value="Cambria">Cambria</option>
          <option value="Arial">Arial</option>
        </Form.Select>
      </Form.Group>

      <Row className="g-2 mb-2">
        <Col xs={6}>
          <Form.Label className="small fw-semibold mb-1">Font Size (pt)</Form.Label>
          <Form.Control
            type="number"
            step="0.5"
            min={8}
            max={16}
            size="sm"
            value={activeSettings.fontSize}
            onChange={(e) => updateActivePageSettings({ fontSize: Number(e.target.value) })}
          />
        </Col>
        <Col xs={6}>
          <Form.Label className="small fw-semibold mb-1">Line Spacing</Form.Label>
          <Form.Select
            size="sm"
            value={activeSettings.lineSpacing}
            onChange={(e) => updateActivePageSettings({ lineSpacing: Number(e.target.value) })}
          >
            <option value={1.0}>1.0</option>
            <option value={1.15}>1.15</option>
            <option value={1.35}>1.35</option>
            <option value={1.5}>1.5 (Academic)</option>
            <option value={1.75}>1.75</option>
            <option value={2.0}>2.0</option>
          </Form.Select>
        </Col>
      </Row>

      <Row className="g-2 mb-2">
        <Col xs={6}>
          <Form.Label className="small fw-semibold mb-1">Para Gap (px)</Form.Label>
          <Form.Control
            type="number"
            min={0}
            max={24}
            size="sm"
            value={activeSettings.paragraphSpacing}
            onChange={(e) => updateActivePageSettings({ paragraphSpacing: Number(e.target.value) })}
          />
        </Col>
        <Col xs={6}>
          <Form.Label className="small fw-semibold mb-1">Alignment</Form.Label>
          <Form.Select
            size="sm"
            value={activeSettings.alignment}
            onChange={(e) => updateActivePageSettings({ alignment: e.target.value })}
          >
            <option value="justify">Justified</option>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </Form.Select>
        </Col>
      </Row>

      <div className="p-2 border rounded bg-body mb-2">
        <div className="small fw-semibold mb-1">Apply to Full Document (All Pages)</div>
        <div className="d-grid gap-1 mb-2" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <Button
            size="sm"
            variant="outline-primary"
            onClick={() => applyAlignmentToAllPages(activeSettings.alignment || 'justify')}
          >
            Align All ({activeSettings.alignment})
          </Button>
          <Button size="sm" variant="outline-secondary" onClick={applyTypographyToAllPages}>
            Font & Spacing All
          </Button>
        </div>
        <Form.Check
          type="checkbox"
          id="keep-title-centered"
          label="Keep Title Page centered"
          className="small text-muted"
          checked={keepTitleCenteredOnAllAlign}
          onChange={(e) => setKeepTitleCenteredOnAllAlign(e.target.checked)}
        />
      </div>

      <hr className="my-2" />
      <div className="d-flex justify-content-between align-items-center mb-1">
        <span className="small fw-semibold">Margins (mm)</span>
        <Button
          size="sm"
          variant="link"
          className="p-0 small"
          onClick={() =>
            updateActivePageSettings({ marginTop: 25.4, marginBottom: 25.4, marginLeft: 31.75, marginRight: 25.4 })
          }
        >
          Reset A4 Std
        </Button>
      </div>
      <Row className="g-1 mb-2">
        <Col xs={6}>
          <Form.Control
            type="number"
            step="1"
            size="sm"
            value={activeSettings.marginTop}
            onChange={(e) => updateActivePageSettings({ marginTop: Number(e.target.value) })}
            title="Top margin (mm)"
          />
          <div className="text-muted" style={{ fontSize: '10px' }}>Top (mm)</div>
        </Col>
        <Col xs={6}>
          <Form.Control
            type="number"
            step="1"
            size="sm"
            value={activeSettings.marginBottom}
            onChange={(e) => updateActivePageSettings({ marginBottom: Number(e.target.value) })}
            title="Bottom margin (mm)"
          />
          <div className="text-muted" style={{ fontSize: '10px' }}>Bottom (mm)</div>
        </Col>
        <Col xs={6}>
          <Form.Control
            type="number"
            step="1"
            size="sm"
            value={activeSettings.marginLeft}
            onChange={(e) => updateActivePageSettings({ marginLeft: Number(e.target.value) })}
            title="Left binding margin (mm)"
          />
          <div className="text-muted" style={{ fontSize: '10px' }}>Left (mm)</div>
        </Col>
        <Col xs={6}>
          <Form.Control
            type="number"
            step="1"
            size="sm"
            value={activeSettings.marginRight}
            onChange={(e) => updateActivePageSettings({ marginRight: Number(e.target.value) })}
            title="Right margin (mm)"
          />
          <div className="text-muted" style={{ fontSize: '10px' }}>Right (mm)</div>
        </Col>
      </Row>

      <hr className="my-2" />
      <span className="small fw-semibold d-block mb-1">Page Numbering</span>
      <Form.Select
        size="sm"
        className="mb-2"
        value={activeSettings.numberingGroup}
        onChange={(e) => updateActivePageSettings({ numberingGroup: e.target.value })}
      >
        <option value="none">Unnumbered (None)</option>
        <option value="roman">Roman (i, ii, iii...)</option>
        <option value="arabic">Arabic (1, 2, 3...)</option>
      </Form.Select>
      <Form.Check
        type="switch"
        label="Show Page Number on Footer"
        checked={activeSettings.showPageNumber !== false}
        disabled={activeSettings.numberingGroup === 'none'}
        onChange={(e) => updateActivePageSettings({ showPageNumber: e.target.checked })}
      />

      <hr className="my-2" />
      <div className="small text-muted">
        <div><strong>Dimensions:</strong> A4 Portrait (210 × 297 mm)</div>
        <div><strong>Detected TOC entries:</strong> {structure.tocEntries.length}</div>
        <div><strong>Figures:</strong> {structure.figureEntries.length} • <strong>Tables:</strong> {structure.tableEntries.length}</div>
      </div>
    </>
  );

  return (
    <div className="d-flex flex-column vh-100 bg-body overflow-hidden">
      {/* Top Toolbar */}
      <Navbar bg="body-tertiary" className="border-bottom px-2 px-md-3 py-2 flex-shrink-0 flex-wrap justify-content-between gap-2">
        <div className="d-flex align-items-center gap-2 flex-grow-1 flex-lg-grow-0" style={{ minWidth: '200px' }}>
          <Button variant="outline-secondary" size="sm" onClick={() => navigate('/documents')}>
            <ArrowLeft size={15} /> <span className="d-none d-sm-inline">Back</span>
          </Button>
          <Button variant="outline-primary" size="sm" className="d-lg-none" onClick={() => setShowMobilePages(true)}>
            <List size={15} /> <span className="d-none d-sm-inline">Pages</span>
          </Button>
          <Form.Control
            size="sm"
            value={docTitle}
            onChange={(e) => {
              setDocTitle(e.target.value);
              setSaveState('unsaved');
            }}
            className="fw-bold border-0 bg-transparent px-2"
            style={{ maxWidth: '220px', minWidth: '100px', fontSize: '15px' }}
          />
          <span className="small text-nowrap">
            {saveState === 'saving' && (
              <Badge bg="info" text="dark">
                <Spinner size="sm" animation="border" className="me-1" /> Saving...
              </Badge>
            )}
            {saveState === 'saved' && (
              <Badge bg="success-subtle" text="success">
                <CheckCircle2 size={12} className="me-1" />
                <span className="d-none d-md-inline">Saved{lastSavedAt ? ` ${lastSavedAt.toLocaleTimeString()}` : ''}</span>
              </Badge>
            )}
            {saveState === 'unsaved' && <Badge bg="warning" text="dark">Unsaved</Badge>}
            {saveState === 'error' && <Badge bg="danger">Error</Badge>}
          </span>
        </div>

        <div className="d-flex align-items-center gap-1 gap-md-2 flex-wrap">
          <ButtonGroup size="sm" className="d-none d-md-inline-flex">
            <Button variant="outline-secondary" onClick={handleUndo} disabled={past.length === 0} title="Undo (Ctrl+Z)">
              <Undo2 size={14} />
            </Button>
            <Button variant="outline-secondary" onClick={handleRedo} disabled={future.length === 0} title="Redo (Ctrl+Y)">
              <Redo2 size={14} />
            </Button>
          </ButtonGroup>

          <ButtonGroup size="sm">
            <Button variant={viewMode === 'editor' ? 'primary' : 'outline-secondary'} onClick={() => setViewMode('editor')}>
              <Edit3 size={13} className="me-1" /><span className="d-none d-sm-inline">Form</span>
            </Button>
            <Button variant={viewMode === 'split' ? 'primary' : 'outline-secondary'} onClick={() => setViewMode('split')}>
              <Columns size={13} className="me-1" /><span className="d-none d-sm-inline">Split</span>
            </Button>
            <Button variant={viewMode === 'preview' ? 'primary' : 'outline-secondary'} onClick={() => setViewMode('preview')}>
              <Eye size={13} className="me-1" /><span className="d-none d-sm-inline">Preview</span>
            </Button>
            <Button variant={viewMode === 'all_pages' ? 'primary' : 'outline-secondary'} onClick={() => setViewMode('all_pages')}>
              <Layers size={13} className="me-1" /><span className="d-none d-md-inline">All</span>
            </Button>
          </ButtonGroup>

          <ButtonGroup size="sm" className="d-none d-sm-inline-flex">
            <Button variant="outline-secondary" onClick={() => setZoom((z) => Math.max(0.45, +(z - 0.1).toFixed(2)))}>
              <ZoomOut size={14} />
            </Button>
            <Button variant="outline-secondary" disabled style={{ minWidth: '48px' }}>
              {Math.round(effectiveZoom * 100)}%
            </Button>
            <Button variant="outline-secondary" onClick={() => setZoom((z) => Math.min(1.15, +(z + 0.1).toFixed(2)))}>
              <ZoomIn size={14} />
            </Button>
          </ButtonGroup>

          <Button variant="primary" size="sm" onClick={handleManualSave} disabled={saveState === 'saving'}>
            <Save size={14} className="me-1" /><span className="d-none d-md-inline">Save</span>
          </Button>
          <Button variant="outline-secondary" size="sm" className="d-none d-xl-inline-flex align-items-center" onClick={() => setShowSaveTemplateModal(true)} title="Save current page structure & formatting as a reusable template">
            <LayoutTemplate size={14} className="me-1" /> Save Template
          </Button>
          <Button variant="outline-danger" size="sm" onClick={() => handleExport('pdf')} disabled={!!exportingFormat}>
            {exportingFormat === 'pdf' ? <Spinner size="sm" animation="border" /> : <><Download size={14} className="me-1" />PDF</>}
          </Button>
          <Button variant="outline-primary" size="sm" onClick={() => handleExport('docx')} disabled={!!exportingFormat}>
            {exportingFormat === 'docx' ? <Spinner size="sm" animation="border" /> : <><Download size={14} className="me-1" />DOCX</>}
          </Button>
          <Button
            variant={showRightSidebar ? 'secondary' : 'outline-secondary'}
            size="sm"
            className="d-none d-lg-inline-flex"
            onClick={() => setShowRightSidebar((s) => !s)}
            title="Toggle Page Formatting Panel"
          >
            <Settings2 size={14} />
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-lg-none"
            onClick={() => setShowMobileSettings(true)}
            title="Page Formatting Settings"
          >
            <Settings2 size={14} />
          </Button>
        </div>
      </Navbar>

      {/* Main 3-Pane Workspace */}
      <div className="d-flex flex-grow-1 overflow-hidden">
        {/* LEFT SIDEBAR (Desktop lg+) */}
        <aside
          className="border-end bg-body-tertiary d-none d-lg-flex flex-column flex-shrink-0"
          style={{ width: '270px' }}
        >
          {renderPagesSidebarBody()}
        </aside>

        {/* CENTER WORKSPACE: Form Editor + Live A4 Preview */}
        <main className="flex-grow-1 d-flex flex-column overflow-hidden">
          {/* Overflow Warning Banner */}
          {activeOverflow?.isOverflowing && (
            <Alert variant="danger" className="mb-0 rounded-0 py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 flex-shrink-0">
              <div className="d-flex align-items-center gap-2 small">
                <AlertTriangle size={16} />
                <span>
                  <strong>Page Overflow Warning:</strong> Content on "{activePage?.title}" exceeds A4 portrait bounds by{' '}
                  <strong>+{activeOverflow.overflowMm} mm</strong> ({activeOverflow.overflowPx} px). Content will not auto-move to another page.
                </span>
              </div>
              <div className="d-flex flex-wrap gap-1">
                <Button
                  size="sm"
                  variant="light"
                  onClick={() => updateActivePageSettings({ fontSize: Math.max(8.5, (activeSettings.fontSize || 12) - 0.5) })}
                >
                  -0.5pt Font
                </Button>
                <Button
                  size="sm"
                  variant="light"
                  onClick={() => updateActivePageSettings({ lineSpacing: Math.max(1.0, +(activeSettings.lineSpacing - 0.15).toFixed(2)) })}
                >
                  Tighten Spacing
                </Button>
                {activePage?.pageType === 'chapter' && (
                  <>
                    <Button size="sm" variant="light" onClick={shrinkMediaOnActivePage}>
                      Shrink Images/Tables
                    </Button>
                    <Button size="sm" variant="warning" onClick={() => handleAddContinuationFromPage(activePage)}>
                      + Add Continuation Page
                    </Button>
                  </>
                )}
                {activePage?.pageType === 'toc' && (
                  <Button size="sm" variant="warning" onClick={() => handleAddContinuationFromPage(activePage)}>
                    + Add TOC Continuation Page
                  </Button>
                )}
              </div>
            </Alert>
          )}

          {viewMode === 'all_pages' ? (
            <div className="flex-grow-1 overflow-y-auto p-3 p-md-4 bg-secondary-subtle d-flex flex-wrap justify-content-center gap-4">
              {pages.map((p) => (
                <div
                  key={p.id}
                  onClick={() => {
                    setActivePageId(p.id);
                    setViewMode('split');
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="text-center small fw-semibold mb-1 text-body">
                    {p.title} ({structure.pageMetaById[p.id]?.displayedPageNumber || 'Unnumbered'})
                  </div>
                  <A4PagePreview
                    page={p}
                    documentTitle={docTitle}
                    structure={structure}
                    zoom={Math.min(0.45, fitZoom)}
                    onOverflowChange={handleOverflowChange}
                    onSelectPage={setActivePageId}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="studio-split-container">
              {(viewMode === 'editor' || viewMode === 'split') && (
                <div className={`studio-form-pane p-3 bg-body ${viewMode === 'editor' ? 'is-full' : ''}`}>
                  {activePage ? (
                    <>
                      <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                        <div>
                          <span className="text-uppercase text-muted fw-bold" style={{ fontSize: '11px' }}>
                            Page {activePageIndex + 1} of {pages.length} • {activePage.pageType.replace(/_/g, ' ')}
                          </span>
                          <h6 className="fw-bold mb-0">{activePage.title}</h6>
                        </div>
                        {['toc', 'list_of_figures', 'list_of_tables'].includes(activePage.pageType) && (
                          <Button size="sm" variant="outline-primary" onClick={() => setPages((p) => [...p])}>
                            <RefreshCw size={13} className="me-1" /> Regenerate
                          </Button>
                        )}
                      </div>

                      <PageSpecificEditor
                        documentId={initialDocument._id}
                        page={activePage}
                        structure={structure}
                        onChangePageData={updateActivePageData}
                        onChangePageTitle={updateActivePageTitle}
                        onOpenFigureModal={(fig, blkIdx) =>
                          setFigureModalState({ show: true, figure: fig, blockIndex: blkIdx })
                        }
                        onOpenTableModal={(tbl, blkIdx) =>
                          setTableModalState({ show: true, table: tbl, blockIndex: blkIdx })
                        }
                        onAddContinuationPage={handleAddContinuationFromPage}
                      />
                    </>
                  ) : (
                    <div className="text-center text-muted py-5">Select or add a page to start editing.</div>
                  )}
                </div>
              )}

              {(viewMode === 'preview' || viewMode === 'split') && (
                <div
                  ref={previewWrapRef}
                  className={`studio-preview-pane p-3 p-md-4 d-flex justify-content-center align-items-start preview-pane ${
                    viewMode === 'preview' ? 'is-full' : ''
                  }`}
                >
                  {activePage && (
                    <A4PagePreview
                      page={activePage}
                      documentTitle={docTitle}
                      structure={structure}
                      zoom={effectiveZoom}
                      onOverflowChange={handleOverflowChange}
                      onSelectPage={(pid) => setActivePageId(pid)}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR (Desktop lg+) */}
        {showRightSidebar && activePage && (
          <aside
            className="border-start bg-body-tertiary overflow-y-auto p-3 d-none d-lg-flex flex-column flex-shrink-0"
            style={{ width: '250px' }}
          >
            {renderSettingsSidebarBody()}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Drawers (< lg) */}
      <Offcanvas show={showMobilePages} onHide={() => setShowMobilePages(false)} placement="start">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title className="fw-bold fs-6">Document Pages</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="p-0 d-flex flex-column">
          {renderPagesSidebarBody()}
        </Offcanvas.Body>
      </Offcanvas>

      <Offcanvas show={showMobileSettings} onHide={() => setShowMobileSettings(false)} placement="end">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title className="fw-bold fs-6">Page Formatting</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body className="overflow-y-auto">
          {activePage && renderSettingsSidebarBody()}
        </Offcanvas.Body>
      </Offcanvas>

      {/* Modals */}
      <AddPageModal
        show={showAddPage}
        onHide={() => setShowAddPage(false)}
        pages={pages}
        activePageId={activePage?.id}
        onAddPage={handleAddPage}
      />

      <AddChapterModal
        show={showAddChapter}
        onHide={() => setShowAddChapter(false)}
        nextChapterNumber={nextChapterNum}
        onAddChapter={handleAddChapter}
      />

      <DuplicatePageModal
        show={showDuplicate}
        onHide={() => setShowDuplicate(false)}
        pages={pages}
        activePageId={activePage?.id}
        onDuplicate={handleDuplicate}
      />

      <FigureEditorModal
        show={figureModalState.show}
        onHide={() => setFigureModalState({ show: false, figure: null, blockIndex: null })}
        documentId={initialDocument._id}
        initialFigure={figureModalState.figure}
        nextFigNumber={nextFigLabel}
        onSaveFigure={handleSaveFigure}
      />

      <TableEditorModal
        show={tableModalState.show}
        onHide={() => setTableModalState({ show: false, table: null, blockIndex: null })}
        initialTable={tableModalState.table}
        nextTableNumber={nextTableLabel}
        onSaveTable={handleSaveTable}
      />

      <TemplateEditorModal
        show={showSaveTemplateModal}
        onHide={() => setShowSaveTemplateModal(false)}
        initialTemplate={showSaveTemplateModal ? extractTemplateDraftFromDocument(docTitle, pages) : null}
        mode="create"
        onSaved={() => alert('Template saved! You can reuse it anytime from the Templates gallery.')}
      />
    </div>
  );
}
