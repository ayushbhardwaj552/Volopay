import mongoose from 'mongoose';

const oauthAccessTokenSchema = new mongoose.Schema(
  {
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    clientId: {
      type: String,
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    scope: {
      type: String,
      default: 'mcp',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

oauthAccessTokenSchema.index({ userId: 1, revokedAt: 1 });
oauthAccessTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

export const OAuthAccessToken = mongoose.model('OAuthAccessToken', oauthAccessTokenSchema);
