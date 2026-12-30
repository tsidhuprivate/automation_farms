import { existsSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { createGoogle } from './google.js';
import { createMailer } from './mail.js';
import { connectDatabase } from './models.js';

const production = process.env.NODE_ENV === 'production';
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Set MONGODB_URI to the MongoDB connection string.');
  process.exit(1);
}

const port = Number(process.env.PORT ?? 8080);
// The address people use to reach the app, for links in emails and for Google.
const publicUrl = process.env.PUBLIC_URL ?? `http://localhost:${port}`;
const clientDir = path.resolve(import.meta.dirname, '../../client/dist');

await connectDatabase(uri);
const app = await createApp({
  // Set SECURE_COOKIES=false only to run the production image over plain HTTP locally.
  secureCookies: production && process.env.SECURE_COOKIES !== 'false',
  // Cloud Run adds one proxy in front of the server. A load balancer would add another.
  trustProxy: Number(process.env.TRUST_PROXY ?? (production ? 1 : 0)),
  clientDir: existsSync(clientDir) ? clientDir : undefined,
  google: createGoogle({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    publicUrl,
  }),
  mailer: createMailer({ smtpUrl: process.env.SMTP_URL, from: process.env.MAIL_FROM }),
  publicUrl,
});

const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Listening on port ${port}`);
});

process.on('SIGTERM', () => {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
});
