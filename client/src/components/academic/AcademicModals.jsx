import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Row, Col, Badge, Spinner, Table } from 'react-bootstrap';
import { Plus, Trash2, Upload, Merge, RotateCcw, Indent, Outdent } from 'lucide-react';
import { documentAPI } from '../../services/api';
import { PAGE_CATALOG, fileToUploadableDataUrl, uid } from '../../utils/academicDocEngine';

// 1. Add Page Modal (17 standard page types + Custom)
export function AddPageModal({ show, onHide, pages, activePageId, onAddPage }) {
  const [selectedKey, setSelectedKey] = useState('abstract');
  const [insertPos, setInsertPos] = useState('after_active');
  const [customTitle, setCustomTitle] = useState('');

  const categories = ['Preliminary Pages', 'Main Documentation', 'Final Pages', 'Custom'];

  const handleConfirm = () => {
    const entry = PAGE_CATALOG.find((c) => c.key === selectedKey);
    if (!entry) return;
    onAddPage({
      entry,
      insertPos,
      customTitle: customTitle.trim(),
      activePageId,
    });
    setCustomTitle('');
    onHide();
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title className="fw-bold fs-5">Add Documentation Page</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Group className="mb-3">
          <Form.Label className="fw-semibold small">Where should the new page be inserted?</Form.Label>
          <Form.Select size="sm" value={insertPos} onChange={(e) => setInsertPos(e.target.value)}>
            <option value="after_active">Right After Currently Selected Page</option>
            <option value="before_active">Right Before Currently Selected Page</option>
            <option value="end">At the End of Document</option>
            <option value="start">At the Beginning of Document</option>
          </Form.Select>
        </Form.Group>

        {categories.map((cat) => (
          <div key={cat} className="mb-3">
            <h6 className="fw-bold text-primary small text-uppercase mb-2">{cat}</h6>
            <Row className="g-2">
              {PAGE_CATALOG.filter((c) => c.category === cat).map((item) => (
                <Col md={6} key={item.key}>
                  <div
                    onClick={() => setSelectedKey(item.key)}
                    className={`p-2 rounded border cursor-pointer ${
                      selectedKey === item.key ? 'border-primary bg-primary-subtle' : 'bg-body'
                    }`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="fw-semibold small">{item.label}</div>
                    <div className="text-muted" style={{ fontSize: '11px' }}>{item.description}</div>
                  </div>
                </Col>
              ))}
            </Row>
          </div>
        ))}

        {selectedKey === 'custom' && (
          <Form.Group className="mt-2">
            <Form.Label className="fw-semibold small">Custom Page Heading</Form.Label>
            <Form.Control
              size="sm"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="e.g. APPENDIX A"
            />
          </Form.Group>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={handleConfirm}>Add Selected Page</Button>
      </Modal.Footer>
    </Modal>
  );
}

// 2. Dynamic Add Chapter Modal
export function AddChapterModal({ show, onHide, nextChapterNumber, onAddChapter }) {
  const [chapterTitle, setChapterTitle] = useState('');
  const [isContinuation, setIsContinuation] = useState(false);
  const [introText, setIntroText] = useState('');
  const [headings, setHeadings] = useState([
    { id: uid('h'), level: 1, title: 'GENERAL', content: '' },
  ]);

  const computePreviewNum = (idx) => {
    const counters = [];
    for (let i = 0; i <= idx; i++) {
      const lvl = Math.max(1, headings[i].level || 1);
      for (let k = 0; k < lvl - 1; k++) {
        if (!counters[k]) counters[k] = 1;
      }
      counters[lvl - 1] = (counters[lvl - 1] || 0) + 1;
      counters.length = lvl;
    }
    return `${nextChapterNumber}.${counters.join('.')}`;
  };

  const handleConfirm = (e) => {
    e.preventDefault();
    if (!isContinuation && !chapterTitle.trim()) return;
    onAddChapter({
      chapterTitle: chapterTitle.trim() || `Chapter ${nextChapterNumber}`,
      isContinuation,
      introText: introText.trim(),
      headings: headings.filter((h) => h.title.trim()),
    });
    setChapterTitle('');
    setIntroText('');
    setIsContinuation(false);
    setHeadings([{ id: uid('h'), level: 1, title: 'GENERAL', content: '' }]);
    onHide();
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Form onSubmit={handleConfirm}>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Add Dynamic Chapter</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Check
            type="switch"
            className="mb-3"
            label="Add as a Continuation Page for the current/preceding chapter (continues numbering without resetting)"
            checked={isContinuation}
            onChange={(e) => setIsContinuation(e.target.checked)}
          />

          {!isContinuation && (
            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold small">
                Chapter {nextChapterNumber} Title <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                size="sm"
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="e.g. INTRODUCTION or MATERIALS AND METHODOLOGY"
                required={!isContinuation}
              />
            </Form.Group>
          )}

          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold small">Chapter Introduction / General Content (Optional)</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              size="sm"
              value={introText}
              onChange={(e) => setIntroText(e.target.value)}
              placeholder="Optional opening content before the first numbered heading..."
            />
          </Form.Group>

          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-semibold small">Heading Hierarchy (Auto-Numbered)</span>
            <div className="d-flex gap-1">
              <Button
                size="sm"
                variant="outline-primary"
                onClick={() => setHeadings([...headings, { id: uid('h'), level: 1, title: '', content: '' }])}
              >
                <Plus size={13} /> Main Heading
              </Button>
              <Button
                size="sm"
                variant="outline-secondary"
                onClick={() => setHeadings([...headings, { id: uid('h'), level: 2, title: '', content: '' }])}
              >
                <Plus size={13} /> Subheading
              </Button>
              <Button
                size="sm"
                variant="outline-secondary"
                onClick={() => setHeadings([...headings, { id: uid('h'), level: 3, title: '', content: '' }])}
              >
                <Plus size={13} /> Sub-subheading
              </Button>
            </div>
          </div>

          <div className="d-flex flex-column gap-2" style={{ maxHeight: '280px', overflowY: 'auto' }}>
            {headings.map((h, idx) => (
              <div key={h.id} className="p-2 border rounded bg-body-tertiary" style={{ marginLeft: `${(h.level - 1) * 16}px` }}>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <Badge bg="primary">{isContinuation ? `L${h.level}` : computePreviewNum(idx)}</Badge>
                  <Form.Control
                    size="sm"
                    placeholder={`Level ${h.level} heading title`}
                    value={h.title}
                    onChange={(e) => {
                      const next = [...headings];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setHeadings(next);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    disabled={h.level <= 1}
                    onClick={() => {
                      const next = [...headings];
                      next[idx] = { ...next[idx], level: Math.max(1, h.level - 1) };
                      setHeadings(next);
                    }}
                  >
                    <Outdent size={13} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-secondary"
                    onClick={() => {
                      const next = [...headings];
                      next[idx] = { ...next[idx], level: h.level + 1 };
                      setHeadings(next);
                    }}
                  >
                    <Indent size={13} />
                  </Button>
                  <Button size="sm" variant="outline-danger" onClick={() => setHeadings(headings.filter((_, i) => i !== idx))}>
                    <Trash2 size={13} />
                  </Button>
                </div>
                <Form.Control
                  as="textarea"
                  rows={2}
                  size="sm"
                  placeholder="Optional initial paragraph under this heading..."
                  value={h.content}
                  onChange={(e) => {
                    const next = [...headings];
                    next[idx] = { ...next[idx], content: e.target.value };
                    setHeadings(next);
                  }}
                />
              </div>
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm">Create Chapter Page</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

// 3. Duplicate Existing Page Modal (4 explicit questions per Section 4)
export function DuplicatePageModal({ show, onHide, pages, activePageId, onDuplicate }) {
  const [sourcePageId, setSourcePageId] = useState(activePageId || '');
  const [insertPosition, setInsertPosition] = useState('after_source');
  const [targetPageId, setTargetPageId] = useState('');
  const [copyContent, setCopyContent] = useState(true);
  const [copyHeadings, setCopyHeadings] = useState(true);
  const [copyImages, setCopyImages] = useState(true);
  const [copyTables, setCopyTables] = useState(true);
  const [copyFormatting, setCopyFormatting] = useState(true);

  useEffect(() => {
    if (show) {
      setSourcePageId(activePageId || pages[0]?.id || '');
      setTargetPageId(pages[0]?.id || '');
    }
  }, [show, activePageId, pages]);

  const handleConfirm = () => {
    if (!sourcePageId) return;
    onDuplicate({
      sourcePageId,
      insertPosition,
      targetPageId,
      copyContent,
      copyHeadings,
      copyImages,
      copyTables,
      copyFormatting,
    });
    onHide();
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title className="fw-bold fs-5">Duplicate Existing Page</Modal.Title>
      </Modal.Header>
      <Modal.Body className="d-flex flex-column gap-3">
        <Form.Group>
          <Form.Label className="fw-semibold small">1. Which existing page should be duplicated?</Form.Label>
          <Form.Select size="sm" value={sourcePageId} onChange={(e) => setSourcePageId(e.target.value)}>
            {pages.map((p, idx) => (
              <option key={p.id} value={p.id}>
                #{idx + 1} — {p.title} ({p.pageType})
              </option>
            ))}
          </Form.Select>
        </Form.Group>

        <Form.Group>
          <Form.Label className="fw-semibold small">2. Where should the duplicate page be inserted?</Form.Label>
          <Form.Select size="sm" value={insertPosition} onChange={(e) => setInsertPosition(e.target.value)}>
            <option value="after_source">Immediately after the original page</option>
            <option value="before_source">Immediately before the original page</option>
            <option value="end">At the end of the document</option>
            <option value="start">At the beginning of the document</option>
            <option value="after_page">After a specific page...</option>
            <option value="before_page">Before a specific page...</option>
          </Form.Select>
          {(insertPosition === 'after_page' || insertPosition === 'before_page') && (
            <Form.Select size="sm" className="mt-2" value={targetPageId} onChange={(e) => setTargetPageId(e.target.value)}>
              {pages.map((p, idx) => (
                <option key={p.id} value={p.id}>
                  #{idx + 1} — {p.title}
                </option>
              ))}
            </Form.Select>
          )}
        </Form.Group>

        <Form.Group>
          <Form.Label className="fw-semibold small">3. Content mode for the duplicated page</Form.Label>
          <Form.Check
            type="radio"
            name="dupContentMode"
            label="Copy all original content"
            checked={copyContent}
            onChange={() => setCopyContent(true)}
          />
          <Form.Check
            type="radio"
            name="dupContentMode"
            label="Start with empty fields (blank copy)"
            checked={!copyContent}
            onChange={() => setCopyContent(false)}
          />
        </Form.Group>

        <Form.Group>
          <Form.Label className="fw-semibold small">4. Headings, images, tables & formatting</Form.Label>
          <Form.Check type="checkbox" label="Copy headings & structure" checked={copyHeadings} onChange={(e) => setCopyHeadings(e.target.checked)} />
          <Form.Check type="checkbox" label="Copy images / figures" checked={copyImages} disabled={!copyContent} onChange={(e) => setCopyImages(e.target.checked)} />
          <Form.Check type="checkbox" label="Copy tables" checked={copyTables} disabled={!copyContent} onChange={(e) => setCopyTables(e.target.checked)} />
          <Form.Check type="checkbox" label="Copy page formatting (font, spacing, margins)" checked={copyFormatting} onChange={(e) => setCopyFormatting(e.target.checked)} />
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
        <Button variant="primary" size="sm" onClick={handleConfirm}>Create Duplicate Page</Button>
      </Modal.Footer>
    </Modal>
  );
}

// 4. Add / Edit Figure Modal
export function FigureEditorModal({ show, onHide, documentId, initialFigure, nextFigNumber, onSaveFigure }) {
  const [imageUrl, setImageUrl] = useState('');
  const [filename, setFilename] = useState('');
  const [caption, setCaption] = useState('');
  const [description, setDescription] = useState('');
  const [alignment, setAlignment] = useState('center');
  const [width, setWidth] = useState(320);
  const [height, setHeight] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (show) {
      setImageUrl(initialFigure?.imageUrl || '');
      setFilename(initialFigure?.filename || '');
      setCaption(initialFigure?.caption || '');
      setDescription(initialFigure?.description || '');
      setAlignment(initialFigure?.alignment || 'center');
      setWidth(initialFigure?.width || 320);
      setHeight(initialFigure?.height || '');
    }
  }, [show, initialFigure]);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { dataUrl, filename: fn } = await fileToUploadableDataUrl(file);
      const res = await documentAPI.uploadImage(documentId, { filename: fn, dataUrl });
      setImageUrl(res.data.url);
      setFilename(res.data.filename);
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSaveFigure({
      id: initialFigure?.id || uid('blk'),
      type: 'figure',
      imageUrl,
      filename,
      caption: caption.trim(),
      description: description.trim(),
      alignment,
      width: Number(width) || 320,
      height: height ? Number(height) : undefined,
    });
    onHide();
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">
            {initialFigure ? 'Edit Figure' : 'Add Figure'} ({nextFigNumber})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-column gap-3">
          <div className="p-3 border rounded bg-body-tertiary text-center">
            {imageUrl ? (
              <img src={imageUrl} alt="Preview" style={{ maxHeight: '160px', maxWidth: '100%', objectFit: 'contain' }} className="mb-2 d-block mx-auto" />
            ) : (
              <div className="text-muted small mb-2">Upload JPG, JPEG, PNG, GIF, WebP or SVG</div>
            )}
            <label className="btn btn-sm btn-outline-primary mb-0">
              {uploading ? <Spinner size="sm" animation="border" /> : <><Upload size={14} className="me-1" /> {imageUrl ? 'Replace Image' : 'Choose Image File'}</>}
              <input type="file" accept="image/*" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
            </label>
          </div>

          <Form.Group>
            <Form.Label className="fw-semibold small">
              Figure Title / Caption <span className="text-danger">*</span>
            </Form.Label>
            <Form.Control
              size="sm"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Rice Husk"
              required
            />
            <Form.Text className="text-muted">Preview: <strong>{nextFigNumber} {caption || '...'}</strong></Form.Text>
          </Form.Group>

          <Form.Group>
            <Form.Label className="fw-semibold small">Optional Image Description</Form.Label>
            <Form.Control
              size="sm"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional explanatory note below caption"
            />
          </Form.Group>

          <Row className="g-2">
            <Col md={4}>
              <Form.Label className="fw-semibold small">Alignment</Form.Label>
              <Form.Select size="sm" value={alignment} onChange={(e) => setAlignment(e.target.value)}>
                <option value="center">Center (Default)</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label className="fw-semibold small">Width (px)</Form.Label>
              <Form.Control type="number" min={60} max={650} size="sm" value={width} onChange={(e) => setWidth(e.target.value)} />
            </Col>
            <Col md={4}>
              <Form.Label className="fw-semibold small">Height (px / auto)</Form.Label>
              <Form.Control type="number" min={40} max={750} size="sm" placeholder="Auto" value={height} onChange={(e) => setHeight(e.target.value)} />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm" disabled={uploading}>Save Figure</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}

// 5. Add / Edit Table Modal (with Dynamic Rows/Cols + Cell Merging)
export function TableEditorModal({ show, onHide, initialTable, nextTableNumber, onSaveTable }) {
  const [caption, setCaption] = useState('');
  const [headers, setHeaders] = useState(['Material', 'Tests']);
  const [rows, setRows] = useState([
    ['Cement', 'Specific Gravity'],
    ['Fine Aggregate', 'Sieve Analysis'],
  ]);
  const [merges, setMerges] = useState([]);
  const [alignment, setAlignment] = useState('center');
  const [widthPercent, setWidthPercent] = useState(100);
  const [fontSize, setFontSize] = useState(10.5);
  const [notes, setNotes] = useState('');
  const [selectedCell, setSelectedCell] = useState(null); // { row, col } in combined [headers, ...rows]

  useEffect(() => {
    if (show) {
      setCaption(initialTable?.caption || '');
      setHeaders(initialTable?.headers?.length ? [...initialTable.headers] : ['Column 1', 'Column 2']);
      setRows(initialTable?.rows?.length ? initialTable.rows.map((r) => [...r]) : [['', ''], ['', '']]);
      setMerges(initialTable?.merges ? [...initialTable.merges] : []);
      setAlignment(initialTable?.alignment || 'center');
      setWidthPercent(initialTable?.widthPercent || 100);
      setFontSize(initialTable?.fontSize || 10.5);
      setNotes(initialTable?.notes || '');
      setSelectedCell(null);
    }
  }, [show, initialTable]);

  const addColumn = () => {
    setHeaders([...headers, `Column ${headers.length + 1}`]);
    setRows(rows.map((r) => [...r, '']));
  };

  const removeColumn = () => {
    if (headers.length <= 1) return;
    setHeaders(headers.slice(0, -1));
    setRows(rows.map((r) => r.slice(0, -1)));
    setMerges([]);
  };

  const addRow = () => {
    setRows([...rows, Array(headers.length).fill('')]);
  };

  const removeRow = (rIdx) => {
    if (rows.length <= 1) return;
    setRows(rows.filter((_, i) => i !== rIdx));
    setMerges([]);
  };

  const mergeSelected = (dir) => {
    if (!selectedCell) return;
    const { row, col } = selectedCell;
    const totalRows = 1 + rows.length;
    const totalCols = headers.length;
    const existingIdx = merges.findIndex((m) => m.row === row && m.col === col);
    const cur = existingIdx >= 0 ? { ...merges[existingIdx] } : { row, col, rowSpan: 1, colSpan: 1 };

    if (dir === 'right' && col + cur.colSpan < totalCols) {
      cur.colSpan += 1;
    } else if (dir === 'down' && row + cur.rowSpan < totalRows) {
      cur.rowSpan += 1;
    } else {
      return;
    }
    const next = merges.filter((_, i) => i !== existingIdx);
    next.push(cur);
    setMerges(next);
  };

  const handleSave = (e) => {
    e.preventDefault();
    onSaveTable({
      id: initialTable?.id || uid('blk'),
      type: 'table',
      caption: caption.trim(),
      headers,
      rows,
      merges,
      alignment,
      widthPercent: Number(widthPercent) || 100,
      fontSize: Number(fontSize) || 10.5,
      notes: notes.trim(),
    });
    onHide();
  };

  return (
    <Modal show={show} onHide={onHide} size="xl" centered>
      <Form onSubmit={handleSave}>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">
            {initialTable ? 'Edit Table' : 'Add Table'} ({nextTableNumber})
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-column gap-3">
          <Form.Group>
            <Form.Label className="fw-semibold small">
              Table Title / Caption <span className="text-danger">*</span>
            </Form.Label>
            <Form.Control
              size="sm"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Materials and Tests for Characterisation"
              required
            />
          </Form.Group>

          <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between p-2 bg-body-tertiary rounded border">
            <div className="d-flex flex-wrap gap-1">
              <Button size="sm" variant="outline-primary" onClick={addRow}><Plus size={13} /> Row</Button>
              <Button size="sm" variant="outline-primary" onClick={addColumn}><Plus size={13} /> Column</Button>
              <Button size="sm" variant="outline-danger" onClick={removeColumn} disabled={headers.length <= 1}>- Column</Button>
            </div>
            <div className="d-flex flex-wrap gap-1 align-items-center">
              <span className="small text-muted me-1">Selected Cell:</span>
              <Button size="sm" variant="outline-secondary" disabled={!selectedCell} onClick={() => mergeSelected('right')}>
                <Merge size={13} className="me-1" /> Merge Right
              </Button>
              <Button size="sm" variant="outline-secondary" disabled={!selectedCell} onClick={() => mergeSelected('down')}>
                <Merge size={13} className="me-1" /> Merge Down
              </Button>
              <Button size="sm" variant="outline-warning" disabled={merges.length === 0} onClick={() => setMerges([])}>
                <RotateCcw size={13} className="me-1" /> Reset Merges
              </Button>
            </div>
          </div>

          <div className="table-responsive" style={{ maxHeight: '320px' }}>
            <Table bordered size="sm" className="mb-0 align-middle">
              <thead className="bg-body-secondary">
                <tr>
                  {headers.map((h, cIdx) => (
                    <th key={cIdx} onClick={() => setSelectedCell({ row: 0, col: cIdx })}>
                      <Form.Control
                        size="sm"
                        className={`fw-bold ${selectedCell?.row === 0 && selectedCell?.col === cIdx ? 'border-primary' : ''}`}
                        value={h}
                        onChange={(e) => {
                          const next = [...headers];
                          next[cIdx] = e.target.value;
                          setHeaders(next);
                        }}
                      />
                    </th>
                  ))}
                  <th style={{ width: '40px' }} />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} onClick={() => setSelectedCell({ row: rIdx + 1, col: cIdx })}>
                        <Form.Control
                          size="sm"
                          className={selectedCell?.row === rIdx + 1 && selectedCell?.col === cIdx ? 'border-primary' : ''}
                          value={cell}
                          onChange={(e) => {
                            const next = rows.map((r) => [...r]);
                            next[rIdx][cIdx] = e.target.value;
                            setRows(next);
                          }}
                        />
                      </td>
                    ))}
                    <td className="text-center">
                      <Button size="sm" variant="link" className="text-danger p-0" disabled={rows.length <= 1} onClick={() => removeRow(rIdx)}>
                        <Trash2 size={14} />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
          {merges.length > 0 && (
            <div className="small text-info">
              Active cell merges: {merges.map((m) => `R${m.row + 1}C${m.col + 1} (${m.rowSpan}×${m.colSpan})`).join(', ')}
            </div>
          )}

          <Row className="g-2">
            <Col md={3}>
              <Form.Label className="fw-semibold small">Alignment</Form.Label>
              <Form.Select size="sm" value={alignment} onChange={(e) => setAlignment(e.target.value)}>
                <option value="center">Center</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label className="fw-semibold small">Table Width (%)</Form.Label>
              <Form.Control type="number" min={30} max={100} size="sm" value={widthPercent} onChange={(e) => setWidthPercent(e.target.value)} />
            </Col>
            <Col md={3}>
              <Form.Label className="fw-semibold small">Table Font Size (pt)</Form.Label>
              <Form.Control type="number" step="0.5" min={8} max={13} size="sm" value={fontSize} onChange={(e) => setFontSize(e.target.value)} />
            </Col>
            <Col md={3}>
              <Form.Label className="fw-semibold small">Optional Notes</Form.Label>
              <Form.Control size="sm" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Table footer note..." />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
          <Button type="submit" variant="primary" size="sm">Save Table</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
