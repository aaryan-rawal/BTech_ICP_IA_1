import mongoose from 'mongoose';

const snapshotRepoSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    homepage: { type: String, default: null },
    stars: { type: Number, default: 0 },
    forks: { type: Number, default: 0 },
    language: { type: String, default: null },
    topics: { type: [String], default: [] },
    isFork: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    size: { type: Number, default: 0 },
    pushedAt: { type: String, required: true },
    readmeExcerpt: { type: String, default: null },
    etag: { type: String, default: null },
  },
  { _id: false }
);

const snapshotSchema = new mongoose.Schema(
  {
    githubUsername: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    profile: {
      name: { type: String, required: true },
      username: { type: String, required: true },
      avatarUrl: { type: String, required: true },
      location: { type: String, default: undefined },
      blog: { type: String, default: undefined },
      followers: { type: Number, default: 0 },
      publicRepos: { type: Number, default: 0 },
      githubUrl: { type: String, required: true },
      bio: { type: String, default: null },
    },
    repos: { type: [snapshotRepoSchema], default: [] },
    languages: { type: mongoose.Schema.Types.Mixed, default: {} },
    contributions: { type: mongoose.Schema.Types.Mixed, default: undefined },
    etags: { type: mongoose.Schema.Types.Mixed, default: {} },
    fetchedAt: { type: Date, required: true, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

// MongoDB TTL index removes expired cached snapshots automatically
snapshotSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Snapshot = mongoose.models.Snapshot || mongoose.model('Snapshot', snapshotSchema);
export default Snapshot;
