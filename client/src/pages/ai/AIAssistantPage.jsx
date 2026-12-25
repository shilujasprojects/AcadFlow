import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner } from 'react-bootstrap';
import { aiAPI, documentAPI } from '../../services/api';
import { uid } from '../../utils/academicDocEngine';
import { Check, Copy, ExternalLink, FilePlus2, Sparkles, Wand2 } from 'lucide-react';

const TOPIC_TASKS = new Set([
  'topicBrief',
  'abstract',
  'problemStatement',
  'objectives',
  'methodology',
  'literatureGap',
  'resultsDiscussion',
]);

const TEXT_TASKS = new Set(['grammar', 'expand', 'summarize']);

export default function AIAssistantPage() {
  const navigate = useNavigate();

  const [taskType, setTaskType] = useState('topicBrief');
  const [inputTopic, setInputTopic] = useState('');
  const [targetSection, setTargetSection] = useState('Chapter 1 – Introduction');
  const [lengthPref, setLengthPref] = useState('brief');
  const [inputText, setInputText] = useState('');
  const [department, setDepartment] = useState('General Engineering');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [meta, setMeta] = useState(null); // { source, model, fallbackReason }
  const [copied, setCopied] = useState(false);

  // Direct insertion into Page-Based Academic Report
  const [reports, setReports] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedPageId, setSelectedPageId] = useState('');
  const [inserting, setInserting] = useState(false);
  const [insertStatus, setInsertStatus] = useState('');

  useEffect(() => {
    documentAPI
      .getAll()
      .then((res) => {
        const pageBased = (res.data || []).filter(
          (d) => d.builderMode === 'page-based' || (Array.isArray(d.pages) && d.pages.length > 0)
        );
        setReports(pageBased);
        if (pageBased.length > 0) {
          setSelectedDocId(pageBased[0]._id);
          const firstWritable = (pageBased[0].pages || []).find((p) =>
            ['abstract', 'acknowledgement', 'chapter', 'summary', 'custom'].includes(p.pageType)
          );
          if (firstWritable) setSelectedPageId(firstWritable.id);
        }
      })
      .catch(() => {});
  }, []);

  const selectedDoc = useMemo(
    () => reports.find((r) => r._id === selectedDocId) || null,
    [reports, selectedDocId]
  );

  const writablePages = useMemo(
    () =>
      (selectedDoc?.pages || []).filter((p) =>
        ['abstract', 'acknowledgement', 'chapter', 'summary', 'custom'].includes(p.pageType)
      ),
    [selectedDoc]
  );

  useEffect(() => {
    if (writablePages.length > 0 && !writablePages.some((p) => p.id === selectedPageId)) {
      setSelectedPageId(writablePages[0].id);
    }
  }, [writablePages, selectedPageId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult('');
    setMeta(null);
    setInsertStatus('');

    try {
      const res = await aiAPI.suggest({
        type: taskType,
        context: {
          topic: inputTopic,
          projectTitle: inputTopic,
          targetSection,
          length: lengthPref,
          text: inputText,
          department,
        },
      });
      setResult(res.data?.suggestion || '');
      setMeta({
        source: res.data?.source || 'gemini',
        model: res.data?.model || 'gemini-2.5-flash',
        fallbackReason: res.data?.fallbackReason || '',
      });
    } catch (err) {
      console.error('AI Suggestion error:', err);
      setResult('Failed to generate AI suggestion. Please check the server connection.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInsertIntoReport = async () => {
    if (!selectedDoc || !selectedPageId || !result.trim()) return;
    setInserting(true);
    setInsertStatus('');
    try {
      const updatedPages = (selectedDoc.pages || []).map((p) => {
        if (p.id !== selectedPageId) return p;
        const d = p.data || {};
        if (p.pageType === 'abstract' || p.pageType === 'acknowledgement') {
          const existing = (d.content || '').trim();
          return {
            ...p,
            data: {
              ...d,
              content: existing ? `${existing}\n\n${result.trim()}` : result.trim(),
            },
          };
        }
        const blocks = Array.isArray(d.blocks) ? [...d.blocks] : [];
        blocks.push({
          id: uid('blk'),
          type: 'paragraph',
          content: result.trim(),
          bold: false,
          italic: false,
          align: 'justify',
        });
        return { ...p, data: { ...d, blocks } };
      });

      const res = await documentAPI.update(selectedDoc._id, {
        pages: updatedPages,
        builderMode: 'page-based',
      });
      setReports((prev) => prev.map((r) => (r._id === selectedDoc._id ? res.data : r)));
      setInsertStatus('Inserted into the selected report page successfully.');
    } catch (err) {
      setInsertStatus(err.response?.data?.message || 'Failed to insert into report page.');
    } finally {
      setInserting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1080px' }} className="mx-auto">
      <div className="text-center mb-4">
        <Badge bg="primary-subtle" text="primary" className="rounded-pill px-3 py-2 fs-6 mb-2">
          <Sparkles size={16} className="me-1" /> Gemini Academic Report Assistant
        </Badge>
        <h2 className="fw-bold">AI Academic Report Writer</h2>
        <p className="text-muted">
          Enter any topic to generate a brief academic explanation tailored for your report, then copy or insert it straight into a report page.
        </p>
      </div>

      <Row className="g-4">
        <Col lg={5}>
          <Card className="acadflow-card border-0 p-4 h-100">
            <h5 className="fw-bold mb-3 d-flex align-items-center gap-2">
              <Wand2 size={20} className="text-primary" /> Topic & Task Inputs
            </h5>

            <Form onSubmit={handleGenerate}>
              <Form.Group className="mb-3">
                <Form.Label className="fw-semibold small">Writing Task</Form.Label>
                <Form.Select size="sm" value={taskType} onChange={(e) => setTaskType(e.target.value)}>
                  <option value="topicBrief">Brief Topic Explanation for Report</option>
                  <option value="abstract">Generate Executive Abstract</option>
                  <option value="problemStatement">Draft Problem Statement</option>
                  <option value="objectives">Generate Project Objectives List</option>
                  <option value="methodology">Draft Methodology Phases</option>
                  <option value="literatureGap">Draft Literature Summary & Research Gap</option>
                  <option value="resultsDiscussion">Draft Results & Discussion Explanation</option>
                  <option value="grammar">Fix Academic Grammar & Tone</option>
                  <option value="expand">Expand Paragraph with Technical Depth</option>
                  <option value="summarize">Shorten / Summarize Text</option>
                </Form.Select>
              </Form.Group>

              {TOPIC_TASKS.has(taskType) && (
                <Form.Group className="mb-3">
                  <Form.Label className="fw-semibold small">
                    Topic / Report Subject <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    size="sm"
                    type="text"
                    placeholder="e.g. Rice Husk Ash as Partial Cement Replacement"
                    value={inputTopic}
                    onChange={(e) => setInputTopic(e.target.value)}
                    required
                  />
                </Form.Group>
              )}

              {taskType === 'topicBrief' && (
                <Row className="g-2 mb-3">
                  <Col sm={7}>
                    <Form.Group>
                      <Form.Label className="fw-semibold small">Report Section Context</Form.Label>
                      <Form.Select size="sm" value={targetSection} onChange={(e) => setTargetSection(e.target.value)}>
                        <option value="Chapter 1 – Introduction">Chapter 1 – Introduction</option>
                        <option value="Abstract">Abstract</option>
                        <option value="Chapter 2 – Literature Survey">Literature Survey</option>
                        <option value="Chapter 3 – Materials and Methodology">Materials & Methodology</option>
                        <option value="Chapter 4 – Experimental Analysis">Experimental Analysis</option>
                        <option value="Summary and Conclusions">Summary & Conclusions</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col sm={5}>
                    <Form.Group>
                      <Form.Label className="fw-semibold small">Explanation Length</Form.Label>
                      <Form.Select size="sm" value={lengthPref} onChange={(e) => setLengthPref(e.target.value)}>
                        <option value="concise">Concise (~90w)</option>
                        <option value="brief">Brief (~150w)</option>
                        <option value="detailed">Detailed (~260w)</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                </Row>
              )}

              <Form.Group className="mb-3">
                <Form.Label className="fw-semibold small">
                  {TEXT_TASKS.has(taskType) ? (
                    <>Input Paragraph <span className="text-danger">*</span></>
                  ) : (
                    'Additional Notes / Key Points (Optional)'
                  )}
                </Form.Label>
                <Form.Control
                  as="textarea"
                  rows={TEXT_TASKS.has(taskType) ? 5 : 3}
                  size="sm"
                  placeholder={
                    TEXT_TASKS.has(taskType)
                      ? 'Paste your draft paragraph here...'
                      : 'Optional keywords, test parameters, or specific points to mention...'
                  }
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  required={TEXT_TASKS.has(taskType)}
                />
              </Form.Group>

              <Form.Group className="mb-4">
                <Form.Label className="fw-semibold small">Department / Discipline</Form.Label>
                <Form.Control
                  size="sm"
                  type="text"
                  placeholder="e.g. Civil Engineering, Computer Science, Mechanical"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </Form.Group>

              <Button
                type="submit"
                variant="primary"
                className="w-100 py-2 fw-bold rounded-pill d-flex align-items-center justify-content-center gap-2"
                disabled={loading}
              >
                {loading ? (
                  <Spinner animation="border" size="sm" />
                ) : (
                  <>
                    <Sparkles size={18} /> Generate Report Explanation
                  </>
                )}
              </Button>
            </Form>
          </Card>
        </Col>

        <Col lg={7}>
          <Card className="acadflow-card border-0 p-4 h-100 d-flex flex-column">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
              <div className="d-flex align-items-center gap-2">
                <h5 className="fw-bold mb-0">Generated Report Content</h5>
                {meta && (
                  <Badge bg={meta.source === 'gemini' ? 'success' : 'warning'} text={meta.source === 'gemini' ? undefined : 'dark'}>
                    {meta.source === 'gemini' ? `Gemini (${meta.model})` : 'Fallback Template'}
                  </Badge>
                )}
              </div>
              {result && (
                <Button variant="outline-secondary" size="sm" className="rounded-pill" onClick={handleCopy}>
                  {copied ? <Check size={14} className="text-success me-1" /> : <Copy size={14} className="me-1" />}
                  {copied ? 'Copied' : 'Copy Text'}
                </Button>
              )}
            </div>

            {meta?.source === 'fallback' && meta?.fallbackReason && (
              <Alert variant="warning" className="py-2 small mb-2">
                <strong>Gemini API note:</strong> {meta.fallbackReason}. Showing structured fallback text.
              </Alert>
            )}

            <div className="flex-grow-1 mb-3">
              {loading ? (
                <div className="text-center py-5 text-muted border rounded-3 bg-body-tertiary">
                  <Spinner animation="border" variant="primary" size="sm" className="me-2" />
                  Generating explanation with Gemini...
                </div>
              ) : (
                <Form.Control
                  as="textarea"
                  rows={11}
                  className="academic-font h-100"
                  style={{ whiteSpace: 'pre-line', lineHeight: 1.7 }}
                  value={result}
                  onChange={(e) => setResult(e.target.value)}
                  placeholder='Enter a topic on the left and click "Generate Report Explanation". You can edit the generated text directly here before copying or inserting into a report.'
                />
              )}
            </div>

            {/* Direct Insert into Page-Based Academic Report */}
            {result && reports.length > 0 && (
              <div className="p-3 border rounded-3 bg-body-tertiary">
                <div className="fw-semibold small mb-2 d-flex align-items-center gap-1">
                  <FilePlus2 size={15} className="text-primary" /> Insert Directly into Academic Report Page
                </div>
                <Row className="g-2 align-items-center">
                  <Col md={5}>
                    <Form.Select
                      size="sm"
                      value={selectedDocId}
                      onChange={(e) => setSelectedDocId(e.target.value)}
                    >
                      {reports.map((r) => (
                        <option key={r._id} value={r._id}>{r.title}</option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={4}>
                    <Form.Select
                      size="sm"
                      value={selectedPageId}
                      onChange={(e) => setSelectedPageId(e.target.value)}
                    >
                      {writablePages.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={3} className="d-grid">
                    <Button
                      size="sm"
                      variant="success"
                      disabled={inserting || !selectedPageId}
                      onClick={handleInsertIntoReport}
                    >
                      {inserting ? <Spinner size="sm" animation="border" /> : 'Insert to Page'}
                    </Button>
                  </Col>
                </Row>
                {insertStatus && (
                  <div className="d-flex justify-content-between align-items-center mt-2 small text-success fw-medium">
                    <span>{insertStatus}</span>
                    {selectedDocId && (
                      <Button
                        size="sm"
                        variant="link"
                        className="p-0 small"
                        onClick={() => navigate(`/documents/${selectedDocId}/edit`)}
                      >
                        Open in Studio <ExternalLink size={12} />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
