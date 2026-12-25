import Project from '../models/Project.js';
import Document from '../models/Document.js';
import { buildDocumentSections, getAffectedDocuments } from '../utils/documentGenerator.js';

export const getProjects = async (req, res) => {
  try {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { 'collaborators.user': req.user._id }],
    }).sort({ updatedAt: -1 });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching projects', error: error.message });
  }
};

export const getProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const isOwner = project.owner.toString() === req.user._id.toString();
    const isCollaborator = project.collaborators.some(
      (c) => c.user?.toString() === req.user._id.toString()
    );
    if (!isOwner && !isCollaborator && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(project);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching project', error: error.message });
  }
};

export const createProject = async (req, res) => {
  try {
    const { title, description, academicData, templateId } = req.body;

    const project = await Project.create({
      owner: req.user._id,
      title,
      description,
      academicData: {
        ...academicData,
        projectTitle: title,
        studentName: academicData?.studentName || req.user.name,
        institution: academicData?.institution || req.user.institution,
        department: academicData?.department || req.user.department,
      },
      templateId,
      versions: [{ version: 1, label: 'Initial draft', snapshot: { projectTitle: title } }],
    });

    res.status(201).json(project);
  } catch (error) {
    res.status(400).json({ message: 'Error creating project', error: error.message });
  }
};

export const updateProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const oldAcademicData = { ...project.academicData?.toObject() };
    const { title, description, academicData, status, deadlines, formattingPreset, institutionFormat } = req.body;

    if (title) project.title = title;
    if (description !== undefined) project.description = description;
    if (status) project.status = status;
    if (deadlines) project.deadlines = deadlines;
    if (formattingPreset) project.formattingPreset = { ...project.formattingPreset, ...formattingPreset };
    if (institutionFormat !== undefined) project.institutionFormat = institutionFormat;

    let affectedDocuments = [];
    if (academicData) {
      project.academicData = { ...project.academicData.toObject(), ...academicData };
      const documents = await Document.find({ project: project._id });
      affectedDocuments = getAffectedDocuments(academicData, oldAcademicData, documents);

      await Document.updateMany({ project: project._id }, { needsSync: true });
    }

    await project.save();
    res.json({ project, affectedDocuments, affectedCount: affectedDocuments.length });
  } catch (error) {
    res.status(400).json({ message: 'Error updating project', error: error.message });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    await Document.deleteMany({ project: project._id });
    await project.deleteOne();
    res.json({ message: 'Project deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting project', error: error.message });
  }
};

export const syncAllDocuments = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const documents = await Document.find({ project: project._id, needsSync: true });

    for (const doc of documents) {
      const newSections = buildDocumentSections(doc.type, project.academicData.toObject(), project.title);

      doc.sections = newSections.map((newSection) => {
        const existing = doc.sections.find((s) => s.title === newSection.title);
        if (existing?.customized) return existing;
        return newSection;
      });

      doc.needsSync = false;
      doc.lastSyncedAt = new Date();
      await doc.save();
    }

    res.json({ message: `${documents.length} documents updated`, updated: documents.length });
  } catch (error) {
    res.status(500).json({ message: 'Error syncing documents', error: error.message });
  }
};

// Task 3.6: Version Snapshots & Restore
export const addVersion = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const versionNum = (project.versions?.length || 0) + 1;
    project.versions.push({
      version: versionNum,
      label: req.body.label || `v${versionNum}`,
      snapshot: project.academicData.toObject(),
      createdAt: new Date(),
    });
    await project.save();
    res.json(project.versions);
  } catch (error) {
    res.status(400).json({ message: 'Error creating version', error: error.message });
  }
};

export const restoreVersion = async (req, res) => {
  try {
    const { id, versionId } = req.params;
    const project = await Project.findById(id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    const targetVersion = project.versions.find(
      (v, idx) => v._id?.toString() === versionId || idx.toString() === versionId
    );

    if (!targetVersion || !targetVersion.snapshot) {
      return res.status(400).json({ message: 'Version snapshot not found' });
    }

    project.academicData = targetVersion.snapshot;
    await project.save();

    await Document.updateMany({ project: project._id }, { needsSync: true });

    res.json(project);
  } catch (error) {
    res.status(500).json({ message: 'Error restoring version', error: error.message });
  }
};

// Task 3.7: Supervisor Review Mode & Comments
export const addComment = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    project.comments.push({
      user: req.user._id,
      userName: req.user.name,
      section: req.body.section || 'General',
      text: req.body.text,
      type: req.body.type || 'comment',
      createdAt: new Date(),
    });
    await project.save();
    res.json(project);
  } catch (error) {
    res.status(400).json({ message: 'Error adding comment', error: error.message });
  }
};

export const updateProjectStatus = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    if (req.body.status) project.status = req.body.status;
    await project.save();
    res.json(project);
  } catch (error) {
    res.status(400).json({ message: 'Error updating status', error: error.message });
  }
};

export const inviteCollaborator = async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    project.collaborators.push({
      email: req.body.email,
      role: req.body.role || 'viewer',
    });
    await project.save();
    res.json(project.collaborators);
  } catch (error) {
    res.status(400).json({ message: 'Error inviting collaborator', error: error.message });
  }
};

export const getDashboardStats = async (req, res) => {
  try {
    const projects = await Project.find({ owner: req.user._id });
    const documents = await Document.find({ owner: req.user._id });

    res.json({
      projectCount: projects.length,
      documentCount: documents.length,
      recentActivity: projects.slice(0, 5),
    });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching stats', error: error.message });
  }
};
