import mongoose from 'mongoose';

const contractSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    vendor: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      default: null,
      maxlength: 2000,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
      maxlength: 6,
    },
    billingFrequency: {
      type: String,
      enum: ['Monthly', 'Quarterly', 'Half-yearly', 'Yearly', 'One-time'],
      default: 'Monthly',
    },
    startDate: {
      type: Date,
      required: true,
    },
    renewalDate: {
      type: Date,
      required: true,
    },
    cancellationDeadline: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['Active', 'Pending', 'Expiring', 'Cancelled'],
      default: 'Active',
    },
    owner: {
      type: String,
      default: null,
      maxlength: 120,
    },
    notes: {
      type: String,
      default: null,
      maxlength: 4000,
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
        return ret;
      },
    },
  }
);

contractSchema.index({ userId: 1, status: 1 });
contractSchema.index({ userId: 1, renewalDate: 1 });
contractSchema.index({ userId: 1, category: 1 });
contractSchema.index({ userId: 1, vendor: 1 });

export const Contract = mongoose.model('Contract', contractSchema);
