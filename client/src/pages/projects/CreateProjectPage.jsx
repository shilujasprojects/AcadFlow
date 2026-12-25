import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, Form, Button, Alert, Spinner, Container, Row, Col } from 'react-bootstrap';
import { projectAPI, templateAPI } from '../../services/api';
import { FolderPlus, ArrowLeft, LayoutTemplate } from 'lucide-react';

export default function CreateProjectPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const templateIdFromQuery = searchParams.get('template');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState(templateIdFromQuery || '');
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const res = await templateAPI.getAll();
        setTemplates(res.data || []);
      } catch (err) {
        console.error('Error fetching templates:', err);
      }
    };
    fetchTemplates();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setError('');

    try {
      const res = await projectAPI.create({
        title,
        description,
        templateId: selectedTemplate || undefined,
      });
      navigate(`/projects/${res.data._id}`);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to create project.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-4" style={{ maxWidth: '720px' }}>
      <Button variant="link" onClick={() => navigate('/projects')} className="text-decoration-none p-0 mb-3 text-muted">
        <ArrowLeft size={16} className="me-1" /> Back to Projects
      </Button>

      <Card className="acadflow-card p-4 border-0 shadow">
        <Card.Body>
          <div className="d-flex align-items-center gap-3 mb-4">
            <div className="p-3 bg-primary-subtle text-primary rounded-circle">
              <FolderPlus size={28} />
            </div>
            <div>
              <h4 className="fw-bold mb-1">Create New Academic Project</h4>
              <p className="text-muted mb-0">Enter your project title to get started with single-source data creation.</p>
            </div>
          </div>

          {error && <Alert variant="danger">{error}</Alert>}

          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="projectTitle">
              <Form.Label className="fw-semibold">Project Title <span className="text-danger">*</span></Form.Label>
              <Form.Control
                type="text"
                placeholder="e.g. AI-Based Crop Disease Detection System"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                size="lg"
              />
            </Form.Group>

            <Form.Group className="mb-4" controlId="projectDesc">
              <Form.Label className="fw-semibold">Brief Description / Objective</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                placeholder="Brief summary of what this project aims to accomplish..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Form.Group>

            <Form.Group className="mb-4" controlId="projectTemplate">
              <Form.Label className="fw-semibold d-flex align-items-center gap-2">
                <LayoutTemplate size={16} /> Choose Academic Template (Optional)
              </Form.Label>
              <Form.Select
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
              >
                <option value="">Standard Academic Template (Default)</option>
                {templates.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name} ({t.category || t.academicLevel})
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <div className="d-flex justify-content-end gap-2">
              <Button variant="outline-secondary" onClick={() => navigate('/projects')}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" className="fw-bold px-4 rounded-pill" disabled={loading}>
                {loading ? <Spinner animation="border" size="sm" /> : 'Create Workspace'}
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
}
