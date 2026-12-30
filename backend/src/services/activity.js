import { Activity } from '../models/index.js';

export async function logActivity({ userId, action, description, source = 'WEB' }) {
  try {
    await Activity.create({
      userId,
      action,
      description,
      source,
    });
  } catch (err) {
    console.error('[Activity] Failed to log activity:', err.message);
  }
}
