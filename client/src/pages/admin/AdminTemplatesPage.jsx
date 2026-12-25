import React, { useEffect, useState } from 'react';
import { Card, Table, Button, Spinner, Badge } from 'react-bootstrap';
import { templateAPI } from '../../services/api';
import { Plus, Trash2, Edit3, FileSearch } from 'lucide-react';
import TemplateEditorModal from '../../components/academic/TemplateEditorModal';

export default function AdminTemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorState, setEditorState] = useState({ show: false, template: null, mode: 'create' });

  const fetchTemplates = async () => {
    try {
      const res = await templateAPI.getAll();
      setTemplates(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Deactivate this template?')) return;
    try {
      await templateAPI.delete(id);
      fetchTemplates();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <Spinner animation="border" className="d-block mx-auto my-5" />;

  return (
    <Card className="acadflow-card border-0 p-3">
      <Card.Body>
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
          <div>
            <h4 className="fw-bold mb-0">Flexible Academic Templates</h4>
            <span className="text-muted small">Manage general, departmental, and institutional templates</span>
          </div>
          <div className="d-flex gap-2">
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => setEditorState({ show: true, template: null, mode: 'analyze' })}
            >
              <FileSearch size={15} className="me-1" /> Analyze Sample (PDF/DOCX)
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEditorState({ show: true, template: null, mode: 'create' })}
            >
              <Plus size={16} className="me-1" /> Add Template
            </Button>
          </div>
        </div>

        <Table responsive hover className="align-middle">
          <thead>
            <tr>
              <th>Template Name</th>
              <th>Scope</th>
              <th>Department</th>
              <th>Report Type</th>
              <th>Pages</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {templates.map((t) => (
              <tr key={t._id}>
                <td>
                  <div className="fw-semibold">{t.name}</div>
                  {t.institution && <div className="small text-muted">{t.institution}</div>}
                </td>
                <td><Badge bg="secondary" className="text-capitalize">{t.templateScope || 'general'}</Badge></td>
                <td>{t.department || 'General'}</td>
                <td className="text-capitalize">{(t.reportType || t.documentType || '').replace(/_/g, ' ')}</td>
                <td>{t.pageBlueprint?.length || t.sections?.length || 0}</td>
                <td>
                  <div className="d-flex gap-2">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      onClick={() => setEditorState({ show: true, template: t, mode: 'edit' })}
                    >
                      <Edit3 size={14} /> Edit
                    </Button>
                    <Button variant="outline-danger" size="sm" onClick={() => handleDelete(t._id)}>
                      <Trash2 size={14} /> Deactivate
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>

        <TemplateEditorModal
          show={editorState.show}
          onHide={() => setEditorState({ show: false, template: null, mode: 'create' })}
          initialTemplate={editorState.template}
          mode={editorState.mode}
          onSaved={() => fetchTemplates()}
        />
      </Card.Body>
    </Card>
  );
}
