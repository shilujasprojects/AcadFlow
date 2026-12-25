import { Router } from 'express';
import {
  getReferences,
  createReference,
  lookupReferenceByDoiUrl,
  updateReference,
  deleteReference,
  generateBibliography,
} from '../controllers/referenceController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', getReferences);
router.post('/', createReference);
router.post('/lookup', lookupReferenceByDoiUrl);
router.get('/bibliography', generateBibliography);
router.put('/:id', updateReference);
router.delete('/:id', deleteReference);

export default router;
