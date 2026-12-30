import mongoose from 'mongoose';

const oauthClientSchema = new mongoose.Schema(
  {
    clientId: {
      type: String,
      required: true,
      unique: true,
    },
    clientSecretHash: {
      type: String,
      default: null,
    },
    clientName: {
      type: String,
      default: 'Claude Custom Connector',
    },
    redirectUris: {
      type: [String],
      required: true,
    },
    grantTypes: {
      type: [String],
      default: ['authorization_code'],
    },
    tokenEndpointAuthMethod: {
      type: String,
      default: 'none',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.clientSecretHash;
        return ret;
      },
    },
  }
);

export const OAuthClient = mongoose.model('OAuthClient', oauthClientSchema);
