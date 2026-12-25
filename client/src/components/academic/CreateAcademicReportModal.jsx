import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button, Form, Row, Col, Spinner, Alert, Badge } from 'react-bootstrap';
import { documentAPI, projectAPI, templateAPI } from '../../services/api';
import { PAGE_CATALOG } from '../../utils/academicDocEngine';

export default function CreateAcademicReportModal({ show, onHide, defaultProjectId = '', defaultTemplate = null }) {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [reportKind, setReportKind] = useState('project_report');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [projects, setProjects] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [mode, setMode] = useState('template'); // 'template' | 'title_only' | 'selected'
  const [selectedBlueprintIds, setSelectedBlueprintIds] = useState([]);
  const [selectedKeys, setSelectedKeys] = useState(() =>
    PAGE_CATALOG.filter((c) => c.key !== 'custom').map((c) => c.key)
  );
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show) return;
    setError('');
    setProjectId(defaultProjectId || '');

    Promise.all([
      projectAPI.getAll().catch(() => ({ data: [] })),
      templateAPI.getAll().catch(() => ({ data: [] })),
    ]).then(([projRes, tplRes]) => {
      setProjects(projRes.data || []);
      const tplList = tplRes.data || [];
      setTemplates(tplList);

      const chosen = defaultTemplate || tplList[0] || null;
      if (chosen) {
        setSelectedTemplateId(chosen._id);
        setReportKind(chosen.reportType || 'project_report');
        setMode('template');
        setSelectedBlueprintIds((chosen.pageBlueprint || []).map((bp) => bp.id));
      } else {
        setMode('title_only');
      }
    });
  }, [show, defaultProjectId, defaultTemplate]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t._id === selectedTemplateId) || (defaultTemplate?._id === selectedTemplateId ? defaultTemplate : null),
    [templates, selectedTemplateId, defaultTemplate]
  );

  const handleTemplateChange = (tplId) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t._id === tplId);
    if (tpl) {
      setReportKind(tpl.reportType || 'project_report');
      setSelectedBlueprintIds((tpl.pageBlueprint || []).map((bp) => bp.id));
    }
  };

  const toggleBlueprintId = (bpId) => {
    setSelectedBlueprintIds((prev) => (prev.includes(bpId) ? prev.filter((id) => id !== bpId) : [...prev, bpId]));
  };

  const toggleKey = (key) => {
    setSelectedKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const payload = {
        title: title.trim() || undefined,
        reportKind,
        projectId: projectId || undefined,
      };
      if (mode === 'template' && selectedTemplateId) {
        payload.templateId = selectedTemplateId;
        payload.selectedBlueprintIds = selectedBlueprintIds;
      } else {
        payload.mode = mode;
        if (mode === 'selected') payload.selectedKeys = selectedKeys;
      }

      const res = await documentAPI.createAcademic(payload);
      onHide();
      navigate(`/documents/${res.data._id}/edit`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create academic document.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Form onSubmit={handleCreate}>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Create Academic Report</Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-column gap-3">
          {error && <Alert variant="danger">{error}</Alert>}

          <Row className="g-2">
            <Col md={7}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Document Title</Form.Label>
                <Form.Control
                  size="sm"
                  placeholder="e.g. Investigation on Sustainable Concrete Mixes"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={5}>
              <Form.Group>
                <Form.Label className="fw-semibold small">Report Type</Form.Label>
                <Form.Select size="sm" value={reportKind} onChange={(e) => setReportKind(e.target.value)}>
                  <option value="project_report">Project Report</option>
                  <option value="seminar_report">Seminar Report</option>
                  <option value="thesis">Thesis / Dissertation</option>
                  <option value="mini_project">Mini Project Report</option>
                  <option value="lab_report">Lab Report</option>
                  <option value="custom">Custom Documentation</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Form.Group>
            <Form.Label className="fw-semibold small">Setup Mode</Form.Label>
            <div className="d-flex flex-wrap gap-3">
              <Form.Check
                type="radio"
                name="starterMode"
                label="From Flexible Academic Template"
                checked={mode === 'template'}
                disabled={templates.length === 0 && !defaultTemplate}
                onChange={() => setMode('template')}
              />
              <Form.Check
                type="radio"
                name="starterMode"
                label="Start Blank (Title Page Only)"
                checked={mode === 'title_only'}
                onChange={() => setMode('title_only')}
              />
              <Form.Check
                type="radio"
                name="starterMode"
                label="Pick Standard Pages Manually"
                checked={mode === 'selected'}
                onChange={() => setMode('selected')}
              />
            </div>
          </Form.Group>

          {mode === 'template' && activeTemplate && (
            <div className="p-3 border rounded bg-body-tertiary">
              <Form.Group className="mb-2">
                <Form.Label className="fw-semibold small">Select Template</Form.Label>
                <Form.Select size="sm" value={selectedTemplateId} onChange={(e) => handleTemplateChange(e.target.value)}>
                  {templates.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.templateScope} • {t.department || 'General'})
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>

              {activeTemplate.formattingRules && (
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <Badge bg="secondary">{activeTemplate.formattingRules.paperSize || 'A4'} {activeTemplate.formattingRules.orientation || 'portrait'}</Badge>
                  <Badge bg="info" text="dark">{activeTemplate.formattingRules.fontFamily} {activeTemplate.formattingRules.fontSize}pt</Badge>
                  <Badge bg="primary">{activeTemplate.formattingRules.lineSpacing} spacing</Badge>
                  <Badge bg="dark">{activeTemplate.formattingRules.citationStyle} citations</Badge>
                </div>
              )}

              <div className="small fw-semibold mb-1">
                Optional Pages & Suggested Chapters (uncheck anything you don't need — everything remains editable later):
              </div>
              <div style={{ maxHeight: '190px', overflowY: 'auto' }}>
                <Row className="g-1">
                  {(activeTemplate.pageBlueprint || []).map((bp) => (
                    <Col md={6} key={bp.id}>
                      <Form.Check
                        type="checkbox"
                        id={`bp-sel-${bp.id}`}
                        label={bp.title}
                        checked={selectedBlueprintIds.includes(bp.id)}
                        onChange={() => toggleBlueprintId(bp.id)}
                      />
                    </Col>
                  ))}
                </Row>
              </div>
            </div>
          )}

          {mode === 'selected' && (
            <div className="p-3 border rounded bg-body-tertiary" style={{ maxHeight: '220px', overflowY: 'auto' }}>
              <Row className="g-2">
                {PAGE_CATALOG.filter((c) => c.key !== 'custom').map((item) => (
                  <Col md={6} key={item.key}>
                    <Form.Check
                      type="checkbox"
                      id={`sel-${item.key}`}
                      label={item.label}
                      checked={selectedKeys.includes(item.key)}
                      onChange={() => toggleKey(item.key)}
                    />
                  </Col>
                ))}
              </Row>
            </div>
          )}

          {projects.length > 0 && (
            <Form.Group>
              <Form.Label className="fw-semibold small">Link Project (Optional)</Form.Label>
              <Form.Select size="sm" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Standalone Document (Recommended)</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={
              creating ||
              (mode === 'selected' && selectedKeys.length === 0) ||
              (mode === 'template' && selectedBlueprintIds.length === 0)
            }
          >
            {creating ? <Spinner size="sm" animation="border" /> : 'Launch Page-Based Studio'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
