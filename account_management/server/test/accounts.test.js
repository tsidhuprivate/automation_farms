import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { createGoogle } from '../src/google.js';
import { Attempt, connectDatabase, Reset, Session, User } from '../src/models.js';
import { isInRange } from '../src/passwords.js';

const uri = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const PASSWORD = 'orange carrots grow';
const NEW_PASSWORD = 'purple carrots grow';
let server;
let base;

// Stands in for Google. The code it is given is used as the person's Google ID, and
// as the first part of their email.
const google = {
  begin: async (state) => ({ url: `https://google.test/?state=${state}`, verifier: 'verifier' }),
  finish: async (code, verifier) => {
    assert.equal(verifier, 'verifier');
    if (code === 'bad') throw new Error('invalid_grant');
    return { googleId: code, email: code === 'hidden' ? null : `${code}@gmail.test` };
  },
};

// Keeps emails instead of sending them.
const sent = [];
const mailer = { sendPasswordReset: async (message) => sent.push(message) };

before(async () => {
  // The tests erase everything in this database.
  await connectDatabase(uri, 'account_management_test');
  const app = await createApp({
    secureCookies: false,
    google,
    mailer,
    publicUrl: 'https://farm.test',
    isLeakedPassword: async (password) => password === 'passwordpassword',
  });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(async () => {
  sent.length = 0;
  await Promise.all([User, Session, Reset, Attempt].map((model) => model.deleteMany({})));
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
});

// Sends requests and keeps cookies, like a browser.
function browser() {
  const cookies = new Map();
  const send = async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        cookie: [...cookies].map((pair) => pair.join('=')).join('; '),
      },
      body: body && JSON.stringify(body),
    });
    const setCookies = response.headers.getSetCookie();
    for (const cookie of setCookies) {
      const [name, value] = cookie.split(';')[0].split('=');
      if (value) cookies.set(name, value);
      else cookies.delete(name);
    }
    const text = await response.text();
    const location = response.headers.get('location');
    const isJson = response.headers.get('content-type')?.includes('json');
    return { status: response.status, location, setCookies, body: isJson ? JSON.parse(text) : text };
  };
  send.cookies = cookies;
  // Finishes a Google sign-in as the given person and returns where it leads.
  send.finishGoogle = async (url, googleId) => {
    const state = new URL(url).searchParams.get('state');
    return (await send('GET', `/google/callback?code=${googleId}&state=${state}`)).location;
  };
  send.google = async (googleId) =>
    send.finishGoogle((await send('GET', '/google/start')).location, googleId);
  return send;
}

const emailOf = (username) => `${username}@farm.test`;

async function signedUp(username = 'farmer', email = emailOf(username)) {
  const send = browser();
  const account = { username, email, password: PASSWORD };
  assert.equal((await send('POST', '/account', account)).status, 201);
  return send;
}

const signIn = (send, password = PASSWORD, username = 'farmer') =>
  send('POST', '/session', { username, password });

test('creates an account, signs out and signs back in', async () => {
  const send = await signedUp('Farmer_1');
  assert.equal((await send('GET', '/account')).body.username, 'Farmer_1');
  assert.equal((await send('DELETE', '/session')).status, 204);
  assert.equal((await send('GET', '/account')).status, 401);
  const result = await signIn(send, PASSWORD, 'farmer_1');
  assert.equal(result.status, 200);
  assert.match(result.setCookies.at(-1), /HttpOnly; SameSite=Lax/);
  assert.equal((await send('GET', '/account')).status, 200);
  assert.equal((await signIn(browser(), PASSWORD, 'farmer_1@FARM.test')).status, 200);
});

test('stores an Argon2id hash, never the password or session token', async () => {
  const send = await signedUp();
  const user = await User.findOne().lean();
  assert.match(user.passwordHash, /^\$argon2id\$v=19\$m=19456,(p=1,t=2|t=2,p=1)\$/);
  const stored = JSON.stringify([user, await Session.find().lean()]);
  assert.ok(!stored.includes(PASSWORD));
  assert.ok(!stored.includes(send.cookies.get('session')));
});

test('rejects duplicate usernames, even at the same moment', async () => {
  const results = await Promise.all(
    ['farmer', 'FARMER', 'Farmer'].map((username, i) =>
      browser()('POST', '/account', { username, email: `${i}@farm.test`, password: PASSWORD })),
  );
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409, 409]);
});

test('rejects invalid usernames and weak or leaked passwords', async () => {
  const send = browser();
  for (const [username, password] of [
    ['ab', PASSWORD], ['has space', PASSWORD], [{ $gt: '' }, PASSWORD],
    ['farmer', 'elevenchars'], ['farmer', 'x'.repeat(129)], ['farmer_long_1', 'FARMER_LONG_1'],
    ['farmer', undefined], ['farmer', 'passwordpassword'],
  ]) {
    const account = { username, email: 'a@farm.test', password };
    assert.equal((await send('POST', '/account', account)).status, 400);
  }
  assert.equal(await User.countDocuments(), 0);
});

test('rejects invalid emails and ones already in use', async () => {
  await signedUp('farmer', 'Farmer@farm.test');
  const attempt = async (email) =>
    (await browser()('POST', '/account', { username: 'other', email, password: PASSWORD })).status;
  for (const email of [undefined, 'nope', 'a b@farm.test', 'a@farm', 'a@b.c,d@e.f', { $gt: '' }]) {
    assert.equal(await attempt(email), 400);
  }
  assert.equal(await attempt('farmer@FARM.test'), 409);
});

test('reads the leaked password list, ignoring padding', () => {
  assert.equal(isInRange('AAA:3\r\nBBB:0\r\n', 'AAA'), true);
  assert.equal(isInRange('AAA:3\r\nBBB:0\r\n', 'BBB'), false);
  assert.equal(isInRange('AAA:3\r\nBBB:0\r\n', 'CCC'), false);
});

test('gives the same answer for a wrong password and an unknown username', async () => {
  await signedUp();
  const wrong = await signIn(browser(), 'not the one');
  const unknown = await signIn(browser(), PASSWORD, 'nobody');
  assert.equal(wrong.status, 401);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
});

test('rejects query objects and malformed JSON at sign-in', async () => {
  await signedUp();
  const query = { $ne: null };
  assert.equal((await signIn(browser(), query, query)).status, 400);
  const response = await fetch(`${base}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(response.status, 400);
});

test('blocks sign-in after 10 attempts on one account', async () => {
  await signedUp();
  const send = browser();
  for (let i = 0; i < 10; i += 1) assert.equal((await signIn(send, 'wrong one')).status, 401);
  assert.equal((await signIn(send)).status, 429);
});

test('changes the username, unless it is taken', async () => {
  await signedUp('taken');
  const send = await signedUp();
  assert.equal((await send('PUT', '/account/username', { username: 'TAKEN' })).status, 409);
  assert.equal((await send('PUT', '/account/username', { username: 'no good' })).status, 400);
  assert.equal((await send('PUT', '/account/username', { username: 'Beekeeper' })).status, 200);
  assert.equal((await signIn(browser(), PASSWORD, 'beekeeper')).status, 200);
  assert.equal((await signIn(browser())).status, 401);
});

test('changing the password signs out other devices', async () => {
  const laptop = await signedUp();
  const phone = browser();
  await signIn(phone);
  const change = (currentPassword) =>
    laptop('PUT', '/account/password', { currentPassword, newPassword: NEW_PASSWORD });
  assert.equal((await change('not the one')).status, 403);
  assert.equal((await change(undefined)).status, 403);
  assert.equal((await change(PASSWORD)).status, 200);
  assert.equal((await laptop('GET', '/account')).status, 200);
  assert.equal((await phone('GET', '/account')).status, 401);
  assert.equal((await signIn(phone)).status, 401);
  assert.equal((await signIn(phone, NEW_PASSWORD)).status, 200);
});

test('deleting an account needs the password and removes everything', async () => {
  const send = await signedUp();
  assert.equal((await send('DELETE', '/account', { password: 'not the one' })).status, 403);
  assert.equal((await send('DELETE', '/account', { password: PASSWORD })).status, 204);
  assert.equal((await send('GET', '/account')).status, 401);
  assert.equal(await User.countDocuments(), 0);
  assert.equal(await Session.countDocuments(), 0);
});

test('ignores expired sessions', async () => {
  const send = await signedUp();
  await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await send('GET', '/account')).status, 401);
});

test('Google sign-in creates one account and finds it again', async () => {
  const send = browser();
  assert.equal(await send.google('person1'), '/account');
  const { username, hasPassword } = (await send('GET', '/account')).body;
  assert.match(username, /^farmer_\d{6}$/);
  assert.equal(hasPassword, false);
  const other = browser();
  await other.google('person1');
  assert.equal((await other('GET', '/account')).body.username, username);
  assert.equal(await User.countDocuments(), 1);
});

test('Google sign-in cannot be finished by another browser, or with a bad code', async () => {
  const { location } = await browser()('GET', '/google/start');
  assert.equal(await browser().finishGoogle(location, 'person1'), '/sign_in?problem=google');
  assert.equal(await browser().google('bad'), '/sign_in?problem=google');
  assert.equal(await User.countDocuments(), 0);
});

test('connecting Google needs the password, and then recovers a forgotten one', async () => {
  const send = await signedUp();
  assert.equal((await send('POST', '/google/connect', {})).status, 403);
  const { body } = await send('POST', '/google/connect', { password: PASSWORD });
  assert.equal(await send.finishGoogle(body.url, 'person1'), '/account');

  const later = browser();
  await later.google('person1');
  const account = (await later('GET', '/account')).body;
  assert.deepEqual([account.username, account.needsPassword], ['farmer', false]);
  const change = await later('PUT', '/account/password', { newPassword: NEW_PASSWORD });
  assert.equal(change.status, 200);
  assert.equal((await signIn(browser(), NEW_PASSWORD)).status, 200);
});

test('one Google account cannot be connected to two accounts', async () => {
  await browser().google('person1');
  const send = await signedUp();
  const { body } = await send('POST', '/google/connect', { password: PASSWORD });
  assert.equal(await send.finishGoogle(body.url, 'person1'), '/account?problem=google_in_use');
  assert.equal((await send('GET', '/account')).body.hasGoogle, false);
});

test('a Google sign-in stops counting as proof after 10 minutes', async () => {
  const send = browser();
  await send.google('person1');
  await Session.updateMany({}, { createdAt: new Date(Date.now() - 11 * 60 * 1000) });
  assert.equal((await send('DELETE', '/account', {})).status, 403);
  assert.equal((await send('PUT', '/account/password', { newPassword: NEW_PASSWORD })).status, 403);
  await send.google('person1');
  assert.equal((await send('DELETE', '/account', {})).status, 204);
});

test('Google can only be disconnected once there is a password', async () => {
  const send = browser();
  await send.google('person1');
  assert.equal((await send('DELETE', '/google', {})).status, 400);
  await send('PUT', '/account/password', { newPassword: NEW_PASSWORD });
  assert.equal((await send('DELETE', '/google', { password: NEW_PASSWORD })).status, 204);
  assert.equal((await send('GET', '/account')).body.hasGoogle, false);
});

test('Google sign-in does not take over an account that has the same email', async () => {
  await signedUp('farmer', 'person1@gmail.test');
  const send = browser();
  assert.equal(await send.google('person1'), '/sign_in?problem=email_in_use');
  assert.equal(await send.google('hidden'), '/sign_in?problem=google');
  assert.equal((await send('GET', '/account')).status, 401);
  assert.equal(await User.countDocuments(), 1);
});

const askForReset = async (email = emailOf('farmer')) => {
  assert.equal((await browser()('POST', '/password_reset', { email })).status, 204);
  return sent.at(-1)?.link.split('#')[1];
};
const reset = async (token, newPassword = NEW_PASSWORD) =>
  (await browser()('PUT', '/password_reset', { token, newPassword })).status;

test('resets a forgotten password once, signing out every device', async () => {
  const send = await signedUp();
  const token = await askForReset('FARMER@farm.test');
  assert.equal(sent[0].to, 'farmer@farm.test');
  assert.ok(sent[0].link.startsWith('https://farm.test/reset_password#'));
  assert.ok(!JSON.stringify(await Reset.find().lean()).includes(token));
  assert.equal(await reset(token, 'short'), 400);
  assert.equal(await reset(token), 204);
  assert.equal(await reset(token), 400);
  assert.equal((await send('GET', '/account')).status, 401);
  assert.equal((await signIn(send)).status, 401);
  assert.equal((await signIn(send, NEW_PASSWORD)).status, 200);
});

test('refuses expired, invented and outdated reset links', async () => {
  const send = await signedUp();
  assert.equal(await reset('invented'), 400);
  assert.equal(await reset({ $ne: null }), 400);
  const expired = await askForReset();
  await Reset.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal(await reset(expired), 400);
  const outdated = await askForReset();
  const change = { email: 'new@farm.test', password: PASSWORD };
  assert.equal((await send('PUT', '/account/email', change)).status, 200);
  assert.equal(await reset(outdated), 400);
});

test('says nothing about unknown emails, and sends each person at most 3 emails', async () => {
  await signedUp();
  await askForReset('nobody@farm.test');
  assert.equal(sent.length, 0);
  for (let i = 0; i < 5; i += 1) await askForReset();
  assert.equal(sent.length, 3);
});

test('a reset disconnects Google if the email was never confirmed', async () => {
  // Someone signs up with an address they do not own and connects their own Google.
  const send = await signedUp('farmer', 'victim@gmail.test');
  const { body } = await send('POST', '/google/connect', { password: PASSWORD });
  await send.finishGoogle(body.url, 'attacker');
  assert.equal(await reset(await askForReset('victim@gmail.test')), 204);
  assert.equal((await User.findOne().lean()).googleId, undefined);

  // Google confirmed this address, so the connection stays.
  await browser().google('person1');
  assert.equal(await reset(await askForReset('person1@gmail.test')), 204);
  assert.equal((await User.findOne({ googleId: 'person1' })).emailConfirmed, true);
});

test('changing the email needs the password', async () => {
  const send = await signedUp();
  const email = 'new@farm.test';
  assert.equal((await send('PUT', '/account/email', { email })).status, 403);
  const result = await send('PUT', '/account/email', { email, password: PASSWORD });
  assert.equal(result.body.email, email);
});

test('builds the Google sign-in address', async () => {
  const real = createGoogle({ clientId: 'id', clientSecret: 'secret', publicUrl: 'https://farm.test' });
  const { url, verifier } = await real.begin('the-state');
  const query = Object.fromEntries(new URL(url).searchParams);
  assert.equal(query.scope, 'openid email');
  assert.equal(query.state, 'the-state');
  assert.equal(query.redirect_uri, 'https://farm.test/api/google/callback');
  assert.equal(query.code_challenge_method, 'S256');
  assert.ok(verifier && !url.includes(verifier) && !verifier.includes('.'));
});
