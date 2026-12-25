import User from '../models/User.js';
import Project from '../models/Project.js';
import Document from '../models/Document.js';
import Template from '../models/Template.js';

export const getAdminStats = async (req, res) => {
  const [userCount, studentCount, projectCount, documentCount, templateCount] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'student' }),
    Project.countDocuments(),
    Document.countDocuments(),
    Template.countDocuments({ active: true }),
  ]);

  res.json({
    users: userCount,
    students: studentCount,
    projects: projectCount,
    documents: documentCount,
    templates: templateCount,
    aiUsage: 0,
  });
};

export const getAllUsers = async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json(users);
};

export const updateUserRole = async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true }).select('-password');
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
};

export const getAllProjects = async (req, res) => {
  const projects = await Project.find().populate('owner', 'name email').sort({ updatedAt: -1 });
  res.json(projects);
};

export const getAllDocuments = async (req, res) => {
  const documents = await Document.find().populate('owner', 'name email').populate('project', 'title').sort({ updatedAt: -1 });
  res.json(documents);
};
