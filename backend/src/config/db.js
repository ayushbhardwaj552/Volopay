import mongoose from 'mongoose';
import { env } from './env.js';

mongoose.set('strictQuery', true);

let connectionPromise = null;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI environment variable is not set.');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
      })
      .then((m) => {
        console.log(`[MongoDB] Connected to database: ${m.connection.name}`);
        return m.connection;
      })
      .catch((err) => {
        connectionPromise = null;
        console.error('[MongoDB] Connection error:', err.message);
        throw err;
      });
  }

  return connectionPromise;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectionPromise = null;
    console.log('[MongoDB] Disconnected.');
  }
}

export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}

export function isValidObjectId(id) {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id);
}
