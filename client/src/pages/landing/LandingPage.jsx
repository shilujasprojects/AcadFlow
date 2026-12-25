import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Container, Row, Col, Card, Button, Badge } from 'react-bootstrap';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Sparkles,
  Layers,
  Bookmark,
  CheckCircle,
  ArrowRight,
  LayoutTemplate,
  FileSearch,
  Download,
  Copy,
  Table2,
  Image as ImageIcon,
  ListOrdered,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import PublicNavbar from '../../components/layout/PublicNavbar';

const PREVIEW_TABS = [
  {
    id: 'title',
    label: 'Title Page',
    badge: 'Unnumbered',
    heading: 'EXPERIMENTAL STUDY ON SUSTAINABLE CONCRETE',
    meta: 'A4 Portrait • Times New Roman 12pt • College Logo + Guide + Team',
    lines: [
      'A PROJECT REPORT submitted in partial fulfillment of B.Tech',
      'Department of Civil Engineering • Academic Year 2025–2026',
      'Under the Guidance of Dr. R. Krishnan, Assistant Professor',
    ],
  },
  {
    id: 'toc',
    label: 'Auto TOC',
    badge: 'Roman p. iii',
    heading: 'TABLE OF CONTENTS (AUTO-GENERATED)',
    meta: 'Live synced chapters, nested headings & Roman/Arabic numbers',
    lines: [
      'Abstract .......................................................... ii',
      'Chapter 1 – Introduction .......................................... 1',
      '   1.1 General & Objectives ....................................... 1',
      '   1.3.1 Environmental Scope ...................................... 2',
      'Chapter 3 – Materials & Methodology ............................... 8',
    ],
  },
  {
    id: 'chapter',
    label: 'Chapter 3',
    badge: 'Arabic p. 8',
    heading: 'CHAPTER 3 — MATERIALS AND METHODOLOGY',
    meta: 'Auto-numbered Fig. 3.1, Table 3.1 + Overflow Guard',
    lines: [
      '3.1 GENERAL — Material characterization and standard testing...',
      'Fig. 3.1 Rice Husk Ash Specimen (Center-aligned, caption below)',
      'Table 3.1 Materials and Tests for Characterisation (Bordered grid)',
    ],
  },
];

const HERO_PHRASES = [
  'Page by Page, Effortlessly.',
  'With Auto TOC & Figures.',
  'In A4 PDF & DOCX Formats.',
  'With Gemini Topic Briefs.',
];

function AnimatedWords({ text, className = '', delay = 0 }) {
  const words = text.split(' ');
  return (
    <span className={className}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, y: 16, filter: 'blur(4px)' }}
          whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: delay + idx * 0.055, ease: 'easeOut' }}
          style={{ display: 'inline-block', marginRight: '0.28em' }}
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.48, delay: i * 0.08, ease: 'easeOut' },
  }),
};

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [heroPhraseIdx, setHeroPhraseIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Rotate hero highlight phrase smoothly
  useEffect(() => {
    const phraseTimer = setInterval(() => {
      setHeroPhraseIdx((prev) => (prev + 1) % HERO_PHRASES.length);
    }, 3200);
    return () => clearInterval(phraseTimer);
  }, []);

  // Subtle auto-cycle through A4 preview tabs unless user hovers/clicks
  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setInterval(() => {
      setActivePreviewIdx((prev) => (prev + 1) % PREVIEW_TABS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [isPaused]);

  const activePreview = PREVIEW_TABS[activePreviewIdx];

  const portalCapabilities = [
    {
      icon: Layers,
      color: 'primary',
      title: 'Page-Based A4 Studio',
      desc: 'Build independent A4 portrait pages—Title Page, Declaration, Certificate, Abstract, Chapters, Summary & References—with live overflow alerts.',
    },
    {
      icon: LayoutTemplate,
      color: 'success',
      title: 'Flexible Templates & Sample Analyzer',
      desc: 'Start from Project, Seminar, Thesis, Mini Project, or Lab templates—or upload an approved university PDF/DOCX to extract an editable draft template.',
    },
    {
      icon: ListOrdered,
      color: 'info',
      title: 'Automatic Academic Numbering',
      desc: 'Roman preliminary pages (i, ii...), Arabic chapters (1, 2...), unlimited heading levels (1.3.1), Fig. X.Y, Table X.Y, TOC, List of Figures & Tables.',
    },
    {
      icon: Sparkles,
      color: 'warning',
      title: 'Gemini AI Topic Brief Writer',
      desc: 'Enter any topic and target report section to generate concise, formal academic explanations and insert them directly into your report pages.',
    },
    {
      icon: Bookmark,
      color: 'danger',
      title: 'Citation & Reference Manager',
      desc: 'Fetch citation metadata by DOI or URL, format bibliographies in IEEE, APA, MLA, or Chicago, and import them into your References page.',
    },
    {
      icon: Download,
      color: 'secondary',
      title: '1:1 PDF & DOCX Export',
      desc: 'Export publication-ready A4 PDF and Microsoft Word (.docx) reports preserving margins, merged tables, embedded figures, and Roman/Arabic numbering.',
    },
  ];

  const workflowSteps = [
    {
      step: '1',
      title: 'Pick a Flexible Template or Analyze a Sample',
      desc: 'Choose a general or optional departmental format, or upload your college sample PDF/DOCX to auto-detect margins, fonts, and sections.',
    },
    {
      step: '2',
      title: 'Edit Independent A4 Pages & Chapters',
      desc: 'Fill page-specific forms, upload college logos & figures, build merged-cell tables, duplicate pages, and draft topic briefs with Gemini AI.',
    },
    {
      step: '3',
      title: 'Auto-Generate Lists & Export PDF / DOCX',
      desc: 'Table of Contents, List of Figures, List of Tables, and Roman/Arabic page numbers update automatically—ready to download in one click.',
    },
  ];

  return (
    <div className="min-vh-100 d-flex flex-column bg-body">
      <PublicNavbar />

      {/* Hero Section with Animated Backdrop & Interactive A4 Studio Showcase */}
      <section className="py-5 acadflow-hero-bg position-relative overflow-hidden border-bottom">
        {/* Subtle Framer Motion ambient orbs */}
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, 24, 0], y: [0, -18, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            top: '-60px',
            left: '-60px',
            width: '260px',
            height: '260px',
            borderRadius: '50%',
            background: 'rgba(37, 99, 235, 0.12)',
            filter: 'blur(48px)',
            pointerEvents: 'none',
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={{ x: [0, -24, 0], y: [0, 20, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            bottom: '-60px',
            right: '-40px',
            width: '300px',
            height: '300px',
            borderRadius: '50%',
            background: 'rgba(13, 148, 136, 0.12)',
            filter: 'blur(52px)',
            pointerEvents: 'none',
          }}
        />

        <Container className="py-3 py-lg-4 position-relative">
          <Row className="align-items-center g-4 g-lg-5">
            <Col lg={6}>
              <motion.div initial="hidden" animate="visible" variants={fadeUp} custom={0}>
                <Badge bg="primary-subtle" text="primary" className="border border-primary-subtle rounded-pill px-3 py-2 mb-3 fw-medium">
                  <Sparkles size={14} className="me-1" /> Page-Based Academic Documentation Platform
                </Badge>
              </motion.div>

              <h1
                className="display-4 fw-bold mb-3 acadflow-hero-title"
                style={{ letterSpacing: '-1px' }}
              >
                <AnimatedWords text="Create Academic Reports" delay={0.05} />
                <br />
                <span className="d-inline-block overflow-hidden align-bottom" style={{ minHeight: '1.22em' }}>
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={HERO_PHRASES[heroPhraseIdx]}
                      initial={{ y: 26, opacity: 0, filter: 'blur(4px)' }}
                      animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                      exit={{ y: -26, opacity: 0, filter: 'blur(4px)' }}
                      transition={{ duration: 0.42, ease: 'easeOut' }}
                      className="d-inline-block af-gradient-text"
                    >
                      {HERO_PHRASES[heroPhraseIdx]}
                    </motion.span>
                  </AnimatePresence>
                </span>
              </h1>

              <motion.p
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={2}
                className="lead text-muted mb-4"
              >
                Build university-standard project reports, seminar reports, and theses with strict A4 page control, automatic TOC & figure numbering, sample PDF/DOCX template analysis, Gemini AI topic explanations, and 1:1 PDF & DOCX export.
              </motion.p>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={3}
                className="d-flex flex-wrap gap-3 mb-4"
              >
                <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                  <Button
                    as={Link}
                    to={isAuthenticated ? '/documents?create=academic' : '/register'}
                    variant="primary"
                    size="lg"
                    className="rounded-pill px-4 py-2 fw-bold shadow-sm"
                  >
                    {isAuthenticated ? 'Create Academic Report' : 'Start Free Report'} <ArrowRight size={18} className="ms-2" />
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                  <Button
                    as={Link}
                    to={isAuthenticated ? '/templates' : '/login'}
                    variant="outline-secondary"
                    size="lg"
                    className="rounded-pill px-4 py-2 fw-medium"
                  >
                    {isAuthenticated ? 'Browse Templates' : 'Sign In'}
                  </Button>
                </motion.div>
              </motion.div>

              <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={4}
                className="d-flex flex-wrap gap-3 small text-muted"
              >
                <span className="d-flex align-items-center gap-1"><CheckCircle size={15} className="text-success" /> 17+ Academic Page Types</span>
                <span className="d-flex align-items-center gap-1"><CheckCircle size={15} className="text-success" /> Roman & Arabic Numbering</span>
                <span className="d-flex align-items-center gap-1"><CheckCircle size={15} className="text-success" /> PDF & DOCX Export</span>
              </motion.div>
            </Col>

            {/* Interactive Portal Preview Card powered by Framer Motion */}
            <Col lg={6}>
              <motion.div
                initial={{ opacity: 0, scale: 0.93, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
                transition={{
                  opacity: { duration: 0.5, delay: 0.15 },
                  scale: { duration: 0.5, delay: 0.15 },
                  y: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
                }}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                <Card className="acadflow-card border-0 shadow-lg p-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-2 mb-3 border-bottom">
                    <div className="d-flex align-items-center gap-2">
                      <FileText size={18} className="text-primary" />
                      <span className="fw-bold small">Academic Report Studio • Live A4</span>
                    </div>
                    <div className="d-flex flex-wrap gap-1">
                      {PREVIEW_TABS.map((t, idx) => (
                        <Button
                          key={t.id}
                          size="sm"
                          variant={activePreviewIdx === idx ? 'primary' : 'outline-secondary'}
                          className="rounded-pill py-0 px-2 position-relative"
                          style={{ fontSize: '11px' }}
                          onClick={() => setActivePreviewIdx(idx)}
                        >
                          {t.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Mini A4 Page Sheet */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activePreview.id}
                      initial={{ opacity: 0, y: 12, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -12, scale: 0.99 }}
                      transition={{ duration: 0.28, ease: 'easeOut' }}
                      className="p-3 p-md-4 rounded border bg-white text-dark shadow-sm"
                      style={{ minHeight: '240px', fontFamily: 'Times New Roman, Georgia, serif' }}
                    >
                      <div className="d-flex justify-content-between align-items-center mb-2" style={{ fontFamily: 'Inter, sans-serif' }}>
                        <Badge bg="secondary" style={{ fontSize: '10px' }}>A4 Portrait</Badge>
                        <Badge bg="info" text="dark" style={{ fontSize: '10px' }}>{activePreview.badge}</Badge>
                      </div>
                      <h6 className="fw-bold text-center text-uppercase border-bottom pb-2 mb-2 text-dark">
                        {activePreview.heading}
                      </h6>
                      <div className="text-center mb-3" style={{ fontSize: '11px', color: '#475569', fontFamily: 'Inter, sans-serif' }}>
                        {activePreview.meta}
                      </div>
                      <div className="d-flex flex-column gap-2" style={{ fontSize: '13px', color: '#0f172a' }}>
                        {activePreview.lines.map((line, i) => (
                          <motion.div
                            key={line}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.25, delay: i * 0.08 }}
                            className="p-2 rounded"
                            style={{ backgroundColor: '#f8fafc', borderLeft: '3px solid #1e3a8a' }}
                          >
                            {line}
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pt-3 mt-2 border-top small text-muted">
                    <div className="d-flex flex-wrap gap-2">
                      <span><Copy size={13} className="me-1 text-primary" />Duplicate</span>
                      <span><ImageIcon size={13} className="me-1 text-success" />Figures</span>
                      <span><Table2 size={13} className="me-1 text-info" />Tables</span>
                      <span><FileSearch size={13} className="me-1 text-warning" />Sample Analyzer</span>
                    </div>
                    <Badge bg="success-subtle" text="success" className="rounded-pill">
                      Auto-Saved & Export Ready
                    </Badge>
                  </div>
                </Card>
              </motion.div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Portal Highlights Strip */}
      <section className="py-4 border-bottom bg-body-tertiary">
        <Container>
          <Row className="g-3 text-center">
            {[
              { value: '17+', label: 'Academic Page Types' },
              { value: '10+', label: 'General & Dept. Templates' },
              { value: 'PDF / DOCX', label: 'Sample Analyzer & Export' },
              { value: 'Gemini 2.5', label: 'AI Topic Report Writer' },
            ].map((stat, idx) => (
              <Col xs={6} md={3} key={idx}>
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  whileHover={{ scale: 1.05 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: idx * 0.07 }}
                  className="p-2 rounded-3"
                >
                  <div className="fw-bold fs-4 text-primary">{stat.value}</div>
                  <div className="small text-muted">{stat.label}</div>
                </motion.div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* Feature Modules from User Portal */}
      <section className="py-5">
        <Container>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4 }}
            className="text-center mb-5"
          >
            <Badge bg="primary-subtle" text="primary" className="rounded-pill px-3 py-1 mb-2">
              Inside Your Workspace
            </Badge>
            <h2 className="fw-bold">
              <AnimatedWords text="Everything Needed for Complete Academic Reports" />
            </h2>
            <p className="text-muted mx-auto" style={{ maxWidth: '640px' }}>
              Built from the ground up around real university submission workflows—not generic text editors.
            </p>
          </motion.div>

          <Row className="g-4">
            {portalCapabilities.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <Col md={6} lg={4} key={idx}>
                  <motion.div
                    initial={{ opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -6, transition: { type: 'spring', stiffness: 280, damping: 20 } }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: (idx % 3) * 0.08 }}
                    className="h-100"
                  >
                    <Card className="h-100 acadflow-card p-4 border-0">
                      <Card.Body className="p-0">
                        <div className={`bg-${feat.color}-subtle text-${feat.color} p-3 rounded-3 d-inline-block mb-3`}>
                          <Icon size={26} />
                        </div>
                        <Card.Title className="fw-bold fs-5 mb-2">{feat.title}</Card.Title>
                        <Card.Text className="text-muted small lh-base mb-0">{feat.desc}</Card.Text>
                      </Card.Body>
                    </Card>
                  </motion.div>
                </Col>
              );
            })}
          </Row>
        </Container>
      </section>

      {/* 3-Step Workflow Section */}
      <section className="py-5 bg-body-tertiary border-top">
        <Container>
          <Row className="align-items-center g-4">
            <Col lg={5}>
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.45 }}
              >
                <h2 className="fw-bold mb-3">
                  <AnimatedWords text="From Blank Topic or College Sample to Final PDF & DOCX" />
                </h2>
                <p className="text-muted mb-4">
                  Whether your department uses Civil, Mechanical, CS, ECE, EEE, or Science guidelines, you stay in full control of every page, chapter, figure, and table.
                </p>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="d-inline-block">
                  <Button
                    as={Link}
                    to={isAuthenticated ? '/documents?create=academic' : '/register'}
                    variant="primary"
                    className="rounded-pill px-4 fw-semibold"
                  >
                    {isAuthenticated ? 'Launch Report Studio' : 'Create Free Account'} <ArrowRight size={16} className="ms-1" />
                  </Button>
                </motion.div>
              </motion.div>
            </Col>

            <Col lg={7}>
              <div className="d-flex flex-column gap-3">
                {workflowSteps.map((item, idx) => (
                  <motion.div
                    key={item.step}
                    initial={{ opacity: 0, x: 24 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    whileHover={{ x: 6, transition: { type: 'spring', stiffness: 300 } }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: idx * 0.1 }}
                  >
                    <Card className="acadflow-card border-0 p-3">
                      <div className="d-flex align-items-start gap-3">
                        <div className="af-step-circle bg-primary text-white">{item.step}</div>
                        <div>
                          <h6 className="fw-bold mb-1">{item.title}</h6>
                          <p className="text-muted small mb-0">{item.desc}</p>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Footer */}
      <footer className="mt-auto py-4 border-top bg-body text-center text-muted small">
        <Container>
          <p className="mb-0">
            AcadFlow &copy; {new Date().getFullYear()} — Page-Based Academic Documentation, Templates, Citations & AI Writing Suite
          </p>
        </Container>
      </footer>
    </div>
  );
}
