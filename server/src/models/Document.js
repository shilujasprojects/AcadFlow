import mongoose from 'mongoose';

const blockSchema = new mongoose.Schema({
  id: String,
  type: {
    type: String,
    enum: ['heading', 'paragraph', 'image', 'table', 'chart', 'quote', 'code', 'citation', 'pageBreak', 'figure', 'caption'],
    default: 'paragraph',
  },
  content: String,
  level: { type: Number, default: 1 },
  order: Number,
  settings: mongoose.Schema.Types.Mixed,
});

const sectionSchema = new mongoose.Schema({
  id: String,
  title: String,
  order: Number,
  blocks: [blockSchema],
  enabled: { type: Boolean, default: true },
  customized: { type: Boolean, default: false },
});

const pageSettingsSchema = new mongoose.Schema(
  {
    fontFamily: { type: String, default: 'Times New Roman' },
    fontSize: { type: Number, default: 12 },
    lineSpacing: { type: Number, default: 1.5 },
    paragraphSpacing: { type: Number, default: 8 },
    alignment: { type: String, enum: ['justify', 'left', 'center', 'right'], default: 'justify' },
    marginTop: { type: Number, default: 25.4 },
    marginBottom: { type: Number, default: 25.4 },
    marginLeft: { type: Number, default: 31.75 },
    marginRight: { type: Number, default: 25.4 },
    showPageNumber: { type: Boolean, default: true },
    numberingGroup: { type: String, enum: ['none', 'roman', 'arabic'], default: 'arabic' },
  },
  { _id: false }
);

const documentPageSchema = new mongoose.Schema(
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
    order: { type: Number, default: 0 },
    settings: { type: pageSettingsSchema, default: () => ({}) },
    data: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: false },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    type: {
      type: String,
      enum: ['report', 'presentation', 'poster', 'assignment', 'thesis', 'seminar', 'certificate', 'other'],
      default: 'report',
    },
    builderMode: {
      type: String,
      enum: ['section-based', 'page-based'],
      default: 'section-based',
    },
    reportKind: {
      type: String,
      enum: ['project_report', 'seminar_report', 'thesis', 'mini_project', 'lab_report', 'custom'],
      default: 'project_report',
    },
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: 'Template' },
    sections: [sectionSchema],
    pages: [documentPageSchema],
    docSettings: {
      paperSize: { type: String, default: 'A4' },
      orientation: { type: String, default: 'portrait' },
      defaultFontFamily: { type: String, default: 'Times New Roman' },
      defaultFontSize: { type: Number, default: 12 },
      defaultLineSpacing: { type: Number, default: 1.5 },
      citationStyle: { type: String, default: 'IEEE' },
    },
    lastSyncedAt: Date,
    needsSync: { type: Boolean, default: false },
    exportFormats: [{ type: String, enum: ['docx', 'pdf', 'pptx', 'png'] }],
    status: { type: String, enum: ['draft', 'generated', 'exported'], default: 'draft' },
  },
  { timestamps: true }
);

export default mongoose.model('Document', documentSchema);
