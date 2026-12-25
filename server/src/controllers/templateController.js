import Template from '../models/Template.js';
import { analyzeSampleDocument } from '../utils/sampleTemplateAnalyzer.js';
import { DEFAULT_FLEXIBLE_TEMPLATES } from '../seed/defaultTemplatesData.js';

async function ensureDefaultTemplatesSeeded() {
  const withBlueprintCount = await Template.countDocuments({
    active: { $ne: false },
    'pageBlueprint.0': { $exists: true },
  });
  if (withBlueprintCount === 0) {
    for (const tpl of DEFAULT_FLEXIBLE_TEMPLATES) {
      await Template.findOneAndUpdate(
        { name: tpl.name },
        { $set: tpl },
        { upsert: true, new: true }
      );
    }
  }
}

export const getTemplates = async (req, res) => {
  try {
    await ensureDefaultTemplatesSeeded();
    const filter = { active: { $ne: false } };

    // Return public templates + current user's own private/custom templates
    if (req.user?._id) {
      filter.$or = [{ isPublic: true }, { owner: req.user._id }];
    } else {
      filter.isPublic = true;
    }

    if (req.query.category && req.query.category !== 'All' && req.query.category.trim() !== '') {
      filter.category = req.query.category;
    }
    if (req.query.templateScope && req.query.templateScope !== 'All' && req.query.templateScope.trim() !== '') {
      filter.templateScope = req.query.templateScope;
    }
    if (req.query.reportType && req.query.reportType !== 'All' && req.query.reportType.trim() !== '') {
      filter.reportType = req.query.reportType;
    }
    if (req.query.department && req.query.department !== 'All' && req.query.department.trim() !== '') {
      const deptRegex = new RegExp(req.query.department.trim(), 'i');
      filter.$and = [...(filter.$and || []), { $or: [{ department: deptRegex }, { departments: deptRegex }] }];
    }
    if (req.query.documentType && req.query.documentType !== 'All' && req.query.documentType.trim() !== '') {
      filter.documentType = req.query.documentType;
    }
    if (req.query.academicLevel && req.query.academicLevel !== 'All' && req.query.academicLevel.trim() !== '') {
      filter.academicLevel = { $in: [req.query.academicLevel, 'All'] };
    }
    if (req.query.institution && req.query.institution.trim() !== '') {
      filter.institution = { $regex: req.query.institution, $options: 'i' };
    }
    if (req.query.search && req.query.search.trim() !== '') {
      const searchRegex = new RegExp(req.query.search.trim(), 'i');
      filter.$and = [
        ...(filter.$and || []),
        {
          $or: [
            { name: searchRegex },
            { description: searchRegex },
            { category: searchRegex },
            { department: searchRegex },
            { institution: searchRegex },
            { reportType: searchRegex },
          ],
        },
      ];
    }

    const templates = await Template.find(filter).sort({ recommended: -1, templateScope: 1, createdAt: -1, name: 1 });
    res.json(templates);
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ message: 'Error fetching templates', error: error.message });
  }
};

export const getTemplate = async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ message: 'Template not found' });
    res.json(template);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching template', error: error.message });
  }
};

export const getRecommendedTemplates = async (req, res) => {
  try {
    const { educationLevel, department, documentType, institution } = req.query;

    const filter = { active: { $ne: false } };
    if (documentType && documentType !== 'All') filter.documentType = documentType;
    if (educationLevel && educationLevel !== 'All') filter.academicLevel = { $in: [educationLevel, 'All'] };

    const templates = await Template.find(filter).sort({ recommended: -1 });

    const scored = templates.map((t) => {
      let score = t.recommended ? 10 : 0;
      if (department && (t.department?.toLowerCase().includes(department.toLowerCase()) || t.departments?.some((d) => d.toLowerCase().includes(department.toLowerCase())))) {
        score += 5;
      }
      if (institution && t.institution?.toLowerCase().includes(institution.toLowerCase())) score += 8;
      if (t.category?.toLowerCase().includes(department?.toLowerCase() || '')) score += 3;
      return { ...t.toObject(), score };
    });

    scored.sort((a, b) => b.score - a.score);
    res.json(scored.slice(0, 6));
  } catch (error) {
    res.status(500).json({ message: 'Error fetching recommended templates', error: error.message });
  }
};

export const analyzeSampleTemplate = async (req, res) => {
  try {
    const { filename, dataBase64 } = req.body;
    const draftTemplate = await analyzeSampleDocument({ filename, dataBase64 });
    res.json(draftTemplate);
  } catch (error) {
    console.error('Sample template analysis error:', error);
    res.status(400).json({ message: error.message || 'Failed to analyze sample document' });
  }
};

export const createTemplate = async (req, res) => {
  try {
    const payload = { ...req.body };
    payload.owner = req.user._id;
    payload.isSystem = req.user.role === 'admin' ? Boolean(payload.isSystem) : false;
    if (req.user.role !== 'admin') {
      payload.isPublic = Boolean(payload.templateScope === 'institutional' && payload.isPublic);
    }
    const template = await Template.create(payload);
    res.status(201).json(template);
  } catch (error) {
    res.status(400).json({ message: 'Error creating template', error: error.message });
  }
};

export const updateTemplate = async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ message: 'Template not found' });

    const isOwner = template.owner && template.owner.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the template creator or admin can modify this template.' });
    }

    const updated = await Template.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updated);
  } catch (error) {
    res.status(400).json({ message: 'Error updating template', error: error.message });
  }
};

export const deleteTemplate = async (req, res) => {
  try {
    const template = await Template.findById(req.params.id);
    if (!template) return res.status(404).json({ message: 'Template not found' });

    const isOwner = template.owner && template.owner.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only the template creator or admin can delete this template.' });
    }

    template.active = false;
    await template.save();
    res.json({ message: 'Template deactivated' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting template', error: error.message });
  }
};
