import mongoose from 'mongoose';

const templateSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      enum: ['minimal', 'bento', 'terminal'],
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    previewImage: {
      type: String,
      default: '',
    },
    defaultTheme: {
      accent: { type: String, default: '#4F46E5' },
      mode: { type: String, enum: ['light', 'dark'], default: 'dark' },
      fontPair: { type: String, default: 'inter-jetbrains' },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

const Template = mongoose.models.Template || mongoose.model('Template', templateSchema);
export default Template;
