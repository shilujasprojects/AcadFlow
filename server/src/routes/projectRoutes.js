import { Router } from 'express';
import {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  syncAllDocuments,
  addVersion,
  restoreVersion,
  addComment,
  updateProjectStatus,
  inviteCollaborator,
  getDashboardStats,
} from '../controllers/projectController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', getProjects);
router.get('/stats/dashboard', getDashboardStats);
router.get('/:id', getProject);
router.post('/', createProject);
router.put('/:id', updateProject);
router.delete('/:id', deleteProject);

router.post('/:id/sync', syncAllDocuments);
router.post('/:id/versions', addVersion);
router.post('/:id/versions/:versionId/restore', restoreVersion);
router.post('/:id/comments', addComment);
router.put('/:id/status', updateProjectStatus);
router.post('/:id/invite', inviteCollaborator);

export default router;
