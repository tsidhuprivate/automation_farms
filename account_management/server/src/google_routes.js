import { randomBytes, randomInt } from 'node:crypto';
import { isDuplicate, User } from './models.js';

const SIGN_IN_MS = 10 * 60 * 1000;

export function addGoogleRoutes(api, { google, cookies, sessions, confirmIdentity }) {
  // Remembers the sign-in in a cookie, so only the same browser can finish it.
  async function begin(res, connectTo = '') {
    const state = randomBytes(32).toString('base64url');
    const { url, verifier } = await google.begin(state);
    cookies.set(res, 'google', `${state}.${verifier}.${connectTo}`, SIGN_IN_MS);
    return url;
  }

  // Returns null when the email belongs to an account that is not connected.
  async function createUser(googleId, email) {
    for (;;) {
      const username = `farmer_${randomInt(100_000, 1_000_000)}`;
      try {
        return await User.create({
          username,
          usernameKey: username,
          email,
          emailKey: email.toLowerCase(),
          emailConfirmed: true,
          googleId,
        });
      } catch (error) {
        if (!isDuplicate(error)) throw error;
        // A second tab may have just created this account.
        const existing = await User.findOne({ googleId });
        if (existing) return existing;
        if (await User.exists({ emailKey: email.toLowerCase() })) return null;
        // Otherwise the username was taken, so try another.
      }
    }
  }

  api.get('/google/start', async (req, res) => res.redirect(await begin(res)));

  api.post('/google/connect', sessions.requireUser, async (req, res) => {
    if (!(await confirmIdentity(req, res, req.body.password))) return;
    res.json({ url: await begin(res, req.user.id) });
  });

  api.get('/google/callback', async (req, res) => {
    const [state, verifier, connectTo] = (cookies.read(req, 'google') ?? '').split('.');
    cookies.clear(res, 'google');
    const { code, state: returnedState } = req.query;
    const failed = connectTo ? '/account?problem=google' : '/sign_in?problem=google';
    if (!state || state !== returnedState || typeof code !== 'string') {
      return res.redirect(failed);
    }

    let googleId;
    let email;
    try {
      ({ googleId, email } = await google.finish(code, verifier));
    } catch (error) {
      console.error(`Google sign-in failed: ${error.message}`);
      return res.redirect(failed);
    }

    if (connectTo) {
      const found = await sessions.findUser(req);
      if (found?.user.id !== connectTo) return res.redirect('/sign_in?problem=google');
      try {
        found.user.googleId = googleId;
        await found.user.save();
      } catch (error) {
        if (!isDuplicate(error)) throw error;
        return res.redirect('/account?problem=google_in_use');
      }
      return res.redirect('/account');
    }

    let user = await User.findOne({ googleId });
    if (!user) {
      if (!email) return res.redirect('/sign_in?problem=google');
      user = await createUser(googleId, email);
      // Do not hand over the existing account: whoever made it may not own the email.
      if (!user) return res.redirect('/sign_in?problem=email_in_use');
    }
    await sessions.start(req, res, user.id, { viaGoogle: true });
    res.redirect('/account');
  });

  api.delete('/google', sessions.requireUser, async (req, res) => {
    if (!req.user.passwordHash) {
      return res.status(400).json({ error: 'Set a password first, so you can still sign in.' });
    }
    if (!(await confirmIdentity(req, res, req.body.password))) return;
    req.user.googleId = undefined;
    await req.user.save();
    res.status(204).end();
  });
}
