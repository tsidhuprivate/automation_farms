import { randomBytes } from 'node:crypto';
import { Reset, Session, User } from './models.js';
import { hashPassword } from './passwords.js';
import { isOverLimit } from './rate_limit.js';
import { hashToken } from './sessions.js';

const RESET_MS = 30 * 60 * 1000;

export function addResetRoutes(api, { mailer, publicUrl, passwordProblem, tooMany }) {
  api.post('/password_reset', async (req, res) => {
    const { email } = req.body;
    if (typeof email !== 'string' || !email) {
      return res.status(400).json({ error: 'Enter your email address.' });
    }
    if (await isOverLimit(`reset:${req.ip}`, 20)) return tooMany(res);

    const user = await User.findOne({ emailKey: email.trim().toLowerCase() });
    // Limit how many emails one person can be sent, without saying so.
    if (user && !(await isOverLimit(`reset_email:${user.id}`, 3))) {
      const token = randomBytes(32).toString('base64url');
      await Reset.create({
        tokenHash: hashToken(token),
        userId: user._id,
        expiresAt: new Date(Date.now() + RESET_MS),
      });
      await mailer.sendPasswordReset({
        to: user.email,
        username: user.username,
        // After the #, so the token never reaches server logs.
        link: `${publicUrl}/reset_password#${token}`,
      });
    }
    res.status(204).end();
  });

  api.put('/password_reset', async (req, res) => {
    const { token, newPassword } = req.body;
    if (await isOverLimit(`reset:${req.ip}`, 20)) return tooMany(res);
    const expired = () =>
      res.status(400).json({ error: 'This link has expired or was already used. Ask for a new one.' });
    if (typeof token !== 'string') return expired();

    const current = { tokenHash: hashToken(token), expiresAt: { $gt: new Date() } };
    const reset = await Reset.findOne(current);
    const user = reset && (await User.findById(reset.userId));
    if (!user) return expired();
    const problem = await passwordProblem(newPassword, user.username);
    if (problem) return res.status(400).json({ error: problem });
    // Deleting it is what makes the link work only once.
    if (!(await Reset.findOneAndDelete(current))) return expired();

    user.passwordHash = await hashPassword(newPassword);
    // Until now nobody had shown that they own this address. If someone else signed
    // up with it and connected their own Google account, lock them out.
    if (!user.emailConfirmed) user.googleId = undefined;
    user.emailConfirmed = true;
    await user.save();
    await Session.deleteMany({ userId: user._id });
    await Reset.deleteMany({ userId: user._id });
    res.status(204).end();
  });
}
