import React, { useState } from 'react';
import { Button, Form, Row, Col, Badge, Card, Spinner } from 'react-bootstrap';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Table2,
  Type,
  AlignLeft,
  List,
  BookOpen,
  Indent,
  Outdent,
  Upload,
  Edit3,
  FilePlus2,
  Sparkles,
} from 'lucide-react';
import { aiAPI, documentAPI, referenceAPI } from '../../services/api';
import { fileToUploadableDataUrl, uid } from '../../utils/academicDocEngine';
import RichAcademicTextEditor from './RichAcademicTextEditor';

export default function PageSpecificEditor({
  documentId,
  page,
  structure,
  onChangePageData,
  onChangePageTitle,
  onOpenFigureModal,
  onOpenTableModal,
  onAddContinuationPage,
}) {
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [importingRefs, setImportingRefs] = useState(false);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiNotes, setAiNotes] = useState('');
  const [aiDept, setAiDept] = useState('General Engineering');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState('');
  const [aiSource, setAiSource] = useState(null);

  if (!page) return null;
  const d = page.data || {};
  const meta = structure?.pageMetaById?.[page.id] || {};

  const updateData = (patch) => {
    onChangePageData({ ...d, ...patch });
  };

  const handleLogoUpload = async (file) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const { dataUrl, filename } = await fileToUploadableDataUrl(file);
      const res = await documentAPI.uploadImage(documentId, { filename, dataUrl });
      updateData({
        collegeLogo: {
          url: res.data.url,
          filename: res.data.filename,
          width: d.collegeLogo?.width || 95,
          height: d.collegeLogo?.height || 95,
        },
      });
    } catch (err) {
      alert(err.response?.data?.message || err.message || 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  // Block operations for chapter / summary / custom pages
  const blocks = Array.isArray(d.blocks) ? d.blocks : [];

  const updateBlock = (idx, patch) => {
    const next = blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    updateData({ blocks: next });
  };

  const moveBlock = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    updateData({ blocks: next });
  };

  const removeBlock = (idx) => {
    updateData({ blocks: blocks.filter((_, i) => i !== idx) });
  };

  const addBlock = (type, extra = {}) => {
    if (type === 'figure') {
      onOpenFigureModal(null, null);
      return;
    }
    if (type === 'table') {
      onOpenTableModal(null, null);
      return;
    }
    const newBlock =
      type === 'heading'
        ? { id: uid('blk'), type: 'heading', level: extra.level || 1, title: '' }
        : type === 'list'
        ? { id: uid('blk'), type: 'list', listType: extra.listType || 'bullet', items: [''] }
        : { id: uid('blk'), type: 'paragraph', content: '', bold: false, italic: false };
    updateData({ blocks: [...blocks, newBlock] });
  };

  const handleGenerateInlineAi = async () => {
    const topicVal = aiTopic.trim() || d.chapterTitle || page.title;
    if (!topicVal) return;
    setAiLoading(true);
    setAiOutput('');
    setAiSource(null);
    try {
      const res = await aiAPI.suggest({
        type: page.pageType === 'abstract' ? 'abstract' : 'topicBrief',
        context: {
          topic: topicVal,
          projectTitle: topicVal,
          targetSection: d.chapterTitle || d.heading || page.title,
          text: aiNotes,
          department: aiDept,
          length: 'brief',
        },
      });
      setAiOutput(res.data?.suggestion || '');
      setAiSource(res.data?.source || 'gemini');
    } catch (err) {
      setAiOutput('Could not reach AI assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  const insertAiIntoCurrentPage = () => {
    if (!aiOutput.trim()) return;
    if (page.pageType === 'abstract' || page.pageType === 'acknowledgement') {
      const existing = (d.content || '').trim();
      updateData({ content: existing ? `${existing}\n\n${aiOutput.trim()}` : aiOutput.trim() });
    } else {
      updateData({
        blocks: [
          ...blocks,
          { id: uid('blk'), type: 'paragraph', content: aiOutput.trim(), bold: false, italic: false, align: 'justify' },
        ],
      });
    }
    setShowAiPanel(false);
    setAiOutput('');
  };

  const renderInlineAiHelper = () => (
    <div className="mb-3">
      <div className="d-flex justify-content-end mb-2">
        <Button
          size="sm"
          variant={showAiPanel ? 'primary' : 'outline-primary'}
          onClick={() => {
            if (!aiTopic) setAiTopic(d.chapterTitle || '');
            setShowAiPanel((s) => !s);
          }}
        >
          <Sparkles size={13} className="me-1" /> AI Topic Brief
        </Button>
      </div>
      {showAiPanel && (
        <Card className="border-primary bg-body-tertiary mb-3">
          <Card.Body className="p-2 d-flex flex-column gap-2">
            <div className="d-flex justify-content-between align-items-center">
              <span className="fw-semibold small text-primary">Generate Brief Topic Explanation (Gemini)</span>
              {aiSource && (
                <Badge bg={aiSource === 'gemini' ? 'success' : 'warning'} text={aiSource === 'gemini' ? undefined : 'dark'}>
                  {aiSource === 'gemini' ? 'Gemini' : 'Fallback'}
                </Badge>
              )}
            </div>
            <Row className="g-2">
              <Col md={7}>
                <Form.Control
                  size="sm"
                  placeholder="Enter topic (e.g. Rice Husk Ash Pozzolanic Reaction)"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                />
              </Col>
              <Col md={5}>
                <Form.Control
                  size="sm"
                  placeholder="Department (e.g. Civil)"
                  value={aiDept}
                  onChange={(e) => setAiDept(e.target.value)}
                />
              </Col>
            </Row>
            <Form.Control
              size="sm"
              placeholder="Optional key points to include..."
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
            />
            <div className="d-flex gap-2">
              <Button size="sm" variant="primary" onClick={handleGenerateInlineAi} disabled={aiLoading}>
                {aiLoading ? <Spinner size="sm" animation="border" /> : 'Generate Explanation'}
              </Button>
              {aiOutput && (
                <Button size="sm" variant="success" onClick={insertAiIntoCurrentPage}>
                  Insert onto Page
                </Button>
              )}
            </div>
            {aiOutput && (
              <Form.Control
                as="textarea"
                rows={4}
                size="sm"
                value={aiOutput}
                onChange={(e) => setAiOutput(e.target.value)}
              />
            )}
          </Card.Body>
        </Card>
      )}
    </div>
  );

  const importCitationsFromManager = async () => {
    setImportingRefs(true);
    try {
      const res = await referenceAPI.getAll();
      const refs = res.data || [];
      if (refs.length === 0) {
        alert('No saved references found in your Citation Manager.');
        return;
      }
      const mapped = refs.map((r) => ({
        id: uid('ref'),
        authors: Array.isArray(r.authors) ? r.authors.join(', ') : r.authors || '',
        year: String(r.year || ''),
        title: r.title || '',
        journal: r.journal || '',
        publisher: r.publisher || '',
        volume: r.volume || '',
        issue: r.issue || '',
        pages: r.pages || '',
        doi: r.doi || '',
        url: r.url || '',
      }));
      updateData({ entries: [...(d.entries || []), ...mapped] });
    } catch (err) {
      alert('Failed to fetch references from Citation Manager.');
    } finally {
      setImportingRefs(false);
    }
  };

  const renderBlocksEditor = () => (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 p-2 bg-body-tertiary rounded border">
        <Button size="sm" variant="outline-primary" onClick={() => addBlock('heading', { level: 1 })}>
          <Type size={14} className="me-1" /> + Main Heading
        </Button>
        <Button size="sm" variant="outline-primary" onClick={() => addBlock('heading', { level: 2 })}>
          <Indent size={14} className="me-1" /> + Subheading
        </Button>
        <Button size="sm" variant="outline-secondary" onClick={() => addBlock('paragraph')}>
          <AlignLeft size={14} className="me-1" /> + Paragraph
        </Button>
        <Button size="sm" variant="outline-secondary" onClick={() => addBlock('list', { listType: 'bullet' })}>
          <List size={14} className="me-1" /> + List
        </Button>
        <Button size="sm" variant="outline-success" onClick={() => addBlock('figure')}>
          <ImageIcon size={14} className="me-1" /> + Add Figure
        </Button>
        <Button size="sm" variant="outline-info" onClick={() => addBlock('table')}>
          <Table2 size={14} className="me-1" /> + Add Table
        </Button>
      </div>

      {blocks.length === 0 && (
        <div className="text-center p-4 border rounded bg-body-tertiary text-muted small">
          No content blocks on this page yet. Use the buttons above to add headings, paragraphs, lists, figures, or tables.
        </div>
      )}

      <div className="d-flex flex-column gap-2">
        {blocks.map((blk, idx) => {
          const bMeta = meta.blockMetaById?.[blk.id] || {};
          return (
            <Card key={blk.id} className="border shadow-sm">
              <Card.Body className="p-2">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div className="d-flex align-items-center gap-2">
                    {blk.type === 'heading' && (
                      <>
                        <Badge bg="primary">
                          {bMeta.number || `H${blk.level || 1}`} (Level {blk.level || 1})
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          className="py-0 px-1"
                          disabled={(blk.level || 1) <= 1}
                          onClick={() => updateBlock(idx, { level: Math.max(1, (blk.level || 1) - 1) })}
                          title="Promote heading level"
                        >
                          <Outdent size={13} />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          className="py-0 px-1"
                          onClick={() => updateBlock(idx, { level: (blk.level || 1) + 1 })}
                          title="Nest subheading level"
                        >
                          <Indent size={13} />
                        </Button>
                      </>
                    )}
                    {blk.type === 'paragraph' && <Badge bg="secondary">Paragraph</Badge>}
                    {blk.type === 'list' && (
                      <Form.Select
                        size="sm"
                        style={{ width: '130px' }}
                        value={blk.listType || 'bullet'}
                        onChange={(e) => updateBlock(idx, { listType: e.target.value })}
                      >
                        <option value="bullet">Bullet List</option>
                        <option value="numbered">Numbered List</option>
                      </Form.Select>
                    )}
                    {blk.type === 'figure' && <Badge bg="success">{bMeta.figNumber || 'Figure'}</Badge>}
                    {blk.type === 'table' && <Badge bg="info">{bMeta.tableNumber || 'Table'}</Badge>}
                  </div>

                  <div className="d-flex align-items-center gap-1">
                    <Button size="sm" variant="link" className="p-1 text-secondary" disabled={idx === 0} onClick={() => moveBlock(idx, -1)}>
                      <ArrowUp size={14} />
                    </Button>
                    <Button size="sm" variant="link" className="p-1 text-secondary" disabled={idx === blocks.length - 1} onClick={() => moveBlock(idx, 1)}>
                      <ArrowDown size={14} />
                    </Button>
                    <Button size="sm" variant="link" className="p-1 text-danger" onClick={() => removeBlock(idx)}>
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>

                {blk.type === 'heading' && (
                  <Form.Control
                    size="sm"
                    value={blk.title || ''}
                    onChange={(e) => updateBlock(idx, { title: e.target.value })}
                    placeholder="Heading title (e.g. GENERAL, Environmental Scope)"
                    className="fw-semibold"
                  />
                )}

                {blk.type === 'paragraph' && (
                  <RichAcademicTextEditor
                    value={blk.content || ''}
                    onChange={(html) => updateBlock(idx, { content: html })}
                    placeholder="Write paragraph text, then select any word or sentence to apply font, size, bold, italic, underline, subscript, superscript, alignment, or spacing..."
                    minHeight={96}
                    showParagraphControls
                    align={blk.align}
                    onChangeAlign={(val) => updateBlock(idx, { align: val })}
                    lineSpacing={blk.lineSpacing}
                    onChangeLineSpacing={(val) => updateBlock(idx, { lineSpacing: val })}
                    spacingAfter={blk.spacingAfter}
                    onChangeSpacingAfter={(val) => updateBlock(idx, { spacingAfter: val })}
                    firstLineIndent={Boolean(blk.firstLineIndent)}
                    onChangeFirstLineIndent={(val) => updateBlock(idx, { firstLineIndent: val })}
                  />
                )}

                {blk.type === 'list' && (
                  <div className="d-flex flex-column gap-1">
                    {(blk.items || []).map((item, iIdx) => (
                      <div key={iIdx} className="d-flex gap-1">
                        <span className="small text-muted pt-1" style={{ minWidth: '22px' }}>
                          {blk.listType === 'numbered' ? `${iIdx + 1}.` : '•'}
                        </span>
                        <Form.Control
                          size="sm"
                          value={item}
                          onChange={(e) => {
                            const items = [...(blk.items || [])];
                            items[iIdx] = e.target.value;
                            updateBlock(idx, { items });
                          }}
                          placeholder="List item..."
                        />
                        <Button
                          size="sm"
                          variant="outline-danger"
                          onClick={() => {
                            const items = (blk.items || []).filter((_, i) => i !== iIdx);
                            updateBlock(idx, { items });
                          }}
                        >
                          <Trash2 size={12} />
                        </Button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      className="align-self-start mt-1"
                      onClick={() => updateBlock(idx, { items: [...(blk.items || []), ''] })}
                    >
                      <Plus size={12} /> Add Item
                    </Button>
                  </div>
                )}

                {blk.type === 'figure' && (
                  <div className="d-flex align-items-center justify-content-between gap-2 p-2 bg-body-tertiary rounded">
                    <div className="d-flex align-items-center gap-2">
                      {blk.imageUrl && (
                        <img src={blk.imageUrl} alt={blk.caption} style={{ width: '56px', height: '44px', objectFit: 'cover', borderRadius: '4px' }} />
                      )}
                      <div>
                        <div className="fw-semibold small">{bMeta.figNumber || 'Fig.'} {blk.caption || 'Untitled Figure'}</div>
                        <div className="text-muted" style={{ fontSize: '11px' }}>
                          {blk.width || 320}px × {blk.height || 'auto'} • {blk.alignment || 'center'}
                        </div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline-primary" onClick={() => onOpenFigureModal(blk, idx)}>
                      <Edit3 size={13} className="me-1" /> Edit / Resize
                    </Button>
                  </div>
                )}

                {blk.type === 'table' && (
                  <div className="d-flex align-items-center justify-content-between gap-2 p-2 bg-body-tertiary rounded">
                    <div>
                      <div className="fw-semibold small">{bMeta.tableNumber || 'Table'} {blk.caption || 'Untitled Table'}</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>
                        {(blk.headers?.length || 0)} cols × {(blk.rows?.length || 0)} data rows • {blk.widthPercent || 100}% width
                      </div>
                    </div>
                    <Button size="sm" variant="outline-primary" onClick={() => onOpenTableModal(blk, idx)}>
                      <Edit3 size={13} className="me-1" /> Edit Table
                    </Button>
                  </div>
                )}
              </Card.Body>
            </Card>
          );
        })}
      </div>
    </div>
  );

  switch (page.pageType) {
    case 'title_page': {
      const students = Array.isArray(d.studentNames) ? d.studentNames : [];
      return (
        <div className="d-flex flex-column gap-3">
          <Form.Group>
            <Form.Label className="fw-semibold small">Project Title</Form.Label>
            <Form.Control
              size="sm"
              value={d.projectTitle || ''}
              onChange={(e) => updateData({ projectTitle: e.target.value })}
              placeholder="Enter full project title"
            />
          </Form.Group>

          <Form.Group>
            <Form.Label className="fw-semibold small">Subtitle (Optional)</Form.Label>
            <Form.Control
              size="sm"
              value={d.subtitle || ''}
              onChange={(e) => updateData({ subtitle: e.target.value })}
              placeholder="Optional subtitle"
            />
          </Form.Group>

          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Course / Degree Name</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.courseName || ''}
                  onChange={(e) => updateData({ courseName: e.target.value })}
                  placeholder="e.g. BACHELOR OF TECHNOLOGY IN CIVIL ENGINEERING"
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Academic Year</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.academicYear || ''}
                  onChange={(e) => updateData({ academicYear: e.target.value })}
                  placeholder="2025 - 2026"
                />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Submission Month & Year</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.submissionMonthYear || ''}
                  onChange={(e) => updateData({ submissionMonthYear: e.target.value })}
                  placeholder="April 2026"
                />
              </Form.Group>
            </Col>
          </Row>

          <Form.Group>
            <Form.Label className="fw-semibold small">Submission Statement</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              size="sm"
              value={d.submissionStatement || ''}
              onChange={(e) => updateData({ submissionStatement: e.target.value })}
            />
          </Form.Group>

          <div className="p-2 border rounded bg-body-tertiary">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fw-semibold small">Student Names & Register Numbers</span>
              <Button
                size="sm"
                variant="outline-primary"
                onClick={() => updateData({ studentNames: [...students, { name: '', registerNumber: '' }] })}
              >
                <Plus size={13} /> Add Student
              </Button>
            </div>
            {students.map((st, idx) => (
              <Row key={idx} className="g-2 mb-2 align-items-center">
                <Col xs={6}>
                  <Form.Control
                    size="sm"
                    placeholder="Student Name"
                    value={st.name || ''}
                    onChange={(e) => {
                      const next = [...students];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateData({ studentNames: next });
                    }}
                  />
                </Col>
                <Col xs={4}>
                  <Form.Control
                    size="sm"
                    placeholder="Register No."
                    value={st.registerNumber || ''}
                    onChange={(e) => {
                      const next = [...students];
                      next[idx] = { ...next[idx], registerNumber: e.target.value };
                      updateData({ studentNames: next });
                    }}
                  />
                </Col>
                <Col xs={2}>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() => updateData({ studentNames: students.filter((_, i) => i !== idx) })}
                  >
                    <Trash2 size={13} />
                  </Button>
                </Col>
              </Row>
            ))}
          </div>

          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Project Guide Name</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.projectGuideName || ''}
                  onChange={(e) => updateData({ projectGuideName: e.target.value })}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Guide Designation</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.guideDesignation || ''}
                  onChange={(e) => updateData({ guideDesignation: e.target.value })}
                />
              </Form.Group>
            </Col>
          </Row>

          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">College Name</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.collegeName || ''}
                  onChange={(e) => updateData({ collegeName: e.target.value })}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Department Name</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.departmentName || ''}
                  onChange={(e) => updateData({ departmentName: e.target.value })}
                />
              </Form.Group>
            </Col>
          </Row>

          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">University Name</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.universityName || ''}
                  onChange={(e) => updateData({ universityName: e.target.value })}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Additional College Details</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.additionalCollegeDetails || ''}
                  onChange={(e) => updateData({ additionalCollegeDetails: e.target.value })}
                  placeholder="Autonomous / Affiliated / City"
                />
              </Form.Group>
            </Col>
          </Row>

          <div className="p-2 border rounded bg-body-tertiary">
            <Form.Label className="fw-semibold small d-block">College Logo Upload</Form.Label>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <label className="btn btn-sm btn-outline-primary mb-0">
                {uploadingLogo ? <Spinner size="sm" animation="border" /> : <><Upload size={13} className="me-1" /> {d.collegeLogo?.url ? 'Replace Logo' : 'Upload Logo'}</>}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                />
              </label>
              {d.collegeLogo?.url && (
                <>
                  <img src={d.collegeLogo.url} alt="Logo" style={{ height: '38px', width: '38px', objectFit: 'contain' }} />
                  <Form.Control
                    type="number"
                    size="sm"
                    style={{ width: '80px' }}
                    value={d.collegeLogo.width || 95}
                    onChange={(e) =>
                      updateData({
                        collegeLogo: { ...d.collegeLogo, width: Number(e.target.value), height: Number(e.target.value) },
                      })
                    }
                    title="Logo size (px)"
                  />
                  <Button size="sm" variant="outline-danger" onClick={() => updateData({ collegeLogo: null })}>
                    <Trash2 size={13} /> Remove
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      );
    }

    case 'declaration': {
      const students = Array.isArray(d.students) ? d.students : [];
      return (
        <div className="d-flex flex-column gap-3">
          <Form.Group>
            <Form.Label className="fw-semibold small">Declaration Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <Form.Group>
            <Form.Label className="fw-semibold small">Declaration Content</Form.Label>
            <RichAcademicTextEditor
              value={d.content || ''}
              onChange={(html) => updateData({ content: html })}
              placeholder="Write declaration text..."
              minHeight={120}
            />
          </Form.Group>
          <div className="p-2 border rounded bg-body-tertiary">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="fw-semibold small">Students & Signature Lines</span>
              <Button
                size="sm"
                variant="outline-primary"
                onClick={() =>
                  updateData({ students: [...students, { name: '', registerNumber: '', signatureLabel: 'Signature of Student' }] })
                }
              >
                <Plus size={13} /> Add Student
              </Button>
            </div>
            {students.map((st, idx) => (
              <Row key={idx} className="g-2 mb-2">
                <Col md={4}>
                  <Form.Control
                    size="sm"
                    placeholder="Student Name"
                    value={st.name || ''}
                    onChange={(e) => {
                      const next = [...students];
                      next[idx] = { ...next[idx], name: e.target.value };
                      updateData({ students: next });
                    }}
                  />
                </Col>
                <Col md={3}>
                  <Form.Control
                    size="sm"
                    placeholder="Register No."
                    value={st.registerNumber || ''}
                    onChange={(e) => {
                      const next = [...students];
                      next[idx] = { ...next[idx], registerNumber: e.target.value };
                      updateData({ students: next });
                    }}
                  />
                </Col>
                <Col md={4}>
                  <Form.Control
                    size="sm"
                    placeholder="Signature Label"
                    value={st.signatureLabel || ''}
                    onChange={(e) => {
                      const next = [...students];
                      next[idx] = { ...next[idx], signatureLabel: e.target.value };
                      updateData({ students: next });
                    }}
                  />
                </Col>
                <Col md={1}>
                  <Button size="sm" variant="outline-danger" onClick={() => updateData({ students: students.filter((_, i) => i !== idx) })}>
                    <Trash2 size={13} />
                  </Button>
                </Col>
              </Row>
            ))}
          </div>
          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Place</Form.Label>
                <Form.Control size="sm" value={d.place || ''} onChange={(e) => updateData({ place: e.target.value })} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Date</Form.Label>
                <Form.Control size="sm" value={d.date || ''} onChange={(e) => updateData({ date: e.target.value })} placeholder="DD/MM/YYYY" />
              </Form.Group>
            </Col>
          </Row>
        </div>
      );
    }

    case 'certificate':
      return (
        <div className="d-flex flex-column gap-3">
          <Form.Group>
            <Form.Label className="fw-semibold small">Certificate Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <Form.Group>
            <Form.Label className="fw-semibold small">College & Department Header</Form.Label>
            <Form.Control as="textarea" rows={2} size="sm" value={d.collegeDetails || ''} onChange={(e) => updateData({ collegeDetails: e.target.value })} />
          </Form.Group>
          <Form.Group>
            <Form.Label className="fw-semibold small">Certificate Statement</Form.Label>
            <RichAcademicTextEditor
              value={d.statement || ''}
              onChange={(html) => updateData({ statement: html })}
              placeholder="Write certificate statement..."
              minHeight={105}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label className="fw-semibold small">Student(s) Summary Line</Form.Label>
            <Form.Control size="sm" value={d.studentsSummary || ''} onChange={(e) => updateData({ studentsSummary: e.target.value })} />
          </Form.Group>
          <Row className="g-2">
            <Col md={6}>
              <Form.Label className="fw-semibold small">Guide Name & Designation</Form.Label>
              <Form.Control size="sm" className="mb-1" placeholder="Guide Name" value={d.guideName || ''} onChange={(e) => updateData({ guideName: e.target.value })} />
              <Form.Control size="sm" className="mb-1" placeholder="Designation" value={d.guideDesignation || ''} onChange={(e) => updateData({ guideDesignation: e.target.value })} />
              <Form.Control size="sm" placeholder="Department" value={d.guideDepartment || ''} onChange={(e) => updateData({ guideDepartment: e.target.value })} />
            </Col>
            <Col md={6}>
              <Form.Label className="fw-semibold small">HOD Name & Designation</Form.Label>
              <Form.Control size="sm" className="mb-1" placeholder="HOD Name" value={d.hodName || ''} onChange={(e) => updateData({ hodName: e.target.value })} />
              <Form.Control size="sm" className="mb-1" placeholder="Designation" value={d.hodDesignation || ''} onChange={(e) => updateData({ hodDesignation: e.target.value })} />
              <Form.Control size="sm" placeholder="Department" value={d.hodDepartment || ''} onChange={(e) => updateData({ hodDepartment: e.target.value })} />
            </Col>
          </Row>
          <Row className="g-2 align-items-center">
            <Col md={6}>
              <Form.Label className="fw-semibold small">Signature Layout Position</Form.Label>
              <Form.Select size="sm" value={d.signaturePositions || 'side-by-side'} onChange={(e) => updateData({ signaturePositions: e.target.value })}>
                <option value="side-by-side">Side by Side (Left & Right)</option>
                <option value="stacked">Stacked Vertically</option>
              </Form.Select>
            </Col>
            <Col md={6} className="pt-3">
              <Form.Check
                type="switch"
                label="Show Internal / External Examiners"
                checked={d.showExaminers !== false}
                onChange={(e) => updateData({ showExaminers: e.target.checked })}
              />
            </Col>
          </Row>
          <div className="d-flex align-items-center gap-2">
            <label className="btn btn-sm btn-outline-primary mb-0">
              <Upload size={13} className="me-1" /> {d.collegeLogo?.url ? 'Replace Emblem' : 'Upload Emblem (Optional)'}
              <input type="file" accept="image/*" hidden onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
            </label>
            {d.collegeLogo?.url && (
              <Button size="sm" variant="outline-danger" onClick={() => updateData({ collegeLogo: null })}>
                Remove Emblem
              </Button>
            )}
          </div>
        </div>
      );

    case 'acknowledgement':
    case 'abstract':
      return (
        <div className="d-flex flex-column gap-3">
          {page.pageType === 'abstract' && renderInlineAiHelper()}
          <Form.Group>
            <Form.Label className="fw-semibold small">Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <Form.Group>
            <Form.Label className="fw-semibold small">
              {page.pageType === 'abstract' ? 'Abstract Content' : 'Acknowledgement Content'}
            </Form.Label>
            <RichAcademicTextEditor
              value={d.content || ''}
              onChange={(html) => updateData({ content: html })}
              placeholder="Write paragraphs and select any text to style..."
              minHeight={180}
            />
          </Form.Group>
          {page.pageType === 'abstract' && (
            <Form.Group>
              <Form.Label className="fw-semibold small">Keywords (Optional)</Form.Label>
              <Form.Control size="sm" value={d.keywords || ''} onChange={(e) => updateData({ keywords: e.target.value })} placeholder="Comma-separated keywords" />
            </Form.Group>
          )}
          {page.pageType === 'acknowledgement' && (
            <Form.Group>
              <Form.Label className="fw-semibold small">Sign-off / Student Name(s)</Form.Label>
              <Form.Control size="sm" value={d.signOff || ''} onChange={(e) => updateData({ signOff: e.target.value })} />
            </Form.Group>
          )}
        </div>
      );

    case 'toc':
      return (
        <div className="d-flex flex-column gap-3">
          <div className="p-3 bg-info-subtle rounded border border-info-subtle small">
            <strong>Automatic Table of Contents:</strong> Entries and page numbers update automatically from your chapters, headings, and page order.
          </div>
          <Form.Group>
            <Form.Label className="fw-semibold small">TOC Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <Row className="g-2">
            <Col md={6}>
              <Form.Check
                type="switch"
                label="Include Preliminary Pages"
                checked={d.includePreliminary !== false}
                onChange={(e) => updateData({ includePreliminary: e.target.checked })}
              />
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Max Heading Depth</Form.Label>
                <Form.Select size="sm" value={d.maxDepth || 4} onChange={(e) => updateData({ maxDepth: Number(e.target.value) })}>
                  <option value={1}>Level 1 Only (1.1)</option>
                  <option value={2}>Up to Level 2 (1.1.1)</option>
                  <option value={3}>Up to Level 3 (1.1.1.1)</option>
                  <option value={4}>Up to Level 4</option>
                  <option value={10}>All Levels (Unlimited)</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Start Entry Index (for Multi-Page TOC)</Form.Label>
                <Form.Control
                  type="number"
                  min={0}
                  size="sm"
                  value={d.startEntryIndex ?? 0}
                  onChange={(e) => updateData({ startEntryIndex: Math.max(0, Number(e.target.value)) })}
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Max Entries on This Page (0 = All)</Form.Label>
                <Form.Control
                  type="number"
                  min={0}
                  size="sm"
                  value={d.maxEntriesPerPage ?? 28}
                  onChange={(e) => updateData({ maxEntriesPerPage: Math.max(0, Number(e.target.value)) })}
                />
              </Form.Group>
            </Col>
          </Row>
          <div className="d-flex justify-content-between align-items-center">
            <span className="small text-muted">Total auto-detected TOC items: {structure?.tocEntries?.length || 0}</span>
            <Button size="sm" variant="outline-primary" onClick={() => onAddContinuationPage?.(page)}>
              <FilePlus2 size={14} className="me-1" /> Add TOC Continuation Page
            </Button>
          </div>
        </div>
      );

    case 'list_of_figures':
    case 'list_of_tables': {
      const isFig = page.pageType === 'list_of_figures';
      const totalCount = isFig ? structure?.figureEntries?.length || 0 : structure?.tableEntries?.length || 0;
      return (
        <div className="d-flex flex-column gap-3">
          <div className="p-3 bg-info-subtle rounded border border-info-subtle small">
            <strong>Auto-Generated {isFig ? 'List of Figures' : 'List of Tables'}:</strong> Synced live with every {isFig ? 'figure' : 'table'} across all chapters.
          </div>
          <Form.Group>
            <Form.Label className="fw-semibold small">Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <Row className="g-2">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Start Entry Index</Form.Label>
                <Form.Control type="number" min={0} size="sm" value={d.startEntryIndex ?? 0} onChange={(e) => updateData({ startEntryIndex: Math.max(0, Number(e.target.value)) })} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Max Entries on Page (0 = All)</Form.Label>
                <Form.Control type="number" min={0} size="sm" value={d.maxEntriesPerPage ?? 28} onChange={(e) => updateData({ maxEntriesPerPage: Math.max(0, Number(e.target.value)) })} />
              </Form.Group>
            </Col>
          </Row>
          <div className="small text-muted">Total detected {isFig ? 'figures' : 'tables'}: {totalCount}</div>
        </div>
      );
    }

    case 'abbreviations':
    case 'notations': {
      const isAbbr = page.pageType === 'abbreviations';
      const items = Array.isArray(d.items) ? d.items : [];
      return (
        <div className="d-flex flex-column gap-3">
          <Form.Group>
            <Form.Label className="fw-semibold small">Heading</Form.Label>
            <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
          </Form.Group>
          <div className="d-flex justify-content-between align-items-center">
            <span className="fw-semibold small">{isAbbr ? 'Abbreviations' : 'Notations & Symbols'}</span>
            <Button
              size="sm"
              variant="outline-primary"
              onClick={() =>
                updateData({
                  items: [
                    ...items,
                    isAbbr ? { id: uid('abbr'), abbr: '', fullForm: '' } : { id: uid('not'), symbol: '', description: '', unit: '' },
                  ],
                })
              }
            >
              <Plus size={13} /> Add Entry
            </Button>
          </div>
          {items.map((item, idx) => (
            <Row key={item.id || idx} className="g-2 align-items-center">
              <Col md={3}>
                <Form.Control
                  size="sm"
                  placeholder={isAbbr ? 'Abbr (e.g. RHA)' : 'Symbol (e.g. σ)'}
                  value={isAbbr ? item.abbr || '' : item.symbol || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], [isAbbr ? 'abbr' : 'symbol']: e.target.value };
                    updateData({ items: next });
                  }}
                />
              </Col>
              <Col md={isAbbr ? 8 : 5}>
                <Form.Control
                  size="sm"
                  placeholder={isAbbr ? 'Full Form (e.g. Rice Husk Ash)' : 'Description'}
                  value={isAbbr ? item.fullForm || '' : item.description || ''}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...next[idx], [isAbbr ? 'fullForm' : 'description']: e.target.value };
                    updateData({ items: next });
                  }}
                />
              </Col>
              {!isAbbr && (
                <Col md={3}>
                  <Form.Control
                    size="sm"
                    placeholder="Unit (e.g. MPa)"
                    value={item.unit || ''}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...next[idx], unit: e.target.value };
                      updateData({ items: next });
                    }}
                  />
                </Col>
              )}
              <Col md={1}>
                <Button size="sm" variant="outline-danger" onClick={() => updateData({ items: items.filter((_, i) => i !== idx) })}>
                  <Trash2 size={13} />
                </Button>
              </Col>
            </Row>
          ))}
        </div>
      );
    }

    case 'chapter':
      return (
        <div className="d-flex flex-column gap-3">
          <Row className="g-2 align-items-end">
            <Col md={8}>
              <Form.Group>
                <Form.Label className="fw-semibold small">
                  Chapter {meta.chapterNumber || ''} Title
                </Form.Label>
                <Form.Control
                  size="sm"
                  value={d.chapterTitle || ''}
                  onChange={(e) => {
                    updateData({ chapterTitle: e.target.value });
                    if (!d.isContinuation) {
                      onChangePageTitle?.(`Chapter ${meta.chapterNumber || ''} – ${e.target.value}`.trim());
                    }
                  }}
                  placeholder="e.g. INTRODUCTION"
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Check
                type="switch"
                id={`cont-${page.id}`}
                label="Continuation Page"
                checked={Boolean(d.isContinuation)}
                onChange={(e) => updateData({ isContinuation: e.target.checked })}
              />
            </Col>
          </Row>

          {d.isContinuation && (
            <Form.Group>
              <Form.Label className="fw-semibold small">Optional Continuation Header</Form.Label>
              <Form.Control
                size="sm"
                value={d.continuationSubtitle || ''}
                onChange={(e) => updateData({ continuationSubtitle: e.target.value })}
                placeholder="e.g. Chapter 1 (Continued)"
              />
            </Form.Group>
          )}

          {renderInlineAiHelper()}
          {renderBlocksEditor()}
        </div>
      );

    case 'summary':
    case 'custom':
      return (
        <div className="d-flex flex-column gap-3">
          <Row className="g-2 align-items-end">
            <Col md={page.pageType === 'custom' ? 8 : 12}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Page Heading</Form.Label>
                <Form.Control
                  size="sm"
                  value={d.heading || ''}
                  onChange={(e) => {
                    updateData({ heading: e.target.value });
                    onChangePageTitle?.(e.target.value || page.title);
                  }}
                />
              </Form.Group>
            </Col>
            {page.pageType === 'custom' && (
              <Col md={4}>
                <Form.Check
                  type="switch"
                  label="Show Heading"
                  checked={d.showHeading !== false}
                  onChange={(e) => updateData({ showHeading: e.target.checked })}
                />
              </Col>
            )}
          </Row>
          {renderInlineAiHelper()}
          {renderBlocksEditor()}
        </div>
      );

    case 'references': {
      const entries = Array.isArray(d.entries) ? d.entries : [];
      return (
        <div className="d-flex flex-column gap-3">
          <Row className="g-2 align-items-end">
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Heading</Form.Label>
                <Form.Control size="sm" value={d.heading || ''} onChange={(e) => updateData({ heading: e.target.value })} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Citation Style</Form.Label>
                <Form.Select size="sm" value={d.citationStyle || 'IEEE'} onChange={(e) => updateData({ citationStyle: e.target.value })}>
                  <option value="IEEE">IEEE ([1] Author, "Title", ...)</option>
                  <option value="APA">APA (Author (Year). Title.)</option>
                  <option value="MLA">MLA</option>
                  <option value="Chicago">Chicago</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <div className="d-flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                updateData({
                  entries: [
                    ...entries,
                    { id: uid('ref'), authors: '', year: '', title: '', journal: '', volume: '', issue: '', pages: '', publisher: '', doi: '' },
                  ],
                })
              }
            >
              <Plus size={14} className="me-1" /> Add Reference Entry
            </Button>
            <Button size="sm" variant="outline-secondary" onClick={importCitationsFromManager} disabled={importingRefs}>
              {importingRefs ? <Spinner size="sm" animation="border" /> : <><BookOpen size={14} className="me-1" /> Import from Citation Manager</>}
            </Button>
          </div>

          {entries.map((entry, idx) => (
            <Card key={entry.id || idx} className="border shadow-sm">
              <Card.Body className="p-2">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <Badge bg="dark">Reference #{idx + 1}</Badge>
                  <Button size="sm" variant="link" className="text-danger p-0" onClick={() => updateData({ entries: entries.filter((_, i) => i !== idx) })}>
                    <Trash2 size={14} />
                  </Button>
                </div>
                <Row className="g-2">
                  <Col md={8}>
                    <Form.Control
                      size="sm"
                      placeholder="Author(s) (e.g. Mehta, P.K. and Monteiro, P.J.M.)"
                      value={entry.authors || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], authors: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={4}>
                    <Form.Control
                      size="sm"
                      placeholder="Year"
                      value={entry.year || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], year: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={12}>
                    <Form.Control
                      size="sm"
                      placeholder="Paper / Book Title"
                      value={entry.title || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], title: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Control
                      size="sm"
                      placeholder="Journal / Conference / Publisher"
                      value={entry.journal || entry.publisher || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], journal: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={2}>
                    <Form.Control
                      size="sm"
                      placeholder="Vol"
                      value={entry.volume || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], volume: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={2}>
                    <Form.Control
                      size="sm"
                      placeholder="Pages"
                      value={entry.pages || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], pages: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                  <Col md={2}>
                    <Form.Control
                      size="sm"
                      placeholder="DOI"
                      value={entry.doi || ''}
                      onChange={(e) => {
                        const next = [...entries];
                        next[idx] = { ...next[idx], doi: e.target.value };
                        updateData({ entries: next });
                      }}
                    />
                  </Col>
                </Row>
              </Card.Body>
            </Card>
          ))}
        </div>
      );
    }

    default:
      return null;
  }
}
