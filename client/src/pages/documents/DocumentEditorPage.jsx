import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Navbar,
  Button,
  Form,
  Spinner,
  Badge,
  ButtonGroup,
  Row,
  Col,
} from 'react-bootstrap';
import { documentAPI } from '../../services/api';
import {
  ArrowLeft,
  Save,
  Download,
  Eye,
  Columns,
  Edit3,
  Plus,
  Trash2,
  MoveUp,
  MoveDown,
  CheckCircle,
} from 'lucide-react';
import AcademicDocumentStudio from '../../components/academic/AcademicDocumentStudio';

export default function DocumentEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [document, setDocument] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [viewMode, setViewMode] = useState('split'); // 'editor', 'split', 'preview'

  const fetchDocument = async () => {
    try {
      const res = await documentAPI.getOne(id);
      setDocument(res.data);
      setSections(res.data.sections || []);
    } catch (err) {
      console.error('Error fetching document:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocument();
  }, [id]);

  const handleBlockChange = (sectionIdx, blockIdx, field, value) => {
    const updated = [...sections];
    const targetBlock = { ...updated[sectionIdx].blocks[blockIdx], [field]: value };
    updated[sectionIdx].blocks[blockIdx] = targetBlock;
    updated[sectionIdx].customized = true;
    setSections(updated);
  };

  const handleAddBlock = (sectionIdx) => {
    const updated = [...sections];
    const newBlock = {
      id: `block-${Date.now()}`,
      type: 'paragraph',
      content: '',
      order: updated[sectionIdx].blocks?.length || 0,
    };
    updated[sectionIdx].blocks = [...(updated[sectionIdx].blocks || []), newBlock];
    setSections(updated);
  };

  const handleRemoveBlock = (sectionIdx, blockIdx) => {
    const updated = [...sections];
    updated[sectionIdx].blocks.splice(blockIdx, 1);
    setSections(updated);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await documentAPI.update(id, { sections });
      alert('Document saved successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format) => {
    try {
      const res = await documentAPI.export(id, format);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = window.document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${document?.title || 'Document'}.${format}`);
      window.document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5 vh-100 d-flex justify-content-center align-items-center">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  if (document?.builderMode === 'page-based' || (Array.isArray(document?.pages) && document.pages.length > 0)) {
    return <AcademicDocumentStudio initialDocument={document} />;
  }

  return (
    <div className="d-flex flex-column vh-100 bg-body">
      {/* Top Navbar */}
      <Navbar bg="body-tertiary" className="border-bottom px-2 px-md-3 py-2 sticky-top flex-wrap gap-2 justify-content-between">
        <div className="d-flex align-items-center gap-2 gap-md-3">
          <Button variant="outline-secondary" size="sm" onClick={() => navigate('/documents')}>
            <ArrowLeft size={16} /> <span className="d-none d-sm-inline">Back</span>
          </Button>
          <div>
            <h5 className="fw-bold mb-0 text-truncate" style={{ maxWidth: '220px' }}>
              {document?.title}
            </h5>
            <span className="small text-muted text-capitalize">{document?.type} Editor</span>
          </div>
        </div>

        {/* View Mode Toggle: TASK 3.2 Live Split Screen */}
        <div className="mx-auto">
          <ButtonGroup size="sm">
            <Button
              variant={viewMode === 'editor' ? 'primary' : 'outline-secondary'}
              onClick={() => setViewMode('editor')}
            >
              <Edit3 size={14} className="me-1" /> <span className="d-none d-sm-inline">Editor</span>
            </Button>
            <Button
              variant={viewMode === 'split' ? 'primary' : 'outline-secondary'}
              onClick={() => setViewMode('split')}
            >
              <Columns size={14} className="me-1" /> <span className="d-none d-sm-inline">Split</span>
            </Button>
            <Button
              variant={viewMode === 'preview' ? 'primary' : 'outline-secondary'}
              onClick={() => setViewMode('preview')}
            >
              <Eye size={14} className="me-1" /> <span className="d-none d-sm-inline">Preview</span>
            </Button>
          </ButtonGroup>
        </div>

        {/* Save & Export Buttons */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Spinner animation="border" size="sm" /> : <><Save size={16} className="me-1" /> Save</>}
          </Button>
          <Button variant="outline-primary" size="sm" onClick={() => handleExport(document?.type === 'presentation' ? 'pptx' : 'docx')}>
            <Download size={16} className="me-1" /> Export
          </Button>
        </div>
      </Navbar>

      {/* Main Split Screen Area */}
      <div className="split-screen-container flex-grow-1">
        {/* Left Pane: Block-based Section Editor */}
        {(viewMode === 'editor' || viewMode === 'split') && (
          <div className={`editor-pane ${viewMode === 'split' ? 'w-50' : 'w-100'}`}>
            <h6 className="fw-bold text-muted mb-3">Document Structure & Content Blocks</h6>

            {sections.map((sec, secIdx) => (
              <div key={sec.id || secIdx} className="p-3 border rounded mb-3 bg-body shadow-sm">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h6 className="fw-bold mb-0 text-primary">
                    {secIdx + 1}. {sec.title}
                  </h6>
                  <Form.Check
                    type="switch"
                    id={`switch-${secIdx}`}
                    label={sec.enabled ? 'Enabled' : 'Disabled'}
                    checked={sec.enabled !== false}
                    onChange={(e) => {
                      const updated = [...sections];
                      updated[secIdx].enabled = e.target.checked;
                      setSections(updated);
                    }}
                  />
                </div>

                {sec.enabled !== false && (
                  <div className="d-flex flex-column gap-2 mt-2">
                    {(sec.blocks || []).map((blk, blkIdx) => (
                      <div key={blk.id || blkIdx} className="p-2 border rounded bg-body-tertiary">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <Form.Select
                            size="sm"
                            style={{ width: '140px' }}
                            value={blk.type}
                            onChange={(e) => handleBlockChange(secIdx, blkIdx, 'type', e.target.value)}
                          >
                            <option value="paragraph">Paragraph</option>
                            <option value="heading">Heading</option>
                            <option value="code">Code Block</option>
                            <option value="quote">Quote</option>
                          </Form.Select>

                          <Button
                            variant="link"
                            size="sm"
                            className="text-danger p-0"
                            onClick={() => handleRemoveBlock(secIdx, blkIdx)}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>

                        <Form.Control
                          as={blk.type === 'heading' ? 'input' : 'textarea'}
                          rows={blk.type === 'heading' ? undefined : 3}
                          value={blk.content || ''}
                          onChange={(e) => handleBlockChange(secIdx, blkIdx, 'content', e.target.value)}
                          placeholder={`Enter ${blk.type} content...`}
                        />
                      </div>
                    ))}

                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="mt-2 text-start rounded-pill"
                      onClick={() => handleAddBlock(secIdx)}
                    >
                      <Plus size={14} className="me-1" /> Add Block
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Right Pane: Live Formatted Academic Paper Preview */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className={`preview-pane ${viewMode === 'split' ? 'w-50' : 'w-100'}`}>
            <div className="preview-paper academic-font shadow-lg">
              {/* Paper Header */}
              <div className="text-center mb-5 pb-3 border-bottom">
                <h2 className="fw-bold mb-2">{document?.title || 'Academic Report'}</h2>
                <p className="text-muted small mb-0">University Academic Format Standard • Single Source Output</p>
              </div>

              {/* Render Sections Live */}
              {sections
                .filter((s) => s.enabled !== false)
                .map((sec, i) => (
                  <div key={i} className="mb-4">
                    <h4 className="fw-bold mb-2 text-dark">
                      {i + 1}. {sec.title}
                    </h4>
                    {(sec.blocks || []).map((blk, j) => {
                      if (!blk.content) return null;
                      if (blk.type === 'heading') {
                        return <h5 key={j} className="fw-bold mt-3 mb-1">{blk.content}</h5>;
                      }
                      if (blk.type === 'code') {
                        return (
                          <pre key={j} className="p-3 bg-light border rounded font-monospace small">
                            <code>{blk.content}</code>
                          </pre>
                        );
                      }
                      if (blk.type === 'quote') {
                        return (
                          <blockquote key={j} className="blockquote ps-3 border-start border-3 border-primary fst-italic text-muted">
                            {blk.content}
                          </blockquote>
                        );
                      }
                      return (
                        <p key={j} className="lh-lg mb-2 text-dark" style={{ textAlign: 'justify' }}>
                          {blk.content}
                        </p>
                      );
                    })}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
