import mongoose from 'mongoose';

const referenceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
    type: {
      type: String,
      enum: ['book', 'journal', 'conference', 'website', 'research', 'doi'],
      default: 'book',
    },
    title: { type: String, required: true },
    authors: [String],
    year: String,
    publisher: String,
    journal: String,
    volume: String,
    issue: String,
    pages: String,
    doi: String,
    url: String,
    citationStyle: { type: String, enum: ['APA', 'IEEE', 'MLA', 'Chicago'], default: 'APA' },
    notes: String,
  },
  { timestamps: true }
);

export default mongoose.model('Reference', referenceSchema);
