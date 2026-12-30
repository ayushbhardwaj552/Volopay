import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = () => {
  const origins = new Set();
  if (process.env.FRONTEND_URL) {
    origins.add(process.env.FRONTEND_URL.replace(/\/+$/, ''));
  }
  if (process.env.CORS_ORIGINS) {
    process.env.CORS_ORIGINS.split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
      .forEach((origin) => origins.add(origin));
  }
  if ((process.env.NODE_ENV || 'development') !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:3000');
  }
  return Array.from(origins);
};

export const env = {
  port: Number(process.env.PORT) || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  mongodbUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me-in-production-secret-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  backendUrl: (process.env.BACKEND_URL || `http://localhost:${Number(process.env.PORT) || 4000}`).replace(/\/+$/, ''),
  allowedOrigins: parseOrigins(),
  demoEmail: process.env.DEMO_EMAIL || 'demo@renewalradar.app',
  demoPassword: process.env.DEMO_PASSWORD || 'DemoPassword123!',
};

if (env.isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
  console.warn('[WARN] JWT_SECRET is missing or short in production environment.');
}
