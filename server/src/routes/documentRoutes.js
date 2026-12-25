import { Router } from 'express';
import {
  getDocuments,
  getDocument,
  createAcademicDocument,
  uploadDocumentImage,
  serveDocumentAsset,
  generateDocument,
  generateAllDocuments,
  updateDocument,
  deleteDocument,
  exportDocument,
} from '../controllers/documentController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// Public asset serving for uploaded images/logos referenced by document pages
router.get('/assets/:filename', serveDocumentAsset);

router.use(protect);

router.get('/', getDocuments);
router.post('/academic', createAcademicDocument);
router.get('/:id', getDocument);
router.post('/:id/upload-image', uploadDocumentImage);
router.post('/generate/:projectId', generateDocument);
router.post('/generate-all/:projectId', generateAllDocuments);
router.put('/:id', updateDocument);
router.delete('/:id', deleteDocument);
router.get('/:id/export/:format', exportDocument);

export default router;
