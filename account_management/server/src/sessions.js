import { createHash, randomBytes } from 'node:crypto';
import { Session, User } from './models.js';

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function createSessionHelpers({ secureCookies }) {
  // Browsers only accept the __Host- prefix over HTTPS.
  const cookieName = secureCookies ? '__Host-session' : 'session';
  const cookieOptions = { httpOnly: true, secure: secureCookies, sameSite: 'lax', path: '/' };

  function readToken(req) {
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const [name, value] = part.trim().split('=');
      if (name === cookieName && value) return value;
    }
    return null;
  }

  async function startSession(res, userId) {
    const token = randomBytes(32).toString('base64url');
    await Session.create({
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_MS),
    });
    res.cookie(cookieName, token, { ...cookieOptions, maxAge: SESSION_MS });
  }

  async function endSession(req, res) {
    const token = readToken(req);
    if (token) await Session.deleteOne({ tokenHash: hashToken(token) });
    res.clearCookie(cookieName, cookieOptions);
  }

  async function requireUser(req, res, next) {
    const token = readToken(req);
    const session =
      token &&
      (await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }));
    const user = session && (await User.findById(session.userId));
    if (!user) return res.status(401).json({ error: 'Please sign in.' });
    req.user = user;
    next();
  }

  return { startSession, endSession, requireUser };
}
