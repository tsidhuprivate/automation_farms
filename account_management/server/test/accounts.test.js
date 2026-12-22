import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Attempt, connectDatabase, Session, User } from '../src/models.js';

const uri = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
const PASSWORD = 'orange carrots grow';
let server;
let base;

before(async () => {
  // The tests erase everything in this database.
  await connectDatabase(uri, 'account_management_test');
  const app = await createApp({ secureCookies: false });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});

beforeEach(() => Promise.all([User, Session, Attempt].map((model) => model.deleteMany({}))));

after(async () => {
  server?.close();
  await mongoose.disconnect();
});

function browser() {
  let cookie = '';
  return async (method, path, body) => {
    const response = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', cookie },
      body: body && JSON.stringify(body),
    });
    const setCookies = response.headers.getSetCookie();
    if (setCookies.length) cookie = setCookies.at(-1).split(';')[0];
    const text = await response.text();
    return { status: response.status, body: text && JSON.parse(text), setCookies };
  };
}

async function signedUp(username = 'Farmer_1') {
  const send = browser();
  assert.equal((await send('POST', '/account', { username, password: PASSWORD })).status, 201);
  return send;
}

test('creates an account, signs out and signs back in', async () => {
  const send = await signedUp();
  assert.equal((await send('GET', '/account')).body.username, 'Farmer_1');
  assert.equal((await send('DELETE', '/session')).status, 204);
  assert.equal((await send('GET', '/account')).status, 401);
  const signIn = await send('POST', '/session', { username: 'farmer_1', password: PASSWORD });
  assert.equal(signIn.status, 200);
  assert.match(signIn.setCookies.at(-1), /HttpOnly/);
  assert.equal((await send('GET', '/account')).status, 200);
});

test('stores neither the password nor the session token', async () => {
  const send = browser();
  const { body, setCookies } = await send('POST', '/account', {
    username: 'farmer', password: PASSWORD,
  });
  assert.deepEqual(Object.keys(body).sort(), ['createdAt', 'username']);
  const stored = JSON.stringify([await User.find().lean(), await Session.find().lean()]);
  assert.ok(!stored.includes(PASSWORD));
  assert.ok(!stored.includes(setCookies.at(-1).split(';')[0].split('=')[1]));
});

test('rejects duplicate usernames, even at the same moment', async () => {
  const results = await Promise.all(
    ['farmer', 'FARMER', 'Farmer'].map((username) =>
      browser()('POST', '/account', { username, password: PASSWORD })),
  );
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409, 409]);
});

test('rejects invalid usernames and passwords', async () => {
  const send = browser();
  for (const [username, password] of [
    ['ab', PASSWORD], ['has space', PASSWORD], [{ $gt: '' }, PASSWORD],
    ['farmer', 'short'], ['farmer', 'x'.repeat(129)], ['farmer_long', 'FARMER_LONG'],
    ['farmer', undefined],
  ]) {
    assert.equal((await send('POST', '/account', { username, password })).status, 400);
  }
  assert.equal(await User.countDocuments(), 0);
});

test('gives the same answer for a wrong password and an unknown username', async () => {
  await signedUp('farmer');
  const send = browser();
  const wrong = await send('POST', '/session', { username: 'farmer', password: 'not the one' });
  const unknown = await send('POST', '/session', { username: 'nobody', password: PASSWORD });
  assert.equal(wrong.status, 401);
  assert.deepEqual([unknown.status, unknown.body], [wrong.status, wrong.body]);
});

test('rejects query objects and malformed JSON at sign-in', async () => {
  await signedUp('farmer');
  const send = browser();
  const query = { $ne: null };
  assert.equal((await send('POST', '/session', { username: query, password: query })).status, 400);
  const response = await fetch(`${base}/session`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(response.status, 400);
});

test('blocks sign-in after 10 attempts on one account', async () => {
  await signedUp('farmer');
  const send = browser();
  for (let i = 0; i < 10; i += 1) {
    const result = await send('POST', '/session', { username: 'farmer', password: 'wrong one' });
    assert.equal(result.status, 401);
  }
  const blocked = await send('POST', '/session', { username: 'farmer', password: PASSWORD });
  assert.equal(blocked.status, 429);
});

test('changing the password signs out other devices', async () => {
  const laptop = await signedUp('farmer');
  const phone = browser();
  await phone('POST', '/session', { username: 'farmer', password: PASSWORD });
  const newPassword = 'purple carrots grow';
  const change = (currentPassword) =>
    laptop('PUT', '/account/password', { currentPassword, newPassword });
  assert.equal((await change('not the one')).status, 403);
  assert.equal((await change(PASSWORD)).status, 200);
  assert.equal((await laptop('GET', '/account')).status, 200);
  assert.equal((await phone('GET', '/account')).status, 401);
  const signIn = (password) => phone('POST', '/session', { username: 'farmer', password });
  assert.equal((await signIn(PASSWORD)).status, 401);
  assert.equal((await signIn(newPassword)).status, 200);
});

test('deleting an account needs the password and removes everything', async () => {
  const send = await signedUp('farmer');
  assert.equal((await send('DELETE', '/account', { password: 'not the one' })).status, 403);
  assert.equal((await send('DELETE', '/account', { password: PASSWORD })).status, 204);
  assert.equal((await send('GET', '/account')).status, 401);
  assert.equal(await User.countDocuments(), 0);
  assert.equal(await Session.countDocuments(), 0);
});

test('ignores expired sessions', async () => {
  const send = await signedUp('farmer');
  await Session.updateMany({}, { expiresAt: new Date(Date.now() - 1000) });
  assert.equal((await send('GET', '/account')).status, 401);
});
