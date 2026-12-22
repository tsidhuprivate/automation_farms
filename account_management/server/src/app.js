import express from 'express';
import path from 'node:path';
import { Session, User } from './models.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { isOverLimit } from './rate_limit.js';
import { createSessionHelpers } from './sessions.js';

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;
const TOO_MANY = 'Too many attempts. Please wait 15 minutes and try again.';

const isText = (value) => typeof value === 'string';

function passwordProblem(password, username) {
  if (!isText(password) || password.length < PASSWORD_MIN) {
    return `Use a password of at least ${PASSWORD_MIN} characters.`;
  }
  if (password.length > PASSWORD_MAX) {
    return `Use a password of at most ${PASSWORD_MAX} characters.`;
  }
  if (password.toLowerCase() === username.toLowerCase()) {
    return 'Your password cannot be the same as your username.';
  }
  return null;
}

const publicUser = (user) => ({ username: user.username, createdAt: user.createdAt });

export async function createApp({ secureCookies, trustProxy = 0, clientDir }) {
  const app = express();
  const { startSession, endSession, requireUser } = createSessionHelpers({ secureCookies });
  // Checked when a username does not exist, so that sign-in takes the same time
  // either way and does not reveal which usernames are taken.
  const dummyHash = await hashPassword('no account has this password');

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'Referrer-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
    });
    if (secureCookies) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  const api = express.Router();
  api.use(express.json({ limit: '10kb' }));
  api.use((req, res, next) => {
    req.body ??= {};
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Checks the signed-in user's password before a sensitive change.
  async function confirmPassword(req, res, password) {
    if (await isOverLimit(`confirm:${req.user.id}`, 10)) {
      res.status(429).json({ error: TOO_MANY });
      return false;
    }
    if (
      !isText(password) ||
      password.length > PASSWORD_MAX ||
      !(await verifyPassword(password, req.user.passwordHash))
    ) {
      res.status(403).json({ error: 'Your current password is incorrect.' });
      return false;
    }
    return true;
  }

  api.get('/health', (req, res) => res.json({ ok: true }));

  api.post('/account', async (req, res) => {
    const { username, password } = req.body;
    if (!isText(username) || !USERNAME_PATTERN.test(username)) {
      return res.status(400).json({
        error: 'Use 3 to 30 letters, numbers or underscores for your username.',
      });
    }
    const problem = passwordProblem(password, username);
    if (problem) return res.status(400).json({ error: problem });
    if (await isOverLimit(`create:${req.ip}`, 20)) {
      return res.status(429).json({ error: TOO_MANY });
    }

    let user;
    try {
      user = await User.create({
        username,
        usernameKey: username.toLowerCase(),
        passwordHash: await hashPassword(password),
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res.status(409).json({ error: 'That username is taken.' });
    }
    await startSession(res, user.id);
    res.status(201).json(publicUser(user));
  });

  api.post('/session', async (req, res) => {
    const { username, password } = req.body;
    if (!isText(username) || !isText(password) || !username || !password) {
      return res.status(400).json({ error: 'Enter your username and password.' });
    }
    const usernameKey = username.trim().toLowerCase();
    const wrong = () => res.status(401).json({ error: 'Incorrect username or password.' });
    if (!USERNAME_PATTERN.test(usernameKey) || password.length > PASSWORD_MAX) return wrong();

    const overAddressLimit = await isOverLimit(`sign_in:${req.ip}`, 50);
    const overAccountLimit = await isOverLimit(`sign_in:${req.ip}:${usernameKey}`, 10);
    if (overAddressLimit || overAccountLimit) return res.status(429).json({ error: TOO_MANY });

    const user = await User.findOne({ usernameKey });
    const correct = await verifyPassword(password, user?.passwordHash ?? dummyHash);
    if (!user || !correct) return wrong();

    await endSession(req, res);
    await startSession(res, user.id);
    res.json(publicUser(user));
  });

  api.delete('/session', async (req, res) => {
    await endSession(req, res);
    res.status(204).end();
  });

  api.get('/account', requireUser, (req, res) => res.json(publicUser(req.user)));

  api.put('/account/password', requireUser, async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const problem = passwordProblem(newPassword, req.user.username);
    if (problem) return res.status(400).json({ error: problem });
    if (!(await confirmPassword(req, res, currentPassword))) return;

    req.user.passwordHash = await hashPassword(newPassword);
    await req.user.save();
    // Sign out every device, then keep this one signed in.
    await Session.deleteMany({ userId: req.user._id });
    await startSession(res, req.user.id);
    res.json(publicUser(req.user));
  });

  api.delete('/account', requireUser, async (req, res) => {
    if (!(await confirmPassword(req, res, req.body.password))) return;
    await User.deleteOne({ _id: req.user._id });
    await Session.deleteMany({ userId: req.user._id });
    await endSession(req, res);
    res.status(204).end();
  });

  api.use((req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use('/api', api);

  if (clientDir) {
    app.use(express.static(clientDir));
    // Every other address is a page handled by React.
    app.get('/{*path}', (req, res) => res.sendFile(path.join(clientDir, 'index.html')));
  }

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({
      error: status === 500 ? 'Something went wrong. Please try again.' : 'Invalid request.',
    });
  });

  return app;
}
