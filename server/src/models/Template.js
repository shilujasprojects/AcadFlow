import mongoose from 'mongoose';

const blueprintHeadingSchema = new mongoose.Schema(
  {
    level: { type: Number, default: 1 },
    title: { type: String, default: '' },
    optional: { type: Boolean, default: true },
  },
  { _id: false }
);

const blueprintPageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    pageType: {
      type: String,
      enum: [
        'title_page',
        'declaration',
        'certificate',
        'acknowledgement',
        'abstract',
        'toc',
        'list_of_figures',
        'list_of_tables',
        'abbreviations',
        'notations',
        'chapter',
        'summary',
        'references',
        'custom',
      ],
      required: true,
    },
    title: { type: String, required: true },
    optional: { type: Boolean, default: true },
    isChapterContinuation: { type: Boolean, default: false },
    chapterTitle: { type: String, default: '' },
    headings: [blueprintHeadingSchema],
    defaultContent: { type: String, default: '' },
    settingsOverrides: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false }
);

const formattingRulesSchema = new mongoose.Schema(
  {
    paperSize: { type: String, enum: ['A4', 'Letter'], default: 'A4' },
    orientation: { type: String, enum: ['portrait', 'landscape'], default: 'portrait' },
    fontFamily: { type: String, default: 'Times New Roman' },
    fontSize: { type: Number, default: 12 },
    headingFontSize: { type: Number, default: 14 },
    lineSpacing: { type: Number, default: 1.5 },
    paragraphSpacing: { type: Number, default: 8 },
    alignment: { type: String, enum: ['justify', 'left', 'center', 'right'], default: 'justify' },
    margins: {
      top: { type: Number, default: 25.4 },
      bottom: { type: Number, default: 25.4 },
      left: { type: Number, default: 31.75 },
      right: { type: Number, default: 25.4 },
    },
    preliminaryNumbering: { type: String, enum: ['roman', 'none'], default: 'roman' },
    mainNumbering: { type: String, enum: ['arabic', 'none'], default: 'arabic' },
    unnumberedPageTypes: {
      type: [String],
      default: ['title_page', 'declaration', 'certificate'],
    },
    citationStyle: { type: String, enum: ['IEEE', 'APA', 'MLA', 'Chicago', 'Custom'], default: 'IEEE' },
  },
  { _id: false }
);

const templateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    templateScope: {
      type: String,
      enum: ['general', 'department', 'institutional', 'custom'],
      default: 'general',
    },
    reportType: {
      type: String,
      enum: ['project_report', 'seminar_report', 'thesis', 'mini_project', 'lab_report', 'custom'],
      default: 'project_report',
    },
    category: {
      type: String,
      default: 'Project Report',
    },
    documentType: {
      type: String,
      enum: ['report', 'presentation', 'poster', 'assignment', 'thesis', 'seminar'],
      default: 'report',
    },
    academicLevel: {
      type: String,
      enum: ['Higher Secondary', 'Undergraduate', 'Postgraduate', 'Research', 'All'],
      default: 'All',
    },
    style: { type: String, default: 'Academic Standard' },
    recommended: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    isPublic: { type: Boolean, default: true },
    isSystem: { type: Boolean, default: false },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    institution: { type: String, default: '' },
    guidelinesSummary: { type: String, default: '' },
    approvedSampleFilename: { type: String, default: '' },
    department: { type: String, default: 'General' },
    departments: [String],
    previewColor: { type: String, default: '#1e3a8a' },
    formattingRules: { type: formattingRulesSchema, default: () => ({}) },
    pageBlueprint: { type: [blueprintPageSchema], default: () => [] },
    // Legacy compatibility fields
    sections: [{ title: String, order: Number, required: Boolean }],
    formatting: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model('Template', templateSchema);
