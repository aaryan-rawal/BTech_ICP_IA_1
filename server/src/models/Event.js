import mongoose from 'mongoose';

const ONE_HUNDRED_EIGHTY_DAYS_SEC = 180 * 24 * 60 * 60;

const eventSchema = new mongoose.Schema(
  {
    portfolioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Portfolio',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['VIEW', 'RESUME_DOWNLOAD', 'PROJECT_CLICK'],
      required: true,
      index: true,
    },
    projectId: {
      type: String,
      default: null,
    },
    referrer: {
      type: String,
      default: null,
    },
    visitorHash: {
      type: String,
      default: null,
    },
    at: {
      type: Date,
      default: Date.now,
      expires: ONE_HUNDRED_EIGHTY_DAYS_SEC,
    },
  },
  {
    versionKey: false,
  },
);

eventSchema.index({ portfolioId: 1, type: 1, visitorHash: 1, at: -1 });
eventSchema.index({ portfolioId: 1, at: -1 });

const Event = mongoose.models.Event || mongoose.model('Event', eventSchema);
export default Event;
