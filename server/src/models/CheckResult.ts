import { Schema, model } from 'mongoose';
import { env } from '../config/env';

const checkResultSchema = new Schema({
  monitor: { type: Schema.Types.ObjectId, ref: 'Monitor', required: true },
  status: { type: String, enum: ['up', 'down'] as const, required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, required: true, min: 0, validate: Number.isInteger },
  errorMessage: { type: String, maxlength: 500, default: null },
  checkedAt: { type: Date, required: true, default: Date.now },
});

checkResultSchema.index({ monitor: 1, checkedAt: -1 });
checkResultSchema.index({ checkedAt: 1 }, { expireAfterSeconds: env.checkRetentionDays * 86400 });

export const CheckResult = model('CheckResult', checkResultSchema);
