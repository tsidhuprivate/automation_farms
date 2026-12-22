import { existsSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { connectDatabase } from './models.js';

const production = process.env.NODE_ENV === 'production';
const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('Set MONGODB_URI to the MongoDB connection string.');
  process.exit(1);
}

const clientDir = path.resolve(import.meta.dirname, '../../client/dist');

await connectDatabase(uri);
const app = await createApp({
  // Set SECURE_COOKIES=false only to run the production image over plain HTTP locally.
  secureCookies: production && process.env.SECURE_COOKIES !== 'false',
  // Cloud Run adds one proxy in front of the server. A load balancer would add another.
  trustProxy: Number(process.env.TRUST_PROXY ?? (production ? 1 : 0)),
  clientDir: existsSync(clientDir) ? clientDir : undefined,
});

const port = Number(process.env.PORT ?? 8080);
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
