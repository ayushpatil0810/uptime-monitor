import { Schema, model } from 'mongoose';

export const ALLOWED_INTERVALS = [1, 5, 10, 30] as const;
const MONITOR_STATUSES = ['up', 'down', 'pending'] as const;

const monitorSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    url: { type: String, required: true, trim: true, maxlength: 2048, match: /^https?:\/\//i },
    intervalMinutes: { type: Number, required: true, enum: ALLOWED_INTERVALS, default: 5 },
    isActive: { type: Boolean, required: true, default: true },
    lastStatus: { type: String, required: true, enum: MONITOR_STATUSES, default: 'pending' },
    lastCheckedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

monitorSchema.index({ user: 1, createdAt: -1 });
monitorSchema.index({ isActive: 1, lastCheckedAt: 1 });

export const Monitor = model('Monitor', monitorSchema);
