import path from 'node:path';
import express from 'express';
import { addGoogleRoutes } from './google_routes.js';
import { duplicateField, isDuplicate, Reset, Session, User } from './models.js';
import * as passwords from './passwords.js';
import { isOverLimit } from './rate_limit.js';
import { addResetRoutes } from './reset_routes.js';
import { createCookies, createSessions } from './sessions.js';

const { hashPassword, verifyPassword } = passwords;

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,30}$/;
const EMAIL_PATTERN = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;
const RECENT_MS = 10 * 60 * 1000;
const TOO_MANY = 'Too many attempts. Please wait 15 minutes and try again.';

const isText = (value) => typeof value === 'string';

const usernameProblem = (username) =>
  isText(username) && USERNAME_PATTERN.test(username)
    ? null
    : 'Use 3 to 30 letters, numbers or underscores for your username.';

const emailProblem = (email) =>
  isText(email) && email.length <= 254 && EMAIL_PATTERN.test(email)
    ? null
    : 'Enter a valid email address.';

const tooMany = (res) => res.status(429).json({ error: TOO_MANY });

function reportTaken(error, res) {
  if (!isDuplicate(error)) throw error;
  const email = duplicateField(error) === 'emailKey';
  res.status(409).json({
    error: email ? 'An account with that email already exists.' : 'That username is taken.',
  });
}

export async function createApp({
  secureCookies,
  trustProxy = 0,
  clientDir,
  google = null,
  mailer = null,
  publicUrl,
  isLeakedPassword = passwords.isLeakedPassword,
}) {
  const app = express();
  const cookies = createCookies(secureCookies);
  const sessions = createSessions(cookies);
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

  async function passwordProblem(password, username) {
    if (!isText(password) || password.length < PASSWORD_MIN) {
      return `Use a password of at least ${PASSWORD_MIN} characters.`;
    }
    if (password.length > PASSWORD_MAX) {
      return `Use a password of at most ${PASSWORD_MAX} characters.`;
    }
    if (password.toLowerCase() === username.toLowerCase()) {
      return 'Your password cannot be the same as your username.';
    }
    if (await isLeakedPassword(password)) {
      return 'That password has appeared in a data leak, so it is easy to guess. Choose another.';
    }
    return null;
  }

  const signedInWithGoogleRecently = (session) =>
    session.viaGoogle && Date.now() - session.createdAt < RECENT_MS;

  const describe = (user, session) => ({
    username: user.username,
    email: user.email,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleId),
    // Whether the pages should ask for the current password before a change.
    needsPassword: Boolean(user.passwordHash) && !signedInWithGoogleRecently(session),
  });

  // Before a sensitive change, makes sure the person at the keyboard is the owner:
  // either their password is right, or they signed in with Google moments ago.
  async function confirmIdentity(req, res, password) {
    if (signedInWithGoogleRecently(req.session)) return true;
    const refuse = (status, error) => {
      res.status(status).json({ error });
      return false;
    };
    if (!req.user.passwordHash) {
      return refuse(403, 'To confirm it is you, sign in with Google again, then retry.');
    }
    if (!isText(password) || !password) return refuse(403, 'Enter your current password.');
    if (await isOverLimit(`confirm:${req.user.id}`, 10)) return refuse(429, TOO_MANY);
    if (
      password.length > PASSWORD_MAX ||
      !(await verifyPassword(password, req.user.passwordHash))
    ) {
      return refuse(403, 'Your current password is incorrect.');
    }
    return true;
  }

  // Tells the pages which ways of signing in to offer.
  api.get('/options', (req, res) => 
    res.json({ google: Boolean(google), passwordReset: Boolean(mailer) }));

  api.post('/account', async (req, res) => {
    const { username, email, password } = req.body;
    if (await isOverLimit(`create:${req.ip}`, 20)) return tooMany(res);
    const problem =
      usernameProblem(username) ?? emailProblem(email) ?? (await passwordProblem(password, username));
    if (problem) return res.status(400).json({ error: problem });

    let user;
    try {
      user = await User.create({
        username,
        usernameKey: username.toLowerCase(),
        email,
        emailKey: email.toLowerCase(),
        passwordHash: await hashPassword(password),
      });
    } catch (error) {
      return reportTaken(error, res);
    }
    const session = await sessions.start(req, res, user.id);
    res.status(201).json(describe(user, session));
  });

  api.post('/session', async (req, res) => {
    const { username, password } = req.body;
    if (!isText(username) || !isText(password) || !username || !password) {
      return res.status(400).json({ error: 'Enter your username and password.' });
    }
    // Usernames cannot contain @, so it is clear which one was typed.
    const name = username.trim().toLowerCase();
    const wrong = () => res.status(401).json({ error: 'Incorrect username or password.' });
    if (usernameProblem(name) && emailProblem(name)) return wrong();
    if (password.length > PASSWORD_MAX) return wrong();

    const overAddressLimit = await isOverLimit(`sign_in:${req.ip}`, 50);
    const overAccountLimit = await isOverLimit(`sign_in:${req.ip}:${name}`, 10);
    if (overAddressLimit || overAccountLimit) return tooMany(res);

    const user = await User.findOne(
      name.includes('@') ? { emailKey: name } : { usernameKey: name },
    );
    const correct = await verifyPassword(password, user?.passwordHash ?? dummyHash);
    if (!user?.passwordHash || !correct) return wrong();

    const session = await sessions.start(req, res, user.id);
    res.json(describe(user, session));
  });

  api.delete('/session', async (req, res) => {
    await sessions.end(req, res);
    res.status(204).end();
  });

  api.get('/account', sessions.requireUser, (req, res) =>
    res.json(describe(req.user, req.session)));

  api.put('/account/username', sessions.requireUser, async (req, res) => {
    const { username } = req.body;
    const problem = usernameProblem(username);
    if (problem) return res.status(400).json({ error: problem });
    Object.assign(req.user, { username, usernameKey: username.toLowerCase() });
    try {
      await req.user.save();
    } catch (error) {
      return reportTaken(error, res);
    }
    res.json(describe(req.user, req.session));
  });

  api.put('/account/email', sessions.requireUser, async (req, res) => {
    const { email, password } = req.body;
    const problem = emailProblem(email);
    if (problem) return res.status(400).json({ error: problem });
    if (!(await confirmIdentity(req, res, password))) return;
    Object.assign(req.user, { email, emailKey: email.toLowerCase(), emailConfirmed: false });
    try {
      await req.user.save();
    } catch (error) {
      return reportTaken(error, res);
    }
    // Links sent to the old address must stop working.
    await Reset.deleteMany({ userId: req.user._id });
    res.json(describe(req.user, req.session));
  });

  api.put('/account/password', sessions.requireUser, async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!(await confirmIdentity(req, res, currentPassword))) return;
    const problem = await passwordProblem(newPassword, req.user.username);
    if (problem) return res.status(400).json({ error: problem });

    req.user.passwordHash = await hashPassword(newPassword);
    await req.user.save();
    // Sign out every device, then keep this one signed in.
    await Session.deleteMany({ userId: req.user._id });
    await Reset.deleteMany({ userId: req.user._id });
    const session = await sessions.start(req, res, req.user.id);
    res.json(describe(req.user, session));
  });

  api.delete('/account', sessions.requireUser, async (req, res) => {
    if (!(await confirmIdentity(req, res, req.body.password))) return;
    await User.deleteOne({ _id: req.user._id });
    await Session.deleteMany({ userId: req.user._id });
    await Reset.deleteMany({ userId: req.user._id });
    await sessions.end(req, res);
    res.status(204).end();
  });

  if (mailer) addResetRoutes(api, { mailer, publicUrl, passwordProblem, tooMany });
  if (google) addGoogleRoutes(api, { google, cookies, sessions, confirmIdentity });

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
