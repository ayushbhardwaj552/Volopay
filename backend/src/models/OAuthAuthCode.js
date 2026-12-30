import mongoose from 'mongoose';

const oauthAuthCodeSchema = new mongoose.Schema(
  {
    codeHash: {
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
    redirectUri: {
      type: String,
      required: true,
    },
    codeChallenge: {
      type: String,
      required: true,
    },
    codeChallengeMethod: {
      type: String,
      default: 'S256',
    },
    scope: {
      type: String,
      default: 'mcp',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Automatically expire old authorization codes after expiration
oauthAuthCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });

export const OAuthAuthCode = mongoose.model('OAuthAuthCode', oauthAuthCodeSchema);
