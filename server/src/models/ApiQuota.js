import mongoose from 'mongoose';

const apiQuotaSchema = new mongoose.Schema(
  {
    tokenType: {
      type: String,
      enum: ['APP', 'OAUTH', 'UNAUTHENTICATED'],
      required: true,
    },
    remaining: { type: Number, required: true },
    limit: { type: Number, default: null },
    resetAt: { type: Date, required: true },
    sampledAt: { type: Date, default: Date.now, index: true },
  },
  { versionKey: false }
);

apiQuotaSchema.index({ tokenType: 1, sampledAt: -1 });

const ApiQuota = mongoose.models.ApiQuota || mongoose.model('ApiQuota', apiQuotaSchema);
export default ApiQuota;
