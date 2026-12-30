import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Row, Col, Card, Button, Badge, Spinner } from 'react-bootstrap';
import { documentAPI } from '../../services/api';
import {
  FileSpreadsheet,
  FileText,
  Presentation,
  Layout,
  Download,
  Edit,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';
import CreateAcademicReportModal from '../../components/academic/CreateAcademicReportModal';

export default function DocumentsPage() {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('project');
  const openCreateParam = searchParams.get('create') === 'academic';

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportingId, setExportingId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(openCreateParam);

  const fetchDocuments = useCallback(async () => {
    try {
      const res = await documentAPI.getAll(projectId || undefined);
      setDocuments(res.data || []);
    } catch (err) {
      console.error('Error fetching documents:', err);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleExport = async (docId, format, docTitle) => {
    setExportingId(`${docId}-${format}`);
    try {
      const res = await documentAPI.export(docId, format);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${docTitle || 'AcadFlow_Document'}.${format}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export failed:', err);
      alert('Export failed. Please check document content.');
    } finally {
      setExportingId(null);
    }
  };

  const getDocIcon = (type) => {
    if (type === 'presentation') return <Presentation size={24} className="text-warning" />;
    if (type === 'poster') return <Layout size={24} className="text-info" />;
    return <FileText size={24} className="text-primary" />;
  };

  const handleDeleteDoc = async (docId) => {
    if (!window.confirm('Delete this document permanently?')) return;
    try {
      await documentAPI.delete(docId);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (err) {
      console.error(err);
      alert('Failed to delete document.');
    }
  };

  return (
    <div>
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold mb-1">Academic Documents</h2>
          <p className="text-muted mb-0">Build page-based Academic Reports or export Reports (DOCX/PDF), Presentations (PPTX), and Posters</p>
        </div>
        <Button
          variant="primary"
          className="fw-medium rounded-pill px-4 d-flex align-items-center gap-2"
          onClick={() => setShowCreateModal(true)}
        >
          <Plus size={18} /> New Academic Report
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="primary" />
        </div>
      ) : documents.length === 0 ? (
        <Card className="acadflow-card border-0 p-5 text-center">
          <FileSpreadsheet size={48} className="mx-auto text-muted mb-3 opacity-50" />
          <h5>No generated documents yet</h5>
          <p className="text-muted small mb-3">Create a page-based Academic Report directly or generate outputs from your Project Workspace.</p>
          <div className="d-flex gap-2 justify-content-center">
            <Button variant="primary" size="sm" className="rounded-pill px-3" onClick={() => setShowCreateModal(true)}>
              <Plus size={15} className="me-1" /> New Academic Report
            </Button>
            <Button as={Link} to="/projects" variant="outline-secondary" size="sm" className="rounded-pill px-3">
              View Projects
            </Button>
          </div>
        </Card>
      ) : (
        <Row className="g-4">
          {documents.map((doc) => {
            const isPageBased = doc.builderMode === 'page-based' || (Array.isArray(doc.pages) && doc.pages.length > 0);
            return (
            <Col md={6} lg={4} key={doc._id}>
              <Card className="acadflow-card h-100 border-0 p-3 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div className="d-flex align-items-center gap-2">
                      {getDocIcon(doc.type)}
                      <Badge bg="secondary" className="text-capitalize rounded-pill px-3">
                        {doc.type}
                      </Badge>
                      {isPageBased && (
                        <Badge bg="primary-subtle" text="primary" className="rounded-pill">
                          Page Builder
                        </Badge>
                      )}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      {doc.needsSync && (
                        <Badge bg="warning" text="dark" className="rounded-pill">
                          <RefreshCw size={12} className="me-1" /> Needs Sync
                        </Badge>
                      )}
                      <Button variant="link" size="sm" className="text-danger p-0" onClick={() => handleDeleteDoc(doc._id)} title="Delete document">
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>

                  <h5 className="fw-bold mb-2">{doc.title}</h5>
                  <p className="text-muted small mb-3">
                    Project: {doc.project?.title || 'Standalone Report'}
                    <br />
                    {isPageBased ? `Pages: ${doc.pages?.length || 0} (A4)` : `Sections: ${doc.sections?.length || 0}`}
                  </p>
                </div>

                <div>
                  <div className="border-top pt-3 mt-2 d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <Button
                      as={Link}
                      to={`/documents/${doc._id}/edit`}
                      variant="outline-primary"
                      size="sm"
                      className="rounded-pill px-3 d-flex align-items-center gap-1"
                    >
                      <Edit size={14} /> Edit & Preview
                    </Button>

                    <div className="d-flex flex-wrap gap-1">
                      {doc.type === 'presentation' ? (
                        <Button
                          variant="warning"
                          size="sm"
                          className="rounded-pill px-2"
                          onClick={() => handleExport(doc._id, 'pptx', doc.title)}
                          disabled={exportingId === `${doc._id}-pptx`}
                          title="Export PowerPoint PPTX"
                        >
                          <Download size={14} /> PPTX
                        </Button>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          className="rounded-pill px-2"
                          onClick={() => handleExport(doc._id, 'docx', doc.title)}
                          disabled={exportingId === `${doc._id}-docx`}
                          title="Export Word DOCX"
                        >
                          <Download size={14} /> DOCX
                        </Button>
                      )}

                      <Button
                        variant="secondary"
                        size="sm"
                        className="rounded-pill px-2"
                        onClick={() => handleExport(doc._id, 'pdf', doc.title)}
                        disabled={exportingId === `${doc._id}-pdf`}
                        title="Export PDF"
                      >
                        <Download size={14} /> PDF
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </Col>
            );
          })}
        </Row>
      )}

      <CreateAcademicReportModal
        show={showCreateModal}
        onHide={() => setShowCreateModal(false)}
        defaultProjectId={projectId || ''}
      />
    </div>
  );
}
