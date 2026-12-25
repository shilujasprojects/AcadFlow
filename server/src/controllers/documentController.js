import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Document from '../models/Document.js';
import Project from '../models/Project.js';
import Template from '../models/Template.js';
import { buildDocumentSections, generateDocx, generatePdf, generatePptx } from '../utils/documentGenerator.js';
import { buildPagesFromTemplate, buildStarterAcademicPages } from '../utils/academicDocEngine.js';
import { generateAcademicDocx, generateAcademicPdf, UPLOADS_DIR } from '../utils/academicExporter.js';

export const getDocuments = async (req, res) => {
  try {
    const filter = { owner: req.user._id };
    if (req.query.project) filter.project = req.query.project;

    const documents = await Document.find(filter).populate('project', 'title').sort({ updatedAt: -1 });
    res.json(documents);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching documents', error: error.message });
  }
};

export const getDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id).populate('project');
    if (!document) return res.status(404).json({ message: 'Document not found' });
    if (document.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    res.json(document);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching document', error: error.message });
  }
};

export const createAcademicDocument = async (req, res) => {
  try {
    const { projectId, templateId, title, reportKind, mode, selectedKeys, selectedBlueprintIds } = req.body;
    let project = null;
    if (projectId) {
      project = await Project.findById(projectId);
      if (!project) return res.status(404).json({ message: 'Project not found' });
    }

    let template = null;
    if (templateId) {
      template = await Template.findById(templateId);
      if (!template) return res.status(404).json({ message: 'Template not found' });
    }

    const docTitle =
      title?.trim() ||
      (project ? `${project.title} — Academic Report` : template ? `${template.name} Draft` : 'Untitled Academic Report');
    const academicData = project?.academicData ? project.academicData.toObject() : {};

    let pages;
    let docSettings = {
      paperSize: 'A4',
      orientation: 'portrait',
      defaultFontFamily: 'Times New Roman',
      defaultFontSize: 12,
      defaultLineSpacing: 1.5,
      citationStyle: 'IEEE',
    };

    if (template && Array.isArray(template.pageBlueprint) && template.pageBlueprint.length > 0) {
      pages = buildPagesFromTemplate(template.toObject(), {
        selectedBlueprintIds,
        academicData,
        projectTitle: project?.title || docTitle,
      });
      const rules = template.formattingRules || {};
      docSettings = {
        paperSize: rules.paperSize || 'A4',
        orientation: rules.orientation || 'portrait',
        defaultFontFamily: rules.fontFamily || 'Times New Roman',
        defaultFontSize: Number(rules.fontSize) || 12,
        defaultLineSpacing: Number(rules.lineSpacing) || 1.5,
        citationStyle: rules.citationStyle || 'IEEE',
      };
    } else {
      pages = buildStarterAcademicPages({
        mode: mode || 'full_report',
        selectedKeys: Array.isArray(selectedKeys) ? selectedKeys : [],
        academicData,
        projectTitle: project?.title || docTitle,
      });
    }

    const effectiveKind = reportKind || template?.reportType || 'project_report';
    const docType = effectiveKind === 'seminar_report' ? 'seminar' : effectiveKind === 'thesis' ? 'thesis' : 'report';

    const document = await Document.create({
      project: project?._id || undefined,
      owner: req.user._id,
      title: docTitle,
      type: docType,
      builderMode: 'page-based',
      reportKind: effectiveKind,
      pages,
      docSettings,
      exportFormats: ['pdf', 'docx'],
      lastSyncedAt: new Date(),
      needsSync: false,
      templateId: template?._id || project?.templateId,
    });

    res.status(201).json(document);
  } catch (error) {
    console.error('Error creating academic document:', error);
    res.status(400).json({ message: 'Error creating academic document', error: error.message });
  }
};

export const uploadDocumentImage = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) return res.status(404).json({ message: 'Document not found' });
    if (document.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { filename, dataUrl } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ message: 'Image dataUrl is required' });
    }

    const match = dataUrl.match(/^data:image\/(png|jpe?g|gif|bmp);base64,(.+)$/i);
    if (!match) {
      return res.status(400).json({ message: 'Unsupported image format. Please use PNG, JPG, JPEG, GIF, or BMP.' });
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }

    const safeBase = (filename || 'image')
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    const storedName = `${safeBase}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, storedName), buffer);

    res.status(201).json({
      url: `/api/documents/assets/${storedName}`,
      filename: filename || storedName,
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ message: 'Failed to upload image', error: error.message });
  }
};

export const serveDocumentAsset = async (req, res) => {
  try {
    const safeName = path.basename(req.params.filename || '');
    const fullPath = path.join(UPLOADS_DIR, safeName);
    if (!safeName || !fs.existsSync(fullPath)) {
      return res.status(404).json({ message: 'Asset not found' });
    }
    res.sendFile(fullPath);
  } catch (error) {
    res.status(500).json({ message: 'Error reading asset', error: error.message });
  }
};

export const generateDocument = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const { type, title } = req.body;
    const docType = type || 'report';
    const sections = buildDocumentSections(docType, project.academicData.toObject(), project.title);

    const document = await Document.create({
      project: project._id,
      owner: req.user._id,
      title: title || `${project.title} — ${docType.charAt(0).toUpperCase() + docType.slice(1)}`,
      type: docType,
      sections,
      lastSyncedAt: new Date(),
      needsSync: false,
      templateId: project.templateId,
    });

    res.status(201).json(document);
  } catch (error) {
    res.status(400).json({ message: 'Error generating document', error: error.message });
  }
};

// Task 3.1: Generate All Documents (Report, Presentation, Poster) in one click
export const generateAllDocuments = async (req, res) => {
  try {
    const project = await Project.findById(req.params.projectId);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const types = ['report', 'presentation', 'poster'];
    const generatedDocs = [];

    for (const docType of types) {
      let doc = await Document.findOne({ project: project._id, type: docType });
      const sections = buildDocumentSections(docType, project.academicData.toObject(), project.title);
      const title = `${project.title} — ${docType.charAt(0).toUpperCase() + docType.slice(1)}`;

      if (doc) {
        doc.sections = sections;
        doc.needsSync = false;
        doc.lastSyncedAt = new Date();
        await doc.save();
      } else {
        doc = await Document.create({
          project: project._id,
          owner: req.user._id,
          title,
          type: docType,
          sections,
          lastSyncedAt: new Date(),
          needsSync: false,
          templateId: project.templateId,
        });
      }
      generatedDocs.push(doc);
    }

    res.status(200).json({
      message: 'Successfully generated Report, Presentation, and Poster!',
      documents: generatedDocs,
    });
  } catch (error) {
    console.error('Error generating all documents:', error);
    res.status(500).json({ message: 'Error generating documents', error: error.message });
  }
};

export const updateDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) return res.status(404).json({ message: 'Document not found' });
    if (document.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, sections, pages, docSettings, builderMode, reportKind } = req.body;
    if (title !== undefined) document.title = title;
    if (builderMode !== undefined) document.builderMode = builderMode;
    if (reportKind !== undefined) document.reportKind = reportKind;
    if (docSettings !== undefined) document.docSettings = { ...(document.docSettings?.toObject?.() || document.docSettings || {}), ...docSettings };
    if (Array.isArray(pages)) {
      document.pages = pages.map((p, idx) => ({ ...p, order: idx }));
      document.markModified('pages');
    }
    if (sections) {
      document.sections = sections;
      document.sections.forEach((s) => {
        if (s.customized === undefined) s.customized = true;
      });
    }

    await document.save();
    res.json(document);
  } catch (error) {
    res.status(400).json({ message: 'Error updating document', error: error.message });
  }
};

export const deleteDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) return res.status(404).json({ message: 'Document not found' });
    if (document.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }
    await document.deleteOne();
    res.json({ message: 'Document deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting document', error: error.message });
  }
};

export const exportDocument = async (req, res) => {
  try {
    const document = await Document.findById(req.params.id);
    if (!document) return res.status(404).json({ message: 'Document not found' });
    if (document.owner.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const format = req.params.format;
    const isPageBased = document.builderMode === 'page-based' || (Array.isArray(document.pages) && document.pages.length > 0);
    const safeTitle = (document.title || 'AcadFlow_Document').replace(/[^a-zA-Z0-9_\- ]/g, '_');

    let buffer;
    let contentType;
    let filename;

    switch (format) {
      case 'docx':
        buffer = isPageBased
          ? await generateAcademicDocx(document.toObject())
          : await generateDocx(document.sections, document.title);
        contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        filename = `${safeTitle}.docx`;
        break;
      case 'pptx':
        buffer = await generatePptx(document.sections, document.title);
        contentType = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        filename = `${safeTitle}.pptx`;
        break;
      case 'pdf':
        buffer = isPageBased
          ? await generateAcademicPdf(document.toObject())
          : await generatePdf(document.sections, document.title);
        contentType = 'application/pdf';
        filename = `${safeTitle}.pdf`;
        break;
      default:
        return res.status(400).json({ message: 'Unsupported format. Use docx, pdf, or pptx.' });
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (error) {
    console.error('Export error:', error);
    res.status(500).json({ message: 'Export failed', error: error.message });
  }
};
