import { Router } from 'express';
import { getAISuggestions, recommendTemplatesAI } from '../controllers/aiController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.post('/suggest', getAISuggestions);
router.post('/recommend-templates', recommendTemplatesAI);

export default router;
