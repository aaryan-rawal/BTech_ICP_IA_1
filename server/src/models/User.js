import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    githubId: {
      type: String,
      unique: true,
      sparse: true,
    },
    githubUsername: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    githubToken: {
      type: String,
      select: false,
    },
    role: {
      type: String,
      enum: ['ADMIN', 'CREATOR'],
      default: 'CREATOR',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.githubToken;
        delete ret.__v;
        return ret;
      },
    },
  },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;
