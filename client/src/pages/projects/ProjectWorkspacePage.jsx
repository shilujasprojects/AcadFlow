import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Form,
  Button,
  Tabs,
  Tab,
  Row,
  Col,
  Spinner,
  Badge,
  Modal,
  ListGroup,
} from 'react-bootstrap';
import { projectAPI, documentAPI } from '../../services/api';
import { useAutoSave } from '../../hooks/useAutoSave';
import {
  Zap,
  History,
  MessageSquare,
  ArrowLeft,
  CheckCircle,
  Plus,
  Trash2,
  RotateCcw,
  FileText,
} from 'lucide-react';
import CreateAcademicReportModal from '../../components/academic/CreateAcademicReportModal';

export default function ProjectWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [academicData, setAcademicData] = useState({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Version History Modal State (Task 3.6)
  const [showVersionModal, setShowVersionModal] = useState(false);
  const [versionLabel, setVersionLabel] = useState('');
  const [savingVersion, setSavingVersion] = useState(false);

  // Supervisor Comments Modal & State (Task 3.7)
  const [showCommentModal, setShowCommentModal] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentSection, setCommentSection] = useState('Abstract');
  const [showAcademicBuilderModal, setShowAcademicBuilderModal] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await projectAPI.getOne(id);
      setProject(res.data);
      setAcademicData(res.data.academicData || {});
    } catch (err) {
      console.error('Error fetching project:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  // Save handler for auto-save hook
  const handleSaveData = useCallback(async (dataToSave) => {
    if (!id) return;
    await projectAPI.update(id, { academicData: dataToSave });
  }, [id]);

  const { isSaving, lastSaved } = useAutoSave(academicData, handleSaveData, 2000);

  const handleFieldChange = (field, value) => {
    setAcademicData((prev) => ({ ...prev, [field]: value }));
  };

  // Team Member management
  const handleTeamMemberChange = (index, field, value) => {
    const updated = [...(academicData.teamMembers || [])];
    updated[index] = { ...updated[index], [field]: value };
    setAcademicData((prev) => ({ ...prev, teamMembers: updated }));
  };

  const addTeamMember = () => {
    const updated = [...(academicData.teamMembers || []), { name: '', registerNumber: '', role: '' }];
    setAcademicData((prev) => ({ ...prev, teamMembers: updated }));
  };

  const removeTeamMember = (index) => {
    const updated = (academicData.teamMembers || []).filter((_, i) => i !== index);
    setAcademicData((prev) => ({ ...prev, teamMembers: updated }));
  };

  // TASK 3.1: Generate All Documents
  const handleGenerateAll = async () => {
    setGenerating(true);
    try {
      await projectAPI.update(id, { academicData });
      await documentAPI.generateAll(id);
      alert('Report, Presentation, and Poster generated successfully!');
      navigate(`/documents?project=${id}`);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to generate all documents.');
    } finally {
      setGenerating(false);
    }
  };

  // TASK 3.6: Version History & Restore
  const handleCreateVersion = async (e) => {
    e.preventDefault();
    if (!versionLabel.trim()) return;
    setSavingVersion(true);
    try {
      await projectAPI.addVersion(id, versionLabel);
      await fetchProject();
      setVersionLabel('');
      alert('Version snapshot saved!');
    } catch (err) {
      console.error(err);
    } finally {
      setSavingVersion(false);
    }
  };

  const handleRestoreVersion = async (versionId) => {
    if (!window.confirm('Restore this version? Current data will be replaced.')) return;
    try {
      const res = await projectAPI.restoreVersion(id, versionId);
      setProject(res.data);
      setAcademicData(res.data.academicData || {});
      alert('Project data restored to version snapshot!');
    } catch (err) {
      console.error(err);
      alert('Failed to restore version snapshot.');
    }
  };

  // TASK 3.7: Supervisor Review & Comments
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    try {
      const res = await projectAPI.addComment(id, {
        section: commentSection,
        text: commentText,
        type: 'comment',
      });
      setProject(res.data);
      setCommentText('');
      alert('Comment added for review.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleStatusChange = async (status) => {
    try {
      const res = await projectAPI.updateStatus(id, status);
      setProject(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  return (
    <div>
      {/* Header Bar */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3 gap-2">
        <div className="d-flex align-items-center gap-3">
          <Button variant="outline-secondary" size="sm" onClick={() => navigate('/projects')}>
            <ArrowLeft size={16} />
          </Button>
          <div>
            <h3 className="fw-bold mb-0">{project?.title}</h3>
            <span className="text-muted small">
              Single Source Academic Dataset • Status:{' '}
              <Badge bg={project?.status === 'completed' ? 'success' : 'primary'}>
                {project?.status || 'draft'}
              </Badge>
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <span className="small text-muted me-2">
            {isSaving ? (
              <span className="text-primary fw-medium"><Spinner animation="border" size="sm" /> Auto-saving...</span>
            ) : lastSaved ? (
              <span className="text-success"><CheckCircle size={14} /> Saved {lastSaved.toLocaleTimeString()}</span>
            ) : null}
          </span>

          <Button variant="outline-secondary" size="sm" onClick={() => setShowVersionModal(true)}>
            <History size={16} className="me-1" /> Versions ({project?.versions?.length || 0})
          </Button>

          <Button variant="outline-primary" size="sm" onClick={() => setShowCommentModal(true)}>
            <MessageSquare size={16} className="me-1" /> Review ({project?.comments?.length || 0})
          </Button>

          {/* TASK 3.1: Generate All Button */}
          <Button
            variant="success"
            size="sm"
            className="fw-bold px-3 rounded-pill d-flex align-items-center gap-1"
            onClick={handleGenerateAll}
            disabled={generating}
          >
            {generating ? <Spinner animation="border" size="sm" /> : <><Zap size={16} /> Generate All Outputs</>}
          </Button>

          <Button
            variant="primary"
            size="sm"
            className="fw-bold px-3 rounded-pill d-flex align-items-center gap-1"
            onClick={() => setShowAcademicBuilderModal(true)}
          >
            <FileText size={16} /> Academic Report Builder
          </Button>
        </div>
      </div>

      {/* Main Tabbed Academic Form */}
      <Card className="acadflow-card border-0 p-3 shadow-sm">
        <Card.Body>
          <Tabs defaultActiveKey="basic" id="workspace-tabs" className="mb-4">
            {/* Tab 1: Basic & Meta Details */}
            <Tab eventKey="basic" title="1. Basic & Team Details">
              <Row className="g-3">
                <Col md={6}>
                  <Form.Group controlId="projectTitle">
                    <Form.Label className="fw-semibold">Project Title</Form.Label>
                    <Form.Control
                      type="text"
                      value={academicData.projectTitle || ''}
                      onChange={(e) => handleFieldChange('projectTitle', e.target.value)}
                      placeholder="Full Project Title"
                    />
                  </Form.Group>
                </Col>

                <Col md={6}>
                  <Form.Group controlId="studentName">
                    <Form.Label className="fw-semibold">Lead Student Name</Form.Label>
                    <Form.Control
                      type="text"
                      value={academicData.studentName || ''}
                      onChange={(e) => handleFieldChange('studentName', e.target.value)}
                      placeholder="Full Name"
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group controlId="registerNumber">
                    <Form.Label className="fw-semibold">Register / Roll Number</Form.Label>
                    <Form.Control
                      type="text"
                      value={academicData.registerNumber || ''}
                      onChange={(e) => handleFieldChange('registerNumber', e.target.value)}
                      placeholder="e.g. 21CS042"
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group controlId="institution">
                    <Form.Label className="fw-semibold">Institution / University</Form.Label>
                    <Form.Control
                      type="text"
                      value={academicData.institution || ''}
                      onChange={(e) => handleFieldChange('institution', e.target.value)}
                      placeholder="University Name"
                    />
                  </Form.Group>
                </Col>

                <Col md={4}>
                  <Form.Group controlId="guide">
                    <Form.Label className="fw-semibold">Project Guide / Supervisor</Form.Label>
                    <Form.Control
                      type="text"
                      value={academicData.guide || ''}
                      onChange={(e) => handleFieldChange('guide', e.target.value)}
                      placeholder="Prof. Name"
                    />
                  </Form.Group>
                </Col>
              </Row>

              <hr className="my-4" />

              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0">Team Members</h6>
                <Button variant="outline-primary" size="sm" onClick={addTeamMember}>
                  <Plus size={16} /> Add Team Member
                </Button>
              </div>

              {(academicData.teamMembers || []).map((m, idx) => (
                <Row key={idx} className="g-2 mb-2 align-items-center">
                  <Col md={4}>
                    <Form.Control
                      type="text"
                      placeholder="Member Name"
                      value={m.name}
                      onChange={(e) => handleTeamMemberChange(idx, 'name', e.target.value)}
                    />
                  </Col>
                  <Col md={4}>
                    <Form.Control
                      type="text"
                      placeholder="Register Number"
                      value={m.registerNumber}
                      onChange={(e) => handleTeamMemberChange(idx, 'registerNumber', e.target.value)}
                    />
                  </Col>
                  <Col md={3}>
                    <Form.Control
                      type="text"
                      placeholder="Role (e.g. Backend)"
                      value={m.role}
                      onChange={(e) => handleTeamMemberChange(idx, 'role', e.target.value)}
                    />
                  </Col>
                  <Col md={1}>
                    <Button variant="outline-danger" size="sm" onClick={() => removeTeamMember(idx)}>
                      <Trash2 size={16} />
                    </Button>
                  </Col>
                </Row>
              ))}
            </Tab>

            {/* Tab 2: Abstract & Objectives */}
            <Tab eventKey="abstract" title="2. Abstract & Objectives">
              <Form.Group className="mb-3" controlId="abstract">
                <Form.Label className="fw-semibold">Executive Abstract</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={5}
                  value={academicData.abstract || ''}
                  onChange={(e) => handleFieldChange('abstract', e.target.value)}
                  placeholder="Comprehensive summary of project domain, methodology, and outcome..."
                />
              </Form.Group>

              <Form.Group className="mb-3" controlId="problemStatement">
                <Form.Label className="fw-semibold">Problem Statement</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={academicData.problemStatement || ''}
                  onChange={(e) => handleFieldChange('problemStatement', e.target.value)}
                  placeholder="Current challenges and research gap..."
                />
              </Form.Group>

              <Form.Group className="mb-3" controlId="objectives">
                <Form.Label className="fw-semibold">Project Objectives</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={academicData.objectives || ''}
                  onChange={(e) => handleFieldChange('objectives', e.target.value)}
                  placeholder="Key milestones and goals..."
                />
              </Form.Group>
            </Tab>

            {/* Tab 3: Literature & System Design */}
            <Tab eventKey="system" title="3. System Architecture & Modules">
              <Form.Group className="mb-3" controlId="proposedSystem">
                <Form.Label className="fw-semibold">Proposed System Architecture</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={academicData.proposedSystem || ''}
                  onChange={(e) => handleFieldChange('proposedSystem', e.target.value)}
                  placeholder="Describe your novel architectural design..."
                />
              </Form.Group>

              <Form.Group className="mb-3" controlId="modules">
                <Form.Label className="fw-semibold">Module Breakdown</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={academicData.modules || ''}
                  onChange={(e) => handleFieldChange('modules', e.target.value)}
                  placeholder="Module 1: Data Preprocessing, Module 2: Model Training..."
                />
              </Form.Group>

              <Form.Group className="mb-3" controlId="technologies">
                <Form.Label className="fw-semibold">Technology Stack & Tools</Form.Label>
                <Form.Control
                  type="text"
                  value={academicData.technologies || ''}
                  onChange={(e) => handleFieldChange('technologies', e.target.value)}
                  placeholder="React, Node.js, Python, OpenCV, MongoDB..."
                />
              </Form.Group>
            </Tab>

            {/* Tab 4: Results & Conclusion */}
            <Tab eventKey="results" title="4. Results & Conclusion">
              <Form.Group className="mb-3" controlId="results">
                <Form.Label className="fw-semibold">Experimental Results & Findings</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={academicData.results || ''}
                  onChange={(e) => handleFieldChange('results', e.target.value)}
                  placeholder="Performance metrics, accuracy figures, and key outputs..."
                />
              </Form.Group>

              <Form.Group className="mb-3" controlId="conclusion">
                <Form.Label className="fw-semibold">Conclusion & Future Scope</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={academicData.conclusion || ''}
                  onChange={(e) => handleFieldChange('conclusion', e.target.value)}
                  placeholder="Concluding remarks and potential future enhancements..."
                />
              </Form.Group>
            </Tab>
          </Tabs>
        </Card.Body>
      </Card>

      {/* TASK 3.6: Version History Modal */}
      <Modal show={showVersionModal} onHide={() => setShowVersionModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Project Version History & Snapshots</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleCreateVersion} className="mb-4 p-3 bg-body-tertiary rounded-3">
            <h6>Create Version Snapshot</h6>
            <div className="input-group">
              <Form.Control
                type="text"
                placeholder="Version label (e.g. Draft 1 before guide review)"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" disabled={savingVersion}>
                {savingVersion ? <Spinner animation="border" size="sm" /> : 'Save Snapshot'}
              </Button>
            </div>
          </Form>

          <h6 className="fw-bold mb-2">Saved Snapshots</h6>
          {(!project?.versions || project.versions.length === 0) ? (
            <p className="text-muted small">No version snapshots created yet.</p>
          ) : (
            <ListGroup variant="flush">
              {project.versions.map((v, i) => (
                <ListGroup.Item key={i} className="d-flex justify-content-between align-items-center">
                  <div>
                    <strong className="d-block">v{v.version || i + 1}: {v.label}</strong>
                    <span className="small text-muted">{new Date(v.createdAt).toLocaleString()}</span>
                  </div>
                  <Button
                    variant="outline-warning"
                    size="sm"
                    className="d-flex align-items-center gap-1"
                    onClick={() => handleRestoreVersion(v._id || i)}
                  >
                    <RotateCcw size={14} /> Restore
                  </Button>
                </ListGroup.Item>
              ))}
            </ListGroup>
          )}
        </Modal.Body>
      </Modal>

      {/* TASK 3.7: Supervisor Review & Comments Modal */}
      <Modal show={showCommentModal} onHide={() => setShowCommentModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Supervisor Review Mode & Comments</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between mb-3 p-3 bg-body-tertiary rounded-3 gap-2">
            <span className="fw-semibold">Project Review Status:</span>
            <div className="d-flex flex-wrap gap-2">
              {['draft', 'in-review', 'approved', 'needs-revision'].map((st) => (
                <Button
                  key={st}
                  variant={project?.status === st ? 'primary' : 'outline-secondary'}
                  size="sm"
                  className="text-capitalize"
                  onClick={() => handleStatusChange(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
          </div>

          <Form onSubmit={handleAddComment} className="mb-4">
            <Form.Group className="mb-2">
              <Form.Label className="fw-medium">Select Section</Form.Label>
              <Form.Select value={commentSection} onChange={(e) => setCommentSection(e.target.value)}>
                <option value="Abstract">Abstract</option>
                <option value="Problem Statement">Problem Statement</option>
                <option value="Methodology">Methodology</option>
                <option value="Results">Results</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label className="fw-medium">Guide Comment / Revision Suggestion</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Enter feedback or requested correction..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                required
              />
            </Form.Group>

            <Button type="submit" variant="primary" size="sm" className="px-4 rounded-pill">
              Post Comment
            </Button>
          </Form>

          <h6 className="fw-bold mb-2">Review Feed</h6>
          {(!project?.comments || project.comments.length === 0) ? (
            <p className="text-muted small">No supervisor feedback posted yet.</p>
          ) : (
            <div className="d-flex flex-column gap-2">
              {project.comments.map((c, i) => (
                <div key={i} className="p-3 border rounded bg-body">
                  <div className="d-flex justify-content-between small text-muted mb-1">
                    <strong>{c.userName || 'Supervisor'} • [{c.section}]</strong>
                    <span>{new Date(c.createdAt).toLocaleDateString()}</span>
                  </div>
                  <p className="mb-0">{c.text}</p>
                </div>
              ))}
            </div>
          )}
        </Modal.Body>
      </Modal>

      <CreateAcademicReportModal
        show={showAcademicBuilderModal}
        onHide={() => setShowAcademicBuilderModal(false)}
        defaultProjectId={id}
      />
    </div>
  );
}
