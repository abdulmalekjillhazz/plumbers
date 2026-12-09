import mongoose from 'mongoose';

const callSessionSchema = new mongoose.Schema(
  {
    callId: { type: String, required: true, unique: true, index: true },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    callerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    callerName: { type: String, trim: true, maxlength: 120 },
    callerRole: { type: String, trim: true, maxlength: 40 },
    callType: {
      type: String,
      enum: ['video', 'audio'],
      default: 'video',
    },
    status: {
      type: String,
      enum: ['ringing', 'accepted', 'connected', 'rejected', 'ended', 'missed'],
      default: 'ringing',
      index: true,
    },
    rejectReason: { type: String, trim: true, maxlength: 80 },
    offer: { type: mongoose.Schema.Types.Mixed, default: null },
    answer: { type: mongoose.Schema.Types.Mixed, default: null },
    callerCandidates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    calleeCandidates: { type: [mongoose.Schema.Types.Mixed], default: [] },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

callSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('CallSession', callSessionSchema);
