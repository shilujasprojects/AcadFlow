import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Tab,
  Tabs,
} from 'react-bootstrap';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  FileSearch,
  Indent,
  Outdent,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { documentAPI, templateAPI } from '../../services/api';
import { PAGE_CATALOG, uid } from '../../utils/academicDocEngine';

const DEFAULT_RULES = {
  paperSize: 'A4',
  orientation: 'portrait',
  fontFamily: 'Times New Roman',
  fontSize: 12,
  headingFontSize: 14,
  lineSpacing: 1.5,
  paragraphSpacing: 8,
  alignment: 'justify',
  margins: { top: 25.4, bottom: 25.4, left: 31.75, right: 25.4 },
  preliminaryNumbering: 'roman',
  mainNumbering: 'arabic',
  unnumberedPageTypes: ['title_page', 'declaration', 'certificate'],
  citationStyle: 'IEEE',
};

const EMPTY_BLUEPRINT = [
  { id: uid('bp'), pageType: 'title_page', title: 'Title Page', optional: false, headings: [] },
  { id: uid('bp'), pageType: 'abstract', title: 'Abstract', optional: true, headings: [] },
  { id: uid('bp'), pageType: 'toc', title: 'Table of Contents', optional: true, headings: [] },
  {
    id: uid('bp'),
    pageType: 'chapter',
    title: 'Chapter 1 – Introduction (Optional)',
    optional: true,
    chapterTitle: 'INTRODUCTION',
    headings: [{ level: 1, title: 'GENERAL', optional: true }],
  },
  { id: uid('bp'), pageType: 'references', title: 'References', optional: true, headings: [] },
];

export default function TemplateEditorModal({
  show,
  onHide,
  initialTemplate = null, // existing template to edit/clone or null for new
  mode = 'create', // 'create' | 'edit' | 'clone' | 'analyze'
  onSaved,
}) {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [templateScope, setTemplateScope] = useState('general');
  const [reportType, setReportType] = useState('project_report');
  const [department, setDepartment] = useState('General');
  const [institution, setInstitution] = useState('');
  const [academicLevel, setAcademicLevel] = useState('All');
  const [guidelinesSummary, setGuidelinesSummary] = useState('');
  const [approvedSampleFilename, setApprovedSampleFilename] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [previewColor, setPreviewColor] = useState('#1e3a8a');

  const [rules, setRules] = useState(DEFAULT_RULES);
  const [blueprint, setBlueprint] = useState(EMPTY_BLUEPRINT);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisReport, setAnalysisReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('general');

  const [addPageType, setAddPageType] = useState('chapter');

  useEffect(() => {
    if (!show) return;
    setError('');
    setAnalysisReport(null);

    if (initialTemplate) {
      const suffix = mode === 'clone' ? ' (Customized)' : '';
      setName(`${initialTemplate.name || 'Academic Template'}${suffix}`);
      setDescription(initialTemplate.description || '');
      setTemplateScope(mode === 'clone' ? 'custom' : initialTemplate.templateScope || 'general');
      setReportType(initialTemplate.reportType || 'project_report');
      setDepartment(initialTemplate.department || 'General');
      setInstitution(initialTemplate.institution || '');
      setAcademicLevel(initialTemplate.academicLevel || 'All');
      setGuidelinesSummary(initialTemplate.guidelinesSummary || '');
      setApprovedSampleFilename(initialTemplate.approvedSampleFilename || '');
      setIsPublic(mode === 'clone' ? false : Boolean(initialTemplate.isPublic));
      setPreviewColor(initialTemplate.previewColor || '#1e3a8a');

      const r = initialTemplate.formattingRules || {};
      setRules({
        ...DEFAULT_RULES,
        ...r,
        margins: { ...DEFAULT_RULES.margins, ...(r.margins || {}) },
        unnumberedPageTypes: Array.isArray(r.unnumberedPageTypes)
          ? r.unnumberedPageTypes
          : DEFAULT_RULES.unnumberedPageTypes,
      });

      const bpList = Array.isArray(initialTemplate.pageBlueprint) && initialTemplate.pageBlueprint.length > 0
        ? JSON.parse(JSON.stringify(initialTemplate.pageBlueprint)).map((bp) => ({ ...bp, id: bp.id || uid('bp') }))
        : EMPTY_BLUEPRINT.map((bp) => ({ ...bp, id: uid('bp') }));
      setBlueprint(bpList);
      setActiveTab('general');
    } else {
      setName('');
      setDescription('');
      setTemplateScope(mode === 'analyze' ? 'institutional' : 'custom');
      setReportType('project_report');
      setDepartment('General');
      setInstitution('');
      setAcademicLevel('All');
      setGuidelinesSummary('');
      setApprovedSampleFilename('');
      setIsPublic(false);
      setPreviewColor('#1e3a8a');
      setRules(DEFAULT_RULES);
      setBlueprint(EMPTY_BLUEPRINT.map((bp) => ({ ...bp, id: uid('bp') })));
      setActiveTab(mode === 'analyze' ? 'analyze' : 'general');
    }
  }, [show, initialTemplate, mode]);

  const applyAnalyzedDraft = (draft) => {
    setName(draft.name || 'Analyzed Academic Template');
    setDescription(draft.description || '');
    setTemplateScope(draft.templateScope || 'institutional');
    setReportType(draft.reportType || 'project_report');
    setDepartment(draft.department || 'General');
    setInstitution(draft.institution || '');
    setGuidelinesSummary(draft.guidelinesSummary || '');
    setApprovedSampleFilename(draft.approvedSampleFilename || '');
    if (draft.formattingRules) {
      setRules({
        ...DEFAULT_RULES,
        ...draft.formattingRules,
        margins: { ...DEFAULT_RULES.margins, ...(draft.formattingRules.margins || {}) },
      });
    }
    if (Array.isArray(draft.pageBlueprint) && draft.pageBlueprint.length > 0) {
      setBlueprint(draft.pageBlueprint.map((bp) => ({ ...bp, id: bp.id || uid('bp') })));
    }
    setAnalysisReport(draft.analysisReport || null);
    setActiveTab('formatting');
  };

  const handleSampleFileUpload = async (file) => {
    if (!file) return;
    setAnalyzing(true);
    setError('');
    try {
      const dataBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read sample file.'));
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(file);
      });

      const res = await templateAPI.analyzeSample({
        filename: file.name,
        dataBase64,
      });
      applyAnalyzedDraft(res.data);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Sample analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateRule = (patch) => setRules((prev) => ({ ...prev, ...patch }));
  const updateMargin = (side, val) =>
    setRules((prev) => ({ ...prev, margins: { ...prev.margins, [side]: Number(val) } }));

  const toggleUnnumberedType = (pType) => {
    setRules((prev) => {
      const list = prev.unnumberedPageTypes || [];
      const next = list.includes(pType) ? list.filter((t) => t !== pType) : [...list, pType];
      return { ...prev, unnumberedPageTypes: next };
    });
  };

  // Blueprint manipulation
  const addBlueprintPage = () => {
    const entry = PAGE_CATALOG.find((c) => c.pageType === addPageType);
    const nextPage = {
      id: uid('bp'),
      pageType: addPageType,
      title: addPageType === 'chapter' ? 'New Optional Chapter' : entry?.label || 'Custom Page',
      optional: addPageType !== 'title_page',
      chapterTitle: addPageType === 'chapter' ? 'NEW CHAPTER' : '',
      headings: addPageType === 'chapter' ? [{ level: 1, title: 'GENERAL', optional: true }] : [],
    };
    setBlueprint((prev) => [...prev, nextPage]);
  };

  const updateBp = (idx, patch) => {
    setBlueprint((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const moveBp = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= blueprint.length) return;
    setBlueprint((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const duplicateBp = (idx) => {
    const src = blueprint[idx];
    const copy = { ...JSON.parse(JSON.stringify(src)), id: uid('bp'), title: `${src.title} (Copy)` };
    setBlueprint((prev) => {
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const removeBp = (idx) => {
    if (blueprint.length <= 1) return;
    setBlueprint((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildPayload = () => {
    const categoryMap = {
      project_report: 'Project Report',
      seminar_report: 'Seminar Report',
      thesis: 'Thesis',
      mini_project: 'Mini Project',
      lab_report: 'Lab Report',
      custom: 'Custom',
    };
    return {
      name: name.trim() || 'Untitled Academic Template',
      description: description.trim(),
      templateScope,
      reportType,
      category: templateScope === 'institutional' ? 'Institutional' : templateScope === 'department' ? 'Departmental' : categoryMap[reportType] || 'Custom',
      documentType: reportType === 'seminar_report' ? 'seminar' : reportType === 'thesis' ? 'thesis' : 'report',
      academicLevel,
      department: department.trim() || 'General',
      departments: [department.trim() || 'General'],
      institution: institution.trim(),
      guidelinesSummary: guidelinesSummary.trim(),
      approvedSampleFilename,
      isPublic,
      previewColor,
      formattingRules: rules,
      pageBlueprint: blueprint,
      sections: blueprint.map((b, i) => ({ title: b.title, order: i + 1, required: !b.optional })),
    };
  };

  const handleSave = async (launchImmediately = false) => {
    if (!name.trim()) {
      setError('Please enter a template name.');
      setActiveTab('general');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = buildPayload();
      let savedRes;
      if (mode === 'edit' && initialTemplate?._id) {
        savedRes = await templateAPI.update(initialTemplate._id, payload);
      } else {
        savedRes = await templateAPI.create(payload);
      }

      onSaved?.(savedRes.data);
      if (launchImmediately) {
        const docRes = await documentAPI.createAcademic({
          templateId: savedRes.data._id,
          title: `${savedRes.data.name} — Draft`,
          reportKind: savedRes.data.reportType || 'project_report',
        });
        onHide();
        navigate(`/documents/${docRes.data._id}/edit`);
      } else {
        onHide();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save template.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} size="xl" centered>
      <Modal.Header closeButton>
        <Modal.Title className="fw-bold fs-5 d-flex align-items-center gap-2">
          <Sparkles size={18} className="text-primary" />
          {mode === 'edit'
            ? 'Edit Academic Template'
            : mode === 'clone'
            ? 'Customize Template Copy'
            : mode === 'analyze'
            ? 'Analyze Sample Report & Build Template'
            : 'Create Flexible Academic Template'}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}

        {analysisReport && (
          <Alert variant="success" className="py-2 small">
            <div className="d-flex align-items-center gap-2 fw-bold mb-1">
              <CheckCircle2 size={15} /> Sample Analysis Complete ({analysisReport.sourceFormat}) — Please Review & Correct Before Saving
            </div>
            <div className="d-flex flex-wrap gap-3">
              <span>Lines Scanned: <strong>{analysisReport.totalLinesScanned}</strong></span>
              <span>Detected Preliminary Pages: <strong>{analysisReport.detectedPreliminaryPages}</strong></span>
              <span>Detected Chapters: <strong>{analysisReport.detectedChapters}</strong></span>
            </div>
            {(analysisReport.notes || []).map((n, i) => (
              <div key={i} className="text-muted mt-1">• {n}</div>
            ))}
          </Alert>
        )}

        <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'general')} className="mb-3">
          {/* Tab 1: Upload & Analyze Sample PDF/DOCX */}
          <Tab eventKey="analyze" title="1. Analyze Sample PDF/DOCX">
            <div className="p-4 border rounded bg-body-tertiary text-center">
              <FileSearch size={42} className="text-primary mb-2" />
              <h6 className="fw-bold">Upload Approved University / Department Sample (PDF or DOCX)</h6>
              <p className="text-muted small mb-3 mx-auto" style={{ maxWidth: '620px' }}>
                AcadFlow extracts page size, margins, typography, Roman/Arabic numbering cues, citation style, and chapter/heading hierarchy into an editable draft template. You can review and adjust everything before saving.
              </p>
              <label className="btn btn-primary rounded-pill px-4">
                {analyzing ? (
                  <>
                    <Spinner size="sm" animation="border" className="me-2" /> Analyzing Sample...
                  </>
                ) : (
                  <>
                    <Upload size={16} className="me-2" /> Choose .PDF or .DOCX Sample
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  hidden
                  disabled={analyzing}
                  onChange={(e) => handleSampleFileUpload(e.target.files?.[0])}
                />
              </label>
              {approvedSampleFilename && (
                <div className="small text-success mt-2 fw-medium">
                  Last analyzed sample: {approvedSampleFilename}
                </div>
              )}
            </div>
          </Tab>

          {/* Tab 2: Template Identity & Institutional Details */}
          <Tab eventKey="general" title="2. Identity & Scope">
            <Row className="g-3">
              <Col md={7}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Template Name <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    size="sm"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. XYZ University B.Tech Civil Project Standard"
                  />
                </Form.Group>
              </Col>
              <Col md={5}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Template Scope</Form.Label>
                  <Form.Select size="sm" value={templateScope} onChange={(e) => setTemplateScope(e.target.value)}>
                    <option value="general">General Academic</option>
                    <option value="department">Department-Specific (Optional)</option>
                    <option value="institutional">Institutional / University Guidelines</option>
                    <option value="custom">Personal / Custom</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Report Type</Form.Label>
                  <Form.Select size="sm" value={reportType} onChange={(e) => setReportType(e.target.value)}>
                    <option value="project_report">Project Report</option>
                    <option value="seminar_report">Seminar Report</option>
                    <option value="thesis">Thesis / Dissertation</option>
                    <option value="mini_project">Mini Project Report</option>
                    <option value="lab_report">Lab Report</option>
                    <option value="custom">Custom</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Department / Discipline</Form.Label>
                  <Form.Select size="sm" value={department} onChange={(e) => setDepartment(e.target.value)}>
                    <option value="General">General (All Departments)</option>
                    <option value="Civil">Civil Engineering</option>
                    <option value="Mechanical">Mechanical Engineering</option>
                    <option value="Computer Science">Computer Science / IT</option>
                    <option value="ECE">ECE</option>
                    <option value="EEE">EEE</option>
                    <option value="Science">Science & Research</option>
                    <option value="Other">Other</option>
                  </Form.Select>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Academic Level</Form.Label>
                  <Form.Select size="sm" value={academicLevel} onChange={(e) => setAcademicLevel(e.target.value)}>
                    <option value="All">All Levels</option>
                    <option value="Undergraduate">Undergraduate</option>
                    <option value="Postgraduate">Postgraduate</option>
                    <option value="Research">Research / Ph.D.</option>
                    <option value="Higher Secondary">Higher Secondary</option>
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col md={8}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Institution / University Name (Optional)</Form.Label>
                  <Form.Control
                    size="sm"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g. Anna University / KTU / VTU / Your College"
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Card Accent Color</Form.Label>
                  <Form.Control type="color" size="sm" value={previewColor} onChange={(e) => setPreviewColor(e.target.value)} />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    size="sm"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe who should use this template and what structure it offers..."
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group>
                  <Form.Label className="fw-semibold small">Institutional Formatting Guidelines Note</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    size="sm"
                    value={guidelinesSummary}
                    onChange={(e) => setGuidelinesSummary(e.target.value)}
                    placeholder="e.g. A4 portrait, Times New Roman 12pt, 1.5 line spacing, 31.75mm binding margin..."
                  />
                </Form.Group>
              </Col>

              {templateScope === 'institutional' && (
                <Col md={12}>
                  <Form.Check
                    type="switch"
                    label="Share this institutional template publicly with other students"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                </Col>
              )}
            </Row>
          </Tab>

          {/* Tab 3: Review & Correct Detected Formatting Rules */}
          <Tab eventKey="formatting" title="3. Formatting & Numbering Rules">
            <Row className="g-3">
              <Col md={3}>
                <Form.Label className="fw-semibold small">Paper Size</Form.Label>
                <Form.Select size="sm" value={rules.paperSize} onChange={(e) => updateRule({ paperSize: e.target.value })}>
                  <option value="A4">A4 (210 × 297 mm)</option>
                  <option value="Letter">Letter</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Orientation</Form.Label>
                <Form.Select size="sm" value={rules.orientation} onChange={(e) => updateRule({ orientation: e.target.value })}>
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Font Family</Form.Label>
                <Form.Select size="sm" value={rules.fontFamily} onChange={(e) => updateRule({ fontFamily: e.target.value })}>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Georgia">Georgia</option>
                  <option value="Garamond">Garamond</option>
                  <option value="Cambria">Cambria</option>
                  <option value="Arial">Arial</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Citation Style</Form.Label>
                <Form.Select size="sm" value={rules.citationStyle} onChange={(e) => updateRule({ citationStyle: e.target.value })}>
                  <option value="IEEE">IEEE</option>
                  <option value="APA">APA</option>
                  <option value="MLA">MLA</option>
                  <option value="Chicago">Chicago</option>
                  <option value="Custom">Custom</option>
                </Form.Select>
              </Col>

              <Col md={3}>
                <Form.Label className="fw-semibold small">Body Font Size (pt)</Form.Label>
                <Form.Control type="number" step="0.5" min={9} max={16} size="sm" value={rules.fontSize} onChange={(e) => updateRule({ fontSize: Number(e.target.value) })} />
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Heading Font Size (pt)</Form.Label>
                <Form.Control type="number" step="0.5" min={11} max={22} size="sm" value={rules.headingFontSize} onChange={(e) => updateRule({ headingFontSize: Number(e.target.value) })} />
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Line Spacing</Form.Label>
                <Form.Select size="sm" value={rules.lineSpacing} onChange={(e) => updateRule({ lineSpacing: Number(e.target.value) })}>
                  <option value={1.0}>1.0</option>
                  <option value={1.15}>1.15</option>
                  <option value={1.35}>1.35</option>
                  <option value={1.5}>1.5</option>
                  <option value={2.0}>2.0</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Body Alignment</Form.Label>
                <Form.Select size="sm" value={rules.alignment} onChange={(e) => updateRule({ alignment: e.target.value })}>
                  <option value="justify">Justified</option>
                  <option value="left">Left</option>
                  <option value="center">Center</option>
                </Form.Select>
              </Col>

              <Col md={3}>
                <Form.Label className="fw-semibold small">Top Margin (mm)</Form.Label>
                <Form.Control type="number" step="0.5" size="sm" value={rules.margins.top} onChange={(e) => updateMargin('top', e.target.value)} />
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Bottom Margin (mm)</Form.Label>
                <Form.Control type="number" step="0.5" size="sm" value={rules.margins.bottom} onChange={(e) => updateMargin('bottom', e.target.value)} />
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Left / Binding Margin (mm)</Form.Label>
                <Form.Control type="number" step="0.5" size="sm" value={rules.margins.left} onChange={(e) => updateMargin('left', e.target.value)} />
              </Col>
              <Col md={3}>
                <Form.Label className="fw-semibold small">Right Margin (mm)</Form.Label>
                <Form.Control type="number" step="0.5" size="sm" value={rules.margins.right} onChange={(e) => updateMargin('right', e.target.value)} />
              </Col>

              <Col md={4}>
                <Form.Label className="fw-semibold small">Preliminary Page Numbering</Form.Label>
                <Form.Select size="sm" value={rules.preliminaryNumbering} onChange={(e) => updateRule({ preliminaryNumbering: e.target.value })}>
                  <option value="roman">Roman (i, ii, iii...)</option>
                  <option value="none">Unnumbered</option>
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label className="fw-semibold small">Main Chapter Numbering</Form.Label>
                <Form.Select size="sm" value={rules.mainNumbering} onChange={(e) => updateRule({ mainNumbering: e.target.value })}>
                  <option value="arabic">Arabic (1, 2, 3...)</option>
                  <option value="none">Unnumbered</option>
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label className="fw-semibold small">Hide Page Number On</Form.Label>
                <div className="d-flex flex-wrap gap-2">
                  {[
                    ['title_page', 'Title'],
                    ['declaration', 'Declaration'],
                    ['certificate', 'Certificate'],
                  ].map(([key, lbl]) => (
                    <Form.Check
                      key={key}
                      type="checkbox"
                      id={`unnum-${key}`}
                      label={lbl}
                      checked={(rules.unnumberedPageTypes || []).includes(key)}
                      onChange={() => toggleUnnumberedType(key)}
                    />
                  ))}
                </div>
              </Col>
            </Row>
          </Tab>

          {/* Tab 4: Flexible Page & Optional Chapter Structure */}
          <Tab eventKey="blueprint" title={`4. Page & Chapter Blueprint (${blueprint.length})`}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 p-2 bg-body-tertiary rounded border">
              <span className="small text-muted">
                All chapter names and headings below are optional suggestions — students can add, edit, delete, duplicate, or reorder any page.
              </span>
              <div className="d-flex flex-wrap gap-2 flex-grow-1 flex-sm-grow-0">
                <Form.Select size="sm" className="flex-grow-1" style={{ minWidth: '170px' }} value={addPageType} onChange={(e) => setAddPageType(e.target.value)}>
                  <option value="title_page">Title Page</option>
                  <option value="declaration">Declaration</option>
                  <option value="certificate">Certificate</option>
                  <option value="acknowledgement">Acknowledgement</option>
                  <option value="abstract">Abstract</option>
                  <option value="toc">Table of Contents</option>
                  <option value="list_of_figures">List of Figures</option>
                  <option value="list_of_tables">List of Tables</option>
                  <option value="abbreviations">Abbreviations</option>
                  <option value="notations">Notations</option>
                  <option value="chapter">Optional Chapter</option>
                  <option value="summary">Summary / Conclusion</option>
                  <option value="references">References</option>
                  <option value="custom">Custom Page</option>
                </Form.Select>
                <Button size="sm" variant="primary" onClick={addBlueprintPage}>
                  <Plus size={14} className="me-1" /> Add Page
                </Button>
              </div>
            </div>

            <div className="d-flex flex-column gap-2" style={{ maxHeight: '340px', overflowY: 'auto' }}>
              {blueprint.map((bp, idx) => (
                <Card key={bp.id} className="border">
                  <Card.Body className="p-2">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2 flex-grow-1">
                        <Badge bg="secondary">{idx + 1}</Badge>
                        <Badge bg="info" text="dark" className="text-capitalize">
                          {bp.pageType.replace(/_/g, ' ')}
                        </Badge>
                        <Form.Control
                          size="sm"
                          style={{ maxWidth: '280px' }}
                          value={bp.title}
                          onChange={(e) => updateBp(idx, { title: e.target.value })}
                          placeholder="Page label"
                        />
                        {bp.pageType === 'chapter' && (
                          <Form.Control
                            size="sm"
                            style={{ maxWidth: '240px' }}
                            value={bp.chapterTitle || ''}
                            onChange={(e) => updateBp(idx, { chapterTitle: e.target.value })}
                            placeholder="Suggested Chapter Title"
                          />
                        )}
                      </div>

                      <div className="d-flex align-items-center gap-1">
                        <Form.Check
                          type="checkbox"
                          id={`opt-${bp.id}`}
                          label="Optional"
                          className="small me-2"
                          checked={bp.optional !== false}
                          onChange={(e) => updateBp(idx, { optional: e.target.checked })}
                        />
                        <Button size="sm" variant="outline-secondary" disabled={idx === 0} onClick={() => moveBp(idx, -1)}>
                          <ArrowUp size={13} />
                        </Button>
                        <Button size="sm" variant="outline-secondary" disabled={idx === blueprint.length - 1} onClick={() => moveBp(idx, 1)}>
                          <ArrowDown size={13} />
                        </Button>
                        <Button size="sm" variant="outline-primary" onClick={() => duplicateBp(idx)} title="Duplicate blueprint page">
                          <Copy size={13} />
                        </Button>
                        <Button size="sm" variant="outline-danger" disabled={blueprint.length <= 1} onClick={() => removeBp(idx)}>
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </div>

                    {bp.pageType === 'chapter' && (
                      <div className="mt-2 ps-4 border-start">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="small text-muted">Suggested Optional Headings (editable/removable):</span>
                          <Button
                            size="sm"
                            variant="link"
                            className="p-0 small"
                            onClick={() =>
                              updateBp(idx, {
                                headings: [...(bp.headings || []), { level: 1, title: '', optional: true }],
                              })
                            }
                          >
                            + Add Heading
                          </Button>
                        </div>
                        {(bp.headings || []).map((h, hIdx) => (
                          <div key={hIdx} className="d-flex align-items-center gap-1 mb-1" style={{ marginLeft: `${((h.level || 1) - 1) * 14}px` }}>
                            <Badge bg="secondary-subtle" className="border text-body">L{h.level || 1}</Badge>
                            <Form.Control
                              size="sm"
                              value={h.title}
                              placeholder="Optional heading title"
                              onChange={(e) => {
                                const nextH = [...(bp.headings || [])];
                                nextH[hIdx] = { ...nextH[hIdx], title: e.target.value };
                                updateBp(idx, { headings: nextH });
                              }}
                            />
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              disabled={(h.level || 1) <= 1}
                              onClick={() => {
                                const nextH = [...(bp.headings || [])];
                                nextH[hIdx] = { ...nextH[hIdx], level: Math.max(1, (h.level || 1) - 1) };
                                updateBp(idx, { headings: nextH });
                              }}
                            >
                              <Outdent size={12} />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-secondary"
                              onClick={() => {
                                const nextH = [...(bp.headings || [])];
                                nextH[hIdx] = { ...nextH[hIdx], level: (h.level || 1) + 1 };
                                updateBp(idx, { headings: nextH });
                              }}
                            >
                              <Indent size={12} />
                            </Button>
                            <Button
                              size="sm"
                              variant="outline-danger"
                              onClick={() => {
                                const nextH = (bp.headings || []).filter((_, i) => i !== hIdx);
                                updateBp(idx, { headings: nextH });
                              }}
                            >
                              <Trash2 size={12} />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card.Body>
                </Card>
              ))}
            </div>
          </Tab>
        </Tabs>
      </Modal.Body>

      <Modal.Footer className="d-flex justify-content-between">
        <Button variant="secondary" size="sm" onClick={onHide}>Cancel</Button>
        <div className="d-flex gap-2">
          <Button variant="outline-primary" size="sm" onClick={() => handleSave(false)} disabled={saving}>
            {saving ? <Spinner size="sm" animation="border" /> : 'Save Template'}
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleSave(true)} disabled={saving}>
            {saving ? <Spinner size="sm" animation="border" /> : 'Save & Create Report'}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
