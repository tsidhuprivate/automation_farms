import { createHash } from 'node:crypto';
import argon2 from 'argon2';

// Settings recommended by the OWASP Password Storage Cheat Sheet. Each hash
// records its own salt and settings, so these can be raised later.
const SETTINGS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password) => argon2.hash(password.normalize('NFKC'), SETTINGS);

export const verifyPassword = (password, hash) => argon2.verify(hash, password.normalize('NFKC'));

// Looks the password up in the Have I Been Pwned list of leaked passwords. Only
// the first 5 characters of its SHA-1 hash are sent, so the service cannot tell
// which password was checked.
export async function isLeakedPassword(password) {
  const hash = createHash('sha1').update(password).digest('hex').toUpperCase();
  try {
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    return isInRange(await response.text(), hash.slice(5));
  } catch (error) {
    // Do not stop people signing up when the service is unavailable.
    console.warn(`Leaked password check skipped: ${error.message}`);
    return false;
  }
}

// Padding entries have a count of 0 and are not real matches.
export const isInRange = (list, suffix) =>
  list.split('\n').some((line) => {
    const [entry, count] = line.trim().split(':');
    return entry === suffix && Number(count) > 0;
  });
