import mongoose from 'mongoose';
import { encrypt, decrypt } from '../utils/encryption.js';

const googleTokenSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
      index: true,
    },
    // Encrypted access token
    accessTokenEncrypted: { type: String, required: true },
    accessTokenIv: { type: String, required: true },
    accessTokenTag: { type: String, required: true },

    // Encrypted refresh token
    refreshTokenEncrypted: { type: String },
    refreshTokenIv: { type: String },
    refreshTokenTag: { type: String },

    expiryDate: { type: Date },
    accountName: { type: String, trim: true },
    locationName: { type: String, trim: true },
    locationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Location' },
    scope: { type: String },
    status: {
      type: String,
      enum: ['connected', 'disconnected', 'expired', 'revoked'],
      default: 'connected',
    },
    lastRefreshAt: { type: Date },
    lastError: { type: String },
  },
  { timestamps: true }
);

// Method to set encrypted access token
googleTokenSchema.methods.setAccessToken = function (plainToken) {
  if (!plainToken) return;
  const enc = encrypt(plainToken);
  this.accessTokenEncrypted = enc.encrypted;
  this.accessTokenIv = enc.iv;
  this.accessTokenTag = enc.authTag;
};

// Method to get decrypted access token
googleTokenSchema.methods.getAccessToken = function () {
  if (!this.accessTokenEncrypted) return null;
  return decrypt({
    encrypted: this.accessTokenEncrypted,
    iv: this.accessTokenIv,
    authTag: this.accessTokenTag,
  });
};

// Method to set encrypted refresh token
googleTokenSchema.methods.setRefreshToken = function (plainToken) {
  if (!plainToken) return;
  const enc = encrypt(plainToken);
  this.refreshTokenEncrypted = enc.encrypted;
  this.refreshTokenIv = enc.iv;
  this.refreshTokenTag = enc.authTag;
};

// Method to get decrypted refresh token
googleTokenSchema.methods.getRefreshToken = function () {
  if (!this.refreshTokenEncrypted) return null;
  return decrypt({
    encrypted: this.refreshTokenEncrypted,
    iv: this.refreshTokenIv,
    authTag: this.refreshTokenTag,
  });
};

export default mongoose.model('GoogleToken', googleTokenSchema);
