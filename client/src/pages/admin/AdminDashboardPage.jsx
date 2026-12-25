import React, { useEffect, useState } from 'react';
import { Row, Col, Card, Spinner } from 'react-bootstrap';
import { adminAPI } from '../../services/api';
import { Users, LayoutTemplate, FolderKanban, FileSpreadsheet } from 'lucide-react';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await adminAPI.getStats();
        setStats(res.data);
      } catch (err) {
        console.error('Admin stats error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="text-center py-5">
        <Spinner animation="border" variant="primary" />
      </div>
    );
  }

  return (
    <div>
      <h3 className="fw-bold mb-4">Admin Dashboard & Metrics</h3>

      <Row className="g-4 mb-4">
        <Col sm={6} lg={3}>
          <Card className="acadflow-card border-0 p-3 bg-primary text-white">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <p className="mb-0 text-white-50">Total Users</p>
                <h3 className="fw-bold mb-0">{stats?.totalUsers || 0}</h3>
              </div>
              <Users size={32} />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="acadflow-card border-0 p-3 bg-success text-white">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <p className="mb-0 text-white-50">Total Projects</p>
                <h3 className="fw-bold mb-0">{stats?.totalProjects || 0}</h3>
              </div>
              <FolderKanban size={32} />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="acadflow-card border-0 p-3 bg-info text-white">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <p className="mb-0 text-white-50">Generated Documents</p>
                <h3 className="fw-bold mb-0">{stats?.totalDocuments || 0}</h3>
              </div>
              <FileSpreadsheet size={32} />
            </div>
          </Card>
        </Col>

        <Col sm={6} lg={3}>
          <Card className="acadflow-card border-0 p-3 bg-warning text-dark">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <p className="mb-0 text-dark-50">Academic Templates</p>
                <h3 className="fw-bold mb-0">{stats?.totalTemplates || 0}</h3>
              </div>
              <LayoutTemplate size={32} />
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
