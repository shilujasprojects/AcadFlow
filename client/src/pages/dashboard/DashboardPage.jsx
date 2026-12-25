import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Row, Col, Card, Button, Spinner, Badge } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { documentAPI, referenceAPI, templateAPI } from '../../services/api';
import {
  FileSpreadsheet,
  FileText,
  Plus,
  Sparkles,
  LayoutTemplate,
  Bookmark,
  ArrowRight,
  Edit3,
  FileSearch,
  Layers,
} from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [references, setReferences] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [docRes, refRes, tplRes] = await Promise.all([
          documentAPI.getAll().catch(() => ({ data: [] })),
          referenceAPI.getAll().catch(() => ({ data: [] })),
          templateAPI.getAll().catch(() => ({ data: [] })),
        ]);
        setDocuments(docRes.data || []);
        setReferences(refRes.data || []);
        setTemplates(tplRes.data || []);
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const pageBasedReports = documents.filter(
    (d) => d.builderMode === 'page-based' || (Array.isArray(d.pages) && d.pages.length > 0)
  );
  const totalPagesBuilt = pageBasedReports.reduce((acc, d) => acc + (d.pages?.length || 0), 0);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-2 text-muted">Loading your academic workspace...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Welcome Banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3"
      >
        <div>
          <h2 className="fw-bold mb-1">Welcome back, {user?.name?.split(' ')[0] || 'Student'}</h2>
          <p className="text-muted mb-0">
            {user?.department ? `${user.department} • ` : ''}
            {user?.institution || 'Academic Documentation Workspace'}
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Button as={Link} to="/documents?create=academic" variant="primary" className="fw-medium rounded-pill px-3 d-flex align-items-center gap-2">
            <Plus size={18} /> New Academic Report
          </Button>
          <Button as={Link} to="/templates" variant="outline-secondary" className="fw-medium rounded-pill px-3 d-flex align-items-center gap-2">
            <LayoutTemplate size={18} /> Templates
          </Button>
        </div>
      </motion.div>

      {/* Live Portal Stat Cards */}
      <Row className="g-3 mb-4">
        {[
          {
            label: 'Academic Reports',
            value: documents.length,
            sub: `${pageBasedReports.length} Page-Based`,
            icon: FileSpreadsheet,
            cardClass: 'bg-primary text-white',
            labelClass: 'text-white-50',
            iconWrap: 'bg-white bg-opacity-25',
          },
          {
            label: 'A4 Pages Built',
            value: totalPagesBuilt,
            sub: 'Independent containers',
            icon: Layers,
            cardClass: '',
            labelClass: 'text-muted',
            iconWrap: 'bg-success-subtle text-success',
          },
          {
            label: 'Available Templates',
            value: templates.length,
            sub: 'General, Dept & Custom',
            icon: LayoutTemplate,
            cardClass: '',
            labelClass: 'text-muted',
            iconWrap: 'bg-info-subtle text-info',
          },
          {
            label: 'Saved Citations',
            value: references.length,
            sub: 'IEEE / APA / MLA',
            icon: Bookmark,
            cardClass: '',
            labelClass: 'text-muted',
            iconWrap: 'bg-warning-subtle text-warning',
          },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <Col xs={12} sm={6} lg={3} key={stat.label}>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="h-100"
              >
                <Card className={`acadflow-card border-0 p-3 h-100 ${stat.cardClass}`}>
                  <Card.Body className="d-flex align-items-center justify-content-between">
                    <div>
                      <p className={`${stat.labelClass} mb-1 fw-medium small`}>{stat.label}</p>
                      <h3 className="fw-bold mb-0">{stat.value}</h3>
                      <span className={`${stat.labelClass} small`} style={{ fontSize: '11px' }}>{stat.sub}</span>
                    </div>
                    <div className={`p-3 rounded-circle ${stat.iconWrap}`}>
                      <Icon size={26} />
                    </div>
                  </Card.Body>
                </Card>
              </motion.div>
            </Col>
          );
        })}
      </Row>

      {/* Main Content: Recent Academic Reports + Quick Tools */}
      <Row className="g-4">
        <Col lg={8}>
          <Card className="acadflow-card border-0 p-3 mb-4">
            <Card.Header className="bg-transparent border-0 d-flex justify-content-between align-items-center px-0 pb-3">
              <h5 className="fw-bold mb-0 d-flex align-items-center gap-2">
                <FileText size={20} className="text-primary" /> Your Recent Academic Documents
              </h5>
              <Link to="/documents" className="small fw-semibold text-primary text-decoration-none">
                View All ({documents.length})
              </Link>
            </Card.Header>
            <Card.Body className="px-0 pt-0">
              {documents.length === 0 ? (
                <div className="text-center py-5 bg-body-tertiary rounded-3">
                  <FileSpreadsheet size={48} className="text-muted mb-3 opacity-50" />
                  <h5>No academic documents yet</h5>
                  <p className="text-muted small">Pick a flexible template or start with a Title Page to build your A4 report.</p>
                  <Button as={Link} to="/documents?create=academic" variant="primary" size="sm" className="rounded-pill px-3 mt-2">
                    Create First Academic Report
                  </Button>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {documents.slice(0, 5).map((doc, idx) => {
                    const isPageBased = doc.builderMode === 'page-based' || (Array.isArray(doc.pages) && doc.pages.length > 0);
                    return (
                      <motion.div
                        key={doc._id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25, delay: idx * 0.05 }}
                        className="p-3 border rounded-3 bg-body"
                      >
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <h6 className="fw-bold mb-1">
                              <Link to={`/documents/${doc._id}/edit`} className="text-body text-decoration-none">
                                {doc.title}
                              </Link>
                            </h6>
                            <p className="text-muted small mb-0">
                              {isPageBased ? `${doc.pages?.length || 0} A4 Pages` : `${doc.sections?.length || 0} Sections`} • Updated {new Date(doc.updatedAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="d-flex gap-1">
                            <Badge bg="secondary" className="rounded-pill text-capitalize">{doc.type}</Badge>
                            {isPageBased && <Badge bg="primary-subtle" text="primary" className="rounded-pill">Page Studio</Badge>}
                          </div>
                        </div>

                        <div className="d-flex justify-content-end pt-2 border-top">
                          <Button
                            as={Link}
                            to={`/documents/${doc._id}/edit`}
                            variant="outline-primary"
                            size="sm"
                            className="rounded-pill px-3 py-1 d-flex align-items-center gap-1"
                          >
                            <Edit3 size={14} /> Open in Studio <ArrowRight size={13} />
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        {/* Quick Tools & Portal Shortcuts */}
        <Col lg={4}>
          <Card className="acadflow-card border-0 p-3 mb-4">
            <Card.Header className="bg-transparent border-0 px-0 pb-2">
              <h5 className="fw-bold mb-0">Quick Portal Tools</h5>
            </Card.Header>
            <Card.Body className="px-0 pt-0 d-flex flex-column gap-3">
              <Link to="/documents?create=academic" className="p-3 border rounded-3 text-decoration-none text-body bg-body d-flex align-items-center gap-3">
                <div className="p-2 bg-primary-subtle text-primary rounded-3">
                  <FileText size={22} />
                </div>
                <div>
                  <h6 className="fw-bold mb-0">Page-Based Report Builder</h6>
                  <span className="small text-muted">Build A4 pages, chapters, figures & tables</span>
                </div>
              </Link>

              <Link to="/templates" className="p-3 border rounded-3 text-decoration-none text-body bg-body d-flex align-items-center gap-3">
                <div className="p-2 bg-info-subtle text-info rounded-3">
                  <FileSearch size={22} />
                </div>
                <div>
                  <h6 className="fw-bold mb-0">Templates & Sample Analyzer</h6>
                  <span className="small text-muted">Browse formats or upload a PDF/DOCX sample</span>
                </div>
              </Link>

              <Link to="/ai-assistant" className="p-3 border rounded-3 text-decoration-none text-body bg-body d-flex align-items-center gap-3">
                <div className="p-2 bg-warning-subtle text-warning rounded-3">
                  <Sparkles size={22} />
                </div>
                <div>
                  <h6 className="fw-bold mb-0">Gemini AI Report Writer</h6>
                  <span className="small text-muted">Generate topic briefs & insert into pages</span>
                </div>
              </Link>

              <Link to="/references" className="p-3 border rounded-3 text-decoration-none text-body bg-body d-flex align-items-center gap-3">
                <div className="p-2 bg-success-subtle text-success rounded-3">
                  <Bookmark size={22} />
                </div>
                <div>
                  <h6 className="fw-bold mb-0">Citation Manager</h6>
                  <span className="small text-muted">Auto-format in IEEE, APA, MLA & Chicago</span>
                </div>
              </Link>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
