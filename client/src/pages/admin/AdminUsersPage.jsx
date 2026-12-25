import React, { useEffect, useState } from 'react';
import { Card, Table, Badge, Button, Spinner } from 'react-bootstrap';
import { adminAPI } from '../../services/api';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    try {
      const res = await adminAPI.getUsers();
      setUsers(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleToggle = async (userId, currentRole) => {
    const newRole = currentRole === 'admin' ? 'student' : 'admin';
    try {
      await adminAPI.updateUserRole(userId, newRole);
      fetchUsers();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <Spinner animation="border" className="d-block mx-auto my-5" />;

  return (
    <Card className="acadflow-card border-0 p-3">
      <Card.Body>
        <h4 className="fw-bold mb-4">User Management</h4>
        <Table responsive hover>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Institution</th>
              <th>Role</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td className="fw-semibold">{u.name}</td>
                <td>{u.email}</td>
                <td>{u.institution || '—'}</td>
                <td>
                  <Badge bg={u.role === 'admin' ? 'danger' : 'primary'}>{u.role}</Badge>
                </td>
                <td>
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={() => handleRoleToggle(u._id, u.role)}
                  >
                    Toggle Role ({u.role === 'admin' ? 'Set Student' : 'Set Admin'})
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card.Body>
    </Card>
  );
}
