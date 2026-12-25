import { Router } from 'express';
import {
  getAdminStats, getAllUsers, updateUserRole, getAllProjects, getAllDocuments,
} from '../controllers/adminController.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = Router();

router.use(protect, adminOnly);

router.get('/stats', getAdminStats);
router.get('/users', getAllUsers);
router.put('/users/:id/role', updateUserRole);
router.get('/projects', getAllProjects);
router.get('/documents', getAllDocuments);

export default router;
