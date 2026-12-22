import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true },
    // Lower case copy, so "Taj" and "taj" cannot be two different accounts.
    usernameKey: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);

const sessionSchema = new mongoose.Schema({
  // SHA-256 of the cookie value. The value itself is never stored.
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

const attemptSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const User = mongoose.model('User', userSchema);
export const Session = mongoose.model('Session', sessionSchema);
export const Attempt = mongoose.model('Attempt', attemptSchema);

export async function connectDatabase(uri, dbName = 'account_management') {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10_000 });
  // Wait for the unique indexes, which are what prevents duplicate usernames.
  await Promise.all([User.init(), Session.init(), Attempt.init()]);
}
