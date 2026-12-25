import { generateAISuggestion } from '../utils/aiSuggestions.js';
import Template from '../models/Template.js';

export const getAISuggestions = async (req, res) => {
  try {
    const { type, context } = req.body;
    const result = await generateAISuggestion(type || 'topicBrief', context || {});
    res.json(result);
  } catch (error) {
    console.error('AI Controller error:', error);
    res.status(500).json({ message: 'Error generating AI suggestion', error: error.message });
  }
};

export const recommendTemplatesAI = async (req, res) => {
  try {
    const { projectTitle, department, educationLevel } = req.body;

    const templates = await Template.find({ active: { $ne: false } });

    const recommended = templates.map((t) => {
      let score = 0;
      if (department && t.category?.toLowerCase().includes(department.toLowerCase())) score += 5;
      if (educationLevel && t.academicLevel === educationLevel) score += 4;
      if (t.recommended) score += 3;
      return { ...t.toObject(), score };
    });

    recommended.sort((a, b) => b.score - a.score);
    res.json(recommended.slice(0, 3));
  } catch (error) {
    res.status(500).json({ message: 'Error recommending templates', error: error.message });
  }
};
