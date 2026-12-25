import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Navbar, Nav, Container, Button } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import { motion } from 'framer-motion';
import { Shield, Users, LayoutTemplate, ArrowLeft, Sun, Moon } from 'lucide-react';

export default function AdminLayout() {
  const { theme, toggleTheme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="d-flex flex-column min-vh-100">
      <Navbar bg="dark" variant="dark" expand="lg" className="px-3 sticky-top">
        <Container fluid>
          <Navbar.Brand as={Link} to="/admin" className="fw-bold d-flex align-items-center gap-2">
            <Shield className="text-warning" size={24} />
            <span>AcadFlow Admin Console</span>
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="admin-navbar-nav" />
          <Navbar.Collapse id="admin-navbar-nav">
            <Nav className="me-auto ms-lg-4 mt-2 mt-lg-0 gap-2">
              <Nav.Link
                as={Link}
                to="/admin/users"
                className={`d-flex align-items-center gap-2 ${location.pathname === '/admin/users' ? 'active fw-bold text-warning' : ''}`}
              >
                <Users size={18} /> Manage Users
              </Nav.Link>
              <Nav.Link
                as={Link}
                to="/admin/templates"
                className={`d-flex align-items-center gap-2 ${location.pathname === '/admin/templates' ? 'active fw-bold text-warning' : ''}`}
              >
                <LayoutTemplate size={18} /> Manage Templates
              </Nav.Link>
            </Nav>

            <div className="d-flex flex-wrap align-items-center gap-2 mt-3 mt-lg-0 pb-2 pb-lg-0">
              <Button variant="outline-light" size="sm" onClick={toggleTheme}>
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              </Button>
              <Button variant="outline-warning" size="sm" onClick={() => navigate('/dashboard')} className="d-flex align-items-center gap-2">
                <ArrowLeft size={16} /> Back to Dashboard
              </Button>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <main className="flex-grow-1 p-3 p-md-4">
        <Container fluid>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Outlet />
          </motion.div>
        </Container>
      </main>
    </div>
  );
}
