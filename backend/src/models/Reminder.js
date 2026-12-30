import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: true,
      index: true,
    },
    reminderDate: {
      type: Date,
      required: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['Pending', 'Sent', 'Completed'],
      default: 'Pending',
    },
    sentAt: {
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
        ret.contractId = ret.contractId?.toString?.() ?? ret.contractId;
        delete ret._id;
        return ret;
      },
    },
  }
);

reminderSchema.index({ userId: 1, status: 1 });
reminderSchema.index({ reminderDate: 1, status: 1 });

export const Reminder = mongoose.model('Reminder', reminderSchema);
