import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true },
    // Lower case copy, so "Taj" and "taj" cannot be two different accounts.
    usernameKey: { type: String, required: true, unique: true },
    email: { type: String, required: true },
    emailKey: { type: String, required: true, unique: true },
    // Whether the person has shown that they own the address.
    emailConfirmed: { type: Boolean, default: false },
    // Missing for people who only sign in with Google.
    passwordHash: String,
    // Google's permanent ID for the person.
    googleId: String,
  },
  { timestamps: true },
);
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } },
);

const sessionSchema = new mongoose.Schema({
  // SHA-256 of the cookie value. The value itself is never stored.
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  viaGoogle: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, expires: 0 },
});

const resetSchema = new mongoose.Schema({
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
export const Reset = mongoose.model('Reset', resetSchema);
export const Attempt = mongoose.model('Attempt', attemptSchema);

export const isDuplicate = (error) => error.code === 11000;

// Which field was already in use, for a duplicate error.
export const duplicateField = (error) => Object.keys(error.keyPattern ?? {})[0];

export async function connectDatabase(uri, dbName = 'account_management') {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10_000 });
  // Wait for the unique indexes, which are what prevents duplicate accounts.
  await Promise.all([User.init(), Session.init(), Reset.init(), Attempt.init()]);
}
