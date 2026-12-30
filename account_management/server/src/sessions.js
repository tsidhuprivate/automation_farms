import { createHash, randomBytes } from 'node:crypto';
import { Session, User } from './models.js';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function createCookies(secure) {
  // Browsers only accept the __Host- prefix over HTTPS.
  const fullName = (name) => (secure ? `__Host-${name}` : name);
  const options = { httpOnly: true, secure, sameSite: 'lax', path: '/' };

  return {
    read(req, name) {
      for (const part of (req.headers.cookie ?? '').split(';')) {
        const [key, value] = part.trim().split('=');
        if (key === fullName(name) && value) return value;
      }
      return null;
    },
    set: (res, name, value, maxAge) => res.cookie(fullName(name), value, { ...options, maxAge }),
    clear: (res, name) => res.clearCookie(fullName(name), options),
  };
}

export function createSessions(cookies) {
  async function findUser(req) {
    const token = cookies.read(req, 'session');
    const session =
      token &&
      (await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }));
    const user = session && (await User.findById(session.userId));
    return user ? { user, session } : null;
  }

  async function start(req, res, userId, { viaGoogle = false } = {}) {
    await end(req, res);
    const token = randomBytes(32).toString('base64url');
    const session = await Session.create({
      tokenHash: hashToken(token),
      userId,
      viaGoogle,
      expiresAt: new Date(Date.now() + SESSION_MS),
    });
    cookies.set(res, 'session', token, SESSION_MS);
    return session;
  }

  async function end(req, res) {
    const token = cookies.read(req, 'session');
    if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
    cookies.clear(res, 'session');
  }

  async function requireUser(req, res, next) {
    const found = await findUser(req);
    if (!found) return res.status(401).json({ error: 'Please sign in.' });
    Object.assign(req, found);
    next();
  }

  return { findUser, start, end, requireUser };
}
