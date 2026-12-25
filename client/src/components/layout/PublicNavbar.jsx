import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { motion } from 'framer-motion';
import { ArrowRight, FileText, Home, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function PublicNavbar() {
  const { isAuthenticated, theme, toggleTheme } = useAuth();
  const location = useLocation();
  const path = location.pathname;

  return (
    <motion.div
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="sticky-top"
      style={{ zIndex: 1020 }}
    >
      <Navbar expand="lg" className="border-bottom bg-body-tertiary px-2 px-md-3 py-2 shadow-sm">
        <Container>
          <Navbar.Brand as={Link} to="/" className="fw-bold d-flex align-items-center gap-2">
            <FileText className="text-primary" size={26} />
            <span className="navbar-brand-acadflow fs-3">AcadFlow</span>
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="public-navbar-nav" />
          <Navbar.Collapse id="public-navbar-nav">
            <Nav className="me-auto ms-lg-3 mt-2 mt-lg-0 gap-1">
              <Nav.Link
                as={Link}
                to="/"
                className={`d-flex align-items-center gap-1 px-3 py-2 rounded-pill ${
                  path === '/' ? 'bg-primary-subtle text-primary fw-semibold' : 'text-body'
                }`}
              >
                <Home size={16} /> Home
              </Nav.Link>
             
            </Nav>

            <div className="d-flex flex-wrap align-items-center gap-2 mt-3 mt-lg-0 pb-2 pb-lg-0">
              <Button
                variant="outline-secondary"
                size="sm"
                className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                onClick={toggleTheme}
                title="Toggle Dark/Light Theme"
              >
                {theme === 'dark' ? <Sun size={17} className="text-warning" /> : <Moon size={17} />}
              </Button>

              {isAuthenticated ? (
                <>
                  <Button as={Link} to="/documents" variant="outline-primary" size="sm" className="fw-semibold rounded-pill px-3">
                    Report Studio
                  </Button>
                  <Button as={Link} to="/dashboard" variant="primary" size="sm" className="fw-semibold px-3 rounded-pill">
                    Dashboard <ArrowRight size={15} className="ms-1" />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    as={Link}
                    to="/login"
                    variant={path === '/login' ? 'primary' : 'outline-primary'}
                    size="sm"
                    className="fw-semibold rounded-pill px-3 d-flex align-items-center gap-1"
                  >
                    <LogIn size={15} /> Log In
                  </Button>
                  <Button
                    as={Link}
                    to="/register"
                    variant={path === '/register' ? 'primary' : 'outline-secondary'}
                    size="sm"
                    className="fw-semibold rounded-pill px-3 d-flex align-items-center gap-1"
                  >
                    <UserPlus size={15} /> Sign Up
                  </Button>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </motion.div>
  );
}
