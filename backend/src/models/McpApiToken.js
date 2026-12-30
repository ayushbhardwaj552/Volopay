import mongoose from 'mongoose';

const mcpApiTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      default: 'Default MCP Token',
      trim: true,
      maxlength: 80,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    tokenPrefix: {
      type: String,
      required: true,
    },
    lastUsedAt: {
      type: Date,
      default: null,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        ret.userId = ret.userId?.toString?.() ?? ret.userId;
        delete ret._id;
        delete ret.tokenHash;
        return ret;
      },
    },
  }
);

mcpApiTokenSchema.index({ userId: 1, revokedAt: 1 });

export const McpApiToken = mongoose.model('McpApiToken', mcpApiTokenSchema);
