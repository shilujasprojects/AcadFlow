import { Router } from 'express';
import {
  getTemplates,
  getTemplate,
  getRecommendedTemplates,
  analyzeSampleTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
} from '../controllers/templateController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// Allow authenticated users to see public + personal templates; guests see public templates
router.get('/', (req, res, next) => {
  if (req.headers.authorization?.startsWith('Bearer')) {
    return protect(req, res, next);
  }
  return next();
}, getTemplates);

router.get('/recommended', protect, getRecommendedTemplates);
router.get('/:id', getTemplate);

router.post('/analyze-sample', protect, analyzeSampleTemplate);
router.post('/', protect, createTemplate);
router.put('/:id', protect, updateTemplate);
router.delete('/:id', protect, deleteTemplate);

export default router;
