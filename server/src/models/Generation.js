import mongoose from 'mongoose';

const stepSchema = new mongoose.Schema(
  {
    step: {
      type: String,
      enum: ['FETCH_PROFILE', 'FETCH_REPOS', 'FETCH_READMES', 'AI_DESCRIBE', 'BUILD'],
      required: true,
    },
    status: {
      type: String,
      enum: ['running', 'done', 'error'],
      required: true,
    },
    ms: { type: Number, default: 0 },
    error: { type: String, default: undefined },
  },
  { _id: false }
);

const generationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    status: {
      type: String,
      enum: ['GENERATING', 'READY', 'FAILED'],
      default: 'GENERATING',
      index: true,
    },
    steps: { type: [stepSchema], default: [] },
    githubCalls: { type: Number, default: 0 },
    cacheHits: { type: Number, default: 0 },
    aiTokens: { type: Number, default: 0 },
    portfolioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Portfolio',
      default: null,
    },
    error: {
      code: { type: String, default: undefined },
      message: { type: String, default: undefined },
    },
    startedAt: { type: Date, default: Date.now },
    finishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

generationSchema.index({ createdAt: -1 });
generationSchema.index({ userId: 1, createdAt: -1 });

const Generation = mongoose.models.Generation || mongoose.model('Generation', generationSchema);
export default Generation;
