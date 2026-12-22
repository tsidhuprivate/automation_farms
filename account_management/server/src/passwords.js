import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

// One of the scrypt settings recommended by the OWASP Password Storage Cheat
// Sheet. Uses about 32 MB of memory per hash.
const N = 2 ** 15;
const r = 8;
const p = 3;
const KEY_LENGTH = 32;

const derive = (password, salt, options, length) =>
  scryptAsync(password.normalize('NFKC'), salt, length, {
    ...options,
    maxmem: 256 * options.N * options.r,
  });

// The settings are stored with each hash so they can be raised later without
// breaking existing accounts.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N, r, p }, KEY_LENGTH);
  return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const [, storedN, storedR, storedP, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(
    password,
    Buffer.from(salt, 'base64'),
    { N: Number(storedN), r: Number(storedR), p: Number(storedP) },
    expected.length,
  );
  return timingSafeEqual(actual, expected);
}
