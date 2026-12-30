import { Attempt } from './models.js';

const WINDOW_MS = 15 * 60 * 1000;

// Counts are kept in MongoDB so the limit holds across Cloud Run instances.
// Returns true when this attempt is over the limit.
export async function isOverLimit(key, limit) {
  const window = Math.floor(Date.now() / WINDOW_MS);
  const attempt = await Attempt.findOneAndUpdate(
    { _id: `${key}:${window}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * WINDOW_MS) } },
    { upsert: true, returnDocument: 'after' },
  );
  return attempt.count > limit;
}
