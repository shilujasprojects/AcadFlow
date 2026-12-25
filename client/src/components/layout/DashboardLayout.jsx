import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Navbar, Nav, Container, Dropdown, Button } from 'react-bootstrap';
import { useAuth } from '../../context/AuthContext';
import { motion } from 'framer-motion';
import {
  FileText,
  FolderKanban,
  FileSpreadsheet,
  LayoutTemplate,
  Bookmark,
  Sparkles,
  Sun,
  Moon,
  LogOut,
  User as UserIcon,
  Shield,
} from 'lucide-react';

export default function DashboardLayout() {
  const { user, logout, theme, toggleTheme, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: FileText },
    { path: '/projects', label: 'Projects', icon: FolderKanban },
    { path: '/documents', label: 'Documents', icon: FileSpreadsheet },
    { path: '/templates', label: 'Templates', icon: LayoutTemplate },
    { path: '/references', label: 'Citations', icon: Bookmark },
    { path: '/ai-assistant', label: 'AI Assistant', icon: Sparkles },
  ];

  return (
    <div className="d-flex flex-column min-vh-100">
      {/* Top Navbar */}
      <Navbar expand="lg" className="border-bottom bg-body-tertiary sticky-top shadow-sm px-3">
        <Container fluid>
          <Navbar.Brand as={Link} to="/dashboard" className="fw-bold d-flex align-items-center gap-2">
            <FileText className="text-primary" size={26} />
            <span className="navbar-brand-acadflow fs-4">AcadFlow</span>
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="dashboard-navbar-nav" />
          <Navbar.Collapse id="dashboard-navbar-nav">
            <Nav className="me-auto ms-lg-3 mt-2 mt-lg-0 gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Nav.Link
                    key={item.path}
                    as={Link}
                    to={item.path}
                    className={`d-flex align-items-center gap-2 px-3 py-2 rounded-3 ${
                      isActive ? 'active bg-primary text-white fw-semibold' : 'text-body'
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </Nav.Link>
                );
              })}
            </Nav>

            <div className="d-flex align-items-center gap-3 mt-3 mt-lg-0 pb-2 pb-lg-0">
              {/* Dark Mode Toggle */}
              <Button
                variant="outline-secondary"
                size="sm"
                className="rounded-circle p-2 d-flex align-items-center justify-content-center"
                onClick={toggleTheme}
                title="Toggle Dark/Light Mode"
              >
                {theme === 'dark' ? <Sun size={18} className="text-warning" /> : <Moon size={18} />}
              </Button>

              {/* User Dropdown */}
              <Dropdown align="end">
                <Dropdown.Toggle variant="outline-primary" size="sm" className="d-flex align-items-center gap-2 rounded-pill px-3">
                  <UserIcon size={16} />
                  <span className="fw-medium">{user?.name || 'Account'}</span>
                </Dropdown.Toggle>

                <Dropdown.Menu className="shadow border-0">
                  <Dropdown.Header>Signed in as <strong>{user?.email}</strong></Dropdown.Header>
                  <Dropdown.Divider />
                  {isAdmin && (
                    <>
                      <Dropdown.Item as={Link} to="/admin" className="d-flex align-items-center gap-2 text-primary fw-medium">
                        <Shield size={16} /> Admin Portal
                      </Dropdown.Item>
                      <Dropdown.Divider />
                    </>
                  )}
                  <Dropdown.Item onClick={handleLogout} className="text-danger d-flex align-items-center gap-2">
                    <LogOut size={16} /> Sign Out
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      {/* Main Content Area with Framer Motion transitions */}
      <main className="flex-grow-1 p-3 p-md-4">
        <Container fluid>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Outlet />
          </motion.div>
        </Container>
      </main>

      {/* Footer */}
      <footer className="border-top py-3 text-center text-muted small bg-body-tertiary">
        <Container>
          AcadFlow Academic Productivity Platform &copy; {new Date().getFullYear()} — Create once. Format once. Use everywhere.
        </Container>
      </footer>
    </div>
  );
}
