import mongoose from 'mongoose';

const editableStringSchema = new mongoose.Schema(
  {
    value: { type: String, default: '' },
    isEdited: { type: Boolean, default: false },
  },
  { _id: false },
);

const projectSchema = new mongoose.Schema(
  {
    repoId: { type: Number, default: null },
    title: { type: String, required: true, trim: true },
    description: { type: editableStringSchema, default: () => ({ value: '', isEdited: false }) },
    tags: { type: [String], default: [] },
    liveUrl: { type: String, default: '' },
    repoUrl: { type: String, default: '' },
    image: { type: String, default: '' },
    stars: { type: Number, default: 0 },
    language: { type: String, default: '' },
    featured: { type: Boolean, default: false },
    visible: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    missing: { type: Boolean, default: false },
    lowConfidence: { type: Boolean, default: false },
  },
  { _id: false },
);

const sectionItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '' },
    startDate: { type: String, default: '' },
    endDate: { type: String, default: '' },
    description: { type: String, default: '' },
    url: { type: String, default: '' },
  },
  { _id: false },
);

const sectionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['EXPERIENCE', 'EDUCATION', 'ACHIEVEMENT', 'SKILLS', 'LINKS'],
      required: true,
    },
    items: { type: [sectionItemSchema], default: [] },
  },
  { _id: false },
);

const languageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    bytes: { type: Number, default: 0 },
    percent: { type: Number, default: 0 },
  },
  { _id: false },
);

const portfolioSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[a-z0-9-]{3,30}$/,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'GENERATING', 'READY', 'FAILED', 'PUBLISHED', 'TAKEN_DOWN'],
      default: 'DRAFT',
      index: true,
    },
    failureReason: {
      type: String,
      default: null,
    },
    profile: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        name: '',
        username: '',
        avatarUrl: '',
        location: '',
        blog: '',
        followers: 0,
        publicRepos: 0,
        githubUrl: '',
      }),
    },
    headline: {
      type: editableStringSchema,
      default: () => ({ value: '', isEdited: false }),
    },
    bio: {
      type: editableStringSchema,
      default: () => ({ value: '', isEdited: false }),
    },
    projects: {
      type: [projectSchema],
      default: [],
    },
    languages: {
      type: [languageSchema],
      default: [],
    },
    contributions: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
    sections: {
      type: [sectionSchema],
      default: [],
    },
    templateId: {
      type: String,
      enum: ['minimal', 'bento', 'terminal'],
      default: 'minimal',
    },
    theme: {
      accent: { type: String, default: '#4F46E5' },
      mode: { type: String, enum: ['light', 'dark'], default: 'dark' },
      fontPair: { type: String, default: 'inter-jetbrains' },
    },
    snapshotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Snapshot',
      default: null,
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    takedown: {
      reason: { type: String, default: null },
      at: { type: Date, default: null },
      by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    },
  },
  {
    timestamps: true,
  },
);

const Portfolio = mongoose.models.Portfolio || mongoose.model('Portfolio', portfolioSchema);
export default Portfolio;
