import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Row, Col, Card, Button, Form, Badge, Spinner, Modal, Alert } from 'react-bootstrap';
import { projectAPI, documentAPI } from '../../services/api';
import {
  FolderKanban,
  Plus,
  Zap,
  Search,
  Trash2,
  Edit,
  ExternalLink,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [generatingId, setGeneratingId] = useState(null);

  // Delete modal state
  const [deleteId, setDeleteId] = useState(null);

  const navigate = useNavigate();

  const fetchProjects = async () => {
    try {
      const res = await projectAPI.getAll();
      setProjects(res.data || []);
    } catch (err) {
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  // Task 3.1: Generate All Documents (Report, Presentation, Poster)
  const handleGenerateAll = async (projectId) => {
    setGeneratingId(projectId);
    try {
      await documentAPI.generateAll(projectId);
      alert('Report, Presentation, and Poster successfully generated!');
      navigate(`/documents?project=${projectId}`);
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || 'Failed to generate all documents.');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await projectAPI.delete(deleteId);
      setProjects((prev) => prev.filter((p) => p._id !== deleteId));
    } catch (err) {
      console.error(err);
    } finally {
      setDeleteId(null);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div>
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold mb-1">Academic Projects</h2>
          <p className="text-muted mb-0">Manage project datasets and sync generated outputs</p>
        </div>
        <Button as={Link} to="/projects/new" variant="primary" className="fw-medium rounded-pill px-4 d-flex align-items-center gap-2">
          <Plus size={18} /> Create Project
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <Card className="acadflow-card border-0 p-3 mb-4">
        <Row className="g-3 align-items-center">
          <Col md={6}>
            <div className="input-group">
              <span className="input-group-text bg-body-tertiary border-end-0">
                <Search size={18} className="text-muted" />
              </span>
              <Form.Control
                type="text"
                placeholder="Search projects by title or keywords..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="border-start-0"
              />
            </div>
          </Col>
          <Col md={6} className="d-flex flex-wrap justify-content-md-end gap-2">
            {['All', 'draft', 'in-progress', 'completed'].map((status) => (
              <Button
                key={status}
                variant={statusFilter === status ? 'primary' : 'outline-secondary'}
                size="sm"
                className="rounded-pill text-capitalize px-3"
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </Button>
            ))}
          </Col>
        </Row>
      </Card>

      {/* Projects Grid */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <Card className="acadflow-card border-0 p-5 text-center">
          <FolderKanban size={48} className="mx-auto text-muted mb-3 opacity-50" />
          <h5>No projects found</h5>
          <p className="text-muted small mb-3">Get started by creating your first academic project workspace.</p>
          <Button as={Link} to="/projects/new" variant="primary" size="sm" className="rounded-pill px-3 mx-auto">
            Create Project
          </Button>
        </Card>
      ) : (
        <Row className="g-4">
          {filteredProjects.map((project) => (
            <Col md={6} lg={4} key={project._id}>
              <Card className="acadflow-card h-100 border-0 p-3 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <Badge bg={project.status === 'completed' ? 'success' : 'primary'} className="rounded-pill">
                      {project.status || 'in-progress'}
                    </Badge>
                    <Button
                      variant="link"
                      size="sm"
                      className="text-danger p-0 border-0"
                      onClick={() => setDeleteId(project._id)}
                      title="Delete project"
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>

                  <h5 className="fw-bold mb-2">
                    <Link to={`/projects/${project._id}`} className="text-body text-decoration-none">
                      {project.title}
                    </Link>
                  </h5>

                  <p className="text-muted small line-clamp-2 mb-3">
                    {project.description || 'No description provided. Click to add academic project data.'}
                  </p>
                </div>

                <div>
                  <div className="border-top pt-3 mt-2 d-flex flex-column gap-2">
                    <div className="d-flex align-items-center justify-content-between">
                      <Button
                        as={Link}
                        to={`/projects/${project._id}`}
                        variant="outline-primary"
                        size="sm"
                        className="rounded-pill w-50 me-1 d-flex align-items-center justify-content-center gap-1"
                      >
                        <Edit size={14} /> Workspace
                      </Button>

                      {/* TASK 3.1: Generate All Button */}
                      <Button
                        variant="success"
                        size="sm"
                        className="rounded-pill w-50 ms-1 d-flex align-items-center justify-content-center gap-1 fw-medium"
                        onClick={() => handleGenerateAll(project._id)}
                        disabled={generatingId === project._id}
                      >
                        {generatingId === project._id ? (
                          <Spinner animation="border" size="sm" />
                        ) : (
                          <>
                            <Zap size={14} /> Generate All
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Delete Confirmation Modal */}
      <Modal show={!!deleteId} onHide={() => setDeleteId(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fw-bold fs-5">Confirm Project Deletion</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Are you sure you want to delete this project workspace? All associated document references will be removed.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>Delete Project</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
