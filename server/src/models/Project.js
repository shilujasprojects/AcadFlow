import mongoose from 'mongoose';

const teamMemberSchema = new mongoose.Schema({
  name: String,
  registerNumber: String,
  role: String,
});

const deadlineSchema = new mongoose.Schema({
  label: String,
  date: Date,
  type: { type: String, enum: ['submission', 'presentation', 'review', 'internal'] },
});

const versionSchema = new mongoose.Schema({
  version: Number,
  label: String,
  snapshot: mongoose.Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now },
});

const collaboratorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  role: { type: String, enum: ['owner', 'editor', 'commenter', 'viewer'], default: 'viewer' },
  email: String,
  invitedAt: { type: Date, default: Date.now },
});

const commentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  userName: String,
  section: String,
  text: String,
  type: { type: String, enum: ['comment', 'guide', 'suggestion'], default: 'comment' },
  createdAt: { type: Date, default: Date.now },
});

// Structured academic data — single source of truth
const academicDataSchema = new mongoose.Schema({
  projectTitle: { type: String, default: '' },
  studentName: { type: String, default: '' },
  registerNumber: { type: String, default: '' },
  institution: { type: String, default: '' },
  department: { type: String, default: '' },
  course: { type: String, default: '' },
  academicYear: { type: String, default: '' },
  guide: { type: String, default: '' },
  teamMembers: [teamMemberSchema],
  abstract: { type: String, default: '' },
  problemStatement: { type: String, default: '' },
  objectives: { type: String, default: '' },
  scope: { type: String, default: '' },
  methodology: { type: String, default: '' },
  technologies: { type: String, default: '' },
  modules: { type: String, default: '' },
  literatureReview: { type: String, default: '' },
  existingSystem: { type: String, default: '' },
  proposedSystem: { type: String, default: '' },
  systemArchitecture: { type: String, default: '' },
  implementation: { type: String, default: '' },
  results: { type: String, default: '' },
  testing: { type: String, default: '' },
  conclusion: { type: String, default: '' },
  futureScope: { type: String, default: '' },
  references: { type: String, default: '' },
});

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'in-progress', 'review', 'completed'], default: 'draft' },
    academicData: { type: academicDataSchema, default: () => ({}) },
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Template' },
    formattingPreset: {
      name: { type: String, default: 'University Standard' },
      fontFamily: { type: String, default: 'Times New Roman' },
      fontSize: { type: Number, default: 12 },
      lineSpacing: { type: Number, default: 1.5 },
      marginTop: { type: Number, default: 1 },
      marginBottom: { type: Number, default: 1 },
      marginLeft: { type: Number, default: 1.25 },
      marginRight: { type: Number, default: 1.25 },
      headingNumbering: { type: Boolean, default: true },
      pageNumbering: { type: Boolean, default: true },
    },
    deadlines: [deadlineSchema],
    versions: [versionSchema],
    collaborators: [collaboratorSchema],
    comments: [commentSchema],
    institutionFormat: { type: String, default: '' },
  },
  { timestamps: true }
);

export default mongoose.model('Project', projectSchema);
