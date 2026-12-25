import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, Form, Button, Alert, Container, Row, Col } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import PublicNavbar from '../../components/layout/PublicNavbar';
import { FileText, UserPlus, User, Mail, Lock, Building, Eye, EyeOff } from 'lucide-react';

export default function RegisterPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    institution: '',
    department: 'Computer Science',
    educationLevel: 'Undergraduate',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await register(formData);
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-body acadflow-hero-bg">
      <PublicNavbar />

      <Container className="flex-grow-1 d-flex align-items-center justify-content-center py-3 py-md-4">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          style={{ width: '100%', maxWidth: '720px' }}
        >
          <div className="text-center mb-3">
            <Link to="/" className="text-decoration-none d-inline-flex align-items-center gap-2">
              <FileText className="text-primary" size={30} />
              <span className="navbar-brand-acadflow fs-3 fw-bold">AcadFlow</span>
            </Link>
            <p className="text-muted small mt-1 mb-0">Create your academic documentation account</p>
          </div>

          <Card className="acadflow-card p-3 p-sm-4 border-0 shadow">
            <Card.Body className="p-1 p-sm-2">
              <h4 className="fw-bold mb-3 text-center">Create Student Account</h4>

              {error && <Alert variant="danger" className="py-2 fs-6">{error}</Alert>}

              <Form onSubmit={handleSubmit}>
                <Row className="g-3 mb-3">
                  <Col md={6}>
                    <Form.Group controlId="regName">
                      <Form.Label className="fw-medium small mb-1">Full Name</Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-body-tertiary"><User size={16} /></span>
                        <Form.Control
                          type="text"
                          name="name"
                          placeholder="John Doe"
                          value={formData.name}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="regEmail">
                      <Form.Label className="fw-medium small mb-1">Email Address</Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-body-tertiary"><Mail size={16} /></span>
                        <Form.Control
                          type="email"
                          name="email"
                          placeholder="john@university.edu"
                          value={formData.email}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="regPassword">
                      <Form.Label className="fw-medium small mb-1">Password</Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-body-tertiary"><Lock size={16} /></span>
                        <Form.Control
                          type={showPassword ? 'text' : 'password'}
                          name="password"
                          placeholder="At least 6 characters"
                          value={formData.password}
                          onChange={handleChange}
                          required
                          minLength={6}
                        />
                        <Button
                          type="button"
                          variant="outline-secondary"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          title={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </Button>
                      </div>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="regInst">
                      <Form.Label className="fw-medium small mb-1">University / College</Form.Label>
                      <div className="input-group">
                        <span className="input-group-text bg-body-tertiary"><Building size={16} /></span>
                        <Form.Control
                          type="text"
                          name="institution"
                          placeholder="e.g. Anna University"
                          value={formData.institution}
                          onChange={handleChange}
                        />
                      </div>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="regDept">
                      <Form.Label className="fw-medium small mb-1">Department</Form.Label>
                      <Form.Select name="department" value={formData.department} onChange={handleChange}>
                        <option value="Computer Science">Computer Science / IT</option>
                        <option value="Civil">Civil Engineering</option>
                        <option value="Mechanical">Mechanical Engineering</option>
                        <option value="ECE">ECE / EEE</option>
                        <option value="Science">Science & Biotech</option>
                        <option value="Other">Other</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group controlId="regLevel">
                      <Form.Label className="fw-medium small mb-1">Education Level</Form.Label>
                      <Form.Select name="educationLevel" value={formData.educationLevel} onChange={handleChange}>
                        <option value="Higher Secondary">Higher Secondary / Diploma</option>
                        <option value="Undergraduate">Undergraduate (B.Tech / B.E. / B.Sc)</option>
                        <option value="Postgraduate">Postgraduate (M.Tech / MCA / M.Sc)</option>
                        <option value="Research">Research (Ph.D. / M.S.)</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                </Row>

                <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-100 py-2 fw-bold rounded-pill d-flex align-items-center justify-content-center gap-2"
                    disabled={loading}
                  >
                    <UserPlus size={18} /> {loading ? 'Creating Account...' : 'Register'}
                  </Button>
                </motion.div>
              </Form>

              <hr className="my-3" />

              <div className="d-flex flex-wrap justify-content-center align-items-center gap-2 small">
             
                <span className="text-muted">
                  Already have an account?{' '}
                  <Link to="/login" className="fw-bold text-primary text-decoration-none">
                    Sign In
                  </Link>
                </span>
              </div>
            </Card.Body>
          </Card>
        </motion.div>
      </Container>
    </div>
  );
}
