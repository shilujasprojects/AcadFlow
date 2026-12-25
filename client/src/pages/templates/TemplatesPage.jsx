import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Form,
  Modal,
  Row,
  Spinner,
} from 'react-bootstrap';
import {
  ArrowRight,
  Building2,
  Copy,
  Edit3,
  Eye,
  FileSearch,
  LayoutTemplate,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { templateAPI } from '../../services/api';
import TemplateEditorModal from '../../components/academic/TemplateEditorModal';
import CreateAcademicReportModal from '../../components/academic/CreateAcademicReportModal';

export default function TemplatesPage() {
  const { user, isAdmin } = useAuth();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [scopeFilter, setScopeFilter] = useState('All');
  const [reportTypeFilter, setReportTypeFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  const [previewTemplate, setPreviewTemplate] = useState(null);
  const [editorState, setEditorState] = useState({ show: false, template: null, mode: 'create' });
  const [reportModalTemplate, setReportModalTemplate] = useState(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await templateAPI.getAll({
        templateScope: scopeFilter !== 'All' && scopeFilter !== 'mine' ? scopeFilter : undefined,
        reportType: reportTypeFilter !== 'All' ? reportTypeFilter : undefined,
        department: departmentFilter !== 'All' ? departmentFilter : undefined,
        search: searchTerm || undefined,
      });
      let data = res.data || [];
      if (scopeFilter === 'mine') {
        data = data.filter((t) => t.owner && user?._id && t.owner === user._id);
      }
      setTemplates(data);
    } catch (err) {
      console.error('Error fetching templates:', err);
      setError('Failed to load academic templates.');
    } finally {
      setLoading(false);
    }
  }, [scopeFilter, reportTypeFilter, departmentFilter, searchTerm, user?._id]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleDelete = async (tpl) => {
    if (!window.confirm(`Remove template "${tpl.name}"?`)) return;
    try {
      await templateAPI.delete(tpl._id);
      setTemplates((prev) => prev.filter((t) => t._id !== tpl._id));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete template.');
    }
  };

  const canModify = (tpl) => {
    if (isAdmin) return true;
    return Boolean(tpl.owner && user?._id && tpl.owner === user._id);
  };

  const scopeTabs = [
    { key: 'All', label: 'All Templates' },
    { key: 'general', label: 'General Formats' },
    { key: 'department', label: 'Departmental (Optional)' },
    { key: 'institutional', label: 'Institutional' },
    { key: 'mine', label: 'My Templates' },
  ];

  const reportTypes = [
    { key: 'All', label: 'All Report Types' },
    { key: 'project_report', label: 'Project Report' },
    { key: 'seminar_report', label: 'Seminar Report' },
    { key: 'thesis', label: 'Thesis' },
    { key: 'mini_project', label: 'Mini Project' },
    { key: 'lab_report', label: 'Lab Report' },
  ];

  const departments = ['All', 'General', 'Civil', 'Mechanical', 'Computer Science', 'ECE', 'EEE', 'Science'];

  return (
    <div>
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-start align-items-lg-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold mb-1">Flexible Academic Templates</h2>
          <p className="text-muted mb-0">
            Choose general, optional departmental, or institutional templates — or upload a sample PDF/DOCX to extract an editable template.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Button
            variant="outline-primary"
            className="rounded-pill px-3 d-flex align-items-center gap-2"
            onClick={() => setEditorState({ show: true, template: null, mode: 'analyze' })}
          >
            <FileSearch size={17} /> Analyze Sample (PDF/DOCX)
          </Button>
          <Button
            variant="primary"
            className="rounded-pill px-3 d-flex align-items-center gap-2"
            onClick={() => setEditorState({ show: true, template: null, mode: 'create' })}
          >
            <Plus size={17} /> New Custom Template
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="acadflow-card border-0 p-3 mb-4">
        <div className="d-flex flex-wrap gap-2 mb-3">
          {scopeTabs.map((tab) => (
            <Button
              key={tab.key}
              variant={scopeFilter === tab.key ? 'primary' : 'outline-secondary'}
              size="sm"
              className="rounded-pill px-3"
              onClick={() => setScopeFilter(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <Row className="g-2 align-items-center">
          <Col md={5}>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-body-tertiary border-end-0">
                <Search size={15} className="text-muted" />
              </span>
              <Form.Control
                type="text"
                placeholder="Search by template name, university, or department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="border-start-0"
              />
            </div>
          </Col>
          <Col md={4}>
            <Form.Select size="sm" value={reportTypeFilter} onChange={(e) => setReportTypeFilter(e.target.value)}>
              {reportTypes.map((rt) => (
                <option key={rt.key} value={rt.key}>{rt.label}</option>
              ))}
            </Form.Select>
          </Col>
          <Col md={3}>
            <Form.Select size="sm" value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)}>
              {departments.map((d) => (
                <option key={d} value={d}>{d === 'All' ? 'All Disciplines' : d}</option>
              ))}
            </Form.Select>
          </Col>
        </Row>
      </Card>

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
          <p className="mt-2 text-muted">Loading flexible academic templates...</p>
        </div>
      ) : error ? (
        <Alert variant="danger" className="text-center py-4">
          <p className="mb-2">{error}</p>
          <Button variant="outline-danger" size="sm" onClick={fetchTemplates}>Retry</Button>
        </Alert>
      ) : templates.length === 0 ? (
        <Card className="acadflow-card border-0 p-5 text-center">
          <LayoutTemplate size={46} className="mx-auto text-muted mb-3 opacity-50" />
          <h5>No matching templates found</h5>
          <p className="text-muted small mb-3">
            Reset filters, create a custom template, or upload a sample PDF/DOCX guideline.
          </p>
          <div className="d-flex gap-2 justify-content-center">
            <Button variant="outline-primary" size="sm" onClick={() => { setScopeFilter('All'); setReportTypeFilter('All'); setDepartmentFilter('All'); setSearchTerm(''); }}>
              Reset Filters
            </Button>
            <Button variant="primary" size="sm" onClick={() => setEditorState({ show: true, template: null, mode: 'analyze' })}>
              Analyze Sample PDF/DOCX
            </Button>
          </div>
        </Card>
      ) : (
        <Row className="g-4">
          {templates.map((tpl) => {
            const rules = tpl.formattingRules || {};
            const bpCount = tpl.pageBlueprint?.length || tpl.sections?.length || 0;
            return (
              <Col md={6} lg={4} key={tpl._id}>
                <Card className="acadflow-card h-100 border-0 p-3 d-flex flex-column justify-content-between">
                  <div>
                    <div
                      className="rounded-3 p-3 mb-3 text-white d-flex align-items-start justify-content-between"
                      style={{ backgroundColor: tpl.previewColor || '#1e3a8a', minHeight: '86px' }}
                    >
                      <div>
                        <div className="d-flex flex-wrap gap-1 mb-1">
                          <Badge bg="light" text="dark" className="rounded-pill text-capitalize">
                            {tpl.templateScope || 'general'}
                          </Badge>
                          {tpl.department && tpl.department !== 'General' && (
                            <Badge bg="warning" text="dark" className="rounded-pill">
                              {tpl.department}
                            </Badge>
                          )}
                        </div>
                        <h6 className="fw-bold mb-0 text-white">{tpl.name}</h6>
                      </div>
                      <LayoutTemplate size={24} className="opacity-75 flex-shrink-0" />
                    </div>

                    <p className="text-muted small mb-2">{tpl.description}</p>

                    {tpl.institution && (
                      <div className="small text-primary fw-medium mb-2 d-flex align-items-center gap-1">
                        <Building2 size={13} /> {tpl.institution}
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-1 mb-2">
                      <Badge bg="secondary-subtle" className="rounded-pill text-body border">
                        {rules.paperSize || 'A4'} {rules.orientation || 'portrait'}
                      </Badge>
                      <Badge bg="info-subtle" className="rounded-pill text-body border">
                        {rules.fontFamily || 'Times New Roman'} {rules.fontSize || 12}pt
                      </Badge>
                      <Badge bg="primary-subtle" text="primary" className="rounded-pill">
                        {rules.citationStyle || 'IEEE'}
                      </Badge>
                      <Badge bg="success-subtle" text="success" className="rounded-pill">
                        {bpCount} pages
                      </Badge>
                    </div>

                    {tpl.guidelinesSummary && (
                      <p className="text-muted mb-3" style={{ fontSize: '11px' }}>
                        {tpl.guidelinesSummary}
                      </p>
                    )}
                  </div>

                  <div className="border-top pt-3 d-flex flex-column gap-2">
                    <div className="d-flex gap-2">
                      <Button
                        variant="outline-secondary"
                        size="sm"
                        className="w-50 rounded-pill d-flex align-items-center justify-content-center gap-1"
                        onClick={() => setPreviewTemplate(tpl)}
                      >
                        <Eye size={14} /> Preview
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-50 rounded-pill d-flex align-items-center justify-content-center gap-1 fw-bold"
                        onClick={() => setReportModalTemplate(tpl)}
                      >
                        Use Template <ArrowRight size={14} />
                      </Button>
                    </div>

                    <div className="d-flex justify-content-between align-items-center">
                      <Button
                        variant="link"
                        size="sm"
                        className="p-0 text-decoration-none small d-flex align-items-center gap-1"
                        onClick={() => setEditorState({ show: true, template: tpl, mode: 'clone' })}
                      >
                        <Copy size={13} /> Customize Copy
                      </Button>

                      {canModify(tpl) && (
                        <div className="d-flex gap-2">
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0 text-primary text-decoration-none small"
                            onClick={() => setEditorState({ show: true, template: tpl, mode: 'edit' })}
                          >
                            <Edit3 size={13} /> Edit
                          </Button>
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0 text-danger text-decoration-none small"
                            onClick={() => handleDelete(tpl)}
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              </Col>
            );
          })}
        </Row>
      )}

      {/* Template Structure & Formatting Preview Modal */}
      <Modal show={!!previewTemplate} onHide={() => setPreviewTemplate(null)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold">{previewTemplate?.name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small">{previewTemplate?.description}</p>
          {previewTemplate?.formattingRules && (
            <div className="p-3 bg-body-tertiary rounded border mb-3 small">
              <div className="fw-bold mb-1">Formatting & Numbering Rules</div>
              <Row className="g-2">
                <Col sm={6}>Paper: {previewTemplate.formattingRules.paperSize} ({previewTemplate.formattingRules.orientation})</Col>
                <Col sm={6}>Font: {previewTemplate.formattingRules.fontFamily} {previewTemplate.formattingRules.fontSize}pt</Col>
                <Col sm={6}>Spacing: {previewTemplate.formattingRules.lineSpacing} • Alignment: {previewTemplate.formattingRules.alignment}</Col>
                <Col sm={6}>
                  Margins (mm): T:{previewTemplate.formattingRules.margins?.top} B:{previewTemplate.formattingRules.margins?.bottom} L:{previewTemplate.formattingRules.margins?.left} R:{previewTemplate.formattingRules.margins?.right}
                </Col>
                <Col sm={6}>Preliminary: {previewTemplate.formattingRules.preliminaryNumbering} • Main: {previewTemplate.formattingRules.mainNumbering}</Col>
                <Col sm={6}>Citation Style: {previewTemplate.formattingRules.citationStyle}</Col>
              </Row>
            </div>
          )}

          <h6 className="fw-bold mb-2">Editable Page & Suggested Chapter Blueprint</h6>
          <div className="list-group" style={{ maxHeight: '280px', overflowY: 'auto' }}>
            {(previewTemplate?.pageBlueprint || []).map((bp, i) => (
              <div key={bp.id || i} className="list-group-item">
                <div className="d-flex justify-content-between align-items-center">
                  <span className="fw-semibold small">{i + 1}. {bp.title}</span>
                  <div className="d-flex gap-1">
                    <Badge bg="secondary" className="text-capitalize">{bp.pageType.replace(/_/g, ' ')}</Badge>
                    {bp.optional !== false && <Badge bg="secondary-subtle" className="border text-body">Optional</Badge>}
                  </div>
                </div>
                {bp.headings?.length > 0 && (
                  <div className="text-muted mt-1" style={{ fontSize: '11px' }}>
                    Suggested headings: {bp.headings.map((h) => h.title).filter(Boolean).join(' • ')}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Modal.Body>
        <Modal.Footer className="d-flex justify-content-between">
          <Button
            variant="outline-secondary"
            size="sm"
            onClick={() => {
              const tpl = previewTemplate;
              setPreviewTemplate(null);
              setEditorState({ show: true, template: tpl, mode: 'clone' });
            }}
          >
            <Copy size={14} className="me-1" /> Customize Copy
          </Button>
          <div className="d-flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPreviewTemplate(null)}>Close</Button>
            <Button
              variant="primary"
              size="sm"
              className="rounded-pill px-4"
              onClick={() => {
                const tpl = previewTemplate;
                setPreviewTemplate(null);
                setReportModalTemplate(tpl);
              }}
            >
              Use This Template
            </Button>
          </div>
        </Modal.Footer>
      </Modal>

      <TemplateEditorModal
        show={editorState.show}
        onHide={() => setEditorState({ show: false, template: null, mode: 'create' })}
        initialTemplate={editorState.template}
        mode={editorState.mode}
        onSaved={() => fetchTemplates()}
      />

      <CreateAcademicReportModal
        show={!!reportModalTemplate}
        onHide={() => setReportModalTemplate(null)}
        defaultTemplate={reportModalTemplate}
      />
    </div>
  );
}
