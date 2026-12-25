import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Card, Form, Button, Alert, Container } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import PublicNavbar from '../../components/layout/PublicNavbar';
import { FileText, LogIn, Lock, Mail, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login({ email, password });
      navigate(from, { replace: true });
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to sign in. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex flex-column bg-body acadflow-hero-bg">
      <PublicNavbar />

      <Container className="flex-grow-1 d-flex align-items-center justify-content-center py-4 py-md-5">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          style={{ width: '100%', maxWidth: '440px' }}
        >
          <div className="text-center mb-4">
            <Link to="/" className="text-decoration-none d-inline-flex align-items-center gap-2">
              <FileText className="text-primary" size={34} />
              <span className="navbar-brand-acadflow fs-2 fw-bold">AcadFlow</span>
            </Link>
            <p className="text-muted mt-1 mb-0">Sign in to your academic report workspace</p>
          </div>

          <Card className="acadflow-card p-3 p-sm-4 border-0 shadow">
            <Card.Body>
              <h4 className="fw-bold mb-4 text-center">Welcome Back</h4>

              {error && <Alert variant="danger" className="py-2 fs-6">{error}</Alert>}

              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-3" controlId="loginEmail">
                  <Form.Label className="fw-medium">Email Address</Form.Label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary">
                      <Mail size={18} className="text-muted" />
                    </span>
                    <Form.Control
                      type="email"
                      placeholder="student@university.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </Form.Group>

                <Form.Group className="mb-4" controlId="loginPassword">
                  <Form.Label className="fw-medium">Password</Form.Label>
                  <div className="input-group">
                    <span className="input-group-text bg-body-tertiary">
                      <Lock size={18} className="text-muted" />
                    </span>
                    <Form.Control
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="outline-secondary"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </Button>
                  </div>
                </Form.Group>

                <motion.div whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}>
                  <Button
                    type="submit"
                    variant="primary"
                    className="w-100 py-2 fw-bold rounded-pill d-flex align-items-center justify-content-center gap-2"
                    disabled={loading}
                  >
                    <LogIn size={18} /> {loading ? 'Signing in...' : 'Sign In'}
                  </Button>
                </motion.div>
              </Form>

              <div className="mt-3 text-center small text-muted">
                Demo Admin Account: <strong>admin@acadflow.com</strong> / <strong>admin@123</strong>
              </div>

              <hr className="my-4" />

              <div className="d-flex flex-wrap justify-content-center align-items-center gap-2 small">
             
                <span className="text-muted">
                  Don't have an account?{' '}
                  <Link to="/register" className="fw-bold text-primary text-decoration-none">
                    Register Here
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
