import React, { useEffect, useState, useCallback } from 'react';
import { Row, Col, Card, Form, Button, Badge, Spinner, Modal, ButtonGroup } from 'react-bootstrap';
import { referenceAPI } from '../../services/api';
import { Bookmark, Plus, Copy, Check, Trash2 } from 'lucide-react';

export default function ReferencesPage() {
  const [references, setReferences] = useState([]);
  const [loading, setLoading] = useState(true);

  // Citation Style state (Task 3.5)
  const [style, setStyle] = useState('IEEE'); // APA, IEEE, MLA, Chicago
  const [formattedBib, setFormattedBib] = useState([]);

  // Add Reference Modal state (Task 3.5: Add by DOI/URL or Manual)
  const [showAddModal, setShowAddModal] = useState(false);
  const [doiInput, setDoiInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    authors: '',
    year: new Date().getFullYear(),
    journal: '',
    doi: '',
    url: '',
    type: 'article',
  });

  const fetchReferences = async () => {
    try {
      const res = await referenceAPI.getAll();
      setReferences(res.data || []);
    } catch (err) {
      console.error('Error fetching references:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchFormattedBibliography = useCallback(async () => {
    try {
      const res = await referenceAPI.getBibliography({ style });
      setFormattedBib(res.data || []);
    } catch (err) {
      console.error('Error formatting bibliography:', err);
    }
  }, [style]);

  useEffect(() => {
    fetchReferences();
  }, []);

  useEffect(() => {
    if (references.length > 0) {
      fetchFormattedBibliography();
    }
  }, [references, fetchFormattedBibliography]);

  // Task 3.5: Fetch DOI/URL metadata
  const handleDoiLookup = async () => {
    if (!doiInput.trim()) return;
    setLookupLoading(true);
    try {
      const res = await referenceAPI.fetchByDoiUrl(doiInput);
      if (res.data) {
        setFormData({
          title: res.data.title || '',
          authors: Array.isArray(res.data.authors) ? res.data.authors.join(', ') : res.data.authors || '',
          year: res.data.year || new Date().getFullYear(),
          journal: res.data.journal || '',
          doi: res.data.doi || doiInput,
          url: res.data.url || '',
          type: res.data.type || 'article',
        });
        alert('Metadata fetched successfully!');
      }
    } catch (err) {
      console.error(err);
      alert('Could not auto-fetch DOI/URL metadata. You can enter details manually.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    try {
      const authorsArray = typeof formData.authors === 'string'
        ? formData.authors.split(',').map((a) => a.trim()).filter(Boolean)
        : formData.authors;

      await referenceAPI.create({
        ...formData,
        authors: authorsArray,
      });

      fetchReferences();
      setShowAddModal(false);
      setFormData({ title: '', authors: '', year: new Date().getFullYear(), journal: '', doi: '', url: '', type: 'article' });
      setDoiInput('');
    } catch (err) {
      console.error(err);
      alert('Failed to save reference.');
    }
  };

  const handleDelete = async (refId) => {
    try {
      await referenceAPI.delete(refId);
      setReferences((prev) => prev.filter((r) => r._id !== refId));
    } catch (err) {
      console.error(err);
    }
  };

  const handleCopyCitation = (text, idx) => {
    navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  return (
    <div>
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold mb-1">Citation & Reference Manager</h2>
          <p className="text-muted mb-0">Manage project citations and auto-format bibliographies in APA, IEEE, MLA & Chicago</p>
        </div>
        <Button variant="primary" className="fw-medium rounded-pill px-4 d-flex align-items-center gap-2" onClick={() => setShowAddModal(true)}>
          <Plus size={18} /> Add Reference
        </Button>
      </div>

      {/* Style Switcher Bar */}
      <Card className="acadflow-card border-0 p-3 mb-4">
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="fw-bold text-muted">Citation Style:</span>
            <ButtonGroup size="sm" className="flex-wrap">
              {['IEEE', 'APA', 'MLA', 'Chicago'].map((st) => (
                <Button
                  key={st}
                  variant={style === st ? 'primary' : 'outline-secondary'}
                  className="rounded-pill px-3"
                  onClick={() => setStyle(st)}
                >
                  {st}
                </Button>
              ))}
            </ButtonGroup>
          </div>

          <span className="small text-muted">Total References: <strong>{references.length}</strong></span>
        </div>
      </Card>

      {/* References & Formatted Bibliography List */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
        </div>
      ) : references.length === 0 ? (
        <Card className="acadflow-card border-0 p-5 text-center">
          <Bookmark size={48} className="mx-auto text-muted mb-3 opacity-50" />
          <h5>No references added yet</h5>
          <p className="text-muted small mb-3">Add academic papers, books, or web sources by DOI or URL.</p>
          <Button variant="primary" size="sm" className="rounded-pill px-4 mx-auto" onClick={() => setShowAddModal(true)}>
            Add First Reference
          </Button>
        </Card>
      ) : (
        <Row className="g-4">
          <Col lg={7}>
            <h5 className="fw-bold mb-3">Formatted Bibliography ({style} Style)</h5>
            <div className="d-flex flex-column gap-3">
              {formattedBib.map((item, idx) => (
                <Card key={idx} className="acadflow-card border-0 p-3">
                  <Card.Body className="d-flex justify-content-between align-items-start gap-3 p-0">
                    <div>
                      <p className="academic-font mb-1 lh-base">{item.formattedText}</p>
                      <Badge bg="secondary-subtle" className="rounded-pill me-2 text-body border">
                        {item.type || 'article'}
                      </Badge>
                      {item.doi && <span className="small text-muted me-2">DOI: {item.doi}</span>}
                    </div>

                    <Button
                      variant="outline-secondary"
                      size="sm"
                      className="rounded-circle p-2 text-nowrap"
                      onClick={() => handleCopyCitation(item.formattedText, idx)}
                      title="Copy formatted citation"
                    >
                      {copiedIdx === idx ? <Check size={16} className="text-success" /> : <Copy size={16} />}
                    </Button>
                  </Card.Body>
                </Card>
              ))}
            </div>
          </Col>

          <Col lg={5}>
            <h5 className="fw-bold mb-3">Stored Entries</h5>
            <div className="d-flex flex-column gap-2">
              {references.map((ref) => (
                <Card key={ref._id} className="acadflow-card border-0 p-3">
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <h6 className="fw-bold mb-1">{ref.title}</h6>
                      <p className="small text-muted mb-0">
                        {Array.isArray(ref.authors) ? ref.authors.join(', ') : ref.authors} ({ref.year})
                      </p>
                    </div>
                    <Button variant="link" size="sm" className="text-danger p-0 ms-2" onClick={() => handleDelete(ref._id)}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </Col>
        </Row>
      )}

      {/* TASK 3.5: Add Reference Modal */}
      <Modal show={showAddModal} onHide={() => setShowAddModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Add New Reference</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {/* Quick DOI / URL Lookup */}
          <div className="p-3 bg-body-tertiary rounded-3 mb-4">
            <h6 className="fw-semibold mb-2">Auto-Fetch Metadata by DOI or URL</h6>
            <div className="input-group">
              <Form.Control
                type="text"
                placeholder="e.g. 10.1109/5.771073 or https://doi.org/..."
                value={doiInput}
                onChange={(e) => setDoiInput(e.target.value)}
              />
              <Button variant="outline-primary" onClick={handleDoiLookup} disabled={lookupLoading}>
                {lookupLoading ? <Spinner animation="border" size="sm" /> : 'Fetch Metadata'}
              </Button>
            </div>
          </div>

          <Form onSubmit={handleAddSubmit}>
            <Form.Group className="mb-3">
              <Form.Label className="fw-medium">Title <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="text"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
              />
            </Form.Group>

            <Row>
              <Col md={8}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-medium">Authors (comma separated)</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="e.g. Smith J., Johnson A."
                    value={formData.authors}
                    onChange={(e) => setFormData({ ...formData, authors: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-medium">Year</Form.Label>
                  <Form.Control
                    type="number"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-medium">Journal / Publisher</Form.Label>
                  <Form.Control
                    type="text"
                    value={formData.journal}
                    onChange={(e) => setFormData({ ...formData, journal: e.target.value })}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label className="fw-medium">DOI</Form.Label>
                  <Form.Control
                    type="text"
                    value={formData.doi}
                    onChange={(e) => setFormData({ ...formData, doi: e.target.value })}
                  />
                </Form.Group>
              </Col>
            </Row>

            <div className="d-flex justify-content-end gap-2 mt-3">
              <Button variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" className="rounded-pill px-4">Save Reference</Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </div>
  );
}
